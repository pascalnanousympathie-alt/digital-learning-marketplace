export const CLEARING_AUTH_SUBJECT = "system:commission-clearing";
export const CLEARING_USER_ID = "00000000-0000-4000-8000-000000000006";

function validMGA(value) {
  return Number.isSafeInteger(Number(value)) && Number(value) >= 0;
}

export function calculatePurchaseCommissions({ netPaidMGA, sellerUserId, sellerRole, affiliateUserId, adminUserId }) {
  const net = Number(netPaidMGA);
  if (!Number.isSafeInteger(net) || net <= 0 || !sellerUserId || !adminUserId) {
    throw new TypeError("Données de répartition des commissions invalides.");
  }

  const allocations = [];
  const add = (beneficiaryUserId, beneficiaryRole, amountMGA) => {
    if (amountMGA > 0) allocations.push({ beneficiaryUserId, beneficiaryRole, amountMGA });
  };

  if (sellerRole === "admin") {
    const affiliate = affiliateUserId && affiliateUserId !== sellerUserId ? Math.floor(net / 2) : 0;
    add(affiliateUserId, "affiliate", affiliate);
    add(sellerUserId, "admin", net - affiliate);
  } else if (affiliateUserId === sellerUserId) {
    const seller = Math.floor(net / 2);
    add(sellerUserId, "seller", seller);
    add(adminUserId, "admin", net - seller);
  } else if (affiliateUserId) {
    const seller = Math.floor(net / 2);
    const affiliate = Math.floor(net / 4);
    add(sellerUserId, "seller", seller);
    add(affiliateUserId, "affiliate", affiliate);
    add(adminUserId, "admin", net - seller - affiliate);
  } else {
    const seller = Math.floor(net / 2);
    add(sellerUserId, "seller", seller);
    add(adminUserId, "admin", net - seller);
  }

  if (allocations.reduce((sum, item) => sum + item.amountMGA, 0) !== net) {
    throw new Error("La répartition des commissions n'est pas équilibrée.");
  }
  return allocations;
}

export async function prepareCommissionPosting(DB, purchaseId, buyerUserId) {
  const purchase = await DB.prepare(`
    SELECT p.id, p.status, p.gross_amount_mga AS grossAmount,
      p.discount_amount_mga AS discountAmount, p.net_paid_mga AS netPaidAmount,
      p.provider_fee_mga AS providerFee, pr.owner_user_id AS sellerUserId,
      seller.role AS sellerRole, ra.referrer_user_id AS affiliateUserId,
      CASE WHEN seller.role = 'admin' THEN seller.id ELSE
        (SELECT id FROM users WHERE role = 'admin' AND auth_subject <> 'system:commission-clearing' ORDER BY created_at ASC, id ASC LIMIT 1)
      END AS adminUserId
    FROM purchases p
    JOIN products pr ON pr.id = p.product_id
    JOIN users seller ON seller.id = pr.owner_user_id
    LEFT JOIN referral_attributions ra ON ra.purchase_id = p.id AND ra.buyer_user_id = p.buyer_user_id
    WHERE p.id = ? AND p.buyer_user_id = ?
    LIMIT 1
  `).bind(purchaseId, buyerUserId).first();

  if (!purchase || purchase.status !== "pending") throw new Error("Achat introuvable ou déjà traité.");
  if (![purchase.grossAmount, purchase.discountAmount, purchase.netPaidAmount, purchase.providerFee].every(validMGA) ||
      Number(purchase.grossAmount) - Number(purchase.discountAmount) !== Number(purchase.netPaidAmount) ||
      Number(purchase.providerFee) > Number(purchase.grossAmount)) {
    throw new Error("Montants de commande incohérents.");
  }
  const allocations = calculatePurchaseCommissions({
    netPaidMGA: Number(purchase.netPaidAmount),
    sellerUserId: purchase.sellerUserId,
    sellerRole: purchase.sellerRole,
    affiliateUserId: purchase.affiliateUserId || null,
    adminUserId: purchase.adminUserId
  });

  const clearing = await DB.prepare(`
    SELECT wa.id, wa.status
    FROM wallet_accounts wa JOIN users u ON u.id = wa.user_id
    WHERE u.auth_subject = ? AND wa.currency = 'MGA'
    LIMIT 1
  `).bind(CLEARING_AUTH_SUBJECT).first();
  if (!clearing || clearing.status !== "frozen") {
    throw new Error("Le compte de compensation MGA n'est pas initialisé par la migration requise.");
  }

  const statements = [];
  const beneficiaries = [...new Set(allocations.map(item => item.beneficiaryUserId))];
  for (const userId of beneficiaries) {
    const account = await DB.prepare("SELECT id, status FROM wallet_accounts WHERE user_id = ? AND currency = 'MGA' LIMIT 1").bind(userId).first();
    if (account && account.status !== "active") throw new Error("Un portefeuille bénéficiaire est gelé ou fermé.");
    if (!account) {
      statements.push(DB.prepare("INSERT OR IGNORE INTO wallet_accounts (id, user_id, currency, status) VALUES (?, ?, 'MGA', 'active')").bind(crypto.randomUUID(), userId));
    }
  }

  for (const allocation of allocations) {
    const transactionId = crypto.randomUUID();
    const idempotencyKey = `purchase-commission:${purchaseId}:${allocation.beneficiaryRole}:${allocation.beneficiaryUserId}`;
    statements.push(
      DB.prepare("INSERT INTO commission_ledger (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status) VALUES (?, ?, ?, ?, ?, 'available')").bind(
        crypto.randomUUID(), purchaseId, allocation.beneficiaryUserId, allocation.beneficiaryRole, allocation.amountMGA
      ),
      DB.prepare("INSERT INTO wallet_transactions (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id) VALUES (?, ?, 'MGA', 'purchase_commission', 'pending', 'purchase', ?)").bind(
        transactionId, idempotencyKey, purchaseId
      ),
      DB.prepare(`INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
        SELECT ?, ?, id, 'debit', ?, 'MGA' FROM wallet_accounts WHERE user_id = ? AND currency = 'MGA' LIMIT 1`).bind(
        crypto.randomUUID(), transactionId, allocation.amountMGA, CLEARING_USER_ID
      ),
      DB.prepare(`INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
        SELECT ?, ?, id, 'credit', ?, 'MGA' FROM wallet_accounts WHERE user_id = ? AND currency = 'MGA' LIMIT 1`).bind(
        crypto.randomUUID(), transactionId, allocation.amountMGA, allocation.beneficiaryUserId
      ),
      DB.prepare("UPDATE wallet_transactions SET status = 'posted', posted_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'").bind(transactionId)
    );
  }

  statements.push(
    DB.prepare("INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json) VALUES (?, ?, 'purchase_commissions_posted', 'purchase', ?, ?)").bind(
      crypto.randomUUID(), buyerUserId, purchaseId, JSON.stringify({ allocations })
    )
  );
  return { statements, allocations };
}
