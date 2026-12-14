import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {reviewV4Transition} from "../scripts/review-candidate-v4-transition.mjs";
import {candidateConfigSafe,ANQA_MODE,MEDIA_QA_MODE,CANDIDATE_STORAGE_MODE,CANDIDATE_FLAGS,
  CANDIDATE_DB_ID,CANDIDATE_ORIGIN,CANDIDATE_GOOGLE_CLIENT_ID,CANDIDATE_TURNSTILE_SITE_KEY} from "../functions/_shared/candidate-workspace-mode.js";
import {CANDIDATE_BUCKET,CANDIDATE_ENDPOINT} from "../functions/_shared/candidate-storage-scope.js";

const profile=await readFile(new URL("../candidate-hosting/wrangler.toml",import.meta.url),"utf8");
const userId="11111111-1111-4111-8111-111111111111",productId="22222222-2222-4222-8222-222222222222";
const values={...CANDIDATE_FLAGS,ACADEMIE_RUNTIME_MODE:CANDIDATE_STORAGE_MODE,
  SELLER_WORKSPACE_ENABLED:"true",TURNSTILE_ALLOWED_HOSTNAME:new URL(CANDIDATE_ORIGIN).hostname,
  NODE_VERSION:"24",GOOGLE_CLIENT_ID:CANDIDATE_GOOGLE_CLIENT_ID,TURNSTILE_SITE_KEY:CANDIDATE_TURNSTILE_SITE_KEY,
  B2_BUCKET:CANDIDATE_BUCKET,B2_S3_ENDPOINT:CANDIDATE_ENDPOINT};
const marker="SYNTHETIC_SECRET_MUST_NEVER_BE_EXPORTED";
function project(){return {name:"academie-numerique-candidate",production_branch:"main",
  source:{type:"github",config:{owner:"pascalnanousympathie-alt",repo_name:"digital-learning-marketplace",
    production_branch:"main",production_deployments_enabled:false,preview_deployment_setting:"none"}},
  build_config:{root_dir:"candidate-hosting",destination_dir:"dist",build_command:"node ../scripts/build-candidate-hosting.mjs"},
  deployment_configs:{production:{env_vars:{UNRELATED:{type:"secret_text",value:marker}}},
    preview:{compatibility_date:"2026-12-02",compatibility_flags:[],always_use_latest_compatibility_date:false,fail_open:false,
      d1_databases:{DB:{id:CANDIDATE_DB_ID}},env_vars:{
        ...Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{type:"plain_text",value}])),
        ...Object.fromEntries(["TURNSTILE_SECRET_KEY","B2_KEY_ID","B2_APPLICATION_KEY"].map(k=>[k,{type:"secret_text",value:marker}]))
      }}}};}
