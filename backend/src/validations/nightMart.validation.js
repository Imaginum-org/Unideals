import { z } from "zod";
import {
  CASH_DIRECTIONS,
  NIGHT_CATEGORIES,
  NIGHT_MEET_POINTS,
  NIGHT_POST_TYPES,
  NIGHT_REPORT_REASONS,
  NIGHT_RULES,
} from "../config/nightMart.js";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");
const money = z.coerce.number().int("Use whole rupees").min(0).max(100000);
// z.null() goes first in these unions: z.coerce.number() turns null into 0,
// so with the number first "no MRP" became ₹0 and "no floor" the ground floor.
const floor = z.union([z.null(), z.coerce.number().int().min(0).max(40)]);

export const setHostelSchema = z.object({
  hostel_id: objectId,
  floor: floor.optional(),
  show_floor: z.boolean().optional(),
});

export const preferencesSchema = z
  .object({
    alerts: z.boolean().optional(),
    show_floor: z.boolean().optional(),
    floor: floor.optional(),
    day_scholar: z.boolean().optional(),
  })
  .strict();

export const acceptRulesSchema = z.object({ version: z.string().trim().min(1).max(20) });

const postFields = {
  title: z.string().trim().max(NIGHT_RULES.TITLE_MAX + 20).optional(),
  note: z.string().max(NIGHT_RULES.NOTE_MAX + 50).optional(),
  mode: z.enum(["sell", "lend", "free", "buy", "borrow"]).optional(),
  category: z.enum(NIGHT_CATEGORIES).optional(),
  is_cooked: z.boolean().optional(),
  quantity: z.coerce.number().int().min(1).max(NIGHT_RULES.MAX_QUANTITY).optional(),
  price: money.optional(),
  mrp: z.union([z.null(), money]).optional(),
  return_by: z.union([z.string().datetime({ offset: true }), z.null()]).optional(),
  meet_point: z.enum(NIGHT_MEET_POINTS).optional(),
  meet_spot: z
    .union([
      z
        .object({
          name: z.string().max(NIGHT_RULES.SPOT_NAME_MAX + 20),
          detail: z.string().max(NIGHT_RULES.SPOT_DETAIL_MAX + 40).optional(),
        })
        .strict(),
      z.null(),
    ])
    .optional(),
  image: z
    .union([z.object({ url: z.string().trim().url().max(500), file_id: z.string().trim().max(100).optional() }).strict(), z.null()])
    .optional(),
};

export const createPostSchema = z.object({
  type: z.enum(NIGHT_POST_TYPES),
  ...postFields,
  cash_swap: z
    .object({
      direction: z.enum(CASH_DIRECTIONS),
      amount: z.coerce.number().int(),
      fee: z.coerce.number().int().min(0).max(1000).optional(),
    })
    .optional(),
  ttl_minutes: z.coerce.number().int().min(1).max(720).optional(),
  show_floor: z.boolean().optional(),
});

export const updatePostSchema = z.object(postFields).strict();

export const reportPostSchema = z.object({
  reason: z.enum(NIGHT_REPORT_REASONS),
  description: z.string().trim().max(500).optional(),
});

export const doneSchema = z.object({ qty: z.coerce.number().int().min(1).max(NIGHT_RULES.MAX_QUANTITY).optional() }).optional().default({});
