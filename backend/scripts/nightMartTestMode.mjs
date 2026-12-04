// Night Mart 🌙 test mode: turn Night Mart on for one campus and keep it
// OPEN all day (a "force open" override), so it can be tested before 9 PM.
//
//   npm run night:test-mode -- on              # vit-vellore, open for 72 h
//   npm run night:test-mode -- on vit-vellore 24
//   npm run night:test-mode -- off             # back to off + normal schedule
//   npm run night:test-mode -- status
//
// Needs the blocks first: npm run seed:campuses && npm run seed:hostels
// A running server picks the change up within ~15 s (settings cache).
// Same switches as the admin portal (Night Mart → Blocks & Settings).
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import Campus from "../src/models/Campus.model.js";
import Hostel from "../src/models/Hostel.model.js";

const [action = "status", slug = "vit-vellore", hoursArg] = process.argv.slice(2);
const MAX_HOURS = 31 * 24; // the override limit the admin API enforces

const describe = (campus) => {
  const nm = campus.night_mart || {};
  const ov = nm.override || {};
  const active = ov.until && new Date(ov.until) > new Date() && ov.mode !== "auto";
  return [
    `Campus:      ${campus.name} (${campus.slug})`,
    `Night Mart:  ${nm.enabled ? "ON" : "off"}`,
    `Schedule:    ${nm.opens_at || "21:00"} → ${nm.closes_at || "06:00"} (${nm.timezone || "Asia/Kolkata"})`,
    `Override:    ${active ? `${ov.mode} until ${new Date(ov.until).toLocaleString("en-IN", { timeZone: nm.timezone || "Asia/Kolkata" })} IST` : "none (normal schedule)"}`,
  ].join("\n");
};

const run = async () => {
  if (!["on", "off", "status"].includes(action)) {
    console.error('Usage: night:test-mode -- on [campus-slug] [hours] | off [campus-slug] | status [campus-slug]');
    process.exit(1);
  }
  if (!process.env.MONGO_URL) {
    console.error("MONGO_URL not found in .env file");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URL, { family: 4 });

  const campus = await Campus.findOne({ slug }).lean();
  if (!campus) throw new Error(`Campus "${slug}" not found. Run "npm run seed:campuses" first.`);

  if (action === "on") {
    const activeBlocks = await Hostel.countDocuments({ campus_id: campus._id, is_active: true });
    if (!activeBlocks) throw new Error(`No active blocks for ${slug}. Run "npm run seed:hostels" (or add blocks in the admin portal) first.`);
    const hours = Math.min(MAX_HOURS, Math.max(1, Number(hoursArg) || 72));
    const until = new Date(Date.now() + hours * 3600 * 1000);
    await Campus.updateOne(
      { _id: campus._id },
      {
        $set: {
          "night_mart.enabled": true,
          "night_mart.override": { mode: "force_open", until, reason: "Test mode: open all day for testing" },
        },
      },
    );
    console.log(`Night Mart test mode ON: open now for ${hours} h across ${activeBlocks} blocks.\n`);
  } else if (action === "off") {
    await Campus.updateOne(
      { _id: campus._id },
      { $set: { "night_mart.enabled": false, "night_mart.override": { mode: "auto", until: null, reason: null } } },
    );
    console.log("Night Mart test mode OFF: disabled, back to the normal schedule. Blocks and posts are kept.\n");
  }

  console.log(describe(await Campus.findById(campus._id).lean()));
  await mongoose.connection.close();
  process.exit(0);
};

run().catch(async (error) => {
  console.error("Night Mart test mode failed:", error.message);
  try {
    await mongoose.connection.close();
  } catch {
    // ignore
  }
  process.exit(1);
});
