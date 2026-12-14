import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/papi/checkout.js";

const clientId = "marketplace-papi-test.apps.googleusercontent.com";
const productId = "11111111-1111-4111-8111-111111111111";
const purchaseId = "22222222-2222-4222-8222-222222222222";
const attemptId = "33333333-3333-4333-8333-333333333333";
const secret = "pwhsec_" + "a".repeat(64);
const sandboxEnv = {
  PAPI_SANDBOX_ONLY: "true",
  PAPI_SANDBOX_API_KEY: "papi-sandbox-api-key",
  PAPI_SANDBOX_SIGNING_SECRET: secret
};
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "papi-checkout-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const reference = "AN-" + purchaseId;
const paymentLink = "https://payment-form.papi.mg/sandbox-shop/payments/opaque-jwt";

function makeToken() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = `${encode({ alg: "RS256", typ: "JWT", kid: "papi-checkout-key" })}.${encode({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: "buyer-subject",
    email: "buyer@example.test",
    email_verified: true,
    iat: now,
    exp: now + 3600
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeDb({ productOwner = "seller-1", existing = null } = {}) {
  const state = {
    attempt: existing,
    purchaseStatus: "pending",
    productOwner,
    batchCalls: 0,
    statements: [],
    runStatements: []
  };
  const DB = {
    state,
    prepare(sql) {
      let args = [];
      return {
        sql,
        args,
        bind(...values) { args = values; this.args = values; return this; },
        async first() {
          if (sql.includes("FROM users") && sql.includes("role = 'admin'")) return { id: "admin-1" };
          if (sql.includes("FROM users")) return { id: "buyer-1", displayName: "Buyer Sandbox", role: "member", kycStatus: "not_started" };
          if (sql.includes("FROM papi_payment_attempts") && sql.includes("WHERE a.purchase_id = ? AND a.buyer_user_id = ?")) {
            if (!state.attempt || state.attempt.purchase_id !== args[0] || state.attempt.buyer_user_id !== args[1]) return null;
            return { ...state.attempt, productId: productId, purchaseStatus: state.purchaseStatus, netPaidMGA: state.attempt.amount_mga, client_name: "Buyer Sandbox", description: "Académie Numérique — Cours test" };
          }
          if (sql.includes("FROM papi_payment_attempts")) {
            if (!state.attempt || state.attempt.buyer_user_id !== args[0] || state.attempt.idempotency_key !== args[1]) return null;
            return { ...state.attempt, productId: productId, purchaseStatus: state.purchaseStatus, netPaidMGA: state.attempt.amount_mga, client_name: "Buyer Sandbox", description: "Académie Numérique — Cours test" };
          }
          if (sql.includes("FROM products")) return {
            id: productId, ownerId: state.productOwner, title: "Cours test", priceMga: 12000, ownerRole: "admin"
          };
          if (sql.includes("FROM referral_codes")) return null;
          return null;
        },
        async run() {
          state.runStatements.push({ sql, args });
          if (sql.includes("UPDATE papi_payment_attempts") && sql.includes("SET payment_link = ?")) {
            const [link, notificationToken, paymentStatus, expiresAt] = args;
            if (state.attempt) {
              Object.assign(state.attempt, {
                payment_link: link,
                notification_token: notificationToken,
                payment_status: paymentStatus,
                expires_at: expiresAt,
                status: "pending",
                is_test_mode: 1
              });
            }
            return { meta: { changes: 1 } };
          }
          if (sql.includes("UPDATE papi_payment_attempts") && sql.includes("status = 'blocked'")) {
            if (state.attempt) {
              state.attempt.status = "blocked";
              state.attempt.is_test_mode = 0;
            }
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 1 } };
        }
      };
    },
    async batch(statements) {
      state.batchCalls++;
      state.statements.push(...statements);
      for (const statement of statements) {
        const args = statement.args;
        if (statement.sql.includes("INSERT INTO papi_payment_attempts")) {
          state.attempt = {
            id: args[0],
            purchase_id: args[1],
            buyer_user_id: args[2],
            merchant_reference: args[3],
            idempotency_key: args[4],
            provider: args[5],
            amount_mga: args[6],
            currency: "MGA",
            status: "initiating",
            is_test_mode: 0,
            payment_link: null,
            notification_token: null,
            payment_status: null,
            expires_at: null
          };
        }
      }
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return DB;
}

async function invoke({
  DB = makeDb(),
  enabled = true,
  body = { productId, provider: "MVOLA" },
  key = "papi-checkout-key-0001",
  mockReadback = {},
  createStatus = 200,
  getStatus = 200,
  onPapiRequest
} = {}) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    if (url === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
    }
    calls.push({ url, options });
    if (onPapiRequest) return onPapiRequest(url, options);
    if (options.method === "POST") {
      const payload = JSON.parse(options.body);
      return new Response(JSON.stringify({
        data: {
          amount: payload.amount,
          currency: "MGA",
          paymentReference: payload.reference,
          paymentLink,
          notificationToken: "papi-notification-token-0001"
        }
      }), { status: createStatus, headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({
      data: {
        merchantPaymentReference: DB.state.attempt?.merchant_reference || reference,
        notificationToken: "papi-notification-token-0001",
        amount: 12000,
        currency: "MGA",
        isTestMode: mockReadback.isTestMode ?? true,
        linkStatus: mockReadback.linkStatus ?? "ACTIVE",
        paymentStatus: mockReadback.paymentStatus ?? null,
        paymentMethod: mockReadback.paymentMethod ?? null,
        paymentLink: mockReadback.paymentLink ?? paymentLink,
        linkExpirationDateTime: mockReadback.linkExpirationDateTime ?? Date.now() + 60 * 60 * 1000
      }
    }), { status: getStatus, headers: { "content-type": "application/json" } });
  };
  try {
    const request = new Request("https://a1b2c3d4.academie-numerique-preview.pages.dev/api/papi/checkout", {
      method: "POST",
      headers: {
        authorization: `Bearer ${makeToken()}`,
        "content-type": "application/json",
        "idempotency-key": key
      },
      body: JSON.stringify(body)
    });
    const env = {
      DB,
      GOOGLE_CLIENT_ID: clientId,
      ...(enabled ? sandboxEnv : {
        PAPI_SANDBOX_ONLY: "false",
        PAPI_SANDBOX_API_KEY: "",
        PAPI_SANDBOX_SIGNING_SECRET: ""
      })
    };
    const response = await onRequestPost({ request, env });
    return { response, calls, DB };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("Papi checkout stays disabled unless sandbox app key and signing secret are configured", async () => {
  const DB = makeDb();
  const { response, calls } = await invoke({ DB, enabled: false });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Le checkout Papi sandbox n'est pas configuré sur cet environnement." });
  assert.equal(calls.length, 0);
  assert.equal(DB.state.batchCalls, 0);
});

test("Papi checkout creates one pending order and returns only a verified sandbox Hosted Checkout link", async () => {
  const DB = makeDb();
  const { response, calls } = await invoke({ DB });
  const body = await response.json();
  assert.equal(response.status, 201, JSON.stringify(body));
  assert.equal(body.status, "pending");
  assert.equal(body.purchaseId, DB.state.attempt.purchase_id);
  assert.match(body.purchaseId, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.equal(body.paymentLink, paymentLink);
  assert.equal(body.isTestMode, true);
  assert.equal(body.amountMGA, 12000);
  assert.equal(DB.state.batchCalls, 1);
  assert.equal(DB.state.attempt.status, "pending");
  assert.equal(DB.state.attempt.is_test_mode, 1);
  assert.equal(calls.length, 2);
  const postBody = JSON.parse(calls[0].options.body);
  assert.equal(postBody.notificationUrl, "https://a1b2c3d4.academie-numerique-preview.pages.dev/api/webhooks/papi");
  assert.equal(postBody.successUrl, "https://a1b2c3d4.academie-numerique-preview.pages.dev/?payment=papi-success");
  assert.equal(postBody.failureUrl, "https://a1b2c3d4.academie-numerique-preview.pages.dev/?payment=papi-failure");
  assert.equal(calls[0].url, "https://app.papi.mg/engine/api/payment-links");
  assert.equal(postBody.provider, "MVOLA");
  assert.equal(postBody.amount, 12000);
  assert.equal(postBody.reference, DB.state.attempt.merchant_reference);
  assert.match(postBody.reference, /^AN-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.equal(Object.hasOwn(postBody, "isTestMode"), false);
  assert.equal(calls[0].options.headers.Token, sandboxEnv.PAPI_SANDBOX_API_KEY);
  assert.match(calls[1].url, /\/payment-links\/AN-/);
});

test("Papi checkout with a production shop read-back is blocked and never returns the link", async () => {
  const DB = makeDb();
  const { response, DB: returned } = await invoke({ DB, mockReadback: { isTestMode: false } });
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(Object.hasOwn(body, "paymentLink"), false);
  assert.equal(returned.state.attempt.status, "blocked");
  assert.equal(returned.state.attempt.is_test_mode, 0);
});

test("Papi checkout resumes an expired buyer-owned purchase with the same merchant reference after a Papi status check", async () => {
  const DB = makeDb({
    existing: {
      id: attemptId,
      purchase_id: purchaseId,
      buyer_user_id: "buyer-1",
      merchant_reference: reference,
      idempotency_key: "papi-checkout-key-0001",
      provider: "MVOLA",
      amount_mga: 12000,
      currency: "MGA",
      status: "expired",
      is_test_mode: 1,
      payment_link: "https://payment-form.papi.mg/sandbox-shop/payments/old",
      notification_token: "papi-notification-token-old"
    }
  });
  const oldLink = DB.state.attempt.payment_link;
  const newLink = "https://payment-form.papi.mg/sandbox-shop/payments/new";
  let getCount = 0;
  const { response, calls } = await invoke({
    DB,
    body: { purchaseId },
    onPapiRequest: async (url, options) => {
      if (options.method === "POST") {
        const body = JSON.parse(options.body);
        assert.equal(body.reference, reference);
        return new Response(JSON.stringify({ data: {
          amount: 12000, currency: "MGA", paymentReference: reference,
          paymentLink: newLink, notificationToken: "papi-notification-token-new"
        } }), { status: 200, headers: { "content-type": "application/json" } });
      }
      getCount += 1;
      const first = getCount === 1;
      return new Response(JSON.stringify({ data: {
        merchantPaymentReference: reference,
        notificationToken: first ? "papi-notification-token-old" : "papi-notification-token-new",
        amount: 12000, currency: "MGA", isTestMode: true,
        linkStatus: first ? "EXPIRED" : "ACTIVE",
        paymentStatus: first ? "FAILED" : null,
        paymentMethod: first ? "MVOLA" : null,
        paymentLink: first ? oldLink : newLink,
        linkExpirationDateTime: Date.now() + 60 * 60 * 1000
      } }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });
  const body = await response.json();
  assert.equal(response.status, 201, JSON.stringify(body));
  assert.equal(body.purchaseId, purchaseId);
  assert.equal(body.paymentLink, newLink);
  assert.equal(body.isTestMode, true);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].options.method, "GET");
  assert.equal(calls[1].options.method, "POST");
  assert.equal(calls[2].options.method, "GET");
  assert.equal(DB.state.attempt.purchase_id, purchaseId);
  assert.equal(DB.state.attempt.merchant_reference, reference);
  assert.equal(DB.state.attempt.status, "pending");
  assert.equal(DB.state.attempt.payment_link, newLink);
  assert.equal(DB.state.attempt.notification_token, "papi-notification-token-new");
});

for (const fee of [undefined, null, false, "", " ", [], 0.5, -1, 999999]) {
  test(`Papi purchase-ID resume refuses a payment already marked paid by Papi without creating a second link (fee=${JSON.stringify(fee)})`, async () => {
    const DB = makeDb({
      existing: {
        id: attemptId,
        purchase_id: purchaseId,
        buyer_user_id: "buyer-1",
        merchant_reference: reference,
        idempotency_key: "papi-checkout-key-0001",
        provider: "MVOLA",
        amount_mga: 12000,
        currency: "MGA",
        status: "expired",
        is_test_mode: 1,
        payment_link: "https://payment-form.papi.mg/sandbox-shop/payments/old",
        notification_token: "papi-notification-token-old"
      }
    });
    const { response, calls } = await invoke({
      DB,
      body: { purchaseId },
      onPapiRequest: async () => new Response(JSON.stringify({ data: {
        merchantPaymentReference: reference,
        notificationToken: "papi-notification-token-old",
        amount: 12000, currency: "MGA", isTestMode: true,
        fee, linkStatus: "PAID", paymentStatus: "SUCCESS",
        paymentMethod: "MVOLA", papiPaymentReference: "papi-transaction-001",
        paymentLink: DB.state.attempt.payment_link,
        linkExpirationDateTime: Date.now() - 60000
      } }), { status: 200, headers: { "content-type": "application/json" } })
    });
    const body = await response.json();
    assert.equal(response.status, 202);
    assert.equal(body.status, "confirming");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.method, "GET");
    assert.equal(DB.state.batchCalls, 0);
  });
}

test("Papi purchase-ID resume is restricted to the authenticated buyer", async () => {
  const DB = makeDb();
  const { response, calls } = await invoke({ DB, body: { purchaseId } });
  assert.equal(response.status, 404);
  assert.equal(calls.length, 0);
  assert.equal(DB.state.batchCalls, 0);
});

test("Papi checkout is idempotent for the same buyer, product, provider and key", async () => {
  const DB = makeDb();
  const first = await invoke({ DB });
  assert.equal(first.response.status, 201);
  const second = await invoke({ DB });
  const body = await second.response.json();
  assert.equal(second.response.status, 200);
  assert.equal(body.reused, true);
  assert.equal(body.paymentLink, paymentLink);
  assert.equal(DB.state.batchCalls, 1);
  assert.equal(second.calls.filter(call => call.options.method === "POST").length, 0);
});

test("Papi checkout rejects a key reused for another product or provider", async () => {
  const DB = makeDb();
  const first = await invoke({ DB });
  assert.equal(first.response.status, 201);
  const differentProduct = await invoke({ DB, body: { productId: "44444444-4444-4444-8444-444444444444", provider: "MVOLA" } });
  assert.equal(differentProduct.response.status, 409);
  const differentProvider = await invoke({ DB, body: { productId, provider: "BRED" } });
  assert.equal(differentProvider.response.status, 409);
  assert.equal(DB.state.batchCalls, 1);
});

test("Papi checkout refuses self-purchase and amounts below the provider minimum", async () => {
  const self = await invoke({ DB: makeDb({ productOwner: "buyer-1" }) });
  assert.equal(self.response.status, 403);
  const DB = makeDb();
  const originalPrepare = DB.prepare.bind(DB);
  DB.prepare = sql => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM products")) statement.first = async () => ({
      id: productId, ownerId: "admin-1", title: "Cours test", priceMga: 299, ownerRole: "admin"
    });
    return statement;
  };
  const small = await invoke({ DB });
  assert.equal(small.response.status, 409);
  assert.equal(DB.state.batchCalls, 0);
});

test("Papi checkout validates content type, idempotency and provider before database writes", async () => {
  const DB = makeDb();
  const { response } = await invoke({ DB, body: { productId, provider: "BANK_TRANSFER" } });
  assert.equal(response.status, 400);
  assert.equal(DB.state.batchCalls, 0);
});
