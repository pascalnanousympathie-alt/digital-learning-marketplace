/**
 * Offline preparation only: no queue, B2 authorization, seller media or callback.
 * A version probe cannot establish that the full antivirus engine works.
 */
import { runOfflineScannerSelftest } from "./local-scanner-selftest.mjs";
import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access, lstat, mkdtemp, open, readFile, realpath, rmdir, statfs, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";
import { clamAvDatabaseArgs, parseClamAvVersion } from "./private-media-scan-lib.mjs";

const GiB = 1024 ** 3;
const execFileAsync = promisify(execFile);
export const LOCAL_PREFLIGHT_BUDGET = Object.freeze({
  minimumAvailableMemoryBytes: 4 * GiB,
  minimumTemporaryFreeBytes: 6 * GiB,
  versionProbeTimeoutMs: 10_000,
  maximumVersionOutputBytes: 16_384
});
const APPROVAL_FLAGS = [
  "PRIVATE_MEDIA_SCAN_ENABLED",
  "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
  "PRIVATE_MEDIA_SCAN_CONSENT_APPROVED",
  "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED",
  "PRIVATE_MEDIA_SCAN_OWNER_APPROVED",
  "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED"
];
const EVIDENCE_REFERENCES = [
  "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF",
  "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID",
  "PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID"
];
const validNumber = value => Number.isSafeInteger(value) && value >= 0;
const present = value => typeof value === "string" && value.trim().length > 0 && !/[\r\n\0]/.test(value);

export function parseLinuxMemoryInfo(text) {
  const result = {};
  for (const [field, name] of [
    ["MemTotal", "totalBytes"], ["MemAvailable", "availableBytes"],
    ["SwapTotal", "swapTotalBytes"], ["SwapFree", "swapFreeBytes"]
  ]) {
    const match = String(text).match(new RegExp("^" + field + ":\\s+(\\d+) kB$", "m"));
    const bytes = match ? Number(match[1]) * 1024 : NaN;
    if (!validNumber(bytes)) throw new Error("Memory metrics unavailable.");
    result[name] = bytes;
  }
  if (!result.totalBytes || result.availableBytes > result.totalBytes ||
      result.swapFreeBytes > result.swapTotalBytes) throw new Error("Memory metrics invalid.");
  return result;
}

async function readMemory() {
  return parseLinuxMemoryInfo(await readFile("/proc/meminfo", "utf8"));
}

