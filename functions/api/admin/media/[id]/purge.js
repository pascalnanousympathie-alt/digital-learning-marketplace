import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../../_shared/rbac.js";
import { readBoundedJson } from "../../../../_shared/http.js";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXTENSION_BY_MIME = Object.freeze({ "application/pdf": "pdf", "video/mp4": "mp4", "video/webm": "webm" });

function validObjectKey(value, productId, mediaId, mimeType) {
  const extension = EXTENSION_BY_MIME[mimeType];
  return Boolean(extension && UUID.test(productId || "") && UUID.test(mediaId || "") &&
    value === `products/${productId}/${mediaId}.${extension}`);
}
export async function onRequestPost({ request, env, params }) {
  let admin;
  try { admin = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  if (!hasAnyRole(admin, ["admin"])) return forbiddenResponse();
  if (!env?.DB) return json({ error: "Base de données indisponible." }, 503);

  const mediaId = params?.id || "";
  if (!/^[0-9a-f-]{36}$/i.test(mediaId)) return json({ error: "Identifiant média invalide." }, 400);
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "Content-Type application/json requis." }, 415);
  }

  const parsed = await readBoundedJson(request, 4096);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body) || body.confirm !== true) {
    return json({ error: "Confirmation explicite requise." }, 400);
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 5 || reason.length > 1000) {
    return json({ error: "Un motif de purge de 5 à 1000 caractères est requis." }, 400);
  }

  let media;
  try {
    media = await env.DB.prepare(`
      SELECT m.id, m.product_id, m.private_object_key, m.mime_type, m.review_status, m.purged_at,
             p.status AS product_status
      FROM media_assets m
      JOIN products p ON p.id = m.product_id
      WHERE m.id = ?
      LIMIT 1
    `).bind(mediaId).first();
  } catch {
    return json({ error: "Vérification du média indisponible." }, 503);
  }
  if (!media) return json({ error: "Média introuvable." }, 404);
  if (media.review_status !== "rejected" || media.product_status !== "rejected" || media.purged_at) {
    return json({ error: "Seuls les médias d'un produit rejeté, eux-mêmes rejetés et non purgés, sont éligibles." }, 409);
  }
  if (!validObjectKey(media.private_object_key, media.product_id, media.id, media.mime_type)) {
    return json({ error: "Référence d'objet privé invalide; aucune purge créée." }, 409);
  }

  try {
    const paid = await env.DB.prepare(`
      SELECT id FROM purchases WHERE product_id = ? AND status = 'paid' LIMIT 1
    `).bind(media.product_id).first();
    if (paid) return json({ error: "Purge bloquée : un achat payé est associé à ce produit." }, 409);
  } catch {
    return json({ error: "Vérification des droits d'achat indisponible." }, 503);
  }

  const jobId = crypto.randomUUID();
  const requestedAt = new Date().toISOString();
  try {
    const results = await env.DB.batch([
      env.DB.prepare(`
        INSERT OR IGNORE INTO media_purge_jobs
          (id, media_id, product_id, object_key, reason, requested_by, status, created_at, updated_at)
        SELECT ?, ?, ?, ?, ?, ?, 'pending', ?, ?
        WHERE EXISTS (
          SELECT 1
          FROM media_assets m
          JOIN products p ON p.id = m.product_id
          WHERE m.id = ? AND m.product_id = ?
            AND m.review_status = 'rejected'
            AND m.purged_at IS NULL
            AND p.status = 'rejected'
            AND NOT EXISTS (
              SELECT 1 FROM purchases x
              WHERE x.product_id = m.product_id AND x.status = 'paid'
            )
        )
      `).bind(jobId, media.id, media.product_id, media.private_object_key, reason, admin.id, requestedAt, requestedAt, media.id, media.product_id),
      env.DB.prepare(`
        INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        SELECT ?, ?, 'rejected_media_purge_requested', 'media_asset', ?, ?
        WHERE EXISTS (SELECT 1 FROM media_purge_jobs WHERE id = ?)
      `).bind(
        crypto.randomUUID(), admin.id, media.id,
        JSON.stringify({ productId: media.product_id, reason, jobId }),
        jobId
      )
    ]);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) {
      return json({ error: "Une purge existe déjà ou le média n'est plus éligible." }, 409);
    }
  } catch {
    return json({ error: "La demande de purge n'a pas été enregistrée; aucun objet n'a été supprimé." }, 503);
  }

  return json({ ok: true, jobId, mediaId, status: "pending", deletionPerformed: false }, 202);
}
