import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";
import {
  LOCAL_PREFLIGHT_BUDGET, parseLinuxMemoryInfo, runLocalScannerPreflight
} from "../scripts/private-media-scan-local-preflight.mjs";

const GiB = 1024 ** 3;
const memory = { totalBytes: 8 * GiB, availableBytes: 5 * GiB, swapTotalBytes: GiB, swapFreeBytes: GiB };
const freshVersion = () => "ClamAV 1.5.5/28208/" + new Date().toUTCString();

async function withFixture(callback) {
  const root = await mkdtemp(join(tmpdir(), "academie-preflight-test-"));
  const database = join(root, "database");
  const temporary = join(root, "temporary");
  await mkdir(database, { mode: 0o700 });
  await mkdir(temporary, { mode: 0o700 });
  for (const name of ["main.cvd", "daily.cld", "bytecode.cvd"]) {
    await writeFile(join(database, name), "metadata-only test fixture", { mode: 0o600 });
  }
  await writeFile(join(temporary, "existing-user-file.txt"), "preserve", { mode: 0o600 });
  // Approved/local metadata is a private test copy, never an edit to the manifest.
  const policy = structuredClone(PRIVATE_MEDIA_SCAN_POLICY);
  policy.status = "approved";
  for (const record of Object.values(policy.records)) record.status = "approved";
  policy.records.processorReview.executionBackend = "local-controlled-host";
  policy.records.processorReview.processor = "Synthetic private host";
  const env = {
    CLAMAV_DATABASE_DIRECTORY: database,
    SCANNER_LOCAL_TEMP_ROOT: temporary,
    PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION: policy.records.privacyNotice.version,
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION: policy.records.sellerConsent.version,
    PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "test-only-consent-record",
    PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "test-only-local-review",
    PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "test-only-owner-record",
    B2_READONLY_BUCKET_NAME: "academie-numerique-private",
    PRIVATE_MEDIA_SCAN_B2_PREFIX: "products/",
    PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles",
    PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED: "true",
    ...Object.fromEntries(policy.approvals.map(name => [name, "true"]))
  };
  const calls = [];
  const probe = async (command, args, options) => {
    calls.push({ command, args, options });
    if (command === "clamscan") {
      assert.deepEqual(args, ["--database=" + database, "--version"]);
      return { code: 0, output: freshVersion() };
    }
    assert.equal(command, "ffprobe");
    assert.deepEqual(args, ["-version"]);
    return { code: 0, output: "ffprobe version 8.0.1 Copyright test fixture\n" };
  };
  const options = { env, policy, probe, memoryReader: async () => memory,
    processMemoryReader: () => 6 * GiB, diskReader: async () => 8 * GiB };
  try { return await callback({ root, database, temporary, policy, env, calls, options }); }
  finally { await rm(root, { recursive: true, force: true }); }
}

test("offline preflight uses only bounded explicit-DB version probes and never claims scanner readiness", async () => {
  await withFixture(async ({ options, calls, temporary }) => {
    const originalFetch = globalThis.fetch;
    let requests = 0;
    globalThis.fetch = async () => { requests++; throw new Error("Network is forbidden in this test."); };
    let result;
    try { result = await runLocalScannerPreflight(options); }
    finally { globalThis.fetch = originalFetch; }
    assert.equal(requests, 0);
    assert.equal(calls.length, 2);
    for (const call of calls) {
      assert.equal(call.options.timeout, 10_000);
      assert.equal(call.options.killSignal, "SIGKILL");
      assert.equal(call.options.shell, false);
      assert.equal(call.options.maxBuffer, 16_384);
    }
    assert.equal(result.preflightComplete, true);
    assert.equal(result.scannerReady, false);
    assert.equal(result.engineVerdict, "unverified");
    assert.equal(result.b2Authorization, "not-checked-offline");
    assert.deepEqual(result.blockers, ["fullEngineVerdictVerified"]);
    for (const name of ["networkRequests", "queueClaims", "callbacks", "sellerFilesRead", "remoteMutations"]) {
      assert.equal(result[name], 0);
    }
    assert.deepEqual(await readdir(temporary), ["existing-user-file.txt"]);
    assert.equal(await readFile(join(temporary, "existing-user-file.txt"), "utf8"), "preserve");
    assert.equal(result.checks.privateTemporaryProbeVerified, true);
    assert.equal(result.checks.temporaryProbeRemoved, true);
  });
});

test("the actual draft GitHub policy remains blocked even when every local declaration is true", async () => {
  await withFixture(async ({ options }) => {
    const result = await runLocalScannerPreflight({ ...options, policy: PRIVATE_MEDIA_SCAN_POLICY });
    assert.equal(result.checks.policyApproved, false);
    assert.equal(result.checks.policyRecordsApproved, false);
    assert.equal(result.checks.localProcessorPolicy, false);
    assert.equal(result.scannerReady, false);
  });
});

