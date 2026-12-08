import { papiSandboxEnabled } from "../_shared/papi.js";

// Client IDs and feature-state booleans are public by design. Never expose server secrets.
export async function onRequestGet({ env }) {
  const googleClientId = typeof env?.GOOGLE_CLIENT_ID === "string" ? env.GOOGLE_CLIENT_ID : "";
  const turnstileSiteKey = typeof env?.TURNSTILE_SITE_KEY === "string" ? env.TURNSTILE_SITE_KEY : "";
  const papiSandboxPaymentsEnabled = papiSandboxEnabled(env);
  const bscCheckoutEnabled = env?.BSC_CHECKOUT_ENABLED === "true" &&
    env?.BSC_LIVE_PAYMENTS_APPROVED === "true";
  return Response.json({
    googleClientId,
    turnstileSiteKey,
    papiSandboxPaymentsEnabled,
    bscCheckoutEnabled
  }, {
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    }
  });
}
