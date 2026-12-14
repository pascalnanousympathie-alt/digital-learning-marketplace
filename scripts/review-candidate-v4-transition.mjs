// Offline v4 configuration review only. No network, credentials, patch or deploy.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {assertCandidateProject,reviewStorageProfile} from "./install-candidate-b2-bindings.mjs";
import {ANQA_MODE,MEDIA_QA_MODE,CANDIDATE_STORAGE_MODE,CANDIDATE_DB_ID} from "../functions/_shared/candidate-workspace-mode.js";

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const secretNames=["TURNSTILE_SECRET_KEY","B2_KEY_ID","B2_APPLICATION_KEY"];
const fixtures=["CANDIDATE_QA_USER_ID","CANDIDATE_QA_PRODUCT_ID"];
const plain=value=>({type:"plain_text",value});
const copyPlain=vars=>Object.fromEntries(Object.entries(vars)
  .filter(([,entry])=>entry.type==="plain_text")
  .map(([name,entry])=>[name,entry.value]));

// A local review plan is not an apply body, and never a deployment approval.
export function reviewV4Transition({project,profile,mode,userId,productId}) {
  assert.ok(mode===MEDIA_QA_MODE||mode===ANQA_MODE,"Unknown v4 mode");
  assert.ok(typeof userId==="string"&&uuid.test(userId)&&
    typeof productId==="string"&&uuid.test(productId)&&userId!==productId,"Distinct fixture UUIDs required");
  assertCandidateProject(project,true);
  reviewStorageProfile(profile);
  const before=copyPlain(project.deployment_configs.preview.env_vars);
  assert.equal(before.ACADEMIE_RUNTIME_MODE,CANDIDATE_STORAGE_MODE);
  const media=mode===MEDIA_QA_MODE;
  const plainChanges={
    ACADEMIE_RUNTIME_MODE:mode,
    CANDIDATE_QA_USER_ID:userId,
    CANDIDATE_QA_PRODUCT_ID:productId,
    ...(media?{VERIFIED_MULTIPART_RESUME_ENABLED:"true",PRODUCT_COVERS_ENABLED:"true"}:
      {PAPI_SANDBOX_ONLY:"true",PAPI_SANDBOX_SHOP_CODE:"ANQA"})
  };
  const target={...before,...plainChanges};
  const newSecretNames=media?[]:["PAPI_SANDBOX_API_KEY","PAPI_SANDBOX_SIGNING_SECRET"];
  const rollbackPlain={},rollbackRemove=[];
  for(const name of Object.keys(plainChanges)){
    if(Object.hasOwn(before,name))rollbackPlain[name]=before[name];
    else rollbackRemove.push(name);
  }
  rollbackRemove.push(...newSecretNames);
  const render=(values)=>profile.replace(/^\[env\.preview\.vars\][\s\S]*$/m,
    "[env.preview.vars]\n"+Object.entries(values).map(([name,value])=>{
      assert.match(name,/^[A-Z_][A-Z0-9_]*$/);
      assert.ok(typeof value==="string"&&!/["\\\r\n]/.test(value));
      return name+' = "'+value+'"';
    }).join("\n")+"\n");
  return {
    mode:"offline-review-only",targetMode:mode,project:project.name,databaseId:CANDIDATE_DB_ID,
    activationPerformed:false,deployPerformed:false,releaseReviewRequired:true,writerIsolationVerified:false,
    targetProfile:render(target),rollbackProfile:profile,
    previewIntent:{plainVariablesToSet:plainChanges,requiredSecretNames:[...secretNames,...newSecretNames],
      secretNamesToInstallSeparately:newSecretNames},
    rollbackIntent:{plainVariablesToRestore:rollbackPlain,variableNamesToRemove:rollbackRemove},
    requiredExternalEvidence:[
      "exact compiled source and reviewed artifact","writer isolation and approved rollback",
      "operator authenticated fixture identity and ownership",
      "previous unfinished multipart reconciliation",
      ...(media?["private synthetic media consent and B2 scope"]:
        ["ANQA sandbox GET and separate webhook signing proof"])
    ]
  };
}

// Only accepts a private local input snapshot; output contains public
// configuration and fixture IDs, never values of secret_text entries.
// No --apply mode and no API client.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    assert.equal(process.argv.length,4,"Usage: node scripts/review-candidate-v4-transition.mjs <project-json> <fixture-json>");
    const project=JSON.parse(await readFile(process.argv[2],"utf8"));
    const fixture=JSON.parse(await readFile(process.argv[3],"utf8"));
    assert.deepEqual(Object.keys(fixture).sort(),["mode","productId","userId"]);
    const profile=await readFile(new URL("../candidate-hosting/wrangler.toml",import.meta.url),"utf8");
    console.log(JSON.stringify(reviewV4Transition({project,profile,...fixture}),null,2));
  }catch{
    console.error("BLOCKED: Candidate v4 transition review refused. No configuration changed.");
    process.exitCode=1;
  }
}
