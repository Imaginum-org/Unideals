/**
 * Night Mart 🌙: staff-side service (admin portal). Hostels per campus,
 * the campus Night Mart settings, overrides, block-change requests, user
 * blocks/bans and night-post moderation. Campus limits for support staff are
 * applied here or by the routes (requireInScope).
 */
import mongoose from "mongoose";
import Campus from "../models/Campus.model.js";
import Hostel from "../models/Hostel.model.js";
import User from "../models/User.model.js";
import NightPost from "../models/NightPost.model.js";
import HostelProof from "../models/HostelProof.model.js";
import Report from "../models/Report.model.js";
import { REPORT_STATUS } from "../config/constants.js";
import { NIGHT_POST_STATUS } from "../config/nightMart.js";
import {
  feedKeyFor,
  getNightWindow,
  hostelAllowsGender,
  nightRoom,
  resolveNightConfig,
  windowLengthMinutes,
} from "../utils/nightMart.js";
import { emitToCampus, emitToRoom, emitToUser, leaveRoomsByPrefix } from "../utils/socket.js";
import { campusIn } from "./campusScope.service.js";
import { notifyUser } from "./notification.service.js";
import { clearNightCaches, closeOpenPostsOf, getNightStatus } from "./nightMart.service.js";

const { ObjectId } = mongoose.Types;

const httpError = (message, statusCode = 400, extra = {}) =>
  Object.assign(new Error(message), { statusCode, isOperational: true, ...extra });

const validId = (id) => ObjectId.isValid(String(id || ""));

const inScope = (scope, campusId) => !scope || scope.some((id) => String(id) === String(campusId));

const loadCampus = async (campusId, scope) => {
  if (!validId(campusId)) throw httpError("Invalid campus id");
  if (!inScope(scope, campusId)) throw httpError("Campus not found in your campuses", 404);
  const campus = await Campus.findById(campusId).lean();
  if (!campus) throw httpError("Campus not found", 404);
  return campus;
};

const loadHostelScoped = async (hostelId, scope) => {
  if (!validId(hostelId)) throw httpError("Invalid hostel id");
  const hostel = await Hostel.findById(hostelId);
  if (!hostel || !inScope(scope, hostel.campus_id)) throw httpError("Hostel not found", 404);
  return hostel;
};

const toAdminHostel = (h, counts = {}) => ({
  _id: String(h._id),
  campus_id: String(h.campus_id),
  code: h.code,
  name: h.name,
  short_name: h.short_name || null,
  type: h.type,
  zone: h.zone || null,
  floors: h.floors ?? null,
  night_mart: {
    enabled: h.night_mart?.enabled !== false,
    opens_at: h.night_mart?.opens_at || null,
    closes_at: h.night_mart?.closes_at || null,
  },
  is_active: Boolean(h.is_active),
  sort_order: h.sort_order || 0,
  residents: counts.residents || 0,
  openPosts: counts.openPosts || 0,
  createdAt: h.createdAt,
  updatedAt: h.updatedAt,
});

// ─── Hostels ───────────────────────────────────────────────────────────────

export const listCampusHostels = async (campusId, scope = null) => {
  const campus = await loadCampus(campusId, scope);
  const hostels = await Hostel.find({ campus_id: campus._id }).sort({ sort_order: 1, code: 1 }).lean();
  const ids = hostels.map((h) => h._id);
  const now = new Date();
  const [residents, posts] = await Promise.all([
    ids.length
      ? User.aggregate([{ $match: { "hostel.hostel_id": { $in: ids } } }, { $group: { _id: "$hostel.hostel_id", n: { $sum: 1 } } }])
      : [],
    ids.length
      ? NightPost.aggregate([
          { $match: { hostel_id: { $in: ids }, status: NIGHT_POST_STATUS.OPEN, expires_at: { $gt: now } } },
          { $group: { _id: "$hostel_id", n: { $sum: 1 } } },
        ])
      : [],
  ]);
  const r = new Map(residents.map((x) => [String(x._id), x.n]));
  const p = new Map(posts.map((x) => [String(x._id), x.n]));
  return {
    campus: { _id: String(campus._id), slug: campus.slug, name: campus.name, short_name: campus.short_name },
    hostels: hostels.map((h) => toAdminHostel(h, { residents: r.get(String(h._id)), openPosts: p.get(String(h._id)) })),
  };
};

