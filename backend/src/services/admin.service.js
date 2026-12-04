import mongoose from "mongoose";
import User from "../models/User.model.js";
import Product from "../models/Product.model.js";
import Campus from "../models/Campus.model.js";
import Report from "../models/Report.model.js";
import { nightPostQueueDetails } from "./hostel.service.js";
import AuditLog from "../models/AuditLog.model.js";
import Deal from "../models/deal.model.js";
import Payment from "../models/Payment.model.js";
import { JobState } from "../models/JobRun.model.js";
import {
  USER_ROLES,
  USER_STATUS,
  PRODUCT_STATUS,
  REPORT_STATUS,
  REPORT_REASONS,
  DEAL_STATUS,
  PAYMENT_STATUS,
} from "../config/constants.js";
import {
  campusIn,
  campusMatch,
  countScoped,
  dealScopeStages,
  paymentScopeStages,
  reportScopeStages,
} from "./campusScope.service.js";

const { ObjectId } = mongoose.Types;

// ─── Dashboard ─────────────────────────────────────────────────────────────

const STAFF_AND_USERS = { $in: [USER_ROLES.USER, USER_ROLES.SUPPORT] };

/**
 * Month-to-date vs the SAME number of days last month. Comparing a partial
 * month against a full one made every trend read negative early on.
 */
const comparisonWindows = (now = new Date()) => {
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const elapsed = now.getTime() - startOfMonth.getTime();
  // Clamp so e.g. Mar 31 compares against the whole of February.
  const prevEnd = new Date(Math.min(startOfPrevMonth.getTime() + elapsed, startOfMonth.getTime()));
  return {
    current: { $gte: startOfMonth, $lte: now },
    previous: { $gte: startOfPrevMonth, $lt: prevEnd },
  };
};

// Percent change, or null when there is no baseline to compare against.
export const percentChange = (current, previous) => {
  if (!previous) return null;
  const diff = Math.round(((current - previous) / previous) * 100);
  return diff >= 0 ? `+${diff}%` : `${diff}%`;
};

/**
 * scope: null (every campus) or campus ids — limits every number to those
 * campuses. can(section): counts for sections the caller can't view are 0,
 * and recent activity needs audit log access.
 */
