// Night Mart 🌙 hostel seed for VIT Vellore: Men's Hostel A–T and Ladies'
// Hostel A–H. Other campuses add their blocks from the admin portal
// (Night Mart → Hostels), because every campus names them differently.
// Run: npm run seed:hostels  (needs the campus seed first)
// Safe to re-run: matches on (campus, code) and never overwrites edits.
// Night Mart itself stays OFF until staff turn it on for the campus.
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import Campus from "../models/Campus.model.js";
import Hostel from "../models/Hostel.model.js";

const letters = (from, to) => {
  const out = [];
  for (let c = from.charCodeAt(0); c <= to.charCodeAt(0); c++) out.push(String.fromCharCode(c));
  return out;
};

export const VIT_VELLORE_HOSTELS = [
  ...letters("A", "T").map((l, i) => ({
    code: `MH-${l}`,
    name: `Men's Hostel ${l} Block`,
    short_name: `MH ${l} Block`,
    type: "mens",
    sort_order: i,
  })),
  ...letters("A", "H").map((l, i) => ({
    code: `LH-${l}`,
    name: `Ladies' Hostel ${l} Block`,
    short_name: `LH ${l} Block`,
    type: "ladies",
    sort_order: 100 + i,
  })),
];

const run = async () => {
  if (!process.env.MONGO_URL) {
    console.error("MONGO_URL not found in .env file");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URL, { family: 4 });

  const campus = await Campus.findOne({ slug: "vit-vellore" }).select("_id name").lean();
  if (!campus) {
    console.error('Campus "vit-vellore" not found. Run "npm run seed:campuses" first.');
    await mongoose.connection.close();
    process.exit(1);
  }

  let created = 0;
  for (const data of VIT_VELLORE_HOSTELS) {
    const res = await Hostel.updateOne(
      { campus_id: campus._id, code: data.code },
      { $setOnInsert: { ...data, campus_id: campus._id, is_active: true } },
      { upsert: true, runValidators: true },
    );
    if (res.upsertedCount) created += 1;
  }

  const total = await Hostel.countDocuments({ campus_id: campus._id });
  console.log(`Hostel seed complete for ${campus.name}: ${created} added, ${total} blocks in total.`);
  console.log("Night Mart is still off. Turn it on in the admin portal: Night Mart → Settings.");
  await mongoose.connection.close();
  process.exit(0);
};

run().catch(async (error) => {
  console.error("Hostel seed failed:", error.message);
  try {
    await mongoose.connection.close();
  } catch {
    // ignore
  }
  process.exit(1);
});
