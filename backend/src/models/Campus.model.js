import mongoose, { Schema } from "mongoose";

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Campus directory: one document per college campus marketplace.
// Slugs are immutable once created (products/users reference by ObjectId,
// but slugs are the stable external key used by clients and seeders).
const campusSchema = new Schema(
  {
    slug: {
      type: String,
      required: [true, "Campus slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid campus slug"],
      index: true,
    },

    name: {
      type: String,
      required: [true, "Campus name is required"],
      trim: true,
      maxlength: 120,
    },

    short_name: {
      type: String,
      required: [true, "Campus short name is required"],
      trim: true,
      maxlength: 40,
    },

    city: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },

    state: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },

    // College email domains used only to *suggest* a campus during
    // onboarding — never to auto-assign (domains overlap across campuses).
    email_domains: {
      type: [String],
      default: [],
    },

    // Flipping to false pauses the campus: excluded from public list,
    // feeds reject its slug, and its users see a re-pick gate.
    is_active: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Night Mart 🌙 (docs/features/night-mart.md): after-curfew market
    // inside each hostel block. Off until staff configure hostels and turn
    // it on from the admin portal. Times are HH:mm in `timezone`.
    night_mart: {
      _id: false,
      enabled: { type: Boolean, default: false },
      timezone: { type: String, default: "Asia/Kolkata" },
      opens_at: { type: String, default: "21:00", match: [HM, "Use HH:mm (24h)"] },
      closes_at: { type: String, default: "06:00", match: [HM, "Use HH:mm (24h)"] },
      post_ttl_minutes: { type: Number, default: 120, min: 15, max: 360 },
      chat_grace_hours: { type: Number, default: 12, min: 0, max: 48 },
      quiet_from: { type: String, default: "01:00", match: [HM, "Use HH:mm (24h)"] },
      override: {
        _id: false,
        mode: { type: String, enum: ["auto", "force_open", "force_closed"], default: "auto" },
        until: { type: Date, default: null },
        reason: { type: String, trim: true, maxlength: 140, default: null },
      },
      // Yearly room reallocation: until this time everyone may re-pick their
      // block once without proof.
      repick_until: { type: Date, default: null },
      limits: {
        _id: false,
        active_posts: { type: Number, default: 3, min: 1, max: 20 },
        posts_per_night: { type: Number, default: 8, min: 1, max: 50 },
        responses_per_night: { type: Number, default: 15, min: 1, max: 100 },
        max_unit_price: { type: Number, default: 2000, min: 1, max: 100000 },
        // null = warn above 2x MRP only; a number blocks above that multiple.
        max_markup_multiplier: { type: Number, default: null, min: 1, max: 20 },
      },
      cash_swap: {
        _id: false,
        enabled: { type: Boolean, default: true },
        min_amount: { type: Number, default: 50, min: 10, max: 100000 },
        max_amount: { type: Number, default: 2000, min: 10, max: 100000 },
        max_per_night: { type: Number, default: 5000, min: 10, max: 500000 },
        fee_allowed: { type: Boolean, default: false },
        max_fee: { type: Number, default: 0, min: 0, max: 1000 },
        require_college_verified: { type: Boolean, default: true },
      },
      // Campus-specific hostel bans (e.g. "induction", "heater").
      extra_blocked_terms: { type: [String], default: [] },
      // Bump to make everyone accept the rules again.
      rules_version: { type: String, trim: true, maxlength: 20, default: "1" },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

campusSchema.index({ is_active: 1, name: 1 });

const Campus = mongoose.model("Campus", campusSchema);

export default Campus;
