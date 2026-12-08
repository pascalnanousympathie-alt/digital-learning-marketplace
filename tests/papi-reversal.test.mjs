import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/admin/purchases/[id]/reverse-papi.js";

const clientId = "marketplace-papi-reversal-test.apps.googleusercontent.com";
const purchaseId = "11111111-1111-4111-8111-111111111111";
const externalReference = "CASE-PAPI-2026-0001";
const providerReference = "PAPI-REFUND-0001";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "papi-reversal-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token(subject = "admin-subject") {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = encode({ alg: "RS256", typ: "JWT", kid: "papi-reversal-key" }) + "." + encode({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: subject,
    email: "reviewer@example.test",
    email_verified: true,
    iat: now,
    exp: now + 3600
  });
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function defaultPurchase(overrides = {}) {
  return {
    id: purchaseId,
    purchaseStatus: "paid",
    buyerUserId: "buyer-1",
    netPaidMGA: 12000,
    providerFeeMGA: 500,
    paymentStatus: "paid",
    providerPaymentStatus: "SUCCESS",
    paymentMethod: "MVOLA",
    papiPaymentReference: "papi-payment-0001",
    isTestMode: 1,
    amountMGA: 12000,
    attemptFeeMGA: 500,
    ...overrides
  };
}

function defaultBody(overrides = {}) {
  return {
    kind: "refund",
    reason: "Refund confirmed in the Papi merchant dashboard.",
    externalReference,
    providerReference,
    ...overrides
  };
}

