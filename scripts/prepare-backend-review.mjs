// Review-only package, never a deployment command. No network or credentials.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFile,readdir,lstat,mkdir,writeFile} from "node:fs/promises";
import {resolve,join,dirname,relative,sep} from "node:path";
import {pathToFileURL} from "node:url";
import {sha256,gitBlobSha,validateRoutes,validateStaticEntries} from "./verify-preview-release.mjs";

const hash=/^[0-9a-f]{64}$/;
const gitHash=/^[0-9a-f]{40}$/;
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:1024*1024}).trim();

function singleProof(log,predicate,label){
  const results=[];
  for(const line of log.split(/\r?\n/)){
    if(!line.trim().startsWith("{"))continue;
    let value;try{value=JSON.parse(line);}catch{continue;}
    if(predicate(value))results.push(value);
  }
  assert.equal(results.length,1,"Expected exactly one "+label+" proof");
  return results[0];
}

export function validateCandidateProofs({commit,worker,qaLog,recoveryLog}){
  assert.match(commit,gitHash);
  assert.ok(Buffer.isBuffer(worker)&&worker.length>1000,"Compiled Worker missing");
  const qa=singleProof(qaLog,x=>x?.mode==="candidate-only","compiled candidate");
  assert.deepEqual(qa,{
    mode:"candidate-only",sourceCommit:commit,workerSha256:sha256(worker),
    localD1:true,syntheticOnly:true,checks:24,uploadsPerformed:false,deploymentPerformed:false
  });
  const recovery=singleProof(recoveryLog,x=>x?.mode==="local-synthetic-only","recovery");
  assert.equal(recovery.baseline,20);assert.equal(recovery.target,24);
  assert.equal(recovery.backupRestored,true);assert.equal(recovery.reupgradeMatches,true);
  assert.equal(recovery.remoteWrites,0);assert.equal(recovery.uploads,0);
  assert.equal(recovery.oldApplicationTables,26);assert.equal(recovery.oldRows,19);
  assert.match(recovery.beforeSha256,hash);assert.match(recovery.afterSha256,hash);
  assert.notEqual(recovery.beforeSha256,recovery.afterSha256);
  assert.deepEqual(Object.keys(recovery).sort(),[
    "afterSha256","backupRestored","baseline","beforeSha256","mode","oldApplicationTables",
    "oldRows","remoteWrites","reupgradeMatches","target","uploads"
  ]);
  return {qa,recovery};
}

async function collect(root,dir=root){
  assert.ok((await lstat(dir)).isDirectory(),"Expected real directory");
  const files=Object.create(null);
  for(const name of (await readdir(dir)).sort()){
    const path=join(dir,name),stat=await lstat(path);
    assert.ok(!stat.isSymbolicLink(),"Symlink in review input");
    if(stat.isDirectory())Object.assign(files,await collect(root,path));
    else{
      assert.ok(stat.isFile(),"Non-regular review input");
      files[relative(root,path).split(sep).join("/")]=await readFile(path);
    }
  }
  return files;
}

export async function verifiedTree(root,expected){
  const files=await collect(root);
  validateStaticEntries(expected,Object.fromEntries(Object.entries(files).map(([path,data])=>[path,gitBlobSha(data)])));
  return files;
}

function gitTree(prefix){
  const result=Object.create(null);
  for(const line of git("ls-tree","-r","HEAD",prefix+"/").split("\n")){
    const match=/^100644 blob ([0-9a-f]{40})\t(.+)$/.exec(line);
    assert.ok(match&&match[2].startsWith(prefix+"/"),"Unexpected Git entry");
    const path=match[2].slice(prefix.length+1);
    assert.match(path,/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/);
    assert.ok(!path.split("/").some(p=>p==="."||p===".."||p.startsWith(".")),"Unsafe review path");
    result[path]=match[1];
  }
  return result;
}

export function describeFiles(files){
  return Object.fromEntries(Object.entries(files).map(([path,data])=>[path,{sha256:sha256(data),bytes:data.length}]));
}

export async function prepareReview({output,workerPath,staticDir,qaLogPath,recoveryLogPath}){
  assert.equal(process.env.CI,"true","Hosted CI only");
  const commit=git("rev-parse","HEAD");
  assert.equal(commit,process.env.GITHUB_SHA);
  assert.equal(git("status","--porcelain","--untracked-files=no"),"","Tracked checkout changed");
  const tree=git("rev-parse","HEAD^{tree}");
  assert.ok((await lstat(workerPath)).isFile(),"Worker must be a regular file");
  const worker=await readFile(workerPath);
  const {qa,recovery}=validateCandidateProofs({commit,worker,
    qaLog:await readFile(qaLogPath,"utf8"),recoveryLog:await readFile(recoveryLogPath,"utf8")});
  execFileSync(process.execPath,["--input-type=module","--check"],{input:worker,stdio:["pipe","ignore","pipe"]});
  const assets=await verifiedTree(staticDir,gitTree("public"));
  validateRoutes(JSON.parse(assets["_routes.json"].toString("utf8")));
  const migrations=await verifiedTree(resolve("migrations"),gitTree("migrations"));
  assert.deepEqual(Object.keys(migrations).map(p=>Number(p.slice(0,4))).sort((a,b)=>a-b),Array.from({length:24},(_,i)=>i+1));
  assert.ok(Object.keys(migrations).every(p=>/^\d{4}_[a-z0-9_]+\.sql$/.test(p)));
  const files={"worker/index.js":worker};
  for(const [path,data] of Object.entries(assets))files["static/"+path]=data;
  for(const [path,data] of Object.entries(migrations))files["migrations/"+path]=data;
  const evidence={mode:"backend-review-only",sourceCommit:commit,sourceTree:tree,
    compiledQa:qa,localRecovery:recovery,files:describeFiles(files),
    remoteMigrationPerformed:false,deploymentPerformed:false,writerIsolationVerified:false,
    releaseReviewRequired:true};
  await mkdir(output,{mode:0o700});
  for(const [path,data] of Object.entries(files)){
    const target=join(output,path);
    await mkdir(dirname(target),{recursive:true,mode:0o700});
    await writeFile(target,data,{flag:"wx",mode:0o600});
  }
  await writeFile(join(output,"review-evidence.json"),JSON.stringify(evidence,null,2)+"\n",{flag:"wx",mode:0o600});
  const reread=await collect(output);
  const metadata=JSON.parse(reread["review-evidence.json"].toString("utf8"));
  delete reread["review-evidence.json"];
  assert.deepEqual(metadata,evidence);
  assert.deepEqual(describeFiles(reread),evidence.files);
  console.log(JSON.stringify({mode:evidence.mode,sourceCommit:commit,staticFiles:Object.keys(assets).length,
    migrationFiles:Object.keys(migrations).length,workerSha256:sha256(worker),checks:qa.checks,
    releaseReviewRequired:true,writerIsolationVerified:false,deploymentPerformed:false}));
  return evidence;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  assert.equal(process.argv.length,7,"Usage: node scripts/prepare-backend-review.mjs <new-output> <worker> <static-dir> <qa-log> <recovery-log>");
  const [output,workerPath,staticDir,qaLogPath,recoveryLogPath]=process.argv.slice(2).map(p=>resolve(p));
  await prepareReview({output,workerPath,staticDir,qaLogPath,recoveryLogPath});
}
