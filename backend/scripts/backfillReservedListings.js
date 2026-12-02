/*
 * One-off, idempotent: fill Product.is_reserved for existing listings.
 *
 *   MONGO_URL=... node scripts/backfillReservedListings.js
 *
 * Why: feeds rank reserved listings after available ones and the Boosted /
 * Trending rails skip them, using Product.is_reserved. New deals keep the
 * flag in sync (deal.service.js); this sets it for deals that were already
 * reserved before the field existed. Safe to re-run at any time.
 *
 * Order: everything to false first, then true for live reservations, so a
 * listing whose deal ended in the meantime is never left marked reserved.
 */
import "dotenv/config";
import mongoose from "mongoose";
import Product from "../src/models/Product.model.js";
import Conversation from "../src/models/conversation.model.js";
import Deal from "../src/models/deal.model.js";

const RESERVED_STATUSES = ["deal_confirmed", "pickup_scheduled", "payment_confirmed"];

const uri = process.env.MONGO_URL;
if (!uri) {
  console.error("MONGO_URL required");
  process.exit(1);
}
await mongoose.connect(uri);

// 1. Product ids that a live deal currently holds.
const liveDeals = await Deal.find({ status: { $in: RESERVED_STATUSES } })
  .select("conversation_id")
  .lean();
const convs = liveDeals.length
  ? await Conversation.find({ _id: { $in: liveDeals.map((d) => d.conversation_id) } })
      .select("product_id")
      .lean()
  : [];
const reservedIds = [...new Set(convs.map((c) => String(c.product_id)).filter(Boolean))].map(
  (id) => new mongoose.Types.ObjectId(id),
);

// 2. Everything not held by a live deal -> false (also fills docs missing it).
const cleared = await Product.collection.updateMany(
  { _id: { $nin: reservedIds }, is_reserved: { $ne: false } },
  { $set: { is_reserved: false } },
);
console.log("listings marked available:", cleared.modifiedCount);

// 3. Listings held by a live deal -> true.
const marked = reservedIds.length
  ? await Product.collection.updateMany(
      { _id: { $in: reservedIds }, is_reserved: { $ne: true } },
      { $set: { is_reserved: true } },
    )
  : { modifiedCount: 0 };
console.log("listings marked reserved:", marked.modifiedCount);

await mongoose.disconnect();
