import test from "node:test";
import assert from "node:assert/strict";
import { getContentStats, formatBytes, formatDuration, netPaidAmount, computeCommissionSplit, canSubmitProduct, isPublicProduct, buildReferralUrl } from "../public/assets/domain.js";

test("les statistiques media sont derivees des metadonnees", () => {
  assert.deepEqual(getContentStats([
    { type: "video", durationSeconds: 1200, bytes: 2048 },
    { type: "pdf", bytes: 1024 },
    { type: "video", durationSeconds: 600, bytes: 4096 },
    { type: "document", bytes: 512 }
  ]), { videos: 2, documents: 2, durationSeconds: 1800, bytes: 7680 });
});

test("admin owner et affilié: 50/50", () => {
  assert.deepEqual(computeCommissionSplit({ grossAmount: 10000, ownerType: "admin" }), {
    gross: 10000, discount: 0, net: 10000, providerFee: 0, seller: 0, affiliate: 5000, admin: 5000, total: 10000
  });
});

test("vendeur tiers avec affilié externe: 50/25/25", () => {
  const split = computeCommissionSplit({ grossAmount: 10000, ownerType: "seller" });
  assert.deepEqual([split.seller, split.affiliate, split.admin, split.total], [5000, 2500, 2500, 10000]);
});

test("vendeur affilié lui-même: 50/50", () => {
  const split = computeCommissionSplit({ grossAmount: 10001, sellerIsAffiliate: true });
  assert.deepEqual([split.seller, split.affiliate, split.admin, split.total], [5000, 0, 5001, 10001]);
});

test("calcul sur net après remise; frais prestataire séparés", () => {
  const split = computeCommissionSplit({ grossAmount: 12000, discountAmount: 2000, providerFee: 350 });
  assert.deepEqual([split.net, split.providerFee, split.seller, split.affiliate, split.admin], [10000, 350, 5000, 2500, 2500]);
  assert.equal(netPaidAmount(12000, 2000), 10000);
});

test("vendeur autorisé seulement après un achat terminé", () => {
  assert.equal(canSubmitProduct(0), false);
  assert.equal(canSubmitProduct(1), true);
});

test("seuls les produits approuvés sont publics", () => {
  assert.equal(isPublicProduct({ status: "pending" }), false);
  assert.equal(isPublicProduct({ status: "approved" }), true);
});

test("formats de durée et taille", () => {
  assert.equal(formatDuration(3660), "1 h 01 min");
  assert.equal(formatBytes(1024), "1 Ko");
});

test("un seul code global de parrainage produit une URL", () => {
  assert.equal(buildReferralUrl("https://example.test", "MADA2026"), "https://example.test/catalogue?ref=MADA2026");
});

test("refuse les montants invalides", () => {
  assert.throws(() => netPaidAmount(100, 120), TypeError);
});
