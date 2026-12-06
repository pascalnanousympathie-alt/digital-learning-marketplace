import {
  addCalendarMonth,
  calculateInvoiceMGA,
  calculateStorageFeeUsdMicros,
  parseOfficialUsdMgaRate,
  sellerStorageActivationAt
} from "../../functions/_shared/seller-storage-billing.js";
import { CLEARING_USER_ID } from "../../functions/_shared/commission-posting.js";

const RATE_URL = "https://www.douanes.gov.mg/cours-de-change/";
const RATE_SOURCE = "Direction générale des Douanes Malagasy — moyenne hebdomadaire des taux fournis par BFM";
const MAX_SELLERS_PER_RUN = 200;

async function loadOfficialRate(fetchImpl = fetch) {
  const response = await fetchImpl(RATE_URL, {
    headers: { "accept": "text/html", "user-agent": "AcademieNumeriqueStorageBilling/1.0" }
  });
  if (!response.ok) throw new Error("Source officielle USD/MGA indisponible.");
  const { rateMGA, publishedAt } = parseOfficialUsdMgaRate(await response.text());
  if (Date.parse(publishedAt) > Date.now() + 86_400_000 ||
      Date.now() - Date.parse(publishedAt) > 14 * 86_400_000) {
    throw new Error("Le taux officiel USD/MGA est trop ancien ou daté dans le futur.");
  }
  return { rateMGA, publishedAt, source: RATE_SOURCE, sourceUrl: RATE_URL };
}

async function bootstrapApprovedSellers(DB) {
  const rows = await DB.prepare(`
    SELECT p.owner_user_id AS sellerId,
      MIN(COALESCE(p.reviewed_at, p.created_at)) AS firstApprovedAt,
      s.effective_at AS policyEffectiveAt
    FROM products p
    CROSS JOIN seller_storage_policy_settings s
    LEFT JOIN seller_storage_accounts a ON a.seller_user_id = p.owner_user_id
    WHERE p.status = 'approved' AND a.seller_user_id IS NULL AND s.id = 1
    GROUP BY p.owner_user_id, s.effective_at
    LIMIT ?
  `).bind(MAX_SELLERS_PER_RUN).all();
  for (const row of rows.results || []) {
    const activatedAt = sellerStorageActivationAt(row.firstApprovedAt, row.policyEffectiveAt);
    const nextBillingAt = addCalendarMonth(activatedAt);
    await DB.prepare(`
      INSERT OR IGNORE INTO seller_storage_accounts (seller_user_id, activated_at, next_billing_at)
      VALUES (?, ?, ?)
    `).bind(row.sellerId, activatedAt, nextBillingAt).run();
  }
}

async function currentStorageBytes(DB, sellerId) {
  const row = await DB.prepare(`
    SELECT COALESCE(SUM(m.byte_size), 0) AS totalBytes
    FROM products p
    JOIN media_assets m ON m.product_id = p.id
    WHERE p.owner_user_id = ? AND p.status = 'approved'
  `).bind(sellerId).first();
  const bytes = Number(row?.totalBytes || 0);
  if (!Number.isSafeInteger(bytes) || bytes < 0) throw new Error("Taille totale des fichiers invalide.");
  return bytes;
}

