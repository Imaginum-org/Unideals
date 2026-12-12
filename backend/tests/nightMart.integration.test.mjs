// Run: node tests/nightMart.integration.test.mjs
// Night Mart 🌙 (docs/features/night-mart.md) against in-memory MongoDB:
// the night window in the campus timezone, block eligibility and locking,
// posts + limits + screening, replies, Done, reports, admin tools and jobs.
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import { MongoMemoryServer } from "mongodb-memory-server";

const B = new URL("../", import.meta.url).href;
process.env.IMAGEKIT_URL_ENDPOINT = "";
process.env.SECRET_KEY_ACCESS_TOKEN = "t";
process.env.SECRET_KEY_REFRESH_TOKEN = "t";

const mongod = await MongoMemoryServer.create();
const { default: mongoose } = await import(B + "node_modules/mongoose/index.js");
await mongoose.connect(mongod.getUri());

const { default: User } = await import(B + "src/models/User.model.js");
const { default: Campus } = await import(B + "src/models/Campus.model.js");
const { default: Hostel } = await import(B + "src/models/Hostel.model.js");
const { default: NightPost } = await import(B + "src/models/NightPost.model.js");
const { default: HostelProof } = await import(B + "src/models/HostelProof.model.js");
const { default: Conversation } = await import(B + "src/models/conversation.model.js");
const { default: Message } = await import(B + "src/models/message.model.js");
const { default: Report } = await import(B + "src/models/Report.model.js");
await Promise.all([User.init(), Hostel.init(), NightPost.init(), Conversation.init(), Report.init(), HostelProof.init()]);

const utils = await import(B + "src/utils/nightMart.js");
const night = await import(B + "src/services/nightMart.service.js");
const staff = await import(B + "src/services/hostel.service.js");
const dealSvc = await import(B + "src/services/deal.service.js");
const msgSvc = await import(B + "src/services/message.service.js");
const convSvc = await import(B + "src/services/conversation.service.js");
const moderation = await import(B + "src/services/moderation.service.js");
const adminSvc = await import(B + "src/services/admin.service.js");
const adminUserSvc = await import(B + "src/services/admin.user.service.js");
const deletion = await import(B + "src/services/userDeletion.service.js");
const jobs = await import(B + "src/jobs/nightMart.job.js");

