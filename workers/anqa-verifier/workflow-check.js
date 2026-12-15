import {createVerifier,safeAnqaDiagnostic} from "./index.js";

export const purpose = "verify-anqa-sandbox";
const denied = (eventAccepted=false, stepCompleted=false, diagnostic) => ({ok:false,
  signingSecretVerified:false, checkoutPerformed:false, eventAccepted, stepCompleted,
  ...(stepCompleted ? {diagnostic:safeAnqaDiagnostic(diagnostic)} : {})});
const verified = () => ({ok:true, shopVerified:true, sandboxVerified:true,
  referenceVerified:true, signingSecretFormatVerified:true,
  signingSecretVerified:false, checkoutPerformed:false});

// The authenticated Cloudflare management API is the proposed caller.
// Enforce a fixed operation and one canonical UTC-daily instance ID.
// Operators must not restart an existing instance or send secret parameters.
export function approvedEvent(event) {
  const payload = event?.payload, stamp = event?.timestamp;
  // REST creation stores the canonical JSON string; the binding API can pass an object.
  // Accept only the exact fixed string, never arbitrary JSON or additional parameters.
  const p = payload === JSON.stringify({purpose}) ? {purpose} : payload;
  if (event?.schedule != null || !p || typeof p !== "object" || Array.isArray(p) ||
      Object.keys(p).length !== 1 || p.purpose !== purpose ||
      !(stamp instanceof Date) || !Number.isFinite(stamp.getTime())) return false;
  const day = stamp.toISOString().slice(0,10).replaceAll("-", "");
  return event.instanceId === "anqa-verify-" + day;
}

export function denyHttp() {
  return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
}

export async function runManagedVerification(event, step, env, fetchImpl=fetch) {
  let eventAccepted = false, stepCompleted = false;
  try {
    eventAccepted = approvedEvent(event);
    if (!eventAccepted || typeof step?.do !== "function") return denied(eventAccepted, false);
    const out = await step.do("read-only-anqa-sandbox-receipt", {
      retries:{limit:0,delay:"1 second",backoff:"constant"}, timeout:"20 seconds"
    }, async () => {
      const r = await createVerifier(fetchImpl,{diagnostics:true}).fetch(
        new Request("https://anqa-verifier.internal/verify"), env);
      const data = await r.json();
      if (r.status !== 200 || data.ok !== true || data.shopVerified !== true ||
          data.sandboxVerified !== true || data.referenceVerified !== true ||
          data.signingSecretFormatVerified !== true ||
          data.signingSecretVerified !== false || data.checkoutPerformed !== false)
        return denied(true, true, data.ok===false ? data.diagnostic : undefined);
      return verified();
    });
    stepCompleted = true;
    // Reconstruct allowlisted booleans again at the instance output boundary.
    if (out?.ok === true && out.shopVerified === true && out.sandboxVerified === true &&
        out.referenceVerified === true && out.signingSecretFormatVerified === true &&
        out.signingSecretVerified === false && out.checkoutPerformed === false)
      return verified();
    return denied(eventAccepted, stepCompleted, out?.ok===false ? out.diagnostic : undefined);
  } catch {
    return denied(eventAccepted, stepCompleted);
  }
}
