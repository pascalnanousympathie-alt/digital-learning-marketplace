import { authenticateRequest, authErrorResponse } from "../_shared/rbac.js";

async function referralCodeFor(DB, userId) {
  const existing = await DB.prepare("SELECT code FROM referral_codes WHERE user_id = ? LIMIT 1").bind(userId).first();
  if (existing?.code) return existing.code;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const code = crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
    await DB.prepare("INSERT OR IGNORE INTO referral_codes (user_id, code) VALUES (?, ?)").bind(userId, code).run();
    const saved = await DB.prepare("SELECT code FROM referral_codes WHERE user_id = ? LIMIT 1").bind(userId).first();
    if (saved?.code) return saved.code;
  }
  throw new Error("Referral code could not be provisioned.");
}

export async function onRequestGet({ request, env }) {
  try {
    const user = await authenticateRequest(request, env, { requireTurnstile: true, turnstileAction: "login" });
    const referralCode = await referralCodeFor(env.DB, user.id);
    const purchaseResult = await env.DB.prepare(
      "SELECT COUNT(*) AS paid_count FROM purchases WHERE buyer_user_id = ? AND status = 'paid'"
    ).bind(user.id).first();
    const paidPurchaseCount = Math.max(0, Math.trunc(Number(purchaseResult?.paid_count) || 0));
    const canSubmitFormation = user.role === "admin" || paidPurchaseCount >= 1;
    return Response.json({ user: { ...user, referralCode, paidPurchaseCount, canSubmitFormation } }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
