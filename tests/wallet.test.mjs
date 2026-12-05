import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/me/wallet.js";

const clientId = "marketplace-wallet-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "wallet-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "wallet-key" })}.${enc({
    iss: "https://accounts.google.com", aud: clientId, sub: "wallet-user",
    email: "wallet@example.test", email_verified: true, iat: now, exp: now + 3600
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function makeDb({
  account = { ledger_balance: 12500 },
  commissions = { pending: 4000, available: 2500 },
  reserved = { amount: 1500 },
  history = []
} = {}) {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        bind(...args) { this.args = args; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("WHERE auth_subject = ?")) {
            return { id: "wallet-user", displayName: "Wallet User", role: "member", kycStatus: "not_started" };
          }
          if (sql.includes("FROM wallet_accounts wa") && sql.includes("SUM(CASE")) return account;
          if (sql.includes("FROM commission_ledger c")) return commissions;
          if (sql.includes("FROM withdrawal_requests")) return reserved;
          return null;
        },
        async all() { return { results: history }; }
      };
    }
  };
}

async function call(DB, authenticated = true) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public, max-age=300" }
    });
  };
  try {
    const request = new Request("https://marketplace.test/api/me/wallet", {
      headers: authenticated ? { authorization: `Bearer ${token()}` } : {}
    });
    return await onRequestGet({ request, env: { DB, GOOGLE_CLIENT_ID: clientId } });
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("wallet reports ledger balance, available and pending commissions, reserves and history", async () => {
  const DB = makeDb({
    history: [{ id: "tx-1", type: "commission_credit", credit: 2500, debit: 0, postedAt: "2026-12-02" }]
  });
  const response = await call(DB);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual({
    currency: body.currency,
    balance: body.balanceMGA,
    available: body.availableMGA,
    availableCommissions: body.availableCommissionsMGA,
    reserved: body.reservedMGA,
    pending: body.pendingCommissionsMGA
  }, {
    currency: "MGA",
    balance: 12500,
    available: 11000,
    availableCommissions: 2500,
    reserved: 1500,
    pending: 4000
  });
  assert.equal(body.history[0].creditMGA, 2500);
  assert.ok(DB.queries.filter(sql => /FROM (wallet_accounts|commission_ledger|withdrawal_requests)/i.test(sql))
    .every(sql => /^\s*SELECT/i.test(sql)));
});

test("wallet starts at zero when the member has no MGA account or commissions", async () => {
  const response = await call(makeDb({
    account: null,
    commissions: null,
    reserved: null
  }));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.balanceMGA, 0);
  assert.equal(body.availableMGA, 0);
  assert.equal(body.availableCommissionsMGA, 0);
  assert.equal(body.pendingCommissionsMGA, 0);
});

test("wallet endpoint requires authentication", async () => {
  const response = await call(makeDb(), false);
  assert.equal(response.status, 401);
});