test("approval of a GitHub processor cannot approve a local processor", async () => {
  await withFixture(async ({ options, policy }) => {
    policy.records.processorReview.executionBackend = "github-hosted";
    const result = await runLocalScannerPreflight(options);
    assert.equal(result.checks.policyApproved, true);
    assert.equal(result.checks.policyRecordsApproved, true);
    assert.equal(result.checks.localProcessorPolicy, false);
  });
});

for (const platform of ["linux", "android", "darwin"]) {
  test(`local host compatibility preserves resource gates on ${platform}`, async () => {
    await withFixture(async ({ options }) => {
      const supported = platform === "linux" || platform === "android";
      const result = await runLocalScannerPreflight({
        ...options, platform,
        memoryReader: async () => ({ ...memory, availableBytes: 487665664 })
      });
      assert.equal(result.checks.localPlatformSupported, supported);
      assert.equal(result.runtime.platform, supported ? platform : "unsupported");
      assert.equal(result.checks.memoryMetricsAvailable, true);
      assert.equal(result.checks.memoryBudgetAvailable, false);
      assert.ok(result.blockers.includes("memoryBudgetAvailable"));
      assert.equal(result.blockers.includes("localPlatformSupported"), !supported);
      assert.equal(result.scannerReady, false);
      assert.equal(result.engineVerdict, "unverified");
    });
  });
}

test("notice and consent versions follow the current manifest, not a hardcoded draft version", async () => {
  await withFixture(async ({ options, policy, env }) => {
    policy.records.privacyNotice.version = "test-local-notice-next";
    policy.records.sellerConsent.version = "test-local-consent-next";
    let result = await runLocalScannerPreflight(options);
    assert.equal(result.checks.governanceVersionsExact, false);
    env[policy.records.privacyNotice.versionVariable] = policy.records.privacyNotice.version;
    env[policy.records.sellerConsent.versionVariable] = policy.records.sellerConsent.version;
    result = await runLocalScannerPreflight(options);
    assert.equal(result.checks.governanceVersionsExact, true);
    assert.equal(result.scannerReady, false);
  });
});

test("missing consent, reference or exact B2 declarations remain blockers", async () => {
  await withFixture(async ({ options, env, policy }) => {
    env.PRIVATE_MEDIA_SCAN_CONSENT_APPROVED = "false";
    env.PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID = "";
    env.PRIVATE_MEDIA_SCAN_B2_PERMISSIONS = "readFiles,writeFiles";
    policy.records.sellerConsent.perJobEnforcementImplemented = false;
    const result = await runLocalScannerPreflight(options);
    for (const name of ["approvalFlagsPresent", "governanceReferencesPresent", "b2ScopeDeclared", "perFileConsentImplemented"]) {
      assert.equal(result.checks[name], false);
      assert.ok(result.blockers.includes(name));
    }
  });
});

test("memory policy uses MemAvailable and never substitutes total RAM or swap", async () => {
  const parsed = parseLinuxMemoryInfo("MemTotal: 5838092 kB\nMemAvailable: 857748 kB\nSwapTotal: 2293756 kB\nSwapFree: 9068 kB\n");
  assert.equal(parsed.availableBytes, 857748 * 1024);
  assert.equal(parsed.swapFreeBytes, 9068 * 1024);
  await withFixture(async ({ options }) => {
    const result = await runLocalScannerPreflight({ ...options, memoryReader: async () => parsed });
    assert.equal(result.checks.memoryMetricsAvailable, true);
    assert.equal(result.checks.memoryBudgetAvailable, false);
    assert.equal(result.budget.minimumAvailableMemoryBytes, 4 * GiB);
    assert.equal(result.resources.memory.availableBytes, 857748 * 1024);
  });
  assert.throws(() => parseLinuxMemoryInfo("MemTotal: 5838092 kB\nSwapFree: 9068 kB\n"));
  assert.throws(() => parseLinuxMemoryInfo("MemTotal: 1 kB\nMemAvailable: 2 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n"));
});

test("unknown memory and low temporary disk fail closed while the owned probe is removed", async () => {
  await withFixture(async ({ options, temporary }) => {
    const result = await runLocalScannerPreflight({
      ...options,
      memoryReader: async () => { throw new Error("private host detail"); },
      diskReader: async () => LOCAL_PREFLIGHT_BUDGET.minimumTemporaryFreeBytes - 1
    });
    assert.equal(result.checks.memoryMetricsAvailable, false);
    assert.equal(result.checks.memoryBudgetAvailable, false);
    assert.equal(result.checks.temporaryDiskBudgetAvailable, false);
    assert.equal(result.checks.temporaryProbeRemoved, true);
    assert.deepEqual(await readdir(temporary), ["existing-user-file.txt"]);
    assert.equal(JSON.stringify(result).includes("private host detail"), false);
  });
});

