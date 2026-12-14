import { candidateAuthMode } from "../_shared/candidate-workspace-mode.js";
import { papiSandboxEnabled } from "../_shared/papi.js";
import { verifiedResumeEnabled } from "../_shared/verified-multipart.js";
import { coverUploadReady } from "../_shared/product-cover.js";
import { sellerPlanReady } from "../_shared/seller-plan.js";
import { sellerWorkspaceReady } from "../_shared/seller-workspace.js";

// Client IDs and feature-state booleans are public by design. Never expose server secrets.
export async function onRequestGet({ env }) {
  const googleClientId = typeof env?.GOOGLE_CLIENT_ID === "string" ? env.GOOGLE_CLIENT_ID : "";
  const turnstileSiteKey = typeof env?.TURNSTILE_SITE_KEY === "string" ? env.TURNSTILE_SITE_KEY : "";
  const papiSandboxPaymentsEnabled = papiSandboxEnabled(env);
  const bscCheckoutEnabled = env?.BSC_CHECKOUT_ENABLED === "true" &&
    env?.BSC_LIVE_PAYMENTS_APPROVED === "true";
  // Do not advertise the optional protocol on an unmigrated Preview.
  let verifiedMultipartResumeEnabled = false;
  if (verifiedResumeEnabled(env) && env?.DB) {
    try {
      await env.DB.prepare("SELECT resume_manifest_json FROM media_multipart_uploads LIMIT 0").all();
      verifiedMultipartResumeEnabled = true;
    } catch { /* Remain disabled until the operator prepares the schema. */ }
  }
  return Response.json({
    googleClientId,
    turnstileSiteKey,
    papiSandboxPaymentsEnabled,
    bscCheckoutEnabled,
    verifiedMultipartResumeEnabled,
    productCoversEnabled: verifiedMultipartResumeEnabled && await coverUploadReady(env),
    sellerSubmissionPlanEnabled: verifiedMultipartResumeEnabled && await sellerPlanReady(env),
    sellerWorkspaceEnabled: await sellerWorkspaceReady(env),
    ...(candidateAuthMode(env)?{candidateMetadataOnly:true}:{})
  }, {
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    }
  });
}
