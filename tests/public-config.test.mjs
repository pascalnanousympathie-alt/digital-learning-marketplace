import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/config.js";

const sandboxSecret = "pwhsec_" + "a".repeat(64);

test("public config exposes only public identifiers and disabled payment feature state", async () => {
  const response = await onRequestGet({
    env: {
      GOOGLE_CLIENT_ID: "1234567890-example.apps.googleusercontent.com",
      TURNSTILE_SITE_KEY: "0x-test-site-key",
      TURNSTILE_SECRET_KEY: "must-never-be-returned",
      GOOGLE_CLIENT_SECRET: "must-never-be-returned",
      BSC_PAYMENT_WALLET: "0x1111111111111111111111111111111111111111",
      BSC_CHECKOUT_ENABLED: "false",
      PAPI_SANDBOX_ONLY: "true",
      PAPI_SANDBOX_API_KEY: "sandbox-key-that-is-never-returned",
      PAPI_SANDBOX_SIGNING_SECRET: sandboxSecret
    }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    googleClientId: "1234567890-example.apps.googleusercontent.com",
    turnstileSiteKey: "0x-test-site-key",
    papiSandboxPaymentsEnabled: true,
    bscCheckoutEnabled: false,
    verifiedMultipartResumeEnabled: false,
    productCoversEnabled: false,
    sellerSubmissionPlanEnabled: false,
    sellerWorkspaceEnabled: false
  });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("public config exposes Papi sandbox disabled when any required server gate is missing", async () => {
  for (const env of [
    {},
    { PAPI_SANDBOX_ONLY: "true", PAPI_SANDBOX_API_KEY: "sandbox-key-that-is-never-returned" },
    { PAPI_SANDBOX_ONLY: "false", PAPI_SANDBOX_API_KEY: "sandbox-key-that-is-never-returned", PAPI_SANDBOX_SIGNING_SECRET: sandboxSecret },
    { PAPI_SANDBOX_ONLY: "true", PAPI_SANDBOX_API_KEY: "short", PAPI_SANDBOX_SIGNING_SECRET: sandboxSecret },
    { PAPI_SANDBOX_ONLY: "true", PAPI_SANDBOX_API_KEY: "sandbox-key-that-is-never-returned", PAPI_SANDBOX_SIGNING_SECRET: "not-a-valid-secret" }
  ]) {
    const response = await onRequestGet({ env });
    const payload = await response.json();
    assert.equal(payload.papiSandboxPaymentsEnabled, false);
    assert.equal(payload.bscCheckoutEnabled, false);
  }
});

test("public config never returns sandbox API keys or signing secrets", async () => {
  const apiKey = "sandbox-key-that-is-never-returned";
  const response = await onRequestGet({
    env: {
      PAPI_SANDBOX_ONLY: "true",
      PAPI_SANDBOX_API_KEY: apiKey,
      PAPI_SANDBOX_SIGNING_SECRET: sandboxSecret
    }
  });
  const text = JSON.stringify(await response.json());
  assert.equal(text.includes(apiKey), false);
  assert.equal(text.includes(sandboxSecret), false);
});

test("public config remains safe when OAuth and payment gateways are not configured", async () => {
  const response = await onRequestGet({ env: {} });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    googleClientId: "",
    turnstileSiteKey: "",
    papiSandboxPaymentsEnabled: false,
    bscCheckoutEnabled: false,
    verifiedMultipartResumeEnabled: false,
    productCoversEnabled: false,
    sellerSubmissionPlanEnabled: false,
    sellerWorkspaceEnabled: false
  });
});

test("verified multipart config requires explicit flag and available migration", async () => {
  let probes=0;
  const DB={prepare(sql){assert.match(sql,/SELECT resume_manifest_json/);return{async all(){probes++;return {results:[]};}};}};
  assert.equal((await (await onRequestGet({env:{DB}})).json()).verifiedMultipartResumeEnabled,false);
  assert.equal(probes,0);
  assert.equal((await (await onRequestGet({env:{DB,VERIFIED_MULTIPART_RESUME_ENABLED:"true"}})).json()).verifiedMultipartResumeEnabled,true);
  assert.equal(probes,1);
  const unavailable={prepare(){throw new Error("missing migration");}};
  assert.equal((await (await onRequestGet({env:{DB:unavailable,VERIFIED_MULTIPART_RESUME_ENABLED:"true"}})).json()).verifiedMultipartResumeEnabled,false);
});

test("optional cover config needs both verified resume and cover schema readiness",async()=>{
  const DB={prepare(){return{async all(){return{results:[]};}};}};
  const read=async env=>(await (await onRequestGet({env})).json()).productCoversEnabled;
  assert.equal(await read({DB,PRODUCT_COVERS_ENABLED:"true"}),false);
  assert.equal(await read({DB,VERIFIED_MULTIPART_RESUME_ENABLED:"true"}),false);
  assert.equal(await read({DB,VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"}),true);
  const old={prepare(sql){if(sql.includes("is_cover"))throw new Error("no such column: is_cover");return{async all(){return{results:[]};}};}};
  assert.equal(await read({DB:old,VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"}),false);
});

test("submission plan is offered only when its schema and verified resume are ready",async()=>{
  const DB={prepare(){return{async all(){return {results:[]};}};}};
  const read=async env=>(await (await onRequestGet({env})).json()).sellerSubmissionPlanEnabled;
  assert.equal(await read({DB,SELLER_SUBMISSION_PLAN_ENABLED:"true"}),false);
  assert.equal(await read({DB,VERIFIED_MULTIPART_RESUME_ENABLED:"true"}),false);
  assert.equal(await read({DB,VERIFIED_MULTIPART_RESUME_ENABLED:"true",SELLER_SUBMISSION_PLAN_ENABLED:"true"}),true);
  const old={prepare(sql){if(sql.includes("seller_submission_items"))throw new Error("no such table: seller_submission_items");return {async all(){return {results:[]};}};}};
  assert.equal(await read({DB:old,VERIFIED_MULTIPART_RESUME_ENABLED:"true",SELLER_SUBMISSION_PLAN_ENABLED:"true"}),false);
});
