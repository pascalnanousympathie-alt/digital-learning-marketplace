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
    const courseResult = await env.DB.prepare(`
      SELECT COUNT(DISTINCT p.id) AS eligible_course_purchase_count
      FROM purchases p
      JOIN products pr ON pr.id = p.product_id AND pr.status = 'approved'
      JOIN media_assets m ON m.product_id = pr.id
        AND m.review_status = 'approved'
        AND m.media_type = 'video'
      WHERE p.buyer_user_id = ? AND p.status = 'paid'
    `).bind(user.id).first();
    const eligibleCoursePurchaseCount = Math.max(0, Math.trunc(Number(courseResult?.eligible_course_purchase_count) || 0));
    const canSubmitFormation = user.role === "admin" || eligibleCoursePurchaseCount >= 1;
    return Response.json({ user: { ...user, referralCode, paidPurchaseCount, eligibleCoursePurchaseCount, canSubmitFormation } }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
