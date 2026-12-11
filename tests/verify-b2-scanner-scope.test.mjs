import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { verifyScannerB2Scope, SCANNER_BUCKET, SCANNER_PREFIX } from "../scripts/verify-b2-scanner-scope.mjs";

const env = {
  B2_READONLY_KEY_ID: "dedicated-test-id",
  B2_READONLY_APPLICATION_KEY: "dedicated-test-secret-value"
};
const allowed = {
  authorizationToken: "opaque-test-token",
  apiInfo: {
    storageApi: {
      downloadUrl: "https://f001.backblazeb2.com",
      allowed: {
        capabilities: ["readFiles"],
        buckets: [{ id: "bucket-test", name: SCANNER_BUCKET }],
        namePrefix: SCANNER_PREFIX
      }
    }
  }
};
function mockAuthorization(payload, inspect) {
  return async (url, options) => {
    inspect?.(url, options);
    return { ok: true, json: async () => payload };
  };
}

test("scope preflight validates exact read-only B2 authorization without object reads", async () => {
  let calls = 0;
  const result = await verifyScannerB2Scope(env, mockAuthorization(allowed, (url, options) => {
    calls++;
    assert.equal(url, "https://api.backblazeb2.com/b2api/v4/b2_authorize_account");
    assert.equal(options.method, "GET");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Accept, "application/json");
    assert.match(options.headers.Authorization, /^Basic /);
    assert.ok(options.signal);
  }));
  assert.equal(calls, 1);
  assert.deepEqual(result, {
    bucket: SCANNER_BUCKET, prefix: SCANNER_PREFIX, capabilities: ["readFiles"]
  });
  assert.equal(JSON.stringify(result).includes("opaque-test-token"), false);
});

test("scope preflight fails before network access for missing credentials", async () => {
  let calls = 0;
  await assert.rejects(
    verifyScannerB2Scope({ ...env, B2_READONLY_APPLICATION_KEY: "" }, async () => {
      calls++;
      throw new Error("Unexpected network request");
    }),
    /Dedicated scanner credentials are not configured/
  );
  assert.equal(calls, 0);
});

test("scope preflight refuses broad access, extra bucket, or wrong prefix", async () => {
  const mutations = [
    { capabilities: ["readFiles", "writeFiles"] },
    { capabilities: ["readFiles", "listFiles"] },
    { buckets: [{ id: "bucket-test", name: SCANNER_BUCKET }, { id: "other", name: "other" }] },
    { buckets: [{ id: "bucket-test", name: "different-bucket" }] },
    { namePrefix: "" },
    { namePrefix: "other/" }
  ];
  for (const override of mutations) {
    const response = structuredClone(allowed);
    Object.assign(response.apiInfo.storageApi.allowed, override);
    await assert.rejects(verifyScannerB2Scope(env, mockAuthorization(response)));
  }
});

test("scope preflight fails closed on unsuccessful or incomplete authorization", async () => {
  await assert.rejects(verifyScannerB2Scope(env, async () => ({ ok: false })));
  await assert.rejects(verifyScannerB2Scope(env, mockAuthorization({ apiInfo: {} })));
});

test("CLI identifies missing scanner configuration without printing secret values", async () => {
  const secret = "secret-sentinel-never-print-9e427d";
  const script = fileURLToPath(new URL("../scripts/verify-b2-scanner-scope.mjs", import.meta.url));
  await assert.rejects(promisify(execFile)(process.execPath, [script], {
    env: { B2_READONLY_APPLICATION_KEY: secret }, timeout: 5000
  }), error => {
    assert.equal(error.code, 1);
    assert.equal(error.stdout, "");
    assert.match(error.stderr, /BLOCKED: Configure valid B2_READONLY_KEY_ID and B2_READONLY_APPLICATION_KEY/);
    assert.equal(error.stderr.includes(secret), false);
    assert.equal(error.stderr.includes("PASS"), false);
    return true;
  });
});
