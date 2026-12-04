import mongoose from "mongoose";
import Product from "../models/Product.model.js";
import User from "../models/User.model.js";
import Campus from "../models/Campus.model.js";
import { USER_ROLES, USER_STATUS } from "../config/constants.js";
import {
  buildPagination,
  escapeRegex,
  toPositiveInt,
} from "../utils/adminQuery.js";
import { notifyRoleAssigned, notifyUser } from "./notification.service.js";
import GenderIdCard from "../models/GenderIdCard.model.js";
import { deleteIdCard } from "./genderRequest.service.js";
import { clearHostelIfGenderIneligible } from "./nightMart.service.js";
import { campusMatch, withCampusScope } from "./campusScope.service.js";

const { ObjectId } = mongoose.Types;

export const getUsers = async (query = {}, scope = null) => {
  const page = toPositiveInt(query.page, 1);
  const limit = toPositiveInt(query.limit, 5, 50);
  const skip = (page - 1) * limit;

  const match = {
    role: { $in: [USER_ROLES.USER, USER_ROLES.SUPPORT] },
  };

  if (query.status) {
    if (!Object.values(USER_STATUS).includes(query.status)) {
      throw new Error("Invalid user status filter");
    }
    match.status = query.status;
  }

  // Campus filter: accepts a campus id or slug. Unknown values match nothing
  // rather than silently returning every user.
  if (typeof query.campus === "string" && query.campus.trim()) {
    const campusKey = query.campus.trim();
    if (ObjectId.isValid(campusKey)) {
      match.campus_id = new ObjectId(campusKey);
    } else {
      const campusDoc = await Campus.findOne({ slug: campusKey.toLowerCase() }).select("_id").lean();
      match.campus_id = campusDoc ? campusDoc._id : null;
      if (!campusDoc) match._id = { $exists: false };
    }
  }

  if (query.search?.trim()) {
    const searchText = query.search.trim();
    const safeSearch = escapeRegex(searchText);
    match.$or = [
      { name: { $regex: safeSearch, $options: "i" } },
      { email: { $regex: safeSearch, $options: "i" } },
      ...(ObjectId.isValid(searchText)
        ? [{ _id: new ObjectId(searchText) }]
        : []),
    ];
  }

  // Filter + sort on indexes first; the per-row lookups (listing count,
  // campus) run only for the page being returned, never the whole match.
  const pipeline = [
    { $match: withCampusScope(match, scope) },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        data: [
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: Product.collection.name,
              localField: "_id",
              foreignField: "seller_id",
              pipeline: [{ $match: { is_deleted: false } }, { $count: "count" }],
              as: "listingStats",
            },
          },
          {
            $lookup: {
              from: Campus.collection.name,
              localField: "campus_id",
              foreignField: "_id",
              pipeline: [{ $project: { name: 1, short_name: 1, slug: 1 } }],
              as: "campus",
            },
          },
          {
            $project: {
              _id: 0,
              id: { $toString: "$_id" },
              name: 1,
              email: 1,
              avatar: 1,
              mobile: 1,
              gender: 1,
              role: 1,
              status: 1,
              campus: {
                $let: {
                  vars: { campus: { $arrayElemAt: ["$campus", 0] } },
                  in: {
                    id: { $toString: "$$campus._id" },
                    name: "$$campus.name",
                    short_name: "$$campus.short_name",
                    slug: "$$campus.slug",
                  },
                },
              },
              listings: { $ifNull: [{ $arrayElemAt: ["$listingStats.count", 0] }, 0] },
              joined: "$createdAt",
              createdAt: 1,
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [result] = await User.aggregate(pipeline);
  const total = result?.total?.[0]?.count || 0;

  return {
    data: result?.data || [],
    pagination: buildPagination(total, page, limit),
  };
};

export const updateUserStatus = async (userId, status) => {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }

  if (!Object.values(USER_STATUS).includes(status)) {
    throw new Error("Invalid user status");
  }

  const isDeactivation = status !== USER_STATUS.ACTIVE;

  const user = await User.findOneAndUpdate(
    { _id: userId, role: { $in: [USER_ROLES.USER, USER_ROLES.SUPPORT] } },
    {
      status,
      ...(isDeactivation
        ? {
            refresh_token: null,
            refresh_token_prev: null,
            refresh_token_prev_expires_at: null,
            $inc: { tokenVersion: 1 },
          }
        : {}),
    },
    { new: true, runValidators: true },
  )
    .select("name email avatar mobile gender role status createdAt")
    .lean();

  if (!user) {
    throw new Error("User not found");
  }

  // On suspend/deactivate: kill sessions (tokenVersion above), unlist live
  // listings, and revoke active boosts (best-effort, never fail the request).
  if (isDeactivation) {
    try {
      await Product.updateMany(
        { seller_id: user._id, is_deleted: false, status: "listed" },
        { $set: { status: "unlisted", is_boosted: false } },
      );
    } catch {
      // best-effort only
    }
    try {
      const Boost = (await import("../models/Boost.model.js")).default;
      await Boost.updateMany(
        { user_id: user._id, status: "active" },
        { $set: { status: "expired" } },
      );
    } catch {
      // best-effort only
    }
  }

  const listings = await Product.countDocuments({
    seller_id: user._id,
    is_deleted: false,
  });

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    mobile: user.mobile,
    gender: user.gender,
    role: user.role,
    status: user.status,
    listings,
    joined: user.createdAt,
    createdAt: user.createdAt,
  };
};

