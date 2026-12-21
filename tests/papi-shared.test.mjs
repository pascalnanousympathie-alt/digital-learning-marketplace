import test from "node:test";
import assert from "node:assert/strict";
import {
  validPapiFee,verifyAnqaShop,
  createPapiPaymentLink,
  papiSandboxEnabled,
  PAPI_PROVIDERS,
  readPapiCallbackBody,
  readPapiPaymentLink,
  validatePapiSandboxStatus,
  verifyPapiSignature
} from "../functions/_shared/papi.js";
import { createHmac } from "node:crypto";

const secret = "pwhsec_" + "a".repeat(64);
const env = {
  PAPI_SANDBOX_ONLY: "true",
  PAPI_SANDBOX_API_KEY: "sandbox-api-key-only-for-tests",
  PAPI_SANDBOX_SIGNING_SECRET: secret
};
const reference = "AN-11111111-1111-4111-8111-111111111111";
const publicBaseUrl = "https://preview.academie-numerique-preview.pages.dev";
const paymentLink = "https://payment-form.papi.mg/test-shop/payments/opaque-jwt";

function statusData(overrides = {}) {
  return {
    merchantPaymentReference: reference,
    notificationToken: "notification-token-123456",
    amount: 12000,
    currency: "MGA",
    isTestMode: true,
    linkStatus: "ACTIVE",
    paymentStatus: null,
    paymentMethod: null,
    paymentLink,
    linkExpirationDateTime: Date.now() + 60 * 60 * 1000,
    ...overrides
  };
}

test("Papi sandbox is disabled unless the separate sandbox app, key and signing secret exist", () => {
  assert.equal(papiSandboxEnabled(env), true);
  assert.equal(papiSandboxEnabled({ ...env, PAPI_SANDBOX_ONLY: "false" }), false);
  assert.equal(papiSandboxEnabled({ ...env, PAPI_SANDBOX_API_KEY: "short" }), false);
  assert.equal(papiSandboxEnabled({ ...env, PAPI_SANDBOX_SIGNING_SECRET: "not-a-secret" }), false);
  assert.equal(papiSandboxEnabled({ ...env, PAPI_SANDBOX_SIGNING_SECRET: "pwhsec_" + "A".repeat(64) }), false);
  assert.equal(papiSandboxEnabled({}), false);
});

test("Papi provider allow-list is limited to Hosted Checkout methods", () => {
  assert.deepEqual([...PAPI_PROVIDERS].sort(), ["AIRTEL_MONEY", "BRED", "MVOLA", "ORANGE_MONEY"]);
});

test("Papi payment-link creation uses fixed HTTPS API, exact Token header and no isTestMode flag", async () => {
  let captured;
  const response = await createPapiPaymentLink(env, {
    amount: 12000,
    reference,
    clientName: "Client Test",
    description: "Académie Numérique — Formation",
    provider: "MVOLA", publicBaseUrl
  }, async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify({
      data: {
        amount: 12000,
        currency: "MGA",
        paymentReference: reference,
        paymentLink,
        notificationToken: "notification-token-123456"
      }
    }), { status: 200, headers: { "content-type": "application/json" } });
  });
  assert.equal(captured.url, "https://app.papi.mg/engine/api/payment-links");
  assert.equal(captured.options.method, "POST");
  assert.equal(captured.options.redirect, "manual");
  assert.equal(captured.options.headers.Token, env.PAPI_SANDBOX_API_KEY);
  const body = JSON.parse(captured.options.body);
  assert.equal(body.amount, 12000);
  assert.equal(body.currency, "MGA");
  assert.equal(body.provider, "MVOLA");
  assert.equal(body.validDuration, 1);
  assert.equal("isTestMode" in response, false);
  assert.equal(body.reference, reference);
  assert.equal(body.notificationUrl, "https://preview.academie-numerique-preview.pages.dev/api/webhooks/papi");
  assert.equal(body.successUrl, "https://preview.academie-numerique-preview.pages.dev/?payment=papi-success");
  assert.equal(body.failureUrl, "https://preview.academie-numerique-preview.pages.dev/?payment=papi-failure");
  assert.equal(Object.hasOwn(body, "isTestMode"), false);
  assert.equal(response.paymentLink, paymentLink);
});

test("Papi create response does not claim environment mode; the GET read-back provides that proof", async () => {
  const response = await createPapiPaymentLink(env, {
    amount: 12000, reference, clientName: "Client", description: "Order", provider: "MVOLA", publicBaseUrl
  }, async () => new Response(JSON.stringify({
    data: {
      amount: 12000, currency: "MGA",
      paymentReference: reference, paymentLink, notificationToken: "notification-token-123456"
    }
  }), { status: 200 }));
  assert.equal(response.paymentLink, paymentLink);
  assert.equal("isTestMode" in response, false);
});

