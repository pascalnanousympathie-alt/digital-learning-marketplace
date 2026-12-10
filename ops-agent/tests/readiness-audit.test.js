import test from "node:test";
import assert from "node:assert/strict";
import {
  PREVIEW_ORIGIN,
  runReadinessAudit
} from "../src/readiness-audit.js";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

test("runs only fixed GET checks against the canonical Preview origin", async () => {
  const calls = [];
  const payloads = new Map([
    ["/api/health", {
      ok: true,
      database: "configured",
      storage: "configured",
      storageProvider: "b2",
      mediaScanner: "not-configured",
      mediaScanDispatch: "not-configured",
      payments: "disabled",
      secretValue: "must-not-be-recorded"
    }],
    ["/api/config", {
      papiSandboxPaymentsEnabled: false,
      bscCheckoutEnabled: false,
      privateKey: "must-not-be-recorded"
    }],
    ["/api/products?limit=1&offset=0", { items: [] }]
  ]);

  const report = await runReadinessAudit({
    origin: PREVIEW_ORIGIN,
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      const path = new URL(url).pathname + new URL(url).search;
      return jsonResponse(payloads.get(path));
    }
  });

  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.equal(call.init.method, "GET");
    assert.equal(call.init.redirect, "error");
    assert.equal(call.init.cache, "no-store");
    assert.equal(call.init.credentials, "omit");
    assert.match(call.url, /^https:\/\/feat-github-actions-private\.academie-numerique-preview\.pages\.dev\//);
  }
  assert.equal(report.status, "degraded");
  assert.equal(report.checks.health.databaseBinding, "configured");
  assert.equal(report.checks.health.mediaScanMode, "not-configured");
  assert.equal(report.checks.catalogue.publicProductCount, 0);
  assert.ok(report.blockers.includes("media_scan_runner_not_configured"));
  assert.ok(report.blockers.includes("catalogue_empty"));
  assert.ok(report.notes.includes("papi_sandbox_disabled"));
  assert.ok(!JSON.stringify(report).includes("must-not-be-recorded"));
});

test("refuses an origin outside the one allowlisted Preview host without network access", async () => {
  let called = false;
  const report = await runReadinessAudit({
    origin: "https://attacker.example",
    fetchImpl: async () => {
      called = true;
      throw new Error("must not be called");
    }
  });

  assert.equal(called, false);
  assert.equal(report.status, "blocked");
  assert.equal(report.originAllowed, false);
  assert.deepEqual(report.blockers, ["preview_origin_not_allowlisted"]);
});

test("rejects the retired scanner Preview alias without network access", async () => {
  let called = false;
  const report = await runReadinessAudit({
    origin: "https://feat-github-actions-private.academie-numerique-preview.pages.dev",
    fetchImpl: async () => {
      called = true;
      throw new Error("network call must not occur");
    }
  });

  assert.equal(called, false);
  assert.equal(report.status, "blocked");
  assert.deepEqual(report.blockers, ["preview_origin_not_allowlisted"]);
});

test("rejects URL credentials, paths, query strings, and non-HTTPS origins", async () => {
  for (const origin of [
    "http://preview.academie-numerique-preview.pages.dev",
    "https://user:pass@preview.academie-numerique-preview.pages.dev",
    "https://scan-mainline-preview.academie-numerique-preview.pages.dev/other",
    "https://scan-mainline-preview.academie-numerique-preview.pages.dev?redirect=https://attacker.example"
  ]) {
    const report = await runReadinessAudit({
      origin,
      fetchImpl: async () => {
        throw new Error("network call must not occur");
      }
    });
    assert.equal(report.status, "blocked");
  }
});


test("reports reachable only when every readiness gate is satisfied", async () => {
  const payloads = new Map([
    ["/api/health", {
      ok: true,
      database: "configured",
      storage: "configured",
      storageProvider: "b2",
      mediaScanDispatch: "github-actions-queue",
      payments: "disabled"
    }],
    ["/api/config", {
      papiSandboxPaymentsEnabled: false,
      bscCheckoutEnabled: false
    }],
    ["/api/products?limit=1&offset=0", { items: [{ id: "approved-preview-product" }] }]
  ]);

  const report = await runReadinessAudit({
    origin: PREVIEW_ORIGIN,
    fetchImpl: async (url) => {
      const path = new URL(url).pathname + new URL(url).search;
      return jsonResponse(payloads.get(path));
    }
  });

  assert.equal(report.status, "reachable");
  assert.deepEqual(report.blockers, []);
  assert.ok(report.notes.includes("media_scan_runner_preflight_not_observable"));
});

test("sanitizes network and malformed JSON failures", async () => {
  const report = await runReadinessAudit({
    fetchImpl: async (url) => {
      if (new URL(url).pathname === "/api/health") {
        throw new Error("sensitive network details");
      }
      return new Response("not-json", { status: 502 });
    }
  });

  assert.equal(report.status, "degraded");
  assert.equal(report.checks.health.httpStatus, null);
  assert.equal(report.checks.configuration.endpointOk, false);
  assert.equal(report.checks.catalogue.endpointOk, false);
  assert.ok(!JSON.stringify(report).includes("sensitive network details"));
});
