import test from "node:test";
import assert from "node:assert/strict";
import {gitBlobSha,sha256,validateRoutes,validateStaticEntries,validateRebuiltWorker} from "../scripts/verify-preview-release.mjs";
test("release verifier uses Git blob and SHA-256 identity",()=>{
  const data=Buffer.from("hello\n");
  assert.equal(gitBlobSha(data),"ce013625030ba8dba906f756967f9e9ca394464a");
  assert.equal(sha256(data),"5891b5b522d5df086d0ff0b110fbd9d21bb4fc7163af34d08286a2e846f6be03");
});
test("release verifier rejects omitted, extra and changed assets",()=>{
  validateStaticEntries({"index.html":"a","assets/a.webp":"b"},{"assets/a.webp":"b","index.html":"a"});
  assert.throws(()=>validateStaticEntries({"index.html":"a"},{}));
  assert.throws(()=>validateStaticEntries({"index.html":"a"},{"index.html":"a","private.pdf":"x"}));
  assert.throws(()=>validateStaticEntries({"index.html":"a"},{"index.html":"b"}));
});
test("release verifier preserves the API-only routing boundary",()=>{
  validateRoutes({version:1,include:["/api/*"],exclude:[]});
  assert.throws(()=>validateRoutes({version:1,include:["/*"],exclude:[]}));
  assert.throws(()=>validateRoutes({version:1,include:["/api/*"],exclude:["/api/admin/*"]}));
});
test("release requires exact equality to independently rebuilt stable Worker",()=>{
  validateRebuiltWorker(Buffer.from("export default {}"),Buffer.from("export default {}"));
  assert.throws(()=>validateRebuiltWorker(Buffer.from("export default {}"),Buffer.from("export default {changed:true}")),/mismatch/);
  assert.throws(()=>validateRebuiltWorker("not bytes",Buffer.from("not bytes")),/bytes required/);
});