export const updateUserRole = async (userId, role) => {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user id");
  }

  if (![USER_ROLES.USER, USER_ROLES.SUPPORT].includes(role)) {
    throw new Error("Only support role can be assigned from the admin portal");
  }

  const targetUser = await User.findById(userId).select("role").lean();
  if (!targetUser) {
    throw new Error("User not found");
  }

  if (targetUser.role === USER_ROLES.ADMIN) {
    throw new Error("Admin roles cannot be changed via the admin portal");
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { role },
    { new: true, runValidators: true },
  )
    .select("name email avatar mobile gender role status createdAt")
    .lean();

  const listings = await Product.countDocuments({
    seller_id: user._id,
    is_deleted: false,
  });

  // Notify user when they are promoted to support — fire-and-forget
  if (role === USER_ROLES.SUPPORT && targetUser.role !== role) {
    notifyRoleAssigned({ userId, newRole: role }).catch(() => {});
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    mobile: user.mobile,
    gender: user.gender,
    role: user.role,
    status: user.status,
    listings,
    joined: user.createdAt,
    createdAt: user.createdAt,
  };
};

export const getUserStats = async (scope = null) => {
  const now = new Date();
  const people = { role: { $in: [USER_ROLES.USER, USER_ROLES.SUPPORT] }, ...campusMatch(scope) };
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
  const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfPreviousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    usersThisMonth,
    usersPrevMonth,
    newUsers30d,
    newUsersPrev30d,
  ] = await Promise.all([
    User.countDocuments(people),
    User.countDocuments({ ...people, status: USER_STATUS.ACTIVE }),
    User.countDocuments({ ...people, status: USER_STATUS.SUSPENDED }),
    User.countDocuments({ ...people, createdAt: { $gte: startOfCurrentMonth } }),
    User.countDocuments({ ...people, createdAt: { $gte: startOfPreviousMonth, $lt: startOfCurrentMonth } }),
    User.countDocuments({ ...people, createdAt: { $gte: thirtyDaysAgo } }),
    User.countDocuments({ ...people, createdAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } }),
  ]);

  const activePct = totalUsers > 0 ? Number(((activeUsers / totalUsers) * 100).toFixed(1)) : 0;
  const suspendedPct = totalUsers > 0 ? Number(((suspendedUsers / totalUsers) * 100).toFixed(1)) : 0;

  const totalGrowth = usersPrevMonth > 0
    ? Number((((usersThisMonth - usersPrevMonth) / usersPrevMonth) * 100).toFixed(1))
    : usersThisMonth > 0 ? 100 : 0;

  const newUsersGrowth = newUsersPrev30d > 0
    ? Number((((newUsers30d - newUsersPrev30d) / newUsersPrev30d) * 100).toFixed(1))
    : newUsers30d > 0 ? 100 : 0;

  return {
    totalUsers,
    totalGrowth,
    activeUsers,
    activePct,
    suspendedUsers,
    suspendedPct,
    newUsers30d,
    newUsersGrowth,
  };
};