// Blocks in one zone share a feed, so a ladies' block may only share with
// other ladies' blocks (men's and mixed blocks may share with each other).
const assertZoneConsistent = async (campusId, zone, type, exceptId = null) => {
  if (!zone) return;
  const others = await Hostel.find({ campus_id: campusId, zone: String(zone).toLowerCase(), _id: { $ne: exceptId } })
    .select("type")
    .lean();
  const types = new Set([type, ...others.map((h) => h.type)]);
  if (types.has("ladies") && types.size > 1) {
    throw httpError("A ladies' block can only share a zone with other ladies' blocks.");
  }
};

const hostelFields = (body) => {
  const out = {};
  for (const key of ["name", "short_name", "type", "floors", "sort_order", "is_active"]) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  if (body.zone !== undefined) out.zone = body.zone ? String(body.zone).trim().toLowerCase() : null;
  if (body.night_mart) {
    for (const key of ["enabled", "opens_at", "closes_at"]) {
      if (body.night_mart[key] !== undefined) out[`night_mart.${key}`] = body.night_mart[key] || (key === "enabled" ? false : null);
    }
  }
  return out;
};

export const createHostel = async (campusId, body, scope = null) => {
  const campus = await loadCampus(campusId, scope);
  await assertZoneConsistent(campus._id, body.zone, body.type);
  try {
    const hostel = await Hostel.create({
      campus_id: campus._id,
      code: body.code,
      name: body.name,
      short_name: body.short_name || null,
      type: body.type,
      zone: body.zone ? String(body.zone).toLowerCase() : null,
      floors: body.floors ?? null,
      sort_order: body.sort_order ?? 0,
      is_active: body.is_active ?? true,
      night_mart: body.night_mart || {},
    });
    clearNightCaches();
    return toAdminHostel(hostel.toObject());
  } catch (error) {
    if (error?.code === 11000) throw httpError(`Block code ${String(body.code).toUpperCase()} already exists on this campus.`, 409);
    throw error;
  }
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Range ("MH" + A–T, skip I/O) or explicit rows. Existing codes are left alone. */
export const bulkCreateHostels = async (campusId, body, scope = null) => {
  const campus = await loadCampus(campusId, scope);
  let rows = [];
  if (Array.isArray(body.rows) && body.rows.length) {
    rows = body.rows;
  } else {
    const from = LETTERS.indexOf(String(body.from || "").toUpperCase());
    const to = LETTERS.indexOf(String(body.to || "").toUpperCase());
    if (from < 0 || to < 0 || to < from) throw httpError("Pick a valid letter range, like A to T.");
    const skip = new Set((body.skip || []).map((s) => String(s).toUpperCase()));
    const prefix = String(body.prefix || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const namePrefix = String(body.name_prefix || (body.type === "ladies" ? "Ladies' Hostel" : body.type === "mens" ? "Men's Hostel" : "Hostel")).trim();
    for (let i = from; i <= to; i++) {
      const letter = LETTERS[i];
      if (skip.has(letter)) continue;
      rows.push({
        code: prefix ? `${prefix}-${letter}` : letter,
        name: `${namePrefix} ${letter} Block`,
        short_name: `${prefix ? `${prefix} ` : ""}${letter} Block`,
        type: body.type,
        sort_order: (body.sort_start || 0) + i,
      });
    }
  }
  if (!rows.length) throw httpError("Nothing to add.");
  if (rows.length > 200) throw httpError("Add at most 200 blocks at once.");
  const created = [];
  const skipped = [];
  for (const row of rows) {
    const code = String(row.code || "").toUpperCase().trim();
    try {
      const res = await Hostel.updateOne(
        { campus_id: campus._id, code },
        {
          $setOnInsert: {
            campus_id: campus._id,
            code,
            name: row.name || code,
            short_name: row.short_name || null,
            type: row.type,
            zone: row.zone ? String(row.zone).toLowerCase() : null,
            floors: row.floors ?? null,
            sort_order: row.sort_order ?? 0,
            is_active: true,
          },
        },
        { upsert: true, runValidators: true },
      );
      (res.upsertedCount ? created : skipped).push(code);
    } catch (error) {
      skipped.push(`${code} (${error.message})`);
    }
  }
  clearNightCaches();
  return { created, skipped };
};

export const updateHostel = async (hostelId, body, scope = null) => {
  const hostel = await loadHostelScoped(hostelId, scope);
  const set = hostelFields(body);
  const nextType = set.type || hostel.type;
  const nextZone = set.zone !== undefined ? set.zone : hostel.zone;

  if (set.type && set.type !== hostel.type) {
    // Refuse while someone who couldn't live there is assigned to it.
    const residents = await User.find({ "hostel.hostel_id": hostel._id }).select("gender").lean();
    if (residents.some((u) => !hostelAllowsGender(set.type, u.gender))) {
      throw httpError("Some residents of this block can't live in that type of block. Move them first.", 409);
    }
  }
  if (set.zone !== undefined || set.type) await assertZoneConsistent(hostel.campus_id, nextZone, nextType, hostel._id);

  const oldFeedKey = feedKeyFor(hostel);
  const wasActive = hostel.is_active;
  const updated = await Hostel.findByIdAndUpdate(hostel._id, { $set: set }, { returnDocument: "after", runValidators: true }).lean();
  clearNightCaches();

  const newFeedKey = feedKeyFor(updated);
  if (newFeedKey !== oldFeedKey) {
    // Zone changed: open posts move to the new feed; sockets rejoin.
    await NightPost.updateMany({ hostel_id: hostel._id, status: NIGHT_POST_STATUS.OPEN }, { $set: { feed_key: newFeedKey } });
    emitToRoom(nightRoom(oldFeedKey), "night:status", { changed: true });
  }
  if (wasActive && !updated.is_active) {
    // Block switched off: its posts end and residents re-pick for free.
    const open = await NightPost.find({ hostel_id: hostel._id, status: NIGHT_POST_STATUS.OPEN }).select("_id feed_key").lean();
    if (open.length) {
      await NightPost.updateMany({ _id: { $in: open.map((p) => p._id) } }, { $set: { status: NIGHT_POST_STATUS.CLOSED } });
      for (const p of open) emitToRoom(nightRoom(p.feed_key), "night:post:remove", { postId: String(p._id) });
    }
    emitToRoom(nightRoom(oldFeedKey), "night:status", { changed: true });
  }
  return toAdminHostel(updated);
};

export const deleteHostel = async (hostelId, scope = null) => {
  const hostel = await loadHostelScoped(hostelId, scope);
  const residents = await User.countDocuments({ "hostel.hostel_id": hostel._id });
  if (residents > 0) {
    throw httpError(`${residents} student${residents === 1 ? " lives" : "s live"} here. Deactivate the block instead.`, 409);
  }
  await NightPost.updateMany({ hostel_id: hostel._id, status: NIGHT_POST_STATUS.OPEN }, { $set: { status: NIGHT_POST_STATUS.CLOSED } });
  await Hostel.deleteOne({ _id: hostel._id });
  clearNightCaches();
  return { deleted: true, code: hostel.code };
};

// ─── Campus Night Mart settings ────────────────────────────────────────────

const nightPublicConfig = (campus) => {
  const cfg = resolveNightConfig(campus.night_mart);
  return {
    enabled: cfg.enabled,
    timezone: cfg.timezone,
    opens_at: cfg.opens_at,
    closes_at: cfg.closes_at,
    post_ttl_minutes: cfg.post_ttl_minutes,
    chat_grace_hours: cfg.chat_grace_hours,
    quiet_from: cfg.quiet_from,
    override: cfg.override,
    repick_until: cfg.repick_until || null,
    limits: cfg.limits,
    cash_swap: cfg.cash_swap,
    extra_blocked_terms: cfg.extra_blocked_terms,
    rules_version: String(cfg.rules_version),
  };
};

export const getNightMartSettings = async (campusId, scope = null, now = new Date()) => {
  const campus = await loadCampus(campusId, scope);
  const window = getNightWindow({ config: campus.night_mart, now });
  const [hostels, activeHostels, residents, tonight, openNow, pendingRequests] = await Promise.all([
    Hostel.countDocuments({ campus_id: campus._id }),
    Hostel.countDocuments({ campus_id: campus._id, is_active: true }),
    User.countDocuments({ campus_id: campus._id, "hostel.hostel_id": { $type: "objectId" } }),
    window.nightKey ? NightPost.countDocuments({ campus_id: campus._id, night_key: window.nightKey }) : 0,
    NightPost.countDocuments({ campus_id: campus._id, status: NIGHT_POST_STATUS.OPEN, expires_at: { $gt: now } }),
    User.countDocuments({ campus_id: campus._id, "hostel.change_request.status": "pending" }),
  ]);
  return {
    campus: { _id: String(campus._id), slug: campus.slug, name: campus.name, short_name: campus.short_name, is_active: campus.is_active },
    settings: nightPublicConfig(campus),
    live: {
      isOpen: window.isOpen,
      reason: window.reason,
      opensAt: window.opensAt,
      closesAt: window.closesAt,
      nightKey: window.nightKey,
      serverNow: now,
    },
    counts: { hostels, activeHostels, residents, postsTonight: tonight, openPosts: openNow, pendingRequests },
  };
};

const NIGHT_SETTING_KEYS = ["enabled", "timezone", "opens_at", "closes_at", "post_ttl_minutes", "chat_grace_hours", "quiet_from", "extra_blocked_terms", "rules_version"];

export const updateNightMartSettings = async (campusId, body, scope = null) => {
  const campus = await loadCampus(campusId, scope);
  const current = resolveNightConfig(campus.night_mart);
  const set = {};
  for (const key of NIGHT_SETTING_KEYS) if (body[key] !== undefined) set[`night_mart.${key}`] = body[key];
  for (const group of ["limits", "cash_swap"]) {
    if (body[group]) for (const [k, v] of Object.entries(body[group])) if (v !== undefined) set[`night_mart.${group}.${k}`] = v;
  }
  if (set["night_mart.timezone"]) {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: set["night_mart.timezone"] });
    } catch {
      throw httpError("Unknown timezone.");
    }
  }
  const opens = set["night_mart.opens_at"] ?? current.opens_at;
  const closes = set["night_mart.closes_at"] ?? current.closes_at;
  const length = windowLengthMinutes(opens, closes);
  if (length === null || opens === closes) throw httpError("Opening and closing times must differ.");
  if (length < 60 || length > 12 * 60) throw httpError("The window must be between 1 and 12 hours long.");
  const min = set["night_mart.cash_swap.min_amount"] ?? current.cash_swap.min_amount;
  const max = set["night_mart.cash_swap.max_amount"] ?? current.cash_swap.max_amount;
  if (min > max) throw httpError("The cash swap minimum can't be above the maximum.");
  if (set["night_mart.extra_blocked_terms"]) {
    set["night_mart.extra_blocked_terms"] = [
      ...new Set(set["night_mart.extra_blocked_terms"].map((t) => String(t).trim().toLowerCase()).filter(Boolean)),
    ].slice(0, 100);
  }
  if (set["night_mart.enabled"] === true && !(await Hostel.exists({ campus_id: campus._id, is_active: true }))) {
    throw httpError("Add at least one active hostel block before turning Night Mart on.", 409);
  }
  const updated = await Campus.findByIdAndUpdate(campus._id, { $set: set }, { returnDocument: "after", runValidators: true }).lean();
  clearNightCaches();
  emitToCampus(campus._id, "night:status", { changed: true });
  return { settings: nightPublicConfig(updated) };
};