export const getDashboardMetrics = async ({ scope = null, can = () => true } = {}) => {
  const { current, previous } = comparisonWindows();
  const people = { role: STAFF_AND_USERS, ...campusMatch(scope) };
  const inCampus = campusMatch(scope);
  const dealStages = dealScopeStages(scope);
  const paymentStages = paymentScopeStages(scope);
  const zero = () => Promise.resolve(0);

  // One pass per collection, summing every number with conditions, instead
  // of a separate count per number (26 round trips became 10). Fewer
  // connection slots held, so student requests don't queue behind this.
  const rangeChecks = (expr, range) =>
    Object.entries(range).map(([op, value]) => ({ [op]: [expr, value] }));
  const sumIf = (conds, value = 1) => ({ $sum: { $cond: [{ $and: conds }, value, 0] } });
  const firstRow = (rows) => rows?.[0] || {};

  const userRollup = User.aggregate([
    { $match: people },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        active: sumIf([{ $eq: ["$status", USER_STATUS.ACTIVE] }]),
        suspended: sumIf([{ $eq: ["$status", USER_STATUS.SUSPENDED] }]),
        inactive: sumIf([{ $eq: ["$status", USER_STATUS.INACTIVE] }]),
        now: sumIf(rangeChecks("$createdAt", current)),
        prev: sumIf(rangeChecks("$createdAt", previous)),
      },
    },
  ]).then(firstRow);

  const productRollup = Product.aggregate([
    { $match: { is_deleted: false, ...inCampus } },
    {
      $group: {
        _id: null,
        listed: sumIf([{ $eq: ["$status", PRODUCT_STATUS.LISTED] }]),
        blocked: sumIf([{ $eq: ["$status", PRODUCT_STATUS.BLOCKED] }]),
        autoHidden: sumIf([{ $eq: [{ $type: "$auto_hidden_at" }, "date"] }]),
        now: sumIf(rangeChecks("$createdAt", current)),
        prev: sumIf(rangeChecks("$createdAt", previous)),
      },
    },
  ]).then(firstRow);

  // Completed deals: when = completed_at, or updatedAt for legacy rows.
  const dealWhen = { $ifNull: ["$completed_at", "$updatedAt"] };
  const dealRollup = Deal.aggregate([
    { $match: { status: DEAL_STATUS.COMPLETED } },
    ...dealStages,
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        // Deal prices are stored in rupees.
        volume: { $sum: "$current_price" },
        now: sumIf(rangeChecks(dealWhen, current)),
        prev: sumIf(rangeChecks(dealWhen, previous)),
        volumeNow: sumIf(rangeChecks(dealWhen, current), "$current_price"),
        volumePrev: sumIf(rangeChecks(dealWhen, previous), "$current_price"),
      },
    },
  ])
    .then(firstRow)
    .catch(() => ({}));

  // Verified payments (paise): when = verified_at, or createdAt.
  const paidWhen = { $ifNull: ["$verified_at", "$createdAt"] };
  const paymentRollup = Payment.aggregate([
    { $match: { status: PAYMENT_STATUS.VERIFIED } },
    ...paymentStages,
    {
      $group: {
        _id: null,
        total: { $sum: "$amount" },
        now: sumIf(rangeChecks(paidWhen, current), "$amount"),
        prev: sumIf(rangeChecks(paidWhen, previous), "$amount"),
      },
    },
  ])
    .then(firstRow)
    .catch(() => ({}));

  const [
    users,
    products,
    deals,
    payments,
    pendingReports,
    pendingGenderRequests,
    failingJobs,
    activeCampusesList,
    campusDistributionRaw,
    recentAuditLogs,
  ] = await Promise.all([
    userRollup,
    productRollup,
    dealRollup,
    paymentRollup,
    can("reports") ? countScoped(Report, { status: REPORT_STATUS.PENDING }, reportScopeStages(scope)) : zero(),
    can("genderRequests") ? User.countDocuments({ "genderChangeRequest.status": "pending", ...inCampus }).catch(() => 0) : zero(),
    can("jobs") ? JobState.countDocuments({ last_status: "failed" }).catch(() => 0) : zero(),
    // One read serves both the count and the users-by-campus rows below.
    Campus.find({ is_active: true, ...(scope ? { _id: { $in: scope } } : {}) }).select("name").lean(),
    User.aggregate([
      { $match: { role: STAFF_AND_USERS, campus_id: scope ? campusIn(scope) : { $ne: null } } },
      // Legacy accounts may hold campus_id as a string; normalise first.
      { $addFields: { campusObjId: { $convert: { input: "$campus_id", to: "objectId", onError: null, onNull: null } } } },
      { $match: { campusObjId: { $ne: null } } },
      { $group: { _id: "$campusObjId", count: { $sum: 1 } } },
      { $lookup: { from: Campus.collection.name, localField: "_id", foreignField: "_id", as: "campus" } },
      { $project: { campusName: { $arrayElemAt: ["$campus.name", 0] }, count: 1 } },
    ]).catch(() => []),
    can("auditLog") ? AuditLog.find({}).sort({ createdAt: -1 }).limit(8).lean() : Promise.resolve([]),
  ]);

  const totalUsers = users.total || 0;
  const activeUsers = users.active || 0;
  const suspendedUsers = users.suspended || 0;
  const inactiveUsers = users.inactive || 0;
  const usersNow = users.now || 0;
  const usersPrev = users.prev || 0;
  const listedProducts = products.listed || 0;
  const blockedProducts = products.blocked || 0;
  const autoHiddenListings = can("listings") ? products.autoHidden || 0 : 0;
  const productsNow = products.now || 0;
  const productsPrev = products.prev || 0;
  const completedDeals = deals.count || 0;
  const dealVolumeRupees = deals.volume || 0;
  const dealsNow = deals.now || 0;
  const dealsPrev = deals.prev || 0;
  const volumeNow = deals.volumeNow || 0;
  const volumePrev = deals.volumePrev || 0;
  const platformRevenuePaise = payments.total || 0;
  const revenueNow = payments.now || 0;
  const revenuePrev = payments.prev || 0;

  // Users by campus: every active campus appears, even with zero users.
  const countMap = new Map();
  for (const row of campusDistributionRaw) {
    if (row.campusName) countMap.set(row.campusName, row.count);
  }
  for (const campus of activeCampusesList) {
    if (!countMap.has(campus.name)) countMap.set(campus.name, 0);
  }
  const combinedCampuses = Array.from(countMap, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
  const totalCampusUsers = combinedCampuses.reduce((sum, c) => sum + c.count, 0) || totalUsers;
  const usersByCampus = combinedCampuses.slice(0, 6).map((c) => ({
    name: c.name,
    count: c.count,
    percentage: totalCampusUsers > 0 ? Math.round((c.count / totalCampusUsers) * 100) : 0,
  }));

  const toRupees = (paise) => Math.round((paise || 0) / 100);

  return {
    stats: {
      totalUsers: totalUsers || 0,
      activeUsers: activeUsers || 0,
      suspendedUsers: suspendedUsers || 0,
      inactiveUsers: inactiveUsers || 0,
      listedProducts: listedProducts || 0,
      blockedProducts: blockedProducts || 0,
      pendingReports: pendingReports || 0,
      pendingGenderRequests: pendingGenderRequests || 0,
      // Listings hidden automatically by the report threshold, awaiting review.
      autoHiddenListings: autoHiddenListings || 0,
      // Background jobs whose latest run failed.
      failingJobs: failingJobs || 0,
      activeCampuses: activeCampusesList.length,
      // Completed peer-to-peer deals and their total value (GMV), rupees.
      completedDeals: completedDeals || 0,
      dealVolume: Math.round(dealVolumeRupees || 0),
      // Money paid to Unideals itself (subscriptions, boosts), rupees.
      platformRevenue: toRupees(platformRevenuePaise),
      monthToDate: {
        newUsers: usersNow,
        newListings: productsNow,
        completedDeals: dealsNow,
        dealVolume: Math.round(volumeNow),
        platformRevenue: toRupees(revenueNow),
      },
      usersByCampus,
      trends: {
        users: percentChange(usersNow, usersPrev),
        products: percentChange(productsNow, productsPrev),
        orders: percentChange(dealsNow, dealsPrev),
        dealVolume: percentChange(volumeNow, volumePrev),
        revenue: percentChange(revenueNow, revenuePrev),
      },
    },
    recentActivity: recentAuditLogs.map((log) => ({
      id: log._id.toString(),
      actor_name: log.actor_name,
      actor_role: log.actor_role,
      action: log.action,
      target_type: log.target_type,
      target_id: log.target_id?.toString(),
      target_snapshot: log.target_snapshot,
      metadata: log.metadata,
      createdAt: log.createdAt,
    })),
  };
};

