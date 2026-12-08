import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/me/checkouts.js";

const clientId = "marketplace-papi-resume-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "papi-resume-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const productId = "22222222-2222-4222-8222-222222222222";
const cryptoPurchaseId = "11111111-1111-4111-8111-111111111111";
const papiPurchaseId1 = "33333333-3333-4333-8333-333333333333";
const papiPurchaseId2 = "44444444-4444-4444-8444-444444444444";

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = encode({ alg: "RS256", typ: "JWT", kid: "papi-resume-key" }) + "." + encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "buyer-subject",
    email: "buyer@example.test", email_verified: true, iat: now, exp: now + 3600
  });
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeDb({ failPapiTable = false } = {}) {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      const statement = {
        sql,
        args: [],
        bind(...args) { this.args = args; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("SELECT id, display_name AS displayName")) {
            return { id: "buyer-1", displayName: "Buyer", role: "member", kycStatus: "not_started" };
          }
          return null;
        },
        async all() {
          queries.push({ sql, args: this.args });
          if (sql.includes("FROM crypto_payment_attempts")) {
            return { results: [{
              purchaseId: cryptoPurchaseId, productId,
              title: "Cours BNB", description: "Cours BNB", category: "Formation",
              priceMga: 12000, chainId: 56, tokenContract: "0x55d398326f99059fF775485246999027B3197955",
              tokenSymbol: "BSC-USD", tokenDecimals: 18, amountUSDT: "2.4",
              recipient: "0x" + "b".repeat(40), status: "pending",
              transactionHash: null, senderAddress: null,
              expiresAt: "2026-12-08T19:00:00.000Z", createdAt: "2026-12-08T16:00:00.000Z",
              idempotencyKey: "never-return-this"
            }]};
          }
          if (sql.includes("FROM papi_payment_attempts")) {
            if (failPapiTable) throw new Error("no such table: papi_payment_attempts");
            return { results: [
              {
                purchaseId: papiPurchaseId1, productId, provider: "MVOLA",
                status: "pending", paymentStatus: "FAILED",
                paymentLink: "https://payment-form.papi.mg/sandbox/payments/one",
                amountMGA: 12000, currency: "MGA", expiresAt: "2026-12-08T19:00:00.000Z",
                createdAt: "2026-12-08T16:02:00.000Z", title: "Cours Papi", description: "Cours Papi",
                category: "Formation", priceMga: 12000, seller: "Vendeur",
                notificationToken: "must-not-be-returned", papiPaymentReference: "must-not-be-returned",
                idempotencyKey: "must-not-be-returned"
              },
              {
                purchaseId: papiPurchaseId2, productId, provider: "AIRTEL_MONEY",
                status: "pending", paymentStatus: "PENDING",
                paymentLink: "https://payment-form.papi.mg/sandbox/payments/two",
                amountMGA: 12000, currency: "MGA", expiresAt: "2026-12-08T19:00:00.000Z",
                createdAt: "2026-12-08T16:01:00.000Z", title: "Cours Papi", description: "Cours Papi",
                category: "Formation", priceMga: 12000, seller: "Vendeur",
                notificationToken: "must-not-be-returned", papiPaymentReference: "must-not-be-returned",
                idempotencyKey: "must-not-be-returned"
              }
            ]};
          }
          return { results: [] };
        }
      };
      return statement;
    }
  };
}

test("member pending checkout recovery returns separate Papi provider attempts for the same product without secrets", async () => {
  const DB = makeDb();
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public, max-age=300" }
    });
  };
  try {
    const request = new Request("https://marketplace.test/api/me/checkouts", {
      headers: { authorization: "Bearer " + token() }
    });
    const response = await onRequestGet({ request, env: { DB, GOOGLE_CLIENT_ID: clientId } });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.items.length, 3);
    assert.deepEqual(payload.items.map(item => item.purchaseId), [
      papiPurchaseId1, papiPurchaseId2, cryptoPurchaseId
    ]);
    assert.equal(payload.items.filter(item => item.productId === productId).length, 3);
    assert.deepEqual(payload.items.filter(item => item.kind === "papi").map(item => item.provider), [
      "MVOLA", "AIRTEL_MONEY"
    ]);
    for (const item of payload.items) {
      assert.equal("notificationToken" in item, false);
      assert.equal("papiPaymentReference" in item, false);
      assert.equal("idempotencyKey" in item, false);
    }
    assert.equal(DB.queries.filter(entry => entry.sql.includes("FROM papi_payment_attempts")).length, 1);
    assert.equal(DB.queries.filter(entry => entry.sql.includes("FROM crypto_payment_attempts")).length, 1);
    assert.equal(DB.queries.every(entry => entry.args[0] === "buyer-1"), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("BSC pending checkout recovery remains available before the optional Papi migration is applied", async () => {
  const DB = makeDb({ failPapiTable: true });
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public, max-age=300" }
    });
  };
  try {
    const request = new Request("https://marketplace.test/api/me/checkouts", {
      headers: { authorization: "Bearer " + token() }
    });
    const response = await onRequestGet({ request, env: { DB, GOOGLE_CLIENT_ID: clientId } });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.items.length, 1);
    assert.equal(payload.items[0].kind, "bsc");
    assert.equal(payload.items[0].purchaseId, cryptoPurchaseId);
    assert.deepEqual(payload.paymentSources, { bsc: true, papi: false });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
