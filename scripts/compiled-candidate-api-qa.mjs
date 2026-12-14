// Candidate backend QA, not UI-only release validation or promotion.
// Synthetic fixtures ONLY; no remote binding, real provider, scan or deployment.
import assert from "node:assert/strict";
import {execFileSync,spawn} from "node:child_process";
import {mkdtemp,copyFile,cp,mkdir,writeFile,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";

assert.equal(process.env.CI,"true","CI-only candidate integration harness");
assert.equal(process.argv.length,3,"Usage: node scripts/compiled-candidate-api-qa.mjs <compiled-worker>");
const sha=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
assert.equal(sha,process.env.GITHUB_SHA);
const worker=await readFile(resolve(process.argv[2]));
const workerSha256=createHash("sha256").update(worker).digest("hex");
const root=await mkdtemp(join(tmpdir(),"academie-compiled-api-qa-"));
// Keep the watched Worker source separate from mutable npm caches, SQLite
// state, SQL fixtures and temporary files. Wrangler's no-bundle discovery
// must not attach those files as additional modules.
const home=join(root,"home"), runtime=join(root,"runtime"), temp=join(root,"tmp");
await Promise.all([home,runtime,temp].map(path=>mkdir(path)));
await cp(resolve("migrations"),join(root,"migrations"),{recursive:true,errorOnExist:true,force:false});
await writeFile(join(runtime,"worker.mjs"),worker,{flag:"wx"});
await copyFile(resolve("tests/fixtures/compiled-preview-api.sql"),join(root,"fixture.sql"));
await writeFile(join(runtime,"wrangler.toml"),'name = "academie-synthetic-compiled-api-qa"\nmain = "worker.mjs"\ncompatibility_date = "2026-12-02"\nno_bundle = true\nworkers_dev = false\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "academie-fixture-only"\ndatabase_id = "00000000-0000-4000-8000-000000000099"\nmigrations_dir = "../migrations"\nremote = false\n\n[vars]\nGOOGLE_CLIENT_ID = "qa-fixture.apps.googleusercontent.com"\nVERIFIED_MULTIPART_RESUME_ENABLED = "true"\nPRODUCT_COVERS_ENABLED = "true"\nSELLER_SUBMISSION_PLAN_ENABLED = "true"\nSELLER_WORKSPACE_ENABLED = "true"\n',{flag:"wx"});
// No inherited provider credentials, tokens or application environment.
const env={PATH:process.env.PATH,HOME:home,TMPDIR:temp,CI:"true",WRANGLER_SEND_METRICS:"false",NO_PROXY:"127.0.0.1,localhost"};
const args=["exec","--yes","--package=wrangler@4.172.1","--","wrangler"];
const run=(...command)=>execFileSync("npm",[...args,...command],{cwd:runtime,env,stdio:"inherit",timeout:180000});
run("d1","migrations","apply","DB","--local","--persist-to",join(root,"state"));
run("d1","execute","DB","--local","--persist-to",join(root,"state"),"--file",join(root,"fixture.sql"));

const origin="http://127.0.0.1:8799";
const child=spawn("npm",[...args,"dev","--local","--ip","127.0.0.1","--port","8799","--persist-to",join(root,"state")],{cwd:runtime,env,detached:true,stdio:["ignore","pipe","pipe"]});
let log="";
for(const stream of [child.stdout,child.stderr])stream.on("data",d=>{log=(log+d.toString()).slice(-12000)});
let childError;
child.on("error",e=>{childError=e});
let checks=0;
const expect=async(path,status,options={})=>{
  assert.ok(path.startsWith("/api/")&&!path.startsWith("//"));
  const r=await fetch(origin+path,{...options,redirect:"error",signal:AbortSignal.timeout(5000)});
  assert.equal(r.status,status,path);
  assert.match(r.headers.get("content-type")||"",/application\/json/);
  const body=await r.json();
  checks++;
  console.log("PASS candidate API",options.method||"GET",path,status);
  return body;
};
const ids={approved:"10000000-0000-4000-8000-000000000001",pending:"10000000-0000-4000-8000-000000000002",rejected:"10000000-0000-4000-8000-000000000003",media:"20000000-0000-4000-8000-000000000001"};
const forbiddenFields=/private_object_key|privateObjectKey|B2_APPLICATION_KEY|MEDIA_SCAN_RUNNER_SECRET|TURNSTILE_SECRET_KEY|notification_token/;
try{
  let ready=false,lastProbe="not attempted";
  const probeCounts={};
  for(let i=0;i<60;i++){
    if(childError)throw childError;
    assert.equal(child.exitCode,null,"Local runtime exited before readiness");
    try{
      const r=await fetch(origin+"/api/health",{signal:AbortSignal.timeout(1000),redirect:"error"});
      lastProbe="HTTP "+r.status;
      if(r.ok){
        const body=await r.json();
        if(body.ok===true&&body.database==="configured"&&body.storage==="not-configured"){
          ready=true;break;
        }
        lastProbe+=" unexpected health payload";
      }else{
        await r.body?.cancel();
      }
    }catch(error){lastProbe=String(error?.name||"Error")+": "+String(error?.cause?.code||"probe failed");}
    probeCounts[lastProbe]=(probeCounts[lastProbe]||0)+1;
    await delay(1000);
  }
  assert.ok(ready,"Local compiled Worker did not become ready; probes="+JSON.stringify(probeCounts)+"; last="+lastProbe);
  const health=await expect("/api/health",200);
  assert.equal(health.ok,true);assert.equal(health.database,"configured");
  assert.equal(health.storage,"not-configured");assert.equal(health.payments,"disabled");
  assert.equal(health.mediaScanDispatch,"not-configured");
  const config=await expect("/api/config",200);
  assert.equal(config.papiSandboxPaymentsEnabled,false);assert.equal(config.bscCheckoutEnabled,false);
  for(const key of ["verifiedMultipartResumeEnabled","productCoversEnabled","sellerSubmissionPlanEnabled","sellerWorkspaceEnabled"])
    assert.equal(config[key],true,key+" schema/flag probe");
  assert.ok(!forbiddenFields.test(JSON.stringify(config)));
  const catalogue=await expect("/api/products",200);
  assert.deepEqual(catalogue.items.map(x=>x.id),[ids.approved]);
  const item=catalogue.items[0];
  assert.equal(item.document_count,1);assert.equal(item.video_count,0);
  assert.equal(item.byte_size,8);assert.equal(item.duration_seconds,0);
  assert.ok(!forbiddenFields.test(JSON.stringify(catalogue)));
  const search=await expect("/api/products?q="+encodeURIComponent("100%"),200);
  assert.deepEqual(search.items.map(x=>x.id),[ids.approved]);
  const wildcard=await expect("/api/products?q="+encodeURIComponent("_"),200);
  assert.deepEqual(wildcard.items,[]);
  await expect("/api/products?category=invalid",400);
  const detail=await expect("/api/products/"+ids.approved,200);
  assert.equal(detail.product.media.length,1);
  assert.equal(detail.product.media[0].id,ids.media);
  assert.equal(detail.product.media[0].byteSize,8);
  assert.ok(!forbiddenFields.test(JSON.stringify(detail)));
  await expect("/api/products/"+ids.pending,404);
  await expect("/api/products/"+ids.rejected,404);
  await expect("/api/products/not-a-uuid",400);
  await expect("/api/me",401);
  await expect("/api/me/wallet",401);
  await expect("/api/me/seller-deposits",401);
  await expect("/api/me/seller-draft",401);
  await expect("/api/me/seller-notifications",401);
  await expect("/api/products/"+ids.pending+"/plan",401);
  await expect("/api/products/"+ids.approved+"/cover",404);
  await expect("/api/admin/moderation",401);
  const post={method:"POST",headers:{"Content-Type":"application/json"},body:"{}"};
  await expect("/api/products",401,post);
  await expect("/api/me/seller-draft",401,post);
  await expect("/api/me/seller-notifications",401,post);
  await expect("/api/admin/moderation",401,post);
  await expect("/api/internal/media-scan-claim",503,post);
  const after=await expect("/api/products",200);
  assert.deepEqual(after.items,catalogue.items);
  const result={mode:"candidate-only",sourceCommit:sha,workerSha256,localD1:true,syntheticOnly:true,checks:24,uploadsPerformed:false,deploymentPerformed:false};
  assert.equal(checks,24);
  console.log(JSON.stringify(result));
}catch(e){console.error(log);throw e;}
finally{
  // Terminate only the isolated process group started above.
  if(child.pid&&child.exitCode===null){try{process.kill(-child.pid,"SIGTERM")}catch{}}
}
