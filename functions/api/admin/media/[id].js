import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../_shared/rbac.js";
import { getMediaBucket } from "../../../_shared/b2-storage.js";
import { isSafeInlineMediaType, isSafeMediaObjectKey, isStoredMediaMimeType } from "../../../_shared/media-types.js";

const REVIEW_ROLES = ["moderator", "admin"];
const SAFE_TYPES = new Set(["application/pdf", "video/mp4", "video/webm"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXTENSION_BY_MIME = Object.freeze({ "application/pdf": "pdf", "video/mp4": "mp4", "video/webm": "webm" });

export async function onRequestGet({ request, env, params }) {
  let reviewer;
  try {
    const user = await authenticateRequest(request, env);
    reviewer = hasAnyRole(user, REVIEW_ROLES) ? user : null;
  } catch (error) {
    return authErrorResponse(error);
  }
  if (!reviewer) return forbiddenResponse();
  const mediaBucket = getMediaBucket(env);
  if (!mediaBucket) {
    return Response.json({ error: "Stockage privé des médias non configuré." }, {
      status: 503, headers: { "Cache-Control": "no-store" }
    });
  }

  const mediaId = typeof params?.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(mediaId)) {
    return Response.json({ error: "Identifiant média invalide." }, {
      status: 400, headers: { "Cache-Control": "no-store" }
    });
  }

  try {
    const media = await env.DB.prepare(`
      SELECT id, product_id AS productId, private_object_key AS objectKey,
             mime_type AS mimeType, byte_size AS byteSize
      FROM media_assets
      WHERE id = ? AND review_status = 'pending'
      LIMIT 1
    `).bind(mediaId).first();
    if (!media) {
      return Response.json({ error: "Média introuvable ou déjà traité." }, {
        status: 404, headers: { "Cache-Control": "no-store" }
      });
    }
    if (!isStoredMediaMimeType(media.mimeType) ||
        !isSafeMediaObjectKey(media.productId, mediaId, media.objectKey, media.mimeType) || !UUID.test(media.id || "")) {
      return Response.json({ error: "Métadonnées ou référence de stockage non autorisées." }, {
        status: 415, headers: { "Cache-Control": "no-store" }
      });
    }
    const expectedSize = Number(media.byteSize);
    if (!Number.isSafeInteger(expectedSize) || expectedSize <= 0) {
      return Response.json({ error: "Taille de média invalide." }, {
        status: 409, headers: { "Cache-Control": "no-store" }
      });
    }

    const object = await mediaBucket.get(media.objectKey);
    if (!object) {
      return Response.json({ error: "Fichier média introuvable dans le stockage." }, {
        status: 404, headers: { "Cache-Control": "no-store" }
      });
    }
    if (!Number.isSafeInteger(object.size) || object.size !== expectedSize) {
      try { await object.body?.cancel(); } catch { /* Ne pas diffuser un objet de taille incohérente. */ }
      return Response.json({ error: "La taille de l'objet privé ne correspond pas aux métadonnées du média." }, {
        status: 409, headers: { "Cache-Control": "no-store" }
      });
    }
    const inline = isSafeInlineMediaType(media.mimeType);
    const headers = new Headers({
      "Content-Type": inline ? media.mimeType : "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="review-${mediaId}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; sandbox"
    });
    headers.set("Content-Length", String(object.size));
    return new Response(object.body, { status: 200, headers });
  } catch {
    return Response.json({ error: "Lecture sécurisée du média indisponible." }, {
      status: 503, headers: { "Cache-Control": "no-store" }
    });
  }
}
