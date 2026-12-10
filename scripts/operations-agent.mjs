import { appendFile } from "node:fs/promises";

export const PREVIEW_ORIGIN =
  "https://scan-mainline-preview.academie-numerique-preview.pages.dev";

const REQUEST_TIMEOUT_MS = 10_000;
const SCANNER_SECRET_NAMES = [
  "MEDIA_SCAN_RUNNER_SECRET",
  "MEDIA_SCAN_CALLBACK_SECRET",
  "B2_READONLY_KEY_ID",
  "B2_READONLY_APPLICATION_KEY",
  "B2_READONLY_BUCKET_NAME"
];
const REQUIRED_APPROVALS = [
  "PRIVATE_MEDIA_SCAN_ENABLED",
  "PRIVATE_MEDIA_SCAN_CONSENT_APPROVED",
  "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED",
  "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
  "PRIVATE_MEDIA_SCAN_OWNER_APPROVED",
  "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED"
];

async function getJson(fetchImpl, url, headers = {}) {
  const response = await fetchImpl(url, {
    method: "GET",
    headers: { Accept: "application/json", ...headers },
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  let body = null;
  try { body = await response.json(); } catch { /* Report status only. */ }
  return { ok: response.ok, status: response.status, body };
}

function safeCount(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

async function getStatus(fetchImpl, url) {
  const response = await fetchImpl(url, {
    method: "GET",
    headers: { Accept: "text/html, application/json" },
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  return {
    status: response.status,
    ok: response.ok,
    contentType: response.headers.get("content-type") || ""
  };
}

async function writeSummary(env, report) {
  const path = env.GITHUB_STEP_SUMMARY;
  if (typeof path !== "string" || !path) return;
  const lines = [
    "## Académie Numérique Operations Agent",
    "",
    `- Status: **${report.status}**`,
    `- Preview: ${PREVIEW_ORIGIN}`,
    `- Checked: ${report.checkedAt}`,
    "",
    "### Diagnostics",
    ...report.checks.map(item => `- ${item}`),
    "",
    "### Scanner queue",
    report.queue
      ? `- pending=${report.queue.pending}, running=${report.queue.running}, completed=${report.queue.completed}, failed=${report.queue.failed}, expired=${report.queue.expired}, staleJobs=${report.queue.staleJobs}`
      : "- Queue status unavailable; no scanner job was dispatched.",
    `- Recovery: ${report.recovery}`,
    `- Scanner dispatch: ${report.dispatch}`,
    "",
    "### Blockers",
    ...(report.blockers.length ? report.blockers.map(item => `- ${item}`) : ["- None observed."]),
    ""
  ];
  await appendFile(path, lines.join("\n"), { encoding: "utf8" });
}

async function dispatchPrivateScanner({ fetchImpl, env }) {
  const token = env.GITHUB_TOKEN;
  const repository = env.GITHUB_REPOSITORY;
  if (typeof token !== "string" || !token || typeof repository !== "string" ||
      !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    return { dispatched: false, reason: "github_dispatch_credentials_unavailable" };
  }
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28"
  };
  const base = `https://api.github.com/repos/${repository}/actions/workflows/private-media-scan.yml/runs`;
  for (const status of ["queued", "in_progress"]) {
    const active = await getJson(fetchImpl, `${base}?branch=main&status=${status}&per_page=10`, headers);
    if (!active.ok || !Array.isArray(active.body?.workflow_runs)) {
      return { dispatched: false, reason: "scanner_workflow_state_unavailable" };
    }
    if (active.body.workflow_runs.length > 0) {
      return { dispatched: false, reason: "scanner_workflow_already_active" };
    }
  }
  const response = await fetchImpl(
    `https://api.github.com/repos/${repository}/actions/workflows/private-media-scan.yml/dispatches`,
    {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main" }),
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }
  );
  return response.status === 204
    ? { dispatched: true, reason: "pending_queue_dispatched" }
    : { dispatched: false, reason: "scanner_dispatch_rejected" };
}

/**
 * Deterministic, Preview-only operations cycle:
 * - read health/config/catalogue,
 * - read aggregate private scan queue status,
 * - expire only already-expired scan leases,
 * - dispatch the existing scanner workflow only after all explicit gates.
 * No browser login, arbitrary shell, secret retrieval or production action.
 */
export async function runOperationsAgent({
  env = process.env,
  fetchImpl = fetch,
  dispatchWorkflow = dispatchPrivateScanner
} = {}) {
  const report = {
    checkedAt: new Date().toISOString(),
    status: "ok",
    checks: [],
    blockers: [],
    queue: null,
    recovery: "not-needed",
    dispatch: "not-eligible"
  };

  const origin = env.OPS_AGENT_PREVIEW_ORIGIN || PREVIEW_ORIGIN;
  if (origin !== PREVIEW_ORIGIN) {
    report.status = "blocked";
    report.blockers.push("preview_origin_not_allowlisted");
    await writeSummary(env, report);
    return report;
  }

  let health, config, catalogue, home, memberAuth, adminAuth;
  try {
    [health, config, catalogue, home, memberAuth, adminAuth] = await Promise.all([
      getJson(fetchImpl, new URL("/api/health", origin)),
      getJson(fetchImpl, new URL("/api/config", origin)),
      getJson(fetchImpl, new URL("/api/products?limit=1&offset=0", origin)),
      getStatus(fetchImpl, new URL("/", origin)),
      getStatus(fetchImpl, new URL("/api/me", origin)),
      getStatus(fetchImpl, new URL("/api/admin/moderation", origin))
    ]);
  } catch {
    report.status = "degraded";
    report.blockers.push("preview_diagnostics_network_failure");
    await writeSummary(env, report);
    return report;
  }

  report.checks.push(
    `health_http_${health.status}`,
    `config_http_${config.status}`,
    `catalogue_http_${catalogue.status}`,
    `home_http_${home.status}`,
    `anonymous_member_http_${memberAuth.status}`,
    `anonymous_admin_http_${adminAuth.status}`
  );
  if (!health.ok || health.body?.ok !== true) report.blockers.push("health_endpoint_unavailable");
  if (!config.ok || !config.body || typeof config.body !== "object") report.blockers.push("config_endpoint_unavailable");
  if (!catalogue.ok || !Array.isArray(catalogue.body?.items)) report.blockers.push("catalogue_endpoint_unavailable");
  if (home.status !== 200 || !home.contentType.includes("text/html")) report.blockers.push("preview_homepage_smoke_failed");
  if (memberAuth.status !== 401) report.blockers.push("anonymous_member_auth_gate_unexpected");
  if (adminAuth.status !== 401) report.blockers.push("anonymous_admin_auth_gate_unexpected");

  const statusSecret = env.MEDIA_SCAN_STATUS_SECRET;
  if (typeof statusSecret !== "string" || statusSecret.length < 32) {
    report.status = "blocked";
    report.blockers.push("scanner_status_secret_missing");
    await writeSummary(env, report);
    return report;
  }

  const authHeaders = { Authorization: `Bearer ${statusSecret}` };
  const readinessUrl = new URL("/api/internal/media-scan-readiness", origin);
  try {
    const readinessResponse = await getJson(fetchImpl, readinessUrl, authHeaders);
    const manifest = readinessResponse.body?.policy;
    const manifestValid =
      manifest?.id === "academie-private-media-scan" &&
      manifest?.version === 1 &&
      manifest?.environment === "preview" &&
      manifest?.target?.bucket === "academie-numerique-private" &&
      manifest?.target?.prefix === "products/" &&
      Array.isArray(manifest?.target?.permissions) &&
      manifest.target.permissions.length === 1 &&
      manifest.target.permissions[0] === "readFiles" &&
      Array.isArray(manifest?.secrets) &&
      manifest.secrets.includes("MEDIA_SCAN_STATUS_SECRET") &&
      SCANNER_SECRET_NAMES.every(name => manifest.secrets.includes(name)) &&
      Array.isArray(manifest?.approvals) &&
      REQUIRED_APPROVALS.every(name => manifest.approvals.includes(name)) &&
      manifest?.records?.sellerConsent?.perJobEnforcementRequired === true &&
      manifest?.records?.sellerConsent?.perJobEnforcementImplemented === true &&
      manifest?.safety?.perFileConsentPersistedInD1 === true &&
      manifest?.safety?.credentialsReturnedByApi === false &&
      manifest?.safety?.scanEnabledByDefault === false &&
      manifest?.safety?.sellerConsentRequiredPerJob === true &&
      manifest?.safety?.cleanResultPublishesProduct === false &&
      manifest?.safety?.productionAllowed === false;
    if (!readinessResponse.ok || readinessResponse.body?.schemaVersion !== 1 ||
        typeof readinessResponse.body?.ready !== "boolean" ||
        !Array.isArray(readinessResponse.body?.blockers) || !manifestValid) {
      report.status = "blocked";
      report.blockers.push("scanner_readiness_manifest_unavailable");
      await writeSummary(env, report);
      return report;
    }
    if (!readinessResponse.body.ready) {
      report.status = "blocked";
      report.blockers.push(...readinessResponse.body.blockers.map(
        item => `readiness_blocked:${String(item).replace(/[^A-Za-z0-9_]/g, "_")}`
      ));
      await writeSummary(env, report);
      return report;
    }
    if (manifest.status !== "approved" ||
        manifest.records.sellerConsent.perJobEnforcementImplemented !== true ||
        readinessResponse.body.checks?.sellerConsentPerJobEnforcementImplemented !== true) {
      report.status = "blocked";
      report.blockers.push("scanner_policy_ready_flag_inconsistent");
      await writeSummary(env, report);
      return report;
    }

    const scopeChecks = {
      B2_READONLY_PREFIX: env.B2_READONLY_PREFIX === "products/",
      B2_READONLY_PERMISSIONS: env.B2_READONLY_PERMISSIONS === "readFiles",
      B2_READONLY_SCOPE_VERIFIED: env.B2_READONLY_SCOPE_VERIFIED === "true"
    };
    for (const [name, passed] of Object.entries(scopeChecks)) {
      if (!passed) report.blockers.push(`scanner_scope_not_verified:${name}`);
    }
    if (report.blockers.length) {
      report.status = "blocked";
      await writeSummary(env, report);
      return report;
    }

    const statusUrl = new URL("/api/internal/media-scan-status", origin);
    const queueResponse = await getJson(fetchImpl, statusUrl, authHeaders);
    if (!queueResponse.ok || !queueResponse.body?.counts) {
      report.status = "blocked";
      report.blockers.push("scanner_queue_status_unavailable");
      await writeSummary(env, report);
      return report;
    }
    const counts = queueResponse.body.counts;
    report.queue = Object.fromEntries(
      ["pending", "running", "completed", "failed", "expired", "staleJobs"]
        .map(key => [key, safeCount(counts[key])])
    );
    if (Object.values(report.queue).some(value => value === null)) {
      report.queue = null;
      report.status = "blocked";
      report.blockers.push("scanner_queue_counts_invalid");
      await writeSummary(env, report);
      return report;
    }

    if (report.queue.staleJobs > 0) {
      const recovered = await fetchImpl(statusUrl, {
        method: "POST",
        headers: { ...authHeaders, Accept: "application/json" },
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      const recoveryBody = await recovered.json().catch(() => null);
      if (!recovered.ok || !recoveryBody ||
          safeCount(recoveryBody.expiredJobs) === null ||
          safeCount(recoveryBody.releasedLeases) === null) {
        report.status = "degraded";
        report.recovery = "failed";
        report.blockers.push("scanner_expired_lease_recovery_failed");
      } else {
        report.recovery = `expired_${recoveryBody.expiredJobs}_jobs_released_${recoveryBody.releasedLeases}_leases`;
        const refreshed = await getJson(fetchImpl, statusUrl, authHeaders);
        if (refreshed.ok && refreshed.body?.counts) {
          report.queue = Object.fromEntries(
            ["pending", "running", "completed", "failed", "expired", "staleJobs"]
              .map(key => [key, safeCount(refreshed.body.counts[key])])
          );
        }
      }
    }
  } catch {
    report.status = "blocked";
    report.blockers.push("scanner_queue_status_network_failure");
    await writeSummary(env, report);
    return report;
  }

  if (report.queue?.pending > 0) {
    const missingApprovals = REQUIRED_APPROVALS.filter(name => env[name] !== "true");
    const minimumLengths = {
      MEDIA_SCAN_RUNNER_SECRET: 32,
      MEDIA_SCAN_CALLBACK_SECRET: 32,
      B2_READONLY_KEY_ID: 10,
      B2_READONLY_APPLICATION_KEY: 20,
      B2_READONLY_BUCKET_NAME: 3
    };
    const missingSecrets = SCANNER_SECRET_NAMES.filter(name =>
      typeof env[name] !== "string" || env[name].length < minimumLengths[name] ||
      /[\r\n\0]/.test(env[name])
    );
    if (env.B2_READONLY_BUCKET_NAME !== "academie-numerique-private") {
      missingSecrets.push("B2_READONLY_BUCKET_NAME");
    }
    if (missingApprovals.length || missingSecrets.length) {
      report.dispatch = "blocked_by_explicit_gates";
      report.blockers.push(...missingApprovals.map(name => `approval_missing:${name}`));
      report.blockers.push(...missingSecrets.map(name => `scanner_secret_missing:${name}`));
    } else {
      const result = await dispatchWorkflow({ fetchImpl, env });
      report.dispatch = result.dispatched ? "dispatched" : result.reason;
    }
  } else {
    report.dispatch = "no_pending_jobs";
  }

  if (report.blockers.length && report.status === "ok") report.status = "degraded";
  await writeSummary(env, report);
  return report;
}

const isDirectExecution = process.argv[1] &&
  new URL(import.meta.url).pathname === new URL(`file://${process.argv[1]}`).pathname;

if (isDirectExecution) {
  runOperationsAgent().then(report => {
    process.stdout.write(JSON.stringify(report) + "\n");
    if (report.status !== "ok") process.exitCode = 1;
  }).catch(() => {
    process.stderr.write("Operations Agent cycle failed closed.\n");
    process.exitCode = 1;
  });
}
