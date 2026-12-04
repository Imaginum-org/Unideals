import mongoose, { Schema } from "mongoose";
import { HOSTEL_TYPES } from "../config/nightMart.js";

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Night Mart 🌙: one document per hostel block, managed per campus from the
 * admin portal (VIT Vellore MH A–T and LH A–H are only seed data).
 *
 * `code` is the stable key (unique per campus, never changed); users point
 * at the block by _id, so renaming `name` breaks nothing.
 */
const hostelSchema = new Schema(
  {
    campus_id: { type: Schema.Types.ObjectId, ref: "Campus", required: true },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z0-9-]{1,12}$/, "Block code can use letters, numbers and dashes (max 12)"],
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    // Short label for chips and posts, e.g. "E Block".
    short_name: { type: String, trim: true, maxlength: 40, default: null },
    // Who may live here: ladies = female only, mens = male/other, mixed = anyone.
    type: { type: String, enum: HOSTEL_TYPES, required: true },
    // Blocks with the same zone share one Night Mart feed (connected blocks).
    zone: { type: String, trim: true, lowercase: true, maxlength: 40, default: null },
    floors: { type: Number, min: 0, max: 40, default: null },
    night_mart: {
      _id: false,
      enabled: { type: Boolean, default: true },
      opens_at: { type: String, match: [HM, "Use HH:mm (24h)"], default: null },
      closes_at: { type: String, match: [HM, "Use HH:mm (24h)"], default: null },
      // night_key of the last "Night Mart is open" alert (one per night).
      last_announced_night: { type: String, default: null },
    },
    is_active: { type: Boolean, default: true },
    sort_order: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

hostelSchema.index({ campus_id: 1, code: 1 }, { unique: true });
hostelSchema.index({ campus_id: 1, is_active: 1, sort_order: 1 });

const Hostel = mongoose.model("Hostel", hostelSchema);
export default Hostel;
