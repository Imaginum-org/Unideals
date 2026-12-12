/**
 * Night Mart 🌙: student-facing service (docs/features/night-mart.md).
 *
 * Every rule that matters is enforced here, on the server:
 *   - the block a user sees and posts to comes from their account, never the request
 *   - "open" means the server clock in the campus timezone says so
 *   - limits, cash-swap rules, banned items and masking run on every write
 * Night chats reuse the Conversation/Message models (kind: "night"), with no
 * Deal row; product_id holds the NightPost id.
 */
import mongoose from "mongoose";
import User from "../models/User.model.js";
import Campus from "../models/Campus.model.js";
import Hostel from "../models/Hostel.model.js";
import NightPost from "../models/NightPost.model.js";
import HostelProof from "../models/HostelProof.model.js";
import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import Report from "../models/Report.model.js";
import { MESSAGE_STATUS, MESSAGE_TYPE, REPORT_STATUS, USER_ROLES } from "../config/constants.js";
import {
  CASH_DIRECTIONS,
  NIGHT_CATEGORIES,
  NIGHT_LABELS,
  NIGHT_MEET_POINTS,
  NIGHT_MODES,
  NIGHT_POST_STATUS,
  NIGHT_POST_TYPES,
  NIGHT_REPORT_REASONS,
  NIGHT_POST_NIGHTS,
  NIGHT_RULES,
} from "../config/nightMart.js";
import {
  blockLabel,
  dupKey,
  feedKeyFor,
  firstName,
  getNightWindow,
  hostelAllowsGender,
  isQuietHours,
  maskNightText,
  nightError,
  nightRoom,
  postEndsAt,
  resolveNightConfig,
  screenNightText,
} from "../utils/nightMart.js";
import { screenText } from "../utils/profanity.js";
import { AppError } from "../utils/appError.js";
import { createTtlCache } from "../utils/ttlCache.js";
import { emitToConversation, emitToRoom, emitToUser, leaveRoomsByPrefix } from "../utils/socket.js";
import { notifyNewMessage, notifyUser } from "./notification.service.js";
import { validateIdCardFile } from "./genderRequest.service.js";
import { isValidFileId, userUploadFolder } from "../utils/imagekit.js";

const { ObjectId } = mongoose.Types;
const validId = (id) => (typeof id === "string" || id instanceof ObjectId) && ObjectId.isValid(String(id));

// ─── Caches (campus config + hostels change rarely; staff writes clear them) ─

const CACHE_MS = 15 * 1000;
const campusCache = createTtlCache({ max: 500 });
const hostelCache = createTtlCache({ max: 5000 });

export const loadCampusForNight = (campusId) =>
  campusCache.memo(String(campusId), CACHE_MS, () =>
    Campus.findById(campusId).select("slug name short_name is_active night_mart").lean(),
  );

export const loadHostel = (hostelId) =>
  hostelCache.memo(String(hostelId), CACHE_MS, () => Hostel.findById(hostelId).lean());

export const clearNightCaches = () => {
  campusCache.clear();
  hostelCache.clear();
};

// ─── Context + eligibility ─────────────────────────────────────────────────

const USER_FIELDS = "name avatar gender campus_id status role is_college_verified hostel night_mart";

export const loadNightContext = async (userId) => {
  const user = await User.findById(userId).select(USER_FIELDS).lean();
  if (!user) throw new AppError("User not found", 404);
  const campus = user.campus_id ? await loadCampusForNight(user.campus_id) : null;
  const hostel = user.hostel?.hostel_id ? await loadHostel(user.hostel.hostel_id) : null;
  return { user, campus, hostel, config: resolveNightConfig(campus?.night_mart) };
};

const isBanned = (user, now) => Boolean(user.night_mart?.banned_until && new Date(user.night_mart.banned_until) > now);

const hostelUsable = (user, hostel) =>
  Boolean(
    hostel &&
      hostel.is_active &&
      String(hostel.campus_id) === String(user.campus_id) &&
      hostelAllowsGender(hostel.type, user.gender),
  );

/** Everything stopping this user from using Night Mart, most important first. */
export const nightBlockers = ({ user, hostel, config }, now = new Date()) => {
  const out = [];
  if (!user.gender) out.push("GENDER_REQUIRED");
  if (!user.hostel?.hostel_id) out.push("HOSTEL_REQUIRED");
  else if (!hostel || !hostel.is_active || String(hostel.campus_id) !== String(user.campus_id)) out.push("HOSTEL_INACTIVE");
  else if (user.gender && !hostelAllowsGender(hostel.type, user.gender)) out.push("HOSTEL_GENDER_MISMATCH");
  if (isBanned(user, now)) out.push("NIGHT_BANNED");
  if (String(user.night_mart?.rules_version || "") !== String(config.rules_version)) out.push("RULES_NOT_ACCEPTED");
  return out;
};

const campusOn = (ctx) => Boolean(ctx.campus?.is_active && ctx.config.enabled);

/**
 * Admins can open Night Deals at any hour (to check posts, test, moderate).
 * Everyone else only sees it inside the night window.
 */
export const hasNightAdminAccess = (user) => user?.role === USER_ROLES.ADMIN;

/** Throws the first blocker; returns the night window. */
export const assertNightUsable = (ctx, { now = new Date(), requireOpen = true } = {}) => {
  if (!campusOn(ctx)) throw nightError("NIGHT_MART_DISABLED");
  const blockers = nightBlockers(ctx, now);
  if (blockers.length) {
    const code = blockers[0];
    throw nightError(code, code === "NIGHT_BANNED" ? { until: ctx.user.night_mart.banned_until } : {});
  }
  const window = getNightWindow({ config: ctx.campus.night_mart, hostel: ctx.hostel, now });
  if (requireOpen && !window.isOpen) {
    if (hasNightAdminAccess(ctx.user)) return { ...window, isOpen: true, adminAccess: true };
    throw nightError("NIGHT_MART_CLOSED", {
      opensAt: window.opensAt,
      until: window.override?.until || undefined,
      message:
        window.reason === "force_closed" && window.override?.reason
          ? `Night Deals is paused: ${window.override.reason}`
          : window.reason === "block_paused"
            ? "Night Deals is paused for your block right now."
            : "Night Deals is closed right now.",
    });
  }
  return window;
};

// ─── Counters ──────────────────────────────────────────────────────────────

const countsFor = async (userId, nightKey, now = new Date()) => {
  const uid = new ObjectId(String(userId));
  const [openPosts, openCashPosts, postsTonight, responsesTonight, postedCash, respondedCash] = await Promise.all([
    NightPost.countDocuments({ author_id: uid, status: NIGHT_POST_STATUS.OPEN, expires_at: { $gt: now } }),
    NightPost.countDocuments({ author_id: uid, type: "cash_swap", status: NIGHT_POST_STATUS.OPEN, expires_at: { $gt: now } }),
    nightKey ? NightPost.countDocuments({ author_id: uid, night_key: nightKey }) : 0,
    nightKey ? Conversation.countDocuments({ kind: "night", "night.started_by": uid, "night.night_key": nightKey }) : 0,
    nightKey
      ? NightPost.aggregate([
          {
            $match: {
              author_id: uid,
              night_key: nightKey,
              type: "cash_swap",
              // A cash post closed before anyone replied doesn't count.
              $or: [{ status: { $nin: [NIGHT_POST_STATUS.CLOSED, NIGHT_POST_STATUS.HIDDEN] } }, { responders_count: { $gt: 0 } }],
            },
          },
          { $group: { _id: null, total: { $sum: "$cash_swap.amount" } } },
        ])
      : [],
    nightKey
      ? Conversation.aggregate([
          { $match: { kind: "night", "night.started_by": uid, "night.night_key": nightKey, "night.post_type": "cash_swap" } },
          { $group: { _id: null, total: { $sum: "$night.cash_amount" } } },
        ])
      : [],
  ]);
  return {
    openPosts,
    openCashPosts,
    postsTonight,
    responsesTonight,
    cashTotal: (postedCash[0]?.total || 0) + (respondedCash[0]?.total || 0),
  };
};

// ─── Status ────────────────────────────────────────────────────────────────

const requestSummary = (req) =>
  req?.status
    ? {
        status: req.status,
        requestedHostelId: req.requested_hostel_id || null,
        requestedAt: req.requested_at || null,
        reviewedAt: req.reviewed_at || null,
        reviewNote: req.status === "rejected" ? req.review_note || null : null,
      }
    : null;