test("Papi callback and return URLs accept stable and exact PR Preview origins only", async () => {
  for (const allowed of [
    publicBaseUrl,
    "https://feat-papi-sandbox-hosted-che.academie-numerique-preview.pages.dev",
    "https://scan-mainline-preview.academie-numerique-preview.pages.dev",
    "https://1234abcd.academie-numerique-preview.pages.dev"
  ]) {
    let requestBody;
    await createPapiPaymentLink(env, {
      amount: 12000, reference, clientName: "Client", description: "Order",
      provider: "MVOLA", publicBaseUrl: allowed
    }, async (url, options) => {
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({ data: {
        amount: 12000, currency: "MGA", paymentReference: reference,
        paymentLink, notificationToken: "notification-token-123456"
      }}), { status: 200 });
    });
    const expectedOrigin = new URL(allowed).origin;
    assert.equal(requestBody.notificationUrl, expectedOrigin + "/api/webhooks/papi");
    assert.equal(requestBody.successUrl, expectedOrigin + "/?payment=papi-success");
    assert.equal(requestBody.failureUrl, expectedOrigin + "/?payment=papi-failure");
  }
  await assert.rejects(createPapiPaymentLink(env, {
    amount: 12000, reference, clientName: "Client", description: "Order",
    provider: "MVOLA", publicBaseUrl: "https://evil.example"
  }, async () => { throw new Error("must not call Papi"); }), /papi_public_base_url_invalid/);
  await assert.rejects(createPapiPaymentLink(env, {
    amount: 12000, reference, clientName: "Client", description: "Order",
    provider: "MVOLA", publicBaseUrl: "http://preview.academie-numerique-preview.pages.dev"
  }, async () => { throw new Error("must not call Papi"); }), /papi_public_base_url_invalid/);
  await assert.rejects(createPapiPaymentLink(env, {
    amount: 12000, reference, clientName: "Client", description: "Order",
    provider: "MVOLA", publicBaseUrl: "https://preview.academie-numerique-preview.pages.dev/attacker-path"
  }, async () => { throw new Error("must not call Papi"); }), /papi_public_base_url_invalid/);
});

test("Papi payment link creation rejects invalid amounts, providers and untrusted URL hosts", async () => {
  await assert.rejects(createPapiPaymentLink(env, {
    amount: 299, reference, clientName: "Client", description: "Order", provider: "MVOLA", publicBaseUrl
  }, async () => { throw new Error("must not call Papi"); }), /papi_checkout_fields_invalid/);
  await assert.rejects(createPapiPaymentLink(env, {
    amount: 300, reference, clientName: "Client", description: "Order", provider: "UNLISTED", publicBaseUrl
  }, async () => { throw new Error("must not call Papi"); }), /papi_checkout_fields_invalid/);
  await assert.rejects(createPapiPaymentLink(env, {
    amount: 300, reference, clientName: "Client", description: "Order", provider: "MVOLA", publicBaseUrl
  }, async () => new Response(JSON.stringify({
    data: {
      amount: 300, currency: "MGA", isTestMode: true, paymentReference: reference,
      paymentLink: "https://evil.example/pay", notificationToken: "token"
    }
  }), { status: 200 })), /papi_payment_url_invalid/);
});

test("Papi status read-back uses the fixed endpoint and returns explicit sandbox state", async () => {
  let call;
  const data = statusData();
  const response = await readPapiPaymentLink(env, reference, async (url, options) => {
    call = { url, options };
    return new Response(JSON.stringify({ data }), { status: 200 });
  });
  assert.equal(call.url, "https://app.papi.mg/engine/api/payment-links/" + encodeURIComponent(reference));
  assert.equal(call.options.method, "GET");
  assert.equal(response.isTestMode, true);
  assert.equal(validatePapiSandboxStatus(response, {
    merchant_reference: reference,
    notification_token: "notification-token-123456",
    amount_mga: 12000,
    provider: "MVOLA"
  }), true);
});

test("Papi status read-back rejects malformed references, non-JSON and oversized responses", async () => {
  await assert.rejects(readPapiPaymentLink(env, "not-a-reference", async () => {
    throw new Error("must not call Papi");
  }), /papi_reference_invalid/);
  await assert.rejects(readPapiPaymentLink(env, reference, async () =>
    new Response("not-json", { status: 200 })), /papi_response_invalid_json/);
  await assert.rejects(readPapiPaymentLink(env, reference, async () =>
    new Response("x".repeat(17000), { status: 200 })), /papi_response_too_large/);
});

