import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { Blob, File } from "node:buffer";
import { createHash, webcrypto } from "node:crypto";

const app=readFileSync(new URL("../public/assets/app.js",import.meta.url),"utf8");
const start=app.indexOf("function uploadMime("),end=app.indexOf("function renderUploadProgress(",start);
assert.ok(start>=0&&end>start);
const partSize=8*1024*1024;
const first=Buffer.alloc(partSize,97),last=Buffer.from("last");
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const hashes=[digest(first),digest(last)];
const file=new File([first,last],"synthetic.txt");
const altered=new File([first,Buffer.from("lost")],"synthetic.txt");
const mediaId="11111111-1111-4111-8111-111111111111",productId="fixture-product",uploadId="fixture-upload";
const state={mediaId,uploadId,totalSize:file.size,partSize,partCount:2,uploadedParts:[1],verifiedResume:true};
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});

function harness({selectedFile=file, override={}, changeSession=false, newUpload=false, partFailure=null, receiptOverride={}, receiptFailure=false, receiptChangesSession=false}={}){
  const calls=[],progress=[],hashProgress=[];
  let session=true, lostPart=false;
  const context=vm.createContext({currentUser:null,
    Blob,crypto:webcrypto,selectedFile,mediaId,productId,
    authHeaders:()=>({Authorization:"Bearer synthetic"}),
    assertSession:()=>{if(!session)throw new Error("Compte changé");},
    onProgress:(read,total)=>progress.push([read,total]),
    onHashProgress:(read,total)=>hashProgress.push([read,total]),
    fetch:async(path,options)=>{
      const body=typeof options.body==="string"?JSON.parse(options.body):options.body;
      calls.push({path,method:options.method||"GET",body});
      if(body?.action==="resume"){
        assert.match(path,/protocol=verified-v1$/);
        assert.equal(body.mediaId,mediaId);
        if(JSON.stringify(body.partHashes)!==JSON.stringify(hashes))return response({error:"Fichier différent"},409);
        if(lostPart){
          if(receiptChangesSession)session=false;
          if(receiptFailure)throw new TypeError("still offline");
          return response({...state,uploadedParts:[1,2],...receiptOverride});
        }
        if(changeSession)session=false;
        return response({...state,...override});
      }
      if(body?.action==="create"){
        assert.equal(newUpload,true,"cross-device resume must never create");
        assert.match(path,/protocol=verified-v1$/);
        assert.equal(body.scanConsentAccepted,true);
        assert.deepEqual(body.partHashes,hashes);
        assert.equal(body.clientMediaId,mediaId);
        return response({uploadId,mediaId,verifiedResume:true});
      }
      if(options.method==="GET"&&path.includes("?uploadId="))return response({...state,uploadedParts:[],...override});
      if(options.method==="PUT"){
        const n=Number(new URL("https://test.invalid"+path).searchParams.get("partNumber"));
        assert.equal(digest(Buffer.from(await body.arrayBuffer())),hashes[n-1]);
        if(partFailure!==null&&n===2){
          lostPart=true;
          if(partFailure==="network")throw new TypeError("connection lost");
          if(partFailure==="bad-receipt")return response({partNumber:1,etag:"wrong"});
          return response({error:"uncertain part"},partFailure);
        }
        return response({partNumber:n,etag:"fixture-etag"});
      }
      if(body?.action==="complete")return response({media:{id:mediaId,productId,byteSize:file.size,reviewStatus:"pending"}},201);
      throw new Error("Unexpected request: "+path);
    }
  });
  vm.runInContext(app.slice(start,end),context);
  return{context,calls,progress,hashProgress};
}
const resumeScript="uploadSellerMedia(productId,selectedFile,onProgress,null,mediaId,false,{verified:true,resumeOnly:true,assertSession,onHashProgress})";
test("client hashes all bytes in bounded slices before resuming",async()=>{
  const h=harness();
  const result=await vm.runInContext("computeVerifiedFileManifest(selectedFile,onHashProgress,assertSession)",h.context);
  assert.deepEqual(Array.from(result),hashes);
  assert.deepEqual(h.hashProgress,[[0,file.size],[partSize,file.size],[file.size,file.size]]);
  assert.equal(h.calls.length,0);
});
test("fresh browser resumes only acknowledged-missing chunks and never creates duplicate upload",async()=>{
  const h=harness();
  const result=await vm.runInContext(resumeScript,h.context);
  assert.equal(result.media.id,mediaId);
  assert.deepEqual(h.calls.map(x=>x.method),["POST","PUT","POST"]);
  assert.equal(h.calls[0].body.action,"resume");
  assert.match(h.calls[1].path,/partNumber=2$/);
  assert.equal(h.calls[2].body.action,"complete");
  assert.deepEqual(h.progress,[[partSize,file.size],[file.size,file.size]]);
});
test("same filename and size with changed tail fails before any byte upload or creation",async()=>{
  assert.equal(file.name,altered.name);assert.equal(file.size,altered.size);
  const h=harness({selectedFile:altered});
  await assert.rejects(vm.runInContext(resumeScript,h.context),/Fichier différent/);
  assert.equal(h.calls.length,1);
  assert.equal(h.calls[0].body.action,"resume");
});
test("wrong order response, duplicate acknowledgments or changed account never sends bytes",async()=>{
  for(const options of [{override:{mediaId:"other"}},{override:{uploadedParts:[1,1]}},{changeSession:true}]){
    const h=harness(options);
    await assert.rejects(vm.runInContext(resumeScript,h.context));
    assert.equal(h.calls.length,1);
  }
});
test("new verified upload submits the complete manifest with consent before any bytes",async()=>{
  const h=harness({newUpload:true});
  const result=await vm.runInContext("uploadSellerMedia(productId,selectedFile,onProgress,null,mediaId,false,{verified:true,assertSession,onHashProgress})",h.context);
  assert.equal(result.media.reviewStatus,"pending");
  assert.deepEqual(h.calls.map(x=>x.method),["POST","GET","PUT","PUT","POST"]);
  assert.equal(h.calls[0].body.action,"create");
  assert.equal(h.calls[4].body.action,"complete");
});


