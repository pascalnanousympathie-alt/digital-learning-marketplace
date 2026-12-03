import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/purchases/[id]/reverse.js";

const clientId = "marketplace-reversal-test.apps.googleusercontent.com";
const purchaseId = "11111111-1111-4111-8111-111111111111";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "reversal-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = encode({ alg: "RS256", typ: "JWT", kid: "reversal-key" }) + "." + encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "admin-subject",
    email: "admin@example.test", email_verified: true, iat: now, exp: now + 3600
  });
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}
function makeDb({ role = "admin", purchaseStatus = "paid", commissions = [
  { id: "commission-1", beneficiaryUserId: "seller-1", beneficiaryRole: "seller", amountMGA: 6000, status: "available" },
  { id: "commission-2", beneficiaryUserId: "admin-1", beneficiaryRole: "admin", amountMGA: 6000, status: "pending" }
], balance = 9000, reserved = 0 } = {}) {
  const queries = [];
  const batches = [];
  return {
    queries, batches,
    prepare(sql) {
      queries.push(sql);
      return {
        sql,
        args: [],
        bind(...args) { this.args = args; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("FROM users")) return { id: "operator-1", displayName: "Operator", role, kycStatus: "not_started" };
          if (sql.includes("FROM purchases WHERE id")) return { id: purchaseId, status: purchaseStatus };
          if (sql.includes("FROM wallet_accounts wa") && sql.includes("COALESCE(SUM")) return { id: "seller-wallet", status: "active", balance, reserved };
          if (sql.includes("FROM wallet_accounts wa")) return { id: "clearing-wallet", status: "frozen" };
          return null;
        },
        async all() { return { results: commissions }; }
      };
    },
    async batch(items) { batches.push(items); return items.map(() => ({ meta: { changes: 1 } })); }
  };
}
async function call(DB, decision = "refund") {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try {
    return await onRequestPost({
      request: new Request("https://marketplace.test/api/admin/purchases/" + purchaseId + "/reverse", {
        method: "POST",
        headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
        body: JSON.stringify({ decision, reason: "Refund approuvé par le support" })
      }),
      env: { DB, GOOGLE_CLIENT_ID: clientId },
      params: { id: purchaseId }
    });
  } finally { globalThis.fetch = originalFetch; }
}

test("admin refund reverses available commissions in a balanced ledger batch", async () => {
  const DB = makeDb();
  const response = await call(DB);
  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  const body = await response.json();
  assert.equal(body.status, "refunded");
  assert.equal(body.externalRefund, false);
  assert.equal(DB.batches.length, 1);
  const sql = DB.batches[0].map(item => item.sql).join("\n");
  assert.match(sql, /UPDATE purchases SET status/);
  assert.match(sql, /UPDATE commission_ledger SET status = 'reversed'/);
  assert.match(sql, /reversal_of/);
  assert.match(sql, /commission_reversal/);
  assert.equal(DB.batches[0].filter(item => item.sql.includes("INSERT INTO wallet_ledger_entries")).length, 2);
});

test("refuses a reversal when the beneficiary has insufficient unreserved MGA", async () => {
  const DB = makeDb({ balance: 1000, reserved: 0 });
  const response = await call(DB);
  assert.equal(response.status, 409);
  assert.equal(DB.batches.length, 0);
});

test("refuses a reversal when commissions are reserved", async () => {
  const DB = makeDb({ commissions: [{ id: "commission-1", beneficiaryUserId: "seller-1", beneficiaryRole: "seller", amountMGA: 6000, status: "reserved" }] });
  const response = await call(DB);
  assert.equal(response.status, 409);
  assert.equal(DB.batches.length, 0);
});

test("only an admin can reverse a purchase", async () => {
  const DB = makeDb({ role: "member" });
  const response = await call(DB);
  assert.equal(response.status, 403);
  assert.equal(DB.batches.length, 0);
  assert.equal(DB.queries.some(sql => sql.includes("FROM purchases WHERE id")), false);
});

test("repeated refund requests are idempotent and do not write again", async () => {
  const DB = makeDb({ purchaseStatus: "refunded" });
  const response = await call(DB);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).replayed, true);
  assert.equal(DB.batches.length, 0);
});

test("rejects an invalid reversal reason before financial writes", async () => {
  const DB = makeDb();
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  try {
    const request = new Request("https://marketplace.test/api/admin/purchases/" + purchaseId + "/reverse", {
      method: "POST",
      headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
      body: JSON.stringify({ decision: "refund", reason: "no" })
    });
    const response = await onRequestPost({ request, env: { DB, GOOGLE_CLIENT_ID: clientId }, params: { id: purchaseId } });
    assert.equal(response.status, 400);
    assert.equal(DB.batches.length, 0);
  } finally { globalThis.fetch = originalFetch; }
});
