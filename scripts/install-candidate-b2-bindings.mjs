// Operator-only Candidate v3 configuration installer. No deploy, object access,
// token creation, provider activation or secret output. Run in a trusted shell.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { verifyCandidateB2Scope } from "./verify-b2-candidate-scope.mjs";
import {
  CANDIDATE_AUTH_MODE, CANDIDATE_STORAGE_MODE, CANDIDATE_DB_ID,
  CANDIDATE_GOOGLE_CLIENT_ID, CANDIDATE_TURNSTILE_SITE_KEY,
  CANDIDATE_ORIGIN, CANDIDATE_FLAGS
} from "../functions/_shared/candidate-workspace-mode.js";
import { CANDIDATE_BUCKET, CANDIDATE_ENDPOINT } from "../functions/_shared/candidate-storage-scope.js";

const PROJECT = "academie-numerique-candidate";
const ACCOUNT = "bb0d8ef4ba9ec7847cc9802de32c06ed";
const URL = "https://api.cloudflare.com/client/v4/accounts/" + ACCOUNT + "/pages/projects/" + PROJECT;
const SECRET_NAMES = ["TURNSTILE_SECRET_KEY"];
const STORAGE_SECRETS = ["B2_KEY_ID", "B2_APPLICATION_KEY"];
const BASE = Object.freeze({
  ACADEMIE_RUNTIME_MODE: CANDIDATE_AUTH_MODE, ...CANDIDATE_FLAGS,
  SELLER_WORKSPACE_ENABLED: "true",
  TURNSTILE_ALLOWED_HOSTNAME: new globalThis.URL(CANDIDATE_ORIGIN).hostname,
  NODE_VERSION: "24", GOOGLE_CLIENT_ID: CANDIDATE_GOOGLE_CLIENT_ID,
  TURNSTILE_SITE_KEY: CANDIDATE_TURNSTILE_SITE_KEY
});
const V3 = Object.freeze({...BASE, ACADEMIE_RUNTIME_MODE: CANDIDATE_STORAGE_MODE,
  B2_BUCKET: CANDIDATE_BUCKET, B2_S3_ENDPOINT: CANDIDATE_ENDPOINT});
