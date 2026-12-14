import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/health.js";

async function readHealth(env) {
  const response = await onRequestGet({ env });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  return response.json();
}

test("health reports an R2 binding as configured without exposing binding details", async () => {
  const payload = await readHealth({ MEDIA_BUCKET: { get() {}, put() {} } });
  assert.equal(payload.storage, "configured");
  assert.equal(payload.storageProvider, "r2");
  assert.equal(payload.payments, "disabled");
  assert.equal(JSON.stringify(payload).includes("MEDIA_BUCKET"), false);
});

test("health reports valid private B2 settings as configured without exposing credentials", async () => {
  const env = {
    B2_S3_ENDPOINT: "https://s3.us-east-005.backblazeb2.com",
    B2_BUCKET: "academie-numerique-private",
    B2_KEY_ID: "test-key-id",
    B2_APPLICATION_KEY: "test-application-key"
  };
  const payload = await readHealth(env);
  assert.equal(payload.storage, "configured");
  assert.equal(payload.storageProvider, "b2");
  const serialized = JSON.stringify(payload);
  assert.equal(serialized.includes(env.B2_KEY_ID), false);
  assert.equal(serialized.includes(env.B2_APPLICATION_KEY), false);
  assert.equal(serialized.includes(env.B2_BUCKET), false);
});

test("health reports incomplete B2 settings as not configured", async () => {
  const payload = await readHealth({
    B2_S3_ENDPOINT: "https://s3.us-east-005.backblazeb2.com",
    B2_BUCKET: "academie-numerique-private"
  });
  assert.equal(payload.storage, "not-configured");
  assert.equal(payload.storageProvider, null);
});


test("health reports the D1 binding state without returning database details", async () => {
  const absent = await readHealth({});
  assert.equal(absent.database, "not-configured");
  const present = await readHealth({ DB: { prepare() {} } });
  assert.equal(present.database, "configured");
  assert.equal(JSON.stringify(present).includes("prepare"), false);
});

test("health reports absent, empty and non-string Turnstile server bindings as not configured", async () => {
  const absent = await readHealth({});
  assert.equal(absent.turnstileServerVerification, "not-configured");
  for (const value of [undefined, null, "", false, 1, {}]) {
    const payload = await readHealth({ TURNSTILE_SECRET_KEY: value });
    assert.equal(payload.turnstileServerVerification, "not-configured");
  }
});

test("health reports Turnstile binding presence without exposing the secret or contacting the provider", async (t) => {
  const providerFetch = t.mock.method(globalThis, "fetch", () => {
    throw new Error("Health must not contact the verification provider.");
  });
  const env = { TURNSTILE_SECRET_KEY: "synthetic-turnstile-server-secret" };
  const payload = await readHealth(env);
  assert.equal(payload.turnstileServerVerification, "configured");
  assert.equal(payload.payments, "disabled");
  const serialized = JSON.stringify(payload);
  assert.equal(serialized.includes(env.TURNSTILE_SECRET_KEY), false);
  assert.equal(serialized.includes("TURNSTILE_SECRET_KEY"), false);
  // Match the verifier's nonempty-string check; this does not validate a secret with the provider.
  const nonempty = await readHealth({ TURNSTILE_SECRET_KEY: " " });
  assert.equal(nonempty.turnstileServerVerification, "configured");
  assert.equal(providerFetch.mock.callCount(), 0);
});

test("health reports media scanner binding presence without exposing service details", async () => {
  const absent = await readHealth({});
  assert.equal(absent.mediaScanner, "not-configured");

  const scanner = { fetch() {} };
  const present = await readHealth({ MEDIA_SCANNER: scanner });
  assert.equal(present.mediaScanner, "configured");
  const serialized = JSON.stringify(present);
  assert.equal(serialized.includes("MEDIA_SCANNER"), false);
  assert.equal(serialized.includes("fetch"), false);
});

test("health reports async media scan dispatch binding presence without exposing service details", async () => {
  const absent = await readHealth({});
  assert.equal(absent.mediaScanDispatch, "not-configured");

  const dispatch = { fetch() {} };
  const present = await readHealth({ MEDIA_SCAN_DISPATCH: dispatch });
  assert.equal(present.mediaScanDispatch, "configured");
  const serialized = JSON.stringify(present);
  assert.equal(serialized.includes("MEDIA_SCAN_DISPATCH"), false);
  assert.equal(serialized.includes("fetch"), false);
});

test("health reports GitHub Actions queue readiness without exposing scanner secrets", async () => {
  const absent = await readHealth({});
  assert.equal(absent.mediaScanDispatch, "not-configured");
  const env = {
    MEDIA_SCAN_RUNNER_SECRET: "runner-secret-test-value-with-at-least-32-characters",
    MEDIA_SCAN_CALLBACK_SECRET: "callback-secret-test-value-with-at-least-32-characters"
  };
  const present = await readHealth(env);
  assert.equal(present.mediaScanDispatch, "github-actions-queue");
  const serialized = JSON.stringify(present);
  assert.equal(serialized.includes(env.MEDIA_SCAN_RUNNER_SECRET), false);
  assert.equal(serialized.includes(env.MEDIA_SCAN_CALLBACK_SECRET), false);
});

test("health reports the selected storage adapter, never an inherited R2 binding",async()=>{
  const env={MEDIA_BUCKET:{get(){}},B2_S3_ENDPOINT:"https://s3.us-east-005.backblazeb2.com",
    B2_BUCKET:"candidate-test",B2_KEY_ID:"fixture",B2_APPLICATION_KEY:"fixture-secret"};
  const valid=await readHealth(env);
  assert.equal(valid.storageProvider,"b2");
  const partial=await readHealth({...env,B2_APPLICATION_KEY:""});
  assert.equal(partial.storage,"not-configured");
  assert.equal(partial.storageProvider,null);
  const legacy=await readHealth({MEDIA_BUCKET:env.MEDIA_BUCKET});
  assert.equal(legacy.storageProvider,"r2");
});
