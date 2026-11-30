import mongoose from "mongoose";
import Subscription from "../models/Subscription.model.js";
import Payment from "../models/Payment.model.js";
import User from "../models/User.model.js";
import Product from "../models/Product.model.js";
import { PAYMENT_STATUS, SUBSCRIPTION_STATUS, USER_TIER } from "../config/constants.js";
import {
  ACTIVE_SUBSCRIPTION_TYPE,
  getSubscriptionPlan,
  getListingLimit,
  getWishlistLimit,
  getMonthlyBoostCredits,
  isLifetimePlan,
  isPaidPlan,
} from "../config/subscriptionPlans.js";
import { getBoostSummary } from "./boost.service.js";

// Single activation point for paid tiers. Called exactly once per payment
// (verify-claim winner or captured-webhook winner). Upsert-based so any
// duplicate invocation converges instead of duplicating.
export const activateTier = async ({ userId, plan, paymentId }) => {
  const planDef = getSubscriptionPlan(plan, ACTIVE_SUBSCRIPTION_TYPE);
  if (!planDef) {
    const error = new Error("Unknown subscription plan.");
    error.statusCode = 400;
    throw error;
  }

  const now = new Date();
  const lifetime = isLifetimePlan(plan, ACTIVE_SUBSCRIPTION_TYPE);
  const expiresAt =
    lifetime || !planDef.durationDays
      ? null
      : new Date(now.getTime() + planDef.durationDays * 24 * 60 * 60 * 1000);

  const subscription = await Subscription.findOneAndUpdate(
    { user_id: userId },
    {
      $set: {
        user_id: userId,
        tier: plan,
        subscription_type: ACTIVE_SUBSCRIPTION_TYPE,
        status: SUBSCRIPTION_STATUS.ACTIVE,
        is_lifetime: lifetime,
        started_at: now,
        expires_at: expiresAt,
        last_payment_id: paymentId,
        cancelled_at: null,
      },
    },
    { new: true, upsert: true },
  );

  await User.findByIdAndUpdate(userId, {
    subscription: plan,
    subscription_details: subscription._id,
  });

  return subscription;
};

export const getMySubscription = async (user) => {
  const tier = user.subscription || USER_TIER.BASE_USER;
  const planDef = getSubscriptionPlan(tier, ACTIVE_SUBSCRIPTION_TYPE);

  const subscription = await Subscription.findOne({ user_id: user._id })
    .populate("last_payment_id", "plan amount currency receipt status verified_at createdAt")
    .lean();

  const payments = await Payment.find({ user_id: user._id })
    .select("plan amount upgrade_credit upgrade_from_tier currency receipt status razorpay_order_id razorpay_payment_id createdAt verified_at")
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  // Live usage (never marketing copy): listing + wishlist counts vs plan caps.
  // Wishlist counts only live products that still exist, exactly matching
  // what GET /api/wishlist renders (dead refs from deleted listings are
  // excluded). Amounts stay in paise with currency + receipt so the client
  // can render real invoice rows.
  const wishlistIds =
    (await User.findById(user._id).select("wishlist").lean())?.wishlist || [];
  const [activeListings, wishlistCount, boost] = await Promise.all([
    Product.countDocuments({
      seller_id: user._id,
      status: "listed",
      is_deleted: false,
    }),
    wishlistIds.length > 0
      ? Product.countDocuments({ _id: { $in: wishlistIds }, is_deleted: false })
      : 0,
    getBoostSummary(user).catch(() => null),
  ]);

  const listingLimit = getListingLimit(tier, ACTIVE_SUBSCRIPTION_TYPE);
  const wishlistLimit = getWishlistLimit(tier, ACTIVE_SUBSCRIPTION_TYPE);

  // Admins hold Pro Plus as a staff perk: always active, never expires.
  const isStaff = user.role === "admin";

  return {
    tier,
    displayName: planDef?.displayName || "Free",
    isStaff,
    status: isStaff ? "active" : subscription?.status || (tier === USER_TIER.BASE_USER ? "active" : null),
    isLifetime: isStaff || (subscription?.is_lifetime ?? tier === USER_TIER.BASE_USER),
    subscriptionType: subscription?.subscription_type || null,
    startedAt: subscription?.started_at || null,
    expiresAt: subscription?.expires_at || null,
    amountInPaise: planDef?.amountInPaise ?? 0,
    limits: {
      activeListings: listingLimit,
      wishlist: wishlistLimit,
      monthlyBoostCredits: getMonthlyBoostCredits(tier, ACTIVE_SUBSCRIPTION_TYPE),
    },
    usage: {
      activeListings,
      wishlist: wishlistCount,
      boost: boost
        ? {
            monthlyUsed: boost.monthlyUsed,
            monthlyRemaining: boost.monthlyRemaining,
            activeBoosts: boost.activeBoosts,
          }
        : null,
    },
    lastPayment: subscription?.last_payment_id || null,
    payments,
  };
};

