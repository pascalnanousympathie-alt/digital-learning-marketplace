import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet as getWithdrawals, onRequestPost } from "../functions/api/me/withdrawals.js";
import { onRequestGet as getAdminQueue } from "../functions/api/admin/withdrawals.js";
import { onRequestPost as reviewWithdrawal } from "../functions/api/admin/withdrawals/[id]/review.js";

const clientId = "withdrawals-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "withdrawals-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "withdrawals-test-key" });
  const claims = encode({
    iss: "https://accounts.google.com", aud: clientId, sub: "withdrawal-user",
    email: "member@example.test", email_verified: true,
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600
  });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeEnv({ role = "member", kycStatus = "not_started", limits = true, allowInsert = true, existing = null } = {}) {
  const state = { user: { id: "user-1", displayName: "Member", role, kycStatus }, existing, created: null, batchCalls: 0, audit: [], allowInsert, review: null };
  const DB = {
    prepare(sql) {
      let args = [];
      const statement = {
        sql,
        bind(...values) { args = values; statement.args = values; return statement; },
        async run() {
          if (sql.includes("INSERT INTO users")) return { meta: { changes: 1 } };
          return { meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("SELECT id, display_name AS displayName")) return state.user;
          if (sql.includes("FROM withdrawal_requests") && sql.includes("WHERE id = ? AND user_id = ?")) {
            if (state.created && args[0] === state.created.id) return state.created;
            return state.existing;
          }
          return null;
        },
        async all() {
          if (sql.includes("FROM withdrawal_requests")) return { results: state.created ? [state.created] : [] };
          return { results: [] };
        }
      };
      return statement;
    },
    async batch(statements) {
      state.batchCalls++;
      const reviewStatement = statements.find(item => item.sql.includes("UPDATE withdrawal_requests"));
      if (reviewStatement) {
        state.review = reviewStatement.args;
        return [{ meta: { changes: 1 } }, { meta: { changes: 1 } }];
      }
      const requestStatement = statements.find(item => item.sql.includes("INSERT INTO withdrawal_requests"));
      const auditStatement = statements.find(item => item.sql.includes("INSERT INTO audit_log"));
      if (state.allowInsert && requestStatement) {
        const [id, amountMinor, userId] = requestStatement.args;
        state.created = {
          id, amountMinor, currency: "MGA", status: "compliance_hold",
          riskReason: state.user.kycStatus === "verified" ? "manual_risk_review_required" : "kyc_not_verified",
          createdAt: new Date().toISOString(), userId
        };
        state.audit.push(auditStatement?.args?.[2]);
        return [{ meta: { changes: 1 } }, { meta: { changes: 1 } }];
      }
      return [{ meta: { changes: 0 } }, { meta: { changes: 0 } }];
    }
  };
  const env = { DB, GOOGLE_CLIENT_ID: clientId, state };
  if (limits) {
    env.WITHDRAWAL_DAILY_LIMIT_MGA = "100000";
    env.WITHDRAWAL_MAX_REQUESTS_PER_DAY = "2";
  }
  return env;
}

async function expectedRequestId(userId, key) {
  const bytes = new Uint8Array(await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(userId + "\\u0000" + key)
  )).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return hex.slice(0,8) + "-" + hex.slice(8,12) + "-" + hex.slice(12,16) + "-" + hex.slice(16,20) + "-" + hex.slice(20);
}

async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(String(url), "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      headers: { "cache-control": "public, max-age=300" }
    });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}

function request(body = { amountMinor: 5000, currency: "MGA" }, key = "withdrawal-test-001") {
  return new Request("https://marketplace.test/api/me/withdrawals", {
    method: "POST",
    headers: {
      authorization: "Bearer " + token(),
      "content-type": "application/json",
      "idempotency-key": key
    },
    body: JSON.stringify(body)
  });
}

test("withdrawal intake is disabled until operator limits are configured", async () => withKeys(async () => {
  const env = makeEnv({ limits: false });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 503);
  assert.equal(env.state.batchCalls, 0);
}));

