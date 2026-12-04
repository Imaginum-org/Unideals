import { z } from "zod";
import { HOSTEL_TYPES } from "../config/nightMart.js";

const HM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24-hour)");
const optHM = z.union([HM, z.null(), z.literal("")]).optional();
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{1,12}$/, "Codes use letters, numbers and dashes (max 12)");
const zone = z.union([z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,30}$/, "Zones use letters, numbers and dashes"), z.null(), z.literal("")]);
const name = z.string().trim().min(2).max(80);
const shortName = z.union([z.string().trim().max(30), z.null()]);
const floors = z.union([z.null(), z.coerce.number().int().min(0).max(40)]); // null first: coerce turns null into 0
const hostelNight = z
  .object({ enabled: z.boolean().optional(), opens_at: optHM, closes_at: optHM })
  .strict();

export const createHostelSchema = z
  .object({
    code,
    name,
    short_name: shortName.optional(),
    type: z.enum(HOSTEL_TYPES),
    zone: zone.optional(),
    floors: floors.optional(),
    sort_order: z.coerce.number().int().min(0).max(10000).optional(),
    is_active: z.boolean().optional(),
    night_mart: hostelNight.optional(),
  })
  .strict();

export const updateHostelSchema = z
  .object({
    name: name.optional(),
    short_name: shortName.optional(),
    type: z.enum(HOSTEL_TYPES).optional(),
    zone: zone.optional(),
    floors: floors.optional(),
    sort_order: z.coerce.number().int().min(0).max(10000).optional(),
    is_active: z.boolean().optional(),
    night_mart: hostelNight.optional(),
  })
  .strict();

export const bulkHostelsSchema = z
  .object({
    type: z.enum(HOSTEL_TYPES).optional(),
    prefix: z.string().trim().max(6).optional(),
    name_prefix: z.string().trim().max(40).optional(),
    from: z.string().trim().length(1).optional(),
    to: z.string().trim().length(1).optional(),
    skip: z.array(z.string().trim().length(1)).max(26).optional(),
    sort_start: z.coerce.number().int().min(0).max(10000).optional(),
    rows: z
      .array(
        z.object({
          code,
          name: name.optional(),
          short_name: shortName.optional(),
          type: z.enum(HOSTEL_TYPES),
          zone: zone.optional(),
          floors: floors.optional(),
          sort_order: z.coerce.number().int().min(0).max(10000).optional(),
        }),
      )
      .max(200)
      .optional(),
  })
  .refine((b) => (b.rows && b.rows.length) || (b.type && b.from && b.to), {
    message: "Give a block type and a letter range, or a list of blocks",
  });

const money = z.coerce.number().int().min(0).max(100000);

export const nightSettingsSchema = z
  .object({
    enabled: z.boolean().optional(),
    timezone: z.string().trim().min(3).max(60).optional(),
    opens_at: HM.optional(),
    closes_at: HM.optional(),
    post_ttl_minutes: z.coerce.number().int().min(30).max(360).optional(),
    chat_grace_hours: z.coerce.number().int().min(0).max(48).optional(),
    quiet_from: z.union([HM, z.null()]).optional(),
    extra_blocked_terms: z.array(z.string().trim().min(2).max(40)).max(100).optional(),
    rules_version: z.string().trim().min(1).max(20).optional(),
    limits: z
      .object({
        active_posts: z.coerce.number().int().min(1).max(20).optional(),
        posts_per_night: z.coerce.number().int().min(1).max(50).optional(),
        responses_per_night: z.coerce.number().int().min(1).max(100).optional(),
        max_unit_price: money.optional(),
        max_markup_multiplier: z.union([z.coerce.number().min(1).max(10), z.null()]).optional(),
      })
      .strict()
      .optional(),
    cash_swap: z
      .object({
        enabled: z.boolean().optional(),
        min_amount: money.optional(),
        max_amount: money.optional(),
        max_per_night: money.optional(),
        fee_allowed: z.boolean().optional(),
        max_fee: z.coerce.number().int().min(0).max(100).optional(),
        require_college_verified: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const nightOverrideSchema = z.object({
  mode: z.enum(["auto", "force_open", "force_closed"]),
  until: z.union([z.string().datetime({ offset: true }), z.null()]).optional(),
  reason: z.union([z.string().trim().max(140), z.null()]).optional(),
});

export const repickSchema = z.object({ until: z.union([z.string().datetime({ offset: true }), z.null()]) });

export const reviewHostelRequestSchema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.union([z.string().trim().max(300), z.null()]).optional(),
});

export const setUserHostelSchema = z.object({ hostel_id: z.union([z.string().regex(/^[a-f0-9]{24}$/i), z.null()]) });

export const nightBanSchema = z.object({
  until: z.union([z.string().datetime({ offset: true }), z.null()]),
  reason: z.union([z.string().trim().max(200), z.null()]).optional(),
});

export const moderateNightPostSchema = z.object({ action: z.enum(["hide", "restore"]) });
