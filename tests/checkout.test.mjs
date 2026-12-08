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
function makeDb({ existing = null, ownerId = "seller-1", referrerId = "affiliate-1" } = {}) {
  const statements = [];
  const firstQueries = [];
  return {
    statements,
    firstQueries,
    prepare(sql) { return { sql, args: [], bind(...args) { this.args = args; return this; }, async run() { return { meta: { changes: 1 } }; }, async first() {
      firstQueries.push(sql);
      if (sql.includes("FROM users")) return { id: "buyer-1", displayName: "Buyer", role: "member", kycStatus: "not_started" };
      if (sql.includes("FROM crypto_payment_attempts")) return existing;
      if (sql.includes("FROM referral_codes")) return referrerId ? { userId: referrerId } : null;
      if (sql.includes("FROM products")) return { id: "product-1", ownerId, priceMga: 12000 };
      return null;
    } }; },
    async batch(items) { statements.push(...items); return items.map(() => ({ meta: { changes: 1 } })); }
  };
}
async function run({ db = makeDb(), body = { productId: "11111111-1111-4111-8111-111111111111" }, key = "checkout-key-0001", checkoutEnabled = "true", livePaymentsApproved = "true" } = {}) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try {
    const request = new Request("https://marketplace.test/api/checkout", { method: "POST", headers: { authorization: `Bearer ${token()}`, "content-type": "application/json", "idempotency-key": key }, body: JSON.stringify(body) });
    return await onRequestPost({ request, env: { DB: db, GOOGLE_CLIENT_ID: clientId, MGA_PER_USDT: "5000", BSC_PAYMENT_WALLET: "0x1111111111111111111111111111111111111111", BSC_CHECKOUT_ENABLED: checkoutEnabled, BSC_LIVE_PAYMENTS_APPROVED: livePaymentsApproved } });
  } finally { globalThis.fetch = originalFetch; }
}

test("crypto checkout quotes MGA price in BSC-USD and creates pending records", async () => {
  const DB = makeDb();
  const response = await run({ db: DB, body: { productId: "11111111-1111-4111-8111-111111111111", amountMGA: 1 } });
  assert.equal(response.status, 201, JSON.stringify(await response.clone().json()));
  const body = await response.json();
  assert.equal(body.checkout.amountMGA, 12000);
  assert.equal(body.checkout.amountUSDT, "2.4");
  assert.equal(body.checkout.chainId, 56);
  assert.equal(body.checkout.tokenContract, "0x55d398326f99059fF775485246999027B3197955");
  assert.equal(body.checkout.paymentInitiation, "wallet_transfer_required");
  assert.equal(DB.statements.length, 3);
  assert.match(DB.statements[0].sql, /'pending'/);
  assert.equal(DB.statements[0].args[3], 12000);
  assert.match(DB.statements[1].sql, /crypto_payment_attempts/);
});

test("crypto checkout reuses the same idempotency key without creating another order", async () => {
  const DB = makeDb({ existing: { purchaseId: "purchase-existing", productId: "11111111-1111-4111-8111-111111111111", chainId:56, tokenContract:"0x55d398326f99059fF775485246999027B3197955", amountUSDT:"2.4", recipient:"0x1111111111111111111111111111111111111111", status:"pending", expiresAt:new Date(Date.now()+60000).toISOString() } });
  const response = await run({ db: DB });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).reused, true);
  assert.equal(DB.statements.length, 0);
});

test("concurrent checkout with the same idempotency key recovers the winning persisted quote", async () => {
  const DB = makeDb();
  let attemptReads = 0;
  const originalPrepare = DB.prepare.bind(DB);
  DB.prepare = sql => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM crypto_payment_attempts")) {
      const originalFirst = statement.first.bind(statement);
      statement.first = async () => {
        attemptReads += 1;
        if (attemptReads === 1) return null;
        return {
          purchaseId: "purchase-winner",
          productId: "11111111-1111-4111-8111-111111111111",
          amountMGA: 12000, chainId: 56,
          tokenContract: "0x55d398326f99059fF775485246999027B3197955",
          tokenDecimals: 18, amountUSDT: "2.4",
          recipient: "0x1111111111111111111111111111111111111111",
          status: "pending",
          expiresAt: new Date(Date.now() + 60000).toISOString()
        };
      };
    }
    return statement;
  };
  DB.batch = async items => {
    DB.statements.push(...items);
    throw new Error("UNIQUE constraint failed: crypto_payment_attempts.buyer_user_id, crypto_payment_attempts.idempotency_key");
  };

  const response = await run({ db: DB });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.reused, true);
  assert.equal(payload.checkout.purchaseId, "purchase-winner");
  assert.equal(attemptReads, 2);
});

