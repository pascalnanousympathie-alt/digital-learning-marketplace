import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost } from "../functions/api/crypto/confirm.js";
const clientId="marketplace-checkout-test.apps.googleusercontent.com";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"crypto-test",use:"sig",alg:"RS256"};
const originalFetch=globalThis.fetch;
function token(){const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),now=Math.floor(Date.now()/1000),input=`${enc({alg:"RS256",typ:"JWT",kid:"crypto-test"})}.${enc({iss:"https://accounts.google.com",aud:clientId,sub:"buyer-subject",email:"buyer@example.test",email_verified:true,iat:now,exp:now+3600})}`;return `${input}.${sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url")}`;}
const buyer="0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", recipient="0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", contract="0x55d398326f99059fF775485246999027B3197955", txHash="0x"+"c".repeat(64), amount="2400000000000000000";
const topicAddress=a=>"0x"+a.slice(2).padStart(64,"0");
function db({expiresAt=new Date(Date.now()+60000).toISOString(),transactionHash=null,senderWalletAddress=null}={}) {
  const statements=[];
  const updates=[];
  return {
    statements,updates,
    prepare(sql) {
      return {
        sql,args:[],
        bind(...args){this.args=args;return this;},
        async run(){if(sql.includes("UPDATE crypto_payment_attempts"))updates.push({sql,args:[...this.args]});return {meta:{changes:1}};},
        async first(){
          if(sql.includes("FROM purchases p")&&sql.includes("JOIN products pr"))return{id:"11111111-1111-4111-8111-111111111111",status:"pending",grossAmount:12000,discountAmount:0,netPaidAmount:12000,providerFee:0,sellerUserId:"seller-1",sellerRole:"seller",affiliateUserId:"affiliate-1",adminUserId:"admin-1"};
          if(sql.includes("FROM crypto_payment_attempts"))return{id:"attempt-1",purchaseId:"11111111-1111-4111-8111-111111111111",expectedAmount:amount,recipient,tokenContract:contract,status:"pending",expiresAt,transactionHash,senderWalletAddress,purchaseStatus:"pending"};
          if(sql.includes("FROM users"))return{id:"buyer-1",displayName:"Buyer",role:"member",kycStatus:"not_started"};
          if(sql.includes("FROM wallet_accounts wa JOIN users u"))return{id:"clearing-wallet",status:"frozen"};
          if(sql.includes("FROM wallet_accounts WHERE user_id"))return null;
          return null;
        }
      };
    },
    async batch(items){statements.push(...items);return items.map(()=>({meta:{changes:1}}));}
  };
}
async function call({rpcResultOverride={},rpcResponseOverride={},rpcSignals=[],checkoutEnabled="true",livePaymentsApproved="true",expiresAt,storedTransactionHash=null,storedSenderAddress=null,transactionHash=txHash,walletAddress=buyer}={}){const DB=db({expiresAt,transactionHash:storedTransactionHash,senderWalletAddress:storedSenderAddress});globalThis.fetch=async(url,options={})=>{if(String(url)==="https://www.googleapis.com/oauth2/v3/certs")return new Response(JSON.stringify({keys:[jwk]}),{headers:{"cache-control":"public,max-age=300"}});const req=JSON.parse(options.body);rpcSignals.push(options.signal);if(req.method in rpcResponseOverride){const value=rpcResponseOverride[req.method];return typeof value==="function"?value(options):value;}let result;if(req.method==="eth_chainId")result="0x38";else if(req.method==="eth_getTransactionReceipt")result={transactionHash:txHash,status:"0x1",blockNumber:"0x100",logs:[{address:contract,topics:["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",topicAddress(buyer),topicAddress(recipient)],data:"0x"+BigInt(amount).toString(16)}]};else if(req.method==="eth_blockNumber")result="0x10b";else if(req.method==="eth_getBlockByNumber")result={timestamp:"0x"+Math.floor(Date.now()/1000).toString(16),hash:"0x"+"d".repeat(64)};else result=null;if(req.method in rpcResultOverride)result=rpcResultOverride[req.method];return new Response(JSON.stringify({jsonrpc:"2.0",id:1,result}));};try{const request=new Request("https://marketplace.test/api/crypto/confirm",{method:"POST",headers:{authorization:`Bearer ${token()}`,"content-type":"application/json"},body:JSON.stringify({purchaseId:"11111111-1111-4111-8111-111111111111",transactionHash,walletAddress})});return {response:await onRequestPost({request,env:{DB,GOOGLE_CLIENT_ID:clientId,BSC_CHECKOUT_ENABLED:checkoutEnabled,BSC_LIVE_PAYMENTS_APPROVED:livePaymentsApproved}}),DB};}finally{globalThis.fetch=originalFetch;}}
test("persists the submitted transaction and sender before waiting for the receipt",async()=>{
  const {response,DB}=await call({rpcResultOverride:{eth_getTransactionReceipt:null}});
  assert.equal(response.status,202,JSON.stringify(await response.clone().json()));
  assert.equal((await response.json()).status,"confirming");
  assert.equal(DB.updates.length,1);
  assert.match(DB.updates[0].sql,/sender_wallet_address/);
  assert.equal(DB.updates[0].args[0],txHash);
  assert.equal(DB.updates[0].args[1],buyer);
});
test("does not allow a different transaction hash to replace a submitted one",async()=>{
  const {response,DB}=await call({storedTransactionHash:"0x"+"f".repeat(64),storedSenderAddress:buyer});
  assert.equal(response.status,409);
  assert.equal(DB.updates.length,0);
});
test("does not allow confirmation from a different wallet than the persisted sender",async()=>{
  const {response,DB}=await call({storedTransactionHash:txHash,storedSenderAddress:"0x"+"e".repeat(40)});
  assert.equal(response.status,409);
  assert.equal(DB.updates.length,0);
});
test("confirms exact BSC BEP-20 transfer after 12 confirmations and updates records",async()=>{const {response,DB}=await call();assert.equal(response.status,200,JSON.stringify(await response.clone().json()));assert.equal((await response.json()).status,"paid");assert.equal(DB.statements.filter(item=>item.sql.includes("INSERT INTO commission_ledger")).length,3);assert.equal(DB.statements.filter(item=>item.sql.includes("INSERT INTO wallet_ledger_entries")).length,6);assert.equal(DB.statements.filter(item=>item.sql.includes("INSERT INTO wallet_transactions")).length,3);assert.match(DB.statements[0].sql,/transaction_hash/);assert.match(DB.statements[1].sql,/status='paid'/);});
test("rejects a transfer with an incorrect amount",async()=>{const {response}=await call({rpcResultOverride:{eth_getTransactionReceipt:{transactionHash:txHash,status:"0x1",blockNumber:"0x100",logs:[{address:contract,topics:["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",topicAddress(buyer),topicAddress(recipient)],data:"0x01"}]}}});assert.equal(response.status,422);});
test("does not unlock before 12 confirmations",async()=>{const {response,DB}=await call({rpcResultOverride:{eth_blockNumber:"0x105"}});assert.equal(response.status,202,JSON.stringify(await response.clone().json()));assert.equal(DB.statements.length,0);});
test("rejects RPC configured for another chain",async()=>{const {response,DB}=await call({rpcResultOverride:{eth_chainId:"0x1"}});assert.equal(response.status,503);assert.equal(DB.statements.length,0);});

