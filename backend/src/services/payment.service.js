import crypto from "crypto";
import { nanoid } from "nanoid";
import Payment from "../models/Payment.model.js";
import {
  ACTIVE_SUBSCRIPTION_TYPE,
  getPlanPriceForUser,
  getSubscriptionPlan,
  isPaidPlan,
  PAYMENT_CONFIG,
} from "../config/subscriptionPlans.js";
import { USER_TIER } from "../config/constants.js";
import { PAYMENT_STATUS } from "../config/constants.js";
import { getBoostAddon, isBoostAddon } from "../config/boostAddons.js";
import { getRazorpay } from "../utils/razorpay.js";
import { activateTier, getUpgradeCredit, revokePlanPayment } from "./subscription.service.js";
import { applyPurchasedBoost } from "./boost.service.js";

// Freshness window for reusing an unpaid order instead of creating a new
// Razorpay order on every button click / retry.
const ORDER_REUSE_WINDOW_MS = 15 * 60 * 1000;

// Global unpaid-order cap: at most 10 CREATED orders per user (abandoned
// checkout guard — prevents order-table flooding via repeated retries).
const MAX_UNPAID_ORDERS = 10;

// Razorpay's minimum charge (₹1). An upgrade credit never pushes an order
// below it.
const MIN_ORDER_PAISE = 100;

const TIER_RANK = { [USER_TIER.BASE_USER]: 0, [USER_TIER.PRO]: 1, [USER_TIER.PRO_PLUS]: 2 };
const tierRank = (tier) => TIER_RANK[tier] || 0;

/**
 * What this user pays right now for a paid tier: their price for it (offers
 * included) minus the upgrade credit from the lower tier they already own.
 * Pro ₹99 -> Pro+ ₹199 quotes ₹100, so the total paid always equals the
 * Pro+ price, as if they had bought Pro+ directly.
 */
const quotePlan = (tier, user, credit) => {
  const price = getPlanPriceForUser(tier, user);
  if (!price) return null;
  const applies = credit?.creditInPaise > 0 && tierRank(tier) > tierRank(credit.fromTier);
  const payableInPaise = applies
    ? Math.max(MIN_ORDER_PAISE, price.amountInPaise - credit.creditInPaise)
    : price.amountInPaise;
  return {
    ...price,
    payableInPaise,
    creditInPaise: Math.max(0, price.amountInPaise - payableInPaise),
    upgradeFrom: applies ? credit.fromTier : null,
    upgradeFromPaymentId: applies ? credit.fromPaymentId : null,
  };
};

const toPaidPlanOrThrow = (plan) => {
  if (isBoostAddon(plan)) {
    return { kind: "addon", def: getBoostAddon(plan) };
  }
  if (!isPaidPlan(plan)) {
    const error = new Error("Invalid item. Choose a plan or boost add-on.");
    error.statusCode = 400;
    throw error;
  }
  const planDef = getSubscriptionPlan(plan, ACTIVE_SUBSCRIPTION_TYPE);
  if (!planDef || !planDef.amountInPaise || planDef.amountInPaise <= 0) {
    const error = new Error("This plan is not available for purchase.");
    error.statusCode = 400;
    throw error;
  }
  return { kind: "plan", def: planDef };
};

// Add-on guardrails at order time: own, listed, visible, not already boosted.
const validateAddonTarget = async ({ productId, user }) => {
  const mongoose = await import("mongoose").then((m) => m.default);
  if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
    const error = new Error("A valid listing is required for boost add-ons.");
    error.statusCode = 400;
    throw error;
  }
  const { default: Product } = await import("../models/Product.model.js");
  const product = await Product.findOne({
    _id: productId,
    seller_id: user._id,
    is_deleted: false,
  }).lean();
  if (!product) {
    const error = new Error("Listing not found.");
    error.statusCode = 404;
    throw error;
  }
  if (product.status !== "listed") {
    const error = new Error("Only active listed products can be boosted.");
    error.statusCode = 400;
    throw error;
  }
  if (product.is_boosted && product.boost_expires_at > new Date()) {
    const error = new Error("This listing is already boosted.");
    error.statusCode = 400;
    throw error;
  }
  // Campus marketplace: add-ons never boost another campus's listing.
  const productCampus = product.campus_id?._id || product.campus_id;
  const buyerCampus = user.campus_id?._id || user.campus_id;
  if (productCampus && buyerCampus && String(productCampus) !== String(buyerCampus)) {
    const error = new Error("Boosts are limited to your own campus listings.");
    error.statusCode = 400;
    error.code = "CAMPUS_MISMATCH";
    throw error;
  }
  return product;
};

