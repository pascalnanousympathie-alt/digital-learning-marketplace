import test from "node:test";
import assert from "node:assert/strict";
import { calculatePurchaseCommissions, prepareCommissionPosting } from "../functions/_shared/commission-posting.js";

test("external seller and affiliate split net MGA 50/25/25 with exact rounding", () => {
  assert.deepEqual(calculatePurchaseCommissions({
    netPaidMGA: 12001, sellerUserId: "seller", sellerRole: "seller",
    affiliateUserId: "affiliate", adminUserId: "admin"
  }), [
    { beneficiaryUserId: "seller", beneficiaryRole: "seller", amountMGA: 6000 },
    { beneficiaryUserId: "affiliate", beneficiaryRole: "affiliate", amountMGA: 3000 },
    { beneficiaryUserId: "admin", beneficiaryRole: "admin", amountMGA: 3001 }
  ]);
});

test("unpaid seller storage redirects the seller half to admin while affiliate keeps 25 percent", () => {
  assert.deepEqual(calculatePurchaseCommissions({
    netPaidMGA: 12000, sellerUserId: "seller", sellerRole: "seller",
    affiliateUserId: "affiliate", adminUserId: "admin", sellerStorageUnpaid: true
  }), [
    { beneficiaryUserId: "admin", beneficiaryRole: "admin", amountMGA: 9000 },
    { beneficiaryUserId: "affiliate", beneficiaryRole: "affiliate", amountMGA: 3000 }
  ]);
  assert.deepEqual(calculatePurchaseCommissions({
    netPaidMGA: 12000, sellerUserId: "seller", sellerRole: "seller",
    affiliateUserId: null, adminUserId: "admin", sellerStorageUnpaid: true
  }), [{ beneficiaryUserId: "admin", beneficiaryRole: "admin", amountMGA: 12000 }]);
});

test("without an affiliate the seller and admin split the net 50/50", () => {
  assert.deepEqual(calculatePurchaseCommissions({
    netPaidMGA: 12000, sellerUserId: "seller", sellerRole: "seller",
    affiliateUserId: null, adminUserId: "admin"
  }).map(item => item.amountMGA), [6000, 6000]);
});

test("a seller who referred the buyer receives the seller half only", () => {
  assert.deepEqual(calculatePurchaseCommissions({
    netPaidMGA: 12000, sellerUserId: "seller", sellerRole: "seller",
    affiliateUserId: "seller", adminUserId: "admin"
  }).map(item => [item.beneficiaryRole, item.amountMGA]), [["seller", 6000], ["admin", 6000]]);
});

test("admin-owned content splits 50/50 with an external affiliate", () => {
  assert.deepEqual(calculatePurchaseCommissions({
    netPaidMGA: 12000, sellerUserId: "admin", sellerRole: "admin",
    affiliateUserId: "affiliate", adminUserId: "admin"
  }).map(item => [item.beneficiaryRole, item.amountMGA]), [["affiliate", 6000], ["admin", 6000]]);
});

function mockDb({
  clearing = { id: "clearing-wallet", status: "frozen" },
  beneficiaryAccount = null,
  storageAccount = null,
  activation = null,
  unpaidInvoice = null
} = {}) {
  const statements = [];
  return {
    statements,
    prepare(sql) {
      return {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          if (sql.includes("FROM purchases p")) return {
            id: "purchase-1", status: "pending", grossAmount: 12000, discountAmount: 0,
            netPaidAmount: 12000, providerFee: 0, sellerUserId: "seller",
            sellerRole: "seller", affiliateUserId: "affiliate", adminUserId: "admin"
          };
          if (sql.includes("FROM seller_storage_accounts")) return storageAccount;
          if (sql.includes("MIN(COALESCE(p.reviewed_at, p.created_at))")) return activation;
          if (sql.includes("FROM seller_storage_invoices")) return unpaidInvoice;
          if (sql.includes("FROM wallet_accounts wa JOIN users u")) return clearing;
          if (sql.includes("FROM wallet_accounts WHERE user_id")) return beneficiaryAccount;
          return null;
        }
      };
    }
  };
}

test("prepares balanced, idempotent wallet transactions for each commission beneficiary", async () => {
  const DB = mockDb();
  const result = await prepareCommissionPosting(DB, "purchase-1", "buyer", "2026-12-02T10:00:00.000Z");
  assert.equal(result.allocations.reduce((sum, item) => sum + item.amountMGA, 0), 12000);
  assert.equal(result.statements.filter(item => item.sql.includes("INSERT INTO commission_ledger")).length, 3);
  assert.equal(result.statements.filter(item => item.sql.includes("INSERT INTO wallet_transactions")).length, 3);
  assert.equal(result.statements.filter(item => item.sql.includes("INSERT INTO wallet_ledger_entries")).length, 6);
  assert.equal(result.statements.filter(item => item.sql.includes("UPDATE wallet_transactions SET status = 'posted'")).length, 3);
  const keys = result.statements.filter(item => item.sql.includes("INSERT INTO wallet_transactions")).map(item => item.args[1]);
  assert.deepEqual(keys, [
    "purchase-commission:purchase-1:seller:seller",
    "purchase-commission:purchase-1:affiliate:affiliate",
    "purchase-commission:purchase-1:admin:admin"
  ]);
  assert.ok(result.statements.filter(item => /commission_ledger|wallet_transactions|wallet_ledger_entries|wallet_accounts/.test(item.sql)).every(item => item.sql.includes("status = 'paid' AND paid_at = ?")));
});

