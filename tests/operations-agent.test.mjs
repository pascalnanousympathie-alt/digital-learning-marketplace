import test from "node:test";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { PREVIEW_ORIGIN, runOperationsAgent } from "../scripts/operations-agent.mjs";

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function smokeResponse(path) {
  if (path === "/") {
    return new Response("<!doctype html><html></html>", {
      status: 200, headers: { "content-type": "text/html; charset=utf-8" }
    });
  }
  if (path === "/api/me" || path === "/api/admin/moderation") {
    return response({ error: "Unauthorized" }, 401);
  }
  return null;
}

function baseEnv(overrides = {}) {
  return {
    OPS_AGENT_PREVIEW_ORIGIN: PREVIEW_ORIGIN,
    MEDIA_SCAN_STATUS_SECRET: "status-secret-for-operations-agent-tests",
    MEDIA_SCAN_RUNNER_SECRET: "runner-secret-for-operations-agent-tests-32-bytes",
    MEDIA_SCAN_CALLBACK_SECRET: "callback-secret-for-operations-agent-tests-32-bytes",
    B2_READONLY_KEY_ID: "key-id-123456",
    B2_READONLY_APPLICATION_KEY: "application-key-1234567890",
    B2_READONLY_BUCKET_NAME: "academie-numerique-private",
    PRIVATE_MEDIA_SCAN_ENABLED: "true",
    PRIVATE_MEDIA_SCAN_CONSENT_APPROVED: "true",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED: "true",
    PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED: "true",
    PRIVATE_MEDIA_SCAN_OWNER_APPROVED: "true",
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED: "true",
    B2_READONLY_PREFIX: "products/",
    B2_READONLY_PERMISSIONS: "readFiles",
    B2_READONLY_SCOPE_VERIFIED: "true",
    GITHUB_TOKEN: "test-token",
    GITHUB_REPOSITORY: "owner/repo",
    ...overrides
  };
}

function queue(counts = {}) {
  return {
    counts: {
      pending: 1, running: 0, completed: 0, failed: 0, expired: 0, staleJobs: 0,
      ...counts
    }
  };
}

function readiness(overrides = {}) {
  return {
    schemaVersion: 1,
    ready: true,
    blockers: [],
    checks: { sellerConsentPerJobEnforcementImplemented: true },
    policy: {
      id: "academie-private-media-scan",
      version: 1,
      status: "approved",
      environment: "preview",
      target: { bucket: "academie-numerique-private", prefix: "products/", permissions: ["readFiles"] },
      secrets: [
        "MEDIA_SCAN_STATUS_SECRET", "MEDIA_SCAN_RUNNER_SECRET",
        "MEDIA_SCAN_CALLBACK_SECRET", "B2_READONLY_KEY_ID",
        "B2_READONLY_APPLICATION_KEY", "B2_READONLY_BUCKET_NAME"
      ],
      approvals: [
        "PRIVATE_MEDIA_SCAN_ENABLED", "PRIVATE_MEDIA_SCAN_CONSENT_APPROVED",
        "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED", "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
        "PRIVATE_MEDIA_SCAN_OWNER_APPROVED", "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED"
      ],
      records: { sellerConsent: { perJobEnforcementRequired: true, perJobEnforcementImplemented: true } },
      safety: {
        credentialsReturnedByApi: false, scanEnabledByDefault: false,
        sellerConsentRequiredPerJob: true, perFileConsentPersistedInD1: true, cleanResultPublishesProduct: false,
        productionAllowed: false
      },
      ...overrides
    }
  };
}


test("runs fixed Preview diagnostics and dispatches only when queue and all gates are ready", async () => {
  const calls = [];
  let dispatches = 0;
  const report = await runOperationsAgent({
    env: baseEnv(),
    dispatchWorkflow: async () => { dispatches++; return { dispatched: true }; },
    fetchImpl: async (url, init = {}) => {
      const path = new URL(url).pathname;
      calls.push({ path, method: init.method || "GET" });
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({ payments: "disabled" });
      if (path === "/api/products") return response({ items: [] });
      if (path === "/api/internal/media-scan-readiness") return response(readiness());
      if (path === "/api/internal/media-scan-status") return response(queue());
      throw new Error("unexpected URL");
    }
  });
  assert.equal(report.status, "ok");
  assert.equal(report.dispatch, "dispatched");
  assert.equal(dispatches, 1);
  assert.deepEqual(calls.map(x => x.path), [
    "/api/health", "/api/config", "/api/products", "/", "/api/me",
    "/api/admin/moderation", "/api/internal/media-scan-readiness", "/api/internal/media-scan-status"
  ]);
  assert.ok(calls.every(x => x.method === "GET"));
});

test("does not dispatch when any explicit privacy or processor approval is missing", async () => {
  let dispatches = 0;
  const report = await runOperationsAgent({
    env: baseEnv({ PRIVATE_MEDIA_SCAN_CONSENT_APPROVED: "false" }),
    dispatchWorkflow: async () => { dispatches++; return { dispatched: true }; },
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({});
      if (path === "/api/products") return response({ items: [] });
      if (path === "/api/internal/media-scan-readiness") return response(readiness());
      if (path === "/api/internal/media-scan-status") return response(queue());
      throw new Error("unexpected URL");
    }
  });
  assert.equal(dispatches, 0);
  assert.ok(report.blockers.includes("approval_missing:PRIVATE_MEDIA_SCAN_CONSENT_APPROVED"));
  assert.equal(report.dispatch, "blocked_by_explicit_gates");
});

