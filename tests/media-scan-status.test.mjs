import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "../functions/api/internal/media-scan-status.js";

const secret = "status-secret-for-tests-with-at-least-32-bytes";

function request(method = "GET", authorization = `Bearer ${secret}`, body = undefined) {
  return new Request("https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-status", {
    method,
    headers: { authorization },
    ...(body === undefined ? {} : { body })
  });
}

function makeEnv({ fail = false } = {}) {
  const state = { selectSql: "", selectCalls: 0, batchSql: [], batchArgs: [] };
  const DB = {
    prepare(sql) {
      return {
        sql,
        bind(...args) { this.args = args; return this; },
        async first() {
          state.selectCalls++;
          state.selectSql = sql;
          if (fail) throw new Error("private SQL error must not escape");
          return { pending: 2, running: 1, completed: 4, failed: 1, expired: 3, staleJobs: 1 };
        }
      };
    },
    async batch(statements) {
      state.batchSql = statements.map(item => item.sql);
      state.batchArgs = statements.map(item => item.args);
      if (fail) throw new Error("private SQL error must not escape");
      return [{ meta: { changes: 2 } }, { meta: { changes: 1 } }, { meta: { changes: 2 } }];
    }
  };
  return {
    env: {
      DB,
      MEDIA_SCAN_STATUS_SECRET: secret,
      OPERATIONS_AGENT: { fetch: async () => new Response(null, { status: 204 }) }
    },
    state
  };
}

test("queue status rejects missing or incorrect credentials before querying D1", async () => {
  const { env, state } = makeEnv();
  assert.equal((await onRequestGet({ request: request("GET", ""), env })).status, 401);
  assert.equal(state.selectCalls, 0);
  assert.equal((await onRequestGet({ request: request(), env: { DB: env.DB } })).status, 503);
  assert.equal(state.selectCalls, 0);
});

test("queue status requires the Preview-only Operations Agent binding", async () => {
  const { env } = makeEnv();
  delete env.OPERATIONS_AGENT;
  const response = await onRequestGet({ request: request(), env });
  assert.equal(response.status, 503);
});

test("queue status returns aggregate counts only and uses a read-only SELECT", async () => {
  const { env, state } = makeEnv();
  const response = await onRequestGet({ request: request(), env });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.counts, {
    pending: 2, running: 1, completed: 4, failed: 1, expired: 3, staleJobs: 1
  });
  assert.match(state.selectSql, /^\s*SELECT/i);
  assert.match(state.selectSql, /status IN \('pending','running'\)/);
  assert.doesNotMatch(state.selectSql, /INSERT|UPDATE|DELETE|object_key|media_id|seller|email/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.ok(!JSON.stringify(body).includes("products/"));
});

test("queue status sanitizes database failures", async () => {
  const { env } = makeEnv({ fail: true });
  const response = await onRequestGet({ request: request(), env });
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("private SQL error"));
});

test("queue status rejects invalid aggregate values", async () => {
  const { env } = makeEnv();
  env.DB.prepare = () => ({ bind() { return this; }, async first() {
    return { pending: -1, running: 0, completed: 0, failed: 0, expired: 0, staleJobs: 0 };
  }});
  const response = await onRequestGet({ request: request(), env });
  assert.equal(response.status, 503);
});

test("recovery requires the secret and rejects caller-controlled bodies", async () => {
  const { env, state } = makeEnv();
  assert.equal((await onRequestPost({ request: request("POST", ""), env })).status, 401);
  assert.equal((await onRequestPost({ request: request("POST", `Bearer ${secret}`, "{}"), env })).status, 400);
  assert.equal(state.batchSql.length, 0);
});

test("recovery expires only stale pending/running jobs and releases their leases", async () => {
  const { env, state } = makeEnv();
  const response = await onRequestPost({ request: request("POST"), env });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(typeof body.recoveredAt, "string");
  assert.equal(body.expiredJobs, 2);
  assert.equal(body.releasedLeases, 1);
  assert.match(state.batchSql[0], /status IN \('pending','running'\)/);
  assert.match(state.batchSql[0], /julianday\(expires_at\) <= julianday\(\?\)/);
  assert.match(state.batchSql[1], /lease_token = NULL, lease_until = NULL/);
  assert.match(state.batchSql[1], /NOT EXISTS/);
  assert.match(state.batchSql[2], /INSERT INTO audit_log/);
  assert.doesNotMatch(state.batchSql.join("\n"), /DELETE FROM|UPDATE media_assets|review_status\s*=|UPDATE products/i);
});

test("recovery sanitizes D1 failures and remains Preview-only", async () => {
  const { env } = makeEnv({ fail: true });
  const response = await onRequestPost({ request: request("POST"), env });
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("private SQL error"));
  delete env.OPERATIONS_AGENT;
  assert.equal((await onRequestPost({ request: request("POST"), env })).status, 503);
});