test("concurrent checkout race rejects a quote created for a different product", async () => {
  const DB = makeDb();
  let attemptReads = 0;
  const originalPrepare = DB.prepare.bind(DB);
  DB.prepare = sql => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM crypto_payment_attempts")) {
      statement.first = async () => {
        attemptReads += 1;
        return attemptReads === 1 ? null : {
          purchaseId: "purchase-winner",
          productId: "22222222-2222-4222-8222-222222222222",
          status: "pending",
          expiresAt: new Date(Date.now() + 60000).toISOString()
        };
      };
    }
    return statement;
  };
  DB.batch = async items => { DB.statements.push(...items); throw new Error("unique idempotency conflict"); };

  const response = await run({ db: DB });
  assert.equal(response.status, 409);
});

test("crypto checkout rejects changing product for an existing idempotency key", async () => {
  const DB = makeDb({ existing: { purchaseId:"purchase-existing", productId:"product-other", chainId:56, tokenContract:"0x55d398326f99059fF775485246999027B3197955", amountUSDT:"2.4", recipient:"0x1111111111111111111111111111111111111111", status:"pending", expiresAt:new Date(Date.now()+60000).toISOString() } });
  const response = await run({ db: DB });
  assert.equal(response.status, 409);
});

test("crypto checkout blocks self-purchase and invalid product IDs", async () => {
  const self = await run({ db: makeDb({ ownerId:"buyer-1" }) });
  assert.equal(self.status, 403);
  const invalid = await run({ body:{ productId:"not-a-uuid" } });
  assert.equal(invalid.status, 400);
});

test("crypto checkout stays disabled without an exchange rate or receiving wallet", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ keys:[jwk] }), { headers:{ "cache-control":"public, max-age=300" } });
  try {
    const request = new Request("https://marketplace.test/api/checkout", { method:"POST", headers:{ authorization:`Bearer ${token()}`, "content-type":"application/json", "idempotency-key":"checkout-key-0001" }, body:JSON.stringify({ productId:"11111111-1111-4111-8111-111111111111" }) });
    const response = await onRequestPost({ request, env:{ DB:makeDb(), GOOGLE_CLIENT_ID:clientId } });
    assert.equal(response.status, 503);
  } finally { globalThis.fetch = originalFetch; }
});


test("crypto checkout remains disabled unless the explicit feature flag is true", async () => {
  const DB = makeDb();
  const response = await run({ db: DB, checkoutEnabled: "false" });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
  const defaultResponse = await run({ db: makeDb(), checkoutEnabled: null });
  assert.equal(defaultResponse.status, 503);
});

test("disabled BSC checkout does not look up or reveal an existing pending attempt", async () => {
  const DB = makeDb({ existing: { purchaseId: "purchase-existing", productId: "11111111-1111-4111-8111-111111111111", chainId:56, tokenContract:"0x55d398326f99059fF775485246999027B3197955", amountUSDT:"2.4", recipient:"0x1111111111111111111111111111111111111111", status:"pending", expiresAt:new Date(Date.now()+60000).toISOString() } });
  const response = await run({ db: DB, checkoutEnabled: "false" });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Le checkout BNB est désactivé ou non autorisé sur cet environnement." });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(DB.firstQueries.some(sql => sql.includes("FROM crypto_payment_attempts")), false);
  assert.equal(DB.statements.length, 0);
});

test("checkout stores a validated referral attribution with the pending purchase", async () => {
  const DB = makeDb();
  const response = await run({ db: DB, body: { productId: "11111111-1111-4111-8111-111111111111", referralCode: "mada2026" } });
  assert.equal(response.status, 201);
  assert.equal(DB.statements.length, 4);
  const attribution = DB.statements.find(item => item.sql.includes("INSERT INTO referral_attributions"));
  assert.ok(attribution);
  assert.equal(attribution.args[2], "buyer-1");
  assert.equal(attribution.args[3], "affiliate-1");
  assert.equal(attribution.args[4], "MADA2026");
});

test("checkout rejects unknown or self-referral codes without creating an order", async () => {
  const unknown = makeDb({ referrerId: null });
  const unknownResponse = await run({ db: unknown, body: { productId: "11111111-1111-4111-8111-111111111111", referralCode: "MADA2026" } });
  assert.equal(unknownResponse.status, 400);
  assert.equal(unknown.statements.length, 0);
  const self = makeDb({ referrerId: "buyer-1" });
  const selfResponse = await run({ db: self, body: { productId: "11111111-1111-4111-8111-111111111111", referralCode: "MADA2026" } });
  assert.equal(selfResponse.status, 400);
  assert.equal(self.statements.length, 0);
});

test("checkout validates referral code format before database lookup", async () => {
  const DB = makeDb();
  const response = await run({ db: DB, body: { productId: "11111111-1111-4111-8111-111111111111", referralCode: "x" } });
  assert.equal(response.status, 400);
  assert.equal(DB.statements.length, 0);
});


test("BSC checkout requires a second explicit live-payment approval gate", async () => {
  const DB = makeDb();
  const response = await run({ db: DB, checkoutEnabled: "true", livePaymentsApproved: null });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
  assert.equal(DB.firstQueries.some(sql => sql.includes("FROM crypto_payment_attempts")), false);
});
