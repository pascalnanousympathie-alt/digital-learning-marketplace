import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/crypto/confirm.js";

const clientId = "marketplace-checkout-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "crypto-test", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const buyer = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const recipient = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const contract = "0x55d398326f99059fF775485246999027B3197955";
const txHash = "0x" + "c".repeat(64);
const otherTxHash = "0x" + "d".repeat(64);
const purchaseId = "11111111-1111-4111-8111-111111111111";
const amount = "2400000000000000000";
const topicAddress = address => "0x" + address.slice(2).padStart(64, "0");

function token() {
  const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "crypto-test" })}.${enc({
    iss: "https://accounts.google.com", aud: clientId, sub: "buyer-subject",
    email: "buyer@example.test", email_verified: true, iat: now, exp: now + 3600
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function db({
  attempt = {},
  context = {},
  usedHash = null
} = {}) {
  const statements = [];
  const queries = [];
  const baseAttempt = {
    id: "attempt-1",
    purchaseId,
    expectedAmount: amount,
    recipient,
    tokenContract: contract,
    status: "pending",
    transactionHash: null,
    expiresAt: new Date(Date.now() + 60000).toISOString(),
    purchaseStatus: "pending"
  };
  const baseContext = {
    netPaidMGA: 10000,
    ownerUserId: "seller-1",
    ownerRole: "seller",
    referrerUserId: "affiliate-1",
    adminUserId: "admin-1"
  };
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
          if (sql.includes("FROM crypto_payment_attempts c")) {
            return { ...baseAttempt, ...attempt };
          }
          if (sql.includes("WHERE transaction_hash = ?")) return usedHash;
          if (sql.includes("FROM purchases p") && sql.includes("JOIN products product")) {
            return { ...baseContext, ...context };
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

async function call({ database = db(), rpcOverrides = {}, requestHash = txHash, checkoutEnabled = "true" } = {}) {
  globalThis.fetch = async (url, options = {}) => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        headers: { "cache-control": "public,max-age=300" }
      });
    }
    const req = JSON.parse(options.body);
    let result;
    if (req.method === "eth_chainId") result = "0x38";
    else if (req.method === "eth_getTransactionReceipt") {
      result = {
        transactionHash: requestHash,
        status: "0x1",
        blockNumber: "0x100",
        logs: [{
          address: contract,
          topics: [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            topicAddress(buyer),
            topicAddress(recipient)
          ],
          data: "0x" + BigInt(amount).toString(16)
        }]
      };
    } else if (req.method === "eth_blockNumber") result = "0x10b";
    else result = null;
    if (Object.hasOwn(rpcOverrides, req.method)) result = rpcOverrides[req.method];
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }));
  };
  try {
    const request = new Request("https://marketplace.test/api/crypto/confirm", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token()}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ purchaseId, transactionHash: requestHash, walletAddress: buyer })
    });
    return { response: await onRequestPost({ request, env: { DB: database, GOOGLE_CLIENT_ID: clientId, BSC_CHECKOUT_ENABLED: checkoutEnabled } }), DB: database };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("BNB confirmation is disabled by default when the feature flag is absent", async () => {
  const DB = db();
  const { response } = await call({ database: DB, checkoutEnabled: "" });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
});

test("confirms BNB payment and posts seller, affiliate and admin double-entry commissions atomically", async () => {
  const DB = db();
  const { response } = await call({ database: DB });
  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  const body = await response.json();
  assert.equal(body.status, "paid");
  assert.deepEqual(body.commissions.map(row => [row.beneficiaryRole, row.amountMGA]), [
    ["seller", 5000], ["affiliate", 2500], ["admin", 2500]
  ]);
  assert.equal(DB.statements.length, 21);
  assert.equal(DB.statements.filter(s => /INSERT INTO commission_ledger/.test(s.sql)).length, 3);
  assert.equal(DB.statements.filter(s => /INSERT INTO wallet_transactions/.test(s.sql)).length, 3);
  assert.equal(DB.statements.filter(s => /INSERT INTO wallet_ledger_entries/.test(s.sql)).length, 6);
  assert.equal(DB.statements.filter(s => /UPDATE wallet_transactions/.test(s.sql)).length, 3);
  assert.match(DB.statements[0].sql, /sender_wallet_address/);
  assert.match(DB.statements.at(-1).sql, /crypto_payment_confirmed/);
});

test("uses admin-owned-product fallback and gives admin all when there is no external affiliate", async () => {
  const DB = db({ context: { ownerUserId: "admin-1", ownerRole: "admin", referrerUserId: null } });
  const { response } = await call({ database: DB });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.commissions, [{ beneficiaryRole: "admin", amountMGA: 10000 }]);
  assert.equal(DB.statements.filter(s => /INSERT INTO commission_ledger/.test(s.sql)).length, 1);
});

test("same paid transaction retry is idempotent and creates no additional ledger entries", async () => {
  const DB = db({ attempt: { status: "paid", purchaseStatus: "paid", transactionHash: txHash } });
  const { response } = await call({ database: DB });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).idempotent, true);
  assert.equal(DB.statements.length, 0);
});

test("paid purchase cannot be confirmed with a different transaction hash", async () => {
  const DB = db({ attempt: { status: "paid", purchaseStatus: "paid", transactionHash: txHash } });
  const { response } = await call({ database: DB, requestHash: otherTxHash });
  assert.equal(response.status, 409);
  assert.equal(DB.statements.length, 0);
});

test("rejects a transaction hash already assigned to another purchase", async () => {
  const DB = db({ usedHash: { purchaseId: "22222222-2222-4222-8222-222222222222" } });
  const { response } = await call({ database: DB });
  assert.equal(response.status, 409);
  assert.equal(DB.statements.length, 0);
});

test("rejects a transfer with an incorrect amount", async () => {
  const DB = db();
  const { response } = await call({
    database: DB,
    rpcOverrides: {
      eth_getTransactionReceipt: {
        transactionHash: txHash, status: "0x1", blockNumber: "0x100",
        logs: [{
          address: contract,
          topics: [
            "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
            topicAddress(buyer), topicAddress(recipient)
          ],
          data: "0x01"
        }]
      }
    }
  });
  assert.equal(response.status, 422);
  assert.equal(DB.statements.length, 0);
});

test("does not settle before 12 confirmations", async () => {
  const DB = db();
  const { response } = await call({ database: DB, rpcOverrides: { eth_blockNumber: "0x105" } });
  assert.equal(response.status, 202);
  assert.equal(DB.statements.length, 0);
});

test("rejects an RPC configured for another chain", async () => {
  const DB = db();
  const { response } = await call({ database: DB, rpcOverrides: { eth_chainId: "0x1" } });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
});