test("uncertain PUT response continues only after a read-only verified receipt, without another PUT",async()=>{
  for(const partFailure of ["network",503,"bad-receipt"]){
    const h=harness({partFailure});
    const result=await vm.runInContext(resumeScript,h.context);
    assert.equal(result.media.id,mediaId);
    assert.deepEqual(h.calls.map(x=>x.method),["POST","PUT","POST","POST"]);
    assert.equal(h.calls[2].body.action,"resume");
    assert.equal(h.calls[2].body.mediaId,mediaId);
    assert.deepEqual(h.calls[2].body.partHashes,hashes);
    assert.equal(h.calls[3].body.action,"complete");
    assert.deepEqual(h.progress,[[partSize,file.size],[file.size,file.size]]);
  }
});
test("uncertain part stays resumable when receipt is unavailable or mismatched; no second write",async()=>{
  for(const options of [
    {receiptOverride:{uploadedParts:[1]}},
    {receiptOverride:{uploadedParts:[2]}},
    {receiptOverride:{uploadedParts:[1,2,2]}},
    {receiptOverride:{uploadedParts:[1,2,3]}},
    {receiptOverride:{mediaId:"wrong"}},
    {receiptOverride:{uploadId:"wrong"}},
    {receiptOverride:{totalSize:file.size+1}},
    {receiptOverride:{partSize:partSize+1}},
    {receiptOverride:{partCount:3}},
    {receiptOverride:{cover:true}},
    {receiptOverride:{verifiedResume:false}},
    {receiptFailure:true},
    {receiptChangesSession:true}
  ]){
    const h=harness({partFailure:"network",...options});
    await assert.rejects(vm.runInContext(resumeScript,h.context),error=>{
      assert.equal(error.message,"connection lost");
      assert.equal(error.mediaId,mediaId);assert.equal(error.uploadId,uploadId);return true;
    });
    assert.deepEqual(h.calls.map(x=>x.method),["POST","PUT","POST"]);
    assert.equal(h.calls[2].body.action,"resume");
    assert.deepEqual(h.progress,[[partSize,file.size]]);
  }
});
test("definitive hash or authorization rejection never starts a recovery query or retries a write",async()=>{
  for(const partFailure of [400,401,403,409,415]){
    const h=harness({partFailure});
    await assert.rejects(vm.runInContext(resumeScript,h.context),error=>error.status===partFailure&&error.mediaId===mediaId&&error.uploadId===uploadId);
    assert.deepEqual(h.calls.map(x=>x.method),["POST","PUT"]);
  }
});

