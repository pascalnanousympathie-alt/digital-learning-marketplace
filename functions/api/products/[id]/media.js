import { authenticateRequest, authErrorResponse } from "../../../_shared/rbac.js";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_MEDIA_PER_PRODUCT = 30;
const supportedTypes = {
  "application/pdf": { extension: ".pdf", mediaType: "pdf" },
  "video/mp4": { extension: ".mp4", mediaType: "video" },
  "video/webm": { extension: ".webm", mediaType: "video" }
};

function safeFilename(value) {
  const cleaned = String(value || "file")
    .replace(/[\\/\x00-\x1f\x7f]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 180);
  return cleaned || "file";
}

async function readBoundedBody(request) {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_UPLOAD_BYTES)) {
    throw new RangeError("Upload exceeds the allowed size.");
  }
  if (!request.body) throw new TypeError("An upload body is required.");
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_UPLOAD_BYTES) {
        await reader.cancel();
        throw new RangeError("Upload exceeds the allowed size.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!total) throw new TypeError("An empty file cannot be uploaded.");
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

function hasValidSignature(bytes, mimeType) {
  if (mimeType === "application/pdf") {
    return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  }
  if (mimeType === "video/mp4") {
    return bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
  }
  if (mimeType === "video/webm") {
    return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  }
  return false;
}

export async function onRequestPost({ request, env, params }) {
  let user;
  try {
    user = await authenticateRequest(request, env);
  } catch (error) {
    return authErrorResponse(error);
  }

  if (!env.MEDIA_BUCKET || !env.DB) {
    return Response.json({ error: "Private media storage is not configured." }, {
      status: 503, headers: { "Cache-Control": "no-store" }
    });
  }

  const productId = typeof params?.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(productId)) {
    return Response.json({ error: "Identifiant produit invalide." }, { status: 400 });
  }

  const mimeType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const type = supportedTypes[mimeType];
  const filename = safeFilename(request.headers.get("x-file-name"));
  if (!type || !filename.toLowerCase().endsWith(type.extension)) {
    return Response.json({ error: "Formats autorisés: PDF, MP4 et WebM." }, { status: 415 });
  }

  let bytes;
  try {
    bytes = await readBoundedBody(request);
  } catch (error) {
    const tooLarge = error instanceof RangeError;
    return Response.json({ error: tooLarge ? "Fichier trop volumineux (25 Mo maximum)." : "Fichier vide ou invalide." }, {
      status: tooLarge ? 413 : 400
    });
  }
  if (!hasValidSignature(bytes, mimeType)) {
    return Response.json({ error: "Le contenu réel du fichier ne correspond pas au type annoncé." }, { status: 415 });
  }

  let product;
  try {
    product = await env.DB.prepare(`
      SELECT id, status FROM products
      WHERE id = ? AND owner_user_id = ?
      LIMIT 1
    `).bind(productId, user.id).first();
  } catch {
    return Response.json({ error: "Vérification du produit indisponible." }, { status: 503 });
  }
  if (!product) return Response.json({ error: "Produit introuvable." }, { status: 404 });
  if (!["draft", "pending"].includes(product.status)) {
    return Response.json({ error: "Ce produit n'accepte plus de nouveaux médias." }, { status: 409 });
  }

  try {
    const count = await env.DB.prepare(
      "SELECT COUNT(*) AS media_count FROM media_assets WHERE product_id = ?"
    ).bind(productId).first();
    if (Number(count?.media_count || 0) >= MAX_MEDIA_PER_PRODUCT) {
      return Response.json({ error: "Limite de 30 fichiers par produit atteinte." }, { status: 409 });
    }
  } catch {
    return Response.json({ error: "Vérification du quota indisponible." }, { status: 503 });
  }

  const mediaId = crypto.randomUUID();
  const objectKey = `products/${productId}/${mediaId}${type.extension}`;
  try {
    await env.MEDIA_BUCKET.put(objectKey, bytes, {
      httpMetadata: { contentType: mimeType, cacheControl: "private, no-store" },
      customMetadata: { productId, mediaId }
    });
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO media_assets
          (id, product_id, media_type, private_object_key, original_filename, mime_type, byte_size, review_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
      `).bind(mediaId, productId, type.mediaType, objectKey, filename, mimeType, bytes.byteLength),
      env.DB.prepare(`
        INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
        VALUES (?, ?, 'seller_media_uploaded', 'media_asset', ?, ?)
      `).bind(crypto.randomUUID(), user.id, mediaId, JSON.stringify({ productId, mimeType, byteSize: bytes.byteLength }))
    ]);
  } catch {
    try { await env.MEDIA_BUCKET.delete(objectKey); } catch { /* Keep the API closed if cleanup is temporarily unavailable. */ }
    return Response.json({ error: "Enregistrement du média indisponible; aucun média n'a été publié." }, {
      status: 503, headers: { "Cache-Control": "no-store" }
    });
  }

  return Response.json({
    media: { id: mediaId, productId, mediaType: type.mediaType, filename, byteSize: bytes.byteLength, reviewStatus: "pending" }
  }, { status: 201, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