// Swept by the expireSubscriptions cron. Founder/lifetime rows are skipped.
// Returns counts for logging.
export const expireDueSubscriptions = async () => {
  const now = new Date();
  const due = await Subscription.find({
    status: SUBSCRIPTION_STATUS.ACTIVE,
    is_lifetime: false,
    expires_at: { $lte: now },
  })
    .select("_id user_id")
    .lean();

  if (!due.length) return { checked: 0, expired: 0 };

  // Two bulk writes instead of two round trips per expiring user (a semester
  // boundary expires many plans in the same night). The status guard keeps
  // it idempotent if a renewal landed between the read and the write.
  const subIds = due.map((s) => s._id);
  const userIds = [...new Set(due.map((s) => String(s.user_id)))];
  const res = await Subscription.updateMany(
    { _id: { $in: subIds }, status: SUBSCRIPTION_STATUS.ACTIVE, expires_at: { $lte: now } },
    { $set: { status: SUBSCRIPTION_STATUS.EXPIRED } },
  );
  // Never downgrade someone who renewed in the meantime.
  const renewed = new Set(
    (await Subscription.find({ user_id: { $in: userIds }, status: SUBSCRIPTION_STATUS.ACTIVE }).distinct("user_id")).map(String),
  );
  const toDowngrade = userIds.filter((id) => !renewed.has(id));
  if (toDowngrade.length) {
    await User.updateMany(
      { _id: { $in: toDowngrade }, role: { $ne: "admin" }, subscription: { $ne: USER_TIER.BASE_USER } },
      { $set: { subscription: USER_TIER.BASE_USER } },
    );
  }
  return { checked: due.length, expired: res?.modifiedCount || 0 };
};

export const isSubscriptionActive = (subscription) =>
  subscription?.status === SUBSCRIPTION_STATUS.ACTIVE &&
  (subscription.is_lifetime || !subscription.expires_at || subscription.expires_at > new Date());

const NO_UPGRADE_CREDIT = Object.freeze({ creditInPaise: 0, fromTier: null, fromPaymentId: null });

/**
 * Upgrade credit: what the buyer already paid for the tier they hold now
 * (paise). It is taken off the price of a higher tier, so moving from Pro
 * (₹99) to Pro+ (₹199) costs the ₹100 difference, never ₹99 + ₹199.
 *
 * Only a VERIFIED payment that still powers the active subscription counts.
 * Staff perks and gamification rewards were never paid for, so they carry no
 * credit. Time-limited (semester) plans credit only their unused share.
 */
export const getUpgradeCredit = async (user, now = new Date()) => {
  const tier = user?.subscription;
  if (!user?._id || !isPaidPlan(tier)) return NO_UPGRADE_CREDIT;

  const sub = await Subscription.findOne({ user_id: user._id })
    .select("tier status is_lifetime started_at expires_at last_payment_id")
    .lean();
  if (!sub?.last_payment_id || sub.tier !== tier || !isSubscriptionActive(sub)) {
    return NO_UPGRADE_CREDIT;
  }

  const paid = await Payment.findOne({
    _id: sub.last_payment_id,
    user_id: user._id,
    plan: tier,
    status: PAYMENT_STATUS.VERIFIED,
  })
    .select("amount upgrade_credit verified_at")
    .lean();
  if (!paid) return NO_UPGRADE_CREDIT;

  // Full value of the current tier: cash paid plus any credit it was itself
  // bought with (keeps the chain correct if more tiers are ever added).
  let value = Number(paid.amount || 0) + Number(paid.upgrade_credit || 0);
  if (!sub.is_lifetime && sub.expires_at) {
    const start = new Date(sub.started_at || paid.verified_at || now).getTime();
    const end = new Date(sub.expires_at).getTime();
    const unused = Math.min(1, Math.max(0, (end - now.getTime()) / Math.max(1, end - start)));
    // Whole rupees only, rounded down, so prices stay clean.
    value = Math.floor((value * unused) / 100) * 100;
  }
  return value > 0
    ? { creditInPaise: value, fromTier: tier, fromPaymentId: paid._id }
    : NO_UPGRADE_CREDIT;
};

