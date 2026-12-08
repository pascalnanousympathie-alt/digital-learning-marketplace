const BASE_URL = (process.env.PREVIEW_BASE_URL || "https://preview.academie-numerique-preview.pages.dev").replace(/\/+$/, "");
const EXPECTED_HOST = "preview.academie-numerique-preview.pages.dev";
const MAX_JSON_BYTES = 64 * 1024;
const MAX_HTML_BYTES = 512 * 1024;
const RETRIES = 20;
const RETRY_DELAY_MS = 5_000;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const base = new URL(BASE_URL);
assert(base.protocol === "https:" && base.hostname === EXPECTED_HOST && !base.username && !base.password,
  "PREVIEW_BASE_URL must be the configured stable Preview HTTPS hostname.");

async function readBoundedText(response, limit) {
  const length = response.headers.get("content-length");
  if (length !== null) {
    if (!/^[0-9]+$/.test(length) || !Number.isSafeInteger(Number(length))) {
      try { await response.body?.cancel(); } catch { /* Reject malformed response. */ }
      throw new Error("Response Content-Length is invalid.");
    }
    if (Number(length) > limit) {
      try { await response.body?.cancel(); } catch { /* Reject oversized response. */ }
      throw new Error("Response exceeded the smoke-test size limit.");
    }
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > limit - total) {
        try { await reader.cancel(); } catch { /* Reject oversized response. */ }
        throw new Error("Response exceeded the smoke-test size limit.");
      }
      total += value.byteLength;
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function request(path, { method = "GET", body, expectedStatus, maxBytes = MAX_JSON_BYTES } = {}) {
  const response = await fetch(new URL(path, BASE_URL), {
    method,
    headers: body === undefined ? { Accept: "application/json" } : {
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10_000),
    redirect: "error"
  });
  const text = await readBoundedText(response, maxBytes);
  assert(response.status === expectedStatus,
    method + " " + path + ": expected HTTP " + expectedStatus + ", received " + response.status + ".");
  return { response, text };
}

async function jsonRoute(path, expectedStatus = 200) {
  const { response, text } = await request(path, { expectedStatus });
  assert((response.headers.get("content-type") || "").toLowerCase().includes("application/json"),
    path + ": expected application/json.");
  let value;
  try { value = JSON.parse(text); }
  catch { throw new Error(path + ": response is not valid JSON."); }
  return value;
}

let health;
let lastError;
for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
  try {
    health = await jsonRoute("/api/health");
    break;
  } catch (error) {
    lastError = error;
    if (attempt < RETRIES) await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
  }
}
assert(health, "Preview health did not become ready: " + (lastError?.message || "unknown error") + ".");
assert(health.ok === true && health.service === "digital-learning-marketplace", "Health identity check failed.");
assert(health.database === "configured", "Preview D1 binding is not configured.");
assert(health.storage === "configured" && health.storageProvider === "b2", "Private B2 storage configuration is missing.");
assert(health.payments === "disabled", "Expected Preview payments to remain disabled.");
assert(health.mediaScanner === "not-configured" && health.mediaScanDispatch === "not-configured",
  "Scanner status changed; review the trusted scanner configuration before treating media as safe.");
console.log("PASS GET /api/health — D1/B2 configured; payments and media scanner fail-closed.");

const { response: home } = await request("/", { expectedStatus: 200, maxBytes: MAX_HTML_BYTES });
assert((home.headers.get("content-type") || "").toLowerCase().includes("text/html"), "Homepage did not return HTML.");
console.log("PASS GET / — homepage HTML.");

const config = await jsonRoute("/api/config");
assert(typeof config.googleClientId === "string" && config.googleClientId.length > 10, "Public Google Client ID is missing.");
assert(typeof config.turnstileSiteKey === "string" && config.turnstileSiteKey.length > 10, "Public Turnstile site key is missing.");
assert(Object.keys(config).sort().join(",") === "googleClientId,turnstileSiteKey",
  "Public config contains unexpected fields; inspect for accidental secret exposure.");
console.log("PASS GET /api/config — public keys only; no unexpected config fields.");

const catalogue = await jsonRoute("/api/products");
assert(Array.isArray(catalogue.items), "Catalogue response has no items array.");
assert(Number.isSafeInteger(catalogue.limit) && Number.isSafeInteger(catalogue.offset), "Catalogue pagination metadata is invalid.");
console.log("PASS GET /api/products — " + catalogue.items.length + " approved public listing(s) in this page.");

for (const [method, path, body] of [
  ["GET", "/api/me", undefined],
  ["GET", "/api/admin/moderation", undefined],
  ["GET", "/api/admin/withdrawals", undefined],
  ["POST", "/api/checkout", { productId: "11111111-1111-4111-8111-111111111111" }],
  ["POST", "/api/crypto/confirm", {
    purchaseId: "11111111-1111-4111-8111-111111111111",
    transactionHash: "0x" + "a".repeat(64),
    walletAddress: "0x" + "b".repeat(40)
  }],
  ["POST", "/api/me/withdrawals", { amountMinor: 1, currency: "MGA" }]
]) {
  await request(path, { method, body, expectedStatus: 401 });
  console.log("PASS " + method + " " + path + " — unauthenticated request rejected (401).");
}

console.log("PREVIEW HTTP SMOKE PASS — public routes respond and protected routes reject unauthenticated access.");