test("refuses payment confirmation unless the BNB feature flag is explicitly enabled",async()=>{const {response,DB}=await call({checkoutEnabled:"false"});assert.equal(response.status,503);assert.equal(DB.statements.length,0);const {response:missingFlag}=await call({checkoutEnabled:null});assert.equal(missingFlag.status,503);});

test("accepts a transaction mined before quote expiry even when 12 confirmations arrive later",async()=>{
  const expiresAt=new Date(Date.now()-30000).toISOString();
  const minedTimestamp="0x"+Math.floor((Date.now()-60000)/1000).toString(16);
  const {response,DB}=await call({expiresAt,rpcResultOverride:{eth_getBlockByNumber:{timestamp:minedTimestamp,hash:"0x"+"d".repeat(64)}}});
  assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
  assert.equal((await response.json()).status,"paid");
  assert.ok(DB.statements.some(item=>item.sql.includes("INSERT INTO commission_ledger")));
});

test("accepts an exact late transfer and marks it for audit instead of losing the payment",async()=>{
  const expiresAt=new Date(Date.now()-30000).toISOString();
  const {response,DB}=await call({expiresAt});
  assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
  const result=await response.json();
  assert.equal(result.status,"paid");
  assert.equal(result.latePayment,true);
  assert.ok(DB.statements.some(item=>item.sql.includes("INSERT INTO commission_ledger")));
});


test("BSC confirmation requires a second explicit live-payment approval gate",async()=>{
  const {response,DB}=await call({checkoutEnabled:"true",livePaymentsApproved:null});
  assert.equal(response.status,503);
  assert.equal(DB.statements.length,0);
  assert.equal(DB.updates.length,0);
});

test("bounds blockchain RPC JSON responses and cancels oversized streams", async () => {
  let cancelled = false;
  const oversizedBody = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(256 * 1024 + 1)); },
    cancel() { cancelled = true; }
  });
  const rpcSignals = [];
  const { response, DB } = await call({
    rpcSignals,
    rpcResponseOverride: {
      eth_chainId: () => ({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        body: oversizedBody
      })
    }
  });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
  assert.equal(cancelled, true);
  assert.equal(rpcSignals.length, 1);
  assert.ok(rpcSignals[0] instanceof AbortSignal);
});

test("rejects malformed JSON-RPC payloads without posting a purchase", async () => {
  const { response, DB } = await call({
    rpcResponseOverride: { eth_chainId: new Response("{not-json", { status: 200 }) }
  });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
});

test("rejects JSON-RPC responses with a mismatched request ID", async () => {
  const { response, DB } = await call({
    rpcResponseOverride: {
      eth_chainId: new Response(JSON.stringify({ jsonrpc: "2.0", id: 2, result: "0x38" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      })
    }
  });
  assert.equal(response.status, 503);
  assert.equal(DB.statements.length, 0);
});

test("refuses non-HTTPS or credential-bearing blockchain RPC endpoints", async () => {
  const DB = db();
  globalThis.fetch = async url => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs") {
      return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public,max-age=300" } });
    }
    throw new Error("RPC network request should not occur");
  };
  try {
    const request = new Request("https://marketplace.test/api/crypto/confirm", {
      method: "POST",
      headers: { authorization: "Bearer " + token(), "content-type": "application/json" },
      body: JSON.stringify({ purchaseId: "11111111-1111-4111-8111-111111111111", transactionHash: txHash, walletAddress: buyer })
    });
    const response = await onRequestPost({
      request,
      env: {
        DB,
        GOOGLE_CLIENT_ID: clientId,
        BSC_CHECKOUT_ENABLED: "true",
        BSC_LIVE_PAYMENTS_APPROVED: "true",
        BSC_RPC_URL: "http://user:pass@localhost:8545"
      }
    });
    assert.equal(response.status, 503);
    assert.equal(DB.statements.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
