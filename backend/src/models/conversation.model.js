import mongoose from "mongoose";
import { MESSAGE_TYPE } from "../config/constants.js";

const conversationSchema = new mongoose.Schema(
  {
    // "product" = a marketplace listing chat (has a Deal row).
    // "night"   = a Night Mart 🌙 chat (docs/features/night-mart.md): no Deal,
    //             no offers; product_id holds the NightPost id, so the unique
    //             index below still means "one chat per post per pair".
    kind: {
      type: String,
      enum: ["product", "night"],
      default: "product",
    },

    // Product this conversation belongs to (NightPost id for night chats)
    product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },

    // Seller of the product
    seller_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Buyer who started the conversation
    buyer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Last message preview (for conversation list)
    last_message: {
      type: String,
      default: "",
      trim: true,
    },

    // Last message type
    last_message_type: {
      type: String,
      enum: Object.values(MESSAGE_TYPE),
      default: MESSAGE_TYPE.TEXT,
    },

    // Who sent the last message
    last_message_sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Used for sorting conversation list
    last_activity_at: {
      type: Date,
      default: Date.now,
      index: true,
    },

    product_snapshot: {
      title: {
        type: String,
        required: true,
      },

      image: {
        type: String,
        default: "",
      },

      selling_price: {
        type: Number,
        required: true,
      },

      // Girls Corner 🌸 — denormalized for thread list icon. Old threads
      // lack it → readers treat missing as false (backward compat).
      isGirlsOnly: {
        type: Boolean,
        default: false,
      },
    },

    // Unread counts
    unread_count: {
      buyer: {
        type: Number,
        default: 0,
        min: 0,
      },
      seller: {
        type: Number,
        default: 0,
        min: 0,
      },
    },

    // Soft delete (future feature)
    deleted_for: {
      buyer: {
        type: Boolean,
        default: false,
      },
      seller: {
        type: Boolean,
        default: false,
      },
    },

    // Conversation status
    is_active: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Night Mart thread state (kind: "night" only). seller_id is the side
    // that hands over the item or the cash notes, buyer_id the side that
    // receives them.
    night: {
      type: {
        _id: false,
        post_type: { type: String },
        title: { type: String },
        price: { type: Number, default: 0 },
        quantity: { type: Number, default: 1 },
        cash_direction: { type: String, default: null },
        cash_amount: { type: Number, default: null },
        hostel_code: { type: String, default: null },
        night_key: { type: String },
        started_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        started_at: { type: Date, default: null },
        status: { type: String, enum: ["open", "done", "cancelled"], default: "open" },
        done_by: { type: [mongoose.Schema.Types.ObjectId], default: [] },
        done_qty: { type: Number, default: null },
        done_at: { type: Date, default: null },
        cancelled_by: { type: mongoose.Schema.Types.ObjectId, default: null },
        no_show_by: { type: mongoose.Schema.Types.ObjectId, default: null },
        // After this the chat is read-only (window close + grace hours).
        read_only_after: { type: Date, default: null },
      },
      default: undefined,
    },
  },
  {
    timestamps: true,
  },
);

/**
 * One Buyer + One Seller + One Product = One Conversation
 */
conversationSchema.index(
  {
    buyer_id: 1,
    seller_id: 1,
    product_id: 1,
  },
  {
    unique: true,
  }
);

/**
 * Fast sorting for chat list
 */
conversationSchema.index({
  last_activity_at: -1,
});

// Chat list + unread badge filter by ONE participant, then sort by activity.
// The unique index above leads with buyer_id only, so seller-side lookups
// were collection scans.
conversationSchema.index({ buyer_id: 1, last_activity_at: -1 });
conversationSchema.index({ seller_id: 1, last_activity_at: -1 });
// Night Mart: "chats I started tonight" limit (night threads only).
conversationSchema.index(
  { "night.started_by": 1, "night.night_key": 1 },
  { partialFilterExpression: { kind: "night" } },
);

const Conversation = mongoose.model("Conversation", conversationSchema);

export default Conversation;
