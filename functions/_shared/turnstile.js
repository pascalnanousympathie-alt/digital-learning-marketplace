import { candidateAuthMode } from "./candidate-workspace-mode.js";
export class TurnstileConfigurationError extends Error {}
export class TurnstileTokenError extends Error {}
export class TurnstileProviderError extends Error {}

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MAX_TOKEN_LENGTH = 2048;

function allowedHostname(hostname, allowed) {
  if (typeof hostname !== "string" || typeof allowed !== "string" || !allowed) return false;
  return hostname === allowed || hostname.endsWith("." + allowed);
}

export async function verifyTurnstile(request, env, { expectedAction, fetchImpl = globalThis.fetch } = {}) {
  const secret = env?.TURNSTILE_SECRET_KEY;
  if (typeof secret !== "string" || !secret) {
    throw new TurnstileConfigurationError("Turnstile secret is not configured.");
  }

  const token = request.headers.get("x-turnstile-token") || "";
  if (typeof token !== "string" || !token || token.length > MAX_TOKEN_LENGTH) {
    throw new TurnstileTokenError("Turnstile verification is required.");
  }

  let response;
  try {
    const body = new URLSearchParams({ secret, response: token });
    response = await fetchImpl(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });
  } catch {
    throw new TurnstileProviderError("Turnstile verification is unavailable.");
  }
  if (!response?.ok) throw new TurnstileProviderError("Turnstile verification is unavailable.");

  let result;
  try { result = await response.json(); }
  catch { throw new TurnstileProviderError("Turnstile response is invalid."); }

  const allowed = env.TURNSTILE_ALLOWED_HOSTNAME;
  let requestHostname = "";
  try { requestHostname = new URL(request.url).hostname; }
  catch { throw new TurnstileTokenError("Turnstile hostname is invalid."); }

  const hostnameMatches = candidateAuthMode(env)
    ? hostname => typeof allowed==="string" && !!allowed && hostname===allowed
    : hostname => allowedHostname(hostname, allowed);
  if (result?.success !== true
    || !hostnameMatches(requestHostname)
    || !hostnameMatches(result.hostname)
    || (expectedAction && result.action !== expectedAction)) {
    throw new TurnstileTokenError("Turnstile verification failed.");
  }
  return true;
}
