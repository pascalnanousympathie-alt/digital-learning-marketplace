import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/purchases/[id]/reverse.js";

const clientId = "marketplace-reversal-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "reversal-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const purchaseId = "11111111-1111-4111-8111-111111111111";
const buyer = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const merchant = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const contract = "0x55d398326f99059fF775485246999027B3197955";
const originalHash = "0x" + "a".repeat(64);
const refundHash = "0x" + "b".repeat(64);
const amount = "2400000000000000000";
const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const topicAddress = address => "0x" + address.slice(2).padStart(64, "0");

function token(subject = "admin-subject") {
  const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = `${enc({ alg: "RS256", typ: "JWT", kid: "reversal-key" })}.${enc({
    iss: "https://accounts.google.com", aud: clientId, sub: subject,
    email: "admin@example.test", email_verified: true, iat: now, exp: now + 3600
  })}`;
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")}`;
}

function defaultPurchase() {
  return {
    id: purchaseId,
    purchaseStatus: "paid",
    buyerUserId: "buyer-1",
    paymentStatus: "paid",
    paymentTransactionHash: originalHash,
    expectedAmount: amount,
    tokenContract: contract,
    recipient: merchant,
    senderWalletAddress: buyer
  };
}

function makeDb({
  role = "admin",
  existing = null,
  usedReference = null,
  usedHash = null,
  purchase = defaultPurchase(),
  commissions = []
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
            return {
              id: role === "admin" ? "admin-1" : "member-1",
              displayName: "Test Account",
              role,
              kycStatus: "verified"
            };
          }
          if (sql.includes("FROM purchase_reversals") && sql.includes("WHERE purchase_id")) return existing;
          if (sql.includes("FROM purchase_reversals") && sql.includes("external_reference = ?")) return usedReference;
          if (sql.includes("FROM crypto_payment_attempts") && sql.includes("transaction_hash = ?")) return usedHash;
          if (sql.includes("FROM purchases p") && sql.includes("JOIN crypto_payment_attempts c")) return purchase;
          return null;
        },
        async all() {
          if (sql.includes("FROM commission_ledger c")) return { results: commissions };
          return { results: [] };
        }
      };
    },
    async batch(items) {
      statements.push(...items);
      return items.map(() => ({ meta: { changes: 1 } }));
    }
  };
}

