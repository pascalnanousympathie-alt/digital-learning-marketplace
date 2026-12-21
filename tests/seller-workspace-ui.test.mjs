import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {webcrypto} from "node:crypto";

const app=readFileSync(new URL("../public/assets/app.js",import.meta.url),"utf8");
const from=app.indexOf("function sellerDraftFields("),to=app.indexOf("function sellerPlanFilename(",from);
assert.ok(from>=0&&to>from);
const source=app.slice(from,to);
const draftId="10000000-0000-4000-8000-000000000090";
const saved={id:draftId,revision:3,title:"Brouillon privé",description:"Description enregistrée",category:"Design",priceMga:12500};
function harness({existing=null,api,confirm=true}={}){
  const values=Object.fromEntries(Object.entries({title:"",description:"",category:"Business",price:"15000"}).map(([k,value])=>[k,{value,focus(){}}]));
  const form={elements:{namedItem:name=>values[name]},reset(){for(const item of Object.values(values))item.value="";}};
  const node=()=>({children:[],hidden:false,disabled:false,textContent:"",isConnected:true,addEventListener(name,fn){this[name]=fn;},
    append(...children){this.children.push(...children);},replaceChildren(){this.children=[];},remove(){this.removed=true;}});
  const nodes={"#seller-form":form,"#media-files":{files:[]},"#seller-draft-save":node(),"#seller-draft-resume":node(),
    "#seller-draft-status":node(),"#seller-notifications-list":node(),"#seller-notifications-status":node(),"#seller-workspace-refresh":node(),
    "#media-summary":node()};
  const notices=[];
  const context=vm.createContext({crypto:webcrypto,sellerWorkspaceEnabled:true,sellerWorkspaceOwner:"owner",sellerWorkspaceRequestId:0,
    sellerServerDraft:existing,sellerDraftLoaded:true,sellerEditingDraft:null,idToken:"fixture",currentUser:{id:"owner",canSubmitFormation:true},
    sellerSubmissionBusy:false,sellerRecovery:null,sellerProposalAttempt:null,pendingUploadProductId:null,
    document:{querySelector:key=>nodes[key],createElement:node},window:{confirm:()=>confirm},
    notify:message=>notices.push(message),currentSellerCover:()=>null,clearSellerCoverPreview(){},syncSellerMediaConsent(){},
    updateSellerFormLock(){},api:api||(()=>{throw Error("Unexpected network call");})});
  vm.runInContext(source,context);
  return {context,nodes,values,notices,run:code=>vm.runInContext(code,context)};
}
test("draft restore never uploads files, requires explicit consent to replace unsaved text",()=>{
  const h=harness({existing:saved,confirm:false});
  h.values.title.value="My unsaved title";
  h.run("resumeSellerDraft()");
  assert.equal(h.values.title.value,"My unsaved title");
  assert.equal(h.context.sellerEditingDraft,null);
  h.values.title.value="";
  h.nodes["#media-files"].files=[{name:"synthetic.pdf"}];
  h.run("resumeSellerDraft()");
  assert.equal(h.context.sellerEditingDraft,null);
  h.nodes["#media-files"].files=[];
  h.run("resumeSellerDraft()");
  assert.equal(h.values.title.value,saved.title);
  assert.equal(h.values.price.value,saved.priceMga);
  assert.equal(h.context.sellerEditingDraft.id,draftId);
  assert.equal(h.nodes["#seller-draft-save"].disabled,false);
});
test("lost draft response retains one identity and sends metadata only",async()=>{
  const calls=[];
  const h=harness({api:async(path,options)=>{
    assert.equal(path,"/api/me/seller-draft");
    assert.equal(options.method,"POST");
    const body=JSON.parse(options.body);calls.push(body);
    if(calls.length===1)throw Error("Connection lost");
    return {draft:{...body,revision:1}};
  }});
  h.values.title.value="Title";
  h.values.description.value="Description";
  h.nodes["#media-files"].files=[{name:"never-upload.pdf"}];
  await h.run("saveSellerDraft()");
  await h.run("saveSellerDraft()");
  assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
  assert.deepEqual(Object.keys(calls[0]).sort(),["category","description","id","priceMga","revision","title"]);
  assert.equal(h.context.sellerEditingDraft.revision,1);
  h.context.currentUser={id:"other",canSubmitFormation:true};
  await h.run("saveSellerDraft()");
  assert.equal(calls.length,2);
});
test("notifications show literal private reasons and do not acknowledge before explicit click",async()=>{
  const calls=[],eventId="10000000-0000-4000-8000-000000000089";
  const h=harness({api:async(path,options)=>{
    calls.push({path,options});
    if(options?.method==="POST")return{eventId,readAt:"2026-12-12"};
    if(path.endsWith("seller-draft"))return{draft:null};
    return{items:[],unreadCount:0};
  }});
  h.context.payload={unreadCount:1,items:[{id:eventId,title:"<img src=x>",action:"rejected",reason:"<script>fixture</script>"}]};
  h.run('renderSellerNotifications(payload,"owner")');
  assert.equal(calls.length,0);
  const card=h.nodes["#seller-notifications-list"].children[0];
  assert.equal(card.children[0].textContent,"<img src=x>");
  assert.equal(card.children[2].textContent,"Motif : <script>fixture</script>");
  await card.children[3].click();
  assert.equal(calls.filter(x=>x.options?.method==="POST").length,1);
  assert.deepEqual(JSON.parse(calls[0].options.body),{eventId});
});

test("account change hides private draft and notification presentation even while a save is busy",async()=>{
  const h=harness({existing:saved});
  h.run("resumeSellerDraft()");
  h.context.payload={unreadCount:1,items:[{id:draftId,title:"Private",action:"rejected",reason:"Private reason"}]};
  h.run('renderSellerNotifications(payload,"owner")');
  h.context.sellerSubmissionBusy=true;
  h.context.currentUser={id:"other",canSubmitFormation:true};
  await h.run("refreshSellerWorkspace()");
  assert.equal(h.context.sellerServerDraft,null);
  assert.equal(h.context.sellerEditingDraft,null);
  assert.equal(h.values.title.value,"");
  assert.equal(h.nodes["#seller-notifications-list"].children.length,0);
  assert.doesNotMatch(h.nodes["#seller-draft-status"].textContent,/Brouillon privé/);
  assert.equal(h.nodes["#seller-draft-save"].disabled,true);
});
test("a delayed previous-owner response cannot populate the next account's workspace",async()=>{
  let finishDraft,finishNotes;
  const h=harness({api:async(path)=>{
    if(path.endsWith("seller-draft"))return new Promise(resolve=>{finishDraft=resolve;});
    return new Promise(resolve=>{finishNotes=resolve;});
  }});
  const pending=h.run("refreshSellerWorkspace()");
  h.context.currentUser=null;h.context.idToken=null;
  await h.run("refreshSellerWorkspace()");
  finishDraft({draft:saved});finishNotes({items:[{id:draftId,title:"Private"}],unreadCount:1});
  await pending;
  assert.equal(h.context.sellerServerDraft,null);
  assert.equal(h.nodes["#seller-notifications-list"].children.length,0);
});
