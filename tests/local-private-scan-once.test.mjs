import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

const cli = "local-private-scan-once.mjs";
const preload = `
import { appendFileSync } from "node:fs";
const log = s => appendFileSync(process.env.TRACE,s+"\\n");
const mode = process.env.SCENARIO;
const productId = "11111111-1111-4111-8111-111111111111";
const mediaId = "22222222-2222-4222-8222-222222222222";
const objectKey = "products/"+productId+"/"+mediaId;
const base = "https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-";
let checking=false;
globalThis.fetch = async (url,init) => {
  if(init.redirect !== "error" || !init.signal) throw Error("invalid network options");
  if(url==="https://api.backblazeb2.com/b2api/v4/b2_authorize_account" && init.method==="GET") {
    log("scope");
    return Response.json({authorizationToken:"synthetic",apiInfo:{storageApi:{
      downloadUrl:"https://f001.backblazeb2.com", allowed:{
        buckets:[{name:process.env.B2_READONLY_BUCKET_NAME}],namePrefix:"products/",
        capabilities:mode==="broad"?["readFiles","writeFiles"]:["readFiles"]
      }}}});
  }
  if(url===base+"claim" && init.method==="POST") {
    if (JSON.parse(init.body).checkLease) {
      log("probe");
      if(mode==="offline") throw Error();
      return new Response(null,{status:mode==="revoked" || (mode==="during" && checking) ? 409 : 204});
    }
    log("claim");
    if(mode==="empty")return new Response(null,{status:404});
    if(mode==="lost")throw Error(process.env.MEDIA_SCAN_RUNNER_SECRET);
    if(mode==="redirect")return new Response(null,{status:307});
    return Response.json({jobId:"33333333-3333-4333-8333-333333333333",productId,mediaId,objectKey,
      objectSize:4,mimeType:"application/pdf",nonce:"a".repeat(64),leaseToken:"b".repeat(64),
      expiresAt:new Date(Date.now()+60000).toISOString(),callbackUrl:mode==="bad"?"https://fixture.invalid":base+"callback"});
  }
  if(url==="https://f001.backblazeb2.com/file/"+process.env.B2_READONLY_BUCKET_NAME+"/"+objectKey) {
    log("download");
    checking=true;
    if(mode==="stop" || mode==="during"){
      // Terminate only this disposable CLI fixture during a pending B2 read.
      return new Promise((_,reject)=>{
        const pending=setTimeout(()=>reject(Error()),3000);
        init.signal.addEventListener("abort",()=>{clearTimeout(pending);log("cancelled");reject(Error());},{once:true});
        if(mode==="stop") setImmediate(()=>process.kill(process.pid,"SIGTERM"));
      });
    }
    return new Response("data");
  }
  if(url===base+"callback" && init.method==="POST") {
    log("callback-"+JSON.parse(init.body).status);
    if(mode==="timeout")throw Error(process.env.MEDIA_SCAN_CALLBACK_SECRET);
    return new Response(null,{status:200});
  }
  log("unexpected");
  throw Error();
};
`;

