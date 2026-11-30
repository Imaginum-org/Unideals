// Run: npm run test:payments
// Plan checkout end to end against a real (in-memory) MongoDB with the
// backend's own services. Razorpay is stubbed at the SDK boundary; the
// signature check, amount cross-check, activation and webhooks are real.
//
// Core promise: upgrading Pro -> Pro+ costs only the difference, so the
// total ever paid equals buying Pro+ directly.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";

const B = new URL("../", import.meta.url).href;
process.env.IMAGEKIT_URL_ENDPOINT = "";
process.env.SECRET_KEY_ACCESS_TOKEN = "t";
process.env.SECRET_KEY_REFRESH_TOKEN = "t";
process.env.RAZORPAY_KEY_ID = "rzp_test_key";
process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret";

const mongod = await MongoMemoryServer.create();
const { default: mongoose } = await import(B + "node_modules/mongoose/index.js");
await mongoose.connect(mongod.getUri());

const { default: User } = await import(B + "src/models/User.model.js");
const { default: Campus } = await import(B + "src/models/Campus.model.js");
const { default: Payment } = await import(B + "src/models/Payment.model.js");
const { default: Subscription } = await import(B + "src/models/Subscription.model.js");
await Promise.all([User.init(), Payment.init(), Subscription.init()]);

const paymentSvc = await import(B + "src/services/payment.service.js");
const subSvc = await import(B + "src/services/subscription.service.js");
const paymentCtl = await import(B + "src/controllers/payment.controller.js");
const { getRazorpay } = await import(B + "src/utils/razorpay.js");

// ── Razorpay stub: orders are "paid" once a payment id points at them ──
const rzp = getRazorpay();
const rzpOrders = new Map();
const rzpPayments = new Map(); // paymentId -> orderId
let seq = 0;
rzp.orders.create = async ({ amount, currency }) => {
  const order = { id: `order_${++seq}`, amount, currency, status: "created" };
  rzpOrders.set(order.id, order);
  return order;
};
rzp.orders.fetch = async (id) => {
  const order = rzpOrders.get(id);
  const paid = [...rzpPayments.values()].includes(id);
  return { ...order, status: paid ? "paid" : order.status };
};
rzp.payments.fetch = async (id) => ({ id, order_id: rzpPayments.get(id), status: "captured" });

let passed = 0;
let failed = 0;
const test = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log("  PASS", name);
  } catch (err) {
    failed += 1;
    console.log("  FAIL", name, "\n       ", err?.message);
  }
};

// ── fixtures ───────────────────────────────────────────────────────────
const campus = await Campus.create({ slug: "vit-vellore", name: "VIT Vellore", short_name: "VIT", is_active: true });
let n = 0;
const mkUser = (extra = {}) =>
  User.create({
    name: `Buyer ${++n}`,
    email: `buyer${n}@test.edu`,
    password: "password123",
    subscription: "base_user",
    campus_id: campus._id,
    is_email_verified: true,
    status: "active",
    gender: "male",
    ...extra,
  });
const fresh = (u) => User.findById(u._id).lean();