// ─── User Details ──────────────────────────────────────────────────────────

export const getUserDetails = async (userId) => {
  if (!ObjectId.isValid(userId)) throw new Error("Invalid user id");

  const [user, listingsCount, recentProducts, reportCount] = await Promise.all([
    User.findOne({ _id: userId, role: { $in: [USER_ROLES.USER, USER_ROLES.SUPPORT] } })
      .select(
        "name email avatar mobile gender genderSource role status campus_id subscription createdAt last_login_date gamification is_college_verified college_verified_at email_digest_enabled email_digest_sent_at password_set",
      )
      .populate("campus_id", "name short_name slug")
      .lean(),
    Product.countDocuments({ seller_id: userId, is_deleted: false }),
    Product.find({ seller_id: userId, is_deleted: false })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("title selling_price status images category createdAt")
      .lean(),
    Report.countDocuments({ target_id: userId, target_model: "User" }),
  ]);

  if (!user) throw new Error("User not found");

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    mobile: user.mobile,
    gender: user.gender,
    genderSource: user.genderSource || null,
    role: user.role,
    status: user.status,
    subscription: user.subscription,
    // Verified tick only; the college address itself is never shown to staff.
    isCollegeVerified: Boolean(user.is_college_verified),
    collegeVerifiedAt: user.college_verified_at || null,
    // false = Google-only account, no password set yet. null = unknown
    // (account predates the flag). Never the password itself.
    passwordSet: typeof user.password_set === "boolean" ? user.password_set : null,
    // Unread-notification email digest (emailAlerts.service.js).
    emailDigestEnabled: user.email_digest_enabled !== false,
    emailDigestSentAt: user.email_digest_sent_at || null,
    campus: user.campus_id
      ? {
          id: user.campus_id._id?.toString(),
          name: user.campus_id.name,
          short_name: user.campus_id.short_name,
          slug: user.campus_id.slug,
        }
      : null,
    listingsCount,
    reportCount,
    gamification: {
      level: user.gamification?.level ?? 1,
      total_xp: user.gamification?.total_xp ?? 0,
      rank_title: user.gamification?.rank_title ?? "Seedling",
    },
    recentProducts: recentProducts.map((p) => ({
      id: p._id.toString(),
      title: p.title,
      price: p.selling_price,
      status: p.status,
      category: p.category,
      image: p.images?.[0]?.url ?? null,
      createdAt: p.createdAt,
    })),
    joinedAt: user.createdAt,
    lastLoginAt: user.last_login_date,
  };
};