const changeOptions = (user, hostel, config, now) => {
  const h = user.hostel || {};
  if (!h.hostel_id) return { freeChangeUntil: null, repickUntil: null, nextRequestAt: null, locked: false };
  const usable = hostelUsable(user, hostel);
  const freeUntil =
    usable && !h.free_change_used && h.source !== "admin" && h.set_at
      ? new Date(new Date(h.set_at).getTime() + NIGHT_RULES.FREE_CORRECTION_MS)
      : null;
  const repick = config.repick_until ? new Date(config.repick_until) : null;
  const repickOpen = repick && repick > now && (!h.repick_used_for || +new Date(h.repick_used_for) !== +repick);
  const nextRequestAt =
    h.changed_at && now - new Date(h.changed_at) < NIGHT_RULES.HOSTEL_CHANGE_COOLDOWN_MS
      ? new Date(new Date(h.changed_at).getTime() + NIGHT_RULES.HOSTEL_CHANGE_COOLDOWN_MS)
      : null;
  return {
    freeChangeUntil: freeUntil && freeUntil > now ? freeUntil : null,
    repickUntil: repickOpen ? repick : null,
    nextRequestAt,
    locked: usable && !(freeUntil && freeUntil > now) && !repickOpen,
  };
};

const hostelSummary = (user, hostel, config, now) => {
  const h = user.hostel || {};
  if (!h.hostel_id) return null;
  return {
    _id: String(h.hostel_id),
    code: hostel?.code || h.code || null,
    name: hostel?.name || null,
    short_name: hostel?.short_name || null,
    type: hostel?.type || null,
    floors: hostel?.floors ?? null,
    active: Boolean(hostel?.is_active),
    floor: h.floor ?? null,
    showFloor: Boolean(h.show_floor),
    source: h.source || "self",
    setAt: h.set_at || null,
    ...changeOptions(user, hostel, config, now),
    changeRequest: requestSummary(h.change_request),
  };
};

export const getNightStatus = async (userId, now = new Date()) => {
  const ctx = await loadNightContext(userId);
  const { user, campus, hostel, config } = ctx;
  if (!campusOn(ctx)) {
    return { enabled: false, serverNow: now, hostel: hostelSummary(user, hostel, config, now) };
  }
  const window = getNightWindow({ config: campus.night_mart, hostel, now });
  const blockers = nightBlockers(ctx, now);
  const myCounts = user.hostel?.hostel_id ? await countsFor(user._id, window.nightKey, now) : null;
  const adminAccess = !window.isOpen && hasNightAdminAccess(user);
  return {
    enabled: true,
    // isOpen: can I use it now. publicOpen: is it open for students.
    isOpen: window.isOpen || adminAccess,
    publicOpen: window.isOpen,
    adminAccess,
    reason: window.reason,
    opensAt: window.opensAt,
    closesAt: window.closesAt,
    nightKey: window.nightKey,
    timezone: window.timezone,
    serverNow: now,
    override: window.override,
    quietHours: isQuietHours({ config: campus.night_mart, window, now }),
    campus: { _id: String(campus._id), slug: campus.slug, name: campus.name, short_name: campus.short_name },
    hostel: hostelSummary(user, hostel, config, now),
    eligible: blockers.length === 0,
    blockers,
    gender: user.gender || null,
    isCollegeVerified: Boolean(user.is_college_verified),
    rulesVersion: String(config.rules_version),
    rulesAccepted: !blockers.includes("RULES_NOT_ACCEPTED"),
    alerts: Boolean(user.night_mart?.alerts),
    dayScholar: Boolean(user.night_mart?.day_scholar),
    bannedUntil: isBanned(user, now) ? user.night_mart.banned_until : null,
    dealsDone: user.night_mart?.deals_done || 0,
    limits: config.limits,
    cashSwap: config.cash_swap,
    postNights: NIGHT_POST_NIGHTS,
    // When a post made right now would come down.
    postEndsAt: postEndsAt({ config: campus.night_mart, hostel, now }),
    chatGraceHours: config.chat_grace_hours,
    myCounts,
  };
};

// ─── Hostel picker ─────────────────────────────────────────────────────────

const residentsBucket = (n) => (n >= 100 ? "100+" : n >= 50 ? "50+" : n >= 10 ? "10+" : n >= 5 ? "5+" : null);

export const toHostelOption = (h, residents = 0) => ({
  _id: String(h._id),
  code: h.code,
  name: h.name,
  short_name: h.short_name || null,
  type: h.type,
  floors: h.floors ?? null,
  zone: h.zone || null,
  residents: residentsBucket(residents),
});

/** Active blocks of the user's campus that this user may live in. */
export const listHostelsForUser = async (userId) => {
  const user = await User.findById(userId).select("gender campus_id").lean();
  if (!user) throw new AppError("User not found", 404);
  if (!user.campus_id) return { genderRequired: !user.gender, hostels: [] };
  if (!user.gender) return { genderRequired: true, hostels: [] };
  const all = await Hostel.find({ campus_id: user.campus_id, is_active: true }).sort({ sort_order: 1, code: 1 }).lean();
  const hostels = all.filter((h) => hostelAllowsGender(h.type, user.gender));
  const counts = hostels.length
    ? await User.aggregate([
        { $match: { "hostel.hostel_id": { $in: hostels.map((h) => h._id) } } },
        { $group: { _id: "$hostel.hostel_id", n: { $sum: 1 } } },
      ])
    : [];
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  return { genderRequired: false, hostels: hostels.map((h) => toHostelOption(h, byId.get(String(h._id)) || 0)) };
};

const parseFloor = (floor, hostel) => {
  if (floor === undefined) return undefined;
  if (floor === null || floor === "") return null;
  const n = Number(floor);
  const max = hostel?.floors ?? 40;
  if (!Number.isInteger(n) || n < 0 || n > max) throw new AppError(`Floor must be between 0 and ${max}.`, 400);
  return n;
};

const hasNightActivity = async (userId) =>
  Boolean(
    (await NightPost.exists({ author_id: userId })) ||
      (await Conversation.exists({ kind: "night", buyer_id: userId })) ||
      (await Conversation.exists({ kind: "night", seller_id: userId })),
  );

/**
 * Closes a user's open posts (block changed, banned, account gone...) and
 * pulls their sockets out of every Night Mart room.
 */
export const closeOpenPostsOf = async (userId, status = NIGHT_POST_STATUS.CLOSED) => {
  const open = await NightPost.find({ author_id: userId, status: NIGHT_POST_STATUS.OPEN }).select("_id feed_key").lean();
  if (open.length) {
    await NightPost.updateMany({ _id: { $in: open.map((p) => p._id) } }, { $set: { status } });
    for (const p of open) emitToRoom(nightRoom(p.feed_key), "night:post:remove", { postId: String(p._id) });
  }
  return open.length;
};

const afterBlockChange = async (userId) => {
  await closeOpenPostsOf(userId);
  await leaveRoomsByPrefix(userId, "night:");
  emitToUser(userId, "night:status", { changed: true });
};

/**
 * Clears a user's block (campus changed, gender change approved, block
 * deactivated...). They pick again for free.
 */
export const clearUserHostel = async (userId) => {
  const user = await User.findById(userId).select("hostel").lean();
  if (!user?.hostel?.hostel_id && user?.hostel?.change_request?.status !== "pending") return false;
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        "hostel.hostel_id": null,
        "hostel.code": null,
        "hostel.floor": null,
        "hostel.free_change_used": false,
        ...(user.hostel?.change_request?.status === "pending"
          ? { "hostel.change_request.status": "cancelled", "hostel.change_request.reviewed_at": new Date() }
          : {}),
      },
    },
  );
  await HostelProof.deleteOne({ user_id: userId });
  await afterBlockChange(userId);
  return true;
};

/** Campus changed in profile: a block on the old campus no longer applies. */
export const clearHostelIfOtherCampus = async (userId, campusId) => {
  const user = await User.findById(userId).select("hostel").lean();
  if (!user?.hostel?.hostel_id) return false;
  const hostel = await Hostel.findById(user.hostel.hostel_id).select("campus_id").lean();
  if (hostel && String(hostel.campus_id) === String(campusId)) return false;
  return clearUserHostel(userId);
};

/** Gender changed (approved request / admin): drop a block they can't live in. */
export const clearHostelIfGenderIneligible = async (userId, gender) => {
  const user = await User.findById(userId).select("hostel").lean();
  if (!user?.hostel?.hostel_id) return false;
  const hostel = await Hostel.findById(user.hostel.hostel_id).select("type").lean();
  if (hostel && hostelAllowsGender(hostel.type, gender)) return false;
  return clearUserHostel(userId);
};

/**
 * Pick (or re-pick) my block. Allowed when: no block yet, the current one
 * no longer applies, the one free correction within 24h (no Night Mart
 * activity yet), or the campus re-pick window. Otherwise HOSTEL_LOCKED.
 */
