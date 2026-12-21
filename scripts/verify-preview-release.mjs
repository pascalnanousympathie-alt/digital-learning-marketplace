// Read-only source and artifact verifier; writes only a new evidence file.
// No network, credentials, deployment or real seller data.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readFile,readdir,lstat,writeFile,realpath} from "node:fs/promises";
import {resolve,join,relative,sep} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";

export const BASELINE="c93f00b289b223d4d4b8c38d77fca5261e6b0181";
export const PREVIOUS_WORKER_SHA256="322920fdd8d7b7bf6c66ab29f3afdcc4f978f91cf5a221d787143cefce6c24d7";
export const sha256=data=>createHash("sha256").update(data).digest("hex");
export const gitBlobSha=data=>createHash("sha1").update("blob "+data.length+"\0").update(data).digest("hex");
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:1024*1024}).trim();

export function validateRoutes(routes){
  assert.deepEqual(routes,{version:1,include:["/api/*"],exclude:[]});
}
export function validateStaticEntries(source,artifact){
  assert.deepEqual(Object.keys(artifact).sort(),Object.keys(source).sort(),"Unexpected static artifact files");
  for(const [path,sha] of Object.entries(source))assert.equal(artifact[path],sha,"Git blob mismatch: "+path);
}
async function enumerate(root,dir=root){
  const entries=Object.create(null);
  for(const name of (await readdir(dir)).sort()){
    const p=join(dir,name),s=await lstat(p);
    assert.ok(!s.isSymbolicLink(),"Artifact symlink not allowed");
    if(s.isDirectory())Object.assign(entries,await enumerate(root,p));
    else{
      assert.ok(s.isFile(),"Not a regular file");
      entries[relative(root,p).split(sep).join("/")]=p;
    }
  }
  return entries;
}
export function validateRebuiltWorker(baseline,candidate){
  assert.ok(Buffer.isBuffer(baseline)&&Buffer.isBuffer(candidate),"Worker bytes required");
  assert.equal(sha256(candidate),sha256(baseline),"Rebuilt stable/candidate Worker mismatch");
  assert.ok(candidate.equals(baseline),"Worker bytes differ");
}
// Wrangler 4.172.1 emits one randomized path comment immediately before its route table.
// The three diagnostic bundles in run 48933628334 differed ONLY at this line.
// No generic comment stripping, whitespace normalization or JavaScript transformation.
export function canonicalizeGeneratedRouteComment(worker){
  assert.ok(Buffer.isBuffer(worker),"Worker bytes required");
  const source=worker.toString("utf8");
  assert.ok(Buffer.from(source,"utf8").equals(worker),"Invalid UTF-8 Worker");
  const pattern=/^\/\/ \.\.\/\.wrangler\/tmp\/pages-[A-Za-z0-9]{6}\/functionsRoutes-0\.[0-9]+\.mjs(?=\r?\nvar routes = \[\r?\n)/gm;
  const matches=[...source.matchAll(pattern)];
  assert.equal(matches.length,1,"Expected exactly one known generated route-path comment");
  return Buffer.from(source.replace(pattern,"// ../.wrangler/tmp/pages-STATIC/functionsRoutes-0.0.mjs"),"utf8");
}
export function compareGeneratedWorkers(baseline,candidate,repeat){
  const canonical=canonicalizeGeneratedRouteComment(baseline);
  validateRebuiltWorker(canonical,canonicalizeGeneratedRouteComment(candidate));
  validateRebuiltWorker(canonical,canonicalizeGeneratedRouteComment(repeat));
  return {
    baselineRawSha256:sha256(baseline),candidateRawSha256:sha256(candidate),
    repeatRawSha256:sha256(repeat),canonicalSha256:sha256(canonical),
    rawBytesIdentical:baseline.equals(candidate)&&candidate.equals(repeat),
    exactBytesAfterOneGeneratedCommentNormalization:true,
    normalizedCommentCountPerBundle:1
  };
}
export async function verifyRelease(root,baselineWorkerPath,firstCandidatePath){
  root=await realpath(root);
  const head=git("rev-parse","HEAD"),tree=git("rev-parse","HEAD^{tree}");
  if(process.env.GITHUB_SHA)assert.equal(head,process.env.GITHUB_SHA);
  assert.equal(git("status","--porcelain","--untracked-files=no"),"","Tracked checkout changed");
  execFileSync("git",["merge-base","--is-ancestor",BASELINE,"HEAD"]);
  execFileSync("git",["diff","--exit-code",BASELINE,"HEAD","--","functions/","config/","migrations/","ops-agent/","wrangler.toml","package.json","scripts/build.mjs","public/_routes.json","public/_headers","public/_redirects"]);
  const expected=Object.create(null);
  for(const line of git("ls-tree","-r","HEAD","public/").split("\n")){
    const m=/^100644 blob ([0-9a-f]{40})\tpublic\/(.+)$/.exec(line);
    assert.ok(m,"Unexpected source entry");
    expected[m[2]]=m[1];
  }
  const staticFiles=await enumerate(join(root,"static"));
  const actual=Object.create(null),assets=Object.create(null);
  for(const [path,full] of Object.entries(staticFiles)){
    const data=await readFile(full);
    actual[path]=gitBlobSha(data);
    assets[path]={gitBlob:actual[path],sha256:sha256(data),bytes:data.length};
  }
  validateStaticEntries(expected,actual);
  validateRoutes(JSON.parse(await readFile(staticFiles["_routes.json"],"utf8")));
  const workerFiles=await enumerate(join(root,"worker"));
  assert.deepEqual(Object.keys(workerFiles),["index.js"],"Unexpected Worker output; review before deployment");
  const worker=await readFile(workerFiles["index.js"]);
  assert.ok(worker.length>1000,"Worker bundle unexpectedly small");
  execFileSync(process.execPath,["--input-type=module","--check"],{input:worker,stdio:["pipe","ignore","pipe"]});
  const baselineWorker=await readFile(baselineWorkerPath);
  const firstCandidate=await readFile(firstCandidatePath);
  const comparison=compareGeneratedWorkers(baselineWorker,firstCandidate,worker);
  const workerHash=sha256(worker);
  const evidence={sourceCommit:head,sourceTree:tree,baseline:BASELINE,backendSourceUnchanged:true,staticAssets:assets,worker:{sha256:workerHash,bytes:worker.length,matchesPreviousStableBundle:workerHash===PREVIOUS_WORKER_SHA256,rebuiltBaselineSha256:sha256(baselineWorker),matchesRebuiltBaseline:baselineWorker.equals(worker),comparison},deploymentPerformed:false,releaseReviewRequired:true};
  await writeFile(join(root,"release-evidence.json"),JSON.stringify(evidence,null,2)+"\n",{flag:"wx",mode:0o600});
  console.log(JSON.stringify({sourceCommit:head,sourceTree:tree,staticFiles:Object.keys(assets).length,worker:evidence.worker,backendSourceUnchanged:true,deploymentPerformed:false}));
  return evidence;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  assert.equal(process.argv.length,5,"Usage: node scripts/verify-preview-release.mjs <artifact-directory> <rebuilt-baseline-worker> <first-candidate-worker>");
  await verifyRelease(process.argv[2],process.argv[3],process.argv[4]);
}
