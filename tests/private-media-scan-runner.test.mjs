import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,readFile,access,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {detectMediaMetadata,runPrivateMediaScan} from "../scripts/run-private-media-scan.mjs";
import {PREVIEW_CALLBACK_URL} from "../scripts/private-media-scan-lib.mjs";

test("infected opaque and known video content never reaches FFprobe",async()=>{
  for(const mime of ["application/octet-stream","video/mp4","application/pdf","application/epub+zip"]){
    const r=await detectMediaMetadata("/unused",mime,"infected",async()=>{throw Error("Unexpected parser");});
    assert.equal(r.durationSeconds,0);
    assert.equal(r.detectedMediaType,mime==="video/mp4"?"video":mime==="application/pdf"?"pdf":mime.includes("epub")?"ebook":"document");
  }
});

test("clean video FFprobe disables network protocols and verifies duration",async()=>{
  const r=await detectMediaMetadata("/synthetic/file","video/mp4","clean",async(cmd,args)=>{
    assert.equal(cmd,"ffprobe");assert.equal(args[args.indexOf("-protocol_whitelist")+1],"file");
    assert.equal(args.at(-1),"/synthetic/file");
    return {code:0,stdout:JSON.stringify({streams:[{codec_type:"video"}],format:{duration:"12.4"}})};
  });
  assert.deepEqual(r,{detectedMediaType:"video",durationSeconds:12});
});

async function runFixture({callbackMode="ok",scanFails=false,infected=false,signal,scanReply}={}){
  const root=await mkdtemp(join(tmpdir(),"academie-scanner-transport-fixture-"));
  const productId="11111111-1111-4111-8111-111111111111",mediaId="22222222-2222-4222-8222-222222222222";
  const data=Buffer.from("synthetic-fixture-only");
  const claim={jobId:"33333333-3333-4333-8333-333333333333",productId,mediaId,
    objectKey:"products/"+productId+"/"+mediaId,objectSize:data.length,
    mimeType:infected?"application/octet-stream":"application/pdf",nonce:"a".repeat(64),leaseToken:"b".repeat(64),
    expiresAt:new Date(Date.now()+60000).toISOString(),callbackUrl:PREVIEW_CALLBACK_URL};
  const claimPath=join(root,"claim.json");
  await writeFile(claimPath,JSON.stringify(claim),{mode:0o600,flag:"wx"});
  const env={SCAN_CLAIM_PATH:claimPath,B2_READONLY_KEY_ID:"synthetic-key-id",B2_READONLY_APPLICATION_KEY:"synthetic-application-key-00000",
    B2_READONLY_BUCKET_NAME:"synthetic-private-bucket",MEDIA_SCAN_CALLBACK_SECRET:"synthetic-callback-secret-long-enough"};
  const callbacks=[],network=[],native=[];
  let filePath,result,error;
  try{
    result=await runPrivateMediaScan({env,signal,fetchImpl:async(url,init)=>{
      network.push(String(url));
      assert.equal(init.redirect,"error");
      if(url==="https://api.backblazeb2.com/b2api/v4/b2_authorize_account"){
        assert.equal(init.method,"GET");
        return Response.json({authorizationToken:"synthetic-token",apiInfo:{storageApi:{
          downloadUrl:"https://f001.backblazeb2.com",allowed:{capabilities:["readFiles"],
            buckets:[{name:env.B2_READONLY_BUCKET_NAME}],namePrefix:"products/"}
        }}});
      }
      if(url==="https://f001.backblazeb2.com/file/"+env.B2_READONLY_BUCKET_NAME+"/"+claim.objectKey)
        return new Response(data,{headers:{"content-length":String(data.length)}});
      assert.equal(url,PREVIEW_CALLBACK_URL);
      assert.equal(init.method,"POST");
      callbacks.push(JSON.parse(init.body).status);
      if(callbackMode==="timeout")throw new Error("synthetic acknowledgement timeout");
      if(callbackMode==="redirect")return new Response(null,{status:307,headers:{Location:"https://example.invalid/"}});
      return new Response(null,{status:200});
    },run:async(cmd,args)=>{
      native.push(cmd);
      assert.equal(cmd,"clamscan");
      if(args.includes("--version"))return {code:0,stdout:"ClamAV 1.5.5/30000/"+new Date().toUTCString()};
      filePath=args.at(-1);assert.deepEqual(await readFile(filePath),data);
      if(scanFails)return {code:2,stdout:"scanner error"};
      if(scanReply)return scanReply(filePath);
      return infected?{code:1,stdout:filePath+": Eicar-Test-Signature FOUND"}:{code:0,stdout:filePath+": OK"};
    }}).catch(e=>{error=e;});
    await assert.rejects(access(claimPath),/ENOENT/);
    assert.ok(filePath);await assert.rejects(access(filePath),/ENOENT/);
    return {callbacks,network,native,result,error};
  }finally{await rm(root,{recursive:true,force:true});}
}

test("runner verifies a synthetic file, sends one clean callback and cleans up",async()=>{
  const r=await runFixture();
  assert.equal(r.result.status,"clean");assert.equal(r.error,undefined);
  assert.deepEqual(r.callbacks,["clean"]);assert.equal(r.network.length,3);
});

test("runner refuses redirect or uncertain acknowledgement without contradictory failure callback",async()=>{
  for(const callbackMode of ["redirect","timeout"]){
    const r=await runFixture({callbackMode});
    assert.match(r.error.message,/failed closed/);
    assert.deepEqual(r.callbacks,["clean"]);assert.equal(r.network.length,3);
  }
});

test("pre-callback scanner failure sends exactly one failed verdict",async()=>{
  const r=await runFixture({scanFails:true});
  assert.match(r.error.message,/failed closed/);assert.deepEqual(r.callbacks,["failed"]);
});

test("infected opaque fixture sends infected verdict with no metadata parser",async()=>{
  const r=await runFixture({infected:true});
  assert.equal(r.result.status,"infected");assert.deepEqual(r.callbacks,["infected"]);
  assert.deepEqual(r.native,["clamscan","clamscan"]);
});

for(const [name, scanReply] of Object.entries({
  empty:()=>({code:0,stdout:""}),
  skipped:()=>({code:0,stdout:"skipped"}),
  other:()=>({code:0,stdout:"another.bin: OK"}),
  missingCode:p=>({stdout:p+": OK"}),
  warning:p=>({code:0,stdout:p+": OK",stderr:"WARNING: incomplete scan"}),
  duplicate:p=>({code:0,stdout:p+": OK\n"+p+": OK"}),
  wrongInfection:()=>({code:1,stdout:"other.bin: Test FOUND"})
})){
  test("runner refuses ambiguous verdict and releases exactly once - "+name,async()=>{
    const r=await runFixture({scanReply});
    assert.deepEqual(r.callbacks,["failed"]);
    assert.match(r.error.message,/failed closed/);
  });
}

test("local stop during analysis removes the file and never dispatches a verdict",async()=>{
  const control=new AbortController();
  const result=await runFixture({signal:control.signal,scanReply:path=>{
    control.abort();
    return {code:0,stdout:path+": OK"};
  }});
  assert.match(result.error?.message||"",/failed closed/);
  assert.deepEqual(result.callbacks,[]);
  assert.equal(result.network.length,2);
});
