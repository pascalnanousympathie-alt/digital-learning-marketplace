import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Blob, File } from "node:buffer";
import vm from "node:vm";
import { formatBytes } from "../public/assets/domain.js";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");
function sourceBetween(startText, endText) {
  const start = app.indexOf(startText);
  const end = app.indexOf(endText, start);
  assert.ok(start >= 0 && end > start);
  return app.slice(start, end);
}

function element(id) {
  const attributes = new Map();
  const listeners = new Map();
  return {
    id, attributes, listeners, dataset: {}, textContent: "", hidden: false,
    addEventListener(type, handler) { listeners.set(type, [...(listeners.get(type) || []), handler]); },
    dispatch(type, event = {}) { for (const handler of listeners.get(type) || []) handler({ currentTarget: this, ...event }); },
    setAttribute(key, value) { attributes.set(key, String(value)); },
    removeAttribute(key) { attributes.delete(key); if (key === "value") this.value = undefined; },
    closest() { return null; },
    focus() { this.focused = true; },
    set innerHTML(_value) { throw new Error("Profile and progress text must not be rendered as HTML."); }
  };
}

test("profile shows the server identity as text, keeps anonymous guidance and restores visible focus", () => {
  const ids = ["profile-dialog", "profile-button", "profile-close", "profile-name", "profile-role", "profile-session", "profile-actions", "launcher-toggle"];
  const nodes = new Map(ids.map(id => ["#" + id, element(id)]));
  const dialog = nodes.get("#profile-dialog");
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatch("close"); };
  const shortcut = element("profile-shortcut");
  shortcut.closest = selector => selector === "#quick-launcher" ? {} : null;
  const context = vm.createContext({
    currentUser: null,
    document: {
      querySelector: selector => nodes.get(selector),
      querySelectorAll: selector => selector === "[data-profile-open]" ? [shortcut] : []
    }
  });
  vm.runInContext(sourceBetween("function profilePresentation(", "\nloadCatalogue();"), context);
  nodes.get("#profile-button").dispatch("click");
  assert.equal(dialog.open, true);
  assert.equal(nodes.get("#profile-role").textContent, "Non connecté");
  assert.match(nodes.get("#profile-session").textContent, /Connectez-vous avec Google/);
  assert.equal(nodes.get("#profile-actions").hidden, true);
  nodes.get("#profile-close").dispatch("click");
  assert.equal(nodes.get("#profile-button").focused, true);

  context.currentUser = { displayName: "<img src=x onerror=alert(1)>", role: "admin", email: "not-for-ui@example.invalid" };
  shortcut.dispatch("click");
  assert.equal(nodes.get("#profile-name").textContent, context.currentUser.displayName);
  assert.equal(nodes.get("#profile-role").textContent, "Administrateur");
  assert.doesNotMatch(nodes.get("#profile-session").textContent, /not-for-ui/);
  assert.equal(nodes.get("#profile-actions").hidden, false);
  dialog.close();
  assert.equal(nodes.get("#launcher-toggle").focused, true);
  assert.equal(context.profilePresentation({ role: "__proto__" }).role, "Compte connecté");
});

test("section shortcuts focus only an existing visible section in their selected view", () => {
  const trace = [];
  let hiddenAncestor = false;
  const section = element("member-library");
  section.closest = () => hiddenAncestor ? {} : null;
  section.focus = options => trace.push({ focus: section.id, preventScroll: options.preventScroll });
  section.scrollIntoView = options => trace.push({ scroll: section.id, behavior: options.behavior });
  const view = { contains: candidate => candidate === section };
  const nodes = new Map([["#view-espace", view], ["#member-library", section], ["#outside", element("outside")]]);
  const context = vm.createContext({
    setView: name => trace.push({ view: name }),
    scrollBehavior: () => "auto",
    document: { querySelector: selector => nodes.get(selector) }
  });
  vm.runInContext(sourceBetween("function navigateShortcut(", "function cataloguePreferences("), context);
  context.navigateShortcut({ dataset: { go: "espace", section: "member-library" } });
  assert.deepEqual(trace, [{ view: "espace" }, { focus: "member-library", preventScroll: true }, { scroll: "member-library", behavior: "auto" }]);
  assert.equal(section.attributes.get("tabindex"), "-1");
  for (const sectionId of ["outside", "member-library,body", "missing"]) {
    trace.length = 0;
    context.navigateShortcut({ dataset: { go: "espace", section: sectionId } });
    assert.deepEqual(trace, [{ view: "espace" }]);
  }
  hiddenAncestor = true;
  trace.length = 0;
  context.navigateShortcut({ dataset: { go: "espace", section: "#member-library" } });
  assert.deepEqual(trace, [{ view: "espace" }]);
  trace.length = 0;
  context.navigateShortcut({ dataset: { go: "unknown", section: "member-library" } });
  assert.deepEqual(trace, []);
});

