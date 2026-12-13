import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { installCandidateB2,reviewStorageProfile,assertCandidateProject } from "../scripts/install-candidate-b2-bindings.mjs";
import { CANDIDATE_AUTH_MODE,CANDIDATE_STORAGE_MODE,CANDIDATE_DB_ID,CANDIDATE_FLAGS,
  CANDIDATE_ORIGIN,CANDIDATE_GOOGLE_CLIENT_ID,CANDIDATE_TURNSTILE_SITE_KEY } from "../functions/_shared/candidate-workspace-mode.js";
import { CANDIDATE_BUCKET,CANDIDATE_ENDPOINT } from "../functions/_shared/candidate-storage-scope.js";

const fixture=()=>{
  const values={ACADEMIE_RUNTIME_MODE:CANDIDATE_AUTH_MODE,...CANDIDATE_FLAGS,
    SELLER_WORKSPACE_ENABLED:"true",TURNSTILE_ALLOWED_HOSTNAME:new URL(CANDIDATE_ORIGIN).hostname,
    GOOGLE_CLIENT_ID:CANDIDATE_GOOGLE_CLIENT_ID,TURNSTILE_SITE_KEY:CANDIDATE_TURNSTILE_SITE_KEY,NODE_VERSION:"24"};
  return {name:"academie-numerique-candidate",
    build_config:{root_dir:"candidate-hosting",destination_dir:"dist",build_command:"node ../scripts/build-candidate-hosting.mjs"},
    production_branch:"main",source:{type:"github",config:{
    owner:"pascalnanousympathie-alt",repo_name:"digital-learning-marketplace",production_branch:"main",
    production_deployments_enabled:false,preview_deployment_setting:"none"}},deployment_configs:{
    production:{env_vars:{KEEP:{type:"secret_text"}}},
    preview:{compatibility_date:"2026-12-02",compatibility_flags:[],always_use_latest_compatibility_date:false,
      fail_open:false,d1_databases:{DB:{id:CANDIDATE_DB_ID}},env_vars:{
      ...Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{type:"plain_text",value}])),
      TURNSTILE_SECRET_KEY:{type:"secret_text"}}}}};
};
const env={CLOUDFLARE_API_TOKEN:"synthetic-cloudflare-token-only",B2_KEY_ID:"synthetic-b2-id",
  B2_APPLICATION_KEY:"synthetic-b2-secret-fixture"};
const verifyScope=async()=>({scopeVerified:true,objectAccessPerformed:false});
const active=await readFile(new URL("../candidate-hosting/wrangler.toml",import.meta.url),"utf8");
const profile=await readFile(new URL("../candidate-hosting/wrangler.workspace-v2.toml",import.meta.url),"utf8");
const v3=await readFile(new URL("../candidate-hosting/wrangler.storage-v3.toml",import.meta.url),"utf8");

