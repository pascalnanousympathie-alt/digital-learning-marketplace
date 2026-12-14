import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {stageCandidate,candidateBranch} from "../scripts/build-candidate-hosting.mjs";
test("dedicated build copies only reviewed committed source and refuses a second build",async()=>{
  const root=await mkdtemp(join(tmpdir(),"academie-candidate-fixture-"));
  try{
    const repo=join(root,"repo"),target=join(root,"target");
    await mkdir(repo);await mkdir(target);
    const profile='name = "academie-numerique-candidate"\n';
    const files={"candidate-hosting/wrangler.toml":profile,"public/index.html":"fixture",
      "public/_routes.json":JSON.stringify({version:1,include:["/api/*"],exclude:[]}),
      "functions/api/_middleware.js":"// fixture","config/private-media-scan-policy.js":"// fixture",
      "wrangler.toml":"legacy","docs/secret-fixture.txt":"not included"};
    for(const [p,s] of Object.entries(files)){
      await mkdir(join(repo,p,".."),{recursive:true});
      await writeFile(join(repo,p),s);
    }
    await writeFile(join(target,"wrangler.toml"),profile);
    const git=(...a)=>execFileSync("git",a,{cwd:repo,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
    git("init","-q");git("add",".");git("-c","user.name=Fixture","-c","user.email=fixture@example.test","-c","commit.gpgsign=false","commit","-qm","fixture");
    const commit=git("rev-parse","HEAD");
    await writeFile(join(repo,"functions","untracked.js"),"not included");
    await writeFile(join(repo,".env"),"not included");
    const args={source:repo,target,branch:candidateBranch,commit};
    await assert.rejects(stageCandidate({...args,branch:"main"}),/Unreviewed branch/);
    const result=await stageCandidate(args);
    assert.equal(result.files,4);
    assert.deepEqual((await readdir(target)).sort(),["config","dist","functions","wrangler.toml"]);
    assert.deepEqual(await readdir(join(target,"functions")),["api"]);
    assert.equal(await readFile(join(target,"dist","index.html"),"utf8"),"fixture");
    await assert.rejects(stageCandidate(args),/EEXIST/);
  }finally{await rm(root,{recursive:true,force:true});}
});