test("optional cover is uploaded with explicit verified cover role; mismatched role never sends bytes",async()=>{
  const selectedFile=new File([Buffer.from("synthetic-image-fixture")],"illustration.png",{type:"image/png"});
  const manifest=[digest(Buffer.from(await selectedFile.arrayBuffer()))];
  for(const wrongRole of [false,true]){
    const calls=[];
    const context=vm.createContext({currentUser:null,Blob,crypto:webcrypto,selectedFile,mediaId,productId,authHeaders:()=>({}),
      fetch:async(path,options)=>{
        const body=typeof options.body==="string"?JSON.parse(options.body):options.body;
        calls.push({path,method:options.method,body});
        if(body?.action==="create"){
          assert.equal(body.cover,true);assert.equal(body.scanConsentAccepted,true);assert.deepEqual(body.partHashes,manifest);
          assert.match(path,/protocol=verified-v1$/);
          return response({uploadId,mediaId,verifiedResume:true,cover:true});
        }
        if(options.method==="GET")return response({mediaId,uploadId,totalSize:selectedFile.size,partSize,partCount:1,uploadedParts:[],verifiedResume:true,cover:!wrongRole});
        if(options.method==="PUT")return response({partNumber:1,etag:"fixture"});
        if(body?.action==="complete")return response({media:{id:mediaId,productId,byteSize:selectedFile.size,reviewStatus:"pending",cover:true}},201);
        throw new Error("Unexpected request");
      }
    });
    vm.runInContext(app.slice(start,end),context);
    const result=vm.runInContext("uploadSellerMedia(productId,selectedFile,null,null,mediaId,false,{verified:true,cover:true})",context);
    if(wrongRole){
      await assert.rejects(result,/ne correspond pas/);
      assert.deepEqual(calls.map(x=>x.method),["POST","GET"]);
    }else{
      assert.equal((await result).media.cover,true);
      assert.deepEqual(calls.map(x=>x.method),["POST","GET","PUT","POST"]);
    }
  }
});

test("planned UI only starts the matching unstarted item after consent and a fresh same-owner check",async()=>{
  const fixture=new File(["synthetic"],"module.pdf",{type:"application/pdf"});
  const planned={mediaId,filename:fixture.name,byteSize:fixture.size,cover:false,state:"not_started"};
  const from=app.indexOf("function sellerPlanFilename("),to=app.indexOf("async function loadVerifiedSellerTransfers(",from);
  assert.ok(from>=0&&to>from);
  for(const scenario of ["ok","no-consent","wrong-name","changed-plan","account-changed"]){
    const uploads=[],reads=[],input={files:[scenario==="wrong-name"?new File(["synthetic"],"wrong.pdf"):fixture],disabled:false};
    const consent={checked:scenario!=="no-consent",disabled:false},button={},status={};
    const context=vm.createContext({crypto:webcrypto,fixture,planned,input,consent,button,status,productId,
      idToken:"fixture",currentUser:{id:"owner",canSubmitFormation:true},verifiedMultipartResumeEnabled:true,
      sellerSubmissionBusy:false,sellerSelectionRevision:0,pendingUploadProductId:null,sellerProposalAttempt:null,
      updateSellerFormLock(){},renderSellerDeposits(){},notify(){},formatBytes:String,
      api:async(path)=>{reads.push(path);if(scenario==="account-changed")context.currentUser={id:"other",canSubmitFormation:true};
        return {productId,status:"pending",items:[{...planned,state:scenario==="changed-plan"?"reconcile":"not_started"}]};},
      uploadSellerMedia:async(...args)=>{uploads.push(args);assert.equal(args[4],mediaId);assert.equal(args[5],true);assert.equal(args[6].verified,true);args[6].assertSession();}
    });
    vm.runInContext(app.slice(from,to),context);
    await vm.runInContext('startPlannedSellerFile(productId,planned,input,consent,button,status,"owner")',context);
    assert.equal(uploads.length,scenario==="ok"?1:0);
    assert.equal(reads.length,["no-consent","wrong-name"].includes(scenario)?0:1);
  }
});