export const setMyHostel = async (userId, { hostelId, floor, showFloor } = {}, now = new Date()) => {
  if (!validId(hostelId)) throw nightError("HOSTEL_NOT_FOUND");
  const ctx = await loadNightContext(userId);
  const { user, campus, hostel: current, config } = ctx;
  if (!campus) throw new AppError("Pick your campus first.", 409);
  if (!user.gender) throw nightError("GENDER_REQUIRED");
  const target = await Hostel.findOne({ _id: hostelId, campus_id: campus._id, is_active: true }).lean();
  if (!target) throw nightError("HOSTEL_NOT_FOUND");
  if (!hostelAllowsGender(target.type, user.gender)) throw nightError("HOSTEL_GENDER_MISMATCH");
  const floorVal = parseFloor(floor, target);
  const h = user.hostel || {};
  const set = {};

  if (h.hostel_id && String(h.hostel_id) === String(target._id)) {
    if (floorVal !== undefined) set["hostel.floor"] = floorVal;
    if (typeof showFloor === "boolean") set["hostel.show_floor"] = showFloor;
    if (Object.keys(set).length) await User.updateOne({ _id: user._id }, { $set: set });
    return getNightStatus(userId, now);
  }

  let path = null;
  if (!h.hostel_id) path = "first";
  else if (!hostelUsable(user, current)) path = "unusable";
  else {
    const opts = changeOptions(user, current, config, now);
    if (opts.freeChangeUntil && !(await hasNightActivity(user._id))) path = "correction";
    else if (opts.repickUntil) path = "repick";
  }
  if (!path) {
    throw nightError("HOSTEL_LOCKED", {
      message: "Your block is locked. Moved rooms? Request a change with your hostel ID or room-allotment slip.",
    });
  }

  Object.assign(set, {
    "hostel.hostel_id": target._id,
    "hostel.code": target.code,
    "hostel.floor": floorVal === undefined ? null : floorVal,
    "hostel.source": "self",
    "night_mart.day_scholar": false,
  });
  if (typeof showFloor === "boolean") set["hostel.show_floor"] = showFloor;
  if (path === "first" || path === "unusable") {
    set["hostel.set_at"] = now;
    set["hostel.free_change_used"] = false;
  } else if (path === "correction") {
    set["hostel.free_change_used"] = true;
  } else if (path === "repick") {
    set["hostel.set_at"] = now;
    set["hostel.free_change_used"] = true;
    set["hostel.repick_used_for"] = new Date(config.repick_until);
  }
  if (h.change_request?.status === "pending") {
    set["hostel.change_request.status"] = "cancelled";
    set["hostel.change_request.reviewed_at"] = now;
  }
  await User.updateOne({ _id: user._id }, { $set: set });
  await HostelProof.deleteOne({ user_id: user._id });
  if (h.hostel_id) await afterBlockChange(user._id);
  return getNightStatus(userId, now);
};

/** Locked block: ask staff to move me, with a hostel ID / allotment photo. */
export const requestHostelChange = async (userId, { hostelId, file } = {}, now = new Date()) => {
  if (!validId(hostelId)) throw nightError("HOSTEL_NOT_FOUND");
  const ctx = await loadNightContext(userId);
  const { user, campus, hostel: current } = ctx;
  if (!campus) throw new AppError("Pick your campus first.", 409);
  if (!user.hostel?.hostel_id) throw nightError("HOSTEL_REQUIRED");
  if (!hostelUsable(user, current)) {
    throw new AppError("Your current block no longer applies, so you can pick a new one for free.", 409);
  }
  const target = await Hostel.findOne({ _id: hostelId, campus_id: campus._id, is_active: true }).lean();
  if (!target) throw nightError("HOSTEL_NOT_FOUND");
  if (!hostelAllowsGender(target.type, user.gender)) throw nightError("HOSTEL_GENDER_MISMATCH");
  if (String(target._id) === String(user.hostel.hostel_id)) throw new AppError("That's already your block.", 400);
  const changedAt = user.hostel.changed_at ? new Date(user.hostel.changed_at) : null;
  if (changedAt && now - changedAt < NIGHT_RULES.HOSTEL_CHANGE_COOLDOWN_MS) {
    const retryAt = new Date(changedAt.getTime() + NIGHT_RULES.HOSTEL_CHANGE_COOLDOWN_MS);
    throw nightError("HOSTEL_LOCKED", {
      message: "Your block was changed recently. You can request another change after 30 days.",
      retryAfter: Math.ceil((retryAt - now) / 1000),
    });
  }
  if (!file?.buffer?.length) throw new AppError("Add a photo of your hostel ID card or room-allotment slip.", 400);
  const card = validateIdCardFile(file);

  await HostelProof.findOneAndUpdate(
    { user_id: user._id },
    { $set: { ...card, created_at: now } },
    { upsert: true, setDefaultsOnInsert: true },
  );
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        "hostel.change_request": {
          requested_hostel_id: target._id,
          status: "pending",
          requested_at: now,
          reviewed_at: null,
          review_note: null,
        },
      },
    },
  );
  return getNightStatus(userId, now);
};

export const cancelHostelChange = async (userId) => {
  const updated = await User.findOneAndUpdate(
    { _id: userId, "hostel.change_request.status": "pending" },
    { $set: { "hostel.change_request.status": "cancelled", "hostel.change_request.reviewed_at": new Date() } },
  )
    .select("_id")
    .lean();
  await HostelProof.deleteOne({ user_id: userId });
  if (!updated) throw new AppError("You don't have a pending block-change request.", 409);
  return getNightStatus(userId);
};

export const updateNightPreferences = async (userId, { alerts, showFloor, floor, dayScholar } = {}) => {
  const set = {};
  if (typeof alerts === "boolean") set["night_mart.alerts"] = alerts;
  if (typeof dayScholar === "boolean") set["night_mart.day_scholar"] = dayScholar;
  if (typeof showFloor === "boolean") set["hostel.show_floor"] = showFloor;
  if (floor !== undefined) {
    const user = await User.findById(userId).select("hostel.hostel_id").lean();
    const hostel = user?.hostel?.hostel_id ? await loadHostel(user.hostel.hostel_id) : null;
    if (!hostel) throw nightError("HOSTEL_REQUIRED");
    set["hostel.floor"] = parseFloor(floor, hostel);
  }
  if (Object.keys(set).length) await User.updateOne({ _id: userId }, { $set: set });
  return getNightStatus(userId);
};

export const acceptNightRules = async (userId, { version } = {}) => {
  const ctx = await loadNightContext(userId);
  if (String(version) !== String(ctx.config.rules_version)) {
    throw new AppError("These rules were updated. Please read them again.", 409);
  }
  await User.updateOne(
    { _id: userId },
    { $set: { "night_mart.rules_version": String(ctx.config.rules_version), "night_mart.rules_accepted_at": new Date() } },
  );
  return getNightStatus(userId);
};

// ─── Strikes ───────────────────────────────────────────────────────────────

/** One strike; 3 in 30 days pauses Night Mart for 7 days. */
export const addNightStrike = async (userId, reason, now = new Date()) => {
  const user = await User.findById(userId).select("night_mart").lean();
  if (!user) return null;
  const since = now.getTime() - NIGHT_RULES.STRIKE_WINDOW_MS;
  const strikes = [...(user.night_mart?.strikes || []).filter((d) => new Date(d).getTime() >= since), now];
  if (strikes.length >= NIGHT_RULES.STRIKES_TO_BAN) {
    const until = new Date(now.getTime() + NIGHT_RULES.BAN_MS);
    await User.updateOne(
      { _id: userId },
      { $set: { "night_mart.strikes": [], "night_mart.banned_until": until, "night_mart.ban_reason": `3 strikes in 30 days (last: ${reason})` } },
    );
    await closeOpenPostsOf(userId);
    await leaveRoomsByPrefix(userId, "night:");
    notifyUser({
      userId,
      type: "night_mart",
      title: "You're paused from Night Deals",
      message: `You got 3 strikes in 30 days, so Night Deals is paused for you until ${until.toDateString()}.`,
      actionUrl: "/night",
      actionLabel: "Open Night Deals",
    }).catch(() => {});
    return { banned: true, until };
  }
  await User.updateOne({ _id: userId }, { $set: { "night_mart.strikes": strikes } });
  return { banned: false, strikes: strikes.length };
};

const recordProhibitedHit = async (user, nightKey) => {
  const same = user.night_mart?.prohibited_night === nightKey;
  const hits = same ? (user.night_mart?.prohibited_hits || 0) + 1 : 1;
  await User.updateOne(
    { _id: user._id },
    { $set: { "night_mart.prohibited_night": nightKey, "night_mart.prohibited_hits": hits } },
  );
  if (hits === NIGHT_RULES.PROHIBITED_HITS_FOR_STRIKE) await addNightStrike(user._id, "banned items");
};