test("Papi link status rejects a production shop even if all other fields match", () => {
  const attempt = {
    merchant_reference: reference,
    notification_token: "notification-token-123456",
    amount_mga: 12000,
    provider: "MVOLA"
  };
  assert.equal(validatePapiSandboxStatus(statusData({ isTestMode: false }), attempt), false);
  assert.equal(validatePapiSandboxStatus(statusData({ linkStatus: "PAID", paymentStatus: "PENDING" }), attempt), false);
  assert.equal(validatePapiSandboxStatus(statusData({ amount: 12001 }), attempt), false);
  assert.equal(validatePapiSandboxStatus(statusData({ notificationToken: "other-token" }), attempt), false);
  assert.equal(validatePapiSandboxStatus(statusData({ merchantPaymentReference: "AN-22222222-2222-4222-8222-222222222222" }), attempt), false);
  assert.equal(validatePapiSandboxStatus(statusData({ linkStatus: "PAID", paymentStatus: "SUCCESS" }), attempt), true);
});

test("Papi official callback HMAC test vector matches the documented digest", async () => {
  const vectorSecret = "pwhsec_5f1c2b7e9a0d4c3b8e6f1a2d9c7b4e0f3a6d8c1b5e9f2a7d4c0b3e6f9a1d8c2b";
  const timestamp = 1757750400;
  const raw = '{"paymentReference":"PAPI-TEST-0001","paymentStatus":"SUCCESS","amount":150000}';
  const bytes = new TextEncoder().encode(raw);
  const signature = "t=1757750400,v1=66c446f11f07c733a8ded2580681d7e0430cc490637479178506fd2a66595d53";
  assert.equal(await verifyPapiSignature(bytes, signature, vectorSecret, timestamp), true);
  assert.equal(await verifyPapiSignature(bytes, signature, vectorSecret, timestamp + 301), false);
});

test("Papi callback signature matches raw bytes, is constant-time checked and expires after five minutes", async () => {
  const rawBody = new TextEncoder().encode(JSON.stringify({ paymentStatus: "SUCCESS", amount: 12000 }));
  const timestamp = 1800000000;
  const digest = createHmac("sha256", secret).update(String(timestamp) + ".").update(rawBody).digest("hex");
  const header = `t=${timestamp},v1=${digest}`;
  assert.equal(await verifyPapiSignature(rawBody, header, secret, timestamp), true);
  assert.equal(await verifyPapiSignature(rawBody, header, secret, timestamp + 301), false);
  assert.equal(await verifyPapiSignature(rawBody, header, secret.replace("a", "b"), timestamp), false);
  assert.equal(await verifyPapiSignature(rawBody, "v1=" + digest, secret, timestamp), false);
  assert.equal(await verifyPapiSignature(rawBody, `t=${timestamp},v1=${"0".repeat(64)}`, secret, timestamp), false);
});

test("Papi callback body reader enforces the streamed 8 KiB bound", async () => {
  const small = new Request("https://marketplace.test/api/webhooks/papi", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ paymentStatus: "PENDING" })
  });
  const bytes = await readPapiCallbackBody(small);
  assert.equal(JSON.parse(new TextDecoder().decode(bytes)).paymentStatus, "PENDING");

  const large = new Request("https://marketplace.test/api/webhooks/papi", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "x".repeat(9000)
  });
  await assert.rejects(readPapiCallbackBody(large), /papi_response_too_large/);
});

test("Papi requires explicit integer fees within the amount paid", () => {
  for (const fee of [0, 380, 10000]) assert.equal(validPapiFee(fee, 10000), true);
  for (const fee of [undefined, null, "", "0", false, [], -1, 1.1, 10001, NaN]) {
    assert.equal(validPapiFee(fee, 10000), false);
  }
});