function fake(project=fixture()) {
  const calls=[];
  return {calls,project,fetchImpl:async(url,init)=>{
    calls.push({url,method:init.method,redirect:init.redirect,body:init.body?JSON.parse(init.body):null});
    assert.equal(init.redirect,"error");
    if(init.method==="PATCH") {
      const patch=JSON.parse(init.body);
      assert.deepEqual(Object.keys(patch),["deployment_configs"]);
      assert.deepEqual(Object.keys(patch.deployment_configs),["preview"]);
      Object.assign(project.deployment_configs.preview.env_vars,patch.deployment_configs.preview.env_vars);
    }
    return Response.json({success:true,result:project});
  }};
}
test("no Cloudflare credential fails closed before requests",async()=>{
  const f=fake(); await assert.rejects(installCandidateB2({env:{},...f,verifyScope}),{code:"CLOUDFLARE_CREDENTIALS_UNAVAILABLE"});
  assert.equal(f.calls.length,0);
});
test("real scope precondition cannot be skipped",async()=>{
  const f=fake(); await assert.rejects(installCandidateB2({env,...f,verifyScope:async()=>({scopeVerified:false})}),{code:"B2_SCOPE_UNVERIFIED"});
  assert.equal(f.calls.length,0);
});
test("refuse build or runtime drift before sending any secrets",async()=>{
  for(const change of [
    p=>p.build_config.root_dir=".",
    p=>p.build_config.destination_dir="public",
    p=>p.build_config.build_command="npm run build",
    p=>p.deployment_configs.preview.compatibility_date="2026-12-03",
    p=>p.deployment_configs.preview.always_use_latest_compatibility_date=true,
    p=>p.deployment_configs.preview.compatibility_flags=["nodejs_compat"]
  ]) {
    const f=fake();change(f.project);
    await assert.rejects(installCandidateB2({env,...f,verifyScope,apply:true,profile:v3}),{code:"CANDIDATE_PROJECT_MISMATCH"});
    assert.deepEqual(f.calls.map(x=>x.method),["GET"]);
  }
});
test("check mode is GET only",async()=>{
  const f=fake(); const result=await installCandidateB2({env,...f,verifyScope});
  assert.deepEqual(f.calls.map(x=>x.method),["GET"]);assert.equal(result.configured,false);
});
test("rejects wrong database, other services, inherited bindings, enabled autos, or Papi flags",()=>{
  for(const change of [p=>p.deployment_configs.preview.d1_databases.DB.id="wrong",
    p=>p.deployment_configs.preview.services={MEDIA_SCANNER:{}},
    p=>p.deployment_configs.preview.env_vars.B2_KEY_ID={type:"secret_text"},
    p=>p.source.config.production_deployments_enabled=true,
    p=>p.source.config.preview_deployment_setting="all",
    p=>p.deployment_configs.preview.env_vars.PAPI_SANDBOX_ONLY.value="true"]) {
      const p=fixture();change(p);assert.throws(()=>assertCandidateProject(p));
    }
});
test("deployed profile must satisfy the reviewed v3 contract",()=>{
  assert.equal(reviewStorageProfile(active),true);
});
test("rollback v2 or a profile with secrets cannot be applied",async()=>{
  const f=fake();await assert.rejects(installCandidateB2({env,...f,verifyScope,apply:true,profile}),{code:"CANDIDATE_V3_PROFILE_NOT_REVIEWED"});
  assert.equal(f.calls.length,0);assert.throws(()=>reviewStorageProfile(v3+'\nB2_APPLICATION_KEY = "fixture"'));
});
test("reviewed profile rejects duplicate assignments, extra sections and unknown flags",()=>{
  assert.equal(reviewStorageProfile(v3),true);
  for(const bad of [v3+'\nB2_BUCKET = "other"\n',v3+'\n[env.production.vars]\n',v3+'\nEXTRA_VAR = "yes"\n',v3.replace('binding = "DB"','binding = "OTHER"')])
    assert.throws(()=>reviewStorageProfile(bad),{code:"CANDIDATE_V3_PROFILE_NOT_REVIEWED"});
});
test("v3 apply touches only intended preview variables and reads back, never deploys",async()=>{
  const f=fake(); const prod=structuredClone(f.project.deployment_configs.production);
  const r=await installCandidateB2({env,...f,verifyScope,apply:true,profile:v3});
  assert.deepEqual(f.calls.map(x=>x.method),["GET","PATCH","GET"]);
  assert.deepEqual(Object.keys(f.calls[1].body.deployment_configs.preview.env_vars).sort(),["ACADEMIE_RUNTIME_MODE","B2_APPLICATION_KEY","B2_BUCKET","B2_KEY_ID","B2_S3_ENDPOINT"].sort());
  assert.deepEqual(f.project.deployment_configs.production,prod);
  assert.equal(r.configured,true);assert.equal(r.deploymentPerformed,false);
  assert.doesNotMatch(JSON.stringify(r),/synthetic/);
});
test("unverified patch result is not retried",async()=>{
  let calls=0;const f=fake();
  await assert.rejects(installCandidateB2({env,verifyScope,apply:true,profile:v3,fetchImpl:async(...args)=>{
    calls++;if(calls===2)throw Error("network");return f.fetchImpl(...args);
  }}),{code:"CLOUDFLARE_PATCH_OUTCOME_UNVERIFIED"});assert.equal(calls,2);
});
