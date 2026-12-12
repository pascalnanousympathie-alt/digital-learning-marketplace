import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const script=fileURLToPath(new URL("../scripts/diagnose-preview-worker.py",import.meta.url));
test("diagnostic distinguishes generated comment changes from code changes without accepting either",()=>{
  const probe=`import runpy,sys,json
f=runpy.run_path(sys.argv[1])["compare"]
print(json.dumps([f(b"// .wrangler/tmp/pages-a/routes.js\\nexport default {}\\n",b"// .wrangler/tmp/pages-b/routes.js\\nexport default {}\\n"),f(b"export default {}\\n",b"export default {changed:1}\\n"),f(b"same",b"same")]))`;
  const [comments,code,same]=JSON.parse(execFileSync("python3",["-c",probe,script],{encoding:"utf8"}));
  assert.equal(comments.exactlyEqual,false);assert.equal(comments.commentLinesOnly,true);assert.equal(comments.generatedPathCommentPatternOnly,true);
  assert.equal(code.exactlyEqual,false);assert.equal(code.commentLinesOnly,false);
  assert.equal(same.exactlyEqual,true);assert.equal(same.changedGroups,0);
});
