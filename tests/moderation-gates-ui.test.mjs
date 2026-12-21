import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {canAttemptMediaApproval} from "../public/assets/domain.js";

const app=readFileSync(new URL("../public/assets/app.js",import.meta.url),"utf8");
const source=app.slice(app.indexOf("function renderModeration()"),app.indexOf("function renderWithdrawalReview()"));
async function render(scanPolicyApproved,file,role="admin"){
  const elements={};
  const context={
    document:{querySelector:key=>elements[key]??={}},currentUser:{role},idToken:"synthetic",
    renderWithdrawalReview(){},canAttemptMediaApproval,formatBytes:String,escapeHtml:String,money:String,
    api:async path=>path==="/api/health"?{mediaScanDispatch:"github-actions-queue"}:
      {scanPolicyApproved,items:[{id:"p",media:[{id:"m",reviewStatus:"pending",...file}]}]}
  };
  await vm.runInNewContext(source+"\nrenderModeration()",context);
  return elements["#moderation-list"].innerHTML;
}
test("configured queue cannot substitute for governance, including older API responses",async()=>{
  for(const policy of [false,undefined,"true"]){
    const html=await render(policy,{scanStatus:"pending"});
    assert.doesNotMatch(html,/data-media-scan/);
    assert.match(html,/disabled>Approuver/);
    assert.match(await render(policy,{scanStatus:"clean",inspectionVerified:1}),/disabled>Approuver/);
  }
});
test("only approved policy and Admin expose queue action, never premature approval",async()=>{
  const html=await render(true,{scanStatus:"pending"});
  assert.match(html,/data-media-scan/);
  assert.match(html,/disabled>Approuver/);
  assert.doesNotMatch(await render(true,{scanStatus:"pending"},"moderator"),/data-media-scan/);
});
test("incomplete evidence blocks approval even with clean label",async()=>{
  const html=await render(true,{scanStatus:"clean",inspectionVerified:0});
  assert.match(html,/Attestation incomplète/);
  assert.match(html,/disabled>Approuver/);
  const verified=await render(true,{scanStatus:"clean",inspectionVerified:1});
  assert.match(verified,/Inspection validée/);
  assert.doesNotMatch(verified,/disabled>Approuver/);
});
