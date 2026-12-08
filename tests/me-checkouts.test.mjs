import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestGet } from "../functions/api/me/checkouts.js";

const clientId = "marketplace-resume-test.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "resume-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const input = encode({ alg:"RS256", typ:"JWT", kid:"resume-key" }) + "." + encode({
    iss:"https://accounts.google.com", aud:clientId, sub:"buyer-subject",
    email:"buyer@example.test", email_verified:true, iat:now, exp:now+3600
  });
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}

function makeDb() {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      const statement = {
        sql,args:[],
        bind(...args){this.args=args;return this;},
        async run(){return {meta:{changes:1}};},
        async first(){
          if(sql.includes("SELECT id, display_name AS displayName")) {
            return {id:"buyer-1",displayName:"Buyer",role:"member",kycStatus:"not_started"};
          }
          return null;
        },
        async all(){
          if (sql.includes("FROM crypto_payment_attempts")) {
            return {results:[{
              purchaseId:"11111111-1111-4111-8111-111111111111",
              productId:"22222222-2222-4222-8222-222222222222",
              title:"Formation Web",description:"Description publique",category:"Développement",
              priceMga:12000,chainId:56,tokenContract:"0x55d398326f99059fF775485246999027B3197955",
              tokenSymbol:"BSC-USD",tokenDecimals:18,amountUSDT:"2.4",
              recipient:"0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",status:"pending",
              transactionHash:"0x"+"c".repeat(64),senderAddress:"0x"+"a".repeat(40),
              expiresAt:"2026-12-03T05:00:00.000Z",createdAt:"2026-12-02T00:00:00.000Z"
            }]};
          }
          if (sql.includes("FROM papi_payment_attempts")) return {results:[]};
          return {results:[]};
        }
      };
      queries.push(statement);
      return statement;
    }
  };
}

test("member can recover only safe pending checkout fields after re-authentication", async () => {
  const DB = makeDb();
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({keys:[jwk]}), {headers:{"cache-control":"public, max-age=300"}});
  };
  try {
    const request = new Request("https://marketplace.test/api/me/checkouts", {
      headers:{authorization:"Bearer "+token()}
    });
    const response = await onRequestGet({request,env:{DB,GOOGLE_CLIENT_ID:clientId}});
    assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
    const body=await response.json();
    assert.equal(body.items.length,1);
    assert.equal(body.items[0].purchaseId,"11111111-1111-4111-8111-111111111111");
    assert.equal(body.items[0].transactionHash,"0x"+"c".repeat(64));
    assert.equal(body.items[0].senderAddress,"0x"+"a".repeat(40));
    assert.equal("expectedAmountUnits" in body.items[0],false);
    assert.equal("idempotencyKey" in body.items[0],false);
    assert.match(DB.queries[2].sql,/c\.buyer_user_id = \?/);
    assert.equal(DB.queries[2].args[0],"buyer-1");
  } finally {
    globalThis.fetch=originalFetch;
  }
});

test("pending checkout recovery requires Google authentication", async () => {
  const response=await onRequestGet({
    request:new Request("https://marketplace.test/api/me/checkouts"),
    env:{DB:makeDb(),GOOGLE_CLIENT_ID:clientId}
  });
  assert.equal(response.status,401);
});
