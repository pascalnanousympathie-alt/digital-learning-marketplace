import { candidateAuthMode, candidateFixtureMode, candidateConfigSafe, CANDIDATE_ORIGIN } from "./candidate-workspace-mode.js";
import {
  AuthConfigurationError,
  AuthProviderUnavailableError,
  AuthTokenError,
  verifyGoogleIdToken
} from "./google-auth.js";
import {
  TurnstileConfigurationError,
  TurnstileProviderError,
  TurnstileTokenError,
  verifyTurnstile
} from "./turnstile.js";

export async function authenticateRequest(request, env, { requireTurnstile = false, turnstileAction } = {}) {
  if (!env?.DB || !env?.GOOGLE_CLIENT_ID) {
    throw new AuthConfigurationError("Authentication services are not configured.");
  }

  const candidate=candidateAuthMode(env);
  if (candidate && (!candidateConfigSafe(env) || new URL(request.url).origin!==CANDIDATE_ORIGIN)) {
    throw new AuthConfigurationError("Candidate authentication is not configured.");
  }
  const fixtureMode=candidateFixtureMode(env);
  const candidateEnrollment=candidate && !fixtureMode && requireTurnstile && turnstileAction==="login" &&
    request.method==="GET" && new URL(request.url).pathname==="/api/me";
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    throw new AuthTokenError("Bearer identity token is required.");
  }

  const identity = await verifyGoogleIdToken(match[1], {
    clientId: env.GOOGLE_CLIENT_ID
  });
  if (requireTurnstile) {
    await verifyTurnstile(request, env, { expectedAction: turnstileAction });
  }

  const displayName = (identity.name || identity.email || "Member").trim().slice(0, 80);

  // Create only a member account. Existing database roles are never taken from the token.
  // In the isolated candidate, only the challenged /api/me login may
  // enroll an account. A direct call to a private endpoint cannot register.
  if (!candidate || candidateEnrollment) {
    await env.DB.prepare(`
      INSERT INTO users (id, auth_subject, display_name)
      VALUES (?, ?, ?)
      ON CONFLICT(auth_subject) DO NOTHING
    `).bind(crypto.randomUUID(), identity.sub, displayName).run();
  }

  const user = await env.DB.prepare(`
    SELECT id, display_name AS displayName, role, kyc_status AS kycStatus
    FROM users
    WHERE auth_subject = ?
    LIMIT 1
  `).bind(identity.sub).first();

  if (!user) {
    if (candidate) throw new AuthTokenError("Candidate login required.");
    throw new Error("Authenticated user could not be loaded.");
  }
  // Existing QA fixture is the only account allowed to read/initialize the
  // workspace in v4. In particular /api/me cannot enroll or provision referral
  // codes for another account. Provider routes keep their own ownership checks.
  if (fixtureMode && (new URL(request.url).pathname==="/api/me" ||
      new URL(request.url).pathname.startsWith("/api/me/")) && user.id!==env.CANDIDATE_QA_USER_ID) {
    throw new AuthTokenError("Candidate fixture identity required.");
  }
  return user;
}

export function hasAnyRole(user, allowedRoles) {
  return Boolean(user && Array.isArray(allowedRoles) && allowedRoles.includes(user.role));
}

export function authErrorResponse(error) {
  if (error instanceof TurnstileTokenError) {
    return Response.json({ error: "Vérification anti-robot requise ou invalide." }, {
      status: 403,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
  if (error instanceof TurnstileConfigurationError || error instanceof TurnstileProviderError) {
    return Response.json({ error: "Service de vérification momentanément indisponible." }, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
  if (error instanceof AuthTokenError) {
    return Response.json({ error: "Authentification requise ou jeton invalide." }, {
      status: 401,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
  if (error instanceof AuthConfigurationError || error instanceof AuthProviderUnavailableError) {
    return Response.json({ error: "Service d'authentification momentanément indisponible ou non configuré." }, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }
  return Response.json({ error: "Erreur interne du serveur." }, {
    status: 500,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

export function forbiddenResponse() {
  return Response.json({ error: "Permission insuffisante." }, {
    status: 403,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
