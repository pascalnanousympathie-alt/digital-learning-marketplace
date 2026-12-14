const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
import { isStoredMediaMimeType } from "../../_shared/media-types.js";
import { withCoverSchema } from "../../_shared/product-cover.js";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": status === 200 ? "public, max-age=30, s-maxage=60" : "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestGet({ env, params }) {
  const productId = typeof params?.id === "string" ? params.id : "";
  if (!UUID.test(productId)) return json({ error: "Identifiant produit invalide." }, 400);
  if (!env.DB) return json({ error: "Catalogue indisponible." }, 503);

  try {
    const product = await withCoverSchema(hasSchema=>env.DB.prepare(`
      SELECT p.id, p.title, p.description, p.category, p.price_mga AS priceMga,
        p.created_at AS createdAt, u.display_name AS seller
        ${hasSchema?", EXISTS (SELECT 1 FROM media_assets c WHERE c.product_id=p.id AND c.is_cover=1 AND c.review_status='approved') AS hasCover":""}
      FROM products p
      JOIN users u ON u.id = p.owner_user_id
      WHERE p.id = ? AND p.status = 'approved'
      LIMIT 1
    `).bind(productId).first());
    if (!product) return json({ error: "Contenu introuvable." }, 404);

    const result = await withCoverSchema(hasSchema=>env.DB.prepare(`
      SELECT id, media_type AS type, original_filename AS filename,
        mime_type AS mimeType, byte_size AS byteSize,
        duration_seconds AS durationSeconds
      FROM media_assets
      WHERE product_id = ? AND review_status = 'approved' ${hasSchema?"AND is_cover=0":""}
      ORDER BY created_at ASC, id ASC
    `).bind(productId).all());

    const media = (result.results || []).filter(item =>
      isStoredMediaMimeType(item.mimeType) &&
      typeof item.filename === "string" &&
      Number.isSafeInteger(Number(item.byteSize)) &&
      Number(item.byteSize) >= 0
    ).map(item => ({
      id: item.id,
      type: item.type,
      filename: item.filename,
      mimeType: item.mimeType,
      byteSize: Number(item.byteSize),
      durationSeconds: Math.max(0, Number(item.durationSeconds) || 0)
    }));

    return json({ product: { ...product, priceMga: Number(product.priceMga), media } });
  } catch {
    return json({ error: "Fiche produit temporairement indisponible." }, 503);
  }
}
