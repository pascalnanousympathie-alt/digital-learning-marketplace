// Explicit, single-use CLI. No fallback host, alternate policy, retries or queue polling.
import { lstat, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PRIVATE_MEDIA_SCAN_POLICY as policy } from "../config/private-media-scan-policy.js";
import { runLocalScannerPreflight } from "./private-media-scan-local-preflight.mjs";
import { verifyScannerB2Scope } from "./verify-b2-scanner-scope.mjs";
import { runPrivateMediaScan } from "./run-private-media-scan.mjs";
import { PREVIEW_CALLBACK_URL, readBoundedScanClaim, validatePrivateScanPrerequisites } from "./private-media-scan-lib.mjs";

const claimUrl = new URL("/api/internal/media-scan-claim", PREVIEW_CALLBACK_URL).href;

async function scanWithLease(claim, env, parent) {
  const stop = new AbortController();
  const signal = AbortSignal.any([parent, stop.signal]);
  let timer;
  async function probe() {
    const response = await fetch(claimUrl, {
      method: "POST", redirect: "error", cache: "no-store",
      headers: { Authorization: "Bearer " + env.MEDIA_SCAN_RUNNER_SECRET, "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: claim.jobId, checkLease: claim.leaseToken }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(4000)])
    });
    if (response.status !== 204 || response.redirected) {
      await response.body?.cancel();
      throw Error();
    }
    signal.throwIfAborted();
    timer = setTimeout(() => probe().catch(() => stop.abort()), 2000);
  }
  try {
    await probe();
    return await runPrivateMediaScan({ signal, env });
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
}

async function runOnce(signal) {
  const env = process.env;
  if (policy.status !== "approved" || policy.environment !== "preview" ||
      policy.records.processorReview.executionBackend !== "local-controlled-host" ||
      !policy.records.processorReview.processor?.trim() ||
      /github/i.test(policy.records.processorReview.processor) ||
      policy.safety.productionAllowed !== false || policy.safety.sellerConsentRequiredPerJob !== true ||
      env.GITHUB_ACTIONS === "true" || process.platform !== "linux") throw Error();
  // The runner uses os.tmpdir(). Never probe a different volume or a shared directory.
  const root = env.SCANNER_LOCAL_TEMP_ROOT;
  if (!root || root !== tmpdir() || root !== await realpath(root)) throw Error();
  const info = await lstat(root);
  if (!info.isDirectory() || info.uid !== process.getuid() || (info.mode & 0o077)) throw Error();
  validatePrivateScanPrerequisites(env);
  const report = await runLocalScannerPreflight({ verifyEngine: true });
  if (report.preflightComplete !== true || report.engineVerdict !== "synthetic-pass" ||
      report.blockers.length !== 0 || !Object.values(report.checks).every(v => v === true) ||
      report.checks.localRunOnceImplemented !== true || report.checks.fullEngineVerdictVerified !== true ||
      report.checks.b2ScopeDeclared !== true || report.checks.policyRecordsApproved !== true) throw Error();

  signal.throwIfAborted();
  await verifyScannerB2Scope(env);
  signal.throwIfAborted();
  const directory = await mkdtemp(join(root, "academie-once-"));
  try {
    const response = await fetch(claimUrl, {
      method: "POST", redirect: "error", signal: AbortSignal.any([signal,AbortSignal.timeout(15000)]), body: "{}",
      headers: { Authorization: "Bearer " + env.MEDIA_SCAN_RUNNER_SECRET,
        "Content-Type": "application/json", Accept: "application/json" }
    });
    if (response.status === 404 && !response.redirected) {
      await response.body?.cancel();
      return "NO_JOB";
    }
    const claim = await readBoundedScanClaim(response);
    const path = join(directory, "claim.json");
    await writeFile(path, JSON.stringify(claim), { mode: 0o600, flag: "wx" });
    // The shared runner owns callback delivery. Never issue a second verdict on timeout.
    const result = await scanWithLease(claim, { ...env, SCAN_CLAIM_PATH: path }, signal);
    if (result.status !== "clean" && result.status !== "infected") throw Error();
    return "ATTESTATION_ACCEPTED";
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  if (process.argv.length !== 3 || process.argv[2] !== "--run-once") {
    console.error("Usage: node scripts/local-private-scan-once.mjs --run-once");
    process.exitCode = 2;
  } else {
    const controller=new AbortController();
    const stop=()=>controller.abort();
    process.on("SIGTERM",stop);
    process.on("SIGINT",stop);
    try { console.log(await runOnce(controller.signal)); }
    catch {
      console.error("BLOCKED: Local private scan not confirmed. Check lease before any further action.");
      process.exitCode = 1;
    } finally {
      process.off("SIGTERM",stop);
      process.off("SIGINT",stop);
    }
  }
}