// ─── Product Details ───────────────────────────────────────────────────────

export const getProductDetails = async (productId) => {
  if (!ObjectId.isValid(productId)) throw new Error("Invalid product id");

  const [product, reportCount, recentReports] = await Promise.all([
    Product.findById(productId)
      .populate("seller_id", "name email avatar status")
      .populate("campus_id", "name short_name slug")
      .lean(),
    Report.countDocuments({ target_id: productId, target_model: "Product" }),
    Report.find({ target_id: productId, target_model: "Product", status: REPORT_STATUS.PENDING })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("reporter_id", "name email")
      .lean(),
  ]);

  if (!product) throw new Error("Product not found");

  return {
    id: product._id.toString(),
    title: product.title,
    description: product.description,
    category: product.category,
    condition: product.condition,
    status: product.status,
    price: product.selling_price,
    original_price: product.original_price,
    is_negotiable: product.is_negotiable,
    payment_preference: product.payment_preference,
    images: (product.images || []).map((img) => ({
      url: img.url,
      fileId: img.fileId,
    })),
    is_deleted: product.is_deleted,
    auto_hidden_at: product.auto_hidden_at || null,
    auto_hidden_report_count: product.auto_hidden_report_count || 0,
    views_count: product.views_count,
    reportCount,
    seller: product.seller_id
      ? {
          id: product.seller_id._id?.toString(),
          name: product.seller_id.name,
          email: product.seller_id.email,
          avatar: product.seller_id.avatar,
          status: product.seller_id.status,
        }
      : null,
    campus: product.campus_id
      ? {
          id: product.campus_id._id?.toString(),
          name: product.campus_id.name,
          short_name: product.campus_id.short_name,
          slug: product.campus_id.slug,
        }
      : null,
    pickup_address: product.pickup_address_snapshot,
    recentReports: recentReports.map((r) => ({
      id: r._id.toString(),
      reason: r.reason,
      description: r.description,
      status: r.status,
      reporter: r.reporter_id
        ? { name: r.reporter_id.name, email: r.reporter_id.email }
        : null,
      createdAt: r.createdAt,
    })),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
};

// ─── Moderation Queue ─────────────────────────────────────────────────────

/**
 * Build the moderation queue: groups pending reports by their target,
 * sorted by report count descending (highest priority first).
 */
// Report-count ranges behind the queue's priority badge.
const PRIORITY_COUNTS = { high: { $gte: 5 }, medium: { $gte: 2, $lt: 5 }, low: { $lt: 2 } };

export const getModerationQueue = async (query = {}, scope = null) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const targetModelFilter = query.target_model
    ? { target_model: query.target_model }
    : {};

  // Aggregate pending reports grouped by target
  const pipeline = [
    { $match: { status: REPORT_STATUS.PENDING, ...targetModelFilter } },
    // Campus limit: only reports about the caller's campuses.
    ...reportScopeStages(scope),
    {
      $group: {
        _id: { target_id: "$target_id", target_model: "$target_model" },
        reportCount: { $sum: 1 },
        reasons: { $addToSet: "$reason" },
        latestReport: { $max: "$createdAt" },
        firstReport: { $min: "$createdAt" },
        // Any report filed from a chat (evidence available).
        hasChat: { $max: { $cond: [{ $ifNull: ["$conversation_id", false] }, 1, 0] } },
      },
    },
    // Optional chart drill-downs: items with an open report for `reason`, or
    // listing/user items at a priority (same thresholds as the badge below).
    ...(Object.values(REPORT_REASONS).includes(query.reason) ? [{ $match: { reasons: query.reason } }] : []),
    ...(PRIORITY_COUNTS[query.priority]
      ? [{ $match: { "_id.target_model": { $in: ["Product", "User"] }, reportCount: PRIORITY_COUNTS[query.priority] } }]
      : []),
    { $sort: { reportCount: -1, latestReport: -1 } },
    {
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [aggResult] = await Report.aggregate(pipeline);
  const total = aggResult?.total?.[0]?.count || 0;
  const groups = aggResult?.data || [];

  // Now hydrate each group with the target details
  const productIds = groups
    .filter((g) => g._id.target_model === "Product")
    .map((g) => g._id.target_id);
  const userIds = groups
    .filter((g) => g._id.target_model === "User")
    .map((g) => g._id.target_id);
  const supportIds = groups
    .filter((g) => g._id.target_model === "Support")
    .map((g) => g._id.target_id);

  const nightPostIds = groups
    .filter((g) => g._id.target_model === "NightPost")
    .map((g) => g._id.target_id);

  const [products, users, supportTickets, nightPostMap] = await Promise.all([
    productIds.length
      ? Product.find({ _id: { $in: productIds } })
          .select("title status selling_price images category is_deleted seller_id")
          .populate("seller_id", "name email")
          .lean()
      : [],
    userIds.length
      ? User.find({ _id: { $in: userIds } })
          .select("name email avatar status")
          .lean()
      : [],
    supportIds.length
      ? Report.find({ target_id: { $in: supportIds } })
          .populate("reporter_id", "name email avatar")
          .lean()
      : [],
    nightPostQueueDetails(nightPostIds),
  ]);

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));
  const supportMap = new Map(supportTickets.map((s) => [s.target_id.toString(), s]));

  const queueItems = groups.map((g) => {
    const targetId = g._id.target_id.toString();
    const targetModel = g._id.target_model;
    let targetDetail = null;

    if (targetModel === "Product") {
      const p = productMap.get(targetId);
      if (p) {
        targetDetail = {
          id: targetId,
          type: "product",
          title: p.title,
          status: p.status,
          price: p.selling_price,
          category: p.category,
          image: p.images?.[0]?.url ?? null,
          is_deleted: p.is_deleted,
          seller: p.seller_id
            ? {
                id: p.seller_id._id?.toString(),
                name: p.seller_id.name,
                email: p.seller_id.email,
              }
            : null,
        };
      }
    } else if (targetModel === "User") {
      const u = userMap.get(targetId);
      if (u) {
        targetDetail = {
          id: targetId,
          type: "user",
          name: u.name,
          email: u.email,
          avatar: u.avatar,
          status: u.status,
        };
      }
    } else if (targetModel === "Support") {
      const s = supportMap.get(targetId);
      if (s) {
        targetDetail = {
          id: targetId,
          type: "support",
          title: s.reason || "Support Request",
          description: s.description,
          email: s.reporter_email || s.reporter_id?.email || "—",
          name: s.reporter_name || s.reporter_id?.name || "Visitor",
          reference: s.reference || "",
          support_type: s.support_type || "contact",
          priority: s.priority || "normal",
          status: s.status,
          createdAt: s.createdAt,
        };
      }
    } else if (targetModel === "NightPost") {
      targetDetail = nightPostMap.get(targetId) || null;
    }

    return {
      targetId,
      targetModel,
      reportCount: g.reportCount,
      hasChat: Boolean(g.hasChat),
      reasons: g.reasons,
      latestReport: g.latestReport,
      firstReport: g.firstReport,
      target: targetDetail,
      // Priority badge: high ≥5, medium ≥2, low = 1
      priority:
        targetModel === "Support" && targetDetail?.priority
          ? targetDetail.priority
          : g.reportCount >= 5 ? "high" : g.reportCount >= 2 ? "medium" : "low",
    };
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    data: queueItems,
    pagination: { total, page, limit, totalPages },
  };
};

// ─── Report Quick Actions ─────────────────────────────────────────────────