// Downgrade helper for refunds/disputes/chargebacks: buyer back to Free,
// subscription row cancelled, and every live boost revoked so refunded money
// buys no further exposure. Best-effort per step, idempotent.
export const downgradeToFree = async (userId, reason = "downgrade") => {
  try {
    await Subscription.updateOne(
      { user_id: userId },
      {
        $set: {
          tier: USER_TIER.BASE_USER,
          status: SUBSCRIPTION_STATUS.CANCELLED,
          cancelled_at: new Date(),
        },
      },
    );
  } catch {
    // best-effort
  }
  try {
    await User.updateOne(
      { _id: userId, role: { $ne: "admin" } },
      { $set: { subscription: USER_TIER.BASE_USER } },
    );
  } catch {
    // best-effort
  }
  try {
    // Only boosts the plan paid for. One-time add-ons were bought
    // separately (₹29/₹49), so a plan refund must not take them away.
    const { default: Boost } = await import("../models/Boost.model.js");
    const planBoosts = await Boost.find({ user_id: userId, status: "active", isAddon: { $ne: true } })
      .select("_id product_id expires_at")
      .lean();
    if (planBoosts.length) {
      await Boost.deleteMany({ _id: { $in: planBoosts.map((b) => b._id) } });
      // Unboost only listings whose live boost was one of these.
      await Product.updateMany(
        {
          seller_id: userId,
          is_boosted: true,
          $or: planBoosts.map((b) => ({ _id: b.product_id, boost_expires_at: b.expires_at })),
        },
        { $set: { is_boosted: false }, $unset: { boost_expires_at: "", boost_tier: "" } },
      );
    }
  } catch {
    // best-effort
  }
  console.warn(`[Billing] downgraded user ${userId} to Free (${reason})`);
  return { downgraded: true };
};

/**
 * A plan payment was fully refunded or charged back: take back only what
 * that money bought.
 *  - An old payment that no longer backs the current tier: no change.
 *  - The upgrade payment itself (e.g. the ₹100 Pro -> Pro+ top-up): step
 *    back to the plan it upgraded from, which is still paid for.
 *  - A payment whose value was credited towards the current tier (e.g. the
 *    original ₹99 Pro under a Pro+ upgrade): Free, because the credit no
 *    longer stands.
 */
export const revokePlanPayment = async (payment, reason = "refund") => {
  const [buyer, sub] = await Promise.all([
    User.findById(payment.user_id).select("subscription").lean(),
    Subscription.findOne({ user_id: payment.user_id }).select("tier last_payment_id").lean(),
  ]);
  if (!buyer) return { action: "none" };

  // Payments behind the tier held now: the one that activated it, then the
  // one it was credited from, and so on.
  const chain = [];
  let cursor = sub?.tier === buyer.subscription ? sub?.last_payment_id : null;
  while (cursor && chain.length < 5) {
    const p = await Payment.findById(cursor).select("plan status upgrade_from_payment_id").lean();
    if (!p) break;
    chain.push(p);
    cursor = p.upgrade_from_payment_id;
  }

  if (!chain.length) {
    // Tier not linked to a payment (older rows, rewards): previous rule.
    if (buyer.subscription !== payment.plan) return { action: "none" };
    await downgradeToFree(payment.user_id, reason);
    return { action: "downgraded" };
  }

  const position = chain.findIndex((p) => String(p._id) === String(payment._id));
  if (position === -1) return { action: "none" };

  const previous = chain[1];
  if (position === 0 && previous?.status === PAYMENT_STATUS.VERIFIED) {
    await Subscription.updateOne(
      { user_id: payment.user_id },
      {
        $set: {
          tier: previous.plan,
          status: SUBSCRIPTION_STATUS.ACTIVE,
          last_payment_id: previous._id,
          cancelled_at: null,
        },
      },
    );
    await User.updateOne(
      { _id: payment.user_id, role: { $ne: "admin" } },
      { $set: { subscription: previous.plan } },
    );
    console.warn(`[Billing] reverted user ${payment.user_id} to ${previous.plan} (${reason})`);
    return { action: "reverted", tier: previous.plan };
  }

  await downgradeToFree(payment.user_id, reason);
  return { action: "downgraded" };
};
