import mongoose, { Schema } from "mongoose";
import { ID_CARD_MAX_BYTES, ID_CARD_RETENTION_DAYS } from "./GenderIdCard.model.js";

// Night Mart 🌙: hostel ID / room-allotment photo for a pending block-change
// request. Same rules as GenderIdCard: its own collection (never on the CDN),
// deleted when the request is decided or cancelled and with the account,
// TTL as a safety net. Separate collection so a gender request and a block
// request can be open at the same time.
const hostelProofSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    data: { type: Buffer, required: true },
    mimetype: { type: String, enum: ["image/jpeg", "image/png", "image/webp"], required: true },
    size: { type: Number, required: true, max: ID_CARD_MAX_BYTES },
    created_at: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

hostelProofSchema.index({ created_at: 1 }, { expireAfterSeconds: ID_CARD_RETENTION_DAYS * 24 * 60 * 60 });

const HostelProof = mongoose.model("HostelProof", hostelProofSchema);
export default HostelProof;