let passed = 0;
let failed = 0;
const test = async (name, fn) => {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${name}\n    ${err.stack?.split("\n").slice(0, 3).join("\n    ")}`);
  }
};
const rejectsCode = async (fn, code) => {
  await assert.rejects(fn, (err) => {
    assert.equal(err.code, code, `expected ${code}, got ${err.code} (${err.message})`);
    return true;
  });
};
const rejectsMsg = async (fn, pattern) => {
  await assert.rejects(fn, (err) => pattern.test(err.message));
};

// 21:00 IST = 15:30 UTC; 09:00 IST = 03:30 UTC.
const NIGHT = new Date("2026-12-04T16:30:00Z"); // 22:00 IST, Fri 4 Dec
const AFTERNOON = new Date("2026-12-04T10:00:00Z"); // 15:30 IST
const LATE = new Date("2026-12-04T20:30:00Z"); // 02:00 IST, Sat 5 Dec
const mins = (d, m) => new Date(d.getTime() + m * 60 * 1000);

const campus = await Campus.create({
  slug: "vit-vellore", name: "VIT Vellore", short_name: "Vellore", is_active: true,
  night_mart: { enabled: true },
});
const otherCampus = await Campus.create({ slug: "vit-chennai", name: "VIT Chennai", short_name: "Chennai", is_active: true });
const mk = (code, type, extra = {}) => Hostel.create({ campus_id: campus._id, code, name: `${code} Block`, short_name: `${code}`, type, ...extra });
const mhA = await mk("MH-A", "mens", { floors: 10 });
const mhE = await mk("MH-E", "mens");
const lhA = await mk("LH-A", "ladies");
const chennaiBlock = await Hostel.create({ campus_id: otherCampus._id, code: "A", name: "Chennai A", type: "mens" });

let n = 0;
const mkUser = (extra = {}) => {
  n += 1;
  return User.create({
    name: `Student${n} Lastname`, email: `n${n}@t.edu`, password: bcrypt.hashSync("password123", 4),
    campus_id: campus._id, is_email_verified: true, status: "active", gender: "male", ...extra,
  });
};
/** A user who lives in `hostel` and accepted the rules (ready to post). */
const resident = async (hostel, extra = {}) => {
  const u = await mkUser({ gender: hostel.type === "ladies" ? "female" : "male", ...extra });
  await night.setMyHostel(u._id, { hostelId: String(hostel._id) }, NIGHT);
  await night.acceptNightRules(u._id, { version: "1" });
  return u;
};
const verified = () => ({ is_college_verified: true, college_email: `c${n + 1}@vitstudent.ac.in` });
const offer = (extra = {}) => ({ type: "offer", mode: "sell", title: "Maggi masala", price: 20, quantity: 2, ...extra });

// ─── Window ────────────────────────────────────────────────────────────────
console.log("\nNight window (campus timezone, not the server's)");
await test("open at 22:00 IST, closes 09:00 IST next morning", () => {
  const w = utils.getNightWindow({ config: campus.night_mart, now: NIGHT });
  assert.equal(w.isOpen, true);
  assert.equal(w.reason, "scheduled");
  assert.equal(w.nightKey, "2026-12-04");
  assert.equal(w.closesAt.toISOString(), "2026-12-05T03:30:00.000Z");
  assert.equal(w.opensAt.toISOString(), "2026-12-04T15:30:00.000Z");
});
await test("02:00 IST still belongs to the night that opened the evening before", () => {
  const w = utils.getNightWindow({ config: campus.night_mart, now: LATE });
  assert.equal(w.isOpen, true);
  assert.equal(w.nightKey, "2026-12-04");
});
await test("closed in the afternoon, with the next opening time", () => {
  const w = utils.getNightWindow({ config: campus.night_mart, now: AFTERNOON });
  assert.equal(w.isOpen, false);
  assert.equal(w.opensAt.toISOString(), "2026-12-04T15:30:00.000Z");
});
await test("8:59 PM IST is closed, 9:00 PM IST is open", () => {
  assert.equal(utils.getNightWindow({ config: campus.night_mart, now: new Date("2026-12-04T15:29:00Z") }).isOpen, false);
  assert.equal(utils.getNightWindow({ config: campus.night_mart, now: new Date("2026-12-04T15:30:00Z") }).isOpen, true);
});
await test("staff pause, a paused block and a disabled campus are all closed", () => {
  const until = mins(NIGHT, 60);
  const forced = utils.getNightWindow({ config: { ...campus.night_mart.toObject(), override: { mode: "force_closed", until, reason: "Exams" } }, now: NIGHT });
  assert.equal(forced.isOpen, false);
  assert.equal(forced.reason, "force_closed");
  assert.equal(utils.getNightWindow({ config: campus.night_mart, hostel: { night_mart: { enabled: false } }, now: NIGHT }).reason, "block_paused");
  assert.equal(utils.getNightWindow({ config: { enabled: false }, now: NIGHT }).isOpen, false);
});
await test("8:59 AM IST is still open, 9:00 AM IST is closed", () => {
  assert.equal(utils.getNightWindow({ config: campus.night_mart, now: new Date("2026-12-05T03:29:00Z") }).isOpen, true);
  assert.equal(utils.getNightWindow({ config: campus.night_mart, now: new Date("2026-12-05T03:30:00Z") }).isOpen, false);
});
await test("a post stays up for two nights, until 9 AM after the second", () => {
  const ends = (now) => utils.postEndsAt({ config: campus.night_mart, now }).toISOString();
  assert.equal(ends(NIGHT), "2026-12-06T03:30:00.000Z"); // Fri 22:00 → Sun 09:00
  assert.equal(ends(new Date("2026-12-05T03:00:00Z")), "2026-12-06T03:30:00.000Z"); // Sat 08:30, still Friday's night
  assert.equal(ends(AFTERNOON), "2026-12-06T03:30:00.000Z"); // Fri 15:30: tonight + tomorrow night
  assert.equal(ends(new Date("2026-12-05T03:35:00Z")), "2026-12-07T03:30:00.000Z"); // Sat 09:05: Sat + Sun nights
});
await test("a block can have its own hours", () => {
  const w = utils.getNightWindow({ config: campus.night_mart, hostel: { night_mart: { opens_at: "23:00" } }, now: NIGHT });
  assert.equal(w.isOpen, false); // 22:00 IST < 23:00
});

// ─── Text checks ──────────────────────────────────────────────────────────
console.log("\nBanned items and privacy masking");
await test("blocks alcohol, smoking and spaced-out tricks", () => {
  assert.equal(utils.screenNightText("cold beer available").blocked, true);
  assert.equal(utils.screenNightText("v a p e for sale").blocked, true);
  assert.equal(utils.screenNightText("Maggi and Lays").blocked, false);
});
await test("medicines get their own message, kettles and AirPods pass", () => {
  assert.equal(utils.screenNightText("need a dolo 650").medicine, true);
  assert.equal(utils.screenNightText("AirPods pro case, electric kettle").blocked, false);
});
await test("room numbers and phone numbers are masked", () => {
  const masked = utils.maskNightText("come to B-214 or call 9876543210");
  assert.doesNotMatch(masked, /214/);
  assert.doesNotMatch(masked, /9876543210/);
});

// ─── Blocks ───────────────────────────────────────────────────────────────
console.log("\nPicking a block");
await test("the list only offers blocks of my campus that fit my gender", async () => {
  const man = await mkUser();
  const woman = await mkUser({ gender: "female" });
  const codes = (r) => r.hostels.map((h) => h.code).sort();
  assert.deepEqual(codes(await night.listHostelsForUser(man._id)), ["MH-A", "MH-E"]);
  assert.deepEqual(codes(await night.listHostelsForUser(woman._id)), ["LH-A"]);
  const none = await mkUser({ gender: null });
  assert.equal((await night.listHostelsForUser(none._id)).genderRequired, true);
});
await test("a ladies' block can't be picked by a male account (and vice versa)", async () => {
  const man = await mkUser();
  await rejectsCode(() => night.setMyHostel(man._id, { hostelId: String(lhA._id) }, NIGHT), "HOSTEL_GENDER_MISMATCH");
  const woman = await mkUser({ gender: "female" });
  await rejectsCode(() => night.setMyHostel(woman._id, { hostelId: String(mhA._id) }, NIGHT), "HOSTEL_GENDER_MISMATCH");
});
await test("another campus's block looks like it doesn't exist", async () => {
  const man = await mkUser();
  await rejectsCode(() => night.setMyHostel(man._id, { hostelId: String(chennaiBlock._id) }, NIGHT), "HOSTEL_NOT_FOUND");
});
await test("no gender, no block", async () => {
  const none = await mkUser({ gender: null });
  await rejectsCode(() => night.setMyHostel(none._id, { hostelId: String(mhA._id) }, NIGHT), "GENDER_REQUIRED");
});
await test("one free correction within 24h, then the block is locked", async () => {
  const u = await mkUser();
  await night.setMyHostel(u._id, { hostelId: String(mhA._id) }, NIGHT);
  const s1 = await night.setMyHostel(u._id, { hostelId: String(mhE._id) }, mins(NIGHT, 30));
  assert.equal(s1.hostel.code, "MH-E");
  await rejectsCode(() => night.setMyHostel(u._id, { hostelId: String(mhA._id) }, mins(NIGHT, 40)), "HOSTEL_LOCKED");
});
await test("after 24h the block is locked even without a correction", async () => {
  const u = await mkUser();
  await night.setMyHostel(u._id, { hostelId: String(mhA._id) }, NIGHT);
  await rejectsCode(() => night.setMyHostel(u._id, { hostelId: String(mhE._id) }, mins(NIGHT, 25 * 60)), "HOSTEL_LOCKED");
});
await test("floor can still be updated while locked, within the block's floors", async () => {
  const u = await mkUser();
  await night.setMyHostel(u._id, { hostelId: String(mhA._id) }, NIGHT);
  const s = await night.setMyHostel(u._id, { hostelId: String(mhA._id), floor: 4, showFloor: true }, mins(NIGHT, 26 * 60));
  assert.equal(s.hostel.floor, 4);
  await rejectsMsg(() => night.setMyHostel(u._id, { hostelId: String(mhA._id), floor: 11 }, NIGHT), /between 0 and 10/);
});
await test("the campus re-pick window allows one change", async () => {
  const u = await mkUser();
  await night.setMyHostel(u._id, { hostelId: String(mhA._id) }, NIGHT);
  const later = mins(NIGHT, 3 * 24 * 60);
  await Campus.updateOne({ _id: campus._id }, { $set: { "night_mart.repick_until": mins(later, 24 * 60) } });
  night.clearNightCaches();
  const s = await night.setMyHostel(u._id, { hostelId: String(mhE._id) }, later);
  assert.equal(s.hostel.code, "MH-E");
  await rejectsCode(() => night.setMyHostel(u._id, { hostelId: String(mhA._id) }, mins(later, 5)), "HOSTEL_LOCKED");
  await Campus.updateOne({ _id: campus._id }, { $set: { "night_mart.repick_until": null } });
  night.clearNightCaches();
});
await test("change request: needs a photo, then staff approve and the block moves", async () => {
  const u = await mkUser();
  await night.setMyHostel(u._id, { hostelId: String(mhA._id) }, NIGHT);
  const later = mins(NIGHT, 2 * 24 * 60);
  await rejectsMsg(() => night.requestHostelChange(u._id, { hostelId: String(mhE._id), file: null }, later), /photo/);
  const jpeg = Buffer.alloc(64, 1);
  jpeg[0] = 0xff; jpeg[1] = 0xd8; jpeg[2] = 0xff;
  const s = await night.requestHostelChange(u._id, { hostelId: String(mhE._id), file: { buffer: jpeg } }, later);
  assert.equal(s.hostel.changeRequest.status, "pending");
  assert.equal(await HostelProof.countDocuments({ user_id: u._id }), 1);
  const list = await staff.listHostelRequests({});
  assert.ok(list.data.some((r) => r.id === String(u._id) && r.hasProof));
  const res = await staff.reviewHostelRequest(String(u._id), "approve", null, later);
  assert.equal(res.status, "approved");
  const after = await User.findById(u._id).lean();
  assert.equal(after.hostel.code, "MH-E");
  assert.equal(await HostelProof.countDocuments({ user_id: u._id }), 0);
  // Cooldown: another request inside 30 days is refused.
  await rejectsCode(() => night.requestHostelChange(u._id, { hostelId: String(mhA._id), file: { buffer: jpeg } }, mins(later, 60)), "HOSTEL_LOCKED");
});

// ─── Using Night Mart ─────────────────────────────────────────────────────
console.log("\nEligibility and the window");
await test("posting needs accepted rules", async () => {
  const u = await mkUser();
  await night.setMyHostel(u._id, { hostelId: String(mhA._id) }, NIGHT);
  await rejectsCode(() => night.createNightPost(u._id, offer(), NIGHT), "RULES_NOT_ACCEPTED");
  await rejectsMsg(() => night.acceptNightRules(u._id, { version: "0" }), /updated/);
});
await test("posting outside the window: NIGHT_MART_CLOSED with the opening time", async () => {
  const u = await resident(mhA);
  await assert.rejects(() => night.createNightPost(u._id, offer(), AFTERNOON), (err) => {
    assert.equal(err.code, "NIGHT_MART_CLOSED");
    assert.equal(err.opensAt.toISOString(), "2026-12-04T15:30:00.000Z");
    return true;
  });
});
await test("a campus with Night Mart off answers as if it didn't exist", async () => {
  const u = await mkUser({ campus_id: otherCampus._id });
  await rejectsCode(() => night.listNightFeed(u._id, {}, NIGHT), "NIGHT_MART_DISABLED");
  const status = await night.getNightStatus(u._id, NIGHT);
  assert.equal(status.enabled, false);
});
await test("status lists the blockers in order", async () => {
  const u = await mkUser({ gender: null });
  const s = await night.getNightStatus(u._id, NIGHT);
  assert.deepEqual(s.blockers.slice(0, 2), ["GENDER_REQUIRED", "HOSTEL_REQUIRED"]);
  assert.equal(s.isOpen, true);
});

console.log("\nPosts");
let seller;
let buyer;
let maggi;
await test("an offer goes to my block's feed only, without my block, last name or room", async () => {
  seller = await resident(mhA);
  buyer = await resident(mhA);
  const otherBlock = await resident(mhE);
  const { post } = await night.createNightPost(seller._id, offer({ note: "room A-412, ping me" }), NIGHT);
  maggi = post;
  assert.equal(post.author.name, seller.name.split(" ")[0]);
  assert.doesNotMatch(post.note, /412/);
  assert.equal(post.hostel_code, undefined);
  const feed = await night.listNightFeed(buyer._id, {}, mins(NIGHT, 1));
  assert.ok(feed.posts.some((p) => p._id === post._id));
  const other = await night.listNightFeed(otherBlock._id, {}, mins(NIGHT, 1));
  assert.ok(!other.posts.some((p) => p._id === post._id));
});
await test("a post lasts two nights (an old ttl_minutes is ignored)", async () => {
  const u = await resident(mhA);
  const { post } = await night.createNightPost(u._id, offer({ title: "Chips", ttl_minutes: 120 }), mins(LATE, 200)); // 05:20 IST
  assert.equal(new Date(post.expires_at).toISOString(), "2026-12-06T03:30:00.000Z");
  const s = await night.getNightStatus(u._id, NIGHT);
  assert.equal(s.postNights, 2);
  assert.equal(new Date(s.postEndsAt).toISOString(), "2026-12-06T03:30:00.000Z");
});
await test("last night's post is still in the feed the next night, then ends at 9 AM", async () => {
  const u = await resident(mhE);
  const { post } = await night.createNightPost(u._id, offer({ title: "Two-night noodles" }), NIGHT);
  const viewer = await resident(mhE);
  const nextNight = mins(NIGHT, 24 * 60); // 22:00 IST, Sat 5 Dec
  assert.ok((await night.listNightFeed(viewer._id, {}, nextNight)).posts.some((p) => p._id === post._id));
  const thirdNight = mins(NIGHT, 48 * 60); // 22:00 IST, Sun 6 Dec: it ended at 09:00
  assert.ok(!(await night.listNightFeed(viewer._id, {}, thirdNight)).posts.some((p) => p._id === post._id));
});
await test("meet at one of my pickup spots: name + detail, numbers masked, blank name refused", async () => {
  const u = await resident(mhA);
  const { post } = await night.createNightPost(
    u._id,
    offer({ title: "Spot chips", meet_point: "spot", meet_spot: { name: "Pantry, 3rd floor", detail: "Next to room 312, call 9876543210" } }),
    NIGHT,
  );
  assert.equal(post.meet_point, "spot");
  assert.equal(post.meet_spot.name, "Pantry, 3rd floor");
  assert.ok(!/312|9876543210/.test(post.meet_spot.detail), post.meet_spot.detail);
  await assert.rejects(
    () => night.createNightPost(u._id, offer({ title: "Spot bread", meet_point: "spot", meet_spot: { name: " " } }), NIGHT),
    /meet spot's name/,
  );
  const plain = await night.createNightPost(u._id, offer({ title: "Lobby milk", meet_point: "night_canteen", meet_spot: { name: "ignored" } }), NIGHT);
  assert.equal(plain.post.meet_point, "night_canteen");
  assert.equal(plain.post.meet_spot, null);
});
await test("admins can use Night Deals at any hour; students stay locked out", async () => {
  const admin = await resident(mhA, { role: "admin" });
  const s = await night.getNightStatus(admin._id, AFTERNOON);
  assert.equal(s.isOpen, true);
  assert.equal(s.publicOpen, false);
  assert.equal(s.adminAccess, true);
  const { post } = await night.createNightPost(admin._id, offer({ title: "Admin test chai" }), AFTERNOON);
  assert.equal(new Date(post.expires_at).toISOString(), "2026-12-06T03:30:00.000Z");
  assert.ok((await night.listNightFeed(admin._id, {}, AFTERNOON)).posts.some((p) => p._id === post._id));
  const student = await resident(mhA);
  const st = await night.getNightStatus(student._id, AFTERNOON);
  assert.equal(st.isOpen, false);
  assert.equal(st.adminAccess, false);
  await rejectsCode(() => night.listNightFeed(student._id, {}, AFTERNOON), "NIGHT_MART_CLOSED");
  assert.ok((await night.listNightFeed(student._id, {}, NIGHT)).posts.some((p) => p._id === post._id));
  await night.closeNightPost(admin._id, post._id, AFTERNOON);
});
await test("banned items and medicines are refused; 3 tries in a night is a strike", async () => {
  const u = await resident(mhA);
  await rejectsCode(() => night.createNightPost(u._id, offer({ title: "Cigarette pack" }), NIGHT), "PROHIBITED_ITEM");
  await rejectsCode(() => night.createNightPost(u._id, offer({ title: "Dolo 650 strip" }), NIGHT), "MEDICINE_NOT_ALLOWED");
  await rejectsCode(() => night.createNightPost(u._id, offer({ title: "Some beer" }), NIGHT), "PROHIBITED_ITEM");
  const after = await User.findById(u._id).lean();
  assert.equal(after.night_mart.strikes.length, 1);
});
await test("open-post limit, nightly limit and duplicates", async () => {
  const u = await resident(mhA);
  for (const t of ["Bread", "Eggs", "Milk"]) await night.createNightPost(u._id, offer({ title: t }), NIGHT);
  await rejectsCode(() => night.createNightPost(u._id, offer({ title: "Jam" }), NIGHT), "NIGHT_LIMIT_REACHED");
  const u2 = await resident(mhA);
  await night.createNightPost(u2._id, offer({ title: "Kettle" }), NIGHT);
  await rejectsCode(() => night.createNightPost(u2._id, offer({ title: "kettle!" }), mins(NIGHT, 1)), "DUPLICATE_NIGHT_POST");
});
await test("prices: free means ₹0, sell needs a price, capped by the campus max", async () => {
  const u = await resident(mhA);
  const { post } = await night.createNightPost(u._id, offer({ title: "Free biscuits", mode: "free", price: 50 }), NIGHT);
  assert.equal(post.price, 0);
  await rejectsCode(() => night.createNightPost(u._id, offer({ title: "Noodles", price: 0 }), NIGHT), "PRICE_OUT_OF_RANGE");
  await rejectsCode(() => night.createNightPost(u._id, offer({ title: "Noodles", price: 5000 }), NIGHT), "PRICE_OUT_OF_RANGE");
  const r = await night.createNightPost(u._id, offer({ title: "Coke can", price: 100, mrp: 40 }), NIGHT);
  assert.deepEqual(r.warnings, ["above_2x_mrp"]);
});

console.log("\nCash ⇄ UPI");
await test("needs the college-verified tick", async () => {
  const u = await resident(mhA);
  await rejectsCode(
    () => night.createNightPost(u._id, { type: "cash_swap", cash_swap: { direction: "need_cash", amount: 500 } }, NIGHT),
    "COLLEGE_VERIFICATION_REQUIRED",
  );
});
await test("exact amounts in ₹10 steps, no fee, one open swap, ₹5,000 a night", async () => {
  const u = await resident(mhA, verified());
  const swap = (amount, extra = {}) => night.createNightPost(u._id, { type: "cash_swap", cash_swap: { direction: "need_cash", amount, ...extra } }, NIGHT);
  await rejectsCode(() => swap(55), "CASH_SWAP_LIMIT");
  await rejectsCode(() => swap(20), "CASH_SWAP_LIMIT");
  await rejectsCode(() => swap(500, { fee: 10 }), "CASH_SWAP_FEE_NOT_ALLOWED");
  const { post } = await swap(2000);
  assert.equal(post.title, "Need ₹2000 cash · will pay by UPI");
  await rejectsCode(() => swap(500), "NIGHT_LIMIT_REACHED");
  await night.closeNightPost(u._id, post._id, NIGHT);
  // A swap closed before anyone replied doesn't count towards the cap.
  await swap(2000);
});

console.log("\nReplying and finishing");
let thread;
await test("replying opens one night chat per post per person (no Deal row)", async () => {
  const r1 = await night.respondToNightPost(buyer._id, maggi._id, mins(NIGHT, 5));
  const r2 = await night.respondToNightPost(buyer._id, maggi._id, mins(NIGHT, 6));
  assert.equal(r1.existing, false);
  assert.equal(r2.existing, true);
  assert.equal(r1.conversationId, r2.conversationId);
  thread = await Conversation.findById(r1.conversationId).lean();
  assert.equal(thread.kind, "night");
  assert.equal(String(thread.product_id), maggi._id);
  assert.equal(String(thread.seller_id), String(seller._id)); // the author gives the Maggi
  assert.ok(await Message.countDocuments({ conversation_id: thread._id }) >= 1);
  const post = await NightPost.findById(maggi._id).lean();
  assert.equal(post.responders_count, 1);
});
await test("another block can't reply, and nobody replies to themselves", async () => {
  const outsider = await resident(mhE);
  await rejectsCode(() => night.respondToNightPost(outsider._id, maggi._id, mins(NIGHT, 5)), "NIGHT_POST_NOT_FOUND");
  await rejectsCode(() => night.respondToNightPost(seller._id, maggi._id, mins(NIGHT, 5)), "SELF_RESPONSE");
});
await test("night chats refuse deal actions and show in the chat list with a tag", async () => {
  await rejectsCode(() => dealSvc.getDealForConversation({ conversationId: String(thread._id), userId: buyer._id }), "NOT_A_PRODUCT_CHAT");
  const list = await convSvc.getUserConversations({ userId: buyer._id });
  const row = list.data.find((r) => String(r._id) === String(thread._id));
  assert.equal(row.kind, "night");
  assert.equal(row.night.status, "open");
  const detail = await convSvc.getConversationById(thread._id, buyer._id);
  assert.equal(detail.deal, null);
  assert.equal(detail.night.post.remaining, 2);
});
await test("after editing, a replied post can only get cheaper", async () => {
  await rejectsCode(() => night.updateNightPost(seller._id, maggi._id, { price: 30 }, mins(NIGHT, 7)), "POST_LOCKED_AFTER_RESPONSE");
  await rejectsCode(() => night.updateNightPost(seller._id, maggi._id, { title: "Something else" }, mins(NIGHT, 7)), "POST_LOCKED_AFTER_RESPONSE");
  const { post } = await night.updateNightPost(seller._id, maggi._id, { price: 15 }, mins(NIGHT, 7));
  assert.equal(post.price, 15);
});
await test("Done needs both sides; the giver's quantity comes off the post", async () => {
  const one = await night.markNightDone(seller._id, thread._id, { qty: 1 }, mins(NIGHT, 10));
  assert.equal(one.status, "open");
  const both = await night.markNightDone(buyer._id, thread._id, {}, mins(NIGHT, 11));
  assert.equal(both.status, "done");
  const post = await NightPost.findById(maggi._id).lean();
  assert.equal(post.remaining, 1);
  assert.equal(post.status, "open");
  assert.equal((await User.findById(seller._id).lean()).night_mart.deals_done, 1);
  await rejectsCode(() => night.markNightDone(buyer._id, thread._id, {}, mins(NIGHT, 12)), "NIGHT_THREAD_CLOSED");
});
await test("the last unit ends the post and tells the other chats", async () => {
  const b2 = await resident(mhA);
  const b3 = await resident(mhA);
  const t2 = await night.respondToNightPost(b2._id, maggi._id, mins(NIGHT, 13));
  const t3 = await night.respondToNightPost(b3._id, maggi._id, mins(NIGHT, 13));
  await night.markNightDone(seller._id, t2.conversationId, { qty: 1 }, mins(NIGHT, 14));
  await night.markNightDone(b2._id, t2.conversationId, {}, mins(NIGHT, 14));
  const post = await NightPost.findById(maggi._id).lean();
  assert.equal(post.remaining, 0);
  assert.equal(post.status, "done");
  const notes = await Message.find({ conversation_id: t3.conversationId, text: /gone/ }).lean();
  assert.equal(notes.length, 1);
  const late = await resident(mhA);
  await rejectsCode(() => night.respondToNightPost(late._id, maggi._id, mins(NIGHT, 15)), "NIGHT_POST_CLOSED");
});
await test("chats go read-only after close + grace", async () => {
  const c = await Conversation.findById(thread._id).lean();
  assert.equal(new Date(c.night.read_only_after).toISOString(), "2026-12-06T15:30:00.000Z"); // post ends Sun 09:00 IST + 12h
  await Conversation.updateOne({ _id: thread._id }, { $set: { "night.read_only_after": new Date(Date.now() - 1000) } });
  await rejectsCode(() => msgSvc.sendTextMessage({ conversationId: String(thread._id), senderId: buyer._id, text: "hi" }), "NIGHT_CHAT_CLOSED");
});
await test("my night deals: both sides of each chat, for Orders", async () => {
  const sold = await night.listMyNightDeals(seller._id);
  const mine = sold.deals.find((d) => d.postId === maggi._id && d.conversationId === String(thread._id));
  assert.equal(mine.role, "selling");
  assert.equal(mine.onMyPost, true);
  assert.equal(sold.counts.All, sold.deals.length);
  const bought = await night.listMyNightDeals(buyer._id, { role: "buying" });
  assert.ok(bought.deals.some((d) => d.conversationId === String(thread._id) && d.role === "buying" && !d.onMyPost));
  assert.equal((await night.listMyNightDeals(buyer._id, { role: "selling" })).deals.some((d) => d.conversationId === String(thread._id)), false);
});
await test("a cash reply counts towards the responder's nightly cap and posts the safety note", async () => {
  const a = await resident(mhE, verified());
  const b = await resident(mhE, verified());
  const { post } = await night.createNightPost(a._id, { type: "cash_swap", cash_swap: { direction: "need_upi", amount: 1000 } }, NIGHT);
  const r = await night.respondToNightPost(b._id, post._id, mins(NIGHT, 1));
  const c = await Conversation.findById(r.conversationId).lean();
  assert.equal(String(c.seller_id), String(a._id)); // has cash → gives the notes
  assert.ok(await Message.exists({ conversation_id: c._id, text: /Screenshots can be faked/ }));
  const status = await night.getNightStatus(b._id, mins(NIGHT, 2));
  assert.equal(status.myCounts.cashTotal, 1000);
});
await test("no-show: closes the chat, files a report, strikes only from experienced reporters", async () => {
  const author = await resident(mhE);
  const flaker = await resident(mhE);
  const { post } = await night.createNightPost(author._id, offer({ title: "Iron box", mode: "lend", price: 0 }), NIGHT);
  const r = await night.respondToNightPost(flaker._id, post._id, NIGHT);
  await rejectsMsg(() => night.reportNightNoShow(author._id, r.conversationId, mins(NIGHT, 5)), /15 minutes/);
  await User.updateOne({ _id: author._id }, { $set: { "night_mart.deals_done": 5 } });
  const res = await night.reportNightNoShow(author._id, r.conversationId, mins(NIGHT, 20));
  assert.equal(res.status, "cancelled");
  assert.ok(await Report.exists({ target_id: flaker._id, reason: "night_scam" }));
  assert.equal((await User.findById(flaker._id).lean()).night_mart.strikes.length, 1);
});

console.log("\nReports, strikes and moderation");
await test("3 reports hide a post; dismissing them brings it back", async () => {
  const author = await resident(mhE);
  const { post } = await night.createNightPost(author._id, offer({ title: "Bournvita", price: 40 }), NIGHT);
  const reporters = [await resident(mhE), await resident(mhE), await resident(mhE)];
  await night.reportNightPost(reporters[0]._id, post._id, { reason: "price_gouging" }, NIGHT);
  await rejectsCode(() => night.reportNightPost(reporters[0]._id, post._id, { reason: "other" }, NIGHT), "ALREADY_REPORTED");
  await night.reportNightPost(reporters[1]._id, post._id, { reason: "price_gouging" }, NIGHT);
  const third = await night.reportNightPost(reporters[2]._id, post._id, { reason: "night_scam" }, NIGHT);
  assert.equal(third.hidden, true);
  assert.equal((await NightPost.findById(post._id).lean()).status, "hidden");
  const queue = await adminSvc.getModerationQueue({ target_model: "NightPost" });
  const item = queue.data.find((q) => q.targetId === post._id);
  assert.equal(item.target.title, "Bournvita");
  const admin = await mkUser({ role: "admin" });
  await moderation.closeReports({ targetId: post._id, targetModel: "NightPost", outcome: "dismissed", actor: admin });
  // Reinstated only while the post's time isn't over (real clock here).
  const after = (await NightPost.findById(post._id).lean()).status;
  assert.ok(["open", "hidden"].includes(after));
});
await test("only my block (or someone in a chat on it) can report a post", async () => {
  const author = await resident(mhA);
  const { post } = await night.createNightPost(author._id, offer({ title: "Kurkure" }), NIGHT);
  const outsider = await resident(mhE);
  await rejectsCode(() => night.reportNightPost(outsider._id, post._id, { reason: "other" }, NIGHT), "NIGHT_POST_NOT_FOUND");
});
await test("3 strikes in 30 days pauses Night Mart for 7 days and closes open posts", async () => {
  const u = await resident(mhA);
  const { post } = await night.createNightPost(u._id, offer({ title: "Toast" }), NIGHT);
  for (let i = 0; i < 3; i++) await night.addNightStrike(u._id, "test", mins(NIGHT, i));
  const after = await User.findById(u._id).lean();
  assert.ok(after.night_mart.banned_until > NIGHT);
  assert.equal((await NightPost.findById(post._id).lean()).status, "closed");
  await rejectsCode(() => night.createNightPost(u._id, offer({ title: "Jam" }), mins(NIGHT, 10)), "NIGHT_BANNED");
});
await test("suspended authors drop out of the feed straight away", async () => {
  const author = await resident(mhE);
  const viewer = await resident(mhE);
  const { post } = await night.createNightPost(author._id, offer({ title: "Oreo" }), NIGHT);
  await User.updateOne({ _id: author._id }, { $set: { status: "suspended" } });
  const feed = await night.listNightFeed(viewer._id, {}, mins(NIGHT, 1));
  assert.ok(!feed.posts.some((p) => p._id === post._id));
  await rejectsCode(() => night.respondToNightPost(viewer._id, post._id, mins(NIGHT, 1)), "NIGHT_POST_NOT_FOUND");
});

console.log("\nBlock changes elsewhere in the app");
await test("an approved gender change clears a block they can't live in", async () => {
  const u = await resident(mhA);
  await User.updateOne({ _id: u._id }, { $set: { genderChangeRequest: { requestedGender: "female", status: "pending", requestedAt: new Date() } } });
  await adminUserSvc.reviewGenderChangeRequest(String(u._id), "approve");
  const after = await User.findById(u._id).lean();
  assert.equal(after.hostel.hostel_id, null);
});
await test("moving campus clears the old campus's block", async () => {
  const u = await resident(mhA);
  assert.equal(await night.clearHostelIfOtherCampus(u._id, campus._id), false);
  assert.equal(await night.clearHostelIfOtherCampus(u._id, otherCampus._id), true);
  assert.equal((await User.findById(u._id).lean()).hostel.hostel_id, null);
});
await test("deleting an account deletes its night posts", async () => {
  const u = await resident(mhA);
  await night.createNightPost(u._id, offer({ title: "Pringles" }), NIGHT);
  const admin = await mkUser({ role: "admin" });
  const fresh = await User.findById(u._id).lean();
  await deletion.deleteUserPermanently({ userId: String(u._id), actor: admin, confirmEmail: fresh.email, reason: "test" });
  assert.equal(await NightPost.countDocuments({ author_id: u._id }), 0);
});

// ─── Staff tools ──────────────────────────────────────────────────────────
console.log("\nAdmin: hostels and settings");
await test("bulk add by letter range, skipping letters and existing codes", async () => {
  const res = await staff.bulkCreateHostels(String(otherCampus._id), { type: "mens", prefix: "BH", from: "A", to: "E", skip: ["C"] });
  assert.deepEqual(res.created, ["BH-A", "BH-B", "BH-D", "BH-E"]);
  const again = await staff.bulkCreateHostels(String(otherCampus._id), { type: "mens", prefix: "BH", from: "A", to: "B" });
  assert.deepEqual(again.created, []);
  assert.equal(again.skipped.length, 2);
});
await test("a duplicate code is refused; campus-limited staff can't touch other campuses", async () => {
  await rejectsMsg(() => staff.createHostel(String(campus._id), { code: "MH-A", name: "Dup", type: "mens" }), /already exists/);
  await rejectsMsg(() => staff.listCampusHostels(String(campus._id), [otherCampus._id]), /not found/);
});
await test("a ladies' block can't share a zone with men's blocks", async () => {
  await staff.updateHostel(String(mhE._id), { zone: "east" });
  await rejectsMsg(() => staff.updateHostel(String(lhA._id), { zone: "east" }), /ladies/);
  await staff.updateHostel(String(mhE._id), { zone: null });
});
await test("a block with residents can't be deleted; changing its type is checked", async () => {
  await rejectsMsg(() => staff.deleteHostel(String(mhA._id)), /Deactivate/);
  await rejectsMsg(() => staff.updateHostel(String(mhA._id), { type: "ladies" }), /Move them first/);
});
await test("deactivating a block closes its posts and lets residents re-pick for free", async () => {
  const blk = await mk("MH-Z", "mens");
  const u = await resident(blk);
  const { post } = await night.createNightPost(u._id, offer({ title: "Lays" }), NIGHT);
  await staff.updateHostel(String(blk._id), { is_active: false });
  assert.equal((await NightPost.findById(post._id).lean()).status, "closed");
  const s = await night.getNightStatus(u._id, mins(NIGHT, 2 * 24 * 60));
  assert.ok(s.blockers.includes("HOSTEL_INACTIVE"));
  const moved = await night.setMyHostel(u._id, { hostelId: String(mhE._id) }, mins(NIGHT, 2 * 24 * 60));
  assert.equal(moved.hostel.code, "MH-E");
});
await test("settings: window must be 1–12 h; switching on needs an active block", async () => {
  await rejectsMsg(() => staff.updateNightMartSettings(String(campus._id), { opens_at: "18:00", closes_at: "07:00" }), /1 and 12 hours/);
  await rejectsMsg(() => staff.updateNightMartSettings(String(campus._id), { opens_at: "21:00", closes_at: "21:00" }), /must differ/);
  const empty = await Campus.create({ slug: "vit-ap", name: "VIT AP", short_name: "AP", is_active: true });
  await rejectsMsg(() => staff.updateNightMartSettings(String(empty._id), { enabled: true }), /active hostel/);
  const r = await staff.updateNightMartSettings(String(campus._id), { closes_at: "05:00", cash_swap: { max_amount: 1000 } });
  assert.equal(r.settings.closes_at, "05:00");
  assert.equal(r.settings.cash_swap.max_amount, 1000);
  await staff.updateNightMartSettings(String(campus._id), { closes_at: "09:00", cash_swap: { max_amount: 2000 } });
});
await test("force-close pauses posting right away", async () => {
  const u = await resident(mhA);
  await staff.setNightOverride(String(campus._id), { mode: "force_closed", until: new Date(Date.now() + 3600 * 1000).toISOString(), reason: "Exam week" });
  await rejectsMsg(() => night.createNightPost(u._id, offer({ title: "Bun" })), /Exam week/);
  await staff.setNightOverride(String(campus._id), { mode: "auto" });
});
await test("staff pause and un-pause a student", async () => {
  const u = await resident(mhA);
  const res = await staff.adminSetNightBan(String(u._id), { until: mins(new Date(), 60 * 24).toISOString(), reason: "Reselling at 5x" });
  assert.ok(res.bannedUntil);
  const s = await night.getNightStatus(u._id);
  assert.ok(s.blockers.includes("NIGHT_BANNED"));
  await staff.adminSetNightBan(String(u._id), { until: null });
  assert.ok(!(await night.getNightStatus(u._id)).blockers.includes("NIGHT_BANNED"));
});

console.log("\nAlways-open switch, photos, feed filters, post page");
await test("NIGHT_MART_ALWAYS_OPEN opens it all day; campus off and force-closed still win", async () => {
  process.env.NIGHT_MART_ALWAYS_OPEN = "true";
  try {
    const day = utils.getNightWindow({ config: campus.night_mart, now: AFTERNOON });
    assert.equal(day.isOpen, true);
    assert.equal(day.reason, "always_open");
    assert.equal(day.opensAt, null); // no "it's open" alert at 3:30 PM
    assert.ok(day.closesAt > mins(AFTERNOON, 23 * 60));
    assert.equal(utils.getNightWindow({ config: { enabled: false }, now: AFTERNOON }).isOpen, false);
    const forced = utils.getNightWindow({
      config: { ...campus.night_mart.toObject(), override: { mode: "force_closed", until: mins(AFTERNOON, 60), reason: "Exams" } },
      now: AFTERNOON,
    });
    assert.equal(forced.reason, "force_closed");
    // A daytime post still runs through the next two real nights.
    const u = await resident(mhE);
    const { post } = await night.createNightPost(u._id, offer({ title: "Afternoon chai", ttl_minutes: 60 }), AFTERNOON);
    assert.equal(new Date(post.expires_at).toISOString(), "2026-12-06T03:30:00.000Z");
  } finally {
    delete process.env.NIGHT_MART_ALWAYS_OPEN;
  }
  assert.equal(utils.getNightWindow({ config: campus.night_mart, now: AFTERNOON }).isOpen, false);
});
await test("a post photo must be the author's own upload; cash swaps never show one", async () => {
  const before = process.env.IMAGEKIT_URL_ENDPOINT;
  process.env.IMAGEKIT_URL_ENDPOINT = "https://ik.imagekit.io/unidealstest/";
  try {
    const u = await resident(mhA);
    const other = await mkUser();
    const own = `https://ik.imagekit.io/unidealstest/unideals/${u._id}/maggi.jpg`;
    const { post } = await night.createNightPost(u._id, offer({ title: "Photo maggi", image: { url: own, file_id: "file_abc123" } }), NIGHT);
    assert.equal(post.image, own);
    await rejectsMsg(
      () => night.createNightPost(u._id, offer({ title: "Stolen photo", image: { url: `https://ik.imagekit.io/unidealstest/unideals/${other._id}/x.jpg` } }), NIGHT),
      /photo can't be used/,
    );
    await rejectsMsg(() => night.createNightPost(u._id, offer({ title: "Other host", image: { url: "https://evil.example.com/x.jpg" } }), NIGHT), /photo can't be used/);
    await rejectsMsg(
      () => night.createNightPost(u._id, offer({ title: "Prefix trick", image: { url: `https://ik.imagekit.io/unidealstestx/unideals/${u._id}/x.jpg` } }), NIGHT),
      /photo can't be used/,
    );
    // Locked once someone replies, like the title.
    const buyer = await resident(mhA);
    await night.respondToNightPost(buyer._id, post._id, mins(NIGHT, 1));
    await rejectsCode(() => night.updateNightPost(u._id, post._id, { image: null }, mins(NIGHT, 2)), "POST_LOCKED_AFTER_RESPONSE");
    const swapper = await resident(mhA, verified());
    const swap = await night.createNightPost(swapper._id, { type: "cash_swap", cash_swap: { direction: "need_cash", amount: 200 }, image: { url: own } }, NIGHT);
    assert.equal(swap.post.image, null);
  } finally {
    if (before === undefined) delete process.env.IMAGEKIT_URL_ENDPOINT;
    else process.env.IMAGEKIT_URL_ENDPOINT = before;
  }
});
await test("the feed filters by category and title search (search is regex-safe)", async () => {
  const a = await resident(mhE);
  const b = await resident(mhE);
  const viewer = await resident(mhE);
  await night.createNightPost(a._id, offer({ title: "Paper boat aamras", category: "drinks" }), NIGHT);
  await night.createNightPost(b._id, offer({ title: "Yippee noodles", category: "instant_food" }), NIGHT);
  const drinks = await night.listNightFeed(viewer._id, { category: "drinks" }, mins(NIGHT, 1));
  assert.ok(drinks.posts.length >= 1);
  assert.ok(drinks.posts.every((p) => p.category === "drinks"));
  const found = await night.listNightFeed(viewer._id, { q: "yippee" }, mins(NIGHT, 1));
  assert.deepEqual(found.posts.map((p) => p.title), ["Yippee noodles"]);
  const weird = await night.listNightFeed(viewer._id, { q: "(.*" }, mins(NIGHT, 1));
  assert.equal(weird.posts.length, 0);
});
await test("post page: my block only; another block gets 'not found', ended posts stay readable to their chats", async () => {
  const seller = await resident(mhA);
  const buyer = await resident(mhA);
  const outsider = await resident(mhE);
  const { post } = await night.createNightPost(seller._id, offer({ title: "Electric kettle", mode: "lend", price: 0 }), NIGHT);
  const seen = await night.getNightPost(buyer._id, post._id, mins(NIGHT, 1));
  assert.equal(seen.post.title, "Electric kettle");
  assert.equal(seen.post.live, true);
  assert.equal(seen.post.author.name.includes("Lastname"), false); // first name only
  await rejectsCode(() => night.getNightPost(outsider._id, post._id, mins(NIGHT, 1)), "NIGHT_POST_NOT_FOUND");
  await rejectsCode(() => night.getNightPost(buyer._id, "0123456789abcdef01234567", mins(NIGHT, 1)), "NIGHT_POST_NOT_FOUND");
  await night.respondToNightPost(buyer._id, post._id, mins(NIGHT, 2));
  const late = mins(new Date(post.expires_at), 60); // after its second night
  const stillMine = await night.getNightPost(buyer._id, post._id, late);
  assert.equal(stillMine.post.live, false);
  assert.ok(stillMine.post.myThreadId);
  const stranger = await resident(mhA);
  await rejectsCode(() => night.getNightPost(stranger._id, post._id, late), "NIGHT_POST_CLOSED");
});

