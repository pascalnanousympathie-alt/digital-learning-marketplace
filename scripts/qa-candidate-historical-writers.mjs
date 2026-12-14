// CI-only, no remote requests or writes. Test exact compiled historical source.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
assert.equal(process.env.CI,"true");
assert.equal(process.argv.length,3,"Usage: node scripts/qa-candidate-historical-writers.mjs <empty runner temp root>");
const root=resolve(process.argv[2]);
const inventory=JSON.parse(await readFile(new URL("../tests/fixtures/candidate-writer-inventory-20261215.json",import.meta.url),"utf8"));
const source=resolve(".");
const git=(cwd,args)=>execFileSync("git",args,{cwd,encoding:"utf8",maxBuffer:16*1024*1024}).trim();
assert.equal(git(source,["rev-parse","HEAD"]),process.env.GITHUB_SHA);
assert.equal(git(source,["status","--porcelain"]),"");
assert.equal(inventory.successful.length,4);
assert.equal(inventory.successful.filter(d=>d.canonical).length,1);
assert.equal(new Set(inventory.successful.map(d=>d.id)).size,4);
const home=join(root,"home");
await mkdir(home);
const cleanEnv={PATH:process.env.PATH,HOME:home,CI:"true",WRANGLER_SEND_METRICS:"false"};
const run=(cmd,args,cwd=source,env=cleanEnv)=>execFileSync(cmd,args,{cwd,env,stdio:"inherit",timeout:180000});
const originalFetch=globalThis.fetch;
let rejected=0,positive=0,closedRoutes=0;
const outputs=[];
const directOrigins=[...inventory.successful.map(d=>d.origin),"https://academie-numerique-candidate.pages.dev"];
const fixtureProduct="10000000-0000-4000-8000-000000000001";
const requests=[
 ["GET","/api/health"],["GET","/api/me"],["GET","/api/products"],
 ["GET","/api/me/seller-draft"],["POST","/api/me/seller-draft"],
 ["GET","/api/me/seller-notifications"],["POST","/api/me/seller-notifications"],
 ["POST","/api/products"],["GET","/api/products/"+fixtureProduct+"/media"],
 ["POST","/api/products/"+fixtureProduct+"/media"],["PUT","/api/products/"+fixtureProduct+"/media"],
 ["DELETE","/api/products/"+fixtureProduct+"/media"],
 ["POST","/api/papi/checkout"],["POST","/api/webhooks/papi"],
 ["POST","/api/internal/media-scan-claim"],["POST","/api/admin/moderation"]
];
try{
 for(const d of inventory.successful){
  assert.match(d.commit,/^[0-9a-f]{40}$/);
  // Explicit shallow fetch of the four pinned immutable commits, not a pull.
  // Git fetch uses the public/repository read channel in an ephemeral CI checkout.
  if(!(()=>{try{return git(source,["cat-file","-t",d.commit])==="commit"}catch{return false}})())
   execFileSync("git",["fetch","--no-tags","--depth=1","origin",d.commit],{cwd:source,stdio:"inherit",timeout:60000});
  const historical=join(root,d.commit),staging=join(root,d.id+"-staging"),out=join(root,d.id+"-bundle");
  execFileSync("git",["worktree","add","--detach",historical,d.commit],{cwd:source,stdio:"inherit",timeout:60000});
  assert.equal(git(historical,["rev-parse","HEAD"]),d.commit);
  assert.equal(git(historical,["status","--porcelain"]),"");
  for(const [p,h] of [["functions/api/_middleware.js",d.middleware],
    ["functions/_shared/candidate-workspace-mode.js",d.guard],
    ["scripts/build-candidate-hosting.mjs","ed6208108342e6593066688ce52f9210a4d87199"],
    ["public/_routes.json","4626e1dd7539d93e14e4ce6077c9c17b542ab8a9"]])
   assert.equal(git(historical,["rev-parse",d.commit+":"+p]),h,p);
  await mkdir(staging);await mkdir(out);
  await writeFile(join(staging,"wrangler.toml"),await readFile(join(historical,"candidate-hosting/wrangler.toml")),{flag:"wx"});
  const stageModule=await import(pathToFileURL(join(historical,"scripts/build-candidate-hosting.mjs")).href);
  const proof=await stageModule.stageCandidate({source:historical,target:staging,branch:stageModule.candidateBranch,commit:d.commit});
  assert.equal(proof.uploads,0);assert.equal(proof.deploymentPerformed,false);
  assert.deepEqual(JSON.parse(await readFile(join(staging,"dist/_routes.json"),"utf8")),{version:1,include:["/api/*"],exclude:[]});
  run("npm",["exec","--yes","--package=wrangler@4.172.1","--","wrangler","pages","functions","build","functions","--outdir",out,"--project-directory",staging,"--build-output-directory",join(staging,"dist")],staging);
  const compiled=join(out,"index.js"),bytes=await readFile(compiled);
  const worker=(await import(pathToFileURL(compiled).href)).default;
  assert.equal(typeof worker?.fetch,"function");
  const m=await import(pathToFileURL(join(historical,"functions/_shared/candidate-workspace-mode.js")).href);
  assert.equal(m.CANDIDATE_ORIGIN,inventory.canonicalOrigin);
  assert.equal(m.CANDIDATE_DB_ID,inventory.databaseId);
  let dbCalls=0,providerCalls=0,assetCalls=0;
  const DB={prepare(sql){dbCalls++;assert.equal(sql,"SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1");return {async first(){return {name:m.CANDIDATE_LAST_MIGRATION}}};}};
  const env={DB,...m.CANDIDATE_FLAGS,ACADEMIE_RUNTIME_MODE:d.mode,TURNSTILE_ALLOWED_HOSTNAME:new URL(m.CANDIDATE_ORIGIN).hostname,
   ASSETS:{fetch(){assetCalls++;throw Error("Unexpected static asset fallback")}}};
  if(d.mode!=="candidate-workspace-v1")Object.assign(env,{SELLER_WORKSPACE_ENABLED:"true",GOOGLE_CLIENT_ID:m.CANDIDATE_GOOGLE_CLIENT_ID,TURNSTILE_SITE_KEY:m.CANDIDATE_TURNSTILE_SITE_KEY,TURNSTILE_SECRET_KEY:"synthetic-not-a-real-secret"});
  if(d.mode==="candidate-storage-v3"){
   const b=await import(pathToFileURL(join(historical,"functions/_shared/candidate-storage-scope.js")).href);
   Object.assign(env,{B2_BUCKET:b.CANDIDATE_BUCKET,B2_S3_ENDPOINT:b.CANDIDATE_ENDPOINT,B2_KEY_ID:"synthetic-key-id",B2_APPLICATION_KEY:"synthetic-not-a-real-application-key"});
  }
  // Ensure the negative tests exercise a valid configuration, not a missing binding.
  assert.equal(m.candidateConfigSafe(env),true);
  globalThis.fetch=async()=>{providerCalls++;throw Error("Network forbidden in historical writer QA");};
  const ctx={waitUntil(){},passThroughOnException(){}};
  const call=async(origin,method,path)=>worker.fetch(new Request(origin+path,{method,
    ...(method==="GET"||method==="HEAD"?{}:{headers:{"Content-Type":"application/json"},body:"{}"})}),env,ctx);
  const ok=await call(inventory.canonicalOrigin,"GET","/api/health");
  assert.equal(ok.status,200,d.commit+" positive control");
  assert.equal((await ok.json()).ok,true);
  assert.equal(dbCalls,1);assert.equal(providerCalls,0);assert.equal(assetCalls,0);positive++;
  dbCalls=0;
  for(const origin of directOrigins)for(const [method,path] of requests){
   const r=await call(origin,method,path);
   assert.equal(r.status,503,d.commit+" "+origin+" "+method+" "+path);
   assert.equal(r.headers.get("cache-control"),"no-store");
   assert.equal(dbCalls,0,"D1 reached on noncanonical origin");
   assert.equal(providerCalls,0,"Provider reached on noncanonical origin");
   assert.equal(assetCalls,0,"Asset fallback reached");
   rejected++;
  }
  // The old canonical version must still refuse new financial/media/scanner routes.
  for(const [method,path] of requests.filter(([,p])=>p.includes("/media")||p.includes("/papi")||p.includes("/admin/"))){
   const r=await call(inventory.canonicalOrigin,method,path);
   assert.equal(r.status,503,d.commit+" closed canonical "+method+" "+path);
   assert.equal(dbCalls,0);assert.equal(providerCalls,0);assert.equal(assetCalls,0);
   closedRoutes++;
  }
  globalThis.fetch=originalFetch;
  outputs.push({id:d.id,commit:d.commit,mode:d.mode,bundleSha256:createHash("sha256").update(bytes).digest("hex"),positiveControl:true,noncanonicalRefusals:directOrigins.length*requests.length,d1CallsOnRefusals:0,providerCalls:0});
  console.log("PASS historical compiled guard",d.id,d.commit);
 }
 assert.equal(positive,4);assert.equal(rejected,320);assert.equal(closedRoutes,32);
 assert.equal(git(source,["status","--porcelain"]),"");
 const result={syntheticOnly:true,remoteRequests:0,remoteWrites:0,writerIsolationVerified:false,
  reviewedSourceCount:positive,noncanonicalRefusals:rejected,closedCanonicalRefusals:closedRoutes,
  sourceGuardProof:true,deploymentContentAttested:false,outputs};
 await writeFile(join(root,"writer-source-proof.json"),JSON.stringify(result,null,2),{flag:"wx"});
 console.log(JSON.stringify(result));
}finally{globalThis.fetch=originalFetch;}