test("does not dispatch when any scanner credential is missing", async () => {
  let dispatches = 0;
  const report = await runOperationsAgent({
    env: baseEnv({ B2_READONLY_APPLICATION_KEY: "" }),
    dispatchWorkflow: async () => { dispatches++; return { dispatched: true }; },
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({});
      if (path === "/api/products") return response({ items: [] });
      if (path === "/api/internal/media-scan-readiness") return response(readiness());
      if (path === "/api/internal/media-scan-status") return response(queue());
      throw new Error("unexpected URL");
    }
  });
  assert.equal(dispatches, 0);
  assert.ok(report.blockers.includes("scanner_secret_missing:B2_READONLY_APPLICATION_KEY"));
});

test("recovers expired pending/running jobs and refreshes queue counts", async () => {
  const methods = [];
  let refreshed = false;
  const report = await runOperationsAgent({
    env: baseEnv(),
    dispatchWorkflow: async () => ({ dispatched: false, reason: "scanner_workflow_already_active" }),
    fetchImpl: async (url, init = {}) => {
      const path = new URL(url).pathname;
      methods.push({ path, method: init.method || "GET" });
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({});
      if (path === "/api/products") return response({ items: [] });
      if (path === "/api/internal/media-scan-readiness") return response(readiness());
      if (path === "/api/internal/media-scan-status" && init.method === "POST") {
        return response({ expiredJobs: 1, releasedLeases: 1 });
      }
      if (path === "/api/internal/media-scan-status") {
        if (!refreshed) { refreshed = true; return response(queue({ staleJobs: 1 })); }
        return response(queue({ pending: 0, expired: 1, staleJobs: 0 }));
      }
      throw new Error("unexpected URL");
    }
  });
  assert.equal(report.recovery, "expired_1_jobs_released_1_leases");
  assert.equal(report.queue.staleJobs, 0);
  assert.ok(methods.some(x => x.path === "/api/internal/media-scan-status" && x.method === "POST"));
});

test("rejects any non-canonical Preview origin before making network requests", async () => {
  let called = false;
  const report = await runOperationsAgent({
    env: baseEnv({ OPS_AGENT_PREVIEW_ORIGIN: "https://attacker.example" }),
    fetchImpl: async () => { called = true; throw new Error("network must not run"); }
  });
  assert.equal(called, false);
  assert.equal(report.status, "blocked");
  assert.deepEqual(report.blockers, ["preview_origin_not_allowlisted"]);
});

test("fails closed when queue status secret is unavailable", async () => {
  const report = await runOperationsAgent({
    env: baseEnv({ MEDIA_SCAN_STATUS_SECRET: "" }),
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({});
      if (path === "/api/products") return response({ items: [] });
      throw new Error("unexpected URL");
    }
  });
  assert.equal(report.status, "blocked");
  assert.ok(report.blockers.includes("scanner_status_secret_missing"));
});

test("does not read queue or dispatch when the central policy API reports a blocker", async () => {
  let queueReads = 0;
  let dispatches = 0;
  const report = await runOperationsAgent({
    env: baseEnv(),
    dispatchWorkflow: async () => { dispatches++; return { dispatched: true }; },
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({});
      if (path === "/api/products") return response({ items: [] });
      if (path === "/api/internal/media-scan-readiness") {
        return response({ ...readiness(), ready: false, blockers: ["sellerConsentPerJobEnforcementImplemented"] });
      }
      if (path === "/api/internal/media-scan-status") { queueReads++; return response(queue()); }
      throw new Error("unexpected URL");
    }
  });
  assert.equal(queueReads, 0);
  assert.equal(dispatches, 0);
  assert.equal(report.status, "blocked");
  assert.ok(report.blockers.includes("readiness_blocked:sellerConsentPerJobEnforcementImplemented"));
});

test("rejects a policy manifest with an expanded B2 permission scope", async () => {
  let queueReads = 0;
  const report = await runOperationsAgent({
    env: baseEnv(),
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({});
      if (path === "/api/products") return response({ items: [] });
      if (path === "/api/internal/media-scan-readiness") {
        return response(readiness({ target: { bucket: "academie-numerique-private", prefix: "products/", permissions: ["readFiles", "listBuckets"] } }));
      }
      if (path === "/api/internal/media-scan-status") { queueReads++; return response(queue()); }
      throw new Error("unexpected URL");
    }
  });
  assert.equal(queueReads, 0);
  assert.equal(report.status, "blocked");
  assert.ok(report.blockers.includes("scanner_readiness_manifest_unavailable"));
});

test("rejects a ready response that contradicts the per-file consent policy", async () => {
  const report = await runOperationsAgent({
    env: baseEnv(),
    fetchImpl: async url => {
      const path = new URL(url).pathname;
      const smoke = smokeResponse(path);
      if (smoke) return smoke;
      if (path === "/api/health") return response({ ok: true });
      if (path === "/api/config") return response({});
      if (path === "/api/products") return response({ items: [] });
      if (path === "/api/internal/media-scan-readiness") {
        return response({
          ...readiness({ records: { sellerConsent: { perJobEnforcementRequired: true, perJobEnforcementImplemented: false } } }),
          checks: { sellerConsentPerJobEnforcementImplemented: false }
        });
      }
      throw new Error("queue must not be queried for an inconsistent policy");
    }
  });
  assert.equal(report.status, "blocked");
  assert.ok(report.blockers.includes("scanner_policy_ready_flag_inconsistent"));
});

test("CLI exits non-zero when the operations cycle is blocked", () => {
  const result = spawnSync(process.execPath, ["scripts/operations-agent.mjs"], {
    encoding: "utf8",
    env: {
      ...process.env,
      OPS_AGENT_PREVIEW_ORIGIN: "https://attacker.example",
      GITHUB_STEP_SUMMARY: ""
    },
    timeout: 10_000
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /"status":"blocked"/);
});
