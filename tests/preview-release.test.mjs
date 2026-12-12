import test from "node:test";
import assert from "node:assert/strict";
import {gitBlobSha,sha256,validateRoutes,validateStaticEntries,validateRebuiltWorker,canonicalizeGeneratedRouteComment,compareGeneratedWorkers} from "../scripts/verify-preview-release.mjs";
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

const routeFixture=(suffix,route='"/api/health"')=>Buffer.from("// kept source comment\n// ../.wrangler/tmp/pages-"+suffix+"/functionsRoutes-0.12345.mjs\nvar routes = [\n  { routePath: "+route+" }\n];\n");
test("only the one proven randomized Wrangler route-source comment may vary",()=>{
  const a=routeFixture("ahH2pH"),b=routeFixture("SZT2xD"),c=routeFixture("8kgWpS");
  const report=compareGeneratedWorkers(a,b,c);
  assert.equal(report.rawBytesIdentical,false);
  assert.equal(report.exactBytesAfterOneGeneratedCommentNormalization,true);
  assert.equal(report.normalizedCommentCountPerBundle,1);
  assert.ok(canonicalizeGeneratedRouteComment(a).equals(canonicalizeGeneratedRouteComment(b)));
  assert.equal(report.baselineRawSha256,sha256(a));
  assert.equal(report.repeatRawSha256,sha256(c));
  assert.throws(()=>compareGeneratedWorkers(a,b,routeFixture("8kgWpS",'"/api/private"')),/mismatch/);
  assert.throws(()=>compareGeneratedWorkers(a,Buffer.from(b.toString().replace("kept source comment","changed other comment")),c),/mismatch/);
  assert.throws(()=>canonicalizeGeneratedRouteComment(Buffer.from("var routes = [\n];\n")),/exactly one/);
  assert.throws(()=>canonicalizeGeneratedRouteComment(Buffer.concat([a,b])),/exactly one/);
  assert.throws(()=>canonicalizeGeneratedRouteComment(Buffer.from(a.toString().replace("var routes = [","var anotherTable = ["))),/exactly one/);
  assert.throws(()=>canonicalizeGeneratedRouteComment(Buffer.concat([a,Buffer.from([255])])),/Invalid UTF-8/);
});
