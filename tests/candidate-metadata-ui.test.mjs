import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../public/assets/app.js",import.meta.url),"utf8");
const start=app.indexOf("async function renderCandidateSpace()");
const end=app.indexOf("async function renderSpace()",start);
assert.ok(start>=0&&end>start);
function harness(){
  const nodes=new Map(),calls=[];
  const context=vm.createContext({
    document:{querySelector(selector){if(!nodes.has(selector))nodes.set(selector,{textContent:"",innerHTML:"",disabled:false});return nodes.get(selector);}},
    currentUser:{id:"owner"},idToken:"synthetic",
    member:{referralCode:"fixture"},
    location:{origin:"https://fixture.example.test"},
    buildReferralUrl:()=>"/?ref=fixture",
    escapeHtml:s=>String(s).replaceAll("<","&lt;").replaceAll(">","&gt;"),
    checkoutStatesByProduct:new Map([["old",{}]]),
    papiCheckoutStatesByProduct:new Map([["old",{}]]),
    pendingCheckoutStatesByPurchase:new Map([["old",{}]]),
    checkoutState:{},papiCheckoutState:{},
    api:async path=>{calls.push(path);return{items:[{title:"<private fixture>"}]};}
  });
  vm.runInContext(app.slice(start,end),context);
  return {context,nodes,calls,run:()=>vm.runInContext("renderCandidateSpace()",context)};
}
test("metadata-only dashboard disables financial actions and uses only purchase metadata",async()=>{
  const h=harness();await h.run();
  assert.deepEqual(h.calls,["/api/me/purchases"]);
  for(const selector of ["#wallet-connect","#refresh-pending-checkouts","#withdrawal-amount","#withdrawal-request-submit"])
    assert.equal(h.nodes.get(selector).disabled,true);
  assert.equal(h.nodes.get("#wallet-available").textContent,"Non activé");
  assert.equal(h.nodes.get("#purchase-count").textContent,"1");
  assert.match(h.nodes.get("#purchased-list").innerHTML,/&lt;private fixture&gt;/);
  assert.doesNotMatch(h.nodes.get("#purchased-list").innerHTML,/Télécharger|data-media|<private fixture>/);
  assert.equal(h.context.pendingCheckoutStatesByPurchase.size,0);
});
test("anonymous dashboard never invokes a private API and clears old financial state",async()=>{
  const h=harness();h.context.currentUser=null;h.context.idToken=null;await h.run();
  assert.deepEqual(h.calls,[]);
  assert.equal(h.nodes.get("#purchase-count").textContent,"—");
  assert.match(h.nodes.get("#purchased-list").innerHTML,/Connectez-vous/);
  assert.equal(h.context.checkoutState,null);
});
test("late purchase metadata cannot overwrite a different account presentation",async()=>{
  const h=harness();let finish;
  h.context.api=()=>new Promise(resolve=>{finish=resolve;});
  const pending=h.run();
  h.context.currentUser=null;h.context.idToken=null;await h.run();
  finish({items:[{title:"previous private fixture"}]});await pending;
  assert.doesNotMatch(h.nodes.get("#purchased-list").innerHTML,/previous private fixture/);
});
test("signed-in Candidate library shows loading instead of asking for sign-in",async()=>{
  const h=harness();let finish;
  h.context.api=()=>new Promise(resolve=>{finish=resolve;});
  const pending=h.run();
  const list=h.nodes.get("#purchased-list");
  assert.doesNotMatch(list.innerHTML,/Connectez-vous/);
  assert.match(list.innerHTML,/Chargement/);
  finish({items:[]});await pending;
  assert.match(list.innerHTML,/Aucun achat payé/);
  h.context.currentUser=null;h.context.idToken=null;await h.run();
  assert.match(list.innerHTML,/Connectez-vous/);
});
test("late Candidate library failure cannot overwrite a newer result for the same member",async()=>{
  const h=harness();let fail;
  h.context.api=()=>new Promise((_,reject)=>{fail=reject;});
  const first=h.run();
  h.context.api=async()=>({items:[{title:"Cours actuel"}]});
  await h.run();fail(Error("timeout"));await first;
  assert.match(h.nodes.get("#purchased-list").innerHTML,/Cours actuel/);
});