async function createDueInvoices(DB, rate, nowIso) {
  const due = await DB.prepare(`
    SELECT seller_user_id AS sellerId, activated_at AS activatedAt,
      next_billing_at AS nextBillingAt
    FROM seller_storage_accounts
    WHERE next_billing_at <= ?
    ORDER BY next_billing_at ASC
    LIMIT ?
  `).bind(nowIso, MAX_SELLERS_PER_RUN).all();

  for (const account of due.results || []) {
    const periodStart = account.nextBillingAt;
    const periodEnd = addCalendarMonth(periodStart);
    const bytes = await currentStorageBytes(DB, account.sellerId);
    const usdMicros = calculateStorageFeeUsdMicros(bytes);
    const converted = calculateInvoiceMGA(usdMicros, rate.rateMGA);
    const invoiceId = crypto.randomUUID();
    const status = converted.amountMGA === 0 ? "paid" : "unpaid";
    const paidAt = status === "paid" ? nowIso : null;
    await DB.batch([
      DB.prepare(`
        INSERT OR IGNORE INTO seller_storage_invoices
          (id, seller_user_id, period_start, period_end, storage_bytes,
           usd_amount_micros, fx_rate_mga_micros, amount_mga,
           fx_source, fx_source_url, fx_published_at, status, paid_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        invoiceId, account.sellerId, periodStart, periodEnd, bytes, usdMicros,
        Math.round(rate.rateMGA * 1_000_000), converted.amountMGA,
        rate.source, rate.sourceUrl, rate.publishedAt, status, paidAt
      ),
      DB.prepare(`
        UPDATE seller_storage_accounts SET next_billing_at = ?
        WHERE seller_user_id = ? AND next_billing_at = ?
      `).bind(periodEnd, account.sellerId, periodStart),
      DB.prepare(`
        INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        SELECT ?, ?, 'seller_storage_invoice_created', 'seller_storage_invoice', ?, ?
        WHERE EXISTS (SELECT 1 FROM seller_storage_invoices WHERE id = ?)
      `).bind(
        crypto.randomUUID(), CLEARING_USER_ID, invoiceId,
        JSON.stringify({ sellerId: account.sellerId, periodStart, periodEnd, storageBytes: bytes,
          usdAmountMicros: usdMicros, amountMGA: converted.amountMGA, fxRateMGA: rate.rateMGA,
          fxPublishedAt: rate.publishedAt }), invoiceId
      )
    ]);
  }
  return (due.results || []).length;
}

async function availableWalletBalance(DB, sellerId) {
  const row = await DB.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN wt.status = 'posted' AND e.direction = 'credit'
        THEN e.amount_minor WHEN wt.status = 'posted' AND e.direction = 'debit'
        THEN -e.amount_minor ELSE 0 END), 0)
      - COALESCE((SELECT SUM(amount_minor) FROM withdrawal_requests
        WHERE user_id = ? AND currency = 'MGA'
          AND status IN ('pending','compliance_hold','approved')), 0) AS available
    FROM wallet_accounts wa
    LEFT JOIN wallet_ledger_entries e ON e.account_id = wa.id AND e.currency = 'MGA'
    LEFT JOIN wallet_transactions wt ON wt.id = e.transaction_id AND wt.currency = 'MGA'
    WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'active'
    GROUP BY wa.id LIMIT 1
  `).bind(sellerId, sellerId).first();
  return Number(row?.available || 0);
}

async function settleUnpaidInvoices(DB, nowIso) {
  const due = await DB.prepare(`
    SELECT id, seller_user_id AS sellerId, amount_mga AS amountMGA
    FROM seller_storage_invoices
    WHERE status = 'unpaid'
    ORDER BY period_start ASC, created_at ASC
    LIMIT ?
  `).bind(MAX_SELLERS_PER_RUN).all();
  let settled = 0;

  for (const invoice of due.results || []) {
    const amount = Number(invoice.amountMGA);
    if (!Number.isSafeInteger(amount) || amount <= 0) continue;
    const balance = await availableWalletBalance(DB, invoice.sellerId);
    if (!Number.isSafeInteger(balance) || balance < amount) continue;

    const account = await DB.prepare(`
      SELECT id FROM wallet_accounts
      WHERE user_id = ? AND currency = 'MGA' AND status = 'active' LIMIT 1
    `).bind(invoice.sellerId).first();
    const clearing = await DB.prepare(`
      SELECT wa.id FROM wallet_accounts wa
      WHERE wa.user_id = ? AND wa.currency = 'MGA' AND wa.status = 'frozen' LIMIT 1
    `).bind(CLEARING_USER_ID).first();
    if (!account?.id || !clearing?.id) throw new Error("Comptes wallet requis pour la facturation absents.");

    const transactionId = crypto.randomUUID();
    const transaction = await DB.prepare(`
      SELECT id, status FROM wallet_transactions
      WHERE idempotency_key = ? LIMIT 1
    `).bind(`seller-storage-invoice:${invoice.id}`).first();
    if (transaction?.status === "posted") {
      await DB.prepare(`
        UPDATE seller_storage_invoices SET status = 'paid', paid_at = ?
        WHERE id = ? AND status = 'unpaid'
      `).bind(nowIso, invoice.id).run();
      settled++;
      continue;
    }
    if (transaction) continue;

    try {
      const results = await DB.batch([
        DB.prepare(`
          INSERT INTO wallet_transactions
            (id, idempotency_key, currency, transaction_type, status, reference_type, reference_id)
          SELECT ?, ?, 'MGA', 'seller_storage_fee', 'pending', 'seller_storage_invoice', ?
          WHERE EXISTS (SELECT 1 FROM seller_storage_invoices WHERE id = ? AND status = 'unpaid')
        `).bind(transactionId, `seller-storage-invoice:${invoice.id}`, invoice.id, invoice.id),
        DB.prepare(`
          INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
          SELECT ?, ?, ?, 'debit', ?, 'MGA'
          WHERE EXISTS (SELECT 1 FROM wallet_transactions WHERE id = ? AND status = 'pending')
        `).bind(crypto.randomUUID(), transactionId, account.id, amount, transactionId),
        DB.prepare(`
          INSERT INTO wallet_ledger_entries (id, transaction_id, account_id, direction, amount_minor, currency)
          SELECT ?, ?, ?, 'credit', ?, 'MGA'
          WHERE EXISTS (SELECT 1 FROM wallet_transactions WHERE id = ? AND status = 'pending')
        `).bind(crypto.randomUUID(), transactionId, clearing.id, amount, transactionId),
        DB.prepare(`
          UPDATE wallet_transactions SET status = 'posted', posted_at = ?
          WHERE id = ? AND status = 'pending'
        `).bind(nowIso, transactionId),
        DB.prepare(`
          UPDATE seller_storage_invoices SET status = 'paid', paid_at = ?
          WHERE id = ? AND status = 'unpaid'
            AND EXISTS (SELECT 1 FROM wallet_transactions WHERE id = ? AND status = 'posted')
        `).bind(nowIso, invoice.id, transactionId),
        DB.prepare(`
          INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
          SELECT ?, ?, 'seller_storage_invoice_paid', 'seller_storage_invoice', ?, ?
          WHERE EXISTS (SELECT 1 FROM seller_storage_invoices WHERE id = ? AND status = 'paid')
        `).bind(
          crypto.randomUUID(), CLEARING_USER_ID, invoice.id,
          JSON.stringify({ amountMGA: amount, currency: "MGA" }), invoice.id
        )
      ]);
      if (Number(results?.[3]?.meta?.changes || 0) === 1 &&
          Number(results?.[4]?.meta?.changes || 0) === 1) settled++;
    } catch (error) {
      // Insufficient funds or a concurrent wallet change leaves the invoice unpaid.
      if (!String(error?.message || "").includes("cannot be overdrawn")) throw error;
    }
  }
  return settled;
}

export async function runStorageBilling({ DB, fetchImpl = fetch, now = new Date() }) {
  if (!DB) throw new TypeError("D1 binding DB is required.");
  const nowIso = now.toISOString();
  await bootstrapApprovedSellers(DB);

  const due = await DB.prepare(`
    SELECT COUNT(*) AS count FROM seller_storage_accounts WHERE next_billing_at <= ?
  `).bind(nowIso).first();
  let rate = null;
  let fxUnavailable = false;
  if (Number(due?.count || 0) > 0) {
    try { rate = await loadOfficialRate(fetchImpl); }
    catch { fxUnavailable = true; }
  }
  const invoicesCreated = rate ? await createDueInvoices(DB, rate, nowIso) : 0;
  // Existing invoices can still be paid even if the official FX page is temporarily down.
  const invoicesPaid = await settleUnpaidInvoices(DB, nowIso);
  return { invoicesCreated, invoicesPaid, fxPublishedAt: rate?.publishedAt || null, fxUnavailable };
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runStorageBilling({ DB: env.DB }).then(result => {
      console.log("Seller storage billing completed", result);
    }).catch(error => {
      console.error("Seller storage billing failed", String(error?.message || "unknown error"));
    }));
  }
};
