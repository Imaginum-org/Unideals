import { Router } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import multer from "multer";

import auth from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validation.middleware.js";
import * as c from "../controllers/nightMart.controller.js";
import {
  acceptRulesSchema,
  createPostSchema,
  doneSchema,
  preferencesSchema,
  reportPostSchema,
  setHostelSchema,
  updatePostSchema,
} from "../validations/nightMart.validation.js";

// Night Mart 🌙 (docs/features/night-mart.md). Every route needs a login;
// the block, the window and all limits are decided server-side.
const router = Router();

const keyByUser = (req) => (req.user?._id ? `u:${req.user._id}` : `ip:${ipKeyGenerator(req.ip || "")}`);

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: keyByUser,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Slow down a little and try again." },
});

const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  keyGenerator: keyByUser,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Slow down a little and try again." },
});

const blockChangeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyGenerator: keyByUser,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts, please try later" },
});

const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator: keyByUser,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many reports, try later" },
});

// Hostel ID / allotment photo: one image in memory, stored only in HostelProof.
const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5 },
  fileFilter: (req, file, cb) => {
    if (["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.mimetype)) return cb(null, true);
    const error = new Error("The photo must be a JPG, PNG or WEBP image.");
    error.statusCode = 400;
    return cb(error);
  },
});
const withProof = (req, res, next) =>
  proofUpload.single("proof")(req, res, (err) => {
    if (!err) return next();
    const message = err.code === "LIMIT_FILE_SIZE" ? "The photo must be under 5 MB." : err.statusCode ? err.message : "Could not read the photo. Please try again.";
    return res.status(400).json({ message, success: false, error: true });
  });

router.use(auth);

// Status + block
router.get("/status", readLimiter, c.getStatus);
router.get("/hostels", readLimiter, c.listHostels);
router.put("/hostel", blockChangeLimiter, validate(setHostelSchema), c.setHostel);
router.post("/hostel/change-request", blockChangeLimiter, withProof, c.requestHostelChange);
router.delete("/hostel/change-request", blockChangeLimiter, c.cancelHostelChange);
router.patch("/preferences", writeLimiter, validate(preferencesSchema), c.updatePreferences);
router.post("/rules/accept", writeLimiter, validate(acceptRulesSchema), c.acceptRules);

// Posts (feed is always my block)
router.get("/feed", readLimiter, c.getFeed);
router.get("/my-posts", readLimiter, c.getMyPosts);
router.get("/my-deals", readLimiter, c.getMyDeals);
router.post("/posts", writeLimiter, validate(createPostSchema), c.createPost);
router.get("/posts/:postId", readLimiter, c.getPost);
router.patch("/posts/:postId", writeLimiter, validate(updatePostSchema), c.updatePost);
router.post("/posts/:postId/close", writeLimiter, c.closePost);
router.post("/posts/:postId/respond", writeLimiter, c.respond);
router.post("/posts/:postId/report", reportLimiter, validate(reportPostSchema), c.reportPost);

// Night chats
router.post("/threads/:conversationId/done", writeLimiter, validate(doneSchema), c.markDone);
router.post("/threads/:conversationId/cancel", writeLimiter, c.cancelThread);
router.post("/threads/:conversationId/no-show", reportLimiter, c.reportNoShow);

export default router;