function progressHarness() {
  const nodes = new Map(["upload-progress", "upload-progress-bar", "upload-progress-label", "upload-progress-detail"].map(id => ["#" + id, element(id)]));
  const context = vm.createContext({currentUser:null, document: { querySelector: selector => nodes.get(selector) }, formatBytes });
  vm.runInContext(sourceBetween("function renderUploadProgress(", "async function collectMedia("), context);
  return { context, nodes };
}

test("progress separates acknowledged bytes, pending finalization, confirmation and failure", () => {
  const { context, nodes } = progressHarness();
  const bar = nodes.get("#upload-progress-bar");
  const panel = nodes.get("#upload-progress");
  const label = nodes.get("#upload-progress-label");
  context.renderUploadProgress({ phase: "preparing", fileCount: 2 });
  assert.equal(panel.hidden, false);
  assert.equal(bar.value, undefined);
  context.renderUploadProgress({ phase: "uploading", filename: "<test>.pdf", fileIndex: 2, fileCount: 2, completedFiles: 1, sent: 4, total: 10 });
  assert.equal(bar.value, 4);
  assert.equal(bar.max, 10);
  assert.match(label.textContent, /<test>\.pdf/);
  context.renderUploadProgress({ phase: "uploading", filename: "test.pdf", fileIndex: 2, fileCount: 2, completedFiles: 1, sent: 10, total: 10 });
  assert.equal(bar.value, undefined, "all acknowledged chunks still require final API confirmation");
  assert.match(label.textContent, /Finalisation/);
  context.renderUploadProgress({ phase: "error", fileCount: 2, completedFiles: 1 });
  assert.equal(bar.hidden, true);
  assert.equal(panel.dataset.state, "error");
  assert.match(nodes.get("#upload-progress-detail").textContent, /1 sur 2/);
  context.renderUploadProgress({ phase: "complete", fileCount: 2 });
  assert.equal(bar.hidden, false);
  assert.equal(bar.value, bar.max);
  assert.equal(label.textContent, "Transferts confirmés");
});

async function multipartHarness(completionStatus = 201, completionBody = { media: { id: "fixture-media", reviewStatus: "pending" } }) {
  const file = new File(["abcdefghij"], "fixture.txt", { type: "text/plain" });
  const requests = [];
  const progress = [];
  const { context, nodes } = progressHarness();
  Object.assign(context, {
    Blob, selectedFile: file, authHeaders: () => ({}),
    progress: (sent, total) => {
      progress.push([sent, total]);
      context.renderUploadProgress({ phase: "uploading", filename: file.name, fileIndex: 1, fileCount: 1, sent, total });
    },
    fetch: async (path, options) => {
      assert.ok(path.startsWith("/api/products/fixture-product/media"));
      const body = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
      requests.push({ path, method: options.method, body });
      if (options.method === "GET") return { ok: true, json: async () => ({ uploadedParts: [2], partCount: 3, partSize: 4 }) };
      if (options.method === "PUT") return { ok: true, json: async () => ({}) };
      assert.equal(body.action, "complete");
      return { ok: completionStatus < 400, status: completionStatus, json: async () => completionBody };
    }
  });
  vm.runInContext(sourceBetween("function uploadMime(", "function renderUploadProgress("), context);
  return { context, nodes, requests, progress };
}