export const setNightOverride = async (campusId, { mode, until, reason }, scope = null, now = new Date()) => {
  const campus = await loadCampus(campusId, scope);
  let override = { mode: "auto", until: null, reason: null };
  if (mode && mode !== "auto") {
    const end = new Date(until);
    if (Number.isNaN(end.getTime()) || end <= now) throw httpError("Pick an end time in the future.");
    if (end - now > 31 * 24 * 3600 * 1000) throw httpError("Overrides can last at most 31 days.");
    override = { mode, until: end, reason: reason ? String(reason).trim().slice(0, 140) : null };
  }
  const updated = await Campus.findByIdAndUpdate(campus._id, { $set: { "night_mart.override": override } }, { returnDocument: "after" }).lean();
  clearNightCaches();
  emitToCampus(campus._id, "night:status", { changed: true, override: override.mode });
  return getNightMartSettings(updated._id, scope, now);
};

export const setRepickWindow = async (campusId, { until }, scope = null, now = new Date()) => {
  const campus = await loadCampus(campusId, scope);
  let value = null;
  if (until) {
    value = new Date(until);
    if (Number.isNaN(value.getTime()) || value <= now) throw httpError("Pick an end time in the future.");
    if (value - now > 60 * 24 * 3600 * 1000) throw httpError("A re-pick window can last at most 60 days.");
  }
  await Campus.updateOne({ _id: campus._id }, { $set: { "night_mart.repick_until": value } });
  clearNightCaches();
  emitToCampus(campus._id, "night:status", { changed: true });
  return getNightMartSettings(campus._id, scope, now);
};