// Full checkout: server order -> (stubbed) Razorpay payment -> server verify.
const buy = async (u, plan) => {
  const order = await paymentSvc.createOrder({ plan, user: await fresh(u) });
  const paymentId = `pay_${++seq}`;
  rzpPayments.set(paymentId, order.orderId);
  const signature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${order.orderId}|${paymentId}`)
    .digest("hex");
  await paymentSvc.verifyPayment({ orderId: order.orderId, paymentId, signature, user: await fresh(u) });
  const doc = await Payment.findOne({ razorpay_order_id: order.orderId }).lean();
  return { order, paymentId, doc };
};
const totalPaid = async (u) =>
  (await Payment.find({ user_id: u._id, status: "verified" }).lean()).reduce((s, p) => s + p.amount, 0);
const tierOf = async (u) => (await fresh(u)).subscription;

console.log("\nFirst purchases (no credit)");
await test("Free user is quoted full prices: Pro ₹99, Pro+ ₹199", async () => {
  const u = await mkUser();
  const p = await paymentSvc.getPricingForViewer(await fresh(u));
  assert.deepEqual(
    [p.plans.pro.payable, p.plans.pro.credit, p.plans.pro_plus.payable, p.plans.pro_plus.credit],
    [99, 0, 199, 0],
  );
  assert.equal(p.plans.pro_plus.upgradeFrom, null);
});
await test("Guests get list prices", async () => {
  const p = await paymentSvc.getPricingForViewer(null);
  assert.equal(p.plans.pro.payable, 99);
  assert.equal(p.plans.pro_plus.payable, 199);
});
await test("Free -> Pro+ directly charges ₹199", async () => {
  const u = await mkUser();
  const { order, doc } = await buy(u, "pro_plus");
  assert.equal(order.amount, 19900);
  assert.equal(doc.upgrade_credit, 0);
  assert.equal(await tierOf(u), "pro_plus");
  assert.equal(await totalPaid(u), 19900);
});

console.log("\nUpgrade Pro -> Pro+ (the bug)");
await test("Pro -> Pro+ charges ₹100 and the total equals a direct Pro+ buy (₹199)", async () => {
  const u = await mkUser();
  const pro = await buy(u, "pro");
  assert.equal(pro.order.amount, 9900);
  assert.equal(await tierOf(u), "pro");

  const quote = await paymentSvc.getPricingForViewer(await fresh(u));
  assert.equal(quote.plans.pro_plus.amount, 199, "plan price itself is unchanged");
  assert.equal(quote.plans.pro_plus.payable, 100);
  assert.equal(quote.plans.pro_plus.credit, 99);
  assert.equal(quote.plans.pro_plus.upgradeFrom, "pro");
  assert.equal(quote.plans.pro.credit, 0, "no credit on the plan they already hold");

  const up = await buy(u, "pro_plus");
  assert.equal(up.order.amount, 10000);
  assert.equal(up.order.upgradeFrom, "pro");
  assert.equal(up.order.credit, 9900);
  assert.equal(up.doc.upgrade_credit, 9900);
  assert.equal(up.doc.upgrade_from_tier, "pro");
  assert.equal(String(up.doc.upgrade_from_payment_id), String(pro.doc._id));
  assert.equal(await tierOf(u), "pro_plus");
  assert.equal(await totalPaid(u), 19900);

  const sub = await Subscription.findOne({ user_id: u._id }).lean();
  assert.equal(String(sub.last_payment_id), String(up.doc._id));
});
await test("Girls Founder: Pro ₹79 -> Pro+ ₹159 charges ₹80 (total ₹159)", async () => {
  const u = await mkUser({ gender: "female" });
  const pro = await buy(u, "pro");
  assert.equal(pro.order.amount, 7900);
  const up = await buy(u, "pro_plus");
  assert.equal(up.order.amount, 8000);
  assert.equal(await totalPaid(u), 15900);
});
await test("Billing history exposes the upgrade credit for the receipt", async () => {
  const u = await mkUser();
  await buy(u, "pro");
  await buy(u, "pro_plus");
  const billing = await subSvc.getMySubscription(await fresh(u));
  const row = billing.payments.find((p) => p.plan === "pro_plus");
  assert.equal(row.amount, 10000);
  assert.equal(row.upgrade_credit, 9900);
  assert.equal(row.upgrade_from_tier, "pro");
});
await test("GET /plans controller returns resolved data with the credit", async () => {
  const u = await mkUser();
  await buy(u, "pro");
  let body;
  const res = { status: () => res, json: (b) => { body = b; return res; } };
  await paymentCtl.getPlanPricing({ user: await fresh(u) }, res);
  assert.equal(body.success, true);
  assert.equal(body.data.plans.pro_plus.payable, 100);
});
await test("Webhook payment.captured on an upgrade order activates Pro+", async () => {
  const u = await mkUser();
  await buy(u, "pro");
  const order = await paymentSvc.createOrder({ plan: "pro_plus", user: await fresh(u) });
  const res = await paymentSvc.handleWebhookEvent({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_hook_1", order_id: order.orderId, amount: order.amount, currency: "INR" } } },
  });
  assert.equal(res.handled, true);
  assert.equal(await tierOf(u), "pro_plus");
  assert.equal(await totalPaid(u), 19900);
});

console.log("\nGuards");
await test("Pro+ users cannot buy Pro or Pro+ again", async () => {
  const u = await mkUser();
  await buy(u, "pro");
  await buy(u, "pro_plus");
  for (const plan of ["pro", "pro_plus"]) {
    await assert.rejects(paymentSvc.createOrder({ plan, user: await fresh(u) }), (e) => e.code === "ALREADY_SUBSCRIBED");
  }
});
await test("Retrying an upgrade reuses the same pending ₹100 order", async () => {
  const u = await mkUser();
  await buy(u, "pro");
  const a = await paymentSvc.createOrder({ plan: "pro_plus", user: await fresh(u) });
  const b = await paymentSvc.createOrder({ plan: "pro_plus", user: await fresh(u) });
  assert.equal(b.reused, true);
  assert.equal(b.orderId, a.orderId);
  assert.equal(b.amount, 10000);
  assert.equal(b.credit, 9900);
});
await test("A ₹199 Pro+ order opened while on Free is not reused after buying Pro", async () => {
  const u = await mkUser();
  const stale = await paymentSvc.createOrder({ plan: "pro_plus", user: await fresh(u) });
  assert.equal(stale.amount, 19900);
  await buy(u, "pro");
  const up = await paymentSvc.createOrder({ plan: "pro_plus", user: await fresh(u) });
  assert.notEqual(up.orderId, stale.orderId);
  assert.equal(up.amount, 10000);
});
await test("Pro without a payment (reward/admin grant) gets no credit", async () => {
  const u = await mkUser({ subscription: "pro" });
  const quote = await paymentSvc.getPricingForViewer(await fresh(u));
  assert.equal(quote.plans.pro_plus.payable, 199);
  const order = await paymentSvc.createOrder({ plan: "pro_plus", user: await fresh(u) });
  assert.equal(order.amount, 19900);
});
await test("An expired time-limited Pro gives no credit", async () => {
  const u = await mkUser();
  const { doc } = await buy(u, "pro");
  await Subscription.updateOne(
    { user_id: u._id },
    { $set: { is_lifetime: false, started_at: new Date(Date.now() - 200 * 864e5), expires_at: new Date(Date.now() - 864e5) } },
  );
  assert.equal(doc.status, "verified");
  const credit = await subSvc.getUpgradeCredit(await fresh(u));
  assert.equal(credit.creditInPaise, 0);
});
await test("A half-used semester Pro credits half, in whole rupees", async () => {
  const u = await mkUser();
  await buy(u, "pro");
  const now = new Date();
  await Subscription.updateOne(
    { user_id: u._id },
    { $set: { is_lifetime: false, started_at: new Date(now - 90 * 864e5), expires_at: new Date(+now + 90 * 864e5) } },
  );
  const credit = await subSvc.getUpgradeCredit(await fresh(u), now);
  assert.equal(credit.creditInPaise, 4900); // ₹49.50 rounded down to ₹49
});
await test("An upgrade never charges below Razorpay's ₹1 minimum", async () => {
  const u = await mkUser();
  const { doc } = await buy(u, "pro");
  await Payment.updateOne({ _id: doc._id }, { $set: { amount: 25000 } }); // e.g. an old, higher Pro price
  const order = await paymentSvc.createOrder({ plan: "pro_plus", user: await fresh(u) });
  assert.equal(order.amount, 100);
});
await test("A refunded Pro payment gives no credit", async () => {
  const u = await mkUser();
  const { doc } = await buy(u, "pro");
  await Payment.updateOne({ _id: doc._id }, { $set: { status: "refunded" } });
  const credit = await subSvc.getUpgradeCredit(await fresh(u));
  assert.equal(credit.creditInPaise, 0);
});

console.log("\nRefunds and chargebacks after an upgrade");
const refund = (paymentId, amount) =>
  paymentSvc.handleWebhookEvent({
    event: "refund.processed",
    payload: { refund: { entity: { id: `rfnd_${++seq}`, payment_id: paymentId, amount } } },
  });
await test("Refunding the ₹100 upgrade steps back to Pro (Pro is still paid for)", async () => {
  const u = await mkUser();
  const pro = await buy(u, "pro");
  const up = await buy(u, "pro_plus");
  await refund(up.paymentId, 10000);
  assert.equal(await tierOf(u), "pro");
  const sub = await Subscription.findOne({ user_id: u._id }).lean();
  assert.equal(sub.tier, "pro");
  assert.equal(sub.status, "active");
  assert.equal(String(sub.last_payment_id), String(pro.doc._id));
  // ...and upgrading again is quoted at the difference once more.
  const quote = await paymentSvc.getPricingForViewer(await fresh(u));
  assert.equal(quote.plans.pro_plus.payable, 100);
});
await test("Charging back the credited Pro payment drops the user to Free", async () => {
  const u = await mkUser();
  const pro = await buy(u, "pro");
  await buy(u, "pro_plus");
  await paymentSvc.handleWebhookEvent({
    event: "payment.dispute.lost",
    payload: { payment: { entity: { id: pro.paymentId, order_id: pro.order.orderId } } },
  });
  assert.equal(await tierOf(u), "base_user");
});
await test("A partial refund of the upgrade keeps Pro+", async () => {
  const u = await mkUser();
  await buy(u, "pro");
  const up = await buy(u, "pro_plus");
  const res = await refund(up.paymentId, 5000);
  assert.equal(res.partial, true);
  assert.equal(await tierOf(u), "pro_plus");
});
await test("Older full-price purchases keep the previous refund rules", async () => {
  // Pro (₹99) then Pro+ at full price, as before this fix: no upgrade link.
  const u = await mkUser();
  const pro = await buy(u, "pro");
  const plus = await buy(u, "pro_plus");
  await Payment.updateOne(
    { _id: plus.doc._id },
    { $set: { amount: 19900, upgrade_credit: 0, upgrade_from_tier: null, upgrade_from_payment_id: null } },
  );
  await refund(pro.paymentId, 9900);
  assert.equal(await tierOf(u), "pro_plus", "refunding the old Pro leaves Pro+ alone");
  await refund(plus.paymentId, 19900);
  assert.equal(await tierOf(u), "base_user");
});
await test("Refunding a plain Pro purchase drops to Free", async () => {
  const u = await mkUser();
  const pro = await buy(u, "pro");
  await refund(pro.paymentId, 9900);
  assert.equal(await tierOf(u), "base_user");
});

console.log(`\n${passed} passed, ${failed} failed`);
await mongoose.disconnect();
await mongod.stop();
process.exit(failed ? 1 : 0);