const OTHER_BINDINGS = [
  "ai_bindings","analytics_engine_datasets","browsers","durable_object_namespaces",
  "hyperdrive_bindings","kv_namespaces","mtls_certificates","queue_producers",
  "queue_consumers","r2_buckets","services","workflows","vectorize_bindings",
  "dispatch_namespaces","images","media_buckets"
];
const fail = code => { const error = new Error(code); error.code=code; throw error; };
export function assertCandidateProject(project, storage=false) {
  const source=project?.source?.config;
  const preview=project?.deployment_configs?.preview;
  const db=preview?.d1_databases;
  if(project?.name!==PROJECT || project.source?.type!=="github" ||
      source?.owner!=="pascalnanousympathie-alt" || source?.repo_name!=="digital-learning-marketplace" ||
      project.production_branch!=="main" || source.production_branch!=="main" ||
      source.production_deployments_enabled!==false || source.preview_deployment_setting!=="none" ||
      project.build_config?.root_dir!=="candidate-hosting" ||
      project.build_config?.destination_dir!=="dist" ||
      project.build_config?.build_command!=="node ../scripts/build-candidate-hosting.mjs" ||
      preview?.compatibility_date!=="2026-12-02" ||
      preview?.always_use_latest_compatibility_date!==false ||
      !isDeepStrictEqual(preview?.compatibility_flags,[]) ||
      preview?.fail_open!==false || Object.keys(db||{}).length!==1 ||
      db?.DB?.id!==CANDIDATE_DB_ID ||
      OTHER_BINDINGS.some(k=>Object.keys(preview?.[k]||{}).length))
    fail("CANDIDATE_PROJECT_MISMATCH");
  const expected=storage?V3:BASE;
  const secrets=storage?[...SECRET_NAMES,...STORAGE_SECRETS]:SECRET_NAMES;
  const vars=preview.env_vars||{};
  if(Object.keys(vars).length!==Object.keys(expected).length+secrets.length ||
      !Object.entries(expected).every(([k,value])=>vars[k]?.type==="plain_text"&&vars[k].value===value) ||
      !secrets.every(k=>vars[k]?.type==="secret_text"))
    fail("CANDIDATE_VARIABLES_MISMATCH");
  return true;
}
export function reviewStorageProfile(profile) {
  // Strict allowlist of the reviewed TOML subset. Reject duplicate sections,
  // duplicate keys, unexpected bindings, inherited or embedded credentials.
  const sections = { root: {}, db: {}, vars: {} };
  const expectedSections = ["[[env.preview.d1_databases]]", "[env.preview.vars]"];
  let section = "root", index = 0;
  for (const raw of profile.split(/\r?\n/)) {
    const line=raw.trim();
    if(!line || line.startsWith("#")) continue;
    if(line.startsWith("[")) {
      if(line!==expectedSections[index]) fail("CANDIDATE_V3_PROFILE_NOT_REVIEWED");
      section=index++===0?"db":"vars"; continue;
    }
    const pair=/^([A-Za-z_][A-Za-z0-9_]*) = "([^"\\\r\n]*)"$/.exec(line);
    if(!pair || Object.hasOwn(sections[section],pair[1])) fail("CANDIDATE_V3_PROFILE_NOT_REVIEWED");
    sections[section][pair[1]]=pair[2];
  }
  const expected = {
    root:{name:PROJECT,compatibility_date:"2026-12-02",pages_build_output_dir:"./dist"},
    db:{binding:"DB",database_name:"digital-learning-marketplace-candidate",database_id:CANDIDATE_DB_ID},
    vars:V3
  };
  if(index!==2 || !isDeepStrictEqual(sections,expected)) fail("CANDIDATE_V3_PROFILE_NOT_REVIEWED");
  return true;
}
export async function installCandidateB2({env,apply=false,profile="",fetchImpl=fetch,verifyScope=verifyCandidateB2Scope}) {
  const token=env?.CLOUDFLARE_API_TOKEN;
  if(typeof token!=="string"||token.length<20||/[\s\0]/.test(token)) fail("CLOUDFLARE_CREDENTIALS_UNAVAILABLE");
  if(apply) reviewStorageProfile(profile);
  const scope=await verifyScope(env);
  if(scope?.scopeVerified!==true || scope?.objectAccessPerformed!==false) fail("B2_SCOPE_UNVERIFIED");
  async function request(method,body) {
    let response;
    try {
      response=await fetchImpl(URL,{method,redirect:"error",signal:AbortSignal.timeout(15000),
        headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},
        ...(body?{body:JSON.stringify(body)}:{})});
      if(!response.ok || response.redirected) fail("CLOUDFLARE_API_REJECTED");
      const data=await response.json();
      if(data?.success!==true || !data.result) fail("CLOUDFLARE_API_REJECTED");
      return data.result;
    } catch { fail(method==="PATCH"?"CLOUDFLARE_PATCH_OUTCOME_UNVERIFIED":"CLOUDFLARE_READ_UNAVAILABLE"); }
  }
  const before=await request("GET");
  assertCandidateProject(before);
  if(!apply) return {preflight:true, scopeVerified:true, configured:false, deploymentPerformed:false};
  // Only these five fields may change. Do not resend masked existing secrets.
  const fields={ACADEMIE_RUNTIME_MODE:{type:"plain_text",value:CANDIDATE_STORAGE_MODE},
    B2_BUCKET:{type:"plain_text",value:CANDIDATE_BUCKET},
    B2_S3_ENDPOINT:{type:"plain_text",value:CANDIDATE_ENDPOINT},
    B2_KEY_ID:{type:"secret_text",value:env.B2_KEY_ID},
    B2_APPLICATION_KEY:{type:"secret_text",value:env.B2_APPLICATION_KEY}};
  if(!env.B2_KEY_ID||!env.B2_APPLICATION_KEY) fail("B2_CREDENTIALS_UNAVAILABLE");
  await request("PATCH",{deployment_configs:{preview:{env_vars:fields}}});
  try {
    const after=await request("GET");
    assertCandidateProject(after,true);
    if(!isDeepStrictEqual(before.deployment_configs.production,after.deployment_configs.production))
      fail("CLOUDFLARE_PATCH_OUTCOME_UNVERIFIED");
  }
  catch { fail("CLOUDFLARE_PATCH_OUTCOME_UNVERIFIED"); }
  return {preflight:true,scopeVerified:true,configured:true,deploymentPerformed:false};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try {
    const args=process.argv.slice(2);
    if(args.length!==1||!["--check","--apply"].includes(args[0])) fail("USAGE_CHECK_OR_APPLY");
    const profile=await readFile(new globalThis.URL("../candidate-hosting/wrangler.toml",import.meta.url),"utf8");
    console.log(JSON.stringify(await installCandidateB2({env:process.env,apply:args[0]==="--apply",profile})));
  } catch(error) {
    const code=typeof error?.code==="string"&&/^(CLOUDFLARE_|CANDIDATE_|B2_|USAGE_)[A-Z_]+$/.test(error.code)?error.code:"CANDIDATE_INSTALL_FAILED";
    console.error("BLOCKED: "+code);process.exitCode=1;
  }
}