// ─── Block-change requests ─────────────────────────────────────────────────

export const listHostelRequests = async (query = {}, scope = null) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const match = { "hostel.change_request.status": "pending" };
  if (query.campus && validId(query.campus)) {
    if (!inScope(scope, query.campus)) return { data: [], pagination: { total: 0, page, limit, totalPages: 1 } };
    match.campus_id = new ObjectId(String(query.campus));
  } else if (scope) {
    match.campus_id = campusIn(scope);
  }
  const [total, users] = await Promise.all([
    User.countDocuments(match),
    User.find(match)
      .select("name email gender campus_id hostel createdAt")
      .populate("campus_id", "name short_name")
      .sort({ "hostel.change_request.requested_at": 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  const hostelIds = [...new Set(users.flatMap((u) => [u.hostel?.hostel_id, u.hostel?.change_request?.requested_hostel_id]).filter(Boolean).map(String))];
  const [hostels, proofs] = await Promise.all([
    hostelIds.length ? Hostel.find({ _id: { $in: hostelIds } }).select("code name type").lean() : [],
    users.length ? HostelProof.find({ user_id: { $in: users.map((u) => u._id) } }).select("user_id").lean() : [],
  ]);
  const hostelById = new Map(hostels.map((h) => [String(h._id), h]));
  const withProof = new Set(proofs.map((p) => String(p.user_id)));
  const brief = (id) => {
    const h = id && hostelById.get(String(id));
    return h ? { _id: String(h._id), code: h.code, name: h.name, type: h.type } : null;
  };
  return {
    data: users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      gender: u.gender || null,
      campus: u.campus_id ? { name: u.campus_id.name, short_name: u.campus_id.short_name } : null,
      current: brief(u.hostel?.hostel_id),
      requested: brief(u.hostel?.change_request?.requested_hostel_id),
      requestedAt: u.hostel?.change_request?.requested_at || null,
      hasProof: withProof.has(String(u._id)),
      proofUrl: withProof.has(String(u._id)) ? `/api/admin/hostel-requests/${u._id}/proof` : null,
    })),
    pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
};

export const getHostelProofForReview = async (userId) => {
  if (!validId(userId)) throw httpError("Invalid user id");
  const user = await User.findById(userId).select("hostel.change_request").lean();
  if (!user) throw httpError("User not found", 404);
  if (user.hostel?.change_request?.status !== "pending") throw httpError("No pending block-change request", 409);
  const proof = await HostelProof.findOne({ user_id: userId }).select("data mimetype size").lean();
  if (!proof) throw httpError("The photo has expired. Reject the request so the student can send a new one.", 404);
  return proof;
};

export const reviewHostelRequest = async (userId, action, note = null, now = new Date()) => {
  if (!validId(userId)) throw httpError("Invalid user id");
  const act = String(action || "").toLowerCase();
  if (!["approve", "reject"].includes(act)) throw httpError("Invalid action");
  const user = await User.findById(userId).select("name gender campus_id hostel").lean();
  if (!user) throw httpError("User not found", 404);
  const req = user.hostel?.change_request;
  if (req?.status !== "pending") throw httpError("No pending block-change request", 409);
  const reviewNote = typeof note === "string" && note.trim() ? note.trim().slice(0, 300) : null;

  if (act === "reject") {
    await User.updateOne(
      { _id: user._id },
      { $set: { "hostel.change_request.status": "rejected", "hostel.change_request.reviewed_at": now, "hostel.change_request.review_note": reviewNote } },
    );
    await HostelProof.deleteOne({ user_id: user._id });
    notifyUser({
      userId: user._id,
      type: "night_mart",
      title: "Block change not approved",
      message: `We couldn't move you to a new block.${reviewNote ? ` Reason: ${reviewNote}` : ""} Your photo has been deleted.`,
      actionUrl: "/settings?tab=night-mart",
      actionLabel: "Open Settings",
    }).catch(() => {});
    return { status: "rejected" };
  }

  const target = await Hostel.findById(req.requested_hostel_id).lean();
  if (!target || !target.is_active || String(target.campus_id) !== String(user.campus_id)) {
    throw httpError("That block is no longer available. Reject the request instead.", 409);
  }
  if (!hostelAllowsGender(target.type, user.gender)) throw httpError("This student can't live in that type of block.", 409);
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        "hostel.hostel_id": target._id,
        "hostel.code": target.code,
        "hostel.floor": null,
        "hostel.changed_at": now,
        "hostel.set_at": now,
        "hostel.free_change_used": true,
        "hostel.change_request.status": "approved",
        "hostel.change_request.reviewed_at": now,
        "hostel.change_request.review_note": null,
      },
    },
  );
  await HostelProof.deleteOne({ user_id: user._id });
  await closeOpenPostsOf(user._id);
  await leaveRoomsByPrefix(user._id, "night:");
  emitToUser(user._id, "night:status", { changed: true });
  notifyUser({
    userId: user._id,
    type: "night_mart",
    title: "Block change approved",
    message: `You're now in ${target.name}. Your photo has been deleted.`,
    actionUrl: "/night",
    actionLabel: "Open Night Deals",
  }).catch(() => {});
  return { status: "approved", hostel: { _id: String(target._id), code: target.code, name: target.name } };
};

