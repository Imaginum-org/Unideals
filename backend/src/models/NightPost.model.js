import mongoose, { Schema } from "mongoose";
import {
  CASH_DIRECTIONS,
  NIGHT_CATEGORIES,
  NIGHT_MEET_POINTS,
  NIGHT_POST_STATUS,
  NIGHT_POST_TYPES,
} from "../config/nightMart.js";

/**
 * Night Mart 🌙 post: a short-lived offer / request / cash swap visible only
 * to people in the author's block (feed_key). Every location field is
 * stamped by the server from the author's account, never from the client.
 *
 * Feeds always filter `expires_at > now`; `status: expired` is set by a job
 * for accuracy only. Posts are hard-deleted 30 days after expiry (purge_at)
 * so reports keep their evidence.
 */
const nightPostSchema = new Schema(
  {
    author_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    campus_id: { type: Schema.Types.ObjectId, ref: "Campus", required: true },
    hostel_id: { type: Schema.Types.ObjectId, ref: "Hostel", required: true },
    hostel_code: { type: String, default: null },
    feed_key: { type: String, required: true },
    night_key: { type: String, required: true },

    type: { type: String, enum: NIGHT_POST_TYPES, required: true },
    mode: { type: String, enum: ["sell", "lend", "free", "buy", "borrow", null], default: null },
    category: { type: String, enum: [...NIGHT_CATEGORIES, null], default: null },
    title: { type: String, trim: true, required: true, maxlength: 80 },
    title_key: { type: String, default: null }, // normalised, for the duplicate check
    note: { type: String, trim: true, maxlength: 300, default: "" },
    is_cooked: { type: Boolean, default: false },
    quantity: { type: Number, min: 1, max: 20, default: 1 },
    remaining: { type: Number, min: 0, default: 1 },
    price: { type: Number, min: 0, default: 0 }, // per unit (0 = free / not set)
    mrp: { type: Number, min: 0, default: null },
    return_by: { type: Date, default: null },
    cash_swap: {
      _id: false,
      direction: { type: String, enum: [...CASH_DIRECTIONS, null], default: null },
      amount: { type: Number, min: 0, default: null },
      fee: { type: Number, min: 0, default: 0 },
    },
    floor: { type: Number, default: null },
    meet_point: { type: String, enum: NIGHT_MEET_POINTS, default: "block_lobby" },
    // Only for meet_point "spot": the pickup spot's name and how to find you.
    meet_spot: {
      _id: false,
      name: { type: String, maxlength: 80, default: null },
      detail: { type: String, maxlength: 180, default: null },
    },
    // Optional photo (offers and requests, not cash swaps). Uploaded to the
    // author's own ImageKit folder; the URL is checked against it.
    image: {
      _id: false,
      url: { type: String, default: null },
      file_id: { type: String, default: null },
    },

    status: { type: String, enum: Object.values(NIGHT_POST_STATUS), default: NIGHT_POST_STATUS.OPEN },
    responders_count: { type: Number, default: 0 },
    first_response_at: { type: Date, default: null },
    expires_at: { type: Date, required: true },
    hidden_at: { type: Date, default: null },
    report_count: { type: Number, default: 0 },
    purge_at: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

// The feed: one block, live posts, newest first.
nightPostSchema.index({ feed_key: 1, status: 1, expires_at: 1, createdAt: -1 });
// Per-night limits and "my posts".
nightPostSchema.index({ author_id: 1, night_key: 1, createdAt: -1 });
// Admin list + analytics.
nightPostSchema.index({ campus_id: 1, night_key: 1, status: 1 });
// Expiry sweep + digest.
nightPostSchema.index({ status: 1, expires_at: 1 });
nightPostSchema.index({ status: 1, createdAt: -1 });
// Hard delete 30 days after expiry.
nightPostSchema.index({ purge_at: 1 }, { expireAfterSeconds: 0 });

const NightPost = mongoose.model("NightPost", nightPostSchema);
export default NightPost;
