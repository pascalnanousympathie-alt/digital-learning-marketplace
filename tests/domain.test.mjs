import test from "node:test";
import assert from "node:assert/strict";
import { getContentStats, formatBytes, formatDuration, formatWalletUnits, netPaidAmount, computeCommissionSplit, canSubmitProduct, isPublicProduct, canAttemptMediaApproval, buildReferralUrl, setMediaReviewStatus, normalizeCatalogueItem, tokenUnitsFromDisplay, encodeErc20TransferData } from "../public/assets/domain.js";
import { escapeLikePattern } from "../functions/api/products.js";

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

test("l'interface bloque l'approbation des fichiers quand le binding antivirus est absent", () => {
  assert.equal(canAttemptMediaApproval([], "not-configured"), false);
  assert.equal(canAttemptMediaApproval([{ id: "media-1" }], "not-configured"), false);
  assert.equal(canAttemptMediaApproval([{ id: "media-1" }], null), false);
  assert.equal(canAttemptMediaApproval([{ id: "media-1" }], "configured"), false);
  assert.equal(canAttemptMediaApproval(null, "configured"), false);
  assert.equal(canAttemptMediaApproval(undefined, "configured"), false);
});

test("l'approbation et le refus sont propagés aux médias sans mutation", () => {
  const pending = [{ name: "cours.mp4", status: "pending" }, { name: "support.pdf", status: "pending" }];
  assert.deepEqual(setMediaReviewStatus(pending, "approved").map(item => item.status), ["approved", "approved"]);
  assert.deepEqual(setMediaReviewStatus(pending, "rejected").map(item => item.status), ["rejected", "rejected"]);
  assert.deepEqual(pending.map(item => item.status), ["pending", "pending"]);
  assert.throws(() => setMediaReviewStatus(pending, "published"), TypeError);
});

test("la recherche SQL échappe les jokers %, _ et le backslash", () => {
  const slash = String.fromCharCode(92);
  const input = "module_100%" + slash + "done";
  const expected = "module" + slash + "_100" + slash + "%" + slash + slash + "done";
  assert.equal(escapeLikePattern(input), expected);
});

test("formats de durée et taille", () => {
  assert.equal(formatDuration(3660), "1 h 01 min");
  assert.equal(formatBytes(1024), "1 Ko");
});

test("formate les soldes natifs sans inventer de décimales ni de conversion FX", () => {
  const number = value => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value);
  assert.equal(formatWalletUnits("MGA", 1200), number(1200) + " Ar");
  assert.equal(formatWalletUnits("USDT", 2500000), number(2500000) + " unités mineures USDT");
  assert.throws(() => formatWalletUnits("USDT", -1), TypeError);
  assert.throws(() => formatWalletUnits("usd$", 10), TypeError);
  assert.throws(() => formatWalletUnits("MGA", 1.5), TypeError);
});

test("un seul code global de parrainage produit une URL", () => {
  assert.equal(buildReferralUrl("https://example.test", "MADA2026"), "https://example.test/?ref=MADA2026");
});

test("refuse les montants invalides", () => {
  assert.throws(() => netPaidAmount(100, 120), TypeError);
});


test("normalise les produits approuvés de l'API catalogue et leurs statistiques", () => {
  const product = normalizeCatalogueItem({
    id: "product-42",
    title: "Formation test",
    description: "Description vérifiée",
    category: "Numérique",
    price_mga: 25000,
    seller: "Vendeur test",
    video_count: 3,
    document_count: 2,
    duration_seconds: 5400,
    byte_size: 1234567
  });
  assert.deepEqual(
    { id: product.id, title: product.title, price: product.price, seller: product.seller, stats: product.stats, status: product.status, source: product.source },
    { id: "product-42", title: "Formation test", price: 25000, seller: "Vendeur test",
      stats: { videos: 3, documents: 2, durationSeconds: 5400, bytes: 1234567 }, status: "approved", source: "api" }
  );
});

