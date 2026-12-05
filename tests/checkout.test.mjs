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
  const now = Math.floor(Date.now() / 1000);
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "checkout-key" })}.${enc({
    iss: "https://accounts.google.com", aud: clientId, sub: "buyer-subject",
    email: "buyer@example.test", email_verified: true, iat: now, exp: now + 3600
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeDb({
  existing = null,
  ownerId = "seller-1",
  ownerRole = "seller",
  referralUserId = "affiliate-1",
  adminAvailable = true
} = {}) {
  const statements = [];
  const queries = [];
  return {
    statements,
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        sql,
        args: [],
        bind(...args) { this.args = args; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("WHERE auth_subject = ?")) {
            return { id: "buyer-1", displayName: "Buyer", role: "member", kycStatus: "not_started" };
          }
          if (sql.includes("FROM crypto_payment_attempts")) return existing;
          if (sql.includes("FROM products p") && sql.includes("JOIN users owner")) {
            return { id: "product-1", ownerId, ownerRole, priceMga: 12000 };
          }
          if (sql.includes("FROM referral_codes")) return referralUserId ? { userId: referralUserId } : null;
          if (sql.includes("FROM users") && sql.includes("role = 'admin'")) {
            return adminAvailable ? { id: "admin-1" } : null;
          }
          return null;
        }
      };
    },
    async batch(items) {
      statements.push(...items);
      return items.map(() => ({ meta: { changes: 1 } }));
    }
  };
}

async function run({
  db = makeDb(),
  body = { productId: "11111111-1111-4111-8111-111111111111" },
  key = "checkout-key-0001",
  checkoutEnabled = "true"
} = {}) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public,max-age=300" }
    });
  };
  try {
    const request = new Request("https://marketplace.test/api/checkout", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token()}`,
        "content-type": "application/json",
        "idempotency-key": key
      },
      body: JSON.stringify(body)
    });
    return await onRequestPost({
      request,
      env: {
        DB: db,
        GOOGLE_CLIENT_ID: clientId,
        BSC_CHECKOUT_ENABLED: checkoutEnabled,
        MGA_PER_USDT: "5000",
        BSC_PAYMENT_WALLET: "0x1111111111111111111111111111111111111111"
      }
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("BNB checkout is disabled by default when the feature flag is absent", async () => {
  const DB = makeDb();
  const response = await run({ db: DB, checkoutEnabled: "" });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
});

test("crypto checkout quotes MGA price and creates pending records", async () => {
  const DB = makeDb();
  const response = await run({
    db: DB,
    body: { productId: "11111111-1111-4111-8111-111111111111", amountMGA: 1 }
  });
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

test("checkout persists a validated external referral attribution with the order", async () => {
  const DB = makeDb();
  const response = await run({
    db: DB,
    body: { productId: "11111111-1111-4111-8111-111111111111", referralCode: "mada12ab" }
  });
  assert.equal(response.status, 201);
  assert.equal(DB.statements.length, 4);
  assert.match(DB.statements[2].sql, /INSERT INTO referral_attributions/);
  assert.equal(DB.statements[2].args[3], "affiliate-1");
  assert.equal(DB.statements[2].args[4], "MADA12AB");
  assert.match(DB.statements[3].sql, /crypto_checkout_created/);
});

test("checkout rejects unknown and self referral codes", async () => {
  const unknown = await run({
    db: makeDb({ referralUserId: null }),
    body: { productId: "11111111-1111-4111-8111-111111111111", referralCode: "MADA12AB" }
  });
  assert.equal(unknown.status, 400);

  const self = await run({
    db: makeDb({ referralUserId: "buyer-1" }),
    body: { productId: "11111111-1111-4111-8111-111111111111", referralCode: "MADA12AB" }
  });
  assert.equal(self.status, 400);
});

test("crypto checkout reuses the same idempotency key without creating another order", async () => {
  const DB = makeDb({
    existing: {
      purchaseId: "purchase-existing",
      productId: "11111111-1111-4111-8111-111111111111",
      chainId: 56,
      tokenContract: "0x55d398326f99059fF775485246999027B3197955",
      amountUSDT: "2.4",
      recipient: "0x1111111111111111111111111111111111111111",
      status: "pending",
      expiresAt: new Date(Date.now() + 60000).toISOString()
    }
  });
  const response = await run({ db: DB });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).reused, true);
  assert.equal(DB.statements.length, 0);
});

test("expired idempotent checkout is rejected so the client can request a fresh quote", async () => {
  const DB = makeDb({
    existing: {
      purchaseId: "purchase-expired",
      productId: "11111111-1111-4111-8111-111111111111",
      chainId: 56,
      tokenContract: "0x55d398326f99059fF775485246999027B3197955",
      amountUSDT: "2.4",
      recipient: "0x1111111111111111111111111111111111111111",
      status: "pending",
      expiresAt: new Date(Date.now() - 60000).toISOString()
    }
  });
  const response = await run({ db: DB });
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /a expiré/);
  assert.equal(DB.statements.length, 0);
});

test("crypto checkout rejects changing product for an existing idempotency key", async () => {
  const DB = makeDb({
    existing: {
      purchaseId: "purchase-existing",
      productId: "product-other",
      chainId: 56,
      tokenContract: "0x55d398326f99059fF775485246999027B3197955",
      amountUSDT: "2.4",
      recipient: "0x1111111111111111111111111111111111111111",
      status: "pending",
      expiresAt: new Date(Date.now() + 60000).toISOString()
    }
  });
  const response = await run({ db: DB });
  assert.equal(response.status, 409);
});

test("crypto checkout blocks self-purchase and invalid product IDs", async () => {
  const self = await run({ db: makeDb({ ownerId: "buyer-1" }) });
  assert.equal(self.status, 403);
  const invalid = await run({ body: { productId: "not-a-uuid" } });
  assert.equal(invalid.status, 400);
});

test("third-party seller checkout is suspended without a platform admin account", async () => {
  const DB = makeDb({ adminAvailable: false });
  const response = await run({ db: DB });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
});

test("admin-owned content does not need a second admin account for commission settlement", async () => {
  const DB = makeDb({ ownerId: "admin-owner", ownerRole: "admin", adminAvailable: false });
  const response = await run({ db: DB });
  assert.equal(response.status, 201);
  assert.equal(DB.statements.length, 3);
});

test("crypto checkout stays disabled without an exchange rate or receiving wallet", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), {
    headers: { "cache-control": "public,max-age=300" }
  });
  try {
    const request = new Request("https://marketplace.test/api/checkout", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token()}`,
        "content-type": "application/json",
        "idempotency-key": "checkout-key-0001"
      },
      body: JSON.stringify({ productId: "11111111-1111-4111-8111-111111111111" })
    });
    const response = await onRequestPost({
      request,
      env: { DB: makeDb(), GOOGLE_CLIENT_ID: clientId, BSC_CHECKOUT_ENABLED: "true" }
    });
    assert.equal(response.status, 503);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