async function readFreeDisk(directory) {
  const info = await statfs(directory, { bigint: true });
  const bytes = info.bavail * info.bsize;
  if (bytes < 0n || bytes > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Disk metrics unavailable.");
  return Number(bytes);
}

function utilityEnvironment(env) {
  const result = { LANG: "C", LC_ALL: "C", TZ: "UTC" };
  for (const name of ["PATH", "HOME", "PREFIX", "TMPDIR"]) {
    if (present(env[name])) result[name] = env[name];
  }
  return result;
}

async function runVersion(command, args, options) {
  try {
    const result = await execFileAsync(command, args, options);
    return { code: 0, output: result.stdout || "" };
  } catch {
    // Do not propagate argv, paths, environment, stderr or native error details.
    return { code: 1, output: "" };
  }
}

async function databaseMetadata(directory) {
  const info = await lstat(directory);
  if (!info.isDirectory() || info.isSymbolicLink()) return false;
  await access(directory, constants.R_OK | constants.X_OK);
  for (const name of ["main", "daily", "bytecode"]) {
    let found = false;
    for (const extension of ["cvd", "cld"]) {
      try {
        const path = join(directory, name + "." + extension);
        const file = await lstat(path);
        if (file.isFile() && !file.isSymbolicLink() && file.size > 0) {
          await access(path, constants.R_OK);
          found = true;
        }
      } catch { /* Only the six known signature filenames are examined. */ }
    }
    if (!found) return false;
  }
  return true;
}

async function temporaryStorage(root, diskReader) {
  const result = { safe: false, freeBytes: null, privateProbe: false, removed: true };
  let directory;
  let directoryIdentity;
  let probeIdentity;
  try {
    if (!present(root) || !isAbsolute(root) || typeof process.getuid !== "function") return result;
    const original = await lstat(root);
    if (!original.isDirectory() || original.isSymbolicLink()) return result;
    const canonical = await realpath(root);
    const info = await lstat(canonical);
    const ownerTrusted = info.uid === process.getuid() || info.uid === 0;
    const permissionsSafe = (info.mode & 0o022) === 0 || (info.mode & 0o1000) !== 0;
    if (!ownerTrusted || !permissionsSafe) return result;
    await access(canonical, constants.W_OK | constants.X_OK);
    result.safe = true;
    try {
      const free = await diskReader(canonical);
      if (validNumber(free)) result.freeBytes = free;
    } catch { /* Unknown disk capacity remains a blocker. */ }
    directory = await mkdtemp(join(canonical, "academie-local-preflight-"));
    result.removed = false;
    directoryIdentity = await lstat(directory);
    if (!directoryIdentity.isDirectory() || directoryIdentity.uid !== process.getuid() ||
        (directoryIdentity.mode & 0o077) !== 0) return result;
    const handle = await open(join(directory, "probe.txt"),
      constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW, 0o600);
    try {
      probeIdentity = await handle.stat();
      await handle.writeFile("Academie local preflight probe.\n");
      result.privateProbe = probeIdentity.isFile() && probeIdentity.uid === process.getuid() &&
        (probeIdentity.mode & 0o077) === 0;
    } finally {
      await handle.close();
    }
  } catch { /* Sanitized booleans describe failed filesystem checks. */ }
  finally {
    if (directory && directoryIdentity) {
      try {
        const current = await lstat(directory);
        if (current.dev !== directoryIdentity.dev || current.ino !== directoryIdentity.ino ||
            !current.isDirectory() || current.isSymbolicLink()) return result;
        if (probeIdentity) {
          const probe = await lstat(join(directory, "probe.txt"));
          if (probe.dev !== probeIdentity.dev || probe.ino !== probeIdentity.ino ||
              !probe.isFile() || probe.isSymbolicLink()) return result;
          await unlink(join(directory, "probe.txt"));
        }
        // Never recursively remove the root, an unknown file or a replaced directory.
        await rmdir(directory);
        result.removed = true;
      } catch { result.removed = false; }
    }
  }
  return result;
}

function governanceChecks(policy, env) {
  const records = policy?.records || {};
  const target = policy?.target || {};
  const versionsExact = [records.privacyNotice, records.sellerConsent].every(record =>
    present(record?.version) && present(record?.versionVariable) &&
    env[record.versionVariable] === record.version);
  return {
    previewPolicy: policy?.environment === "preview",
    policyApproved: policy?.status === "approved",
    policyRecordsApproved: ["privacyNotice", "sellerConsent", "processorReview", "ownerApproval"]
      .every(name => records[name]?.status === "approved"),
    // This offline check cannot approve a host or activate the runner.
    localProcessorPolicy: records.processorReview?.executionBackend === "local-controlled-host" &&
      present(records.processorReview.processor) && !/github/i.test(records.processorReview.processor),
    approvalFlagsPresent: APPROVAL_FLAGS.every(name => env[name] === "true"),
    governanceVersionsExact: versionsExact,
    governanceReferencesPresent: EVIDENCE_REFERENCES.every(name => present(env[name])),
    perFileConsentImplemented: records.sellerConsent?.perJobEnforcementImplemented === true,
    b2ScopeDeclared: target.bucket === "academie-numerique-private" && target.prefix === "products/" &&
      Array.isArray(target.permissions) && target.permissions.length === 1 && target.permissions[0] === "readFiles" &&
      env.B2_READONLY_BUCKET_NAME === target.bucket && env.PRIVATE_MEDIA_SCAN_B2_PREFIX === target.prefix &&
      env.PRIVATE_MEDIA_SCAN_B2_PERMISSIONS === "readFiles" &&
      env.PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED === "true"
  };
}

export async function runLocalScannerPreflight({
  env = process.env, policy = PRIVATE_MEDIA_SCAN_POLICY,
  probe = runVersion, memoryReader = readMemory, diskReader = readFreeDisk,
  processMemoryReader = () => process.availableMemory(),
  verifyEngine = false, engineCommand, platform = process.platform
} = {}) {
  const checks = {
    nodeSupported: Number(process.versions.node.split(".")[0]) >= 24,
    localPlatformSupported: platform === "linux" || platform === "android",
    databasePathExplicit: false, fullDatabaseFilesReadable: false,
    clamVersionAvailable: false, signaturesFresh: false, ffprobeAvailable: false,
    memoryMetricsAvailable: false, memoryBudgetAvailable: false,
    temporaryRootSafe: false, temporaryDiskBudgetAvailable: false,
    privateTemporaryProbeVerified: false, temporaryProbeRemoved: false,
    ...governanceChecks(policy, env),
    fullEngineVerdictVerified: false, localRunOnceImplemented: true
  };
  const versions = { clamav: null, signatureDatabase: null, ffprobe: null };
  let memory = null;
  try {
    const raw = await memoryReader();
    // /proc/meminfo may describe the host even when the scanner runs in a
    // constrained container. Respect the lower of both available budgets.
    const processAvailableBytes = await processMemoryReader();
    const names = ["totalBytes", "availableBytes", "swapTotalBytes", "swapFreeBytes"];
    if (validNumber(processAvailableBytes) && names.every(name => validNumber(raw?.[name])) && raw.totalBytes > 0 &&
        raw.availableBytes <= raw.totalBytes && raw.swapFreeBytes <= raw.swapTotalBytes) {
      memory = Object.fromEntries(names.map(name => [name, raw[name]]));
      memory.processAvailableBytes = processAvailableBytes;
      memory.effectiveAvailableBytes = Math.min(memory.availableBytes, processAvailableBytes);
      checks.memoryMetricsAvailable = true;
      checks.memoryBudgetAvailable = memory.effectiveAvailableBytes >= LOCAL_PREFLIGHT_BUDGET.minimumAvailableMemoryBytes;
    }
  } catch { /* Missing MemAvailable must not fall back to total RAM or swap. */ }
  const temporary = await temporaryStorage(env.SCANNER_LOCAL_TEMP_ROOT || tmpdir(), diskReader);
  checks.temporaryRootSafe = temporary.safe;
  checks.temporaryDiskBudgetAvailable = temporary.freeBytes !== null &&
    temporary.freeBytes >= LOCAL_PREFLIGHT_BUDGET.minimumTemporaryFreeBytes;
  checks.privateTemporaryProbeVerified = temporary.privateProbe;
  checks.temporaryProbeRemoved = temporary.removed;
  const options = {
    timeout: LOCAL_PREFLIGHT_BUDGET.versionProbeTimeoutMs,
    killSignal: "SIGKILL", maxBuffer: LOCAL_PREFLIGHT_BUDGET.maximumVersionOutputBytes,
    encoding: "utf8", windowsHide: true, shell: false, env: utilityEnvironment(env)
  };
  try {
    const args = clamAvDatabaseArgs(env);
    checks.databasePathExplicit = args.length === 1;
    if (checks.databasePathExplicit) {
      checks.fullDatabaseFilesReadable = await databaseMetadata(env.CLAMAV_DATABASE_DIRECTORY);
      if (checks.fullDatabaseFilesReadable) {
        const result = await probe("clamscan", [...args, "--version"], options);
        if (result.code === 0) {
          const line = String(result.output || "").trim();
          const version = line.match(/^ClamAV\s+(\d+\.\d+(?:\.\d+)?)(?:[-+][A-Za-z0-9.-]+)?\//);
          checks.clamVersionAvailable = Boolean(version);
          if (version) versions.clamav = version[1];
          const parsed = parseClamAvVersion(line);
          const databaseTime = Date.parse(parsed.signatureDatabaseVersion.split("@")[1]);
          if (version && databaseTime <= Date.now() + 5 * 60 * 1000) {
            versions.signatureDatabase = parsed.signatureDatabaseVersion;
            checks.signaturesFresh = true;
          }
        }
      }
    }
  } catch { /* Version output and errors can contain paths; never return them. */ }
  try {
    const result = await probe("ffprobe", ["-version"], options);
    const version = String(result.output || "").match(/^ffprobe version (\d+(?:\.\d+){1,3})(?=[\s-]|$)/);
    checks.ffprobeAvailable = result.code === 0 && Boolean(version);
    if (checks.ffprobeAvailable) versions.ffprobe = version[1];
  } catch { /* No raw diagnostic output. */ }
  if (verifyEngine === true && checks.nodeSupported && checks.localPlatformSupported &&
      checks.signaturesFresh && checks.memoryBudgetAvailable && checks.temporaryDiskBudgetAvailable &&
      checks.temporaryRootSafe && checks.privateTemporaryProbeVerified && checks.temporaryProbeRemoved) {
    try {
      const result = await runOfflineScannerSelftest(engineCommand, env);
      checks.fullEngineVerdictVerified = result.ok === true && result.scannerVersion === versions.clamav &&
        result.signatureDatabaseVersion === versions.signatureDatabase;
    } catch { /* No native error or private paths in the report. */ }
  }
  return {
    schemaVersion: 1, mode: "offline-local-preflight", checkedAt: new Date().toISOString(),
    runtime: { platform: checks.localPlatformSupported ? platform : "unsupported", nodeVersion: process.versions.node },
    preflightComplete: true, scannerReady: false, engineVerdict: checks.fullEngineVerdictVerified ? "synthetic-pass" : "unverified",
    credentials: "not-read", b2Authorization: "not-checked-offline",
    networkRequests: 0, queueClaims: 0, callbacks: 0, sellerFilesRead: 0, remoteMutations: 0,
    budget: LOCAL_PREFLIGHT_BUDGET, resources: { memory, temporaryFreeBytes: temporary.freeBytes },
    versions, checks, blockers: Object.entries(checks).filter(([, value]) => !value).map(([name]) => name)
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && !["--preflight","--self-test"].includes(args[0]))) {
    console.log(JSON.stringify({ mode: "offline-local-preflight", error: "unsupported_arguments", scannerReady: false }));
    process.exitCode = 2;
  } else {
    runLocalScannerPreflight({verifyEngine:args[0] === "--self-test"}).then(report => {
      console.log(JSON.stringify(report, null, 2));
      process.exitCode = report.blockers.length ? 1 : 0;
    }).catch(() => {
      console.log(JSON.stringify({ mode: "offline-local-preflight", error: "preflight_unavailable", scannerReady: false }));
      process.exitCode = 2;
    });
  }
}
