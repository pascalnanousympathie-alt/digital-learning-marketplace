import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";
import { readBoundedJson } from "../../_shared/http.js";

const IDEMPOTENCY_KEY = /^[A-Za-z0-9._:-]{8,128}$/;
const ACTIVE_RESERVATIONS = "'pending','compliance_hold','approved'";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function configuredLimit(value, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= maximum ? number : null;
}

async function deterministicRequestId(userId, key) {
  const bytes = new Uint8Array(await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(userId + "\u0000" + key)
  )).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return hex.slice(0,8) + "-" + hex.slice(8,12) + "-" + hex.slice(12,16) + "-" + hex.slice(16,20) + "-" + hex.slice(20);
}

export async function onRequestGet({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }

  try {
    const result = await env.DB.prepare(`
      SELECT id, amount_minor AS amountMinor, currency, status,
        risk_reason AS riskReason, created_at AS createdAt
      FROM withdrawal_requests
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 50
    `).bind(user.id).all();
    const requestEnabled = Boolean(
      configuredLimit(env.WITHDRAWAL_DAILY_LIMIT_MGA) &&
      configuredLimit(env.WITHDRAWAL_MAX_REQUESTS_PER_DAY, 100)
    );
    return json({
      items: (result.results || []).map(row => ({
        id: row.id,
        amountMinor: Number(row.amountMinor),
        currency: row.currency,
        status: row.status,
        riskReason: row.riskReason,
        createdAt: row.createdAt
      })),
      requestEnabled,
      disabledReason: requestEnabled ? null : "Les demandes de retrait sont désactivées tant que les limites quotidiennes de sécurité ne sont pas configurées."
    });
  } catch {
    return json({ error: "Historique des retraits indisponible." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }

  if (!env?.DB || typeof env.DB.batch !== "function") {
    return json({ error: "Base de données indisponible." }, 503);
  }

  // Limits are operator-configured business controls. Do not invent defaults.
  const dailyLimit = configuredLimit(env.WITHDRAWAL_DAILY_LIMIT_MGA);
  const maxRequests = configuredLimit(env.WITHDRAWAL_MAX_REQUESTS_PER_DAY, 100);
  if (!dailyLimit || !maxRequests) {
    return json({ error: "Demandes de retrait désactivées: limites quotidiennes non configurées." }, 503);
  }

  const key = request.headers.get("idempotency-key") || "";
  if (!IDEMPOTENCY_KEY.test(key)) {
    return json({ error: "En-tête Idempotency-Key invalide ou absent." }, 400);
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ error: "Content-Type application/json requis." }, 415);
  }

  const parsed = await readBoundedJson(request, 2048);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(field => field !== "amountMinor" && field !== "currency") ||
      body.currency !== "MGA" || !Number.isSafeInteger(body.amountMinor) ||
      body.amountMinor <= 0 || body.amountMinor > dailyLimit) {
    return json({ error: "Montant ou devise de retrait invalide." }, 400);
  }

  const requestId = await deterministicRequestId(user.id, key);
  try {
    const existing = await env.DB.prepare(`
      SELECT id, amount_minor AS amountMinor, currency, status,
        risk_reason AS riskReason, created_at AS createdAt
      FROM withdrawal_requests
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `).bind(requestId, user.id).first();

    if (existing) {
      if (Number(existing.amountMinor) !== body.amountMinor || existing.currency !== "MGA") {
        return json({ error: "Cette clé d'idempotence est déjà liée à une autre demande." }, 409);
      }
      return json({ request: existing, reused: true }, 200);
    }

    const now = new Date().toISOString();
    const writes = await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO withdrawal_requests
          (id, user_id, amount_minor, currency, status, risk_reason)
        SELECT ?, u.id, ?, 'MGA', 'compliance_hold',
          CASE WHEN u.kyc_status != 'verified'
            THEN 'kyc_not_verified'
            ELSE 'manual_risk_review_required'
          END
        FROM users u
        JOIN wallet_accounts wa
          ON wa.user_id = u.id AND wa.currency = 'MGA' AND wa.status = 'active'
        WHERE u.id = ?
          AND COALESCE((
            SELECT SUM(CASE WHEN e.direction = 'credit'
              THEN e.amount_minor ELSE -e.amount_minor END)
            FROM wallet_ledger_entries e
            JOIN wallet_transactions wt
              ON wt.id = e.transaction_id
              AND wt.status = 'posted'
              AND wt.currency = e.currency
            WHERE e.account_id = wa.id AND e.currency = 'MGA'
          ), 0)
          - COALESCE((
            SELECT SUM(amount_minor) FROM withdrawal_requests
            WHERE user_id = u.id AND currency = 'MGA'
              AND status IN (${ACTIVE_RESERVATIONS})
          ), 0) >= ?
          AND (
            SELECT COUNT(*) FROM withdrawal_requests
            WHERE user_id = u.id AND currency = 'MGA'
              AND created_at >= datetime('now', 'start of day')
          ) < ?
          AND COALESCE((
            SELECT SUM(amount_minor) FROM withdrawal_requests
            WHERE user_id = u.id AND currency = 'MGA'
              AND created_at >= datetime('now', 'start of day')
              AND status != 'cancelled'
          ), 0) + ? <= ?
      `).bind(requestId, body.amountMinor, user.id, body.amountMinor, maxRequests, body.amountMinor, dailyLimit),
      env.DB.prepare(`
        INSERT INTO audit_log
          (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        SELECT ?, ?, 'withdrawal_requested', 'withdrawal_request', ?, ?
        WHERE EXISTS (SELECT 1 FROM withdrawal_requests WHERE id = ? AND user_id = ?)
      `).bind(
        crypto.randomUUID(), user.id, requestId,
        JSON.stringify({ amountMinor: body.amountMinor, currency: "MGA", status: "compliance_hold" }),
        requestId, user.id
      )
    ]);

    if (Number(writes?.[0]?.meta?.changes || 0) !== 1 || Number(writes?.[1]?.meta?.changes || 0) !== 1) {
      return json({ error: "Solde disponible insuffisant ou limite quotidienne atteinte." }, 409);
    }
    const created = await env.DB.prepare(`
      SELECT id, amount_minor AS amountMinor, currency, status,
        risk_reason AS riskReason, created_at AS createdAt
      FROM withdrawal_requests WHERE id = ? AND user_id = ? LIMIT 1
    `).bind(requestId, user.id).first();

    return json({
      request: created || {
        id: requestId, amountMinor: body.amountMinor, currency: "MGA",
        status: "compliance_hold",
        riskReason: user.kycStatus === "verified" ? "manual_risk_review_required" : "kyc_not_verified",
        createdAt: now
      },
      payout: "disabled",
      message: "Demande enregistrée en attente de contrôle conformité et risque. Aucun paiement n'a été envoyé."
    }, 202);
  } catch {
    return json({ error: "Demande de retrait non enregistrée; aucun paiement n'a été envoyé." }, 503);
  }
}
