import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import ProwlPay, { ProwlPayError, verifyWebhookSignature } from "../index.js";
function mock(status = 200, body = { success: true, data: {} }) {
  const calls = [];
  const fetch = async (url, opts) => { calls.push({ url, opts });
    return { ok: status < 300, status, text: async () => JSON.stringify(body) }; };
  return { calls, fetch };
}
test("stkPush posts with bearer auth", async () => {
  const { calls, fetch } = mock();
  const pp = new ProwlPay({ apiKey: "pwp_live_x", fetch });
  await pp.payments.stkPush({ phone: "254712345678", amount: 500, reference: "ORDER-1" });
  assert.equal(calls[0].url, "https://api.prowlpay.co.ke/v1/stk-push");
  assert.equal(calls[0].opts.headers.Authorization, "Bearer pwp_live_x");
  assert.equal(JSON.parse(calls[0].opts.body).reference, "ORDER-1");
});
test("payout sends idempotency key", async () => {
  const { calls, fetch } = mock();
  const pp = new ProwlPay({ apiKey: "k", fetch });
  await pp.payouts.send({ phone: "254712345678", amount: 100 }, "pay-1");
  assert.equal(calls[0].opts.headers["Idempotency-Key"], "pay-1");
});
test("errors throw ProwlPayError with code", async () => {
  const { fetch } = mock(400, { success: false, message: "No channel", code: "PAYMENT_CHANNEL_REQUIRED" });
  const pp = new ProwlPay({ apiKey: "k", fetch });
  await assert.rejects(() => pp.payments.stkPush({}), (e) => e instanceof ProwlPayError && e.code === "PAYMENT_CHANNEL_REQUIRED");
});
test("webhook signature verifies", () => {
  const body = JSON.stringify({ event: "payment.success" });
  const sig = "sha256=" + createHmac("sha256", "whsec_test").update(body).digest("hex");
  assert.equal(verifyWebhookSignature(body, sig, "whsec_test"), true);
  assert.equal(verifyWebhookSignature(body, sig, "wrong"), false);
});
