import test from "node:test";
import assert from "node:assert/strict";
import {onRequest} from "../functions/api/_middleware.js";
import {onRequestGet as health} from "../functions/api/health.js";
import {
  CANDIDATE_STORAGE_MODE,CANDIDATE_AUTH_MODE,CANDIDATE_ORIGIN,
  CANDIDATE_GOOGLE_CLIENT_ID,CANDIDATE_TURNSTILE_SITE_KEY,
  CANDIDATE_LAST_MIGRATION,CANDIDATE_FLAGS,candidateConfigSafe
} from "../functions/_shared/candidate-workspace-mode.js";
import {CANDIDATE_BUCKET,CANDIDATE_ENDPOINT} from "../functions/_shared/candidate-storage-scope.js";
function config(overrides={}){
  return {ACADEMIE_RUNTIME_MODE:CANDIDATE_STORAGE_MODE,
    ...CANDIDATE_FLAGS,SELLER_WORKSPACE_ENABLED:"true",
    GOOGLE_CLIENT_ID:CANDIDATE_GOOGLE_CLIENT_ID,
    TURNSTILE_ALLOWED_HOSTNAME:new URL(CANDIDATE_ORIGIN).hostname,
    TURNSTILE_SITE_KEY:CANDIDATE_TURNSTILE_SITE_KEY,TURNSTILE_SECRET_KEY:"synthetic",
    B2_BUCKET:CANDIDATE_BUCKET,B2_S3_ENDPOINT:CANDIDATE_ENDPOINT,
    B2_KEY_ID:"synthetic-key-id",B2_APPLICATION_KEY:"synthetic-application-secret",
    DB:{prepare(){return{first:async()=>({name:CANDIDATE_LAST_MIGRATION})};}},
    ...overrides};
}
test("only explicit storage mode allows the exact dedicated storage configuration",()=>{
  assert.equal(candidateConfigSafe(config()),true);
  assert.equal(candidateConfigSafe(config({ACADEMIE_RUNTIME_MODE:CANDIDATE_AUTH_MODE})),false);
  for(const wrong of [
    {B2_BUCKET:"academie-numerique-private"},
    {B2_S3_ENDPOINT:"https://s3.us-west-004.backblazeb2.com"},
    {B2_KEY_ID:undefined},{B2_APPLICATION_KEY:""},
    {B2_KEY_ID:"bad:fixture"},{B2_APPLICATION_KEY:"secret with spaces"},
    {B2_READONLY_KEY_ID:"fixture"},{MEDIA_BUCKET:{}},
    {MEDIA_SCAN_RUNNER_SECRET:"fixture"},{PRIVATE_MEDIA_SCAN_ENABLED:"true"},
    {PRODUCT_COVERS_ENABLED:"true"},{VERIFIED_MULTIPART_RESUME_ENABLED:"true"},
    {PAPI_SANDBOX_ONLY:"true"},{BSC_CHECKOUT_ENABLED:"true"}
  ])assert.equal(candidateConfigSafe(config(wrong)),false,JSON.stringify(Object.keys(wrong)));
});
test("storage health checks configuration shape without touching any provider",async()=>{
  const env=config();let called=0;
  const request=new Request(CANDIDATE_ORIGIN+"/api/health");
  const r=await onRequest({env,request,next:()=>{called++;return health({env});}});
  assert.equal(r.status,200);assert.equal(called,1);
  const result=await r.json();
  assert.equal(result.storage,"configured");
  assert.equal(result.storageProvider,"b2");
  assert.equal(result.payments,"disabled");
  assert.equal(result.mediaScanDispatch,"not-configured");
  assert.doesNotMatch(JSON.stringify(result),/synthetic|candidate-20261212|backblazeb2/);
});
test("storage qualification cannot open media, scanner, moderation or money routes",async()=>{
  const env=config();
  for(const [path,method] of [
    ["/api/products","POST"],["/api/products/10000000-0000-4000-8000-000000000001/media","GET"],
    ["/api/products/10000000-0000-4000-8000-000000000001/media","POST"],
    ["/api/products/10000000-0000-4000-8000-000000000001/media","PUT"],
    ["/api/products/10000000-0000-4000-8000-000000000001/cover","GET"],
    ["/api/admin/media/cleanup","POST"],["/api/internal/media-scan-claim","POST"],
    ["/api/me/wallet","GET"],["/api/papi/checkout","POST"],["/api/me/withdrawals","POST"]
  ]){
    const response=await onRequest({env,request:new Request(CANDIDATE_ORIGIN+path,{method}),
      next(){throw Error("Forbidden handler invoked");}});
    assert.equal(response.status,503,path);
    assert.doesNotMatch(await response.text(),/synthetic/);
  }
});