// ─── Posts ─────────────────────────────────────────────────────────────────

const publicAuthor = (author) =>
  author
    ? {
        _id: String(author._id),
        name: firstName(author.name),
        avatar: author.avatar?.url || null,
        is_college_verified: Boolean(author.is_college_verified),
        deals_done: author.night_mart?.deals_done || 0,
      }
    : null;

/** The public card of a post. Never includes the block, gender, phone or last name. */
export const toPublicPost = (p, author = null, viewerId = null, thread = null) => ({
  _id: String(p._id),
  type: p.type,
  mode: p.mode || null,
  category: p.category || null,
  title: p.title,
  note: p.note || "",
  is_cooked: Boolean(p.is_cooked),
  quantity: p.quantity,
  remaining: p.remaining,
  price: p.price || 0,
  mrp: p.mrp ?? null,
  return_by: p.return_by || null,
  cash_swap: p.type === "cash_swap" ? { direction: p.cash_swap?.direction, amount: p.cash_swap?.amount, fee: p.cash_swap?.fee || 0 } : null,
  floor: p.floor ?? null,
  meet_point: p.meet_point,
  meet_spot: p.meet_point === "spot" && p.meet_spot?.name ? { name: p.meet_spot.name, detail: p.meet_spot.detail || "" } : null,
  status: p.status,
  responders_count: p.responders_count || 0,
  expires_at: p.expires_at,
  createdAt: p.createdAt,
  author: publicAuthor(author),
  isMine: viewerId ? String(p.author_id) === String(viewerId) : false,
  myThreadId: thread ? String(thread._id) : null,
  myThreadStatus: thread?.night?.status || null,
  image: p.type === "cash_swap" ? null : p.image?.url || null,
});

/**
 * Optional post photo. It must be an upload into the author's own ImageKit
 * folder (`unideals/<userId>/…`), which is what the signed upload allows,
 * so nobody can point a post at someone else's file or another host.
 */
const nightImage = (image, userId) => {
  if (!image || !image.url) return { url: null, file_id: null };
  const endpoint = String(process.env.IMAGEKIT_URL_ENDPOINT || "").replace(/\/+$/, "");
  if (!endpoint) throw new AppError("Photos aren't available right now. Post without one.", 400);
  const url = String(image.url).trim();
  const fileId = image.file_id ? String(image.file_id).trim() : null;
  if (url.length > 500 || !url.startsWith(`${endpoint}/${userUploadFolder(userId)}/`)) {
    throw new AppError("That photo can't be used. Please upload it again.", 400);
  }
  if (fileId && !isValidFileId(fileId)) throw new AppError("That photo can't be used. Please upload it again.", 400);
  return { url, file_id: fileId };
};

const cleanText = (value, max) => maskNightText(String(value ?? "").replace(/\s+/g, " ").trim()).slice(0, max);

/**
 * Where to meet: one of the block presets, or "spot" with a name and a
 * "how to find you" line (one of the student's pickup spots). Spot text is
 * cleaned like the note (room and phone numbers masked) and screened.
 */
const meetFrom = async (ctx, nightKey, input) => {
  if (input.meet_point !== "spot") {
    return { meet_point: NIGHT_MEET_POINTS.includes(input.meet_point) ? input.meet_point : "block_lobby", meet_spot: { name: null, detail: null } };
  }
  const name = cleanText(input.meet_spot?.name, NIGHT_RULES.SPOT_NAME_MAX);
  const detail = cleanText(input.meet_spot?.detail, NIGHT_RULES.SPOT_DETAIL_MAX);
  if (name.length < 2) throw new AppError("Add the meet spot's name.", 400);
  await screenPostText(ctx, nightKey, "", `${name} ${detail}`);
  return { meet_point: "spot", meet_spot: { name, detail: detail || null } };
};

const screenPostText = async (ctx, nightKey, title, note) => {
  const text = `${title} ${note || ""}`;
  const hit = screenNightText(text, ctx.config.extra_blocked_terms);
  if (hit.blocked) {
    await recordProhibitedHit(ctx.user, nightKey);
    throw nightError(hit.medicine ? "MEDICINE_NOT_ALLOWED" : "PROHIBITED_ITEM");
  }
  if (screenText(text).flagged) throw nightError("INAPPROPRIATE_TEXT");
};

const intIn = (value, min, max) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

const validatePrice = ({ mode, price, mrp }, limits) => {
  const max = limits.max_unit_price;
  let p = mode === "free" ? 0 : Math.round(Number(price || 0));
  if (!Number.isFinite(p) || p < 0 || p > max) {
    throw nightError("PRICE_OUT_OF_RANGE", { message: `Prices can be ₹0 to ₹${max}.` });
  }
  if (mode === "sell" && p < 1) throw nightError("PRICE_OUT_OF_RANGE", { message: "Add a price, or choose Free." });
  let m = null;
  if (mrp !== undefined && mrp !== null && mrp !== "") {
    m = Math.round(Number(mrp));
    if (!Number.isFinite(m) || m < 1 || m > NIGHT_RULES.MAX_MRP) throw new AppError("MRP looks wrong.", 400);
    const mult = Number(limits.max_markup_multiplier) || null;
    if (mult && p > m * mult) {
      throw nightError("PRICE_TOO_HIGH", { message: `On your campus, prices can be at most ${mult}× MRP.` });
    }
  }
  return { price: p, mrp: m };
};

const priceWarnings = (price, mrp) => (mrp && price > mrp * 2 ? ["above_2x_mrp"] : []);

const cashTitle = (direction, amount) =>
  direction === "need_cash" ? `Need ₹${amount} cash · will pay by UPI` : `Have ₹${amount} cash · want UPI`;

