import { authenticateRequest, authErrorResponse } from "../../_shared/rbac.js";
import { withCoverSchema } from "../../_shared/product-cover.js";

export async function onRequestGet({ request, env }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  try {
    const result = await withCoverSchema(hasSchema=>env.DB.prepare(`
      SELECT p.id AS purchaseId, p.product_id AS productId, p.paid_at AS paidAt,
        pr.title, pr.description, pr.category, pr.owner_user_id AS sellerId,
        m.id AS mediaId, m.media_type AS mediaType, m.original_filename AS filename,
        m.mime_type AS mimeType, m.byte_size AS byteSize
      FROM purchases p
      JOIN products pr ON pr.id = p.product_id AND pr.status = 'approved'
      LEFT JOIN media_assets m ON m.product_id = pr.id AND m.review_status = 'approved' ${hasSchema?"AND m.is_cover=0":""}
      WHERE p.buyer_user_id = ? AND p.status = 'paid'
      ORDER BY p.paid_at DESC, p.created_at DESC, m.created_at ASC
    `).bind(user.id).all());
    const purchases = new Map();
    for (const row of result.results || []) {
      let item = purchases.get(row.purchaseId);
      if (!item) {
        item = { purchaseId: row.purchaseId, productId: row.productId, paidAt: row.paidAt, title: row.title, description: row.description, category: row.category, media: [] };
        purchases.set(row.purchaseId, item);
      }
      if (row.mediaId) item.media.push({ id: row.mediaId, type: row.mediaType, filename: row.filename, mimeType: row.mimeType, byteSize: Number(row.byteSize) || 0 });
    }
    return Response.json({ items: [...purchases.values()] }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ error: "Impossible de charger votre bibliothèque." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
