import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/papi/status.js";

const clientId = "marketplace-papi-status-test.apps.googleusercontent.com";
const purchaseId = "11111111-1111-4111-8111-111111111111";
const reference = "AN-" + purchaseId;
const attempt = {
  id: "attempt-papi-1",
  purchase_id: purchaseId,
  buyer_user_id: "buyer-1",
  merchant_reference: reference,
  idempotency_key: "papi-status-key-001",
  provider: "MVOLA",
  amount_mga: 12000,
  currency: "MGA",
  payment_link: "https://payment-form.papi.mg/sandbox-shop/payments/token",
  notification_token: "papi-notification-token-001",
  papi_payment_reference: null,
  payment_method: null,
  payment_status: null,
  provider_fee_mga: 0,
  status: "pending",
  is_test_mode: 1,
  expires_at: "2026-12-08T15:00:00.000Z"
};
const secret = "pwhsec_" + "c".repeat(64);
const envConfig = {
  PAPI_SANDBOX_ONLY: "true",
  PAPI_SANDBOX_API_KEY: "papi-sandbox-key-for-tests",
  PAPI_SANDBOX_SIGNING_SECRET: secret
};
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "papi-status-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = encode({ alg: "RS256", typ: "JWT", kid: "papi-status-key" }) + "." + encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "buyer-subject",
    email: "buyer@example.test", email_verified: true, iat: now, exp: now + 3600
  });
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeDb({ attemptOverride = {}, purchaseStatus = "pending" } = {}) {
  const state = { updates: [], queries: [], provisionedUsers: [] };
  const DB = {
    state,
    prepare(sql) {
      let args = [];
      return {
        sql,
        bind(...values) { args = values; this.args = values; return this; },
        async first() {
          state.queries.push({ sql, args });
          if (sql.includes("WHERE auth_subject = ?")) {
            return { id: "buyer-1", displayName: "Buyer", role: "member", kycStatus: "not_started" };
          }
          if (sql.includes("FROM papi_payment_attempts a")) {
            if (args[0] !== purchaseId || args[1] !== "buyer-1") return null;
            return { ...attempt, ...attemptOverride, purchaseStatus };
          }
          return null;
        },
        async run() {
          const write = { sql, args };
          if (sql.includes("INSERT INTO users (id, auth_subject, display_name)")) {
            state.provisionedUsers.push(write);
          } else {
            state.updates.push(write);
          }
          return { meta: { changes: 1 } };
        }
      };
    }
  };
  return DB;
}

function readback(overrides = {}) {
  return {
    merchantPaymentReference: reference,
    notificationToken: attempt.notification_token,
    amount: 12000,
    currency: "MGA",
    isTestMode: true,
    linkStatus: "ACTIVE",
    paymentStatus: null,
    paymentMethod: null,
    papiPaymentReference: null,
    paymentLink: attempt.payment_link,
    linkExpirationDateTime: Date.now() + 120000,
    ...overrides
  };
}

async function invoke({
  DB = makeDb(),
  statusData = {},
  purchase = purchaseId,
  env = envConfig
} = {}) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    if (url === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        headers: { "cache-control": "public, max-age=300" }
      });
    }
    calls.push({ url, options });
    return new Response(JSON.stringify({ data: readback(statusData) }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  try {
    const request = new Request("https://marketplace.test/api/papi/status?purchaseId=" + encodeURIComponent(purchase), {
      headers: { authorization: "Bearer " + token() }
    });
    const response = await onRequestGet({
      request,
      env: { DB, GOOGLE_CLIENT_ID: clientId, ...env }
    });
    return { response, DB, calls };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("Papi status maps an active failed attempt to reusable pending link", async () => {
  const { response, DB, calls } = await invoke({
    statusData: { linkStatus: "ACTIVE", paymentStatus: "FAILED", paymentMethod: "MVOLA", papiPaymentReference: "papi-attempt-001" }
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, "pending");
  assert.equal(body.paymentStatus, "FAILED");
  assert.equal(body.provider, "MVOLA");
  assert.equal(calls.length, 1);
  assert.equal(DB.state.updates.length, 1);
  assert.match(DB.state.updates[0].sql, /SET status = \?, payment_status = \?/);
  assert.deepEqual(DB.state.updates[0].args.slice(0, 4), ["pending", "FAILED", "papi-attempt-001", "MVOLA"]);
});

test("Papi status maps an expired link to expired and stores its final provider state", async () => {
  const { response, DB } = await invoke({
    statusData: { linkStatus: "EXPIRED", paymentStatus: "FAILED", paymentMethod: "MVOLA", papiPaymentReference: "papi-attempt-002" }
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, "expired");
  assert.equal(DB.state.updates.length, 1);
  assert.equal(DB.state.updates[0].args[0], "expired");
});

for (const fee of [undefined, null, false, "", " ", [], 0.5, -1, 999999]) {
  test(`Papi PAID/SUCCESS read-back without the callback fee never marks the purchase paid (fee=${JSON.stringify(fee)})`, async () => {
    const DB = makeDb();
    const { response, calls } = await invoke({
      DB,
      statusData: { fee, linkStatus: "PAID", paymentStatus: "SUCCESS", paymentMethod: "MVOLA", papiPaymentReference: "papi-attempt-003" }
    });
    const body = await response.json();
    assert.equal(response.status, 202);
    assert.equal(body.status, "confirming");
    assert.match(body.message, /callback signé/);
    assert.equal(calls.length, 1);
    assert.equal(DB.state.updates.length, 0);
  });
}

test("Papi status blocks a production link and records a fail-closed status", async () => {
  const DB = makeDb();
  const { response, DB: result } = await invoke({
    DB,
    statusData: { isTestMode: false }
  });
  assert.equal(response.status, 503);
  assert.equal(result.state.updates.length, 1);
  assert.match(result.state.updates[0].sql, /status = 'blocked'/);
});

test("Papi status is scoped to the authenticated buyer and does not query the provider for another order", async () => {
  const { response, calls, DB } = await invoke({ purchase: "22222222-2222-4222-8222-222222222222" });
  assert.equal(response.status, 404);
  assert.equal(calls.length, 0);
  assert.equal(DB.state.updates.length, 0);
});

test("Papi status returns paid for an already-settled purchase without a provider read", async () => {
  const { response, calls } = await invoke({ DB: makeDb({ purchaseStatus: "paid" }) });
  assert.deepEqual(await response.json(), {
    status: "paid",
    purchaseId,
    isTestMode: true
  });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 0);
});

test("Papi status requires Google authentication and the sandbox feature gate", async () => {
  const unauthenticated = await onRequestGet({
    request: new Request("https://marketplace.test/api/papi/status?purchaseId=" + purchaseId),
    env: { DB: makeDb(), GOOGLE_CLIENT_ID: clientId, ...envConfig }
  });
  assert.equal(unauthenticated.status, 401);

  const { response, calls } = await invoke({ env: { PAPI_SANDBOX_ONLY: "false" } });
  assert.equal(response.status, 503);
  assert.equal(calls.length, 0);
});