test("multipart resume counts acknowledged parts without retransmitting or overstating progress", async () => {
  const { context, requests, progress } = await multipartHarness();
  const result = await vm.runInContext('uploadSellerMedia("fixture-product", selectedFile, progress, "fixture-upload")', context);
  assert.equal(result.media.id, "fixture-media");
  assert.deepEqual(progress, [[4, 10], [8, 10], [10, 10]]);
  const puts = requests.filter(request => request.method === "PUT");
  assert.equal(puts.length, 2);
  assert.match(puts[0].path, /partNumber=1$/);
  assert.match(puts[1].path, /partNumber=3$/);
  assert.equal(await puts[0].body.text(), "abcd");
  assert.equal(await puts[1].body.text(), "ij");
});

test("failed or incomplete finalization never marks an upload complete and preserves its retry reference", async () => {
  for (const [status, body] of [[503, { error: "Finalisation indisponible" }], [200, {}]]) {
    const { context, nodes } = await multipartHarness(status, body);
    await assert.rejects(vm.runInContext('uploadSellerMedia("fixture-product", selectedFile, progress, "fixture-upload")', context), error => {
      assert.equal(error.uploadId, "fixture-upload");
      return true;
    });
    assert.equal(nodes.get("#upload-progress").dataset.state, "uploading");
    assert.match(nodes.get("#upload-progress-label").textContent, /Finalisation/);
    assert.equal(nodes.get("#upload-progress-bar").value, undefined);
  }
});


test("lost finalization response is recovered by the exact owner receipt, without repeating upload",async()=>{
  const {context}=progressHarness();
  const selectedFile=new File(["abcdefghij"],"fixture.txt",{type:"text/plain"});
  const trace=[];
  let committed=false,receiptUnavailable=true;
  Object.assign(context,{Blob,selectedFile,authHeaders:()=>({}),fetch:async(path,options)=>{
    const method=options.method||"GET";
    trace.push({path,method});
    if(path.startsWith("/api/me/seller-deposits?")){
      assert.match(path,/id=fixture-product&mediaId=fixture-media$/);
      if(!committed)return {ok:false,status:404,json:async()=>({})};
      if(receiptUnavailable)return {ok:false,status:503,json:async()=>({error:"Confirmation indisponible"})};
      return {ok:true,status:200,json:async()=>({recorded:true,media:{id:"fixture-media",productId:"fixture-product",byteSize:10,reviewStatus:"pending"}})};
    }
    const body=typeof options.body==="string"?JSON.parse(options.body):options.body;
    if(body?.action==="create")return {ok:true,json:async()=>({uploadId:"fixture-upload",mediaId:"fixture-media"})};
    if(method==="GET")return {ok:true,json:async()=>({mediaId:"fixture-media",totalSize:10,uploadedParts:[],partCount:1,partSize:10})};
    if(method==="PUT")return {ok:true,json:async()=>({})};
    assert.equal(body.action,"complete");committed=true;
    throw new Error("Connection lost after commit");
  }});
  vm.runInContext(sourceBetween("function uploadMime(","function renderUploadProgress("),context);
  await assert.rejects(vm.runInContext('uploadSellerMedia("fixture-product",selectedFile)',context),e=>e.uploadId==="fixture-upload"&&e.mediaId==="fixture-media");
  const writes=trace.filter(x=>x.method!=="GET").length;
  assert.equal(writes,3);
  receiptUnavailable=false;
  const result=await vm.runInContext('uploadSellerMedia("fixture-product",selectedFile,null,"fixture-upload","fixture-media")',context);
  assert.equal(result.recoveredReceipt,true);assert.equal(result.media.id,"fixture-media");
  assert.equal(trace.filter(x=>x.method!=="GET").length,writes);
});

