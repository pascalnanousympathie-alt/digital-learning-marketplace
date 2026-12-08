import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";

export async function onRequestGet({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }

  try {
    const now = new Date().toISOString();
    const [cryptoResult, papiState] = await Promise.all([
      env.DB.prepare(`
        SELECT c.purchase_id AS purchaseId, p.product_id AS productId,
          c.chain_id AS chainId, c.token_contract AS tokenContract,
          c.token_symbol AS tokenSymbol, c.token_decimals AS tokenDecimals,
          c.expected_amount_display AS amountUSDT,
          c.recipient_address AS recipient, c.status,
          c.transaction_hash AS transactionHash,
          c.sender_wallet_address AS senderAddress,
          c.expires_at AS expiresAt,
          c.created_at AS createdAt,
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
      `).bind(user.id, now).all(),
      env.DB.prepare(`
        SELECT a.purchase_id AS purchaseId, p.product_id AS productId,
          a.provider, a.status, a.payment_status AS paymentStatus,
          a.payment_link AS paymentLink, a.amount_mga AS amountMGA,
          a.currency, a.expires_at AS expiresAt, a.created_at AS createdAt,
          pr.title, pr.description, pr.category, pr.price_mga AS priceMga,
          u.display_name AS seller
        FROM papi_payment_attempts a
        JOIN purchases p ON p.id = a.purchase_id
        LEFT JOIN products pr ON pr.id = p.product_id
        LEFT JOIN users u ON u.id = pr.owner_user_id
        WHERE a.buyer_user_id = ?
          AND a.status IN ('initiating','pending','expired','disabled')
          AND (a.is_test_mode = 1 OR a.status = 'initiating')
          AND p.status = 'pending'
        ORDER BY a.created_at DESC
        LIMIT 25
      `).bind(user.id).all().then(
        result => ({ result, available: true }),
        () => ({ result: { results: [] }, available: false })
      )
    ]);

    const papiResult = papiState.result;
    const cryptoItems = (cryptoResult.results || []).map(row => ({
      kind: "bsc",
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
      expiresAt: row.expiresAt,
      createdAt: row.createdAt
    }));

    const papiItems = (papiResult.results || []).map(row => ({
      kind: "papi",
      purchaseId: row.purchaseId,
      productId: row.productId,
      title: row.title || "Contenu indisponible",
      description: row.description || "",
      category: row.category || "",
      priceMga: Number(row.priceMga) || 0,
      seller: row.seller || "",
      provider: row.provider,
      paymentStatus: row.paymentStatus || null,
      paymentLink: row.paymentLink || null,
      amountMGA: Number(row.amountMGA) || 0,
      currency: "MGA",
      status: row.status,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt
    }));

    const items = [...cryptoItems, ...papiItems]
      .sort((left, right) => Date.parse(right.createdAt || 0) - Date.parse(left.createdAt || 0))
      .slice(0, 25);
    return Response.json({ items, paymentSources: { bsc: true, papi: papiState.available } }, {
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  } catch {
    return Response.json({ error: "Impossible de reprendre les paiements en attente." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
