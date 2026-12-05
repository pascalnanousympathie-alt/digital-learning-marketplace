import {
  authenticateRequest,
  authErrorResponse,
  forbiddenResponse,
  hasAnyRole
} from "../../../_shared/rbac.js";
import { getMediaBucket } from "../../../_shared/b2-storage.js";

const REVIEW_ROLES = ["moderator", "admin"];
const SAFE_TYPES = new Set(["application/pdf", "video/mp4", "video/webm"]);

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
      SELECT id, private_object_key AS objectKey, mime_type AS mimeType
      FROM media_assets
      WHERE id = ? AND review_status = 'pending'
      LIMIT 1
    `).bind(mediaId).first();
    if (!media) {
      return Response.json({ error: "Média introuvable ou déjà traité." }, {
        status: 404, headers: { "Cache-Control": "no-store" }
      });
    }
    if (!SAFE_TYPES.has(media.mimeType) || typeof media.objectKey !== "string" || !media.objectKey.startsWith("products/")) {
      return Response.json({ error: "Métadonnées du média non autorisées." }, {
        status: 415, headers: { "Cache-Control": "no-store" }
      });
    }

    const object = await mediaBucket.get(media.objectKey);
    if (!object) {
      return Response.json({ error: "Fichier média introuvable dans le stockage." }, {
        status: 404, headers: { "Cache-Control": "no-store" }
      });
    }

    const extension = media.mimeType === "application/pdf" ? "pdf" : media.mimeType === "video/mp4" ? "mp4" : "webm";
    const headers = new Headers({
      "Content-Type": media.mimeType,
      "Content-Disposition": `inline; filename="review-${mediaId}.${extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; sandbox"
    });
    if (object.size !== undefined) headers.set("Content-Length", String(object.size));
    return new Response(object.body, { status: 200, headers });
  } catch {
    return Response.json({ error: "Lecture sécurisée du média indisponible." }, {
      status: 503, headers: { "Cache-Control": "no-store" }
    });
  }
}