// ─── Users ─────────────────────────────────────────────────────────────────

export const adminSetUserHostel = async (userId, hostelId, now = new Date()) => {
  if (!validId(userId)) throw httpError("Invalid user id");
  const user = await User.findById(userId).select("gender campus_id hostel").lean();
  if (!user) throw httpError("User not found", 404);
  const set = {};
  if (hostelId) {
    if (!validId(hostelId)) throw httpError("Invalid hostel id");
    const target = await Hostel.findById(hostelId).lean();
    if (!target || String(target.campus_id) !== String(user.campus_id)) throw httpError("That block isn't on this student's campus.", 400);
    if (!hostelAllowsGender(target.type, user.gender)) throw httpError("This student can't live in that type of block.", 409);
    Object.assign(set, {
      "hostel.hostel_id": target._id,
      "hostel.code": target.code,
      "hostel.source": "admin",
      "hostel.set_at": now,
      "hostel.changed_at": now,
      "hostel.free_change_used": true,
    });
  } else {
    Object.assign(set, { "hostel.hostel_id": null, "hostel.code": null, "hostel.floor": null, "hostel.source": "admin" });
  }
  if (user.hostel?.change_request?.status === "pending") {
    set["hostel.change_request.status"] = "cancelled";
    set["hostel.change_request.reviewed_at"] = now;
  }
  await User.updateOne({ _id: user._id }, { $set: set });
  await HostelProof.deleteOne({ user_id: user._id });
  if (String(user.hostel?.hostel_id || "") !== String(hostelId || "")) {
    await closeOpenPostsOf(user._id);
    await leaveRoomsByPrefix(user._id, "night:");
    emitToUser(user._id, "night:status", { changed: true });
  }
  return getNightStatus(user._id, now);
};

