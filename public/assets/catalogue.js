const CATEGORIES = new Set(["Business", "Numérique", "Design", "Développement"]);

export function normalizeCatalogueProduct(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const id = typeof item.id === "string" ? item.id : "";
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const category = typeof item.category === "string" ? item.category : "";
  const priceMga = Number(item.price_mga);
  if (!id || id.length > 128 || !title || title.length > 120 ||
      !CATEGORIES.has(category) || !Number.isSafeInteger(priceMga) || priceMga < 0) {
    return null;
  }

  return {
    id,
    title,
    description: typeof item.description === "string" ? item.description : "",
    category,
    seller: typeof item.seller === "string" ? item.seller : "Académie Numérique",
    priceMga,
    videoCount: Math.max(0, Number(item.video_count) || 0),
    documentCount: Math.max(0, Number(item.document_count) || 0),
    durationSeconds: Math.max(0, Number(item.duration_seconds) || 0),
    byteSize: Math.max(0, Number(item.byte_size) || 0)
  };
}

export function filterCatalogueProducts(products, category = "Tous", search = "") {
  const needle = String(search).trim().toLocaleLowerCase("fr");
  return products.filter(product => {
    const matchesCategory = category === "Tous" || product.category === category;
    const haystack = `${product.title} ${product.description} ${product.seller}`.toLocaleLowerCase("fr");
    return matchesCategory && (!needle || haystack.includes(needle));
  });
}

export function buildCataloguePageUrl({ offset = 0, limit = 50, category = "Tous", query = "" } = {}) {
  const safeOffset = Number.isSafeInteger(offset) && offset >= 0 ? offset : 0;
  const safeLimit = Number.isSafeInteger(limit) ? Math.min(50, Math.max(1, limit)) : 50;
  const params = new URLSearchParams({ limit: String(safeLimit), offset: String(safeOffset) });
  if (CATEGORIES.has(category)) params.set("category", category);
  const search = String(query).trim();
  if (search) params.set("q", search.slice(0, 80));
  return `/api/products?${params.toString()}`;
}

export function mergeCataloguePage(existing, incoming, reset = false) {
  const merged = reset ? [] : [...existing];
  const seen = new Set(merged.map(product => product.id));
  for (const row of incoming) {
    const product = normalizeCatalogueProduct(row);
    if (product && !seen.has(product.id)) {
      seen.add(product.id);
      merged.push(product);
    }
  }
  return merged;
}

export function cataloguePageHasMore(rows, limit = 50) {
  return Array.isArray(rows) && rows.length === limit;
}

export function validBscWalletAddress(address) {
  return typeof address === "string" && /^0x[0-9a-fA-F]{40}$/.test(address);
}

export function validBscTransactionHash(hash) {
  return typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash);
}
