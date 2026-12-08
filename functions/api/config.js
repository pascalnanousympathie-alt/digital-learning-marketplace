// The OAuth client ID is public by design. Never expose server secrets here.
export async function onRequestGet({ env }) {
  const googleClientId = typeof env?.GOOGLE_CLIENT_ID === "string" ? env.GOOGLE_CLIENT_ID : "";
  const turnstileSiteKey = typeof env?.TURNSTILE_SITE_KEY === "string" ? env.TURNSTILE_SITE_KEY : "";
  return Response.json({ googleClientId, turnstileSiteKey }, {
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    }
  });
}
