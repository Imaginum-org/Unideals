/**
 * Night Mart 🌙 background jobs. Schedules run in UTC (jobRegistry), so
 * every "is it night yet?" question goes through getNightWindow(), which
 * reads the campus timezone. Nothing here trusts the server's own clock zone.
 */
import Campus from "../models/Campus.model.js";
import Hostel from "../models/Hostel.model.js";
import NightPost from "../models/NightPost.model.js";
import User from "../models/User.model.js";
import { NIGHT_POST_STATUS, NIGHT_RULES } from "../config/nightMart.js";
import { blockLabel, feedKeyFor, getNightWindow, isQuietHours, nightRoom } from "../utils/nightMart.js";
import { emitToRoom } from "../utils/socket.js";
import { pushToUsers } from "../services/push.service.js";
import { closeOpenPostsOf } from "../services/nightMart.service.js";
import { defineJob } from "./jobRegistry.js";
import { bulkDeleteImages } from "../utils/imagekit.js";

const liveCampuses = () =>
  Campus.find({ is_active: true, "night_mart.enabled": true }).select("name short_name night_mart").lean();

/**
 * Push to residents who opted in, at most ALERTS_PER_NIGHT times per night
 * each. Counts are bumped first, so a crash never double-sends.
 */
const alertResidents = async ({ hostelIds, nightKey, excludeIds = [], notification, now = new Date() }) => {
  const cap = NIGHT_RULES.ALERTS_PER_NIGHT;
  const recipients = await User.find({
    "hostel.hostel_id": { $in: hostelIds },
    "night_mart.alerts": true,
    status: "active",
    _id: { $nin: excludeIds },
    $and: [
      { $or: [{ "night_mart.banned_until": null }, { "night_mart.banned_until": { $lte: now } }] },
      { $or: [{ "night_mart.alerts_night": { $ne: nightKey } }, { "night_mart.alerts_count": { $lt: cap } }] },
    ],
  })
    .select("_id")
    .limit(5000)
    .lean();
  if (!recipients.length) return 0;
  const ids = recipients.map((u) => u._id);
  await User.updateMany({ _id: { $in: ids } }, [
    {
      $set: {
        "night_mart.alerts_count": {
          $cond: [{ $eq: ["$night_mart.alerts_night", nightKey] }, { $add: [{ $ifNull: ["$night_mart.alerts_count", 0] }, 1] }, 1],
        },
        "night_mart.alerts_night": nightKey,
      },
    },
  ]);
  await pushToUsers(ids, { kind: "night_mart", actionPath: "/night", ...notification });
  return ids.length;
};

// ─── Expire ───────────────────────────────────────────────────────────────

export const expireNightPosts = async (now = new Date()) => {
  const due = await NightPost.find({ status: NIGHT_POST_STATUS.OPEN, expires_at: { $lte: now } })
    .select("_id feed_key")
    .limit(2000)
    .lean();
  if (due.length) {
    await NightPost.updateMany(
      { _id: { $in: due.map((p) => p._id) }, status: NIGHT_POST_STATUS.OPEN },
      { $set: { status: NIGHT_POST_STATUS.EXPIRED } },
    );
    for (const p of due) emitToRoom(nightRoom(p.feed_key), "night:post:remove", { postId: String(p._id), expired: true });
  }

  // Authors suspended / deleted since posting: their posts end too.
  const authors = await NightPost.distinct("author_id", { status: NIGHT_POST_STATUS.OPEN });
  let closedForInactive = 0;
  if (authors.length) {
    const active = new Set((await User.find({ _id: { $in: authors }, status: "active" }).select("_id").lean()).map((u) => String(u._id)));
    for (const id of authors) if (!active.has(String(id))) closedForInactive += await closeOpenPostsOf(id);
  }
  return { expired: due.length, closedForInactive };
};

// ─── "Night Mart is open" ─────────────────────────────────────────────────

export const announceNightOpen = async (now = new Date()) => {
  const campuses = await liveCampuses();
  let blocks = 0;
  let pushed = 0;
  for (const campus of campuses) {
    const hostels = await Hostel.find({ campus_id: campus._id, is_active: true }).lean();
    for (const hostel of hostels) {
      const window = getNightWindow({ config: campus.night_mart, hostel, now });
      if (!window.isOpen || !window.nightKey) continue;
      if (hostel.night_mart?.last_announced_night === window.nightKey) continue;
      const fresh = window.opensAt && now - new Date(window.opensAt) <= NIGHT_RULES.ANNOUNCE_WITHIN_MS;
      if (!fresh && window.reason !== "force_open") continue;
      // Claim the announcement (one instance, once per block per night).
      const claimed = await Hostel.updateOne(
        { _id: hostel._id, "night_mart.last_announced_night": { $ne: window.nightKey } },
        { $set: { "night_mart.last_announced_night": window.nightKey } },
      );
      if (!claimed.modifiedCount) continue;
      emitToRoom(`campus:${campus._id}`, "night:status", { changed: true });
      if (isQuietHours({ config: campus.night_mart, window, now })) continue;
      blocks += 1;
      pushed += await alertResidents({
        hostelIds: [hostel._id],
        nightKey: window.nightKey,
        now,
        notification: {
          title: `🌙 Night Deals is open in ${blockLabel(hostel)}`,
          message: "Need Maggi, a kettle or cash? Ask your block. Have extra? Post it.",
          tag: `night-open:${hostel._id}:${window.nightKey}`,
        },
      });
    }
  }
  return { blocks, pushed };
};