export const createOrder = async ({ plan, productId, user }) => {
  const { kind, def } = toPaidPlanOrThrow(plan);
  // Plans are priced per user (Girls Founder offer, upgrade credit); add-ons
  // are flat. Always server-computed — the client never supplies an amount.
  let pricing = null;
  if (kind === "plan") {
    // Already on this tier (or higher)? No new order — prevents double purchase.
    if (tierRank(user.subscription) >= tierRank(plan)) {
      const error = new Error("You are already on this plan or higher.");
      error.statusCode = 400;
      error.code = "ALREADY_SUBSCRIBED";
      throw error;
    }
    pricing = quotePlan(plan, user, await getUpgradeCredit(user));
  } else {
    await validateAddonTarget({ productId, user });
  }
  const amount = pricing ? pricing.payableInPaise : def.amountInPaise;
  const upgrade = pricing?.upgradeFrom
    ? {
        upgrade_credit: pricing.creditInPaise,
        upgrade_from_tier: pricing.upgradeFrom,
        upgrade_from_payment_id: pricing.upgradeFromPaymentId,
      }
    : null;

  // Global unpaid cap (checked before reuse so abandoned orders accumulate
  // toward the limit instead of being silently bypassed).
  const unpaidCount = await Payment.countDocuments({
    user_id: user._id,
    status: PAYMENT_STATUS.CREATED,
  });
  if (unpaidCount >= MAX_UNPAID_ORDERS) {
    const error = new Error(
      "Too many pending orders. Please complete or wait before creating a new one.",
    );
    error.statusCode = 400;
    error.code = "TOO_MANY_ORDERS";
    throw error;
  }

  // Idempotent reuse: return the fresh unpaid order instead of minting another.
  // Only resume a pending order at the CURRENT price for this user, so an
  // order created before an offer or upgrade credit applied (or expired) is
  // never reused.
  const existing = await Payment.findOne({
    user_id: user._id,
    plan,
    amount,
    ...(kind === "addon"
      ? { product_id: productId }
      : { upgrade_from_payment_id: upgrade?.upgrade_from_payment_id || null }),
    status: PAYMENT_STATUS.CREATED,
    createdAt: { $gte: new Date(Date.now() - ORDER_REUSE_WINDOW_MS) },
  })
    .sort({ createdAt: -1 })
    .lean();
  const upgradeView = upgrade
    ? { upgradeFrom: upgrade.upgrade_from_tier, credit: upgrade.upgrade_credit }
    : {};
  if (existing) {
    return {
      orderId: existing.razorpay_order_id,
      amount: existing.amount,
      currency: existing.currency,
      plan,
      ...(kind === "addon" ? { productId: String(existing.product_id) } : upgradeView),
      reused: true,
    };
  }

  const receipt = `ord_${nanoid(12)}`;
  const razorpay = getRazorpay();
  let rzpOrder;
  try {
    rzpOrder = await razorpay.orders.create({
      amount,
      currency: PAYMENT_CONFIG.currency,
      receipt,
      notes: {
        userId: String(user._id),
        plan,
        ...(kind === "addon"
          ? { productId: String(productId), durationHours: String(def.durationHours) }
          : {
              subscriptionType: ACTIVE_SUBSCRIPTION_TYPE,
              ...(pricing?.offer ? { offer: pricing.offer } : {}),
              ...(upgrade
                ? {
                    upgradeFrom: upgrade.upgrade_from_tier,
                    upgradeCredit: String(upgrade.upgrade_credit),
                  }
                : {}),
            }),
      },
    });
  } catch (err) {
    // Log provider details server-side only; client keeps a generic message.
    console.error("Razorpay orders.create failed:", {
      statusCode: err?.statusCode,
      error: err?.error,
    });
    const error = new Error("Unable to initiate payment. Please try again.");
    error.statusCode = 502;
    throw error;
  }

  await Payment.create({
    user_id: user._id,
    plan,
    ...(kind === "addon" ? { product_id: productId } : {}),
    subscription_type: ACTIVE_SUBSCRIPTION_TYPE,
    amount,
    ...(upgrade || {}),
    currency: PAYMENT_CONFIG.currency,
    receipt,
    razorpay_order_id: rzpOrder.id,
    status: PAYMENT_STATUS.CREATED,
  });

  return {
    orderId: rzpOrder.id,
    amount,
    currency: PAYMENT_CONFIG.currency,
    plan,
    ...(kind === "addon" ? { productId: String(productId) } : upgradeView),
    reused: false,
  };
};