function makeDb({
  role = "admin",
  existing = null,
  usedReference = null,
  usedProviderReference = null,
  purchase = defaultPurchase(),
  commissions = [],
  overdraw = false
} = {}) {
  const statements = [];
  const queries = [];
  let batches = 0;
  const DB = {
    statements,
    queries,
    get batches() { return batches; },
    prepare(sql) {
      let args = [];
      return {
        sql,
        args,
        bind(...values) { args = values; this.args = values; return this; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          queries.push({ sql, args });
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
          if (sql.includes("payment_provider = 'papi' AND provider_reference")) return usedProviderReference;
          if (sql.includes("FROM purchases p") && sql.includes("JOIN papi_payment_attempts a")) return purchase;
          return null;
        },
        async all() {
          queries.push({ sql, args });
          if (sql.includes("FROM commission_ledger c")) return { results: commissions };
          return { results: [] };
        }
      };
    },
    async batch(items) {
      batches += 1;
      statements.push(...items);
      if (overdraw) throw new Error("active wallet account cannot be overdrawn");
      return items.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return DB;
}

async function call({
  DB = makeDb(),
  body = defaultBody(),
  subject = "admin-subject"
} = {}) {
  globalThis.fetch = async url => {
    assert.equal(String(url), "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public,max-age=300" }
    });
  };
  try {
    const request = new Request("https://marketplace.test/api/admin/purchases/" + purchaseId + "/reverse-papi", {
      method: "POST",
      headers: {
        authorization: "Bearer " + token(subject),
        "content-type": "application/json"
      },
      body: JSON.stringify(body)
    });
    return {
      response: await onRequestPost({
        request,
        env: { DB, GOOGLE_CLIENT_ID: clientId },
        params: { id: purchaseId }
      }),
      DB
    };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("Papi refund reconciliation is admin-only and does not call an external payout API", async () => {
  const DB = makeDb({ role: "member" });
  const { response } = await call({ DB, subject: "member-subject" });
  assert.equal(response.status, 403);
  assert.equal(DB.batches, 0);
  assert.equal(DB.statements.length, 0);
});

test("Papi refund records external evidence and reverses commissions through balanced MGA ledger entries", async () => {
  const DB = makeDb({
    commissions: [
      { id: "commission-available", beneficiaryUserId: "seller-1", beneficiaryRole: "seller", amountMGA: 6000, status: "available", walletPosted: 1 },
      { id: "commission-affiliate-pending", beneficiaryUserId: "affiliate-1", beneficiaryRole: "affiliate", amountMGA: 3000, status: "pending", walletPosted: 0 },
      { id: "commission-admin-pending", beneficiaryUserId: "admin-1", beneficiaryRole: "admin", amountMGA: 3000, status: "pending", walletPosted: 0 }
    ]
  });
  const { response } = await call({ DB });
  const payload = await response.json();
  assert.equal(response.status, 200, JSON.stringify(payload));
  assert.deepEqual(payload, {
    status: "refunded",
    provider: "papi",
    reversedCommissions: 3,
    payout: "disabled"
  });
  assert.equal(DB.batches, 1);
  const sql = DB.statements.map(statement => statement.sql).join("\n");
  assert.match(sql, /INSERT INTO purchase_reversals/);
  assert.match(sql, /payment_provider, provider_reference/);
  assert.match(sql, /UPDATE purchases SET status = \?/);
  assert.match(sql, /UPDATE commission_ledger SET status = 'reversed'/);
  assert.match(sql, /INSERT INTO wallet_transactions/);
  assert.match(sql, /INSERT INTO wallet_ledger_entries/);
  const walletReversal = DB.statements.find(statement => statement.sql.includes("INSERT INTO wallet_transactions"));
  assert.ok(walletReversal);
  assert.match(walletReversal.args[1], /^commission-reversal:/);
  const auditInsert = DB.statements.find(statement => statement.sql.includes("INSERT INTO audit_log"));
  assert.ok(auditInsert);
  assert.equal(auditInsert.args[2], "papi_refund_recorded");
  const purchaseUpdateIndex = DB.statements.findIndex(statement => statement.sql.includes("UPDATE purchases SET status = ?"));
  const auditInsertIndex = DB.statements.findIndex(statement => statement.sql.includes("INSERT INTO audit_log"));
  const lastLedgerIndex = DB.statements.reduce((last, statement, index) => (
    /UPDATE commission_ledger SET status = 'reversed'|INSERT INTO commission_ledger|INSERT INTO wallet_transactions|INSERT INTO wallet_ledger_entries|UPDATE wallet_transactions SET status = 'posted'/.test(statement.sql)
      ? index
      : last
  ), -1);
  assert.ok(purchaseUpdateIndex > lastLedgerIndex);
  assert.ok(auditInsertIndex > purchaseUpdateIndex);
  const reversalInsert = DB.statements.find(statement => statement.sql.includes("INSERT INTO purchase_reversals"));
  assert.equal(reversalInsert.args[2], externalReference);
  assert.equal(reversalInsert.args[3], "PAPI:" + providerReference);
  assert.equal(reversalInsert.args[6], providerReference);
  assert.match(walletReversal.args[1], /^commission-reversal:/);
  assert.equal(DB.statements.filter(statement => statement.sql.includes("INSERT INTO wallet_ledger_entries")).length, 2);
});

test("Papi chargeback is recorded without pretending that an external transaction hash exists", async () => {
  const DB = makeDb({
    commissions: [{
      id: "commission-admin-pending",
      beneficiaryUserId: "admin-1",
      beneficiaryRole: "admin",
      amountMGA: 12000,
      status: "pending",
      walletPosted: 0
    }]
  });
  const { response } = await call({
    DB,
    body: defaultBody({
      kind: "chargeback",
      externalReference: "CASE-PAPI-2026-0002",
      providerReference: "PAPI-CHARGEBACK-0002"
    })
  });
  const payload = await response.json();
  assert.equal(response.status, 200, JSON.stringify(payload));
  assert.equal(payload.status, "chargeback");
  const statement = DB.statements.find(item => item.sql.includes("INSERT INTO purchase_reversals"));
  assert.ok(statement);
  assert.equal(statement.args[3], null);
  assert.equal(statement.args[6], "PAPI-CHARGEBACK-0002");
  const audit = DB.statements.find(item => item.sql.includes("INSERT INTO audit_log"));
  assert.ok(audit);
  assert.equal(audit.args[2], "papi_chargeback_recorded");
});

test("Papi reversal idempotency requires the same provider, kind and evidence reference", async () => {
  const DB = makeDb({
    existing: {
      id: "reversal-existing",
      kind: "refund",
      externalReference,
      paymentProvider: "papi",
      providerReference
    }
  });
  const { response } = await call({ DB });
  assert.deepEqual(await response.json(), {
    status: "refund",
    provider: "papi",
    idempotent: true
  });
  assert.equal(response.status, 200);
  assert.equal(DB.batches, 0);
  assert.equal(DB.statements.length, 0);
});

test("Papi reversal rejects reused provider evidence or external references", async () => {
  const duplicateProviderReference = await call({
    DB: makeDb({ usedProviderReference: { purchaseId: "another-purchase" } })
  });
  assert.equal(duplicateProviderReference.response.status, 409);
  assert.equal(duplicateProviderReference.DB.batches, 0);

  const duplicateExternal = await call({
    DB: makeDb({ usedReference: { purchaseId: "another-purchase" } })
  });
  assert.equal(duplicateExternal.response.status, 409);
  assert.equal(duplicateExternal.DB.batches, 0);
});

test("Papi reversal requires a fully paid sandbox purchase with exact net and provider-fee reconciliation", async () => {
  for (const purchase of [
    defaultPurchase({ purchaseStatus: "pending" }),
    defaultPurchase({ paymentStatus: "pending" }),
    defaultPurchase({ providerPaymentStatus: "FAILED" }),
    defaultPurchase({ isTestMode: 0 }),
    defaultPurchase({ papiPaymentReference: null }),
    defaultPurchase({ paymentMethod: "UNSUPPORTED" }),
    defaultPurchase({ netPaidMGA: 11999 }),
    defaultPurchase({ attemptFeeMGA: 499 })
  ]) {
    const DB = makeDb({ purchase, commissions: [] });
    const { response } = await call({ DB });
    assert.equal(response.status, 409);
    assert.equal(DB.batches, 0);
  }
});

test("Papi reversal refuses missing or mismatched commission allocations before batching", async () => {
  const missing = makeDb({ commissions: [] });
  const missingResult = await call({ DB: missing });
  assert.equal(missingResult.response.status, 503);
  assert.equal(missing.batches, 0);

  const mismatched = makeDb({
    commissions: [{
      id: "commission-mismatch",
      beneficiaryUserId: "admin-1",
      beneficiaryRole: "admin",
      amountMGA: 11999,
      status: "pending",
      walletPosted: 0
    }]
  });
  const mismatchResult = await call({ DB: mismatched });
  assert.equal(mismatchResult.response.status, 503);
  assert.equal(mismatched.batches, 0);
});

test("Papi reversal refuses reserved or unreconciled available commissions", async () => {
  const reserved = makeDb({
    commissions: [
      { id: "commission-reserved", beneficiaryUserId: "seller-1", beneficiaryRole: "seller", amountMGA: 6000, status: "reserved", walletPosted: 1 },
      { id: "commission-admin-pending", beneficiaryUserId: "admin-1", beneficiaryRole: "admin", amountMGA: 6000, status: "pending", walletPosted: 0 }
    ]
  });
  const reservedResult = await call({ DB: reserved });
  assert.equal(reservedResult.response.status, 409);
  assert.equal(reserved.batches, 0);

  const unposted = makeDb({
    commissions: [
      { id: "commission-unposted", beneficiaryUserId: "seller-1", beneficiaryRole: "seller", amountMGA: 6000, status: "available", walletPosted: 0 },
      { id: "commission-admin-pending", beneficiaryUserId: "admin-1", beneficiaryRole: "admin", amountMGA: 6000, status: "pending", walletPosted: 0 }
    ]
  });
  const unpostedResult = await call({ DB: unposted });
  assert.equal(unpostedResult.response.status, 503);
  assert.equal(unposted.batches, 0);
});

test("Papi reversal rejects an MGA wallet overdraft without acknowledging the reversal", async () => {
  const DB = makeDb({
    overdraw: true,
    commissions: [
      { id: "commission-available", beneficiaryUserId: "seller-1", beneficiaryRole: "seller", amountMGA: 6000, status: "available", walletPosted: 1 },
      { id: "commission-admin-pending", beneficiaryUserId: "admin-1", beneficiaryRole: "admin", amountMGA: 6000, status: "pending", walletPosted: 0 }
    ]
  });
  const { response } = await call({ DB });
  assert.equal(response.status, 409);
  assert.equal(DB.batches, 1);
});