test("ANQA sandbox checkout pins Candidate origin, shop, payment form and provider", async () => {
  const origin = "https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev";
  const scoped = { ...env, ACADEMIE_RUNTIME_MODE: "candidate-papi-sandbox-v4", PAPI_SANDBOX_SHOP_CODE: "ANQA" };
  const input = { amount: 10000, reference, clientName: "Test", description: "QA",
    provider: "MVOLA", publicBaseUrl: origin };
  let calls = 0;
  const send = link => async (url, options) => {
    calls++;
    if (options.method==="GET") {
      assert.equal(url,"https://app.papi.mg/engine/api/payment-links/ANQA-20261213-01");
      return Response.json({data:{merchantPaymentReference:"ANQA-20261213-01",isTestMode:true,
        paymentLink:"https://payment-form.papi.mg/ANQA/payments/canary",amount:10000,currency:"MGA",
        linkStatus:"PAID",paymentStatus:"SUCCESS",paymentMethod:"MVOLA"}});
    }
    const body = JSON.parse(options.body);
    assert.equal(body.notificationUrl, origin + "/api/webhooks/papi");
    assert.equal(body.successUrl, origin + "/?payment=papi-success");
    assert.equal(body.failureUrl, origin + "/?payment=papi-failure");
    return Response.json({ data: { amount: 10000, currency: "MGA",
      paymentReference: reference, notificationToken: "synthetic-test-token", paymentLink: link } });
  };
  const valid = "https://payment-form.papi.mg/ANQA/payments/test";
  for (const [config, fields] of [
    [env, {}], [scoped, { publicBaseUrl }], [scoped, { provider: "BRED" }],
    [scoped, { publicBaseUrl: origin + ".invalid" }],
    [{ ...scoped, PAPI_SANDBOX_SHOP_CODE: "OTHER" }, {}],
    [{ ...scoped, ACADEMIE_RUNTIME_MODE: "candidate-storage-v3" }, {}]
  ]) {
    await assert.rejects(createPapiPaymentLink(config, { ...input, ...fields }, send(valid)));
  }
  assert.equal(calls, 0);
  assert.equal((await createPapiPaymentLink(scoped, input, send(valid))).paymentLink, valid);
  const lower = valid.replace("/ANQA/", "/anqa/");
  assert.equal((await createPapiPaymentLink(scoped, input, send(lower))).paymentLink, lower);
  for (const link of [paymentLink, valid.replace("ANQA", "ANQA2"), lower.replace("anqa","anqa2"),
    lower.replace("anqa","AnQa"), lower.replace("payments","Payments"),
    valid.replace(".mg/", ".mg:8443/"), valid + "?ref=wrong"]) {
    await assert.rejects(createPapiPaymentLink(scoped, input, send(link)), /papi_payment_url_invalid/);
  }
});

test("ANQA status requires a sandbox read-back for the same shop", async () => {
  const config = { ...env, ACADEMIE_RUNTIME_MODE: "candidate-papi-sandbox-v4", PAPI_SANDBOX_SHOP_CODE: "ANQA" };
  const link = "https://payment-form.papi.mg/ANQA/payments/test";
  const read = changes => readPapiPaymentLink(config, reference, async () =>
    Response.json({ data: statusData({ paymentLink: link, ...changes }) }));
  assert.equal((await read({})).paymentLink, link);
  for (const changes of [{ paymentLink }, { isTestMode: false }, { paymentMethod: "BRED" }]) {
    await assert.rejects(read(changes), /papi_status_response_invalid/);
  }
});

test("ANQA read-only receipt proof blocks provider POST with an unrelated, live or unverifiable key",async()=>{
  const scoped={...env,ACADEMIE_RUNTIME_MODE:"candidate-papi-sandbox-v4",PAPI_SANDBOX_SHOP_CODE:"ANQA"};
  const input={amount:10000,reference,clientName:"Test",description:"QA",provider:"MVOLA",
    publicBaseUrl:"https://fix-ops-agent-current-previe.academie-numerique-candidate.pages.dev"};
  const receipt={merchantPaymentReference:"ANQA-20261213-01",isTestMode:true,
    paymentLink:"https://payment-form.papi.mg/ANQA/payments/canary",amount:10000,currency:"MGA",
    linkStatus:"PAID",paymentStatus:"SUCCESS",paymentMethod:"MVOLA"};
  const apiReceipt={...receipt,paymentLink:"https://payment-form.papi.mg/anqa/payments/"+"x".repeat(184)};
  assert.equal((await verifyAnqaShop(scoped,async()=>Response.json({data:apiReceipt}))).sandboxVerified,true);
  const manual="https://payment-form.papi.mg/ANQA/payments/c/12345678-abcd-4321-8abc-0123456789ab";
  const proof=await verifyAnqaShop(scoped,async(url,options)=>{
    assert.equal(url,"https://app.papi.mg/engine/api/payment-links/ANQA-20261213-01");
    assert.equal(options.method,"GET");
    assert.equal(options.redirect,"manual");
    assert.equal(options.body,undefined);
    return Response.json({data:{...receipt,paymentLink:manual}});
  });
  assert.equal(proof.shopVerified,true);
  assert.equal(proof.checkoutPerformed,false);
  const malformed=[manual+"?redirect=other",manual+"#fragment",manual+"/extra",manual.replace("/ANQA/","/OTHER/"),
    manual.replace("/c/","/x/"),manual.replace("/c/","/c/../"),manual.slice(0,-1)];
  for(const bad of [...malformed.map(paymentLink=>({paymentLink})),{amount:[10000]},{isTestMode:false},{paymentLink:"https://payment-form.papi.mg/OTHER/payments/canary"},
    {merchantPaymentReference:"other"},{amount:9999},{paymentStatus:"PENDING"},{paymentMethod:"BRED"}]){
    let calls=0;
    await assert.rejects(createPapiPaymentLink(scoped,input,async(url,options)=>{
      calls++;assert.equal(options.method,"GET");return Response.json({data:{...receipt,...bad}});
    }),/papi_anqa_shop_unverified/);
    assert.equal(calls,1);
  }
  let calls=0;
  await assert.rejects(createPapiPaymentLink(scoped,input,async(_,options)=>{
    calls++;assert.equal(options.method,"GET");return Response.json({error:{}},{status:404});
  }),/papi_upstream_http_404/);
  assert.equal(calls,1);
  const result=await verifyAnqaShop(scoped,async(_,options)=>{
    assert.equal(options.method,"GET");return Response.json({data:receipt});
  });
  assert.deepEqual(result,{shopVerified:true,sandboxVerified:true,referenceVerified:true,
    signingSecretFormatVerified:true,signingSecretVerified:false,checkoutPerformed:false});
});