/**
 * Viewer-specific plan prices for the pricing page (display only — orders
 * re-derive the amount server-side in createOrder). Rupees.
 *  amount     — the plan's price for this viewer (offers included)
 *  payable    — what checkout charges now (amount minus upgrade credit)
 *  credit     — what they already paid for their current, lower plan
 */
export const getPricingForViewer = async (user) => {
  let credit = null;
  if (user) {
    try {
      credit = await getUpgradeCredit(user);
    } catch (err) {
      // Display only: fall back to full prices; createOrder recomputes.
      console.error("Upgrade credit lookup failed:", err?.message);
    }
  }
  const view = (tier) => {
    const quote = quotePlan(tier, user, credit);
    if (!quote) return null;
    return {
      amount: quote.amountInPaise / 100,
      baseAmount: quote.baseAmountInPaise / 100,
      offer: quote.offer,
      payable: quote.payableInPaise / 100,
      credit: quote.creditInPaise / 100,
      upgradeFrom: quote.upgradeFrom,
    };
  };
  const pro = view(USER_TIER.PRO);
  const proPlus = view(USER_TIER.PRO_PLUS);
  return {
    subscriptionType: ACTIVE_SUBSCRIPTION_TYPE,
    currency: PAYMENT_CONFIG.currency,
    offer: pro?.offer || proPlus?.offer || null,
    plans: { pro, pro_plus: proPlus },
  };
};

const verifySignature = ({ orderId, paymentId, signature }) => {
  const { RAZORPAY_KEY_SECRET } = process.env;
  if (!RAZORPAY_KEY_SECRET) {
    const error = new Error("Payments are not configured.");
    error.statusCode = 503;
    throw error;
  }
  const expected = crypto
    .createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  // Timing-safe compare on equal-length hex buffers.
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(String(signature || ""), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export const verifyPayment = async ({ orderId, paymentId, signature, user }) => {
  if (!orderId || !paymentId || !signature) {
    const error = new Error("Incomplete payment details.");
    error.statusCode = 400;
    throw error;
  }

  const payment = await Payment.findOne({
    razorpay_order_id: orderId,
    user_id: user._id,
  });
  if (!payment) {
    const error = new Error("Order not found.");
    error.statusCode = 404;
    throw error;
  }

  // Already processed? Return current state — safe for double-submit/retry.
  if (payment.status === PAYMENT_STATUS.VERIFIED) {
    return { alreadyVerified: true, plan: payment.plan };
  }  if (
    payment.status === PAYMENT_STATUS.FAILED ||
    payment.status === PAYMENT_STATUS.EXPIRED ||
    payment.status === PAYMENT_STATUS.CANCELLED
  ) {
    const error = new Error("This order is no longer payable. Please create a new order.");
    error.statusCode = 400;
    throw error;
  }

  // 1. Cryptographic check first (no network needed).
  if (!verifySignature({ orderId, paymentId, signature })) {
    await Payment.updateOne(
      { _id: payment._id, status: PAYMENT_STATUS.CREATED },
      { $set: { status: PAYMENT_STATUS.FAILED } },
    );
    const error = new Error("Payment verification failed.");
    error.statusCode = 400;
    throw error;
  }

  // 2. Server-to-server cross-check: the order must be paid for the exact
  // amount we recorded. Defeats amount tampering and order-id swapping.
  const razorpay = getRazorpay();
  let rzpOrder;
  try {
    rzpOrder = await razorpay.orders.fetch(orderId);
  } catch (fetchErr) {
    console.error("Razorpay orders.fetch failed:", {
      statusCode: fetchErr?.statusCode,
      error: fetchErr?.error,
    });
    const error = new Error("Unable to confirm payment. Please try again.");
    error.statusCode = 502;
    throw error;
  }
  if (
    rzpOrder.status !== "paid" ||
    Number(rzpOrder.amount) !== Number(payment.amount) ||
    String(rzpOrder.currency || "").toUpperCase() !== String(payment.currency).toUpperCase()
  ) {
    await Payment.updateOne(
      { _id: payment._id, status: PAYMENT_STATUS.CREATED },
      { $set: { status: PAYMENT_STATUS.FAILED } },
    );
    const error = new Error("Payment amount mismatch. Please contact support.");
    error.statusCode = 400;
    throw error;
  }

  // 2b. Payment-entity cross-check: fetch the payment itself and assert it
  // belongs to this order and is captured. Best-effort — a fetch failure
  // falls back to the order check above and never breaks verification.
  try {
    const rzpPayment = await razorpay.payments.fetch(paymentId);
    if (String(rzpPayment.order_id) !== String(orderId)) {
      await Payment.updateOne(
        { _id: payment._id, status: PAYMENT_STATUS.CREATED },
        { $set: { status: PAYMENT_STATUS.FAILED } },
      );
      const error = new Error("Payment verification failed.");
      error.statusCode = 400;
      throw error;
    }
    if (rzpPayment.status && !["captured", "authorized"].includes(rzpPayment.status)) {
      console.error("Razorpay payment not captured:", {
        paymentId,
        status: rzpPayment.status,
      });
    }
  } catch (fetchErr) {
    if (fetchErr?.statusCode === 400) throw fetchErr;
    // Provider fetch failed (network/permissions): log and continue with
    // the order-level proof already established above.
    console.error("Razorpay payments.fetch failed (best-effort):", {
      statusCode: fetchErr?.statusCode,
      error: fetchErr?.error,
    });
  }

  // 3. Atomic claim: only one concurrent verify can flip created -> verified.
  // Losers fall into the alreadyVerified path below via re-read.
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, status: PAYMENT_STATUS.CREATED },
    {
      $set: {
        status: PAYMENT_STATUS.VERIFIED,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
        verified_at: new Date(),
      },
    },
    { new: true },
  );
  if (!claimed) {
    // Lost the race (duplicate request / webhook already handled it).
    const current = await Payment.findById(payment._id).lean();
    if (current?.status === PAYMENT_STATUS.VERIFIED) {
      return { alreadyVerified: true, plan: current.plan };
    }
    const error = new Error("Payment could not be confirmed. Please contact support.");
    error.statusCode = 409;
    throw error;
  }

  // 4. Single fulfillment point for the claimed payment.
  if (isBoostAddon(payment.plan)) {
    const addon = getBoostAddon(payment.plan);
    try {
      const { product } = await applyPurchasedBoost({
        productId: payment.product_id,
        user: {
          _id: payment.user_id,
          subscription: user.subscription,
          campus_id: user.campus_id,
        },
        durationHours: addon.durationHours,
      });
      return { alreadyVerified: false, plan: payment.plan, product };
    } catch (applyErr) {
      // Money moved but the listing can't take the boost (e.g. unlisted
      // mid-checkout). Payment stays VERIFIED for support reconciliation —
      // never silently swallow.
      const error = new Error(
        "Payment received, but the boost could not be applied. Please contact support with your order ID.",
      );
      error.statusCode = 409;
      error.code = "BOOST_APPLY_FAILED";
      throw error;
    }
  }

  const subscription = await activateTier({
    userId: payment.user_id,
    plan: payment.plan,
    paymentId: payment._id,
  });

  return { alreadyVerified: false, plan: payment.plan, subscription };
};