test("unpaid storage invoice redirects seller's future commission before wallet posting", async () => {
  const DB = mockDb({
    unpaidInvoice: { id: "invoice-unpaid" }
  });
  const result = await prepareCommissionPosting(DB, "purchase-1", "buyer", "2026-12-02T10:00:00.000Z");
  assert.deepEqual(result.allocations, [
    { beneficiaryUserId: "admin", beneficiaryRole: "admin", amountMGA: 9000 },
    { beneficiaryUserId: "affiliate", beneficiaryRole: "affiliate", amountMGA: 3000 }
  ]);
});

test("seller commission resumes on sales after the storage invoice is paid", async () => {
  const DB = mockDb({
    storageAccount: {
      activatedAt: "2026-11-10T10:00:00.000Z",
      nextBillingAt: "2027-01-10T10:00:00.000Z"
    },
    unpaidInvoice: null
  });
  const result = await prepareCommissionPosting(DB, "purchase-1", "buyer", "2026-12-12T10:00:00.000Z");
  assert.deepEqual(result.allocations, [
    { beneficiaryUserId: "seller", beneficiaryRole: "seller", amountMGA: 6000 },
    { beneficiaryUserId: "affiliate", beneficiaryRole: "affiliate", amountMGA: 3000 },
    { beneficiaryUserId: "admin", beneficiaryRole: "admin", amountMGA: 3000 }
  ]);
});

test("fails closed when the clearing migration or a beneficiary wallet is unavailable", async () => {
  await assert.rejects(() => prepareCommissionPosting(mockDb({ clearing: null }), "purchase-1", "buyer", "2026-12-02T10:00:00.000Z"), /compensation MGA/);
  await assert.rejects(() => prepareCommissionPosting(mockDb({ beneficiaryAccount: { id: "frozen", status: "frozen" } }), "purchase-1", "buyer", "2026-12-02T10:00:00.000Z"), /gelé ou fermé/);
});

test("rejects inconsistent purchase totals and zero-value commission bases", () => {
  assert.throws(() => calculatePurchaseCommissions({
    netPaidMGA: 0, sellerUserId: "seller", sellerRole: "seller", adminUserId: "admin"
  }), TypeError);
  assert.throws(() => calculatePurchaseCommissions({
    netPaidMGA: -1, sellerUserId: "seller", sellerRole: "seller", adminUserId: "admin"
  }), TypeError);
});

test("admin-owned content preserves the affiliate half even when the admin owns the referral code", () => {
  assert.deepEqual(calculatePurchaseCommissions({
    netPaidMGA: 12000, sellerUserId: "admin", sellerRole: "admin",
    affiliateUserId: "admin", adminUserId: "admin"
  }).map(item => [item.beneficiaryRole, item.amountMGA]), [["affiliate", 6000], ["admin", 6000]]);
});


test("new seller free month starts at first product approval, not policy activation", async () => {
  const DB = mockDb({
    activation: {
      firstApprovedAt: "2026-12-20T10:00:00.000Z",
      policyEffectiveAt: "2026-12-05T15:19:56.521Z"
    }
  });
  const result = await prepareCommissionPosting(DB, "purchase-1", "buyer", "2026-12-25T10:00:00.000Z");
  assert.deepEqual(result.allocations, [
    { beneficiaryUserId: "seller", beneficiaryRole: "seller", amountMGA: 6000 },
    { beneficiaryUserId: "affiliate", beneficiaryRole: "affiliate", amountMGA: 3000 },
    { beneficiaryUserId: "admin", beneficiaryRole: "admin", amountMGA: 3000 }
  ]);
});

test("existing seller free month starts at policy activation when first approval predates it", async () => {
  const DB = mockDb({
    activation: {
      firstApprovedAt: "2026-11-01T10:00:00.000Z",
      policyEffectiveAt: "2026-12-05T15:19:56.521Z"
    }
  });
  const result = await prepareCommissionPosting(DB, "purchase-1", "buyer", "2027-01-06T10:00:00.000Z");
  assert.deepEqual(result.allocations, [
    { beneficiaryUserId: "admin", beneficiaryRole: "admin", amountMGA: 9000 },
    { beneficiaryUserId: "affiliate", beneficiaryRole: "affiliate", amountMGA: 3000 }
  ]);
});