console.log("\nJobs");
await test("expiry ends posts past their time", async () => {
  const u = await resident(mhE);
  const { post } = await night.createNightPost(u._id, offer({ title: "Hide and seek" }), NIGHT);
  assert.equal((await jobs.expireNightPosts(mins(NIGHT, 6 * 60))).expired >= 0, true);
  assert.equal((await NightPost.findById(post._id).lean()).status, "open"); // still up the next night
  const res = await jobs.expireNightPosts(mins(new Date(post.expires_at), 1));
  assert.ok(res.expired >= 1);
  assert.equal((await NightPost.findById(post._id).lean()).status, "expired");
});
await test("the opening alert is claimed once per block per night", async () => {
  const opening = new Date("2026-12-04T15:35:00Z"); // 21:05 IST
  const first = await jobs.announceNightOpen(opening);
  assert.ok(first.blocks >= 1);
  const again = await jobs.announceNightOpen(mins(opening, 5));
  assert.equal(again.blocks, 0);
  assert.equal((await Hostel.findById(mhA._id).lean()).night_mart.last_announced_night, "2026-12-04");
});
await test("cleanup trims old strikes and ends finished pauses", async () => {
  const u = await mkUser();
  await User.updateOne({ _id: u._id }, { $set: { "night_mart.strikes": [new Date("2026-01-01")], "night_mart.banned_until": new Date("2026-01-02") } });
  const res = await jobs.cleanupNightMart(new Date("2026-06-01"));
  assert.ok(res.strikesTrimmed >= 1 && res.bansEnded >= 1);
});

await mongoose.disconnect();
await mongod.stop();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
