import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/checkout.js";

const clientId = "marketplace-checkout-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "checkout-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
function token() {
  const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now()/1000);
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "checkout-key" })}.${enc({ iss: "https://accounts.google.com", aud: clientId, sub: "buyer-subject", email: "buyer@example.test", email_verified: true, iat: now, exp: now+3600 })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}
function makeDb({ existing = null, ownerId = "seller-1" } = {}) {
  const statements = [];
  return {
    statements,
    prepare(sql) { return { sql, args: [], bind(...args) { this.args = args; return this; }, async run() { return { meta: { changes: 1 } }; }, async first() {
      if (sql.includes("FROM users")) return { id: "buyer-1", displayName: "Buyer", role: "member", kycStatus: "not_started" };
      if (sql.includes("FROM payment_attempts")) return existing;
      if (sql.includes("FROM products")) return { id: "product-1", ownerId, priceMga: 12000 };
      return null;
    } }; },
    async batch(items) { statements.push(...items); return items.map(() => ({ meta: { changes: 1 } })); }
  };
}
async function run({ db = makeDb(), body = { productId: "11111111-1111-4111-8111-111111111111", provider: "mvola" }, key = "checkout-key-0001" } = {}) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try {
    const request = new Request("https://marketplace.test/api/checkout", { method: "POST", headers: { authorization: `Bearer ${token()}`, "content-type": "application/json", "idempotency-key": key }, body: JSON.stringify(body) });
    return await onRequestPost({ request, env: { DB: db, GOOGLE_CLIENT_ID: clientId } });
  } finally { globalThis.fetch = originalFetch; }
}

test("checkout calculates the amount from the approved product and creates pending records", async () => {
  const DB = makeDb();
  const response = await run({ db: DB, body: { productId: "11111111-1111-4111-8111-111111111111", provider: "mvola", amountMGA: 1 } });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.checkout.amountMGA, 12000);
  assert.equal(body.checkout.currency, "MGA");
  assert.equal(body.checkout.paymentInitiation, "provider_adapter_required");
  assert.equal(DB.statements.length, 3);
  assert.match(DB.statements[0].sql, /'pending'/);
  assert.equal(DB.statements[0].args[3], 12000);
});

test("checkout reuses the same idempotency key without creating another order", async () => {
  const DB = makeDb({ existing: { purchaseId: "purchase-existing", productId: "11111111-1111-4111-8111-111111111111", merchantReference: "AN-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", provider: "mvola", amountMGA: 12000, currency: "MGA", status: "pending", expiresAt: new Date(Date.now()+60000).toISOString() } });
  const response = await run({ db: DB });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).reused, true);
  assert.equal(DB.statements.length, 0);
});

test("checkout rejects changing provider for an existing idempotency key", async () => {
  const DB = makeDb({ existing: { purchaseId: "purchase-existing", productId: "11111111-1111-4111-8111-111111111111", merchantReference: "AN-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", provider: "mvola", amountMGA: 12000, currency: "MGA", status: "pending", expiresAt: new Date(Date.now()+60000).toISOString() } });
  const response = await run({ db: DB, body: { productId: "11111111-1111-4111-8111-111111111111", provider: "airtel_money" } });
  assert.equal(response.status, 409);
});

test("checkout rejects changing product for an existing idempotency key", async () => {
  const DB = makeDb({ existing: { purchaseId: "purchase-existing", productId: "product-other", merchantReference: "AN-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", provider: "mvola", amountMGA: 12000, currency: "MGA", status: "pending", expiresAt: new Date(Date.now()+60000).toISOString() } });
  const response = await run({ db: DB });
  assert.equal(response.status, 409);
});

test("checkout blocks buying own product and unknown providers", async () => {
  const self = await run({ db: makeDb({ ownerId: "buyer-1" }) });
  assert.equal(self.status, 403);
  const badProvider = await run({ body: { productId: "11111111-1111-4111-8111-111111111111", provider: "crypto" } });
  assert.equal(badProvider.status, 400);
});