test("a receipt with the wrong identity or size never confirms or restarts an upload",async()=>{
  for(const media of [
    {id:"other-media",productId:"fixture-product",byteSize:10,reviewStatus:"pending"},
    {id:"fixture-media",productId:"fixture-product",byteSize:11,reviewStatus:"pending"}
  ]){
    const {context}=progressHarness();let requests=0;
    Object.assign(context,{Blob,selectedFile:new File(["abcdefghij"],"fixture.txt"),authHeaders:()=>({}),fetch:async(path,options)=>{
      requests++;assert.ok(path.startsWith("/api/me/seller-deposits?"));assert.equal(options.method,undefined);
      return {ok:true,status:200,json:async()=>({recorded:true,media})};
    }});
    vm.runInContext(sourceBetween("function uploadMime(","function renderUploadProgress("),context);
    await assert.rejects(vm.runInContext('uploadSellerMedia("fixture-product",selectedFile,null,"fixture-upload","fixture-media")',context),/ne correspond pas/);
    assert.equal(requests,1);
  }
});


test("uncertain proposal recovery accepts only the exact empty owner deposit",async()=>{
  const {context}=progressHarness();
  const attempt={id:"fixture-proposal",product:{title:"Titre",description:"Description synthétique de test.",category:"Numérique",priceMga:10000}};
  const item={id:attempt.id,...attempt.product,status:"pending",canCompleteEmpty:true,fileCount:0,unfinishedTransfers:0};
  let reply={items:[item]},calls=0;
  Object.assign(context,{attempt,api:async path=>{calls++;assert.equal(path,"/api/me/seller-deposits?id=fixture-proposal");if(reply instanceof Error)throw reply;return reply;}});
  vm.runInContext(sourceBetween("async function readSellerProposalReceipt(","document.querySelector(\"#seller-form\").addEventListener(\"submit\""),context);
  assert.equal((await vm.runInContext("readSellerProposalReceipt(attempt)",context)).id,attempt.id);
  reply={items:[{...item,fileCount:1}]};
  await assert.rejects(vm.runInContext("readSellerProposalReceipt(attempt)",context),/a changé/);
  reply={items:[{...item,priceMga:12000}]};
  await assert.rejects(vm.runInContext("readSellerProposalReceipt(attempt)",context),/a changé/);
  reply=Object.assign(new Error("not found"),{status:404});
  assert.equal(await vm.runInContext("readSellerProposalReceipt(attempt)",context),null);
  reply=Object.assign(new Error("unavailable"),{status:503});
  await assert.rejects(vm.runInContext("readSellerProposalReceipt(attempt)",context),/unavailable/);
  assert.equal(calls,5);
});


test("lost multipart creation response retains one media identity and resumes without a second allocation",async()=>{
  const {context}=progressHarness(),selectedFile=new File(["abcdefghij"],"fixture.txt");
  const mediaId="10000000-0000-4000-8000-000000000088";
  let allocations=0,creates=0,puts=0;
  Object.assign(context,{Blob,selectedFile,mediaId,authHeaders:()=>({}),fetch:async(path,options)=>{
    const body=typeof options.body==="string"?JSON.parse(options.body):options.body;
    if(path.startsWith("/api/me/seller-deposits?"))return {status:404,ok:false,json:async()=>({})};
    if(body?.action==="create"){
      assert.equal(body.clientMediaId,mediaId);creates++;
      if(allocations===0){allocations++;throw new Error("Lost initial response");}
      return {ok:true,json:async()=>({uploadId:"fixture-upload",mediaId,reused:true})};
    }
    if(options.method==="GET")return {ok:true,json:async()=>({mediaId,totalSize:10,uploadedParts:[1],partCount:2,partSize:5})};
    if(options.method==="PUT"){puts++;assert.match(path,/partNumber=2$/);return {ok:true,json:async()=>({})};}
    assert.equal(body.action,"complete");
    return {ok:true,json:async()=>({media:{id:mediaId,productId:"fixture-product",byteSize:10,reviewStatus:"pending"}})};
  }});
  vm.runInContext(sourceBetween("function uploadMime(","function renderUploadProgress("),context);
  await assert.rejects(vm.runInContext('uploadSellerMedia("fixture-product",selectedFile,null,null,mediaId,false)',context),e=>e.mediaId===mediaId);
  const recovered=await vm.runInContext('uploadSellerMedia("fixture-product",selectedFile,null,null,mediaId,true)',context);
  assert.equal(recovered.media.id,mediaId);assert.equal(allocations,1);assert.equal(creates,2);assert.equal(puts,1);
});
