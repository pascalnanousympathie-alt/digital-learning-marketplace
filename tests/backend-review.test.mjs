import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,readFile,readdir,writeFile,symlink,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {validateCandidateProofs,verifiedTree,describeFiles} from "../scripts/prepare-backend-review.mjs";
import {sha256,gitBlobSha} from "../scripts/verify-preview-release.mjs";

const commit="a".repeat(40),worker=Buffer.from("// synthetic only\n"+"x".repeat(1200));
const qa={mode:"candidate-only",sourceCommit:commit,workerSha256:sha256(worker),
  localD1:true,syntheticOnly:true,checks:24,uploadsPerformed:false,deploymentPerformed:false};
const recovery={mode:"local-synthetic-only",baseline:20,target:24,backupRestored:true,
  reupgradeMatches:true,remoteWrites:0,uploads:0,oldApplicationTables:26,oldRows:19,
  beforeSha256:"b".repeat(64),afterSha256:"c".repeat(64)};
const valid={commit,worker,qaLog:"PASS fixture\n"+JSON.stringify(qa),recoveryLog:JSON.stringify(recovery)};
test("review proof matches exact worker and source with zero remote actions",()=>{
  assert.deepEqual(validateCandidateProofs(valid),{qa,recovery});
});
test("rejects missing, duplicate, wrong commit, altered worker and unverified checks",()=>{
  for(const change of [
    {qaLog:""},{qaLog:valid.qaLog+"\n"+JSON.stringify(qa)},{commit:"d".repeat(40)},
    {worker:Buffer.from(worker.toString()+"change")},
    {qaLog:JSON.stringify({...qa,checks:23})},
    {qaLog:JSON.stringify({...qa,uploadsPerformed:true})},
    {qaLog:JSON.stringify({...qa,deploymentPerformed:true})}
  ])assert.throws(()=>validateCandidateProofs({...valid,...change}));
});
test("rejects incomplete recovery and any remote write or unexpected proof field",()=>{
  for(const change of [
    {target:23},{backupRestored:false},{reupgradeMatches:false},{remoteWrites:1},
    {uploads:1},{afterSha256:recovery.beforeSha256},{unexpected:"fixture"}
  ])assert.throws(()=>validateCandidateProofs({...valid,recoveryLog:JSON.stringify({...recovery,...change})}));
});
test("exact Git tree verification rejects extra or altered assets and symlinks",async()=>{
  const root=await mkdtemp(join(tmpdir(),"backend-review-test-"));
  try{
    const data=Buffer.from("synthetic static content");
    const expected={"index.html":gitBlobSha(data)};
    await writeFile(join(root,"index.html"),data);
    const files=await verifiedTree(root,expected);
    assert.deepEqual(describeFiles(files),{"index.html":{sha256:sha256(data),bytes:data.length}});
    await writeFile(join(root,"extra.txt"),"extra");
    await assert.rejects(verifiedTree(root,expected),/Unexpected static artifact/);
    await rm(join(root,"extra.txt"));
    await writeFile(join(root,"index.html"),"changed");
    await assert.rejects(verifiedTree(root,expected),/Git blob mismatch/);
    await writeFile(join(root,"index.html"),data);
    await symlink("index.html",join(root,"alias.html"));
    await assert.rejects(verifiedTree(root,expected),/Symlink/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test("CLI builds and rereads an exact review package in a disposable synthetic Git repository",async()=>{
  const root=await mkdtemp(join(tmpdir(),"backend-review-cli-fixture-"));
  const repo=join(root,"repo"),output=join(root,"package");
  try{
    await mkdir(repo);await mkdir(join(repo,"public"));await mkdir(join(repo,"migrations"));
    await writeFile(join(repo,"public","index.html"),"synthetic");
    await writeFile(join(repo,"public","_routes.json"),JSON.stringify({version:1,include:["/api/*"],exclude:[]}));
    for(let i=1;i<=24;i++)await writeFile(join(repo,"migrations",String(i).padStart(4,"0")+"_fixture.sql"),"-- synthetic fixture "+i);
    const git=(...args)=>execFileSync("git",args,{cwd:repo,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
    git("init","-q");git("add","public","migrations");
    git("-c","user.name=Fixture","-c","user.email=fixture@example.test","-c","commit.gpgsign=false","commit","-qm","synthetic fixture");
    const sourceCommit=git("rev-parse","HEAD");
    const workerPath=join(root,"worker.js"),qaPath=join(root,"qa.log"),recoveryPath=join(root,"recovery.log");
    await writeFile(workerPath,worker);
    await writeFile(qaPath,JSON.stringify({...qa,sourceCommit}));
    await writeFile(recoveryPath,JSON.stringify(recovery));
    const script=fileURLToPath(new URL("../scripts/prepare-backend-review.mjs",import.meta.url));
    const run=()=>execFileSync(process.execPath,[script,output,workerPath,join(repo,"public"),qaPath,recoveryPath],
      {cwd:repo,env:{...process.env,CI:"true",GITHUB_SHA:sourceCommit},stdio:["ignore","pipe","pipe"]});
    run();
    assert.deepEqual((await readdir(output)).sort(),["migrations","review-evidence.json","static","worker"]);
    const proof=JSON.parse(await readFile(join(output,"review-evidence.json"),"utf8"));
    assert.equal(proof.sourceCommit,sourceCommit);assert.equal(proof.writerIsolationVerified,false);
    assert.equal(proof.remoteMigrationPerformed,false);assert.equal(proof.releaseReviewRequired,true);
    assert.equal(Object.keys(proof.files).length,27);
    assert.deepEqual(await readFile(join(output,"worker","index.js")),worker);
    for(const [path,meta] of Object.entries(proof.files)){
      const data=await readFile(join(output,path));assert.equal(sha256(data),meta.sha256);assert.equal(data.length,meta.bytes);
    }
    assert.throws(run); // Cannot overwrite an existing artifact.
    assert.equal(git("status","--porcelain"),"");
  }finally{await rm(root,{recursive:true,force:true});}
});
