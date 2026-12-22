import test from "node:test";
import assert from "node:assert/strict";
import {
  assertCaptured,
  assertProviderOrder,
  verifyHmac,
  razorpayRequest,
  RazorpayError,
} from "../src/lib/razorpay.server";
import { createHmac } from "node:crypto";
const local = { id: "local-order", total: 70800, razorpayOrderId: "order_123" };
const payment = {
  id: "pay_123",
  order_id: "order_123",
  amount: 70800,
  currency: "INR",
  status: "captured",
  captured: true,
  amount_refunded: 0,
};
test("checkout signature binds the saved provider order and payment", async () => {
  const secret = "test-secret";
  const signature = createHmac("sha256", secret)
    .update("order_123|pay_123")
    .digest("hex");
  assert.equal(await verifyHmac("order_123|pay_123", signature, secret), true);
  assert.equal(
    await verifyHmac("order_attacker|pay_123", signature, secret),
    false,
  );
  assert.equal(
    await verifyHmac("order_123|pay_other", signature, secret),
    false,
  );
  assert.equal(
    await verifyHmac("order_123|pay_123", "not-a-signature", secret),
    false,
  );
});
test("webhook verification requires the exact raw body", async () => {
  const raw = '{"event":"payment.captured"}';
  const sig = createHmac("sha256", "webhook-secret").update(raw).digest("hex");
  assert.equal(await verifyHmac(raw, sig, "webhook-secret"), true);
  assert.equal(await verifyHmac(raw + " ", sig, "webhook-secret"), false);
  assert.equal(await verifyHmac(raw, sig, "api-secret"), false);
});
test("only captured, matching, unrefunded INR payments can fulfil", () => {
  assert.equal(assertCaptured(payment, local), true);
  assert.equal(
    assertCaptured(
      { ...payment, status: "authorized", captured: false },
      local,
    ),
    false,
  );
  assert.equal(
    assertCaptured({ ...payment, amount_refunded: 100 }, local),
    false,
  );
  for (const patch of [
    { amount: 1 },
    { currency: "USD" },
    { order_id: "order_other" },
  ])
    assert.throws(() => assertCaptured({ ...payment, ...patch }, local));
});
test("provider order must match receipt, amount, currency and saved identity", () => {
  const order = {
    id: "order_123",
    entity: "order" as const,
    amount: 70800,
    amount_paid: 0,
    amount_due: 70800,
    currency: "INR",
    receipt: "local-order",
    status: "created",
    notes: { store_order_id: "local-order" },
  };
  assert.doesNotThrow(() => assertProviderOrder(order, local));
  for (const patch of [
    { amount: 100 },
    { currency: "USD" },
    { receipt: "other" },
    { notes: { store_order_id: "other" } },
    { status: "surprise" },
  ])
    assert.throws(() => assertProviderOrder({ ...order, ...patch }, local));
});
test("payment requests classify provider refusal and uncertain mutations without retries", async () => {
  process.env.RAZORPAY_MODE = "test";
  process.env.RAZORPAY_KEY_ID = "rzp_test_fixture";
  process.env.RAZORPAY_KEY_SECRET = "fixture-secret";
  const old = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      return new Response("{}", { status: 500 });
    };
    await assert.rejects(
      () => razorpayRequest("/orders", { amount: 100 }),
      (e) => e instanceof RazorpayError && e.uncertain,
    );
    assert.equal(calls, 1);
    globalThis.fetch = async () => new Response("{}", { status: 400 });
    await assert.rejects(
      () => razorpayRequest("/orders", { amount: 100 }),
      (e) => e instanceof RazorpayError && !e.uncertain,
    );
    globalThis.fetch = async () => {
      throw new Error("network includes secret");
    };
    await assert.rejects(
      () => razorpayRequest("/orders", { amount: 100 }),
      (e) =>
        e instanceof RazorpayError &&
        e.uncertain &&
        !e.message.includes("secret"),
    );
    await assert.rejects(() => razorpayRequest("/../invalid", { amount: 100 }));
  } finally {
    globalThis.fetch = old;
    delete process.env.RAZORPAY_MODE;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
  }
});
