import { authenticateRequest, authErrorResponse } from "../_shared/rbac.js";

function newReferralCode() {
  return "MADA" + crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
}

export async function onRequestGet({ request, env }) {
  try {
    const user = await authenticateRequest(request, env);
    let referral = await env.DB.prepare(
      "SELECT code FROM referral_codes WHERE user_id = ? LIMIT 1"
    ).bind(user.id).first();

    if (!referral) {
      await env.DB.prepare(`
        INSERT INTO referral_codes (user_id, code)
        VALUES (?, ?)
        ON CONFLICT(user_id) DO NOTHING
      `).bind(user.id, newReferralCode()).run();
      referral = await env.DB.prepare(
        "SELECT code FROM referral_codes WHERE user_id = ? LIMIT 1"
      ).bind(user.id).first();
    }

    if (!referral?.code) throw new Error("Referral code could not be loaded.");
    return Response.json({ user: { ...user, referralCode: referral.code } }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