// ─── New-post digest ──────────────────────────────────────────────────────

export const sendNightDigest = async (now = new Date()) => {
  const since = new Date(now.getTime() - NIGHT_RULES.DIGEST_MINUTES * 60 * 1000);
  const fresh = await NightPost.find({ status: NIGHT_POST_STATUS.OPEN, createdAt: { $gt: since }, expires_at: { $gt: now } })
    .select("feed_key campus_id author_id title type cash_swap")
    .sort({ createdAt: -1 })
    .limit(2000)
    .lean();
  if (!fresh.length) return { feeds: 0, pushed: 0 };

  const byFeed = new Map();
  for (const p of fresh) {
    const list = byFeed.get(p.feed_key) || [];
    list.push(p);
    byFeed.set(p.feed_key, list);
  }
  const campusIds = [...new Set(fresh.map((p) => String(p.campus_id)))];
  const [campuses, hostels] = await Promise.all([
    Campus.find({ _id: { $in: campusIds }, is_active: true, "night_mart.enabled": true }).select("night_mart").lean(),
    Hostel.find({ campus_id: { $in: campusIds }, is_active: true }).lean(),
  ]);
  const campusById = new Map(campuses.map((c) => [String(c._id), c]));

  let feeds = 0;
  let pushed = 0;
  for (const [feedKey, posts] of byFeed) {
    const campus = campusById.get(String(posts[0].campus_id));
    if (!campus) continue;
    const feedHostels = hostels.filter((h) => feedKeyFor(h) === feedKey);
    if (!feedHostels.length) continue;
    const window = getNightWindow({ config: campus.night_mart, hostel: feedHostels[0], now });
    if (!window.isOpen || isQuietHours({ config: campus.night_mart, window, now })) continue;
    const titles = posts.slice(0, 3).map((p) => p.title);
    const label = feedHostels.length === 1 ? blockLabel(feedHostels[0]) : "your block";
    const authorIds = [...new Set(posts.map((p) => String(p.author_id)))];
    feeds += 1;
    pushed += await alertResidents({
      hostelIds: feedHostels.map((h) => h._id),
      nightKey: window.nightKey,
      // Someone whose own posts are the only new ones gets nothing.
      excludeIds: authorIds.length === 1 ? authorIds : [],
      now,
      notification: {
        title: `🌙 ${posts.length} new in ${label} Night Deals`,
        message: titles.join(" · ") + (posts.length > 3 ? ` and ${posts.length - 3} more` : ""),
        tag: `night-digest:${feedKey}`,
      },
    });
  }
  return { feeds, pushed };
};

// ─── Daily tidy-up ────────────────────────────────────────────────────────

export const cleanupNightMart = async (now = new Date()) => {
  const strikeCutoff = new Date(now.getTime() - NIGHT_RULES.STRIKE_WINDOW_MS);
  const [strikes, bans] = await Promise.all([
    User.updateMany({ "night_mart.strikes": { $lt: strikeCutoff } }, { $pull: { "night_mart.strikes": { $lt: strikeCutoff } } }),
    User.updateMany(
      { "night_mart.banned_until": { $lte: now } },
      { $set: { "night_mart.banned_until": null, "night_mart.ban_reason": null } },
    ),
  ]);
  // Post photos: delete them from ImageKit before the TTL index purges the
  // post (purge_at), so no orphaned files are left behind.
  const soon = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  const withPhotos = await NightPost.find({ purge_at: { $lte: soon }, "image.file_id": { $type: "string" } })
    .select("_id image.file_id")
    .limit(500)
    .lean();
  let photosDeleted = 0;
  if (withPhotos.length) {
    photosDeleted = await bulkDeleteImages(withPhotos.map((p) => p.image.file_id));
    await NightPost.updateMany({ _id: { $in: withPhotos.map((p) => p._id) } }, { $set: { image: { url: null, file_id: null } } });
  }
  return { strikesTrimmed: strikes.modifiedCount || 0, bansEnded: bans.modifiedCount || 0, photosDeleted };
};

export const scheduleNightMartJobs = () => {
  defineJob({
    key: "night-mart-expire",
    name: "Night Mart: expire posts",
    description: "Ends Night Mart posts past their time (and posts of suspended accounts) and removes them from live feeds.",
    schedule: "*/5 * * * *",
    scheduleLabel: "Every 5 minutes",
    frequent: true,
    run: () => expireNightPosts(),
  });
  defineJob({
    key: "night-mart-announce",
    name: "Night Mart: opening alert",
    description: "Once per block per night, tells residents who turned on alerts that Night Mart is open.",
    schedule: "*/5 * * * *",
    scheduleLabel: "Every 5 minutes",
    frequent: true,
    run: () => announceNightOpen(),
  });
  defineJob({
    key: "night-mart-digest",
    name: "Night Mart: new-post digest",
    description: "Sends one grouped alert per block for new Night Mart posts (opt-in, capped per night, quiet hours respected).",
    schedule: `*/${NIGHT_RULES.DIGEST_MINUTES} * * * *`,
    scheduleLabel: `Every ${NIGHT_RULES.DIGEST_MINUTES} minutes`,
    frequent: true,
    run: () => sendNightDigest(),
  });
  defineJob({
    key: "night-mart-cleanup",
    name: "Night Mart: daily tidy-up",
    description: "Drops strikes older than 30 days and ends finished Night Mart pauses.",
    schedule: "30 2 * * *",
    scheduleLabel: "Daily at 02:30 UTC (08:00 IST)",
    run: () => cleanupNightMart(),
  });
};
