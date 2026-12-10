import assert from "node:assert/strict";

const rawBase = process.env.PREVIEW_BASE_URL || "";
const base = new URL(rawBase);
if (base.protocol !== "https:" || !base.hostname.endsWith(".academie-numerique-preview.pages.dev")) {
  throw new Error("PREVIEW_BASE_URL must be an HTTPS Académie Numérique Preview hostname.");
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(path, expectedStatus = 200) {
  let lastError;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const response = await fetch(new URL(path, base), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000)
      });
      if (response.status === expectedStatus) return response;
      if ([429, 500, 502, 503, 504].includes(response.status) && attempt < 5) {
        lastError = new Error(`HTTP ${response.status}`);
        await sleep(5_000);
        continue;
      }
      throw new Error(`Expected HTTP ${expectedStatus} for ${path}, received ${response.status}`);
    } catch (error) {
      lastError = error;
      if (attempt < 5) await sleep(5_000);
    }
  }
  throw new Error(`Preview request failed for ${path}: ${lastError?.message || "unknown error"}`);
}

const healthResponse = await request("/api/health");
const health = await healthResponse.json();
assert.equal(health.ok, true);
assert.equal(health.database, "configured");
assert.equal(health.storage, "configured");
assert.equal(health.payments, "disabled");
console.log("PASS Preview health: D1/storage configured; payments remain disabled.");

const configResponse = await request("/api/config");
const config = await configResponse.json();
assert.equal(config.papiSandboxPaymentsEnabled, false);
assert.equal(config.bscCheckoutEnabled, false);
console.log("PASS public config: Papi sandbox and BSC checkout disabled.");

const catalogueResponse = await request("/api/products?limit=1&offset=0");
const catalogue = await catalogueResponse.json();
assert.ok(Array.isArray(catalogue.items));
console.log("PASS public catalogue API: valid JSON response; item count not disclosed.");

const adminResponse = await request("/api/admin/operations", 401);
assert.equal(adminResponse.status, 401);
console.log("PASS Admin Operations route rejects unauthenticated requests (401).");
