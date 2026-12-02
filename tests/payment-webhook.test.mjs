import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { onRequestPost } from "../functions/api/webhooks/payments/[provider].js";

const secret = "test-webhook-secret-with-at-least-32-characters";
const now = Math.floor(Date.now() / 1000);
const event = {
  eventId: "evt-2026-0001",
  eventType: "payment.succeeded",
  merchantReference: `AN-${"A".repeat(32)}`,
  amountMGA: 25000,
  currency: "MGA",
  providerTransactionId: "provider-tx-123"
};
function signedRequest(payload = event, { timestamp = now, signatureSecret = secret, signatureOverride } = {}) {
  const raw = JSON.stringify(payload);
  const signature = signatureOverride || createHmac("sha256", signatureSecret).update(`${timestamp}.${raw}`).digest("hex");
  return new Request("https://marketplace.test/api/webhooks/payments/mvola", {
    method: "POST", headers: { "content-type": "application/json", "x-marketplace-timestamp": String(timestamp), "x-marketplace-signature": `v1=${signature}` }, body: raw
  });
}
function makeDb({ previous = null, attempt = { id: "attempt-1", purchaseId: "purchase-1", amountMGA: 25000, status: "pending", expiresAt: new Date(Date.now()+60000).toISOString() }, purchaseStatus = "paid" } = {}) {
  const statements = [];
  return {
    statements,
    prepare(sql) { return { sql, args: [], bind(...args) { this.args = args; return this; }, async first() {
      if (sql.includes("FROM payment_events")) return previous;
      if (sql.includes("provider_transaction_id = ?")) return null;
      if (sql.includes("FROM payment_attempts")) return attempt;
      if (sql.includes("FROM purchases")) return { status: purchaseStatus };
      return null;
    } }; },
    async batch(items) { statements.push(...items); return items.map(() => ({ meta: { changes: 1 } })); }
  };
}
const env = DB => ({ DB, PAYMENT_WEBHOOK_SECRET_MVOLA: secret });

test("rejects invalid HMAC signature", async () => {
  const response = await onRequestPost({ request: signedRequest(event, { signatureSecret: "wrong-secret-that-is-long-enough-to-test" }), env: env(makeDb()), params: { provider: "mvola" } });
  assert.equal(response.status, 401);
});

test("rejects stale webhook timestamps", async () => {
  const response = await onRequestPost({ request: signedRequest(event, { timestamp: now - 900 }), env: env(makeDb()), params: { provider: "mvola" } });
  assert.equal(response.status, 401);
});

test("rejects an unsupported provider and malformed amount", async () => {
  const unsupported = await onRequestPost({ request: signedRequest(), env: env(makeDb()), params: { provider: "unknown" } });
  assert.equal(unsupported.status, 404);
  const bad = { ...event, amountMGA: 25.5 };
  const response = await onRequestPost({ request: signedRequest(bad), env: env(makeDb()), params: { provider: "mvola" } });
  assert.equal(response.status, 400);
});

test("rejects payment amount mismatch without database writes", async () => {
  const DB = makeDb();
  const response = await onRequestPost({ request: signedRequest({ ...event, amountMGA: 1000 }), env: env(DB), params: { provider: "mvola" } });
  assert.equal(response.status, 409);
  assert.equal(DB.statements.length, 0);
});

test("valid signed payment confirms only the matching pending attempt and purchase", async () => {
  const DB = makeDb();
  const response = await onRequestPost({ request: signedRequest(), env: env(DB), params: { provider: "mvola" } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { received: true, purchaseId: "purchase-1", paymentStatus: "paid" });
  assert.equal(DB.statements.length, 4);
  assert.match(DB.statements[0].sql, /ON CONFLICT\(provider, provider_event_id\) DO NOTHING/);
  assert.match(DB.statements[1].sql, /status = 'pending'/);
  assert.match(DB.statements[2].sql, /status = 'pending'/);
  assert.match(DB.statements[3].sql, /processing_status = 'pending'/);
});

test("returns idempotent success for a previously processed identical event", async () => {
  const raw = JSON.stringify(event);
  const { createHash } = await import("node:crypto");
  const digest = createHash("sha256").update(raw).digest("hex");
  const DB = makeDb({ previous: { payload_sha256: digest, processing_status: "processed" } });
  const response = await onRequestPost({ request: signedRequest(), env: env(DB), params: { provider: "mvola" } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { received: true, duplicate: true });
  assert.equal(DB.statements.length, 0);
});

test("rejects reuse of an event ID with a different signed payload", async () => {
  const { createHash } = await import("node:crypto");
  const DB = makeDb({ previous: { payload_sha256: createHash("sha256").update("different body").digest("hex"), processing_status: "processed" } });
  const response = await onRequestPost({ request: signedRequest(), env: env(DB), params: { provider: "mvola" } });
  assert.equal(response.status, 409);
});
