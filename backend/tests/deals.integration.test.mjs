// Run: node tests/deals.integration.test.mjs
// Deal stage undo (revertDealStage), against a real in-memory MongoDB.
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server";

const B = new URL("../", import.meta.url).href;
process.env.IMAGEKIT_URL_ENDPOINT = "";
process.env.SECRET_KEY_ACCESS_TOKEN = "t";
process.env.SECRET_KEY_REFRESH_TOKEN = "t";

const mongod = await MongoMemoryServer.create();
const { default: mongoose } = await import(B + "node_modules/mongoose/index.js");
await mongoose.connect(mongod.getUri());

const { default: User } = await import(B + "src/models/User.model.js");
const { default: Product } = await import(B + "src/models/Product.model.js");
const { default: Campus } = await import(B + "src/models/Campus.model.js");
const { default: Conversation } = await import(B + "src/models/conversation.model.js");
const { default: Deal } = await import(B + "src/models/deal.model.js");
await Promise.all([Product.init(), User.init(), Conversation.init(), Deal.init()]);
const deals = await import(B + "src/services/deal.service.js");

let passed = 0;
let failed = 0;
const test = async (name, fn) => {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${name}\n    ${err.message}`);
  }
};

const campus = await Campus.create({ slug: "vit", name: "VIT", short_name: "VIT", is_active: true });
let n = 0;
const mkUser = () =>
  User.create({
    name: `U${++n}`, email: `u${n}@t.edu`, password: "password123", campus_id: campus._id,
    is_email_verified: true, status: "active", gender: "male",
  });
const seller = await mkUser();
const buyer = await mkUser();

const mkThread = async () => {
  const product = await Product.create({
    seller_id: seller._id, campus_id: campus._id, title: `Item ${++n}`, description: "Works perfectly, barely used.",
    category: "electronics", condition: "like_new", selling_price: 900, original_price: 1500,
    images: [{ url: "https://ik.imagekit.io/x/a.jpg", fileId: "f" }], status: "listed", payment_preference: "both",
    pickup_address_snapshot: { address_line: "Gate", city: "V" },
  });
  const conv = await Conversation.create({
    product_id: product._id, seller_id: seller._id, buyer_id: buyer._id,
    product_snapshot: { title: product.title, selling_price: product.selling_price },
  });
  return { product, id: String(conv._id) };
};
const S = String(seller._id);
const Bu = String(buyer._id);
const tomorrow = new Date(Date.now() + 864e5).toISOString();

console.log("\nDeal undo");
await test("each stage steps back exactly one stage", async () => {
  const { id } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  await deals.schedulePickup({ conversationId: id, userId: S, date: tomorrow, location: "Library" });
  await deals.confirmPayment({ conversationId: id, userId: S });

  let d = await deals.revertDealStage({ conversationId: id, userId: S });
  assert.equal(d.status, "pickup_scheduled");
  assert.equal(d.payment_confirmed?.is_confirmed, false);

  d = await deals.revertDealStage({ conversationId: id, userId: S });
  assert.equal(d.status, "deal_confirmed");
  assert.ok(!d.pickup?.scheduled_date, "pickup cleared");

  d = await deals.revertDealStage({ conversationId: id, userId: S });
  assert.equal(d.status, "negotiating");
  assert.ok(!d.reserved_at, "reservation released");
});
await test("releasing the reservation restores the real price in the chat list", async () => {
  const { id } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 700 });
  assert.equal((await Conversation.findById(id)).product_snapshot.selling_price, 700);
  await deals.revertDealStage({ conversationId: id, userId: S });
  assert.equal((await Conversation.findById(id)).product_snapshot.selling_price, 900);
});
await test("after release, the seller can confirm a different buyer", async () => {
  const { id, product } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  await deals.revertDealStage({ conversationId: id, userId: S });
  const other = await mkUser();
  const conv2 = await Conversation.create({
    product_id: product._id, seller_id: seller._id, buyer_id: other._id,
    product_snapshot: { title: product.title, selling_price: 900 },
  });
  const d = await deals.confirmDeal({ conversationId: String(conv2._id), userId: S, amount: 850 });
  assert.equal(d.status, "deal_confirmed");
});
await test("only the seller can undo", async () => {
  const { id } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  await assert.rejects(() => deals.revertDealStage({ conversationId: id, userId: Bu }), /seller/i);
});
await test("nothing to undo while negotiating", async () => {
  const { id } = await mkThread();
  await assert.rejects(() => deals.revertDealStage({ conversationId: id, userId: S }), /no step/i);
});
await test("completed deals are final", async () => {
  const { id } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  await deals.schedulePickup({ conversationId: id, userId: S, date: tomorrow, location: "Library" });
  await deals.confirmPayment({ conversationId: id, userId: S });
  await deals.confirmItemReceived({ conversationId: id, userId: Bu });
  await assert.rejects(() => deals.revertDealStage({ conversationId: id, userId: S }), /can't be undone/i);
});
await test("a completed deal records what sold, at what price (for price insights)", async () => {
  const { id } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  await deals.schedulePickup({ conversationId: id, userId: S, date: tomorrow, location: "Library" });
  await deals.confirmPayment({ conversationId: id, userId: S });
  await deals.confirmItemReceived({ conversationId: id, userId: Bu });
  const d = await Deal.findOne({ conversation_id: id }).lean();
  assert.equal(d.sale.category, "electronics");
  assert.equal(d.sale.condition, "like_new");
  assert.equal(d.sale.original_price, 1500);
  assert.equal(d.sale.sold_price, 800);
  assert.equal(String(d.sale.campus_id), String(campus._id));
  assert.equal(String(d.sale.seller_id), S);
});
await test("a first listing that sells (and is later purged) still counts as 'listed your first item'", async () => {
  const fresh = await mkUser();
  assert.equal((await User.findById(fresh._id).lean()).first_listed_at ?? null, null);
  const product = await Product.create({
    seller_id: fresh._id, campus_id: campus._id, title: "First ever", description: "Works perfectly, barely used.",
    category: "electronics", condition: "like_new", selling_price: 900, original_price: 1500,
    images: [{ url: "https://ik.imagekit.io/x/a.jpg", fileId: "f" }], status: "listed", payment_preference: "both",
    pickup_address_snapshot: { address_line: "Gate", city: "V" },
  });
  // Stamped by the save hook (fire-and-forget): give it a tick.
  await new Promise((r) => setTimeout(r, 100));
  const stamped = (await User.findById(fresh._id).lean()).first_listed_at;
  assert.ok(stamped, "first_listed_at set when the listing went live");
  // The listing sells and the cleanup job later hard-deletes it.
  await Product.deleteOne({ _id: product._id });
  const { computeAndAwardBadges } = await import(B + "src/services/badgeService.js");
  await computeAndAwardBadges(fresh._id);
  const after = await User.findById(fresh._id).lean();
  assert.ok(after.first_listed_at, "never cleared");
  assert.ok((after.gamification?.badges || []).some((b) => b.badge_id === "first_listing"), "first-listing badge kept");
});
await test("a draft alone doesn't count as listing your first item", async () => {
  const fresh = await mkUser();
  await Product.create({
    seller_id: fresh._id, campus_id: campus._id, title: "Just a draft", category: "electronics", status: "draft",
  });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal((await User.findById(fresh._id).lean()).first_listed_at ?? null, null);
});
await test("two simultaneous undos never skip two stages", async () => {
  const { id } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  await deals.schedulePickup({ conversationId: id, userId: S, date: tomorrow, location: "Library" });
  const results = await Promise.allSettled([
    deals.revertDealStage({ conversationId: id, userId: S, from: "pickup_scheduled" }),
    deals.revertDealStage({ conversationId: id, userId: S, from: "pickup_scheduled" }),
  ]);
  const final = await Deal.findOne({ conversation_id: id });
  // Either one wins and one is rejected (409), or they serialize; never negotiating.
  assert.notEqual(final.status, "negotiating", `final ${final.status} · ${results.map((r) => r.status).join(",")}`);
});

// Product.is_reserved is written fire-and-forget, so poll briefly.
const reservedFlag = async (productId, expected) => {
  const until = Date.now() + 2000;
  let value;
  while (Date.now() < until) {
    value = (await Product.findById(productId).select("is_reserved").lean())?.is_reserved;
    if (value === expected) return value;
    await new Promise((r) => setTimeout(r, 20));
  }
  return value;
};

console.log("\nReserved listings");
await test("confirming marks the listing reserved, undo releases it", async () => {
  const { id, product } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  assert.equal(await reservedFlag(product._id, true), true);
  await deals.revertDealStage({ conversationId: id, userId: S });
  assert.equal(await reservedFlag(product._id, false), false);
});
await test("cancelling the reserved deal releases the listing", async () => {
  const { id, product } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  assert.equal(await reservedFlag(product._id, true), true);
  await deals.cancelDeal({ conversationId: id, userId: Bu, reason: "changed my mind" });
  assert.equal(await reservedFlag(product._id, false), false);
});
await test("cancelling another buyer's negotiation keeps the reservation", async () => {
  const { id, product } = await mkThread();
  const other = await mkUser();
  const conv2 = await Conversation.create({
    product_id: product._id, seller_id: seller._id, buyer_id: other._id,
    product_snapshot: { title: product.title, selling_price: 900 },
  });
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  assert.equal(await reservedFlag(product._id, true), true);
  await deals.cancelDeal({ conversationId: String(conv2._id), userId: String(other._id) });
  await new Promise((r) => setTimeout(r, 150));
  assert.equal((await Product.findById(product._id).lean()).is_reserved, true);
});
await test("a completed sale leaves the listing sold and not reserved", async () => {
  const { id, product } = await mkThread();
  await deals.confirmDeal({ conversationId: id, userId: S, amount: 800 });
  await deals.schedulePickup({ conversationId: id, userId: S, date: tomorrow, location: "Library" });
  await deals.confirmPayment({ conversationId: id, userId: S });
  await deals.confirmItemReceived({ conversationId: id, userId: Bu });
  const p = await Product.findById(product._id).lean();
  assert.equal(p.status, "sold");
  assert.equal(await reservedFlag(product._id, false), false);
});
await test("feed and search rank reserved listings last; rails skip them", async () => {
  const productSvc = await import(B + "src/services/product.service.js");
  const c2 = await Campus.create({ slug: "rsv", name: "Reserved U", short_name: "RSV", is_active: true });
  const mk = (title, price, extra = {}) =>
    Product.create({
      seller_id: seller._id, campus_id: c2._id, title, description: "Works perfectly, barely used.",
      category: "electronics", condition: "like_new", selling_price: price, original_price: 5000,
      images: [{ url: "https://ik.imagekit.io/x/a.jpg", fileId: "f" }], status: "listed", payment_preference: "both",
      pickup_address_snapshot: { address_line: "Gate", city: "V" },
      is_boosted: true, boost_expires_at: new Date(Date.now() + 864e5), ...extra,
    });
  // Newest + cheapest is the reserved one, so it would lead every sort.
  const avail = await mk("Lamp available", 900);
  const reserved = await mk("Lamp reserved", 100, { is_reserved: true });
  // A listing saved before the field existed must rank as available.
  const legacy = await mk("Lamp legacy", 500);
  await Product.collection.updateOne({ _id: legacy._id }, { $unset: { is_reserved: "" } });

  for (const sort of ["recommended", "latest", "price_low", "price_high"]) {
    const { data } = await productSvc.getAllProducts({ sort }, c2._id);
    assert.equal(data.length, 3, sort);
    assert.equal(String(data.at(-1)._id), String(reserved._id), `feed ${sort}: reserved last`);
    assert.equal(data.at(-1).is_reserved, true, "flag sent to the card");
  }
  for (const sort of ["relevant", "latest", "price_low", "price_high"]) {
    const { products } = await productSvc.searchProducts({ q: "lamp", sort }, c2._id);
    assert.equal(products.length, 3, sort);
    assert.equal(String(products.at(-1)._id), String(reserved._id), `search ${sort}: reserved last`);
  }
  const boosted = await productSvc.getBoostedProducts(c2._id);
  assert.deepEqual(boosted.map((p) => String(p._id)).sort(), [String(avail._id), String(legacy._id)].sort());
  const trending = await productSvc.getTrendingProducts(8, c2._id);
  assert.ok(!trending.some((p) => String(p._id) === String(reserved._id)), "trending skips reserved");
});

await mongoose.disconnect();
await mongod.stop();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