for (const age of [25 * 60 * 60 * 1000, -10 * 60 * 1000]) {
  test(`stale or implausibly future signatures fail freshness (${age})`, async () => {
    await withFixture(async ({ options }) => {
      const result = await runLocalScannerPreflight({ ...options, probe: async command => command === "clamscan"
        ? { code: 0, output: "ClamAV 1.5.5/28208/" + new Date(Date.now() - age).toUTCString() }
        : { code: 0, output: "ffprobe version 8.0.1" }
      });
      assert.equal(result.checks.clamVersionAvailable, true);
      assert.equal(result.checks.signaturesFresh, false);
      assert.equal(result.versions.signatureDatabase, null);
      assert.equal(result.scannerReady, false);
    });
  });
}

test("bare ClamAV version has no signature freshness verdict", async () => {
  await withFixture(async ({ options }) => {
    const result = await runLocalScannerPreflight({ ...options, probe: async () => ({ code: 0, output: "ClamAV 1.5.5" }) });
    assert.equal(result.checks.signaturesFresh, false);
    assert.equal(result.engineVerdict, "unverified");
  });
});

test("no implicit database lookup or scan is attempted for an invalid database path", async () => {
  await withFixture(async ({ options, env, calls }) => {
    env.CLAMAV_DATABASE_DIRECTORY = "relative/private-path";
    const result = await runLocalScannerPreflight(options);
    assert.equal(result.checks.databasePathExplicit, false);
    assert.deepEqual(calls.map(call => call.command), ["ffprobe"]);
    assert.equal(JSON.stringify(result).includes("relative/private-path"), false);
  });
});

test("missing full signature files block ClamAV before its version command", async () => {
  await withFixture(async ({ options, database, calls }) => {
    await rm(join(database, "bytecode.cvd"));
    const result = await runLocalScannerPreflight(options);
    assert.equal(result.checks.fullDatabaseFilesReadable, false);
    assert.deepEqual(calls.map(call => call.command), ["ffprobe"]);
  });
});

test("a shared non-sticky temporary directory is rejected without touching its contents", async () => {
  await withFixture(async ({ options, temporary }) => {
    await chmod(temporary, 0o777);
    const result = await runLocalScannerPreflight(options);
    assert.equal(result.checks.temporaryRootSafe, false);
    assert.equal(result.checks.privateTemporaryProbeVerified, false);
    assert.deepEqual(await readdir(temporary), ["existing-user-file.txt"]);
  });
});

test("temporary-root symlinks are rejected without creating or deleting files at the target", async () => {
  await withFixture(async ({ options, env, root, temporary }) => {
    const link = join(root, "temporary-link");
    await symlink(temporary, link);
    env.SCANNER_LOCAL_TEMP_ROOT = link;
    const result = await runLocalScannerPreflight(options);
    assert.equal(result.checks.temporaryRootSafe, false);
    assert.deepEqual(await readdir(temporary), ["existing-user-file.txt"]);
  });
});

test("secrets, arbitrary utility output and errors are neither inherited nor returned", async () => {
  await withFixture(async ({ options, env, temporary }) => {
    const sentinel = "secret-value-must-never-be-returned";
    env.MEDIA_SCAN_RUNNER_SECRET = sentinel;
    env.B2_READONLY_APPLICATION_KEY = sentinel;
    env.NODE_OPTIONS = sentinel;
    env.LD_PRELOAD = sentinel;
    const result = await runLocalScannerPreflight({ ...options, probe: async (command, _args, child) => {
      assert.equal(JSON.stringify(child.env).includes(sentinel), false);
      if (command === "clamscan") throw new Error(sentinel);
      return { code: 0, output: "ffprobe version 8.0.1 " + sentinel };
    } });
    const text = JSON.stringify(result);
    assert.equal(text.includes(sentinel), false);
    assert.equal(text.includes(temporary), false);
    assert.equal(result.versions.ffprobe, "8.0.1");
    assert.equal(result.checks.clamVersionAvailable, false);
    assert.equal(result.checks.temporaryProbeRemoved, true);
    assert.deepEqual(await readdir(temporary), ["existing-user-file.txt"]);
  });
});

