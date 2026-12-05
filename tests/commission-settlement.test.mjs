import test from "node:test";
import assert from "node:assert/strict";
import { buildCommissionAllocations } from "../functions/_shared/commission.js";

const ids = { seller: "seller-1", affiliate: "affiliate-1", admin: "admin-1" };
const total = rows => rows.reduce((sum, row) => sum + row.amountMGA, 0);

test("admin-owned product with external affiliate is split 50/50", () => {
  const rows = buildCommissionAllocations({
    netPaidMga: 10001, ownerUserId: ids.admin, ownerRole: "admin",
    referrerUserId: ids.affiliate
  });
  assert.deepEqual(rows, [
    { beneficiaryUserId: ids.affiliate, beneficiaryRole: "affiliate", amountMGA: 5000 },
    { beneficiaryUserId: ids.admin, beneficiaryRole: "admin", amountMGA: 5001 }
  ]);
  assert.equal(total(rows), 10001);
});

test("admin-owned product without an external affiliate belongs 100% to admin", () => {
  const rows = buildCommissionAllocations({
    netPaidMga: 10000, ownerUserId: ids.admin, ownerRole: "admin",
    referrerUserId: ids.admin
  });
  assert.deepEqual(rows, [
    { beneficiaryUserId: ids.admin, beneficiaryRole: "admin", amountMGA: 10000 }
  ]);
});

test("third-party seller with external affiliate uses 50/25/25 and admin gets rounding remainder", () => {
  const rows = buildCommissionAllocations({
    netPaidMga: 10003, ownerUserId: ids.seller, ownerRole: "seller",
    referrerUserId: ids.affiliate, adminUserId: ids.admin
  });
  assert.deepEqual(rows, [
    { beneficiaryUserId: ids.seller, beneficiaryRole: "seller", amountMGA: 5001 },
    { beneficiaryUserId: ids.affiliate, beneficiaryRole: "affiliate", amountMGA: 2500 },
    { beneficiaryUserId: ids.admin, beneficiaryRole: "admin", amountMGA: 2502 }
  ]);
  assert.equal(total(rows), 10003);
});

test("seller who referred the buyer receives 50/50 with admin", () => {
  const rows = buildCommissionAllocations({
    netPaidMga: 10001, ownerUserId: ids.seller, ownerRole: "seller",
    referrerUserId: ids.seller, adminUserId: ids.admin
  });
  assert.deepEqual(rows, [
    { beneficiaryUserId: ids.seller, beneficiaryRole: "seller", amountMGA: 5000 },
    { beneficiaryUserId: ids.admin, beneficiaryRole: "admin", amountMGA: 5001 }
  ]);
});

test("seller without affiliate receives 50/50 with admin", () => {
  const rows = buildCommissionAllocations({
    netPaidMga: 10000, ownerUserId: ids.seller, ownerRole: "seller",
    adminUserId: ids.admin
  });
  assert.equal(total(rows), 10000);
  assert.deepEqual(rows.map(row => row.amountMGA), [5000, 5000]);
});

test("administrator can also be the referrer without losing either recorded role", () => {
  const rows = buildCommissionAllocations({
    netPaidMga: 10000, ownerUserId: ids.seller, ownerRole: "seller",
    referrerUserId: ids.admin, adminUserId: ids.admin
  });
  assert.deepEqual(rows, [
    { beneficiaryUserId: ids.seller, beneficiaryRole: "seller", amountMGA: 5000 },
    { beneficiaryUserId: ids.admin, beneficiaryRole: "affiliate", amountMGA: 2500 },
    { beneficiaryUserId: ids.admin, beneficiaryRole: "admin", amountMGA: 2500 }
  ]);
});

test("invalid MGA values and missing platform admin fail closed", () => {
  assert.throws(() => buildCommissionAllocations({
    netPaidMga: -1, ownerUserId: ids.seller, ownerRole: "seller", adminUserId: ids.admin
  }), TypeError);
  assert.throws(() => buildCommissionAllocations({
    netPaidMga: 100, ownerUserId: ids.seller, ownerRole: "seller"
  }), /administrateur/);
});