async function call({
  DB = makeDb(),
  body = {
    kind: "chargeback",
    reason: "Verified dispute from the payment provider.",
    externalReference: "CASE-2026-0001"
  },
  pathId = purchaseId,
  rpcOverrides = {}
} = {}) {
  globalThis.fetch = async (url, options = {}) => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        headers: { "cache-control": "public,max-age=300" }
      });
    }
    const req = JSON.parse(options.body);
    let result;
    if (req.method === "eth_chainId") result = "0x38";
    else if (req.method === "eth_blockNumber") result = "0x10b";
    else if (req.method === "eth_getTransactionReceipt") {
      const hash = req.params[0].toLowerCase();
      const isOriginal = hash === originalHash;
      const sender = isOriginal ? buyer : merchant;
      const recipient = isOriginal ? merchant : buyer;
      result = {
        transactionHash: hash,
        status: "0x1",
        blockNumber: "0x100",
        logs: [{
          address: contract,
          topics: [transferTopic, topicAddress(sender), topicAddress(recipient)],
          data: "0x" + BigInt(amount).toString(16)
        }]
      };
    } else result = null;
    if (Object.hasOwn(rpcOverrides, req.method)) result = typeof rpcOverrides[req.method] === "function" ? rpcOverrides[req.method](req) : rpcOverrides[req.method];
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }));
  };
  try {
    const request = new Request("https://marketplace.test/api/admin/purchases/" + pathId + "/reverse", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token()}`,
        "content-type": "application/json"
      },
      body: JSON.stringify(body)
    });
    return {
      response: await onRequestPost({ request, env: { DB, GOOGLE_CLIENT_ID: clientId }, params: { id: pathId } }),
      DB
    };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("refund/chargeback endpoint is admin-only", async () => {
  const DB = makeDb({ role: "member" });
  const { response } = await call({ DB });
  assert.equal(response.status, 403, JSON.stringify({ body: await response.clone().json(), queries: DB.queries }));
  assert.equal(DB.statements.length, 0);
});

test("rejects malformed reversal input before any database batch", async () => {
  const DB = makeDb();
  const { response } = await call({
    DB,
    body: { kind: "refund", reason: "no", externalReference: "x" }
  });
  assert.equal(response.status, 400);
  assert.equal(DB.statements.length, 0);
});

test("chargeback reverses commissions and writes balanced MGA journal entries atomically", async () => {
  const DB = makeDb({
    commissions: [
      { id: "commission-available", beneficiaryUserId: "seller-1", beneficiaryRole: "seller", amountMGA: 2500, status: "available", walletPosted: 1 },
      { id: "commission-pending", beneficiaryUserId: "affiliate-1", beneficiaryRole: "affiliate", amountMGA: 1000, status: "pending", walletPosted: 0 }
    ]
  });
  const { response } = await call({ DB });
  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  assert.deepEqual(await response.json(), { status: "chargeback", reversedCommissions: 2 });
  assert.equal(DB.statements.length, 11);
  assert.equal(DB.statements.filter(s => /INSERT INTO purchase_reversals/.test(s.sql)).length, 1);
  assert.equal(DB.statements.filter(s => /UPDATE purchases SET status/.test(s.sql)).length, 1);
  assert.equal(DB.statements.filter(s => /UPDATE commission_ledger SET status = 'reversed'/.test(s.sql)).length, 2);
  assert.equal(DB.statements.filter(s => /INSERT INTO commission_ledger/.test(s.sql)).length, 2);
  assert.equal(DB.statements.filter(s => /INSERT INTO wallet_transactions/.test(s.sql)).length, 1);
  assert.equal(DB.statements.filter(s => /INSERT INTO wallet_ledger_entries/.test(s.sql)).length, 2);
  assert.equal(DB.statements.filter(s => /UPDATE wallet_transactions SET status/.test(s.sql)).length, 1);
  const postingCheck = DB.queries.find(sql => sql.includes("FROM commission_ledger c"));
  assert.match(postingCheck, /wt.transaction_type = 'purchase_commission'/);
  assert.match(postingCheck, /wt.reference_type = 'purchase'/);
  assert.match(postingCheck, /purchase-commission:/);
  assert.doesNotMatch(postingCheck, /wt.reference_type = 'commission'/);
});

test("refuses reversal when an available commission lacks its PR #2 wallet posting", async () => {
  const DB = makeDb({
    commissions: [{
      id: "commission-unposted",
      beneficiaryUserId: "seller-1",
      beneficiaryRole: "seller",
      amountMGA: 2500,
      status: "available",
      walletPosted: 0
    }]
  });
  const { response } = await call({ DB });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
});

test("same reversal reference is idempotent and does not post twice", async () => {
  const DB = makeDb({
    existing: {
      id: "reversal-1",
      kind: "chargeback",
      externalReference: "CASE-2026-0001",
      transactionHash: null
    }
  });
  const { response } = await call({ DB });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "chargeback", idempotent: true });
  assert.equal(DB.statements.length, 0);
});

test("refuses a commission already reserved for withdrawal", async () => {
  const DB = makeDb({
    commissions: [{
      id: "commission-reserved",
      beneficiaryUserId: "seller-1",
      beneficiaryRole: "seller",
      amountMGA: 2500,
      status: "reserved",
      walletPosted: 1
    }]
  });
  const { response } = await call({ DB });
  assert.equal(response.status, 409);
  assert.equal(DB.statements.length, 0);
});

test("refund requires the exact return BSC transfer and 12 confirmations", async () => {
  const DB = makeDb({ commissions: [] });
  const { response } = await call({
    DB,
    body: {
      kind: "refund",
      reason: "Full customer refund approved.",
      externalReference: "REFUND-2026-0001",
      transactionHash: refundHash
    }
  });
  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  assert.deepEqual(await response.json(), { status: "refunded", reversedCommissions: 0 });
  assert.equal(DB.statements.length, 3);
});

test("refund is refused when the on-chain transfer does not match the buyer", async () => {
  const DB = makeDb({ commissions: [] });
  const { response } = await call({
    DB,
    body: {
      kind: "refund",
      reason: "Full customer refund approved.",
      externalReference: "REFUND-2026-0002",
      transactionHash: refundHash
    },
    rpcOverrides: {
      eth_getTransactionReceipt: req => req.params[0] === originalHash ? {
        transactionHash: originalHash,
        status: "0x1",
        blockNumber: "0x100",
        logs: [{
          address: contract,
          topics: [transferTopic, topicAddress(buyer), topicAddress(merchant)],
          data: "0x" + BigInt(amount).toString(16)
        }]
      } : {
        transactionHash: refundHash,
        status: "0x1",
        blockNumber: "0x100",
        logs: [{
          address: contract,
          topics: [transferTopic, topicAddress(merchant), topicAddress(merchant)],
          data: "0x" + BigInt(amount).toString(16)
        }]
      }
    }
  });
  assert.equal(response.status, 422);
  assert.equal(DB.statements.length, 0);
});

test("refund remains pending until 12 confirmations", async () => {
  const DB = makeDb({ commissions: [] });
  const { response } = await call({
    DB,
    body: {
      kind: "refund",
      reason: "Full customer refund approved.",
      externalReference: "REFUND-2026-0003",
      transactionHash: refundHash
    },
    rpcOverrides: { eth_blockNumber: "0x105" }
  });
  assert.equal(response.status, 202);
  assert.equal(DB.statements.length, 0);
});

test("a competing chargeback cannot attribute its own evidence to the winner", async () => {
  const DB = makeDb();
  const { response } = await call({ DB });
  assert.equal(response.status, 200);
  const audit = DB.statements.find(s => s.sql.includes("INSERT INTO audit_log"));
  const reversalId = DB.statements[0].args[0];
  const sql = new DatabaseSync(":memory:");
  try {
    sql.exec(`
      CREATE TABLE purchases (id TEXT PRIMARY KEY, status TEXT);
      CREATE TABLE purchase_reversals (id TEXT PRIMARY KEY, purchase_id TEXT);
      CREATE TABLE audit_log (id TEXT, actor_user_id TEXT, action TEXT, resource_type TEXT, resource_id TEXT, metadata_json TEXT);
    `);
    sql.prepare("INSERT INTO purchases VALUES (?, 'chargeback')").run(purchaseId);
    sql.prepare("INSERT INTO purchase_reversals VALUES ('other-reversal', ?)").run(purchaseId);
    assert.equal(sql.prepare(audit.sql).run(...audit.args).changes, 0);
    sql.prepare("UPDATE purchase_reversals SET id = ?").run(reversalId);
    assert.equal(sql.prepare(audit.sql).run(...audit.args).changes, 1);
  } finally {
    sql.close();
  }
});