test("the default CLI is offline and returns JSON blockers with missing utilities", async () => {
  await withFixture(async ({ env, temporary, root }) => {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/private-media-scan-local-preflight.mjs", import.meta.url))], {
      env: { ...env, PATH: root, MEDIA_SCAN_CALLBACK_SECRET: "do-not-return-this-credential" },
      encoding: "utf8", timeout: 5000
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "");
    const report = JSON.parse(result.stdout);
    assert.equal(report.mode, "offline-local-preflight");
    assert.equal(report.engineVerdict, "unverified");
    assert.equal(report.networkRequests, 0);
    assert.equal(report.checks.clamVersionAvailable, false);
    assert.equal(report.checks.ffprobeAvailable, false);
    assert.equal(result.stdout.includes("do-not-return-this-credential"), false);
    assert.deepEqual(await readdir(temporary), ["existing-user-file.txt"]);
  });
});

test("the CLI rejects run-once or arbitrary arguments before doing any host probes", async () => {
  await withFixture(async ({ env, temporary, root }) => {
    const result = spawnSync(process.execPath,
      [fileURLToPath(new URL("../scripts/private-media-scan-local-preflight.mjs", import.meta.url)), "--run-once", "private-argument"],
      { env: { ...env, PATH: root }, encoding: "utf8", timeout: 5000 });
    assert.ifError(result.error);
    assert.equal(result.status, 2);
    assert.equal(JSON.parse(result.stdout).error, "unsupported_arguments");
    assert.equal(result.stdout.includes("private-argument"), false);
    assert.deepEqual(await readdir(temporary), ["existing-user-file.txt"]);
  });
});

test("a container below the RAM budget cannot qualify on host MemAvailable alone", async () => {
  await withFixture(async ({ options }) => {
    const threshold = LOCAL_PREFLIGHT_BUDGET.minimumAvailableMemoryBytes;
    for (const available of [0, 512 * 1024 ** 2, threshold - 1, threshold, 8 * GiB]) {
      const result = await runLocalScannerPreflight({ ...options, processMemoryReader: () => available });
      assert.equal(result.checks.memoryBudgetAvailable, available >= threshold);
      assert.equal(result.resources.memory.availableBytes, memory.availableBytes);
      assert.equal(result.resources.memory.effectiveAvailableBytes, Math.min(available, memory.availableBytes));
      assert.equal(result.scannerReady, false);
    }
  });
});

test("missing or malformed process memory never falls back to host capacity", async () => {
  await withFixture(async ({ options }) => {
    for (const processMemoryReader of [() => undefined, () => NaN, () => -1,
      () => { throw new Error("private process detail"); }]) {
      const result = await runLocalScannerPreflight({ ...options, processMemoryReader });
      assert.equal(result.checks.memoryMetricsAvailable, false);
      assert.equal(result.checks.memoryBudgetAvailable, false);
      assert.equal(JSON.stringify(result).includes("private process detail"), false);
    }
  });
});

test("explicit engine check requires an identical database and clean/EICAR without authorizing jobs", async () => {
  await withFixture(async ({options,temporary,env})=>{
    env.MEDIA_SCAN_CALLBACK_SECRET="do-not-inherit";
    env.B2_READONLY_APPLICATION_KEY="do-not-inherit";
    let scans=0;
    const scan=async(command,args,nativeEnv)=>{
      assert.equal(nativeEnv.TMPDIR,temporary);
      assert.equal(nativeEnv.TZ,"UTC");
      assert.equal(JSON.stringify(nativeEnv).includes("do-not-inherit"),false);
      assert.equal(command,"clamscan");
      if(args.includes("--version"))return {code:0,output:version};
      scans++;
      const [clean,eicar]=args.slice(-2);
      assert.ok(clean.startsWith(temporary+"/"));
      assert.match(await readFile(eicar,"utf8"),/EICAR/);
      return {code:1,output:clean+": OK\n"+eicar+": Eicar-Test-Signature FOUND"};
    };
    const version=freshVersion();
    const probe=async(cmd,...args)=>cmd==="clamscan"?{code:0,output:version}:options.probe(cmd,...args);
    const opts={...options,probe,verifyEngine:true,engineCommand:scan};
    const report=await runLocalScannerPreflight(opts);
    assert.equal(report.engineVerdict,"synthetic-pass");
    assert.equal(report.scannerReady,false);
    assert.equal(report.checks.localRunOnceImplemented,true);
    assert.deepEqual(report.blockers,[]);
    const changed=await runLocalScannerPreflight({...opts,engineCommand:(cmd,args,nativeEnv)=>args.includes("--version")?
      {code:0,output:version.replace("28208","28209")}:scan(cmd,args,nativeEnv)});
    assert.equal(changed.checks.fullEngineVerdictVerified,false);
    const low=await runLocalScannerPreflight({...opts,diskReader:async()=>1});
    assert.equal(low.checks.fullEngineVerdictVerified,false);
    assert.equal(scans,2);
    assert.deepEqual(await readdir(temporary),["existing-user-file.txt"]);
  });
});