async function fixture(mode) {
  const dir = await mkdtemp(join(tmpdir(),"scanner-once-test-"));
  try {
    const scripts = join(dir,"scripts"), root = join(dir,"private");
    for(const path of [scripts,root,join(dir,"config"),join(dir,"functions/_shared")])
      await mkdir(path,{recursive:true,mode:0o700});
    await writeFile(join(dir,"package.json"),'{"type":"module"}');
    for(const file of [cli,"private-media-scan-lib.mjs","verify-b2-scanner-scope.mjs","local-scanner-selftest.mjs"])
      await copyFile(new URL("../scripts/"+file,import.meta.url),join(scripts,file));
    await copyFile(new URL("../functions/_shared/media-types.js",import.meta.url),join(dir,"functions/_shared/media-types.js"));
    for(const file of ["private-media-scan-local-preflight","run-private-media-scan"])
      await copyFile(new URL("../scripts/"+file+".mjs",import.meta.url),join(scripts,file+"-real.mjs"));
    const policy=structuredClone(PRIVATE_MEDIA_SCAN_POLICY);
    if(mode!=="draft"){
      policy.status="approved";
      for(const r of Object.values(policy.records))r.status="approved";
      if(mode!=="github")policy.records.processorReview.processor="Synthetic local test";
      policy.records.processorReview.executionBackend="local-controlled-host";
    }
    await writeFile(join(dir,"config/private-media-scan-policy.js"),
      "export const PRIVATE_MEDIA_SCAN_POLICY="+JSON.stringify(policy)+";");
    const version = "ClamAV 1.4.6/30000/"+new Date().toUTCString();
    for(const db of ["main","daily","bytecode"])await writeFile(join(dir,db+".cvd"),"fixture");
    await writeFile(join(scripts,"private-media-scan-local-preflight.mjs"),`
      import {runLocalScannerPreflight as preflight} from "./private-media-scan-local-preflight-real.mjs";
      export const runLocalScannerPreflight = options => preflight({...options,
        memoryReader:async()=>({totalBytes:8e9,availableBytes:6e9,swapTotalBytes:0,swapFreeBytes:0}),
        processMemoryReader:()=>6e9,diskReader:async()=>10e9,
        probe:async cmd=>({code:0,output:cmd==="ffprobe"?"ffprobe version 7.1.6":${JSON.stringify(version)}}),
        engineCommand:async(cmd,args)=>args.includes("--version")?{code:0,output:${JSON.stringify(version)}}:
          {code:process.env.SCENARIO==="engine"?2:1,output:args.at(-2)+": OK\\n"+args.at(-1)+": Eicar-Test-Signature FOUND"}
      });
    `);
    await writeFile(join(scripts,"run-private-media-scan.mjs"),`
      import {runPrivateMediaScan as run} from "./run-private-media-scan-real.mjs";
      export const runPrivateMediaScan = options=>run({...options,run:async(cmd,args)=>({
        code:0,stdout:args.includes("--version")?${JSON.stringify(version)}:args.at(-1)+": OK"
      })});
    `);
    await writeFile(join(dir,"mock.mjs"),preload);
    const env={SCENARIO:mode,TRACE:join(dir,"trace"),TMPDIR:root,SCANNER_LOCAL_TEMP_ROOT:mode==="mismatch"?dir:root,
      CLAMAV_DATABASE_DIRECTORY:dir,MEDIA_SCAN_RUNNER_SECRET:"private-sentinel-"+"w".repeat(32),
      MEDIA_SCAN_CALLBACK_SECRET:"private-sentinel-"+"c".repeat(32),B2_READONLY_KEY_ID:"dedicated-test-id",
      B2_READONLY_APPLICATION_KEY:"private-sentinel-test-key",B2_READONLY_BUCKET_NAME:policy.target.bucket,
      PRIVATE_MEDIA_SCAN_B2_PREFIX:"products/",PRIVATE_MEDIA_SCAN_B2_PERMISSIONS:"readFiles",
      PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED:"true",
      PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION:policy.records.privacyNotice.version,
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION:policy.records.sellerConsent.version,
      PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF:"test",PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID:"test",
      PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID:"test",...Object.fromEntries(policy.approvals.map(k=>[k,"true"]))};
    if(mode==="disabled")env.PRIVATE_MEDIA_SCAN_ENABLED="false";
    if(mode==="ci")env.GITHUB_ACTIONS="true";
    if(mode==="missing")delete env.MEDIA_SCAN_CALLBACK_SECRET;
    if(mode==="version")env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION="old";
    await writeFile(env.TRACE,"");
    const child=spawnSync(process.execPath,["--import",join(dir,"mock.mjs"),join(scripts,cli),
      mode==="invalid"?"--repeat":"--run-once"],{env,encoding:"utf8",timeout:8000});
    assert.ifError(child.error);
    assert.doesNotMatch(child.stdout+child.stderr,/private-sentinel|products\/|synthetic|Eicar/);
    assert.deepEqual(await readdir(root),[]);
    return [child.status,(await readFile(env.TRACE,"utf8")).trim().split("\n").filter(Boolean).join(" ")];
  } finally { await rm(dir,{recursive:true,force:true}); }
}

for(const [mode, code, calls] of [
  ["ci",1,""],["version",1,""],["missing",1,""],
  ["github",1,""],["invalid",2,""],["draft",1,""],["mismatch",1,""],["disabled",1,""],["engine",1,""],
  ["broad",1,"scope"],["bad",1,"scope claim"],["redirect",1,"scope claim"],
  ["lost",1,"scope claim"],["empty",0,"scope claim"],
  ["revoked",1,"scope claim probe"],["offline",1,"scope claim probe"],
  ["during",1,"scope claim probe scope download probe cancelled"],
  ["stop",1,"scope claim probe scope download cancelled"],
  ["success",0,"scope claim probe scope download callback-clean"],
  ["timeout",1,"scope claim probe scope download callback-clean"]
]) test("single private scan (synthetic) "+mode,{skip:process.platform!=="linux"},async()=>{
  assert.deepEqual(await fixture(mode),[code,calls]);
});
