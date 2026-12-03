import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";

export async function onRequestGet({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }

  try {
    const result = await env.DB.prepare(`
      SELECT c.purchase_id AS purchaseId, p.product_id AS productId,
        c.chain_id AS chainId, c.token_contract AS tokenContract,
        c.token_symbol AS tokenSymbol, c.token_decimals AS tokenDecimals,
        c.expected_amount_display AS amountUSDT,
        c.recipient_address AS recipient, c.status,
        c.transaction_hash AS transactionHash,
        c.sender_wallet_address AS senderAddress,
        c.expires_at AS expiresAt,
        pr.title, pr.description, pr.category, pr.price_mga AS priceMga,
        u.display_name AS seller
      FROM crypto_payment_attempts c
      JOIN purchases p ON p.id = c.purchase_id
      LEFT JOIN products pr ON pr.id = p.product_id
      LEFT JOIN users u ON u.id = pr.owner_user_id
      WHERE c.buyer_user_id = ?
        AND c.status = 'pending'
        AND p.status = 'pending'
        AND (c.transaction_hash IS NOT NULL OR c.expires_at > ?)
      ORDER BY c.created_at DESC
      LIMIT 25
    `).bind(user.id, new Date().toISOString()).all();

    const items = (result.results || []).map(row => ({
      purchaseId: row.purchaseId,
      productId: row.productId,
      title: row.title || "Contenu indisponible",
      description: row.description || "",
      category: row.category || "",
      priceMga: Number(row.priceMga) || 0,
      seller: row.seller || "",
      chainId: Number(row.chainId),
      tokenContract: row.tokenContract,
      tokenSymbol: row.tokenSymbol,
      tokenDecimals: Number(row.tokenDecimals),
      amountUSDT: row.amountUSDT,
      recipient: row.recipient,
      status: row.status,
      transactionHash: row.transactionHash || null,
      senderAddress: row.senderAddress || null,
      expiresAt: row.expiresAt
    }));

    return Response.json({ items }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ error: "Impossible de reprendre les paiements en attente." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
