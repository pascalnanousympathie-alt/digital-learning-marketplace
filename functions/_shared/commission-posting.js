import { addCalendarMonth, sellerStorageActivationAt } from "./seller-storage-billing.js";

export const CLEARING_AUTH_SUBJECT = "system:commission-clearing";
export const CLEARING_USER_ID = "00000000-0000-4000-8000-000000000006";

function validMGA(value) {
  return Number.isSafeInteger(Number(value)) && Number(value) >= 0;
}

export function calculatePurchaseCommissions({ netPaidMGA, sellerUserId, sellerRole, affiliateUserId, adminUserId, sellerStorageUnpaid = false }) {
  const net = Number(netPaidMGA);
  if (!Number.isSafeInteger(net) || net <= 0 || !sellerUserId || !adminUserId) {
    throw new TypeError("Données de répartition des commissions invalides.");
  }

  const allocations = [];
  const add = (beneficiaryUserId, beneficiaryRole, amountMGA) => {
    if (amountMGA <= 0) return;
    const existing = allocations.find(item =>
      item.beneficiaryUserId === beneficiaryUserId && item.beneficiaryRole === beneficiaryRole
    );
    if (existing) existing.amountMGA += amountMGA;
    else allocations.push({ beneficiaryUserId, beneficiaryRole, amountMGA });
  };
  const sellerBeneficiaryId = sellerStorageUnpaid ? adminUserId : sellerUserId;
  const sellerBeneficiaryRole = sellerStorageUnpaid ? "admin" : "seller";

  if (sellerRole === "admin") {
    const affiliate = affiliateUserId ? Math.floor(net / 2) : 0;
    add(affiliateUserId, "affiliate", affiliate);
    add(sellerUserId, "admin", net - affiliate);
  } else if (affiliateUserId === sellerUserId) {
    const seller = Math.floor(net / 2);
    add(sellerBeneficiaryId, sellerBeneficiaryRole, seller);
    add(adminUserId, "admin", net - seller);
  } else if (affiliateUserId) {
    const seller = Math.floor(net / 2);
    const affiliate = Math.floor(net / 4);
    add(sellerBeneficiaryId, sellerBeneficiaryRole, seller);
    add(affiliateUserId, "affiliate", affiliate);
    add(adminUserId, "admin", net - seller - affiliate);
  } else {
    const seller = Math.floor(net / 2);
    add(sellerBeneficiaryId, sellerBeneficiaryRole, seller);
    add(adminUserId, "admin", net - seller);
  }

  if (allocations.reduce((sum, item) => sum + item.amountMGA, 0) !== net) {
    throw new Error("La répartition des commissions n'est pas équilibrée.");
  }
  return allocations;
}

