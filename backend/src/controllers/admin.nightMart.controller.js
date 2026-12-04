import * as hostels from "../services/hostel.service.js";
import * as auditLogService from "../services/auditLog.service.js";
import { sendNightError } from "./nightMart.controller.js";

const ok = (res, message, data, status = 200) => res.status(status).json({ success: true, error: false, message, data });

const audit = (req, action, targetType, targetId, { snapshot = null, metadata = null, note = null } = {}) =>
  auditLogService
    .logAdminAction({ actor: req.user, action, targetType, targetId, targetSnapshot: snapshot, metadata, note })
    .catch((error) => console.error("[NightMart] audit log failed:", error?.message));

/** Runs the service call, audits on success, answers with the night error shape on failure. */
const handle = (message, run, onSuccess = null, status = 200) => async (req, res) => {
  try {
    const data = await run(req);
    if (onSuccess) onSuccess(req, data);
    return ok(res, message, data, status);
  } catch (error) {
    return sendNightError(res, error);
  }
};

const scope = (req) => req.campusScope || null;

// ─── Hostels ──────────────────────────────────────────────────────────────

export const listHostels = handle("Hostel blocks", (req) => hostels.listCampusHostels(req.params.campusId, scope(req)));

export const createHostel = handle(
  "Block added",
  (req) => hostels.createHostel(req.params.campusId, req.body, scope(req)),
  (req, data) => audit(req, "hostel.create", "hostel", data._id, { snapshot: { code: data.code, name: data.name, type: data.type, campus_id: data.campus_id } }),
  201,
);

export const bulkCreateHostels = handle(
  "Blocks added",
  (req) => hostels.bulkCreateHostels(req.params.campusId, req.body, scope(req)),
  (req, data) =>
    audit(req, "hostel.bulk_create", "campus", req.params.campusId, { metadata: { created: data.created, skipped: data.skipped.length } }),
  201,
);

export const updateHostel = handle(
  "Block updated",
  (req) => hostels.updateHostel(req.params.hostelId, req.body, scope(req)),
  (req, data) => audit(req, "hostel.update", "hostel", data._id, { snapshot: { code: data.code, name: data.name }, metadata: req.body }),
);

export const deleteHostel = handle(
  "Block deleted",
  (req) => hostels.deleteHostel(req.params.hostelId, scope(req)),
  (req, data) => audit(req, "hostel.delete", "hostel", req.params.hostelId, { snapshot: { code: data.code } }),
);

// ─── Campus settings ──────────────────────────────────────────────────────

export const getSettings = handle("Night Mart settings", (req) => hostels.getNightMartSettings(req.params.campusId, scope(req)));

export const updateSettings = handle(
  "Night Mart settings saved",
  (req) => hostels.updateNightMartSettings(req.params.campusId, req.body, scope(req)),
  (req) => audit(req, "night_mart.settings", "campus", req.params.campusId, { metadata: req.body }),
);

export const setOverride = handle(
  "Night Mart override saved",
  (req) => hostels.setNightOverride(req.params.campusId, req.body, scope(req)),
  (req) => audit(req, `night_mart.override.${req.body.mode}`, "campus", req.params.campusId, { metadata: req.body, note: req.body.reason || null }),
);

export const setRepick = handle(
  "Re-pick window saved",
  (req) => hostels.setRepickWindow(req.params.campusId, req.body, scope(req)),
  (req) => audit(req, "night_mart.repick", "campus", req.params.campusId, { metadata: req.body }),
);

// ─── Block-change requests ────────────────────────────────────────────────

export const listRequests = handle("Block-change requests", (req) => hostels.listHostelRequests(req.query, scope(req)));

export const reviewRequest = handle(
  "Request reviewed",
  (req) => hostels.reviewHostelRequest(req.params.id, req.body.action, req.body.note),
  (req, data) => audit(req, `hostel_request.${data.status}`, "user", req.params.id, { metadata: data, note: req.body.note || null }),
);

export const getRequestProof = async (req, res) => {
  try {
    const proof = await hostels.getHostelProofForReview(req.params.id);
    audit(req, "hostel_request.proof_view", "user", req.params.id);
    // lean() returns BSON Binary; its .buffer is the image bytes.
    const bytes = Buffer.isBuffer(proof.data) ? proof.data : Buffer.from(proof.data.buffer);
    res.set({
      "Content-Type": proof.mimetype,
      "Content-Length": String(bytes.length),
      "Cache-Control": "no-store, private, max-age=0",
      Pragma: "no-cache",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Cross-Origin-Resource-Policy": "same-site",
    });
    return res.end(bytes);
  } catch (error) {
    return sendNightError(res, error);
  }
};

// ─── Users ────────────────────────────────────────────────────────────────

export const getUserNight = handle("Night Mart details", (req) => hostels.getUserNightSummary(req.params.id));

export const setUserHostel = handle(
  "Block updated",
  (req) => hostels.adminSetUserHostel(req.params.id, req.body.hostel_id),
  (req) => audit(req, "user.set_hostel", "user", req.params.id, { metadata: { hostel_id: req.body.hostel_id } }),
);

export const setUserNightBan = handle(
  "Night Mart access updated",
  (req) => hostels.adminSetNightBan(req.params.id, req.body),
  (req, data) =>
    audit(req, data.bannedUntil ? "user.night_ban" : "user.night_unban", "user", req.params.id, {
      metadata: { until: data.bannedUntil },
      note: req.body.reason || null,
    }),
);

// ─── Night posts ──────────────────────────────────────────────────────────

export const listPosts = handle("Night posts", (req) => hostels.listNightPostsAdmin(req.query, scope(req)));

export const moderatePost = handle(
  "Post updated",
  (req) => hostels.moderateNightPost(req.params.postId, req.body.action, scope(req)),
  (req, data) => audit(req, `night_post.${req.body.action}`, "night_post", req.params.postId, { metadata: data }),
);
