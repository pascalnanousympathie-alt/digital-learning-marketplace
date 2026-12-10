import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/internal/media-scan-status.js";

const secret = "status-secret-for-tests-with-at-least-32-bytes";

function request(authorization = `Bearer ${secret}`) {
  return new Request("https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-status", {
    method: "GET",
    headers: { authorization }
  });
}

function env({ secretValue = secret, fail = false } = {}) {
  const state = { called: 0, sql: "", args: [] };
  const DB = {
    prepare(sql) {
      state.sql = sql;
      return {
        bind(...args) { state.args = args; return this; },
        async first() {
          state.called++;
          if (fail) throw new Error("private SQL error must not escape");
          return { pending: 2, running: 1, completed: 4, failed: 1, expired: 3, staleRunning: 1 };
        }
      };
    }
  };
  return { env: { DB, MEDIA_SCAN_STATUS_SECRET: secretValue }, state };
}

test("queue status rejects missing or incorrect credentials before querying D1", async () => {
  const { env: configured, state } = env();
  assert.equal((await onRequestGet({ request: request(""), env: configured })).status, 401);
  assert.equal(state.called, 0);
  assert.equal((await onRequestGet({ request: request(), env: { DB: configured.DB } })).status, 503);
  assert.equal(state.called, 0);
});

test("queue status returns aggregate counts only and uses a read-only SELECT", async () => {
  const { env: configured, state } = env();
  const response = await onRequestGet({ request: request(), env: configured });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.counts, {
    pending: 2, running: 1, completed: 4, failed: 1, expired: 3, staleRunning: 1
  });
  assert.match(state.sql, /^\s*SELECT/i);
  assert.doesNotMatch(state.sql, /INSERT|UPDATE|DELETE|object_key|media_id|seller|email/i);
  assert.equal(state.args.length, 1);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.ok(!JSON.stringify(body).includes("products/"));
});

test("queue status sanitizes database failures", async () => {
  const { env: configured } = env({ fail: true });
  const response = await onRequestGet({ request: request(), env: configured });
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("private SQL error"));
});

test("queue status rejects invalid aggregate values", async () => {
  const { env: configured } = env();
  configured.DB.prepare = () => ({ bind() { return this; }, async first() {
    return { pending: -1, running: 0, completed: 0, failed: 0, expired: 0, staleRunning: 0 };
  }});
  const response = await onRequestGet({ request: request(), env: configured });
  assert.equal(response.status, 503);
});