/** Create a post in my block. */
export const createNightPost = async (userId, input = {}, now = new Date()) => {
  const ctx = await loadNightContext(userId);
  const window = assertNightUsable(ctx, { now });
  const { user, hostel, config } = ctx;
  const { limits } = config;
  const type = input.type;
  if (!NIGHT_POST_TYPES.includes(type)) throw new AppError("Pick what kind of post this is.", 400);

  const counts = await countsFor(user._id, window.nightKey, now);
  // Every post stays up for NIGHT_POST_NIGHTS nights, then ends at closing time.
  const expiresAt = postEndsAt({ config: ctx.campus.night_mart, hostel, now });
  if (counts.openPosts >= limits.active_posts) {
    throw nightError("NIGHT_LIMIT_REACHED", {
      message: `You can have ${limits.active_posts} open posts at a time. Close one first.`,
      limit: limits.active_posts,
    });
  }
  if (counts.postsTonight >= limits.posts_per_night) {
    throw nightError("NIGHT_LIMIT_REACHED", {
      message: `You've posted ${limits.posts_per_night} times tonight. That's the limit.`,
      limit: limits.posts_per_night,
    });
  }

  let note = cleanText(input.note, NIGHT_RULES.NOTE_MAX);
  const doc = {
    author_id: user._id,
    campus_id: user.campus_id,
    hostel_id: hostel._id,
    hostel_code: hostel.code,
    feed_key: feedKeyFor(hostel),
    night_key: window.nightKey,
    type,
    ...(await meetFrom(ctx, window.nightKey, input)),
  };
  let warnings = [];

  if (type === "cash_swap") {
    const cs = config.cash_swap;
    if (!cs.enabled) throw nightError("CASH_SWAP_DISABLED");
    if (cs.require_college_verified && !user.is_college_verified) throw nightError("COLLEGE_VERIFICATION_REQUIRED");
    const direction = input.cash_swap?.direction;
    if (!CASH_DIRECTIONS.includes(direction)) throw new AppError("Say whether you need cash or need UPI.", 400);
    const amount = Number(input.cash_swap?.amount);
    if (!Number.isInteger(amount) || amount % 10 !== 0 || amount < cs.min_amount || amount > cs.max_amount) {
      throw nightError("CASH_SWAP_LIMIT", {
        message: `Cash swaps must be ₹${cs.min_amount} to ₹${cs.max_amount}, in multiples of ₹10.`,
        limit: { min: cs.min_amount, max: cs.max_amount },
      });
    }
    const fee = Number(input.cash_swap?.fee || 0);
    if (fee) {
      if (!cs.fee_allowed) throw nightError("CASH_SWAP_FEE_NOT_ALLOWED");
      if (!Number.isInteger(fee) || fee < 0 || fee > cs.max_fee) {
        throw nightError("CASH_SWAP_FEE_NOT_ALLOWED", { message: `The fee can be at most ₹${cs.max_fee}.` });
      }
    }
    if (counts.openCashPosts >= 1) {
      throw nightError("NIGHT_LIMIT_REACHED", { message: "You already have an open cash swap. Close it first." });
    }
    if (counts.cashTotal + amount > cs.max_per_night) {
      throw nightError("CASH_SWAP_LIMIT", {
        message: `Cash swaps are capped at ₹${cs.max_per_night} per person per night.`,
        limit: { perNight: cs.max_per_night },
      });
    }
    await screenPostText(ctx, window.nightKey, "", note);
    Object.assign(doc, {
      title: cashTitle(direction, amount),
      cash_swap: { direction, amount, fee: fee || 0 },
      quantity: 1,
      remaining: 1,
      price: 0,
    });
  } else {
    const title = cleanText(input.title, NIGHT_RULES.TITLE_MAX);
    if (title.length < 2) throw new AppError("Add a short title.", 400);
    await screenPostText(ctx, window.nightKey, title, note);
    const mode = NIGHT_MODES[type].includes(input.mode) ? input.mode : type === "offer" ? "sell" : "buy";
    const quantity = intIn(input.quantity ?? 1, 1, NIGHT_RULES.MAX_QUANTITY);
    if (!quantity) throw new AppError(`Quantity must be 1 to ${NIGHT_RULES.MAX_QUANTITY}.`, 400);
    const { price, mrp } = validatePrice({ mode, price: input.price, mrp: input.mrp }, limits);
    warnings = priceWarnings(price, mrp);
    let returnBy = null;
    if ((mode === "lend" || mode === "borrow") && input.return_by) {
      returnBy = new Date(input.return_by);
      const latest = new Date(expiresAt.getTime() + config.chat_grace_hours * 3600 * 1000);
      if (Number.isNaN(returnBy.getTime()) || returnBy <= now || returnBy > latest) {
        throw new AppError("Pick a return time before your post ends.", 400);
      }
    }
    Object.assign(doc, {
      title,
      title_key: dupKey(title),
      mode,
      category: NIGHT_CATEGORIES.includes(input.category) ? input.category : "other",
      is_cooked: type === "offer" && Boolean(input.is_cooked),
      quantity,
      remaining: quantity,
      price,
      mrp,
      return_by: returnBy,
      image: nightImage(input.image, user._id),
    });
  }
  doc.note = note;
  if (!doc.title_key) doc.title_key = dupKey(doc.title);

  // Same thing again: still up (posts last two nights), or posted in the last 30 minutes.
  const dup = await NightPost.exists({
    author_id: user._id,
    title_key: doc.title_key,
    status: { $ne: NIGHT_POST_STATUS.HIDDEN },
    $or: [
      { status: NIGHT_POST_STATUS.OPEN, expires_at: { $gt: now } },
      { createdAt: { $gte: new Date(now.getTime() - NIGHT_RULES.DUPLICATE_WINDOW_MS) } },
    ],
  });
  if (dup) throw nightError("DUPLICATE_NIGHT_POST");

  const showFloor = typeof input.show_floor === "boolean" ? input.show_floor : Boolean(user.hostel?.show_floor);

  const post = await NightPost.create({
    ...doc,
    floor: showFloor && user.hostel?.floor !== null && user.hostel?.floor !== undefined ? user.hostel.floor : null,
    expires_at: expiresAt,
    purge_at: new Date(expiresAt.getTime() + NIGHT_RULES.POST_PURGE_MS),
  });

  const card = toPublicPost(post.toObject(), user, user._id);
  emitToRoom(nightRoom(doc.feed_key), "night:post:new", { ...card, isMine: false });
  return { post: card, warnings };
};

const loadThreadsFor = async (postIds, viewerId) => {
  if (!postIds.length) return new Map();
  const threads = await Conversation.find({
    kind: "night",
    product_id: { $in: postIds },
    $or: [{ buyer_id: viewerId }, { seller_id: viewerId }],
  })
    .select("product_id night.status")
    .lean();
  return new Map(threads.map((t) => [String(t.product_id), t]));
};

/** My block's live feed (newest first, cursor = createdAt of the last card). */
export const listNightFeed = async (userId, { type, category, q, cursor, limit } = {}, now = new Date()) => {
  const ctx = await loadNightContext(userId);
  const window = assertNightUsable(ctx, { now });
  const match = { feed_key: feedKeyFor(ctx.hostel), status: NIGHT_POST_STATUS.OPEN, expires_at: { $gt: now } };
  if (NIGHT_POST_TYPES.includes(type)) match.type = type;
  if (NIGHT_CATEGORIES.includes(category)) match.category = category;
  const search = String(q || "").trim().slice(0, 60);
  if (search) match.title = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (cursor) {
    const c = new Date(cursor);
    if (!Number.isNaN(c.getTime())) match.createdAt = { $lt: c };
  }
  const lim = Math.min(Math.max(Number(limit) || 20, 1), 30);
  const rows = await NightPost.find(match).sort({ createdAt: -1 }).limit(lim + 1).lean();
  const page = rows.slice(0, lim);
  const authorIds = [...new Set(page.map((p) => String(p.author_id)))];
  const [authors, threads] = await Promise.all([
    authorIds.length
      ? User.find({ _id: { $in: authorIds } }).select("name avatar is_college_verified night_mart.deals_done status").lean()
      : [],
    loadThreadsFor(page.map((p) => p._id), ctx.user._id),
  ]);
  const authorById = new Map(authors.map((a) => [String(a._id), a]));
  const posts = page
    // Suspended / deleted authors drop out of the feed straight away.
    .filter((p) => authorById.get(String(p.author_id))?.status === "active")
    .map((p) => toPublicPost(p, authorById.get(String(p.author_id)), ctx.user._id, threads.get(String(p._id))));
  return {
    posts,
    nextCursor: rows.length > lim ? page[page.length - 1].createdAt : null,
    closesAt: window.closesAt,
    nightKey: window.nightKey,
  };
};

/**
 * One post for the detail page. Same rules as the feed: my block only (a
 * post from another block is "not found", never "forbidden"). My own posts
 * and posts I have a chat on stay readable after they end.
 */
export const getNightPost = async (userId, postId, now = new Date()) => {
  const ctx = await loadNightContext(userId);
  // Readable while closed too: my own posts and the ones I have a chat on.
  assertNightUsable(ctx, { now, requireOpen: false });
  if (!validId(postId)) throw nightError("NIGHT_POST_NOT_FOUND");
  const post = await NightPost.findById(postId).lean();
  if (!post || post.feed_key !== feedKeyFor(ctx.hostel) || post.status === NIGHT_POST_STATUS.HIDDEN) {
    throw nightError("NIGHT_POST_NOT_FOUND");
  }
  const [author, threads] = await Promise.all([
    User.findById(post.author_id).select("name avatar is_college_verified night_mart.deals_done status").lean(),
    loadThreadsFor([post._id], ctx.user._id),
  ]);
  const thread = threads.get(String(post._id)) || null;
  const mine = String(post.author_id) === String(ctx.user._id);
  const live = post.status === NIGHT_POST_STATUS.OPEN && post.expires_at > now;
  if (!mine && !thread && (!live || author?.status !== "active")) throw nightError("NIGHT_POST_CLOSED");
  return { post: { ...toPublicPost(post, author, ctx.user._id, thread), live } };
};

const NIGHT_KEY_RX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * My posts with the chats on each: the ones still up and the last few
 * days (or one `night`, or `scope: "all"` = everything still kept, for
 * My listings). Works while closed.
 */
export const listMyNightPosts = async (userId, { night, scope } = {}, now = new Date()) => {
  const match = { author_id: new ObjectId(String(userId)) };
  if (night && NIGHT_KEY_RX.test(String(night))) match.night_key = String(night);
  else if (scope === "all") match.createdAt = { $gte: new Date(now.getTime() - NIGHT_RULES.POST_PURGE_MS) };
  // Still up (posts last two nights), or from the last three days.
  else match.$or = [{ expires_at: { $gt: now } }, { createdAt: { $gte: new Date(now.getTime() - 72 * 60 * 60 * 1000) } }];
  const posts = await NightPost.find(match).sort({ createdAt: -1 }).limit(scope === "all" ? 100 : 40).lean();
  const threads = posts.length
    ? await Conversation.find({ kind: "night", product_id: { $in: posts.map((p) => p._id) } })
        .select("product_id buyer_id seller_id night.status last_activity_at")
        .populate("buyer_id", "name avatar")
        .populate("seller_id", "name avatar")
        .sort({ last_activity_at: -1 })
        .lean()
    : [];
  const byPost = new Map();
  for (const t of threads) {
    const other = String(t.buyer_id?._id) === String(userId) ? t.seller_id : t.buyer_id;
    const list = byPost.get(String(t.product_id)) || [];
    list.push({
      _id: String(t._id),
      status: t.night?.status || "open",
      otherParty: other ? { _id: String(other._id), name: firstName(other.name), avatar: other.avatar?.url || null } : null,
    });
    byPost.set(String(t.product_id), list);
  }
  return {
    posts: posts.map((p) => ({
      ...toPublicPost(p, null, userId),
      isMine: true,
      live: p.status === NIGHT_POST_STATUS.OPEN && p.expires_at > now,
      threads: byPost.get(String(p._id)) || [],
    })),
  };
};