function review(mode,overrides={}){return reviewV4Transition({project:project(),profile,mode,userId,productId,...overrides});}
test("offline media transition preserves v3 and produces only scoped preview changes",()=>{
  const p=project(),before=structuredClone(p);
  const plan=review(MEDIA_QA_MODE,{project:p});
  assert.deepEqual(p,before);
  assert.equal(plan.activationPerformed,false);assert.equal(plan.deployPerformed,false);
  assert.equal(plan.writerIsolationVerified,false);assert.equal(plan.releaseReviewRequired,true);
  assert.deepEqual(plan.previewIntent.plainVariablesToSet,{ACADEMIE_RUNTIME_MODE:MEDIA_QA_MODE,
    CANDIDATE_QA_USER_ID:userId,CANDIDATE_QA_PRODUCT_ID:productId,
    VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"});
  assert.deepEqual(plan.previewIntent.secretNamesToInstallSeparately,[]);
  assert.equal(plan.rollbackProfile,profile);assert.doesNotMatch(JSON.stringify(plan),new RegExp(marker));
  assert.match(plan.targetProfile,/PAPI_SANDBOX_ONLY = "false"/);
  assert.match(plan.targetProfile,/PRIVATE_MEDIA_SCAN_ENABLED = "false"/);
  assert.match(plan.targetProfile,/BSC_CHECKOUT_ENABLED = "false"/);
  assert.doesNotMatch(plan.targetProfile,/B2_APPLICATION_KEY =/);
});
test("Papi plan cannot enable media, live or scanner and never embeds secret values",()=>{
  const plan=review(ANQA_MODE);
  assert.deepEqual(plan.previewIntent.plainVariablesToSet,{ACADEMIE_RUNTIME_MODE:ANQA_MODE,
    CANDIDATE_QA_USER_ID:userId,CANDIDATE_QA_PRODUCT_ID:productId,PAPI_SANDBOX_ONLY:"true",PAPI_SANDBOX_SHOP_CODE:"ANQA"});
  assert.deepEqual(plan.previewIntent.secretNamesToInstallSeparately,["PAPI_SANDBOX_API_KEY","PAPI_SANDBOX_SIGNING_SECRET"]);
  assert.match(plan.targetProfile,/VERIFIED_MULTIPART_RESUME_ENABLED = "false"/);
  assert.match(plan.targetProfile,/PRODUCT_COVERS_ENABLED = "false"/);
  assert.match(plan.targetProfile,/BSC_LIVE_PAYMENTS_APPROVED = "false"/);
  assert.doesNotMatch(plan.targetProfile,/PAPI_SANDBOX_API_KEY =|PAPI_SANDBOX_SIGNING_SECRET =/);
  assert.doesNotMatch(JSON.stringify(plan),new RegExp(marker));
});
test("each transition satisfies the existing runtime guard only with the required bindings",()=>{
  for(const mode of [MEDIA_QA_MODE,ANQA_MODE]){
    const plan=review(mode);
    const env={...values,...plan.previewIntent.plainVariablesToSet,DB:{prepare(){}},
      TURNSTILE_SECRET_KEY:marker,B2_KEY_ID:"fixture-key",B2_APPLICATION_KEY:marker};
    if(mode===ANQA_MODE){env.PAPI_SANDBOX_API_KEY="synthetic-test-key";env.PAPI_SANDBOX_SIGNING_SECRET="pwhsec_"+"a".repeat(64);}
    assert.equal(candidateConfigSafe(env),true);
    assert.equal(candidateConfigSafe({...env,PRIVATE_MEDIA_SCAN_ENABLED:"true"}),false);
    assert.equal(candidateConfigSafe({...env,PAPI_SANDBOX_ONLY:"true",VERIFIED_MULTIPART_RESUME_ENABLED:"true"}),false);
  }
});
test("rollback intentions exactly restore v3 variable names and values, without sending masked secrets",()=>{
  for(const mode of [MEDIA_QA_MODE,ANQA_MODE]){
    const plan=review(mode),names=plan.rollbackIntent.variableNamesToRemove;
    const vars={...values,...plan.previewIntent.plainVariablesToSet};
    for(const n of plan.previewIntent.secretNamesToInstallSeparately)vars[n]=marker;
    Object.assign(vars,plan.rollbackIntent.plainVariablesToRestore);
    for(const n of names)delete vars[n];
    assert.deepEqual(vars,values);
    assert.equal(plan.rollbackProfile,profile);
    assert.doesNotMatch(JSON.stringify(plan.rollbackIntent),new RegExp(marker));
  }
});
test("rejects invalid or equal fixture IDs, unknown modes, wrong database, secret drift and enabled autos",()=>{
  for(const input of [{userId:"invalid"},{productId:userId},{mode:"production"},{mode:CANDIDATE_STORAGE_MODE}])
    assert.throws(()=>review(MEDIA_QA_MODE,input));
  for(const change of [
    p=>p.deployment_configs.preview.d1_databases.DB.id="wrong",
    p=>p.source.config.production_deployments_enabled=true,
    p=>p.source.config.preview_deployment_setting="all",
    p=>p.deployment_configs.preview.services={OTHER:{}},
    p=>p.deployment_configs.preview.env_vars.B2_KEY_ID={type:"plain_text",value:marker},
    p=>p.deployment_configs.preview.env_vars.EXTRA={type:"plain_text",value:"yes"},
    p=>p.deployment_configs.preview.env_vars.PAPI_SANDBOX_ONLY.value="true"
  ]){const p=project();change(p);assert.throws(()=>review(MEDIA_QA_MODE,{project:p}));}
  assert.throws(()=>review(MEDIA_QA_MODE,{profile:profile+'\nB2_APPLICATION_KEY = "'+marker+'"\n'}));
});