export const adminSetNightBan = async (userId, { until, reason } = {}, now = new Date()) => {
  if (!validId(userId)) throw httpError("Invalid user id");
  let value = null;
  if (until) {
    value = new Date(until);
    if (Number.isNaN(value.getTime()) || value <= now) throw httpError("Pick an end date in the future.");
  }
  const updated = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        "night_mart.banned_until": value,
        "night_mart.ban_reason": value ? String(reason || "Paused by staff").slice(0, 200) : null,
        ...(value ? {} : { "night_mart.strikes": [] }),
      },
    },
    { returnDocument: "after" },
  )
    .select("night_mart")
    .lean();
  if (!updated) throw httpError("User not found", 404);
  if (value) {
    await closeOpenPostsOf(userId);
    await leaveRoomsByPrefix(userId, "night:");
    notifyUser({
      userId,
      type: "night_mart",
      title: "You're paused from Night Deals",
      message: `Night Deals is paused for you until ${value.toDateString()}.${reason ? ` Reason: ${String(reason).slice(0, 200)}` : ""}`,
      actionUrl: "/night",
      actionLabel: "Open Night Deals",
    }).catch(() => {});
  }
  emitToUser(userId, "night:status", { changed: true });
  return { bannedUntil: updated.night_mart?.banned_until || null, reason: updated.night_mart?.ban_reason || null };
};