export async function prepareCommissionPosting(DB, purchaseId, buyerUserId, paidAt) {
  if (typeof paidAt !== "string" || !Number.isFinite(Date.parse(paidAt))) {
    throw new TypeError("Date de comptabilisation invalide.");
  }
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
  let sellerStorageUnpaid = false;
  if (purchase.sellerRole !== "admin") {
    const storageAccount = await DB.prepare(`
      SELECT activated_at AS activatedAt, next_billing_at AS nextBillingAt
      FROM seller_storage_accounts WHERE seller_user_id = ? LIMIT 1
    `).bind(purchase.sellerUserId).first();
    const activation = storageAccount || await DB.prepare(`
      SELECT MIN(COALESCE(p.reviewed_at, p.created_at)) AS firstApprovedAt,
        s.effective_at AS policyEffectiveAt
      FROM products p
      CROSS JOIN seller_storage_policy_settings s
      WHERE p.owner_user_id = ? AND p.status = 'approved' AND s.id = 1
      GROUP BY s.effective_at
    `).bind(purchase.sellerUserId).first();
    const activatedAt = storageAccount?.activatedAt ||
      (activation?.firstApprovedAt && activation?.policyEffectiveAt
        ? sellerStorageActivationAt(activation.firstApprovedAt, activation.policyEffectiveAt)
        : null);
    const nextBillingAt = storageAccount?.nextBillingAt ||
      (activatedAt ? addCalendarMonth(activatedAt) : null);
    const unpaidInvoice = await DB.prepare(`
      SELECT id FROM seller_storage_invoices
      WHERE seller_user_id = ? AND period_start <= ?
        AND (status = 'unpaid' OR paid_at > ?)
      LIMIT 1
    `).bind(purchase.sellerUserId, paidAt, paidAt).first();
    sellerStorageUnpaid = Boolean(unpaidInvoice) ||
      Boolean(nextBillingAt && Date.parse(paidAt) >= Date.parse(nextBillingAt));
  }

  const allocations = calculatePurchaseCommissions({
    netPaidMGA: Number(purchase.netPaidAmount),
    sellerUserId: purchase.sellerUserId,
    sellerRole: purchase.sellerRole,
    affiliateUserId: purchase.affiliateUserId || null,
    adminUserId: purchase.adminUserId,
    sellerStorageUnpaid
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

  const paidCondition = `EXISTS(
    SELECT 1 FROM purchases
    WHERE id = ? AND buyer_user_id = ? AND status = 'paid' AND paid_at = ?
  )`;
  const statements = [];
  const beneficiaries = [...new Set(allocations.map(item => item.beneficiaryUserId))];
  for (const userId of beneficiaries) {
    const account = await DB.prepare("SELECT id, status FROM wallet_accounts WHERE user_id = ? AND currency = 'MGA' LIMIT 1").bind(userId).first();
    if (account && account.status !== "active") throw new Error("Un portefeuille bénéficiaire est gelé ou fermé.");
    if (!account) {
      statements.push(DB.prepare(`INSERT OR IGNORE INTO wallet_accounts (id, user_id, currency, status)
        SELECT ?, ?, 'MGA', 'active' WHERE ${paidCondition}`).bind(
        crypto.randomUUID(), userId, purchaseId, buyerUserId, paidAt
      ));
    }
  }

  for (const allocation of allocations) {
    const transactionId = crypto.randomUUID();
    const idempotencyKey = `purchase-commission:${purchaseId}:${allocation.beneficiaryRole}:${allocation.beneficiaryUserId}`;
    statements.push(
      DB.prepare(`INSERT INTO commission_ledger (id, purchase_id, beneficiary_user_id, beneficiary_role, amount_mga, status)
        SELECT ?, ?, ?, ?, ?, 'available' WHERE ${paidCondition}`).bind(
        crypto.randomUUID(), purchaseId, allocation.beneficiaryUserId, allocation.beneficiaryRole,
        allocation.amountMGA, purchaseId, buyerUserId, paidAt
      ),
      DB.prepare(`INSERT INTO wallet_transactions (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
        SELECT ?, ?, 'MGA', 'purchase_commission', 'pending', 'purchase', ? WHERE ${paidCondition}`).bind(
        transactionId, idempotencyKey, purchaseId, purchaseId, buyerUserId, paidAt
      ),
      DB.prepare(`INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
        SELECT ?, ?, id, 'debit', ?, 'MGA' FROM wallet_accounts
        WHERE user_id = ? AND currency = 'MGA' AND status = 'frozen' AND ${paidCondition} LIMIT 1`).bind(
        crypto.randomUUID(), transactionId, allocation.amountMGA, CLEARING_USER_ID, purchaseId, buyerUserId, paidAt
      ),
      DB.prepare(`INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
        SELECT ?, ?, id, 'credit', ?, 'MGA' FROM wallet_accounts
        WHERE user_id = ? AND currency = 'MGA' AND status = 'active' AND ${paidCondition} LIMIT 1`).bind(
        crypto.randomUUID(), transactionId, allocation.amountMGA, allocation.beneficiaryUserId, purchaseId, buyerUserId, paidAt
      ),
      DB.prepare(`UPDATE wallet_transactions SET status = 'posted', posted_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'pending' AND ${paidCondition}`).bind(
        transactionId, purchaseId, buyerUserId, paidAt
      )
    );
  }

  statements.push(
    DB.prepare(`INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
      SELECT ?, ?, 'purchase_commissions_posted', 'purchase', ?, ? WHERE ${paidCondition}`).bind(
      crypto.randomUUID(), buyerUserId, purchaseId, JSON.stringify({ allocations }), purchaseId, buyerUserId, paidAt
    )
  );
  return { statements, allocations };
}
