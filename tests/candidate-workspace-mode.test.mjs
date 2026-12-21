import test from "node:test";
import assert from "node:assert/strict";
import {onRequest} from "../functions/api/_middleware.js";
import {
  CANDIDATE_MODE,CANDIDATE_ORIGIN,CANDIDATE_FLAGS,
  CANDIDATE_LAST_MIGRATION,candidateConfigSafe,candidateForbiddenBinding
} from "../functions/_shared/candidate-workspace-mode.js";

function fixture(overrides={}) {
  let dbCalls=0,nextCalls=0;
  const env={
    ACADEMIE_RUNTIME_MODE:CANDIDATE_MODE,...CANDIDATE_FLAGS,
    TURNSTILE_ALLOWED_HOSTNAME:new URL(CANDIDATE_ORIGIN).hostname,
    DB:{prepare(sql){dbCalls++;assert.match(sql,/d1_migrations/);
      return{first:async()=>({name:CANDIDATE_LAST_MIGRATION})};}},
    ...overrides
  };
  return {env,counts:()=>[dbCalls,nextCalls],
    async call(path="/api/health",method="GET",origin=CANDIDATE_ORIGIN) {
      return onRequest({env,request:new Request(origin+path,{method}),
        next:async()=>{nextCalls++;return new Response("fixture");}});
    }};
}
test("legacy mode unchanged only when explicit mode is absent",async()=>{
  const f=fixture({ACADEMIE_RUNTIME_MODE:undefined,B2_KEY_ID:"synthetic-legacy"});
  assert.equal((await f.call("/api/internal/media-scan-claim","POST","https://scan-mainline-preview.academie-numerique-preview.pages.dev")).status,200);
  assert.deepEqual(f.counts(),[0,1]);
});
test("unknown explicit runtime mode fails closed before DB or downstream",async()=>{
  for(const mode of ["",null,"production","candidate-workspace-v2","TRUE"]){
    const f=fixture({ACADEMIE_RUNTIME_MODE:mode});
    assert.equal((await f.call()).status,503);
    assert.deepEqual(f.counts(),[0,0]);
  }
});
test("candidate permits only reviewed metadata routes at the exact alias",async()=>{
  const f=fixture();
  assert.equal(candidateConfigSafe(f.env),true);
  for(const path of ["/api/health","/api/config","/api/products",
    "/api/products/10000000-0000-4000-8000-000000000001"]){
    assert.equal((await f.call(path)).status,200,path);
  }
  assert.deepEqual(f.counts(),[4,4]);
});
test("candidate blocks scanner, media, publication, operations, payment and unknown routes",async()=>{
  const f=fixture();
  for(const [path,method] of [
    ["/api/me","GET"],["/api/me/seller-draft","GET"],["/api/me/seller-draft","POST"],
    ["/api/me/seller-notifications","POST"],["/api/me/purchases","GET"],["/api/products","POST"],["/api/products/10000000-0000-4000-8000-000000000001/media","POST"],
    ["/api/products/10000000-0000-4000-8000-000000000001/cover","GET"],
    ["/api/products/10000000-0000-4000-8000-000000000001/plan","GET"],
    ["/api/internal/media-scan-claim","POST"],["/api/internal/media-scan-callback","POST"],
    ["/api/admin/operations","GET"],["/api/admin/moderation","POST"],
    ["/api/papi/checkout","POST"],["/api/webhooks/papi","POST"],
    ["/api/checkout","POST"],["/api/me/withdrawals","POST"],["/api/me/wallet","GET"],
    ["/api/me/seller-draft","DELETE"],["/api/me/seller-draft/","POST"],
    ["/api/%6de/seller-draft","POST"],["/api/unknown","GET"]
  ]){
    const response=await f.call(path,method);
    assert.equal(response.status,503,path);
    assert.equal(response.headers.get("cache-control"),"no-store");
  }
  assert.deepEqual(f.counts(),[0,0]);
});
test("candidate rejects historical aliases, hashes and deceptive origins",async()=>{
  const f=fixture();
  for(const origin of [
    "https://scan-mainline-preview.academie-numerique-preview.pages.dev",
    "https://c0d8be23.academie-numerique-preview.pages.dev",
    "https://academie-numerique-preview.pages.dev",CANDIDATE_ORIGIN+".example.org",
    CANDIDATE_ORIGIN.replace("https:","http:")
  ])assert.equal((await f.call("/api/health","GET",origin)).status,503);
  assert.deepEqual(f.counts(),[0,0]);
});
test("inherited credentials or services block the whole candidate before any provider use",async()=>{
  for(const key of [
    "B2_BUCKET","B2_KEY_ID","B2_APPLICATION_KEY","B2_S3_ENDPOINT","MEDIA_BUCKET",
    "MEDIA_SCAN_RUNNER_SECRET","MEDIA_SCAN_CALLBACK_SECRET","MEDIA_SCAN_STATUS_SECRET",
    "PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME","OPERATIONS_AGENT","AI","AI_GATEWAY_ID",
    "MEDIA_SCANNER","MEDIA_SCAN_DISPATCH","PAPI_SANDBOX_API_KEY","PAPI_SANDBOX_SIGNING_SECRET",
    "BSC_PAYMENT_WALLET"
  ]){
    assert.equal(candidateForbiddenBinding(key),true,key);
    const f=fixture({[key]:"synthetic-sensitive-value"});
    const response=await f.call();
    assert.equal(response.status,503,key);
    assert.doesNotMatch(await response.text(),/synthetic-sensitive-value/);
    assert.deepEqual(f.counts(),[0,0]);
  }
});
test("every required flag is exact; missing or contradictory flags deny access",async()=>{
  for(const [key,value] of Object.entries(CANDIDATE_FLAGS)){
    for(const incorrect of [undefined,value==="true"?"false":"true"]){
      const f=fixture({[key]:incorrect});
      assert.equal((await f.call()).status,503,key);
      assert.deepEqual(f.counts(),[0,0]);
    }
  }
  const f=fixture({TURNSTILE_ALLOWED_HOSTNAME:"academie-numerique-preview.pages.dev"});
  assert.equal((await f.call()).status,503);
  assert.deepEqual(f.counts(),[0,0]);
});
test("old schema or query failure cannot fall back to another database",async()=>{
  for(const DB of [undefined,{prepare(){return{first:async()=>({name:"0020_media_scan_per_file_consent.sql"})}}},{prepare(){throw Error("fixture DB unavailable")}}]){
    const f=fixture({DB});
    assert.equal((await f.call()).status,503);
    assert.equal(f.counts()[1],0);
  }
});

test("dedicated project never falls back to legacy handlers when the mode is absent",async()=>{
  const f=fixture({ACADEMIE_RUNTIME_MODE:undefined});
  for(const origin of [CANDIDATE_ORIGIN,"https://academie-numerique-candidate.pages.dev",
    "https://hash-fixture.academie-numerique-candidate.pages.dev"])
    assert.equal((await f.call("/api/health","GET",origin)).status,503);
  assert.deepEqual(f.counts(),[0,0]);
});
test("anonymous candidate rejects accidental OAuth and Turnstile credential inheritance",async()=>{
  for(const name of ["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","TURNSTILE_SITE_KEY","TURNSTILE_SECRET_KEY"]){
    const f=fixture({[name]:"fixture"});
    assert.equal((await f.call()).status,503,name);
    assert.deepEqual(f.counts(),[0,0]);
  }
});
