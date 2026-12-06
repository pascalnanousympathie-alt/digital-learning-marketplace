const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const CLOCK_SKEW_SECONDS = 30;
let cachedGoogleKeys = null;
let cachedGoogleKeysUntil = 0;

export class AuthTokenError extends Error {}
export class AuthConfigurationError extends Error {}
export class AuthProviderUnavailableError extends Error {}

function decodeBase64Url(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonSegment(segment) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(segment)));
}

async function loadGoogleKeys(fetchImpl) {
  const useRuntimeCache = fetchImpl === globalThis.fetch;
  if (useRuntimeCache && cachedGoogleKeys && Date.now() < cachedGoogleKeysUntil) {
    return cachedGoogleKeys;
  }

  let response;
  try {
    response = await fetchImpl(GOOGLE_CERTS_URL, {
      headers: { Accept: "application/json" }
    });
  } catch {
    throw new AuthProviderUnavailableError("Google signing keys are unavailable.");
  }
  if (!response.ok) {
    throw new AuthProviderUnavailableError("Google signing keys could not be loaded.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new AuthProviderUnavailableError("Google signing keys response is invalid.");
  }
  if (!Array.isArray(payload?.keys) || payload.keys.length === 0) {
    throw new AuthProviderUnavailableError("Google signing keys response is empty.");
  }

  if (useRuntimeCache) {
    const cacheControl = response.headers.get("cache-control") || "";
    const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1] || 300);
    const ttlSeconds = Math.min(3600, Math.max(60, maxAge));
    cachedGoogleKeys = payload.keys;
    cachedGoogleKeysUntil = Date.now() + ttlSeconds * 1000;
  }
  return payload.keys;
}

export async function verifyGoogleIdToken(token, {
  clientId,
  fetchImpl = globalThis.fetch,
  now = Date.now()
} = {}) {
  if (!clientId || typeof clientId !== "string") {
    throw new AuthConfigurationError("Google OAuth client ID is not configured.");
  }
  if (typeof token !== "string" || token.length > 8192) {
    throw new AuthTokenError("Invalid identity token.");
  }

  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => !part)) {
    throw new AuthTokenError("Malformed identity token.");
  }

  let header;
  let claims;
  let signature;
  try {
    header = decodeJsonSegment(parts[0]);
    claims = decodeJsonSegment(parts[1]);
    signature = decodeBase64Url(parts[2]);
  } catch {
    throw new AuthTokenError("Malformed identity token.");
  }

  if (header?.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new AuthTokenError("Unsupported identity token.");
  }

  const nowSeconds = Math.floor(now / 1000);
  const issuedAt = Number(claims.iat);
  const expiresAt = Number(claims.exp);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const validIssuer = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";

  // This marketplace trusts only its own Web client ID. Reject extra audiences
  // rather than accepting an ID token also issued to an untrusted client.
  const audienceMatchesClient = audiences.length === 1 && audiences[0] === clientId;

  if (!validIssuer
    || !audienceMatchesClient
    || (claims.azp !== undefined && claims.azp !== clientId)
    || typeof claims.sub !== "string"
    || claims.sub.length < 1
    || claims.sub.length > 255
    || !Number.isFinite(issuedAt)
    || !Number.isFinite(expiresAt)
    || issuedAt > nowSeconds + CLOCK_SKEW_SECONDS
    || issuedAt < nowSeconds - 3700
    || expiresAt <= nowSeconds - CLOCK_SKEW_SECONDS
    || expiresAt <= issuedAt
    || expiresAt - issuedAt > 3900
    || claims.email_verified !== true) {
    throw new AuthTokenError("Identity token claims are invalid.");
  }

  const keys = await loadGoogleKeys(fetchImpl);
  const jwk = keys.find((key) => key.kid === header.kid && key.kty === "RSA" && (!key.use || key.use === "sig"));
  if (!jwk) {
    throw new AuthTokenError("Identity token signing key is not recognized.");
  }

  let validSignature = false;
  try {
    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
    validSignature = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      signature,
      new TextEncoder().encode(parts[0] + "." + parts[1])
    );
  } catch {
    throw new AuthProviderUnavailableError("Google signing key could not be verified.");
  }

  if (!validSignature) {
    throw new AuthTokenError("Identity token signature is invalid.");
  }

  return {
    sub: claims.sub,
    email: typeof claims.email === "string" ? claims.email.slice(0, 254) : null,
    name: typeof claims.name === "string" ? claims.name.trim().slice(0, 80) : ""
  };
}
