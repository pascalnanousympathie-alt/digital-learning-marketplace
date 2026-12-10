export const PREVIEW_ORIGIN = "https://preview.academie-numerique-preview.pages.dev";

const ALLOWED_ORIGIN = PREVIEW_ORIGIN;
const REQUEST_TIMEOUT_MS = 6_000;

function safeEnum(value, allowed) {
  return typeof value === "string" && allowed.includes(value) ? value : "unknown";
}

function normalizeOrigin(rawOrigin) {
  try {
    const url = new URL(rawOrigin);
    if (
      url.protocol !== "https:" ||
      url.origin !== ALLOWED_ORIGIN ||
      url.pathname !== "/" ||
      url.search !== "" ||
      url.hash !== "" ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

async function getJson(fetchImpl, url) {
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });

    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { httpStatus: response.status, ok: response.ok, body };
  } catch {
    // Never include provider/network error strings in the stored audit record.
    return { httpStatus: null, ok: false, body: null };
  }
}

/**
 * Read-only operational check of the one canonical Pages Preview origin.
 * Caller input cannot choose an endpoint, hostname, method, or request body.
 */
export async function runReadinessAudit({
  fetchImpl = fetch,
  origin = PREVIEW_ORIGIN
} = {}) {
  const canonicalOrigin = normalizeOrigin(origin);
  if (!canonicalOrigin) {
    return {
      source: "preview-http-read-only",
      checkedAt: new Date().toISOString(),
      status: "blocked",
      originAllowed: false,
      checks: {},
      blockers: ["preview_origin_not_allowlisted"],
      notes: []
    };
  }

  const [healthResponse, configResponse, productsResponse] = await Promise.all([
    getJson(fetchImpl, new URL("/api/health", canonicalOrigin)),
    getJson(fetchImpl, new URL("/api/config", canonicalOrigin)),
    getJson(fetchImpl, new URL("/api/products?limit=1&offset=0", canonicalOrigin))
  ]);

  const healthBody = healthResponse.body;
  const configBody = configResponse.body;
  const productsBody = productsResponse.body;

  const health = {
    httpStatus: healthResponse.httpStatus,
    endpointOk: healthResponse.ok && healthBody?.ok === true,
    databaseBinding: safeEnum(healthBody?.database, ["configured", "not-configured"]),
    storage: safeEnum(healthBody?.storage, ["configured", "not-configured"]),
    storageProvider: safeEnum(healthBody?.storageProvider, ["b2", "r2"]),
    mediaScannerBinding: safeEnum(healthBody?.mediaScanner, ["configured", "not-configured"]),
    mediaScanDispatchBinding: safeEnum(healthBody?.mediaScanDispatch, ["configured", "not-configured"]),
    paymentsMode: safeEnum(healthBody?.payments, ["disabled", "enabled"])
  };

  const configuration = {
    httpStatus: configResponse.httpStatus,
    endpointOk: configResponse.ok && Boolean(configBody && typeof configBody === "object"),
    papiSandboxPaymentsEnabled: typeof configBody?.papiSandboxPaymentsEnabled === "boolean"
      ? configBody.papiSandboxPaymentsEnabled
      : null,
    bscCheckoutEnabled: typeof configBody?.bscCheckoutEnabled === "boolean"
      ? configBody.bscCheckoutEnabled
      : null
  };

  const catalogue = {
    httpStatus: productsResponse.httpStatus,
    endpointOk: productsResponse.ok && Array.isArray(productsBody?.items),
    publicProductCount: Array.isArray(productsBody?.items)
      ? Math.min(productsBody.items.length, 100)
      : null
  };

  const blockers = [];
  const notes = [];

  if (!health.endpointOk) blockers.push("health_endpoint_unavailable");
  if (health.databaseBinding === "not-configured") blockers.push("database_binding_missing");
  if (health.storage === "not-configured") blockers.push("storage_binding_missing");
  if (health.mediaScannerBinding !== "configured") {
    blockers.push("media_scanner_binding_missing");
  }
  if (health.mediaScanDispatchBinding !== "configured") {
    blockers.push("media_scan_dispatch_binding_missing");
  }
  if (!catalogue.endpointOk) blockers.push("catalogue_endpoint_unavailable");
  if (catalogue.publicProductCount === 0) blockers.push("catalogue_empty");

  // These disabled flags are expected Preview safety gates, not configuration failures.
  if (configuration.papiSandboxPaymentsEnabled === false) notes.push("papi_sandbox_disabled");
  if (configuration.bscCheckoutEnabled === false) notes.push("bsc_checkout_disabled");
  if (health.paymentsMode === "disabled") notes.push("payments_disabled");

  const allEndpointsReachable =
    healthResponse.ok && health.endpointOk &&
    configResponse.ok && configuration.endpointOk &&
    productsResponse.ok && catalogue.endpointOk;

  return {
    source: "preview-http-read-only",
    checkedAt: new Date().toISOString(),
    // "reachable" means every readiness gate passed, not merely that HTTP responded.
    status: allEndpointsReachable && blockers.length === 0 ? "reachable" : "degraded",
    originAllowed: true,
    checks: { health, configuration, catalogue },
    blockers,
    notes
  };
}