// Gender change approval queue — scalable paginated query on the embedded
// pending subdoc (single index-friendly match, lean + limit clamped).
export const getGenderChangeRequests = async (query = {}, scope = null) => {
  const page = toPositiveInt(query.page, 1);
  const limit = toPositiveInt(query.limit, 20, 50);
  const skip = (page - 1) * limit;
  const match = { "genderChangeRequest.status": "pending", ...campusMatch(scope) };
  const [total, data] = await Promise.all([
    User.countDocuments(match),
    User.find(match)
      .select("name email gender genderSource genderChangeRequest createdAt")
      .sort({ "genderChangeRequest.requestedAt": -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);
  // Which requests still have their ID photo (it expires after 30 days).
  const withCard = data.length
    ? new Set((await GenderIdCard.find({ user_id: { $in: data.map((u) => u._id) } }).select("user_id").lean()).map((c) => String(c.user_id)))
    : new Set();
  return {
    data: data.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      gender: u.gender ?? null,
      genderSource: u.genderSource,
      requestedGender: u.genderChangeRequest?.requestedGender || null,
      requestedAt: u.genderChangeRequest?.requestedAt || null,
      hasIdCard: withCard.has(String(u._id)),
      idCardUrl: withCard.has(String(u._id)) ? `/api/admin/gender-requests/${u._id}/id-card` : null,
    })),
    pagination: buildPagination(total, page, limit),
  };
};

const GENDER_LABEL = { male: "Male", female: "Female", other: "Other" };

/**
 * Approve or reject. Either way the ID photo is deleted right after the
 * decision is saved, and the user is told the outcome. `note` (optional)
 * is shown to the user on a rejection.
 */
export const reviewGenderChangeRequest = async (userId, action, note = null) => {
  if (!ObjectId.isValid(userId)) throw new Error("Invalid user id");
  const act = String(action || "").toLowerCase();
  if (!["approve", "reject"].includes(act)) throw new Error("Invalid action");
  const user = await User.findById(userId).select("gender genderChangeRequest");
  if (!user) throw new Error("User not found");
  if (!user.genderChangeRequest || user.genderChangeRequest.status !== "pending") {
    throw new Error("No pending gender change request");
  }
  const reviewNote = typeof note === "string" && note.trim() ? note.trim().slice(0, 300) : null;
  if (act === "reject") {
    user.genderChangeRequest.status = "rejected";
    user.genderChangeRequest.reviewedAt = new Date();
    user.genderChangeRequest.reviewNote = reviewNote;
    await user.save();
    await deleteIdCard(user._id);
    notifyUser({
      userId: user._id,
      type: "moderation",
      title: "Gender change not approved",
      message: `We couldn't approve your request.${reviewNote ? ` Reason: ${reviewNote}` : ""} Your ID photo has been deleted. You can send a new request from Settings.`,
      actionUrl: "/settings",
      actionLabel: "Open Settings",
    }).catch(() => {});
    return user.toObject();
  }
  // Approve: set gender as admin, stamp source, auto-unlist girls-only if
  // leaving female (same safety as profile update, reversible via relist).
  const next = user.genderChangeRequest.requestedGender;
  const leavingFemale = user.gender === "female" && next !== "female";
  user.gender = next;
  user.genderSource = "admin";
  user.genderUpdatedAt = new Date();
  user.genderChangeRequest.status = "approved";
  user.genderChangeRequest.reviewedAt = new Date();
  user.genderChangeRequest.reviewNote = null;
  await user.save();
  await deleteIdCard(user._id);
  // Night Mart 🌙: a block they can no longer live in is cleared (re-pick free).
  await clearHostelIfGenderIneligible(user._id, next).catch((error) =>
    console.error("[NightMart] hostel check after gender change failed:", error?.message),
  );
  notifyUser({
    userId: user._id,
    type: "moderation",
    title: "Gender change approved",
    message: `Your gender is now set to ${GENDER_LABEL[next] || next}. Your ID photo has been deleted.`,
    actionUrl: "/settings",
    actionLabel: "Open Settings",
  }).catch(() => {});
  if (leavingFemale) {
    try {
      await Product.updateMany(
        { seller_id: user._id, isGirlsOnly: true, status: "listed", is_deleted: false },
        { $set: { status: "unlisted", is_boosted: false } },
      );
    } catch {
      // best-effort only
    }
  }
  return user.toObject();
};
