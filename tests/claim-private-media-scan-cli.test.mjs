import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

async function runClaim(overrides = {}, { approved = true, redirectResponse = false, backend = 'github-hosted' } = {}) {
  const directory = await mkdtemp(join(tmpdir(), "academie-claim-cli-test-"));
  try {
    await mkdir(join(directory, "scripts"));
    await mkdir(join(directory, "config"));
    for (const name of ["claim-private-media-scan.mjs", "private-media-scan-lib.mjs"]) {
      await copyFile(new URL(`../scripts/${name}`, import.meta.url), join(directory, "scripts", name));
    }
    const policy = structuredClone(PRIVATE_MEDIA_SCAN_POLICY);
    policy.records.processorReview.executionBackend = backend;
    if (approved) {
      policy.status = "approved";
      for (const record of Object.values(policy.records)) record.status = "approved";
    }
    await writeFile(join(directory, "package.json"), '{"type":"module"}\n');
    await writeFile(join(directory, "config/private-media-scan-policy.js"),
      `export const PRIVATE_MEDIA_SCAN_POLICY = ${JSON.stringify(policy)};\n`);
    const callsPath = join(directory, "requests.jsonl");
    const outputPath = join(directory, "github-output");
    await writeFile(outputPath, "");
    const mockPath = join(directory, "mock-network.mjs");
    await writeFile(mockPath, `
      import { appendFile } from "node:fs/promises";
      globalThis.fetch = async (url, init) => {
        await appendFile(${JSON.stringify(callsPath)}, JSON.stringify({
          url: String(url), method: init.method, redirect: init.redirect
        }) + "\\n");
        return ${redirectResponse ? 'new Response(null, {status:307,headers:{Location:"https://example.invalid/"}})' : 'new Response(null, {status:404})'};
      };
    `);
    const env = {
      MEDIA_SCAN_RUNNER_SECRET: "runner-test-secret-with-at-least-32-characters",
      MEDIA_SCAN_CALLBACK_SECRET: "callback-test-secret-with-at-least-32-characters",
      B2_READONLY_KEY_ID: "dedicated-test-key-id",
      B2_READONLY_APPLICATION_KEY: "dedicated-test-application-key",
      B2_READONLY_BUCKET_NAME: policy.target.bucket,
      PRIVATE_MEDIA_SCAN_B2_PREFIX: policy.target.prefix,
      PRIVATE_MEDIA_SCAN_B2_PERMISSIONS: "readFiles",
      PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED: "true",
      PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION: policy.records.privacyNotice.version,
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION: policy.records.sellerConsent.version,
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF: "test-consent-review",
      PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID: "test-processor-review",
      PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID: "test-owner-review",
      ...Object.fromEntries(policy.approvals.map(name => [name, "true"])),
      RUNNER_TEMP: directory,
      GITHUB_OUTPUT: outputPath,
      ...overrides
    };
    const child = spawnSync(process.execPath,
      ["--import", mockPath, join(directory, "scripts/claim-private-media-scan.mjs")],
      { env, encoding: "utf8", timeout: 5000 });
    assert.ifError(child.error);
    const calls = await readFile(callsPath, "utf8").catch(error => {
      if (error.code === "ENOENT") return "";
      throw error;
    });
    return {
      status: child.status, stdout: child.stdout, stderr: child.stderr,
      calls: calls.trim() ? calls.trim().split("\n").map(line => JSON.parse(line)) : [],
      output: await readFile(outputPath, "utf8")
    };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("claim CLI with current notice and consent versions reaches only the mocked Preview queue", async () => {
  const result = await runClaim();
  assert.equal(result.status, 0);
  assert.equal(result.stderr, "");
  assert.equal(result.output, "has_job=false\n");
  assert.deepEqual(result.calls, [{
    url: "https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-claim",
    method: "POST", redirect: "error"
  }]);
});

for (const name of ["PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION", "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION"]) {
  test(`claim CLI rejects stale ${name} before any queue request`, async () => {
    const staleVersion = "stale-review-must-not-be-logged";
    const result = await runClaim({ [name]: staleVersion });
    assert.equal(result.status, 1);
    assert.deepEqual(result.calls, []);
    assert.equal(result.output, "");
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /scan queue claim failed closed/);
    assert.equal(result.stderr.includes(staleVersion), false);
  });
}

test("claim CLI still rejects the draft policy even when both versions match", async () => {
  const result = await runClaim({}, { approved: false });
  assert.equal(result.status, 1);
  assert.deepEqual(result.calls, []);
  assert.equal(result.output, "");
});

test("claim CLI rejects a redirect without a second request or claimed job", async () => {
  const result = await runClaim({}, {redirectResponse:true});
  assert.equal(result.status,1);
  assert.equal(result.calls.length,1);
  assert.equal(result.calls[0].redirect,"error");
  assert.equal(result.output,"");
  assert.match(result.stderr,/failed closed/);
});

test("GitHub claim cannot inherit an approval for a different execution backend",async()=>{
  for(const backend of ["local-controlled-host",null,""]){
    const result=await runClaim({}, {backend});
    assert.equal(result.status,1);
    assert.deepEqual(result.calls,[]);
    assert.equal(result.output,"");
  }
});