test("normalise les compteurs invalides en zéro sans accepter un prix invalide", () => {
  const product = normalizeCatalogueItem({
    id: "product-43", title: "Produit", category: "Business", seller: "Vendeur", price_mga: 1000,
    video_count: -1, document_count: "x", duration_seconds: 2.5, byte_size: null
  });
  assert.deepEqual(product.stats, { videos: 0, documents: 0, durationSeconds: 0, bytes: 0 });
  assert.throws(() => normalizeCatalogueItem({ id: "x", title: "Produit", category: "Business", seller: "Vendeur", price_mga: -1 }), TypeError);
  assert.throws(() => normalizeCatalogueItem({ id: "x", title: "Produit", category: "Unknown", seller: "Vendeur", price_mga: 1000 }), TypeError);
});

test("converts a BSC-USD display quote to exact 18-decimal token units", () => {
  assert.equal(tokenUnitsFromDisplay("2.4", 18), "2400000000000000000");
  assert.equal(tokenUnitsFromDisplay("0.000001", 18), "1000000000000");
  assert.equal(tokenUnitsFromDisplay("1.250000", 18), "1250000000000000000");
});

test("encodes ERC-20 transfer calldata and rejects unsafe values", () => {
  const data = encodeErc20TransferData("0x1111111111111111111111111111111111111111", "2400000000000000000");
  assert.equal(data.slice(0, 10), "0xa9059cbb");
  assert.equal(data.slice(10, 74), "1111111111111111111111111111111111111111".padStart(64, "0"));
  assert.equal(data.slice(74), (2400000000000000000n).toString(16).padStart(64, "0"));
  assert.throws(() => tokenUnitsFromDisplay("1.0000001", 6), TypeError);
  assert.throws(() => tokenUnitsFromDisplay("-1", 18), TypeError);
  assert.throws(() => encodeErc20TransferData("0xinvalid", "1"), TypeError);
  assert.throws(() => encodeErc20TransferData("0x1111111111111111111111111111111111111111", "0"), TypeError);
});

import {validateSellerFileSelection,sellerDepositLabel,SELLER_MAX_FILES,SELLER_MAX_FILE_BYTES} from "../public/assets/domain.js";
import {MAX_SCANNABLE_MEDIA_BYTES} from "../functions/_shared/media-limits.js";
test("seller preflight rejects oversize, empty, duplicate and excess files before submission",()=>{
  assert.equal(SELLER_MAX_FILE_BYTES,MAX_SCANNABLE_MEDIA_BYTES);
  assert.equal(SELLER_MAX_FILES,30);
  const f={name:"fixture.pdf",size:8,lastModified:1,type:"application/pdf"};
  validateSellerFileSelection([]);validateSellerFileSelection([{...f,size:SELLER_MAX_FILE_BYTES}]);
  assert.throws(()=>validateSellerFileSelection([{...f,size:0}]),/vides/);
  assert.throws(()=>validateSellerFileSelection([{...f,size:SELLER_MAX_FILE_BYTES+1}]),/2 Gio/);
  assert.throws(()=>validateSellerFileSelection([f,{...f}]),/plusieurs fois/);
  assert.throws(()=>validateSellerFileSelection(Array.from({length:31},(_,i)=>({...f,name:String(i)}))),/30 fichiers/);
});
test("seller status never treats a clean scan as publication",()=>{
  assert.equal(sellerDepositLabel({status:"pending",fileCount:1,cleanCount:1}),"En attente de modération");
  assert.equal(sellerDepositLabel({status:"pending",canCompleteEmpty:true,unfinishedTransfers:1}),"Transfert à vérifier");
  assert.equal(sellerDepositLabel({status:"pending",issueCount:1}),"Contrôle à revoir");
  assert.equal(sellerDepositLabel({status:"pending",canCompleteEmpty:true}),"Dépôt à compléter");
  assert.equal(sellerDepositLabel({status:"approved"}),"Publié");
  assert.equal(sellerDepositLabel({status:"rejected"}),"Refusé");
});

test("moderation requires non-cover content and complete inspection evidence for every file",()=>{
  const ok={id:"pdf",scanStatus:"clean",inspectionVerified:1};
  const ready=files=>canAttemptMediaApproval(files,"configured");
  assert.equal(ready([ok]),true);
  assert.equal(ready([{...ok,cover:1}]),false);
  assert.equal(ready([]),false);
  for(const file of [null,{scanStatus:"pending"},{...ok,inspectionVerified:0},
    {...ok,scanJobStatus:"running"},{...ok,scanStatus:"error"},{...ok,scanJobStatus:"pending"},
    {cover:1,scanStatus:"infected"}])assert.equal(ready([ok,file]),false);
});
