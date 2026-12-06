import { authenticateRequest, authErrorResponse } from "../../../../_shared/rbac.js";
import { getMediaBucket } from "../../../../_shared/b2-storage.js";

const SAFE_TYPES = new Set(["application/pdf", "video/mp4", "video/webm"]);
const UUID = /^[0-9a-f-]{36}$/i;

export async function onRequestGet({ request, env, params }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return authErrorResponse(error); }
  const purchaseId = typeof params?.id === "string" ? params.id : "";
  const mediaId = typeof params?.mediaId === "string" ? params.mediaId : "";
  if (!UUID.test(purchaseId) || !UUID.test(mediaId)) {
    return Response.json({ error: "Identifiant invalide." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const media = await env.DB.prepare(`
      SELECT m.private_object_key AS objectKey, m.original_filename AS filename, m.mime_type AS mimeType
      FROM purchases p
      JOIN products pr ON pr.id = p.product_id AND pr.status = 'approved'
      JOIN media_assets m ON m.product_id = pr.id AND m.id = ? AND m.review_status = 'approved'
      WHERE p.id = ? AND p.buyer_user_id = ? AND p.status = 'paid'
      LIMIT 1
    `).bind(mediaId, purchaseId, user.id).first();
    if (!media) return Response.json({ error: "Achat ou fichier introuvable, non payé ou non autorisé." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const mediaBucket = getMediaBucket(env);
    if (!mediaBucket) {
      return Response.json({ error: "Stockage privé non configuré." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    if (!SAFE_TYPES.has(media.mimeType) || typeof media.objectKey !== "string" || !media.objectKey.startsWith("products/")) {
      return Response.json({ error: "Type de fichier non autorisé." }, { status: 415, headers: { "Cache-Control": "no-store" } });
    }
    const object = await mediaBucket.get(media.objectKey);
    if (!object) return Response.json({ error: "Fichier indisponible." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const fallback = media.mimeType === "application/pdf" ? "document.pdf" : media.mimeType === "video/mp4" ? "video.mp4" : "video.webm";
    const filename = String(media.filename || fallback).replace(/[\\"\r\n]/g, "_").slice(0, 160) || fallback;
    const disposition = new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline";
    const asciiFilename = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const encodedFilename = encodeURIComponent(filename).replace(/[\'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
    const headers = new Headers({
      "Content-Type": media.mimeType,
      "Content-Disposition": `${disposition}; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    });
    if (object.size !== undefined) headers.set("Content-Length", String(object.size));
    return new Response(object.body, { status: 200, headers });
  } catch {
    return Response.json({ error: "Lecture sécurisée du contenu indisponible." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