test("Papi refuses all redirect responses before consuming a body or issuing another request", async () => {
  for (const variant of [
    ...[300,301,302,303,304,305,306,307,308,399].map(status => ({status})),
    {status:200,redirected:true}, {status:0,type:"opaqueredirect"}
  ]) {
    let calls=0, cancelled=false;
    await assert.rejects(readPapiPaymentLink(env,reference,async (_,init)=>{
      calls++;
      assert.equal(init.redirect,"manual");
      return {...variant,body:{cancel(){cancelled=true;}}};
    }), {message:"papi_redirect_refused"});
    assert.equal(calls,1);
    assert.equal(cancelled,true);
  }
});

test("invalid merchant reference cannot reach the provider via creation or read-back", async () => {
  let calls = 0;
  const transport = () => { calls++; throw new Error("unexpected transport"); };
  const invalid = "AN-" + "a".repeat(36);
  await assert.rejects(readPapiPaymentLink(env,invalid,transport), /papi_reference_invalid/);
  await assert.rejects(createPapiPaymentLink(env,{
    amount:12000,reference:invalid,clientName:"Client",description:"Test",provider:"MVOLA",
    publicBaseUrl:"https://fixture.invalid"
  },transport), /papi_checkout_fields_invalid/);
  assert.equal(calls,0);
});

for (const amount of [[12000], "12000", "1.2e4"]) {
  test("Papi rejects coerced MGA in creation and read-back: " + JSON.stringify(amount), async () => {
    const data = statusData({ amount, paymentReference: reference });
    const fetchFixture = async () => Response.json({ data });
    await assert.rejects(createPapiPaymentLink(env, {
      amount: 12000, reference, clientName: "Client", description: "Order", provider: "MVOLA", publicBaseUrl
    }, fetchFixture), /papi_create_response_invalid/);
    await assert.rejects(readPapiPaymentLink(env, reference, fetchFixture), /papi_status_response_invalid/);
    assert.equal(validatePapiSandboxStatus(data, {
      merchant_reference: reference, notification_token: data.notificationToken, amount_mga: 12000
    }), false);
  });
}

test("Papi signing-secret changeover accepts either valid signature and enforces the same replay window", async () => {
  const timestamp = 1800000000;
  const body = new TextEncoder().encode('{"amount":12000}');
  const sign = key => createHmac("sha256", key).update(timestamp + ".").update(body).digest("hex");
  const other = "pwhsec_" + "c".repeat(64);
  const header = "t=" + timestamp + ",v1=" + sign(other) + ",v1=" + sign(secret);
  assert.equal(await verifyPapiSignature(body, header, secret, timestamp), true);
  assert.equal(await verifyPapiSignature(body, header, other, timestamp), true);
  assert.equal(await verifyPapiSignature(body, header, secret, timestamp + 301), false);
  assert.equal(await verifyPapiSignature(body, header, secret, timestamp - 301), false);
  assert.equal(await verifyPapiSignature(body, header + ",v1=" + sign(secret), secret, timestamp), false);
  assert.equal(await verifyPapiSignature(body, header + ",t=" + timestamp, secret, timestamp), false);
  assert.equal(await verifyPapiSignature(body, header, "pwhsec_" + "d".repeat(64), timestamp), false);
  assert.equal(await verifyPapiSignature(body.slice(1), header, secret, timestamp), false);
});