/**
 * Every night chat I'm in (on my posts and the ones I replied to), newest
 * first, for Orders → Night Deals. "buying" = I receive the item or the
 * cash notes; "selling" = I hand them over. Works while closed.
 */
export const listMyNightDeals = async (userId, { role } = {}) => {
  const uid = new ObjectId(String(userId));
  const match = { kind: "night" };
  if (role === "buying") match.buyer_id = uid;
  else if (role === "selling") match.seller_id = uid;
  else match.$or = [{ buyer_id: uid }, { seller_id: uid }];
  const threads = await Conversation.find(match)
    .select("product_id buyer_id seller_id night last_activity_at createdAt")
    .populate("buyer_id", "name avatar")
    .populate("seller_id", "name avatar")
    .sort({ last_activity_at: -1 })
    .limit(80)
    .lean();
  const posts = threads.length
    ? await NightPost.find({ _id: { $in: threads.map((t) => t.product_id) } })
        .select("type mode category image title status expires_at")
        .lean()
    : [];
  const postById = new Map(posts.map((p) => [String(p._id), p]));
  const deals = threads.map((t) => {
    const buying = String(t.buyer_id?._id || t.buyer_id) === String(userId);
    const other = buying ? t.seller_id : t.buyer_id;
    const post = postById.get(String(t.product_id)) || null;
    const n = t.night || {};
    return {
      conversationId: String(t._id),
      postId: String(t.product_id),
      role: buying ? "buying" : "selling",
      onMyPost: String(n.started_by) !== String(userId),
      type: n.post_type || post?.type || "offer",
      mode: post?.mode || null,
      category: post?.category || null,
      image: n.post_type === "cash_swap" ? null : post?.image?.url || null,
      title: n.title || post?.title || "Night deal",
      price: n.price || 0,
      quantity: n.quantity || 1,
      cashAmount: n.cash_amount ?? null,
      cashDirection: n.cash_direction || null,
      status: n.status || "open",
      nightKey: n.night_key || null,
      startedAt: n.started_at || t.createdAt,
      lastActivityAt: t.last_activity_at || t.createdAt,
      readOnlyAfter: n.read_only_after || null,
      otherParty: other ? { _id: String(other._id), name: firstName(other.name), avatar: other.avatar?.url || null } : null,
    };
  });
  const counts = { All: deals.length, Active: 0, Completed: 0, Cancelled: 0 };
  for (const d of deals) counts[d.status === "done" ? "Completed" : d.status === "cancelled" ? "Cancelled" : "Active"] += 1;
  return { deals, counts };
};

const loadOwnOpenPost = async (userId, postId, now) => {
  if (!validId(postId)) throw nightError("NIGHT_POST_NOT_FOUND");
  const post = await NightPost.findOne({ _id: postId, author_id: userId });
  if (!post || post.status === NIGHT_POST_STATUS.HIDDEN) throw nightError("NIGHT_POST_NOT_FOUND");
  if (post.status !== NIGHT_POST_STATUS.OPEN || post.expires_at <= now) throw nightError("NIGHT_POST_CLOSED");
  return post;
};

/**
 * Edit my open post. Once someone has replied, only the price (down), the
 * quantity, the note and the meet point can change (no bait-and-switch).
 */
export const updateNightPost = async (userId, postId, input = {}, now = new Date()) => {
  const ctx = await loadNightContext(userId);
  const window = assertNightUsable(ctx, { now });
  const post = await loadOwnOpenPost(userId, postId, now);
  const responded = post.responders_count > 0;

  const wants = (key) => input[key] !== undefined;
  const norm = (v) => (v === null || v === undefined || v === "" ? "" : String(v));
  const lockedKeys =
    post.type === "cash_swap"
      ? ["title", "mode", "category", "cash_swap", "is_cooked", "mrp", "price", "quantity", "image"]
      : responded
        ? ["title", "mode", "category", "is_cooked", "mrp", "image"]
        : ["mode"];
  for (const key of lockedKeys) {
    if (!wants(key)) continue;
    const same =
      key === "cash_swap" ? false : key === "image" ? norm(input.image?.url) === norm(post.image?.url) : norm(input[key]) === norm(post[key]);
    if (!same) {
      throw responded || post.type === "cash_swap"
        ? nightError("POST_LOCKED_AFTER_RESPONSE", post.type === "cash_swap" ? { message: "Cash swaps can't be edited. Close it and post again." } : {})
        : new AppError("You can't change the kind of post. Close it and post again.", 400);
    }
  }

  let title = post.title;
  let note = post.note;
  if (wants("title")) title = cleanText(input.title, NIGHT_RULES.TITLE_MAX);
  if (wants("note")) note = cleanText(input.note, NIGHT_RULES.NOTE_MAX);
  if (title.length < 2) throw new AppError("Add a short title.", 400);
  if (wants("title") || wants("note")) await screenPostText(ctx, window.nightKey, post.type === "cash_swap" ? "" : title, note);

  if (post.type !== "cash_swap") {
    if (wants("price") || wants("mrp")) {
      const { price, mrp } = validatePrice(
        { mode: post.mode, price: wants("price") ? input.price : post.price, mrp: wants("mrp") ? input.mrp : post.mrp },
        ctx.config.limits,
      );
      if (responded && price > post.price) throw nightError("POST_LOCKED_AFTER_RESPONSE");
      post.price = price;
      post.mrp = mrp;
    }
    if (wants("quantity")) {
      const qty = intIn(input.quantity, 1, NIGHT_RULES.MAX_QUANTITY);
      if (!qty) throw new AppError(`Quantity must be 1 to ${NIGHT_RULES.MAX_QUANTITY}.`, 400);
      const remaining = post.remaining + (qty - post.quantity);
      if (remaining < 0) throw new AppError("Some are already taken, so the quantity can't go that low.", 400);
      post.quantity = qty;
      post.remaining = remaining;
    }
    if (wants("category") && NIGHT_CATEGORIES.includes(input.category)) post.category = input.category;
    if (wants("is_cooked")) post.is_cooked = post.type === "offer" && Boolean(input.is_cooked);
    if (wants("image") && norm(input.image?.url) !== norm(post.image?.url)) post.image = nightImage(input.image, userId);
    post.title = title;
    post.title_key = dupKey(title);
  }
  post.note = note;
  if (wants("meet_point") && NIGHT_MEET_POINTS.includes(input.meet_point)) {
    const meet = await meetFrom(ctx, window.nightKey, input);
    post.meet_point = meet.meet_point;
    post.meet_spot = meet.meet_spot;
  }
  await post.save();

  const card = toPublicPost(post.toObject(), ctx.user, userId);
  emitToRoom(nightRoom(post.feed_key), "night:post:update", { ...card, isMine: false });
  return { post: card, warnings: priceWarnings(post.price, post.mrp) };
};

// ─── Night chats ───────────────────────────────────────────────────────────

const otherParty = (conversation, userId) =>
  String(conversation.buyer_id) === String(userId) ? conversation.seller_id : conversation.buyer_id;

/** A system line in a night chat (counts as activity, so the chat shows in lists). */
const pushNightSystemMessage = async (conversation, senderId, text) => {
  const receiverId = otherParty(conversation, senderId);
  const msg = await Message.create({
    conversation_id: conversation._id,
    sender_id: senderId,
    receiver_id: receiverId,
    message_type: MESSAGE_TYPE.SYSTEM,
    text,
    message_status: MESSAGE_STATUS.SENT,
  });
  const side = String(conversation.buyer_id) === String(receiverId) ? "buyer" : "seller";
  const at = new Date();
  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: {
        last_message: String(text).slice(0, 500),
        last_message_type: MESSAGE_TYPE.SYSTEM,
        last_message_sender: senderId,
        last_activity_at: at,
      },
      $inc: { [`unread_count.${side}`]: 1 },
    },
  );
  emitToConversation(conversation._id, "message:new", msg.toObject());
  for (const id of [conversation.buyer_id, conversation.seller_id]) {
    emitToUser(id, "conversation:updated", { conversationId: String(conversation._id), last_activity_at: at });
  }
  return msg;
};

