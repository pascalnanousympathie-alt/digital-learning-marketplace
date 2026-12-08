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
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "wallet-key" })}.${enc({ iss: "https://accounts.google.com", aud: clientId, sub: "wallet-user", email: "wallet@example.test", email_verified: true, iat: now, exp: now + 3600 })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}
function makeDb({
  accounts = [{ currency: "MGA", ledger_balance: 12500 }],
  pending = { amount: 4000 },
  reserved = [{ currency: "MGA", amount: 1500 }],
  history = []
} = {}) {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        bind() { return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("FROM users")) return { id: "wallet-user", displayName: "Wallet User", role: "member", kycStatus: "not_started" };
          if (sql.includes("FROM commission_ledger")) return pending;
          return null;
        },
        async all() {
          if (sql.includes("GROUP BY wa.id, wa.currency")) return { results: accounts };
          if (sql.includes("FROM withdrawal_requests")) return { results: reserved };
          if (sql.includes("GROUP BY wt.id, wt.currency")) return { results: history };
          return { results: [] };
        }
      };
    }
  };
}
async function call(DB, authenticated = true) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=300" } });
  };
  try {
    const request = new Request("https://marketplace.test/api/me/wallet", {
      headers: authenticated ? { authorization: `Bearer ${token()}` } : {}
    });
    return await onRequestGet({ request, env: { DB, GOOGLE_CLIENT_ID: clientId } });
  } finally { globalThis.fetch = originalFetch; }
}

test("member wallet reports MGA ledger balance, pending commissions, reserves and history", async () => {
  const DB = makeDb({ history: [{ id: "tx-1", type: "commission", currency: "MGA", credit: 2500, debit: 0, postedAt: "2026-12-02" }] });
  const response = await call(DB);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual({
    currency: body.currency, balance: body.balanceMGA, available: body.availableMGA,
    reserved: body.reservedMGA, pending: body.pendingCommissionsMGA
  }, { currency: "MGA", balance: 12500, available: 11000, reserved: 1500, pending: 4000 });
  assert.equal(body.history[0].creditMGA, 2500);
  assert.deepEqual(body.accounts, [{ currency: "MGA", balanceMinor: 12500, reservedMinor: 1500, availableMinor: 11000 }]);
  assert.ok(DB.queries.filter(sql => /FROM (wallet_accounts|commission_ledger|withdrawal_requests)/i.test(sql)).every(sql => /^\s*SELECT/i.test(sql)));
});

test("wallet starts at zero when the member has no MGA account", async () => {
  const response = await call(makeDb({ accounts: [], pending: null, reserved: [] }));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.balanceMGA, 0);
  assert.equal(body.availableMGA, 0);
  assert.equal(body.pendingCommissionsMGA, 0);
  assert.deepEqual(body.accounts, []);
});

test("wallet returns native balances and reservations for multiple currencies without inventing FX conversions", async () => {
  const response = await call(makeDb({
    accounts: [
      { currency: "MGA", ledger_balance: 12500 },
      { currency: "USDT", ledger_balance: 2500000 }
    ],
    reserved: [
      { currency: "MGA", amount: 1500 },
      { currency: "USDT", amount: 100000 }
    ]
  }));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.accounts, [
    { currency: "MGA", balanceMinor: 12500, reservedMinor: 1500, availableMinor: 11000 },
    { currency: "USDT", balanceMinor: 2500000, reservedMinor: 100000, availableMinor: 2400000 }
  ]);
  assert.equal(body.accounts.some(account => "mgaEquivalent" in account), false);
});

test("wallet endpoint requires authentication", async () => {
  const response = await call(makeDb(), false);
  assert.equal(response.status, 401);
});
