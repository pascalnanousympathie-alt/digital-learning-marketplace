import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/me/storage-invoices.js";

const clientId = "marketplace-storage-invoices-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "storage-invoice-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "storage-invoice-key" })}.${enc({
    iss: "https://accounts.google.com", aud: clientId, sub: "seller-subject",
    email: "seller@example.test", email_verified: true, iat: now, exp: now + 3600
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeDb({ owner = "seller-1" } = {}) {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        bind(...args) { this.args = args; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("FROM users")) return { id: owner, displayName: "Seller", role: "seller", kycStatus: "verified" };
          if (sql.includes("FROM seller_storage_accounts")) return { activatedAt: "2026-01-10T00:00:00.000Z", nextBillingAt: "2026-02-10T00:00:00.000Z" };
          if (sql.includes("SUM(m.byte_size)")) return { totalBytes: 1_500_000_000 };
          return null;
        },
        async all() {
          if (sql.includes("FROM seller_storage_invoices")) return { results: [{
            id: "invoice-1", periodStart: "2026-02-10T00:00:00.000Z", periodEnd: "2026-03-10T00:00:00.000Z",
            storageBytes: 1_500_000_000, usdAmountMicros: 150_000,
            fxRateMgaMicros: 4_570_170_000, amountMGA: 686,
            fxSource: "BFM weekly average", fxSourceUrl: "https://www.douanes.gov.mg/cours-de-change/",
            fxPublishedAt: "2026-02-09T00:00:00.000Z", status: "paid",
            createdAt: "2026-02-10T00:00:00.000Z", paidAt: "2026-02-10T00:00:01.000Z"
          }] };
          return { results: [] };
        }
      };
    }
  };
}

async function call(DB, authenticated = true) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public,max-age=300" } });
  };
  try {
    const request = new Request("https://marketplace.test/api/me/storage-invoices", {
      headers: authenticated ? { authorization: `Bearer ${token()}` } : {}
    });
    return onRequestGet({ request, env: { DB, GOOGLE_CLIENT_ID: clientId } });
  } finally { globalThis.fetch = originalFetch; }
}

test("seller sees own storage size, free-period activation and immutable FX invoice snapshot", async () => {
  const DB = makeDb();
  const response = await call(DB);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.storageBytes, 1_500_000_000);
  assert.equal(body.invoices[0].amountMGA, 686);
  assert.equal(body.invoices[0].usdAmountMicros, 150_000);
  assert.equal(body.invoices[0].fxRateMgaMicros, 4_570_170_000);
  assert.ok(DB.queries.every(sql => !/SELECT.*FROM seller_storage_invoices/i.test(sql) || /seller_user_id = \?/i.test(sql)));
});

test("invoice history requires authentication", async () => {
  const response = await call(makeDb(), false);
  assert.equal(response.status, 401);
});
