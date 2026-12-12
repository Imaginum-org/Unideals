import * as night from "../services/nightMart.service.js";
import { NIGHT_ERROR_EXTRAS } from "../utils/nightMart.js";
import { safeErrorMessage } from "../utils/response.js";

/** Night errors carry a code (and sometimes opensAt / limit...) the app reacts to. */
export const sendNightError = (res, error) => {
  const status = Number(error?.statusCode || error?.status) || 500;
  if (status >= 500) console.error("[NightMart]", error);
  const extras = {};
  if (status < 500) for (const key of NIGHT_ERROR_EXTRAS) if (error?.[key] !== undefined) extras[key] = error[key];
  return res.status(status).json({
    success: false,
    error: true,
    message: safeErrorMessage(error, "Something went wrong"),
    ...(status < 500 && typeof error?.code === "string" ? { code: error.code } : {}),
    ...extras,
  });
};

const handle = (message, run, status = 200) => async (req, res) => {
  try {
    const data = await run(req);
    return res.status(status).json({ success: true, error: false, message, data });
  } catch (error) {
    return sendNightError(res, error);
  }
};

const uid = (req) => req.user._id;

export const getStatus = handle("Night Mart status", (req) => night.getNightStatus(uid(req)));
export const listHostels = handle("Hostel blocks", (req) => night.listHostelsForUser(uid(req)));
export const setHostel = handle("Block saved", (req) =>
  night.setMyHostel(uid(req), { hostelId: req.body.hostel_id, floor: req.body.floor, showFloor: req.body.show_floor }),
);
export const requestHostelChange = handle(
  "Block-change request sent",
  (req) => night.requestHostelChange(uid(req), { hostelId: req.body?.hostel_id, file: req.file }),
  201,
);
export const cancelHostelChange = handle("Request cancelled", (req) => night.cancelHostelChange(uid(req)));
export const updatePreferences = handle("Saved", (req) =>
  night.updateNightPreferences(uid(req), {
    alerts: req.body.alerts,
    showFloor: req.body.show_floor,
    floor: req.body.floor,
    dayScholar: req.body.day_scholar,
  }),
);
export const acceptRules = handle("Rules accepted", (req) => night.acceptNightRules(uid(req), { version: req.body.version }));

export const getFeed = handle("Night feed", (req) =>
  night.listNightFeed(uid(req), {
    type: req.query.type,
    category: req.query.category,
    q: typeof req.query.q === "string" ? req.query.q : undefined,
    cursor: req.query.cursor,
    limit: req.query.limit,
  }),
);
export const getPost = handle("Night post", (req) => night.getNightPost(uid(req), req.params.postId));
export const getMyPosts = handle("My night posts", (req) =>
  night.listMyNightPosts(uid(req), { night: req.query.night, scope: req.query.scope === "all" ? "all" : undefined }),
);
export const getMyDeals = handle("My night deals", (req) =>
  night.listMyNightDeals(uid(req), { role: ["buying", "selling"].includes(req.query.role) ? req.query.role : undefined }),
);
export const createPost = handle("Posted", (req) => night.createNightPost(uid(req), req.body), 201);
export const updatePost = handle("Post updated", (req) => night.updateNightPost(uid(req), req.params.postId, req.body));
export const closePost = handle("Post closed", (req) => night.closeNightPost(uid(req), req.params.postId));
export const respond = handle("Chat opened", (req) => night.respondToNightPost(uid(req), req.params.postId));
export const reportPost = handle(
  "Thanks, we'll take a look",
  (req) => night.reportNightPost(uid(req), req.params.postId, { reason: req.body.reason, description: req.body.description }),
  201,
);

export const markDone = handle("Marked done", (req) => night.markNightDone(uid(req), req.params.conversationId, { qty: req.body?.qty }));
export const cancelThread = handle("Cancelled", (req) => night.cancelNightThread(uid(req), req.params.conversationId));
export const reportNoShow = handle("No-show reported", (req) => night.reportNightNoShow(uid(req), req.params.conversationId));