/** Night Mart details for the admin user drawer. */
export const getUserNightSummary = async (userId) => {
  if (!validId(userId)) throw httpError("Invalid user id");
  const user = await User.findById(userId).select("hostel night_mart campus_id gender").lean();
  if (!user) throw httpError("User not found", 404);
  const hostel = user.hostel?.hostel_id ? await Hostel.findById(user.hostel.hostel_id).select("code name type is_active").lean() : null;
  const options = user.campus_id
    ? (await Hostel.find({ campus_id: user.campus_id, is_active: true }).select("code name type").sort({ sort_order: 1, code: 1 }).lean())
        .filter((h) => hostelAllowsGender(h.type, user.gender))
        .map((h) => ({ _id: String(h._id), code: h.code, name: h.name }))
    : [];
  const since = Date.now() - 30 * 24 * 3600 * 1000;
  return {
    hostel: hostel ? { _id: String(hostel._id), code: hostel.code, name: hostel.name, type: hostel.type, active: hostel.is_active } : null,
    source: user.hostel?.source || null,
    pendingRequest: user.hostel?.change_request?.status === "pending",
    dealsDone: user.night_mart?.deals_done || 0,
    strikes: (user.night_mart?.strikes || []).filter((d) => new Date(d).getTime() >= since).length,
    bannedUntil: user.night_mart?.banned_until && new Date(user.night_mart.banned_until) > new Date() ? user.night_mart.banned_until : null,
    banReason: user.night_mart?.ban_reason || null,
    hostelOptions: options,
  };
};

// ─── Night posts ───────────────────────────────────────────────────────────

