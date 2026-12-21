import { ANQA_MODE, anqaCredentialsValid, CANDIDATE_ORIGIN } from "./candidate-workspace-mode.js";
const API_ORIGIN = "https://app.papi.mg";
const MAX_RESPONSE_BYTES = 16 * 1024;
const MAX_CALLBACK_BYTES = 8 * 1024;
const PROVIDERS = new Set(["MVOLA", "ORANGE_MONEY", "AIRTEL_MONEY", "BRED"]);
const encoder = new TextEncoder();

// Checkout builds AN- plus the UUID v4 from crypto.randomUUID().
export function validMerchantReference(value) {
  return typeof value === "string" &&
    /^AN-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function readBoundedBytes(stream, maxBytes, declaredLength = null) {
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength) || !Number.isSafeInteger(Number(declaredLength))) {
      try { await stream?.cancel(); } catch { /* Reject malformed lengths. */ }
      throw new Error("papi_response_length_invalid");
    }
    if (Number(declaredLength) > maxBytes) {
      try { await stream?.cancel(); } catch { /* Reject oversized input. */ }
      throw new Error("papi_response_too_large");
    }
  }
  if (!stream) return new Uint8Array();
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > maxBytes - total) {
        try { await reader.cancel(); } catch { /* Reject oversized input. */ }
        throw new Error("papi_response_too_large");
      }
      total += value.byteLength;
      chunks.push(value);
    }
  } catch (error) {
    if (String(error?.message || "").includes("papi_response_too_large")) throw error;
    throw new Error("papi_response_read_failed");
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readPapiCallbackBody(request) {
  const declared = request.headers.get("content-length");
  return readBoundedBytes(request.body, MAX_CALLBACK_BYTES, declared);
}

async function readJsonResponse(response) {
  const bytes = await readBoundedBytes(
    response.body,
    MAX_RESPONSE_BYTES,
    response.headers.get("content-length")
  );
  let value;
  try { value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch { throw new Error("papi_response_invalid_json"); }
  if (!response.ok) throw new Error("papi_upstream_http_" + response.status);
  return value;
}


function anqaLink(link) {
  return typeof link === "string" &&
    /^https:\/\/payment-form\.papi\.mg\/(?:ANQA|anqa)\/payments\/[A-Za-z0-9._~-]+$/.test(link) &&
    new URL(link).href === link;
}

export function allowedSandboxAttempt(env, attempt) {
  if (env?.ACADEMIE_RUNTIME_MODE !== ANQA_MODE) return true;
  return attempt?.productId === env.CANDIDATE_QA_PRODUCT_ID &&
    attempt.buyer_user_id === env.CANDIDATE_QA_USER_ID &&
    attempt.provider === "MVOLA" &&
    ((attempt.status === "initiating" && attempt.is_test_mode === 0 &&
      attempt.payment_link === null && attempt.notification_token === null) ||
     (attempt.is_test_mode === 1 && anqaLink(attempt.payment_link)));
}

export function papiSandboxEnabled(env) {
  if (env?.ACADEMIE_RUNTIME_MODE === ANQA_MODE) {
    return env.PAPI_SANDBOX_ONLY === "true" && anqaCredentialsValid(env);
  } else if (env?.PAPI_SANDBOX_SHOP_CODE !== undefined) return false;
  return env?.PAPI_SANDBOX_ONLY === "true" &&
    typeof env.PAPI_SANDBOX_API_KEY === "string" &&
    env.PAPI_SANDBOX_API_KEY.trim().length >= 16 &&
    typeof env.PAPI_SANDBOX_SIGNING_SECRET === "string" &&
    /^pwhsec_[a-f0-9]{64}$/.test(env.PAPI_SANDBOX_SIGNING_SECRET);
}

async function papiRequest(env, method, path, body, fetchImpl = fetch) {
  if (!papiSandboxEnabled(env)) throw new Error("papi_sandbox_not_configured");
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("..")) {
    throw new Error("papi_path_invalid");
  }
  const response = await fetchImpl(API_ORIGIN + "/engine/api" + path, {
    method,
    // workerd 2026-12-02 rejects redirect mode "error" before dispatch.
    // Never follow Location or forward the Token to another request.
    redirect: "manual",
    headers: {
      "Accept": "application/json",
      "Token": env.PAPI_SANDBOX_API_KEY,
      ...(body === undefined ? {} : { "Content-Type": "application/json" })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000)
  });
  if (response.redirected || response.type === "opaqueredirect" ||
      (response.status >= 300 && response.status < 400)) {
    try { await response.body?.cancel(); } catch { /* fail closed */ }
    throw new Error("papi_redirect_refused");
  }
  return readJsonResponse(response);
}

function normalizePapiPublicBaseUrl(value, env, provider) {
  if (env?.ACADEMIE_RUNTIME_MODE === ANQA_MODE) {
    if (value !== CANDIDATE_ORIGIN || provider !== "MVOLA") {
      throw new Error("papi_public_base_url_invalid");
    }
    return CANDIDATE_ORIGIN;
  }
  let url;
  try { url = new URL(value); }
  catch { throw new Error("papi_public_base_url_invalid"); }
  const host = url.hostname.toLowerCase();
  const allowedHost = host === "preview.academie-numerique-preview.pages.dev" ||
    host === "feat-papi-sandbox-hosted-che.academie-numerique-preview.pages.dev" ||
    host === "scan-mainline-preview.academie-numerique-preview.pages.dev" ||
    /^[a-f0-9]{8}\.academie-numerique-preview\.pages\.dev$/.test(host);
  if (url.protocol !== "https:" || !allowedHost ||
      url.username || url.password || url.port ||
      url.pathname !== "/" || url.search || url.hash) {
    throw new Error("papi_public_base_url_invalid");
  }
  return url.origin;
}
// Known historical ANQA Sandbox receipt, used only to establish the key's
// actual shop before any new provider POST. Never settle or import this receipt.
// Dashboard links use /c/<uuid>. Only the historical GET may accept this shape.
function anqaReceiptLink(link) {
  return anqaLink(link) || (typeof link === "string" &&
    /^https:\/\/payment-form\.papi\.mg\/ANQA\/payments\/c\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(link) &&
    new URL(link).href === link);
}

const ANQA_RECEIPT_REFERENCE="ANQA-20261213-01";
export function assertAnqaReceipt(payload) {
  const reference=ANQA_RECEIPT_REFERENCE;
  const data=payload?.data;
  if (!data || data.merchantPaymentReference!==reference || data.isTestMode!==true ||
      !anqaReceiptLink(data.paymentLink) || data.amount!==10000 || data.currency!=="MGA" ||
      data.linkStatus!=="PAID" || data.paymentStatus!=="SUCCESS" || data.paymentMethod!=="MVOLA") {
    throw new Error("papi_anqa_shop_unverified");
  }
}

export async function verifyAnqaShop(env, fetchImpl=fetch) {
  if (env?.ACADEMIE_RUNTIME_MODE!==ANQA_MODE || !papiSandboxEnabled(env)) {
    throw new Error("papi_anqa_credentials_unavailable");
  }
  const reference=ANQA_RECEIPT_REFERENCE;
  const payload=await papiRequest(env,"GET","/payment-links/"+reference,undefined,fetchImpl);
  assertAnqaReceipt(payload);
  return {shopVerified:true,sandboxVerified:true,referenceVerified:true,
    signingSecretFormatVerified:true,signingSecretVerified:false,checkoutPerformed:false};
}

export async function createPapiPaymentLink(env, {
  amount,
  reference,
  clientName,
  description,
  provider,
  publicBaseUrl
}, fetchImpl = fetch) {
  if (!Number.isSafeInteger(amount) || amount < 300 ||
      !validMerchantReference(reference) ||
      typeof clientName !== "string" || !clientName.trim() ||
      typeof description !== "string" || !description.trim() || description.length > 255 ||
      !PROVIDERS.has(provider)) {
    throw new Error("papi_checkout_fields_invalid");
  }
  const baseUrl = normalizePapiPublicBaseUrl(publicBaseUrl, env, provider);
  if (env.ACADEMIE_RUNTIME_MODE===ANQA_MODE) await verifyAnqaShop(env,fetchImpl);
  // Do not set isTestMode=true here: Papi documents that flag as a test label
  // which can still move real money. A dedicated sandbox shop/API key is required.
  const payload = await papiRequest(env, "POST", "/payment-links", {
    amount,
    currency: "MGA",
    displayCurrency: "MGA",
    reference,
    clientName: env.ACADEMIE_RUNTIME_MODE === ANQA_MODE ? "Test ANQA" : clientName.trim().slice(0, 100),
    description: env.ACADEMIE_RUNTIME_MODE === ANQA_MODE ? "Simulation ANQA" : description,
    notificationUrl: `${baseUrl}/api/webhooks/papi`,
    successUrl: `${baseUrl}/?payment=papi-success`,
    failureUrl: `${baseUrl}/?payment=papi-failure`,
    validDuration: 1,
    provider
  }, fetchImpl);
  const data = payload?.data;
  if (!data || data.paymentReference !== reference ||
      typeof data.paymentLink !== "string" ||
      typeof data.notificationToken !== "string" || !data.notificationToken ||
      Number(data.amount) !== amount || data.currency !== "MGA") {
    throw new Error("papi_create_response_invalid");
  }
  let url;
  try { url = new URL(data.paymentLink); } catch { throw new Error("papi_payment_url_invalid"); }
  if ((env.ACADEMIE_RUNTIME_MODE === ANQA_MODE && !anqaLink(data.paymentLink)) ||
      url.protocol !== "https:" || url.username || url.password || url.port ||
      !["payment-form.papi.mg", "pay.papi.mg", "link.papi.mg"].includes(url.hostname) ||
      url.search || url.hash) {
    throw new Error("papi_payment_url_invalid");
  }
  return data;
}

export async function readPapiPaymentLink(env, merchantReference, fetchImpl = fetch) {
  if (!validMerchantReference(merchantReference)) {
    throw new Error("papi_reference_invalid");
  }
  const payload = await papiRequest(
    env,
    "GET",
    "/payment-links/" + encodeURIComponent(merchantReference),
    undefined,
    fetchImpl
  );
  const data = payload?.data;
  if (env.ACADEMIE_RUNTIME_MODE === ANQA_MODE &&
      (!anqaLink(data?.paymentLink) || data.isTestMode !== true ||
       (data.paymentMethod != null && data.paymentMethod !== "MVOLA"))) {
    throw new Error("papi_status_response_invalid");
  }
  if (!data || data.merchantPaymentReference !== merchantReference ||
      !Number.isSafeInteger(Number(data.amount)) ||
      data.currency !== "MGA" ||
      typeof data.isTestMode !== "boolean") {
    throw new Error("papi_status_response_invalid");
  }
  return data;
}

export function verifyPapiSignature(rawBody, signatureHeader, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!(rawBody instanceof Uint8Array) ||
      typeof signatureHeader !== "string" ||
      typeof secret !== "string" ||
      !/^pwhsec_[a-f0-9]{64}$/.test(secret)) return false;
  const match = /^t=(\d{10}),v1=([a-f0-9]{64})$/.exec(signatureHeader.trim());
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (!Number.isSafeInteger(timestamp) || Math.abs(nowSeconds - timestamp) > 300) return false;
  const supplied = new Uint8Array(32);
  for (let index = 0; index < supplied.length; index++) {
    supplied[index] = Number.parseInt(match[2].slice(index * 2, index * 2 + 2), 16);
  }
  return crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  ).then(async key => {
    const timestampBytes = encoder.encode(match[1] + ".");
    const message = new Uint8Array(timestampBytes.length + rawBody.length);
    message.set(timestampBytes, 0);
    message.set(rawBody, timestampBytes.length);
    const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
    if (expected.length !== supplied.length) return false;
    let mismatch = 0;
    for (let index = 0; index < expected.length; index++) mismatch |= expected[index] ^ supplied[index];
    return mismatch === 0;
  }).catch(() => false);
}

// An omitted or malformed fee is not proof of a zero-fee payment.
export function validPapiFee(fee, amount) {
  return Number.isSafeInteger(fee) && fee >= 0 &&
    Number.isSafeInteger(amount) && amount > 0 && fee <= amount;
}

export function validatePapiSandboxStatus(data, attempt) {
  if (!data || !attempt ||
      data.isTestMode !== true ||
      data.merchantPaymentReference !== attempt.merchant_reference ||
      data.notificationToken !== attempt.notification_token ||
      Number(data.amount) !== Number(attempt.amount_mga) ||
      data.currency !== "MGA" ||
      !["ACTIVE", "PAID", "EXPIRED", "DISABLED"].includes(data.linkStatus) ||
      ![null, "PENDING", "SUCCESS", "FAILED"].includes(data.paymentStatus)) {
    return false;
  }
  if (attempt.provider && data.paymentMethod && data.paymentMethod !== attempt.provider) return false;
  if (data.linkStatus === "PAID" && data.paymentStatus !== "SUCCESS") return false;
  if (data.paymentStatus === "SUCCESS" && data.linkStatus !== "PAID") return false;
  return true;
}

export const PAPI_PROVIDERS = Object.freeze([...PROVIDERS]);
