import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { onRequestPost } from "../functions/api/webhooks/papi.js";

const secret = "pwhsec_" + "b".repeat(64);
const envConfig = {
  PAPI_SANDBOX_ONLY: "true",
  PAPI_SANDBOX_API_KEY: "papi-sandbox-key-for-tests",
  PAPI_SANDBOX_SIGNING_SECRET: secret
};
const reference = "AN-11111111-1111-4111-8111-111111111111";
const paymentReference = "papi-payment-ref-0001";
const notificationToken = "papi-notification-token-0001";

function callback(overrides = {}) {
  return {
    paymentStatus: "PENDING",
    paymentMethod: "MVOLA",
    currency: "MGA",
    amount: 12000,
    fee: 500,
    merchantPaymentReference: reference,
    paymentReference,
    notificationToken,
    ...overrides
  };
}
function signature(rawBody, timestamp = Math.floor(Date.now() / 1000)) {
  const digest = createHmac("sha256", secret).update(String(timestamp) + ".").update(rawBody).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}
function makeDB({ purchaseStatus = "pending" } = {}) {
  const state = { batches: [], statements: [], purchaseStatus, attemptStatus: "pending" };
  const DB = {
    state,
    prepare(sql) {
      let args = [];
      return {
        sql,
        args,
        bind(...values) { args = values; this.args = values; return this; },
        async first() {
          if (sql.includes("FROM papi_payment_attempts")) return {
            id: "attempt-1",
            purchase_id: "purchase-1",
            buyer_user_id: "buyer-1",
            merchant_reference: reference,
            idempotency_key: "papi-idempotency-1",
            provider: "MVOLA",
            amount_mga: 12000,
            notification_token: notificationToken,
            is_test_mode: 1,
            status: state.attemptStatus,
            ...(state.attemptStatus === "paid" ? {
              payment_status: "SUCCESS", payment_method: "MVOLA",
              papi_payment_reference: paymentReference, provider_fee_mga: 500
            } : {})
          };
          if (sql.includes("SELECT status FROM purchases")) return { status: state.purchaseStatus };
          if (sql.includes("FROM purchases p")) return {
            id: "purchase-1", status: "pending",
            grossAmount: 12000, discountAmount: 0, netPaidAmount: 12000, providerFee: 500,
            sellerUserId: "admin-1", sellerRole: "admin",
            affiliateUserId: null, adminUserId: "admin-1"
          };
          if (sql.includes("FROM wallet_accounts wa JOIN users")) return { id: "clearing-wallet", status: "frozen" };
          if (sql.includes("SELECT id, status FROM wallet_accounts")) return null;
          return null;
        }
      };
    },
    async batch(statements) {
      state.batches.push(statements);
      state.statements.push(...statements);
      const batchSql = statements.map(statement => statement.sql).join("\\n");
      if (batchSql.includes("UPDATE papi_payment_attempts") && batchSql.includes("SET status = 'paid'")) {
        state.attemptStatus = "paid";
      } else if (batchSql.includes("UPDATE papi_payment_attempts")) {
        state.attemptStatus = "pending";
      }
      if (batchSql.includes("UPDATE purchases") && batchSql.includes("SET status = 'paid'")) {
        state.purchaseStatus = "paid";
      }
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return DB;
}

async function invoke({
  payload = callback(),
  env = envConfig,
  db = makeDB(),
  signed = true,
  timestamp = Math.floor(Date.now() / 1000),
  statusData = {},
  contentType = "application/json"
} = {}) {
  const rawBody = new TextEncoder().encode(JSON.stringify(payload));
  const headers = {
    "content-type": contentType,
    ...(signed ? { "x-papi-signature": signature(rawBody, timestamp) } : {})
  };
  const request = new Request("https://marketplace.test/api/webhooks/papi", {
    method: "POST", headers, body: rawBody
  });
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({
      data: {
        merchantPaymentReference: reference,
        notificationToken,
        amount: payload.amount,
        fee: statusData.fee,
        currency: "MGA",
        isTestMode: statusData.isTestMode ?? true,
        linkStatus: statusData.linkStatus ?? (payload.paymentStatus === "SUCCESS" ? "PAID" : "ACTIVE"),
        paymentStatus: statusData.paymentStatus ?? payload.paymentStatus,
        paymentMethod: statusData.paymentMethod ?? payload.paymentMethod,
        papiPaymentReference: statusData.papiPaymentReference ?? paymentReference,
        paymentLink: "https://payment-form.papi.mg/test-shop/payments/token",
        linkExpirationDateTime: Date.now() + 3600000
      }
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await onRequestPost({ request, env: { DB: db, ...env } });
    return { response, db, calls };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("Papi webhook is disabled without the separate sandbox application credentials", async () => {
  const { response, calls, db } = await invoke({ env: { PAPI_SANDBOX_ONLY: "true" } });
  assert.equal(response.status, 503);
  assert.equal(calls.length, 0);
  assert.equal(db.state.batches.length, 0);
});

test("Papi webhook rejects wrong content type and unsigned or stale requests before status lookup", async () => {
  const noSignature = await invoke({ signed: false });
  assert.equal(noSignature.response.status, 401);
  assert.equal(noSignature.calls.length, 0);
  const stale = await invoke({ timestamp: Math.floor(Date.now() / 1000) - 301 });
  assert.equal(stale.response.status, 401);
  assert.equal(stale.calls.length, 0);
  const badContent = await invoke({ contentType: "text/plain" });
  assert.equal(badContent.response.status, 415);
  assert.equal(badContent.calls.length, 0);
});

test("Papi webhook rejects malformed notification fields and oversized bodies", async () => {
  const badProvider = await invoke({ payload: callback({ paymentMethod: "UNLISTED" }) });
  assert.equal(badProvider.response.status, 422);
  assert.equal(badProvider.calls.length, 0);
  const badAmount = await invoke({ payload: callback({ amount: 12000.5 }) });
  assert.equal(badAmount.response.status, 422);
  assert.equal(badAmount.calls.length, 0);

  const raw = "x".repeat(9000);
  const request = new Request("https://marketplace.test/api/webhooks/papi", {
    method: "POST",
    headers: { "content-type": "application/json", "x-papi-signature": signature(new TextEncoder().encode(raw)) },
    body: raw
  });
  const response = await onRequestPost({ request, env: { DB: makeDB(), ...envConfig } });
  assert.equal(response.status, 413);
});

test("Papi webhook rejects production-shop read-back and mismatched callback identity", async () => {
  const liveShop = await invoke({ payload: callback({ paymentStatus: "SUCCESS" }), statusData: { isTestMode: false } });
  assert.equal(liveShop.response.status, 409);
  assert.equal(liveShop.db.state.batches.length, 0);
  const wrongPapiReference = await invoke({ payload: callback({ paymentReference: "different-payment-ref" }) });
  assert.equal(wrongPapiReference.response.status, 409);
  assert.equal(wrongPapiReference.db.state.batches.length, 0);
});

test("Papi PENDING callback is recorded but never marks purchase paid", async () => {
  const { response, db } = await invoke({ payload: callback({ paymentStatus: "PENDING" }) });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, "pending");
  assert.equal(db.state.purchaseStatus, "pending");
  assert.equal(db.state.attemptStatus, "pending");
  assert.equal(db.state.purchaseStatus, "pending");
  assert.equal(db.state.statements.some(statement => statement.sql.includes("UPDATE purchases")), false);
});

test("Papi SUCCESS callback requires successful read-back and posts purchase plus commissions atomically", async () => {
  const db = makeDB();
  const { response } = await invoke({ db, payload: callback({ paymentStatus: "SUCCESS" }) });
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  assert.equal(body.status, "paid");
  assert.equal(body.test, true);
  assert.equal(db.state.purchaseStatus, "paid");
  const sql = db.state.statements.map(statement => statement.sql).join("\n");
  assert.match(sql, /UPDATE papi_payment_attempts/);
  assert.match(sql, /UPDATE purchases/);
  assert.match(sql, /INSERT INTO payment_events/);
  assert.ok(sql.includes("SELECT ?, 'papi', ?, ?, 'SUCCESS'"));
  assert.ok(sql.includes("status = 'paid' AND paid_at = ?"));
  assert.ok(sql.includes("notification_token = ?"));
  assert.match(sql, /purchase_commission/);
  assert.match(sql, /papi_sandbox_payment_confirmed/);
});

test("Papi SUCCESS is not processed unless read-back also says PAID and SUCCESS", async () => {
  const db = makeDB();
  const { response } = await invoke({
    db,
    payload: callback({ paymentStatus: "SUCCESS" }),
    statusData: { linkStatus: "ACTIVE", paymentStatus: "SUCCESS" }
  });
  assert.equal(response.status, 409);
  assert.equal(db.state.batches.length, 0);
});

test("a repeated Papi SUCCESS callback cannot post commissions twice", async () => {
  const db = makeDB({ purchaseStatus: "paid" });
  db.state.attemptStatus = "paid";
  const { response } = await invoke({ db, payload: callback({ paymentStatus: "SUCCESS" }) });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, "paid");
  assert.equal(body.duplicate, true);
  assert.equal(db.state.batches.length, 0);
});

test("Papi rejects a signed fee inconsistent with provider read-back before posting", async () => {
  for (const fee of [0, 501, "500"]) {
    const db = makeDB();
    const { response } = await invoke({
      db, payload: callback({ paymentStatus: "SUCCESS" }), statusData: { fee }
    });
    assert.equal(response.status, 409);
    assert.equal(db.state.purchaseStatus, "pending");
    assert.equal(db.state.statements.length, 0);
  }
});


test("a signed callback conflicting with an already settled payment is not a duplicate", async () => {
  for (const mismatch of [
    { paymentReference: "papi-payment-ref-0002" },
    { fee: 501 },
    { paymentStatus: "PENDING" },
    { paymentStatus: "FAILED" }
  ]) {
    const db = makeDB({ purchaseStatus: "paid" });
    db.state.attemptStatus = "paid";
    const { response, calls } = await invoke({
      db, payload: callback({ paymentStatus: "SUCCESS", ...mismatch })
    });
    assert.equal(response.status, 409);
    assert.equal(calls.length, 0);
    assert.equal(db.state.batches.length, 0);
  }
});

test("a competing settlement must match the signed reference and fee before acknowledgement", async () => {
  for (const fee of [500, 501]) {
    const db = makeDB({ purchaseStatus: "paid" });
    const original = db.prepare.bind(db);
    db.prepare = sql => {
      const statement = original(sql);
      if (sql.includes("FROM papi_payment_attempts") && !sql.includes("JOIN purchases")) {
        statement.first = async () => ({
          status: "paid", payment_status: "SUCCESS", payment_method: "MVOLA",
          papi_payment_reference: paymentReference, provider_fee_mga: 500
        });
      }
      return statement;
    };
    const { response } = await invoke({ db, payload: callback({ paymentStatus: "SUCCESS", fee }) });
    assert.equal(response.status, fee === 500 ? 200 : 409);
    assert.equal(db.state.batches.length, 0);
  }
});

for (const [label, value] of [
  ["array", [reference]], ["misplaced separators", "AN-" + "-".repeat(36)],
  ["wrong UUID version", reference.replace("-4111-", "-1111-")],
  ["wrong UUID variant", reference.replace("-8111-", "-7111-")]
]) {
  test("signed webhook refuses invalid merchant reference before D1: " + label, async () => {
    let reads = 0;
    const db = { prepare() { reads++; throw new Error("unexpected read"); } };
    const result = await invoke({ payload: callback({merchantPaymentReference:value}), db });
    assert.equal(reads, 0);
    assert.equal(result.response.status, 422);
    assert.equal(result.calls.length, 0);
  });
}