test("withdrawal history reports a boolean request gate without exposing configured limits", async () => withKeys(async () => {
  const env = makeEnv({ limits: false });
  const response = await getWithdrawals({
    request: new Request("https://marketplace.test/api/me/withdrawals", {
      headers: { authorization: "Bearer " + token() }
    }),
    env
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.requestEnabled, false);
  assert.equal(typeof payload.disabledReason, "string");
  assert.equal("dailyLimit" in payload, false);
  assert.equal("maxRequests" in payload, false);
}));

test("withdrawal request is always held and never pays out", async () => withKeys(async () => {
  const env = makeEnv({ kycStatus: "not_started" });
  const response = await onRequestPost({ request: request(), env });
  const payload = await response.json();
  assert.equal(response.status, 202);
  assert.equal(payload.request.status, "compliance_hold");
  assert.equal(payload.request.riskReason, "kyc_not_verified");
  assert.equal(payload.payout, "disabled");
  assert.equal(env.state.audit.length, 1);
}));

test("verified KYC does not bypass manual risk review or auto-payout", async () => withKeys(async () => {
  const env = makeEnv({ kycStatus: "verified" });
  const response = await onRequestPost({ request: request(), env });
  const payload = await response.json();
  assert.equal(response.status, 202);
  assert.equal(payload.request.status, "compliance_hold");
  assert.equal(payload.request.riskReason, "manual_risk_review_required");
  assert.equal(payload.payout, "disabled");
}));

test("withdrawal request fails closed when available funds or daily limits fail", async () => withKeys(async () => {
  const env = makeEnv({ allowInsert: false });
  const response = await onRequestPost({ request: request(), env });
  assert.equal(response.status, 409);
  assert.equal(env.state.audit.length, 0);
}));

test("withdrawal idempotency reuses the same request without a second ledger reservation", async () => withKeys(async () => {
  const env = makeEnv({ existing: {
    id: await expectedRequestId("user-1", "withdrawal-test-001"),
    amountMinor: 5000, currency: "MGA",
    status: "compliance_hold", riskReason: "manual_risk_review_required"
  } });
  const response = await onRequestPost({ request: request(), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.reused, true);
  assert.equal(env.state.batchCalls, 0);
}));

test("member withdrawal history is private to the authenticated member", async () => withKeys(async () => {
  const env = makeEnv();
  const response = await getWithdrawals({
    request: new Request("https://marketplace.test/api/me/withdrawals", {
      headers: { authorization: "Bearer " + token() }
    }),
    env
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual(payload.items, []);
}));

test("admin queue rejects members and allows administrators", async () => withKeys(async () => {
  const memberEnv = makeEnv({ role: "member" });
  const denied = await getAdminQueue({
    request: new Request("https://marketplace.test/api/admin/withdrawals", {
      headers: { authorization: "Bearer " + token() }
    }),
    env: memberEnv
  });
  assert.equal(denied.status, 403);

  const adminEnv = makeEnv({ role: "admin" });
  const allowed = await getAdminQueue({
    request: new Request("https://marketplace.test/api/admin/withdrawals", {
      headers: { authorization: "Bearer " + token() }
    }),
    env: adminEnv
  });
  assert.equal(allowed.status, 200);
}));


test("admin can only hold or reject a withdrawal; member cannot review", async () => withKeys(async () => {
  const memberEnv = makeEnv({ role: "member" });
  const denied = await reviewWithdrawal({
    request: new Request("https://marketplace.test/api/admin/withdrawals/11111111-1111-4111-8111-111111111111/review", {
      method: "POST",
      headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
      body: JSON.stringify({ action: "reject", reason: "Risk review failed" })
    }),
    env: memberEnv,
    params: { id: "11111111-1111-4111-8111-111111111111" }
  });
  assert.equal(denied.status, 403);

  const adminEnv = makeEnv({ role: "admin" });
  const rejected = await reviewWithdrawal({
    request: new Request("https://marketplace.test/api/admin/withdrawals/11111111-1111-4111-8111-111111111111/review", {
      method: "POST",
      headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
      body: JSON.stringify({ action: "reject", reason: "Risk review failed" })
    }),
    env: adminEnv,
    params: { id: "11111111-1111-4111-8111-111111111111" }
  });
  const payload = await rejected.json();
  assert.equal(rejected.status, 200);
  assert.equal(payload.status, "rejected");
  assert.equal(payload.payout, "disabled");
  assert.equal(adminEnv.state.review[0], "rejected");
}));

test("withdrawal intake and admin review bound streamed JSON before database writes", async () => withKeys(async () => {
  const makeOversizedRequest = (url, headers = {}) => new Request(url, {
    method: "POST",
    headers: { authorization: "Bearer " + token(), "content-type": "application/json", ...headers },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(2049));
        controller.close();
      }
    }),
    duplex: "half"
  });

  const memberEnv = makeEnv();
  const intake = await onRequestPost({
    request: makeOversizedRequest("https://marketplace.test/api/me/withdrawals", { "idempotency-key": "withdrawal-test-002" }),
    env: memberEnv
  });
  assert.equal(intake.status, 413);
  assert.equal(memberEnv.state.batchCalls, 0);

  const adminEnv = makeEnv({ role: "admin" });
  const review = await reviewWithdrawal({
    request: makeOversizedRequest("https://marketplace.test/api/admin/withdrawals/11111111-1111-4111-8111-111111111111/review"),
    env: adminEnv,
    params: { id: "11111111-1111-4111-8111-111111111111" }
  });
  assert.equal(review.status, 413);
  assert.equal(adminEnv.state.batchCalls, 0);
}));

test("withdrawal review never accepts approve or paid actions", async () => withKeys(async () => {
  const env = makeEnv({ role: "admin" });
  const response = await reviewWithdrawal({
    request: new Request("https://marketplace.test/api/admin/withdrawals/11111111-1111-4111-8111-111111111111/review", {
      method: "POST",
      headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
      body: JSON.stringify({ action: "approve", reason: "Looks good" })
    }),
    env,
    params: { id: "11111111-1111-4111-8111-111111111111" }
  });
  assert.equal(response.status, 400);
  assert.equal(env.state.batchCalls, 0);
}));