export const CASH_SAFETY_TEXT =
  "💵 Swap in person only. Count the cash together and check the money arrived in your bank app. Screenshots can be faked. Never pay before you meet.";

/** Who hands something over: seller_id = gives the item / the cash notes. */
const rolesFor = (post, responderId) => {
  const authorGives = post.type === "offer" || (post.type === "cash_swap" && post.cash_swap?.direction === "need_upi");
  return authorGives
    ? { sellerId: post.author_id, buyerId: new ObjectId(String(responderId)) }
    : { sellerId: new ObjectId(String(responderId)), buyerId: post.author_id };
};

const nightThreadState = (conversation) => ({
  conversationId: String(conversation._id),
  status: conversation.night?.status || "open",
  doneBy: (conversation.night?.done_by || []).map(String),
  doneQty: conversation.night?.done_qty ?? null,
  readOnlyAfter: conversation.night?.read_only_after || null,
});

/** "I want this" / "I can help" / "I'll swap": opens (or reopens) the 1-to-1 chat. */
export const respondToNightPost = async (userId, postId, now = new Date()) => {
  const ctx = await loadNightContext(userId);
  const window = assertNightUsable(ctx, { now });
  if (!validId(postId)) throw nightError("NIGHT_POST_NOT_FOUND");
  const post = await NightPost.findById(postId).lean();
  // Another block's post looks exactly like a missing one.
  if (!post || post.status === NIGHT_POST_STATUS.HIDDEN || post.feed_key !== feedKeyFor(ctx.hostel)) {
    throw nightError("NIGHT_POST_NOT_FOUND");
  }
  if (String(post.author_id) === String(userId)) throw nightError("SELF_RESPONSE");

  const existing = await Conversation.findOne({
    kind: "night",
    product_id: post._id,
    $or: [{ buyer_id: userId }, { seller_id: userId }],
  })
    .select("_id")
    .lean();
  if (existing) return { conversationId: String(existing._id), existing: true };

  if (post.status !== NIGHT_POST_STATUS.OPEN || post.expires_at <= now) throw nightError("NIGHT_POST_CLOSED");
  const author = await User.findById(post.author_id).select("name status").lean();
  if (!author || author.status !== "active") throw nightError("NIGHT_POST_NOT_FOUND");

  const { limits, cash_swap: cs } = ctx.config;
  const counts = await countsFor(userId, window.nightKey, now);
  if (counts.responsesTonight >= limits.responses_per_night) {
    throw nightError("NIGHT_LIMIT_REACHED", {
      message: `You've started ${limits.responses_per_night} night chats tonight. That's the limit.`,
      limit: limits.responses_per_night,
    });
  }
  if (post.type === "cash_swap") {
    if (cs.require_college_verified && !ctx.user.is_college_verified) throw nightError("COLLEGE_VERIFICATION_REQUIRED");
    if (counts.cashTotal + (post.cash_swap?.amount || 0) > cs.max_per_night) {
      throw nightError("CASH_SWAP_LIMIT", { message: `Cash swaps are capped at ₹${cs.max_per_night} per person per night.` });
    }
  }

  const { sellerId, buyerId } = rolesFor(post, userId);
  // The chat stays open while the post is up (two nights), plus the grace hours.
  const readOnlyAfter = new Date(new Date(post.expires_at).getTime() + ctx.config.chat_grace_hours * 3600 * 1000);
  let conversation;
  try {
    conversation = await Conversation.create({
      kind: "night",
      product_id: post._id,
      buyer_id: buyerId,
      seller_id: sellerId,
      product_snapshot: {
        title: post.title,
        image: "",
        selling_price: post.type === "cash_swap" ? post.cash_swap?.amount || 0 : post.price || 0,
        isGirlsOnly: false,
      },
      night: {
        post_type: post.type,
        title: post.title,
        price: post.price || 0,
        quantity: post.quantity || 1,
        cash_direction: post.cash_swap?.direction || null,
        cash_amount: post.cash_swap?.amount ?? null,
        hostel_code: post.hostel_code || ctx.hostel.code,
        night_key: post.night_key,
        started_by: ctx.user._id,
        started_at: now,
        status: "open",
        done_by: [],
        read_only_after: readOnlyAfter,
      },
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const again = await Conversation.findOne({ buyer_id: buyerId, seller_id: sellerId, product_id: post._id }).select("_id").lean();
    if (again) return { conversationId: String(again._id), existing: true };
    throw error;
  }

  await NightPost.updateOne({ _id: post._id }, { $inc: { responders_count: 1 } });
  await NightPost.updateOne({ _id: post._id, first_response_at: null }, { $set: { first_response_at: now } });

  const meet =
    post.meet_point === "spot" && post.meet_spot?.name
      ? [post.meet_spot.name, post.meet_spot.detail].filter(Boolean).join(" (") + (post.meet_spot.detail ? ")" : "")
      : (NIGHT_LABELS.meet_point[post.meet_point] || "the block lobby").toLowerCase();
  await pushNightSystemMessage(
    conversation,
    userId,
    `🌙 Night Deals · ${blockLabel(ctx.hostel)} · "${post.title}". Meet at ${meet}. Never pay before you meet.`,
  );
  if (post.type === "cash_swap") await pushNightSystemMessage(conversation, userId, CASH_SAFETY_TEXT);

  notifyNewMessage({
    conversationId: conversation._id,
    senderId: userId,
    receiverId: post.author_id,
    senderName: firstName(ctx.user.name),
    textSnippet: `Replied to your Night Deals post "${post.title}"`,
  }).catch(() => {});
  emitToRoom(nightRoom(post.feed_key), "night:post:update", {
    _id: String(post._id),
    responders_count: (post.responders_count || 0) + 1,
  });
  return { conversationId: String(conversation._id), existing: false };
};

const loadNightThread = async (userId, conversationId) => {
  if (!validId(conversationId)) throw new AppError("Chat not found", 404);
  const conversation = await Conversation.findById(conversationId);
  if (!conversation || conversation.kind !== "night") throw new AppError("Chat not found", 404);
  const me = String(userId);
  if (String(conversation.buyer_id) !== me && String(conversation.seller_id) !== me) {
    throw new AppError("You do not have access to this conversation.", 403);
  }
  return conversation;
};

const notifySiblingThreads = async (post, exceptId, text) => {
  const siblings = await Conversation.find({
    kind: "night",
    product_id: post._id,
    _id: { $ne: exceptId },
    "night.status": "open",
  })
    .limit(30)
    .lean();
  for (const s of siblings) await pushNightSystemMessage(s, post.author_id, text).catch(() => {});
};

/** Both sides tap Done → the deal is done. The giver may say how many changed hands. */
export const markNightDone = async (userId, conversationId, { qty } = {}, now = new Date()) => {
  const conversation = await loadNightThread(userId, conversationId);
  if (conversation.night?.status !== "open") throw nightError("NIGHT_THREAD_CLOSED");
  if (conversation.night?.read_only_after && conversation.night.read_only_after < now) throw nightError("NIGHT_CHAT_CLOSED");
  const me = new ObjectId(String(userId));
  const update = { $addToSet: { "night.done_by": me } };
  const isGiver = String(conversation.seller_id) === String(userId);
  const q = intIn(qty, 1, NIGHT_RULES.MAX_QUANTITY);
  if (isGiver && q) update.$set = { "night.done_qty": Math.min(q, conversation.night.quantity || q) };
  const updated = await Conversation.findOneAndUpdate({ _id: conversation._id, "night.status": "open" }, update, { returnDocument: "after" });
  if (!updated) throw nightError("NIGHT_THREAD_CLOSED");

  const doneBy = new Set((updated.night.done_by || []).map(String));
  const user = await User.findById(userId).select("name").lean();
  if (!(doneBy.has(String(updated.buyer_id)) && doneBy.has(String(updated.seller_id)))) {
    await pushNightSystemMessage(updated, userId, `✅ ${firstName(user?.name)} marked this done. Tap Done too once you've swapped.`);
    emitToConversation(updated._id, "night:thread", nightThreadState(updated));
    return nightThreadState(updated);
  }

  // Both sides: finish exactly once.
  const finished = await Conversation.findOneAndUpdate(
    { _id: updated._id, "night.status": "open" },
    { $set: { "night.status": "done", "night.done_at": now } },
    { returnDocument: "after" },
  );
  if (!finished) return nightThreadState(updated);

  const post = await NightPost.findById(finished.product_id);
  if (post && post.status === NIGHT_POST_STATUS.OPEN) {
    if (post.type === "offer") {
      const take = Math.max(1, Math.min(finished.night.done_qty || 1, post.quantity));
      // Never below zero: two "Done"s racing for the last unit both finish,
      // the post simply ends at 0.
      let after = await NightPost.findOneAndUpdate(
        { _id: post._id, remaining: { $gte: take } },
        { $inc: { remaining: -take } },
        { returnDocument: "after" },
      );
      if (!after) after = await NightPost.findOneAndUpdate({ _id: post._id }, { $set: { remaining: 0 } }, { returnDocument: "after" });
      if (after.remaining <= 0) {
        await NightPost.updateOne({ _id: post._id, status: NIGHT_POST_STATUS.OPEN }, { $set: { status: NIGHT_POST_STATUS.DONE } });
        emitToRoom(nightRoom(post.feed_key), "night:post:remove", { postId: String(post._id) });
        await notifySiblingThreads(post, finished._id, "This item is gone 🙏");
      } else {
        emitToRoom(nightRoom(post.feed_key), "night:post:update", { _id: String(post._id), remaining: after.remaining });
      }
    } else {
      await NightPost.updateOne({ _id: post._id, status: NIGHT_POST_STATUS.OPEN }, { $set: { status: NIGHT_POST_STATUS.DONE } });
      emitToRoom(nightRoom(post.feed_key), "night:post:remove", { postId: String(post._id) });
      await notifySiblingThreads(post, finished._id, "Sorted by someone else, thanks for helping!");
    }
  }
  await User.updateMany({ _id: { $in: [finished.buyer_id, finished.seller_id] } }, { $inc: { "night_mart.deals_done": 1 } });
  await pushNightSystemMessage(finished, userId, "🎉 You both marked this done. Thanks for helping your block!");
  emitToConversation(finished._id, "night:thread", nightThreadState(finished));
  return nightThreadState(finished);
};

export const cancelNightThread = async (userId, conversationId) => {
  const conversation = await loadNightThread(userId, conversationId);
  const updated = await Conversation.findOneAndUpdate(
    { _id: conversation._id, "night.status": "open" },
    { $set: { "night.status": "cancelled", "night.cancelled_by": new ObjectId(String(userId)) } },
    { returnDocument: "after" },
  );
  if (!updated) throw nightError("NIGHT_THREAD_CLOSED");
  const user = await User.findById(userId).select("name").lean();
  await pushNightSystemMessage(updated, userId, `${firstName(user?.name)} cancelled this night deal.`);
  emitToConversation(updated._id, "night:thread", nightThreadState(updated));
  return nightThreadState(updated);
};

/** The other side didn't turn up. A strike only counts from experienced reporters; staff see every one. */
export const reportNightNoShow = async (userId, conversationId, now = new Date()) => {
  const conversation = await loadNightThread(userId, conversationId);
  if (conversation.night?.status !== "open") throw nightError("NIGHT_THREAD_CLOSED");
  const startedAt = new Date(conversation.night?.started_at || conversation.createdAt);
  if (now - startedAt < NIGHT_RULES.NO_SHOW_MIN_AGE_MS) {
    throw new AppError("Give them 15 minutes from when the chat started first.", 400);
  }
  const updated = await Conversation.findOneAndUpdate(
    { _id: conversation._id, "night.status": "open", "night.no_show_by": null },
    { $set: { "night.status": "cancelled", "night.no_show_by": new ObjectId(String(userId)), "night.cancelled_by": new ObjectId(String(userId)) } },
    { returnDocument: "after" },
  );
  if (!updated) throw nightError("NIGHT_THREAD_CLOSED");
  const otherId = otherParty(updated, userId);
  const reporter = await User.findById(userId).select("name night_mart.deals_done").lean();
  await pushNightSystemMessage(updated, userId, `${firstName(reporter?.name)} reported a no-show. This night deal is closed.`);
  try {
    await Report.create({
      reporter_id: userId,
      reporter_name: reporter?.name,
      target_id: otherId,
      target_model: "User",
      reason: "night_scam",
      description: `Night Deals no-show on "${updated.night?.title || "a post"}".`,
      conversation_id: updated._id,
      priority: "normal",
    });
  } catch (error) {
    if (error?.code !== 11000) console.error("[NightMart] no-show report failed:", error?.message);
  }
  if ((reporter?.night_mart?.deals_done || 0) >= NIGHT_RULES.NO_SHOW_MIN_DEALS) {
    await addNightStrike(otherId, "no-show");
  }
  emitToConversation(updated._id, "night:thread", nightThreadState(updated));
  return nightThreadState(updated);
};

/** Close my post early (others' open chats get a note). */
export const closeNightPost = async (userId, postId, now = new Date()) => {
  if (!validId(postId)) throw nightError("NIGHT_POST_NOT_FOUND");
  const post = await NightPost.findOneAndUpdate(
    { _id: postId, author_id: userId, status: NIGHT_POST_STATUS.OPEN },
    { $set: { status: NIGHT_POST_STATUS.CLOSED } },
    { returnDocument: "after" },
  );
  if (!post) throw nightError("NIGHT_POST_CLOSED");
  emitToRoom(nightRoom(post.feed_key), "night:post:remove", { postId: String(post._id) });
  if (post.expires_at > now) await notifySiblingThreads(post, null, "The author closed this post.");
  return { closed: true };
};

// ─── Reports ───────────────────────────────────────────────────────────────

/** Report a night post (same block, or someone with a chat on it). 3 pending reports hide it. */
export const reportNightPost = async (userId, postId, { reason, description } = {}, now = new Date()) => {
  if (!NIGHT_REPORT_REASONS.includes(reason)) throw new AppError("Pick a reason.", 400);
  const desc = description === undefined || description === null ? undefined : String(description).trim();
  if (desc !== undefined && desc.length > 0 && desc.length < 10) throw new AppError("Description must be at least 10 characters", 400);
  if (!validId(postId)) throw nightError("NIGHT_POST_NOT_FOUND");
  const post = await NightPost.findById(postId).lean();
  if (!post) throw nightError("NIGHT_POST_NOT_FOUND");
  if (String(post.author_id) === String(userId)) throw new AppError("You can't report your own post.", 400);

  const ctx = await loadNightContext(userId);
  const sameBlock = ctx.hostel && feedKeyFor(ctx.hostel) === post.feed_key;
  const inThread =
    !sameBlock &&
    (await Conversation.exists({ kind: "night", product_id: post._id, $or: [{ buyer_id: userId }, { seller_id: userId }] }));
  if (!sameBlock && !inThread) throw nightError("NIGHT_POST_NOT_FOUND");

  const recent = await Report.countDocuments({ reporter_id: userId, createdAt: { $gte: new Date(now.getTime() - 3600 * 1000) } });
  if (recent >= NIGHT_RULES.REPORTS_PER_HOUR) throw new AppError("Too many reports submitted. Please try again later.", 429);
  if (await Report.exists({ reporter_id: userId, target_id: post._id, target_model: "NightPost" })) {
    throw nightError("ALREADY_REPORTED");
  }

  await Report.create({
    reporter_id: userId,
    reporter_name: ctx.user.name,
    target_id: post._id,
    target_model: "NightPost",
    reason,
    description: desc || undefined,
    priority: reason === "night_scam" || reason === "not_in_block" ? "high" : "normal",
    priority_rank: reason === "night_scam" || reason === "not_in_block" ? 2 : 1,
  });
  await NightPost.updateOne({ _id: post._id }, { $inc: { report_count: 1 } });

  const pending = await Report.countDocuments({ target_id: post._id, target_model: "NightPost", status: REPORT_STATUS.PENDING });
  let hidden = false;
  if (pending >= NIGHT_RULES.AUTO_HIDE_REPORTS && post.status === NIGHT_POST_STATUS.OPEN) {
    const r = await NightPost.updateOne(
      { _id: post._id, status: NIGHT_POST_STATUS.OPEN },
      { $set: { status: NIGHT_POST_STATUS.HIDDEN, hidden_at: now } },
    );
    if (r.modifiedCount) {
      hidden = true;
      emitToRoom(nightRoom(post.feed_key), "night:post:remove", { postId: String(post._id) });
      notifyUser({
        userId: post.author_id,
        type: "night_mart",
        title: "Your Night Deals post was hidden",
        message: `"${post.title}" was hidden after several reports. Our team will review it.`,
        actionUrl: "/night",
        actionLabel: "Open Night Deals",
      }).catch(() => {});
    }
  }
  return { reported: true, hidden };
};

// ─── Chat guard (used by message.service) ─────────────────────────────────

/** Night chats become read-only after window close + grace. */
export const assertNightChatWritable = (conversation, now = new Date()) => {
  if (conversation?.kind !== "night") return;
  const until = conversation.night?.read_only_after;
  if (until && new Date(until) < now) throw nightError("NIGHT_CHAT_CLOSED");
};
