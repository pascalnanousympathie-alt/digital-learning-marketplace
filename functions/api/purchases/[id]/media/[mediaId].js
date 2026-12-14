import { authenticateRequest, authErrorResponse } from "../../../../_shared/rbac.js";
import { getMediaBucket } from "../../../../_shared/b2-storage.js";
import { withCoverSchema } from "../../../../_shared/product-cover.js";
import { isSafeInlineMediaType, isSafeMediaObjectKey, isStoredMediaMimeType } from "../../../../_shared/media-types.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function errorResponse(payload, status) {
  return Response.json(payload, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestGet({ request, env, params }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  const purchaseId = typeof params?.id === "string" ? params.id : "";
  const mediaId = typeof params?.mediaId === "string" ? params.mediaId : "";
  if (!UUID.test(purchaseId) || !UUID.test(mediaId)) {
    return errorResponse({ error: "Identifiant invalide." }, 400);
  }
  let object;
  const readEntitlement = () => withCoverSchema(hasSchema=>env.DB.prepare(`
      SELECT m.product_id AS productId, m.private_object_key AS objectKey,
             m.original_filename AS filename, m.mime_type AS mimeType,
             m.byte_size AS byteSize
      FROM purchases p
      JOIN products pr ON pr.id = p.product_id AND pr.status = 'approved'
      JOIN media_assets m ON m.product_id = pr.id AND m.id = ? AND m.review_status = 'approved' ${hasSchema?"AND m.is_cover=0":""}
      WHERE p.id = ? AND p.buyer_user_id = ? AND p.status = 'paid'
      LIMIT 1
    `).bind(mediaId, purchaseId, user.id).first());
  const cancelObject = async () => {
    try { await object?.body?.cancel(); } catch { /* Never expose unapproved object bytes. */ }
    object = undefined;
  };
  try {
    const media = await readEntitlement();
    if (!media) return errorResponse({ error: "Achat ou fichier introuvable, non payé ou non autorisé." }, 404);
    const mediaBucket = getMediaBucket(env);
    if (!mediaBucket) {
      return errorResponse({ error: "Stockage privé non configuré." }, 503);
    }
    if (!isStoredMediaMimeType(media.mimeType) ||
        !isSafeMediaObjectKey(media.productId, mediaId, media.objectKey, media.mimeType)) {
      return errorResponse({ error: "Type ou référence de fichier non autorisé." }, 415);
    }
    const expectedSize = Number(media.byteSize);
    if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0) {
      return errorResponse({ error: "Taille du média invalide." }, 409);
    }
    object = await mediaBucket.get(media.objectKey);
    if (!object) return errorResponse({ error: "Fichier indisponible." }, 404);
    if (!Number.isSafeInteger(object.size) || object.size !== expectedSize) {
      await cancelObject();
      return errorResponse({ error: "La taille de l'objet privé ne correspond pas aux métadonnées du média." }, 409);
    }
    // The private storage read can be slow. Recheck the same buyer entitlement
    // and exact metadata before handing out a stream. A completed refund,
    // chargeback, moderation change or changed media binding during that
    // read must not expose the object. This cannot recall bytes already sent.
    const current = await readEntitlement();
    if (!current) {
      await cancelObject();
      return errorResponse({ error: "Achat ou fichier introuvable, non payé ou non autorisé." }, 404);
    }
    if (current.productId !== media.productId || current.objectKey !== media.objectKey ||
        current.mimeType !== media.mimeType || current.filename !== media.filename ||
        Number(current.byteSize) !== expectedSize) {
      await cancelObject();
      return errorResponse({ error: "Le fichier a changé pendant la vérification. Réessayez." }, 409);
    }
    const fallback = "contenu";
    const filename = String(media.filename || fallback).replace(/[\\"\r\n]/g, "_").slice(0, 160) || fallback;
    const inline = isSafeInlineMediaType(media.mimeType);
    const disposition = new URL(request.url).searchParams.get("download") === "1" || !inline ? "attachment" : "inline";
    const asciiFilename = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const encodedFilename = encodeURIComponent(filename).replace(/[\'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
    const headers = new Headers({
      "Content-Type": inline ? media.mimeType : "application/octet-stream",
      "Content-Disposition": `${disposition}; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    });
    headers.set("Content-Length", String(object.size));
    const response = new Response(object.body, { status: 200, headers });
    object = undefined; // Ownership passes to the response, not to the cleanup path.
    return response;
  } catch {
    await cancelObject();
    return errorResponse({ error: "Lecture sécurisée du contenu indisponible." }, 503);
  }
}
