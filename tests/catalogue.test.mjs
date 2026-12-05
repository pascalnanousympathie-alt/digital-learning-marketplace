import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCatalogueProduct,
  filterCatalogueProducts,
  buildCataloguePageUrl,
  mergeCataloguePage,
  cataloguePageHasMore,
  validBscWalletAddress,
  validBscTransactionHash
} from "../public/assets/catalogue.js";

const raw = {
  id: "product-123",
  title: "Cours de développement",
  description: "Apprendre les bases du web",
  category: "Développement",
  seller: "Créateur",
  price_mga: 25000,
  video_count: 3,
  document_count: 2,
  duration_seconds: 5400,
  byte_size: 1024000
};

test("normalizes a real approved catalogue API item", () => {
  assert.deepEqual(normalizeCatalogueProduct(raw), {
    id: "product-123",
    title: "Cours de développement",
    description: "Apprendre les bases du web",
    category: "Développement",
    seller: "Créateur",
    priceMga: 25000,
    videoCount: 3,
    documentCount: 2,
    durationSeconds: 5400,
    byteSize: 1024000
  });
});

test("ignores malformed catalogue rows rather than rendering fabricated items", () => {
  assert.equal(normalizeCatalogueProduct(null), null);
  assert.equal(normalizeCatalogueProduct([]), null);
  assert.equal(normalizeCatalogueProduct({ ...raw, price_mga: -1 }), null);
  assert.equal(normalizeCatalogueProduct({ ...raw, price_mga: 12.5 }), null);
  assert.equal(normalizeCatalogueProduct({ ...raw, category: "Autre" }), null);
  assert.equal(normalizeCatalogueProduct({ ...raw, id: "" }), null);
});

test("filters only server-backed catalogue rows by category and search", () => {
  const products = [
    normalizeCatalogueProduct(raw),
    normalizeCatalogueProduct({ ...raw, id: "p2", category: "Business", title: "Créer une entreprise" })
  ];
  assert.equal(filterCatalogueProducts(products, "Tous", "").length, 2);
  assert.equal(filterCatalogueProducts(products, "Business", "").length, 1);
  assert.equal(filterCatalogueProducts(products, "Tous", "DÉVELOPPEMENT")[0].id, "product-123");
  assert.equal(filterCatalogueProducts(products, "Design", "").length, 0);
});


test("builds safe server-side catalogue page URLs with search and category filters", () => {
  const url = new URL(buildCataloguePageUrl({
    offset: 50,
    limit: 100,
    category: "Développement",
    query: "  gestion de projet  "
  }), "https://marketplace.test");
  assert.equal(url.pathname, "/api/products");
  assert.equal(url.searchParams.get("limit"), "50");
  assert.equal(url.searchParams.get("offset"), "50");
  assert.equal(url.searchParams.get("category"), "Développement");
  assert.equal(url.searchParams.get("q"), "gestion de projet");
  const safe = new URL(buildCataloguePageUrl({ offset: -1, limit: 0, category: "unknown", query: "" }), "https://marketplace.test");
  assert.equal(safe.searchParams.get("offset"), "0");
  assert.equal(safe.searchParams.get("limit"), "1");
  assert.equal(safe.searchParams.has("category"), false);
});

test("merges subsequent catalogue pages without duplicate products", () => {
  const firstPage = mergeCataloguePage([], [raw, { ...raw, id: "product-2", title: "Deuxième cours" }], true);
  const secondPage = mergeCataloguePage(firstPage, [
    { ...raw, id: "product-2", title: "Duplicated row" },
    { ...raw, id: "product-3", title: "Troisième cours" },
    { ...raw, id: "invalid", category: "Unknown" }
  ]);
  assert.deepEqual(secondPage.map(product => product.id), ["product-123", "product-2", "product-3"]);
  const replaced = mergeCataloguePage(secondPage, [{ ...raw, id: "fresh", title: "Catalogue rechargé" }], true);
  assert.deepEqual(replaced.map(product => product.id), ["fresh"]);
});

test("detects whether another catalogue page may exist from the raw server page size", () => {
  assert.equal(cataloguePageHasMore(Array(50).fill(raw), 50), true);
  assert.equal(cataloguePageHasMore([raw], 50), false);
  assert.equal(cataloguePageHasMore(null, 50), false);
});

test("validates EIP-1193 BNB wallet addresses and transaction hashes", () => {
  assert.equal(validBscWalletAddress("0x" + "a".repeat(40)), true);
  assert.equal(validBscWalletAddress("0x" + "a".repeat(39)), false);
  assert.equal(validBscWalletAddress("not-an-address"), false);
  assert.equal(validBscTransactionHash("0x" + "b".repeat(64)), true);
  assert.equal(validBscTransactionHash("0x" + "b".repeat(63)), false);
  assert.equal(validBscTransactionHash("0x" + "z".repeat(64)), false);
});