// Verify Razorpay webhook signature over the RAW request body.
export const verifyWebhookSignature = (rawBody, signature) => {
  const { RAZORPAY_WEBHOOK_SECRET } = process.env;
  if (!RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  const expected = crypto
    .createHmac("sha256", RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(String(signature), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Reconcile async events. Fully idempotent: repeated deliveries converge
// to the same state and never double-activate (activateTier is upsert-based
// and verify-claim is the only writer of VERIFIED).
export const handleWebhookEvent = async (event) => {
  const type = event?.event;
  // payment.* events carry payload.payment.entity; refund.* events carry
  // payload.refund.entity instead.
  const entity =
    event?.payload?.payment?.entity || event?.payload?.refund?.entity;
  if (!type || !entity) return { handled: false };

  if (type === "payment.captured") {
    const orderId = entity.order_id;
    const paymentId = entity.id;
    if (!orderId || !paymentId) return { handled: false };

    const payment = await Payment.findOne({ razorpay_order_id: orderId });
    if (!payment) return { handled: false };

    if (payment.status === PAYMENT_STATUS.VERIFIED) {
      return { handled: true, deduped: true };
    }

    // Amount guard, same as verify path.
    if (
      Number(entity.amount) !== Number(payment.amount) ||
      String(entity.currency || "").toUpperCase() !== String(payment.currency).toUpperCase()
    ) {
      return { handled: true, deduped: false, mismatch: true };
    }

    const claimed = await Payment.findOneAndUpdate(
      { _id: payment._id, status: PAYMENT_STATUS.CREATED },
      {
        $set: {
          status: PAYMENT_STATUS.VERIFIED,
          razorpay_payment_id: paymentId,
          verified_at: new Date(),
        },
      },
      { new: true },
    );
    if (claimed) {
      if (isBoostAddon(payment.plan)) {
        const addon = getBoostAddon(payment.plan);
        try {
          const { default: UserModel } = await import("../models/User.model.js");
          const buyer = await UserModel.findById(payment.user_id)
            .select("subscription campus_id")
            .lean();
          await applyPurchasedBoost({
            productId: payment.product_id,
            user: {
              _id: payment.user_id,
              subscription: buyer?.subscription,
              campus_id: buyer?.campus_id,
            },
            durationHours: addon.durationHours,
          });
        } catch {
          // VERIFIED payment retained for support reconciliation.
        }
      } else {
        await activateTier({
          userId: payment.user_id,
          plan: payment.plan,
          paymentId: payment._id,
        });
      }
    }
    return { handled: true, deduped: !claimed };
  }

  if (type === "payment.failed") {
    const orderId = entity.order_id;
    if (!orderId) return { handled: false };
    await Payment.updateOne(
      { razorpay_order_id: orderId, status: PAYMENT_STATUS.CREATED },
      { $set: { status: PAYMENT_STATUS.FAILED } },
    );
    return { handled: true };
  }

  // Refund + dispute events: revoke ONLY what this payment bought, and only
  // once the money has actually left the merchant account in full.
  //  - refund.processed / payment.refunded: full refund completed.
  //    (refund.created can still fail, and refund.failed means nothing was
  //    returned; both previously downgraded the buyer.)
  //  - payment.dispute.lost: chargeback decided against us.
  //    (dispute.created/under_review can still be won.)
  //  - Partial refunds keep the entitlement (goodwill credit, not a reversal).
  //  - A boost add-on refund revokes that listing's boost; it no longer
  //    downgrades the buyer's subscription plan.
  //  - A plan refund takes back only what that payment bought: refunding
  //    an upgrade top-up steps back to the plan it upgraded from; refunding
  //    an old payment that no longer backs the current tier changes nothing
  //    (see revokePlanPayment).
  const REVOKING_EVENTS = ["refund.processed", "payment.refunded", "payment.dispute.lost"];
  if (REVOKING_EVENTS.includes(type)) {
    try {
      const paymentRef =
        type === "payment.refunded" ? entity.id : entity.payment_id || entity.id;
      const orderRef = entity.order_id;
      const query = paymentRef
        ? { razorpay_payment_id: paymentRef }
        : orderRef
          ? { razorpay_order_id: orderRef }
          : null;
      if (!query) return { handled: true };
      const payment = await Payment.findOne(query);
      if (!payment) return { handled: true };
      if (payment.status === PAYMENT_STATUS.REFUNDED) {
        return { handled: true, deduped: true };
      }

      const refundedAmount =
        type === "payment.refunded"
          ? Number(entity.amount_refunded || 0)
          : type === "refund.processed"
            ? Number(entity.amount || 0)
            : Number(payment.amount); // lost dispute = full reversal
      if (refundedAmount < Number(payment.amount)) {
        console.warn(
          `[Billing] partial refund on ${payment.razorpay_order_id} (${refundedAmount}/${payment.amount}) — entitlement kept`,
        );
        return { handled: true, partial: true };
      }

      // Atomic claim so a duplicate delivery can't revoke twice.
      const claimed = await Payment.findOneAndUpdate(
        { _id: payment._id, status: { $ne: PAYMENT_STATUS.REFUNDED } },
        { $set: { status: PAYMENT_STATUS.REFUNDED, refunded_at: new Date() } },
        { new: true },
      );
      if (!claimed) return { handled: true, deduped: true };

      if (isBoostAddon(payment.plan)) {
        try {
          const [{ default: Boost }, { default: Product }] = await Promise.all([
            import("../models/Boost.model.js"),
            import("../models/Product.model.js"),
          ]);
          if (payment.product_id) {
            await Boost.deleteMany({ product_id: payment.product_id, status: "active" });
            await Product.updateOne(
              { _id: payment.product_id },
              { $set: { is_boosted: false }, $unset: { boost_expires_at: "", boost_tier: "" } },
            );
          }
        } catch (boostErr) {
          console.error("Refund boost revoke failed (best-effort):", boostErr?.message);
        }
      } else {
        try {
          await revokePlanPayment(payment, `refund:${type}`);
        } catch (downgradeErr) {
          console.error("Refund downgrade failed (best-effort):", downgradeErr?.message);
        }
      }
    } catch (refundErr) {
      console.error("Refund webhook handling failed:", refundErr?.message);
    }
    return { handled: true };
  }

  return { handled: false };
};