export const listNightPostsAdmin = async (query = {}, scope = null, now = new Date()) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  const match = {};
  if (scope) match.campus_id = campusIn(scope);
  if (query.campus && validId(query.campus)) {
    if (scope && !inScope(scope, query.campus)) return { data: [], pagination: { total: 0, page, limit, totalPages: 1 } };
    match.campus_id = new ObjectId(String(query.campus));
  }
  if (query.hostel && validId(query.hostel)) match.hostel_id = new ObjectId(String(query.hostel));
  if (query.night && /^\d{4}-\d{2}-\d{2}$/.test(query.night)) match.night_key = query.night;
  if (query.type && ["offer", "request", "cash_swap"].includes(query.type)) match.type = query.type;
  if (query.status === "live") Object.assign(match, { status: NIGHT_POST_STATUS.OPEN, expires_at: { $gt: now } });
  else if (Object.values(NIGHT_POST_STATUS).includes(query.status)) match.status = query.status;
  if (query.reported === "true" || query.reported === true) match.report_count = { $gt: 0 };
  if (query.q) {
    const rx = new RegExp(String(query.q).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    match.title = rx;
  }
  const [total, posts] = await Promise.all([
    NightPost.countDocuments(match),
    NightPost.find(match)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("author_id", "name email avatar status")
      .populate("hostel_id", "code name")
      .lean(),
  ]);
  return {
    data: posts.map((p) => ({
      _id: String(p._id),
      type: p.type,
      mode: p.mode,
      title: p.title,
      note: p.note,
      price: p.price,
      mrp: p.mrp,
      quantity: p.quantity,
      remaining: p.remaining,
      cash_swap: p.type === "cash_swap" ? p.cash_swap : null,
      status: p.status,
      live: p.status === NIGHT_POST_STATUS.OPEN && p.expires_at > now,
      night_key: p.night_key,
      hostel: p.hostel_id ? { _id: String(p.hostel_id._id), code: p.hostel_id.code, name: p.hostel_id.name } : { code: p.hostel_code },
      author: p.author_id
        ? { _id: String(p.author_id._id), name: p.author_id.name, email: p.author_id.email, status: p.author_id.status }
        : null,
      responders_count: p.responders_count,
      report_count: p.report_count,
      expires_at: p.expires_at,
      hidden_at: p.hidden_at,
      createdAt: p.createdAt,
    })),
    pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
};

export const moderateNightPost = async (postId, action, scope = null, now = new Date()) => {
  if (!validId(postId)) throw httpError("Invalid post id");
  const post = await NightPost.findById(postId);
  if (!post || !inScope(scope, post.campus_id)) throw httpError("Night post not found", 404);
  if (action === "hide") {
    if (post.status === NIGHT_POST_STATUS.HIDDEN) return { status: post.status };
    post.status = NIGHT_POST_STATUS.HIDDEN;
    post.hidden_at = now;
    await post.save();
    emitToRoom(nightRoom(post.feed_key), "night:post:remove", { postId: String(post._id) });
    notifyUser({
      userId: post.author_id,
      type: "night_mart",
      title: "Your Night Deals post was removed",
      message: `"${post.title}" was removed by our team for breaking the Night Deals rules.`,
      actionUrl: "/night",
      actionLabel: "Open Night Deals",
    }).catch(() => {});
    return { status: post.status };
  }
  if (action === "restore") {
    if (post.status !== NIGHT_POST_STATUS.HIDDEN) throw httpError("Only hidden posts can be restored.", 409);
    post.status = post.expires_at > now ? NIGHT_POST_STATUS.OPEN : NIGHT_POST_STATUS.EXPIRED;
    post.hidden_at = null;
    await post.save();
    return { status: post.status };
  }
  throw httpError("Invalid action");
};

/** Moderation queue card for a reported night post. */
export const nightPostQueueDetails = async (ids) => {
  if (!ids.length) return new Map();
  const posts = await NightPost.find({ _id: { $in: ids } })
    .select("title type status hostel_code price cash_swap author_id expires_at night_key")
    .populate("author_id", "name email")
    .lean();
  return new Map(
    posts.map((p) => [
      String(p._id),
      {
        id: String(p._id),
        type: "night_post",
        title: p.title,
        postType: p.type,
        status: p.status,
        price: p.type === "cash_swap" ? p.cash_swap?.amount : p.price,
        block: p.hostel_code,
        night: p.night_key,
        expiresAt: p.expires_at,
        author: p.author_id ? { id: String(p.author_id._id), name: p.author_id.name, email: p.author_id.email } : null,
      },
    ]),
  );
};

/** Reports were dismissed: a post hidden only by reports comes back if still live. */
export const reinstateNightPostAfterDismiss = async (postId, now = new Date()) => {
  const post = await NightPost.findOneAndUpdate(
    { _id: postId, status: NIGHT_POST_STATUS.HIDDEN, expires_at: { $gt: now } },
    { $set: { status: NIGHT_POST_STATUS.OPEN, hidden_at: null } },
    { returnDocument: "after" },
  ).lean();
  return Boolean(post);
};

export const countPendingHostelRequests = (scope = null) =>
  User.countDocuments({ "hostel.change_request.status": "pending", ...(scope ? { campus_id: campusIn(scope) } : {}) });

export const countReportedNightPosts = async (scope = null) => {
  const match = { target_model: "NightPost", status: REPORT_STATUS.PENDING };
  const ids = await Report.distinct("target_id", match);
  if (!ids.length) return 0;
  return NightPost.countDocuments({ _id: { $in: ids }, ...(scope ? { campus_id: campusIn(scope) } : {}) });
};
