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

const qaProduct="10000000-0000-4000-8000-000000000001";
const scope={CANDIDATE_QA_PRODUCT_ID:qaProduct,CANDIDATE_QA_USER_ID:"20000000-0000-4000-8000-000000000002"};
const sandbox={...scope,ACADEMIE_RUNTIME_MODE:"candidate-papi-sandbox-v4",PAPI_SANDBOX_ONLY:"true",
  PAPI_SANDBOX_SHOP_CODE:"ANQA",PAPI_SANDBOX_API_KEY:"synthetic-sandbox-key",
  PAPI_SANDBOX_SIGNING_SECRET:"pwhsec_"+"b".repeat(64)};
const media={...scope,ACADEMIE_RUNTIME_MODE:"candidate-media-qa-v4",
  VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"};
const upload="/api/products/"+qaProduct+"/media";
async function probe(profile,path,method="GET",origin=CANDIDATE_ORIGIN){
  const env=config(profile);
  const response=await onRequest({env,request:new Request(origin+path,{method}),next:()=>new Response(null,{status:204})});
  return response.status;
}
test("Candidate QA profiles require explicit scope and cannot inherit unrelated privileges", async()=>{
  for(const profile of [sandbox,media]){
    assert.equal(candidateConfigSafe(config(profile)),true);
    for(const changes of [{CANDIDATE_QA_USER_ID:""},{CANDIDATE_QA_PRODUCT_ID:"../other"},{CANDIDATE_QA_PRODUCT_ID:scope.CANDIDATE_QA_USER_ID},
      {BSC_CHECKOUT_ENABLED:"true"},{MEDIA_SCANNER:{}},{PRIVATE_MEDIA_SCAN_ENABLED:"true"},
      {PAPI_UNEXPECTED:"x"},{B2_BUCKET:"academie-numerique-private"},{GOOGLE_CLIENT_ID:"other"}]){
      assert.equal(candidateConfigSafe(config({...profile,...changes})),false);
    }
    assert.equal(await probe(profile,"/api/me","GET","https://preview.academie-numerique-preview.pages.dev"),503);
    for(const route of ["/api/me/withdrawals","/api/internal/media-scan-claim","/api/admin/moderation","/api/products"]){
      assert.equal(await probe(profile,route,"POST"),503);
    }
  }
  for(const bad of [{PAPI_SANDBOX_SHOP_CODE:"other"},{PAPI_SANDBOX_API_KEY:"short"},
    {PAPI_SANDBOX_SIGNING_SECRET:"invalid"},{VERIFIED_MULTIPART_RESUME_ENABLED:"true"}]){
    assert.equal(candidateConfigSafe(config({...sandbox,...bad})),false);
  }
  assert.equal(candidateConfigSafe(config({...media,PAPI_SANDBOX_API_KEY:"not-allowed"})),false);
});
test("Candidate QA isolates verified media from sandbox money routes",async()=>{
  for(const [path,method] of [["/api/papi/checkout","POST"],["/api/webhooks/papi","POST"],["/api/papi/status","GET"]]){
    assert.equal(await probe(sandbox,path,method),204);
    assert.equal(await probe(media,path,method),503);
    assert.equal(await probe({},path,method),503);
    assert.equal(await probe(sandbox,path,"DELETE"),503);
  }
  for(const method of ["GET","POST","PUT","DELETE"]){
    assert.equal(await probe(media,upload,method),204);
    assert.equal(await probe(sandbox,upload,method),503);
    assert.equal(await probe(media,upload.replace(qaProduct,scope.CANDIDATE_QA_USER_ID),method),503);
  }
  assert.equal(await probe(media,upload+"/extra","GET"),503);
});


test("v4 metadata write routes are closed before D1 or any handler; v3 behavior unchanged",async()=>{
  for(const profile of [media,sandbox]){
    let dbCalls=0;
    const env=config({...profile,DB:{prepare(){dbCalls++;throw Error("Unexpected D1 access");}}});
    for(const route of ["/api/me/seller-draft","/api/me/seller-notifications"]){
      const response=await onRequest({env,request:new Request(CANDIDATE_ORIGIN+route,{method:"POST"}),next(){throw Error("Forbidden handler reached");}});
      assert.equal(response.status,503);
      assert.equal(response.headers.get("cache-control"),"no-store");
    }
    assert.equal(dbCalls,0);
  }
  for(const route of ["/api/me/seller-draft","/api/me/seller-notifications"])
    assert.equal(await probe({},route,"POST"),204);
});
