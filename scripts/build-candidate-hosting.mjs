// Dedicated Pages staging only. Copy the exact Git source; no secrets,
// network, migration, media upload or deployment is performed here.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdir,lstat,writeFile,readFile} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {pathToFileURL} from "node:url";

export const candidateBranch="fix/ops-agent-current-preview-origin-20261210";
export const candidateProject="academie-numerique-candidate";
const git=(cwd,args)=>execFileSync("git",args,{cwd,maxBuffer:16*1024*1024});
export async function stageCandidate({source,target,branch,commit}) {
  assert.equal(branch,candidateBranch,"Unreviewed branch");
  assert.match(commit,/^[0-9a-f]{40}$/);
  assert.equal(git(source,["rev-parse","HEAD"]).toString().trim(),commit);
  assert.equal(git(source,["status","--porcelain","--untracked-files=no"]).toString().trim(),"","Tracked source changed");
  assert.ok((await lstat(target)).isDirectory(),"Build root missing");
  const profile=git(source,["show",commit+":candidate-hosting/wrangler.toml"]);
  assert.deepEqual(await readFile(join(target,"wrangler.toml")),profile);
  // Git blobs, not arbitrary local files. Allow only the three reviewed trees.
  const entries=git(source,["ls-tree","-r","-z",commit,"public","functions","config/private-media-scan-policy.js"])
    .toString().split("\0").filter(Boolean);
  const output=new Map();
  for(const entry of entries){
    const m=/^100644 blob ([0-9a-f]{40})\t(.+)$/.exec(entry);
    assert.ok(m,"Non-regular source entry");
    const path=m[2];
    assert.match(path,/^[A-Za-z0-9_./\[\]-]+$/);
    assert.ok(path.split("/").every(x=>x&&x!==".."&&x!=="."&&!x.startsWith(".")),"Unsafe source path");
    assert.ok(path.startsWith("public/")||path.startsWith("functions/")||path==="config/private-media-scan-policy.js");
    const dest=path.startsWith("public/")?"dist/"+path.slice(7):path;
    assert.ok(!output.has(dest));
    output.set(dest,git(source,["cat-file","blob",m[1]]));
  }
  for(const required of ["dist/index.html","dist/_routes.json","functions/api/_middleware.js","config/private-media-scan-policy.js"])
    assert.ok(output.has(required),required+" missing");
  assert.deepEqual(JSON.parse(output.get("dist/_routes.json").toString()),{version:1,include:["/api/*"],exclude:[]});
  // Refuse an existing output root rather than overwrite any file.
  for(const path of ["dist","functions","config"])await mkdir(join(target,path));
  for(const [path,bytes] of output){
    const file=join(target,path);
    await mkdir(dirname(file),{recursive:true});
    await writeFile(file,bytes,{flag:"wx"});
    assert.deepEqual(await readFile(file),bytes);
  }
  return {sourceCommit:commit,files:output.size,branch,project:candidateProject,uploads:0,deploymentPerformed:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const source=resolve(import.meta.dirname,".."),target=join(source,"candidate-hosting");
  assert.equal(process.cwd(),target,"Wrong build root");
  assert.equal(process.env.CF_PAGES,"1","Pages build only");
  console.log(JSON.stringify(await stageCandidate({source,target,branch:process.env.CF_PAGES_BRANCH,commit:process.env.CF_PAGES_COMMIT_SHA})));
}
