import { MEDIA_QA_MODE, MEDIA_QA_FIXTURE_TITLE } from "../../../_shared/candidate-workspace-mode.js";
import { authenticateRequest, authErrorResponse } from "../../../_shared/rbac.js";
import { getMediaBucket } from "../../../_shared/b2-storage.js";
import { readBoundedBytes, readBoundedJson } from "../../../_shared/http.js";
import { MAX_SCANNABLE_MEDIA_BYTES } from "../../../_shared/media-limits.js";
import { safeSellerFilename, planAdmission } from "../../../_shared/seller-plan.js";
import { MAX_COVER_BYTES, isCoverMime, coverUploadEnabled, coverUploadReady, coverResult, withCoverSchema } from "../../../_shared/product-cover.js";
import { classifyMediaType, detectMediaMimeType } from "../../../_shared/media-types.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../../../../config/private-media-scan-policy.js";
import { canonicalManifest, readVerifiedManifest, readVerifiedParts, sha256Bytes, verifiedResumeEnabled, VERIFIED_PROTOCOL } from "../../../_shared/verified-multipart.js";

const MAX_MEDIA_PER_PRODUCT = 30;
const MIN_PART_SIZE = 8 * 1024 * 1024;
const MAX_PART_SIZE = 64 * 1024 * 1024;
const MAX_PARTS = 10_000;
function choosePartSize(totalSize) {
  const required = Math.max(MIN_PART_SIZE, Math.ceil(totalSize / MAX_PARTS));
  return Math.ceil(required / (1024 * 1024)) * 1024 * 1024;
}
const FALLBACK_MIME_TYPE = "application/octet-stream";
const MEDIA_QA_MAX_PDF_BYTES = 16 * 1024 * 1024;
const MEDIA_QA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function qaFixtureMetadata(filename, size, cover) {
  return Number.isSafeInteger(size) && size > 0 &&
    (cover === true ? filename === "qa.png" && size <= MAX_COVER_BYTES :
      cover === false && filename === "qa.pdf" && size <= MEDIA_QA_MAX_PDF_BYTES);
}
function qaFixtureMime(cover) {
  return cover ? "image/png" : "application/pdf";
}
function qaFixtureTransfer(record, productId) {
  return Boolean(record && (record.is_cover === 0 || record.is_cover === 1) &&
    MEDIA_QA_UUID.test(record.media_id || "") &&
    record.object_key === "products/" + productId + "/" + record.media_id &&
    typeof record.resume_manifest_json === "string" && record.resume_manifest_json.length > 0 &&
    qaFixtureMetadata(record.original_filename, record.total_size, record.is_cover === 1) &&
    record.part_size === choosePartSize(record.total_size) &&
    (record.mime_type === FALLBACK_MIME_TYPE || record.mime_type === qaFixtureMime(record.is_cover === 1)));
}
// Historical multipart CHECK permits ZIP/octet-stream but not the two
// detected ebook MIME types. Keep its storage label and record exact
// server-detected ebook evidence on the first part receipt.
const ebookStorageMime = mime => mime==="application/epub+zip"?"application/zip":
  mime==="application/x-mobipocket-ebook"?FALLBACK_MIME_TYPE:null;
const effectiveCompletedMime = (record,parts) => {
  const ebook=parts[0]?.ebookMimeType;
  return ebookStorageMime(ebook)===record.mime_type?ebook:record.mime_type;
};

async function sha256Text(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
function validDeclaredMimeType(value) {
  return typeof value === "string" && value.length <= 120 && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(value);
}
async function contextFor({ request, env, productId }) {
  let user;
  try { user = await authenticateRequest(request, env); }
  catch (error) { return { response: authErrorResponse(error) }; }
  if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE &&
      (user.id !== env.CANDIDATE_QA_USER_ID || productId !== env.CANDIDATE_QA_PRODUCT_ID)) {
    return { response: json({ error: "Produit introuvable." }, 404) };
  }
  const mediaBucket = getMediaBucket(env);
  if (!mediaBucket || !env.DB) return { response: json({ error: "Private media storage is not configured." }, 503) };
  if (!/^[0-9a-f-]{36}$/i.test(productId || "")) return { response: json({ error: "Identifiant produit invalide." }, 400) };
  let product;
  try {
    const fixture = env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE;
    product = await env.DB.prepare("SELECT id, status FROM products WHERE id = ? AND owner_user_id = ?" +
      (fixture ? " AND title = ? AND status = 'pending'" : "") + " LIMIT 1")
      .bind(productId, user.id, ...(fixture ? [MEDIA_QA_FIXTURE_TITLE] : [])).first();
  } catch { return { response: json({ error: "Vérification du produit indisponible." }, 503) }; }
  if (!product) return { response: json({ error: "Produit introuvable." }, 404) };
  if (!["draft", "pending"].includes(product.status)) return { response: json({ error: "Ce produit n'accepte plus de nouveaux médias." }, 409) };
  return { user, product, mediaBucket };
}
async function uploadRecord(env, uploadId, userId, productId) {
  const record = await env.DB.prepare("SELECT * FROM media_multipart_uploads WHERE upload_id = ? AND owner_user_id = ? AND product_id = ? LIMIT 1").bind(uploadId, userId, productId).first();
  if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE && !qaFixtureTransfer(record, productId)) return null;
  return record;
}

async function currentScanConsent(record) {
  const { privacyNotice: notice, sellerConsent: consent } = PRIVATE_MEDIA_SCAN_POLICY.records;
  return record.scan_consent_accepted === 1 && Boolean(record.scan_consent_accepted_at) &&
    record.scan_consent_notice_version === notice.version && record.scan_consent_version === consent.version &&
    record.scan_consent_notice_sha256 === await sha256Text(notice.draftFr) &&
    record.scan_consent_text_sha256 === await sha256Text(consent.draftFr);
}

async function markCompletionRetry(env, record, completionToken, errorCode) {
  try {
    await env.DB.prepare(`
      UPDATE media_multipart_uploads
      SET completion_state = 'failed', completion_token = NULL,
          completion_lease_until = NULL, cleanup_state = 'retry',
          cleanup_lease_token = NULL, cleanup_lease_until = NULL,
          cleanup_last_error = ?, last_activity_at = ?
      WHERE id = ? AND completion_token = ? AND completion_state = 'claimed'
    `).bind(errorCode, new Date().toISOString(), record.id, completionToken).run();
  } catch {
    // The completion lease expires if a D1 update cannot be recorded.
  }
}

export async function onRequestPost({ request, env, params }) {
  const productId = params?.id || "";
  const ctx = await contextFor({ request, env, productId });
  if (ctx.response) return ctx.response;
  const verified = new URL(request.url).searchParams.get("protocol") === VERIFIED_PROTOCOL;
  if (verified && !verifiedResumeEnabled(env)) return json({ error: "Reprise vérifiée non activée." }, 503);
  const parsed = await readBoundedJson(request, verified ? 24 * 1024 : 4096);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const body = parsed.value;
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Objet JSON requis." }, 400);

  if (verified && body.action === "resume") {
    if (typeof body.mediaId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.mediaId) ||
        Object.keys(body).some(key => !["action", "mediaId", "partHashes"].includes(key))) {
      return json({ error: "Identité de reprise invalide." }, 400);
    }
    try {
      const record = await env.DB.prepare("SELECT * FROM media_multipart_uploads WHERE media_id = ? AND owner_user_id = ? AND product_id = ? LIMIT 1").bind(body.mediaId, ctx.user.id, productId).first();
      if (!record || (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE && !qaFixtureTransfer(record, productId))) {
        return json({ error: "Transfert introuvable." }, 404);
      }
      if (record.status !== "uploading" || record.cleanup_state !== "active" || record.completion_state !== "open" ||
          !await currentScanConsent(record) || (record.is_cover===1&&!coverUploadEnabled(env))) return json({ error: "Transfert ou consentement à réconcilier." }, 409);
      const hashes = readVerifiedManifest(record);
      if (!hashes || canonicalManifest(body.partHashes, Number(record.total_size), Number(record.part_size)) !== record.resume_manifest_json) {
        return json({ error: "Le fichier sélectionné ne correspond pas exactement au transfert." }, 409);
      }
      const parts = readVerifiedParts(record, hashes);
      return json({ uploadId: record.upload_id, mediaId: record.media_id, totalSize: Number(record.total_size),
        partSize: Number(record.part_size), partCount: hashes.length, uploadedParts: parts.map(part => part.partNumber), verifiedResume: true, ...coverResult(record) });
    } catch {
      return json({ error: "Identité ou état du transfert à vérifier. Aucun nouveau transfert créé." }, 409);
    }
  }

  if (verified && body.action !== "create") return json({ error: "Action de reprise inconnue." }, 400);
  if (!verified && Object.hasOwn(body, "partHashes")) return json({ error: "Protocole de reprise requis." }, 400);
  if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE && !verified && body.action !== "complete") {
    return json({ error: "Protocole de reprise vérifiée requis." }, 409);
  }
  if (body.action === "create") {
    const notice = PRIVATE_MEDIA_SCAN_POLICY.records.privacyNotice;
    const consent = PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent;
    if (body.scanConsentAccepted !== true ||
        body.noticeVersion !== notice.version ||
        body.consentVersion !== consent.version) {
      return json({ error: "Acceptez la notice de confidentialité et le contrôle de sécurité pour chaque fichier avant son transfert." }, 400);
    }
    const acceptedAt = new Date().toISOString();
    let noticeTextSha256;
    let consentTextSha256;
    try {
      [noticeTextSha256, consentTextSha256] = await Promise.all([
        sha256Text(notice.draftFr),
        sha256Text(consent.draftFr)
      ]);
    } catch {
      return json({ error: "Preuve de consentement indisponible." }, 503);
    }
    const declaredMimeType = validDeclaredMimeType(body.mimeType) ? body.mimeType.toLowerCase() : FALLBACK_MIME_TYPE;
    const mimeType = FALLBACK_MIME_TYPE;
    const filename = safeSellerFilename(body.filename);
    const totalSize = body.totalSize;
    if (body.cover !== undefined && typeof body.cover !== "boolean") return json({ error: "Rôle du fichier invalide." }, 400);
    const cover = body.cover === true;
    if (cover && (!verified || !await coverUploadReady(env))) return json({ error: "Couverture non disponible sur cet environnement." }, 503);
    if (cover && (!isCoverMime(declaredMimeType) || totalSize > MAX_COVER_BYTES)) return json({ error: "Couverture JPG, PNG ou WebP de 5 Mio maximum requise." }, 400);
    if (!Number.isSafeInteger(totalSize) || totalSize <= 0) return json({ error: "Taille de fichier invalide." }, 400);
    if (totalSize > MAX_SCANNABLE_MEDIA_BYTES) return json({ error: "La taille maximale pour une inspection antivirus complète est de 2 Gio." }, 413);
    if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE &&
        (body.filename !== filename || !qaFixtureMetadata(filename, totalSize, cover) ||
         declaredMimeType !== qaFixtureMime(cover))) {
      return json({ error: "Fixture de test PDF ou PNG invalide." }, 400);
    }
    const partSize = choosePartSize(totalSize);
    const partCount = Math.ceil(totalSize / partSize);
    if (partSize > MAX_PART_SIZE || partCount > MAX_PARTS) return json({ error: "Le fichier dépasse la capacité maximale autorisée par le service d'hébergement." }, 413);
    if (body.clientMediaId !== undefined && (typeof body.clientMediaId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(body.clientMediaId))) {
      return json({error:"Identifiant de tentative de transfert invalide."},400);
    }
    let manifest = null;
    if (verified) {
      if (!body.clientMediaId) return json({ error: "Identifiant de fichier requis pour la reprise." }, 400);
      try { manifest = canonicalManifest(body.partHashes, totalSize, partSize); }
      catch { return json({ error: "Manifeste de fichier invalide." }, 400); }
      // Detect the additive migration before allocating a provider upload.
      try { await env.DB.prepare("SELECT resume_manifest_json FROM media_multipart_uploads LIMIT 0").all(); }
      catch { return json({ error: "Stockage de reprise non préparé." }, 503); }
    }
    const mediaId=body.clientMediaId||crypto.randomUUID();
    const lookup=()=>env.DB.prepare(
      "SELECT * FROM media_multipart_uploads WHERE media_id = ? AND owner_user_id = ? AND product_id = ? LIMIT 1"
    ).bind(mediaId,ctx.user.id,productId).first();
    const replay=record=>{
      if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE && !qaFixtureTransfer(record, productId)) {
        return json({ error: "Transfert de fixture invalide." }, 409);
      }
      if(record.media_id!==mediaId||record.original_filename!==filename||Number(record.total_size)!==totalSize||
        (record.resume_manifest_json ?? null)!==manifest||Boolean(record.is_cover)!==cover||
        Number(record.part_size)!==partSize||record.status!=="uploading"||record.cleanup_state!=="active"||record.completion_state!=="open"||
        record.scan_consent_accepted!==1||record.scan_consent_notice_version!==notice.version||record.scan_consent_version!==consent.version||
        record.scan_consent_notice_sha256!==noticeTextSha256||record.scan_consent_text_sha256!==consentTextSha256||!record.scan_consent_accepted_at){
        return json({error:"Ce transfert existe mais ne correspond plus à la tentative. Consultez Mes dépôts."},409);
      }
      return json({uploadId:record.upload_id,mediaId,partSize,partCount,reused:true,...(manifest?{verifiedResume:true}:{}),...coverResult(record)});
    };
    let roleFilter="";
    try {
      if(body.clientMediaId){
        const prior=await lookup();
        if(prior)return replay(prior);
        const completed=await env.DB.prepare("SELECT id FROM media_assets WHERE id = ? LIMIT 1").bind(mediaId).first();
        if(completed)return json({error:"Cette tentative de fichier est déjà enregistrée. Vérifiez Mes dépôts."},409);
      }
      const plan=await planAdmission(env.DB,productId,mediaId);
      if(Number(plan?.count||0)>0){
        if(!verified||plan.filename!==filename||plan.byteSize!==totalSize||plan.cover!==(cover?1:0)||plan.manifest!==null)
          return json({error:"Fichier hors lot ou transfert à réconcilier. Retrouvez Mes dépôts."},409);
      }
      const used = await withCoverSchema(async hasSchema => {
        if (cover&&!hasSchema) throw new Error("Cover schema unavailable");
        roleFilter = hasSchema?" AND is_cover = "+(cover?1:0):"";
        const count = await env.DB.prepare("SELECT COUNT(*) AS media_count FROM media_assets WHERE product_id = ?"+roleFilter).bind(productId).first();
        const active = await env.DB.prepare("SELECT COUNT(*) AS upload_count FROM media_multipart_uploads WHERE product_id = ? AND status = 'uploading'"+roleFilter).bind(productId).first();
        return Number(count?.media_count || 0) + Number(active?.upload_count || 0);
      });
      if (used >= (cover?1:MAX_MEDIA_PER_PRODUCT)) return json({ error: cover?"Une couverture est déjà enregistrée ou en cours de transfert.":"Limite de 30 fichiers par produit atteinte." }, 409);
    } catch { return json({ error: "Vérification du quota indisponible." }, 503); }

    const rowId=crypto.randomUUID();
    const objectKey = "products/"+productId+"/"+mediaId;
    let multipart;
    try {
      multipart = await ctx.mediaBucket.createMultipartUpload(objectKey, {
        httpMetadata: { contentType: FALLBACK_MIME_TYPE, cacheControl: "private, no-store" },
        customMetadata: { productId, mediaId }
      });
      const writes=await env.DB.batch([
        env.DB.prepare(`INSERT INTO media_multipart_uploads (
          id, product_id, owner_user_id, media_id, object_key, upload_id,
          original_filename, mime_type, total_size, part_size, uploaded_parts_json,
          status, last_activity_at, cleanup_state, scan_consent_accepted,
          scan_consent_notice_version, scan_consent_version,
          scan_consent_notice_sha256, scan_consent_text_sha256, scan_consent_accepted_at${manifest?", resume_manifest_json":""}${cover?", is_cover":""}
        ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'uploading',
          strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'active', 1, ?, ?, ?, ?, ?${manifest?", ?":""}${cover?", 1":""}
          WHERE NOT EXISTS (SELECT 1 FROM media_assets WHERE id = ?)
            AND EXISTS (SELECT 1 FROM products WHERE id = ? AND owner_user_id = ? AND status IN ('draft','pending'))
            AND (SELECT COUNT(*) FROM media_assets WHERE product_id = ?${roleFilter}) +
                (SELECT COUNT(*) FROM media_multipart_uploads WHERE product_id = ? AND status = 'uploading'${roleFilter}) < ?
        `).bind(
          rowId, productId, ctx.user.id, mediaId, objectKey,
          multipart.uploadId, filename, mimeType, totalSize, partSize,
          notice.version, consent.version, noticeTextSha256, consentTextSha256, acceptedAt,
          ...(manifest?[manifest]:[]), mediaId,productId,ctx.user.id,productId,productId,cover?1:MAX_MEDIA_PER_PRODUCT
        ),
        env.DB.prepare(`INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json)
          SELECT ?, ?, 'seller_media_upload_started', 'media_asset', ?, ?
          WHERE EXISTS (SELECT 1 FROM media_multipart_uploads WHERE id = ? AND owner_user_id = ? AND upload_id = ?)
        `).bind(crypto.randomUUID(), ctx.user.id, mediaId, JSON.stringify({ productId, declaredMimeType, totalSize, partSize, cover }),rowId,ctx.user.id,multipart.uploadId)
      ]);
      if(Number(writes?.[0]?.meta?.changes||0)!==1||Number(writes?.[1]?.meta?.changes||0)!==1)throw new Error("Multipart admission was not committed.");
    } catch {
      if(multipart){
        // A lost database acknowledgment must not abort the upload which
        // was already committed. Only abort this newly allocated upload
        // after an authoritative read proves it is not the retained row.
        let retained;
        try { retained=await lookup(); }
        catch { return json({error:"Démarrage à réconcilier; aucune suppression automatique."},503); }
        if(retained?.upload_id===multipart.uploadId)return replay(retained);
        try { await multipart.abort(); }
        catch { return json({error:"Démarrage à réconcilier; nettoyage non confirmé."},503); }
        if(retained)return replay(retained);
      }
      return json({ error: "Impossible de démarrer le transfert multipart." }, 503);
    }
    return json({ uploadId: multipart.uploadId, mediaId, partSize, partCount, ...(manifest?{verifiedResume:true}:{}), ...(cover?{cover:true}:{}) });
  }


  if (body.action === "complete") {
    const uploadId = typeof body.uploadId === "string" ? body.uploadId : "";
    const record = await uploadRecord(env, uploadId, ctx.user.id, productId);
    if (!record || record.status !== "uploading") return json({ error: "Transfert introuvable ou expiré." }, 404);
    if (record.scan_consent_accepted !== 1 ||
        record.scan_consent_notice_version !== PRIVATE_MEDIA_SCAN_POLICY.records.privacyNotice.version ||
        record.scan_consent_version !== PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent.version ||
        !record.scan_consent_notice_sha256 || !record.scan_consent_text_sha256 ||
        !record.scan_consent_accepted_at) {
      return json({ error: "Le consentement explicite pour ce fichier est absent ou invalide. Recommencez le transfert et acceptez la notice." }, 409);
    }
    if (record.cleanup_state && record.cleanup_state !== "active") return json({ error: "Transfert en cours de réconciliation." }, 409);
    if (record.completion_state !== "open") return json({ error: "Finalisation ou annulation déjà en cours." }, 409);

    if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE && record.mime_type !== qaFixtureMime(record.is_cover === 1)) {
      return json({ error: "Type réel de la fixture non vérifié." }, 409);
    }
    if (record.is_cover===1 && (!coverUploadEnabled(env) || !isCoverMime(record.mime_type) || Number(record.total_size)>MAX_COVER_BYTES)) {
      return json({ error: "Couverture non vérifiée ou indisponible." }, 409);
    }
    let parts, hashes;
    try {
      hashes = readVerifiedManifest(record);
      if (hashes && (!verifiedResumeEnabled(env) || !await currentScanConsent(record))) {
        return json({ error: "Reprise vérifiée ou consentement non disponible." }, 409);
      }
      parts = hashes ? readVerifiedParts(record, hashes) : JSON.parse(record.uploaded_parts_json || "[]");
    }
    catch { return json({ error: "État du transfert invalide." }, 409); }
    const expectedCount = Math.ceil(Number(record.total_size) / Number(record.part_size));
    if (!Array.isArray(parts) || parts.length !== expectedCount || parts.some((part, index) => part.partNumber !== index + 1 || typeof part.etag !== "string" || !part.etag)) {
      return json({ error: "Tous les blocs du fichier ne sont pas encore transférés." }, 409);
    }

    const completionToken = crypto.randomUUID();
    const claimedAt = new Date();
    const claimedAtIso = claimedAt.toISOString();
    const completionLeaseUntil = new Date(claimedAt.getTime() + 30 * 60 * 1000).toISOString();
    let claim;
    try {
      claim = await env.DB.prepare(`
        UPDATE media_multipart_uploads
        SET completion_state = 'claimed', completion_token = ?,
            completion_lease_until = ?, last_activity_at = ?
        WHERE id = ? AND upload_id = ? AND owner_user_id = ? AND product_id = ?
          AND status = 'uploading' AND cleanup_state = 'active'
          AND completion_state = 'open'
          ${hashes?"AND uploaded_parts_json = ?":""}
      `).bind(completionToken, completionLeaseUntil, claimedAtIso,
        record.id, uploadId, ctx.user.id, productId, ...(hashes?[record.uploaded_parts_json]:[])).run();
    } catch {
      return json({ error: "Impossible de réserver la finalisation du transfert." }, 503);
    }
    if (Number(claim?.meta?.changes || 0) !== 1) {
      return json({ error: "Une autre action traite déjà ce transfert." }, 409);
    }

    const completedMime = effectiveCompletedMime(record,parts) || FALLBACK_MIME_TYPE;
    const type = { mediaType: classifyMediaType(completedMime) };
    try {
      const multipart = ctx.mediaBucket.resumeMultipartUpload(record.object_key, uploadId);
      await multipart.complete(parts.map(({partNumber, etag}) => ({partNumber, etag})));
      const writes = await env.DB.batch([
        env.DB.prepare(`INSERT INTO media_assets (id, product_id, media_type, private_object_key, original_filename, mime_type, byte_size, review_status${record.is_cover===1?', is_cover':''}) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending'${record.is_cover===1?', 1':''})`).bind(record.media_id, productId, type.mediaType, record.object_key, record.original_filename, completedMime, record.total_size),
        env.DB.prepare(`INSERT INTO media_inspections (id, media_id, status) VALUES (?, ?, 'pending')`).bind(crypto.randomUUID(), record.media_id),
        env.DB.prepare(`INSERT INTO media_scan_consents (
          id, media_id, seller_user_id, notice_version, consent_version,
          notice_text_sha256, consent_text_sha256, accepted_at, source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'seller_upload_ui')`).bind(
          crypto.randomUUID(), record.media_id, ctx.user.id,
          record.scan_consent_notice_version, record.scan_consent_version,
          record.scan_consent_notice_sha256, record.scan_consent_text_sha256,
          record.scan_consent_accepted_at
        ),
        env.DB.prepare(`INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json) VALUES (?, ?, 'seller_media_scan_consent_accepted', 'media_asset', ?, ?)`).bind(
          crypto.randomUUID(), ctx.user.id, record.media_id,
          JSON.stringify({ productId, noticeVersion: record.scan_consent_notice_version, consentVersion: record.scan_consent_version, acceptedAt: record.scan_consent_accepted_at })
        ),
        env.DB.prepare(`INSERT INTO audit_log (id, actor_user_id, action, resource_type, resource_id, metadata_json) VALUES (?, ?, 'seller_media_uploaded', 'media_asset', ?, ?)`).bind(crypto.randomUUID(), ctx.user.id, record.media_id, JSON.stringify({ productId, mimeType: completedMime, byteSize: record.total_size, multipart: true, inspection: 'pending', cover: record.is_cover===1 })),
        env.DB.prepare("DELETE FROM media_multipart_uploads WHERE id = ? AND upload_id = ? AND owner_user_id = ? AND completion_token = ? AND completion_state = 'claimed'").bind(record.id, uploadId, ctx.user.id, completionToken)
      ]);
      if (Number(writes?.[0]?.meta?.changes || 0) !== 1 ||
          Number(writes?.[1]?.meta?.changes || 0) !== 1 ||
          Number(writes?.[2]?.meta?.changes || 0) !== 1 ||
          Number(writes?.[5]?.meta?.changes || 0) !== 1) {
        throw new Error("Multipart finalization did not commit all expected rows.");
      }
    } catch {
      // A lost D1 response must never make a completed object disappear if it
      // already has a media row. Check the reference before aborting/deleting.
      let referenced;
      try {
        referenced = await withCoverSchema(hasSchema=>env.DB.prepare(`
          SELECT id, product_id, media_type, original_filename, mime_type,
                 byte_size, review_status${hasSchema?", is_cover":""}
          FROM media_assets WHERE private_object_key = ? LIMIT 1
        `).bind(record.object_key).first());
      } catch {
        await markCompletionRetry(env, record, completionToken, "completion_reference_check_failed");
        return json({ error: "Finalisation incertaine; la référence privée est conservée pour réconciliation." }, 503);
      }

      if (referenced) {
        let inspection;
        let consentEvidence;
        let object;
        try {
          inspection = await env.DB.prepare("SELECT id FROM media_inspections WHERE media_id = ? LIMIT 1").bind(referenced.id).first();
          consentEvidence = await env.DB.prepare("SELECT id FROM media_scan_consents WHERE media_id = ? AND seller_user_id = ? AND revoked_at IS NULL LIMIT 1").bind(referenced.id, ctx.user.id).first();
          object = await ctx.mediaBucket.get(record.object_key);
        } catch {
          await markCompletionRetry(env, record, completionToken, "completion_reference_unverified");
          return json({ error: "Média enregistré mais vérification finale indisponible; objet conservé." }, 503);
        }
        if (inspection && consentEvidence && object && Boolean(referenced.is_cover)===Boolean(record.is_cover)) {
          try {
            await env.DB.prepare("DELETE FROM media_multipart_uploads WHERE id = ? AND completion_token = ? AND completion_state = 'claimed'").bind(record.id, completionToken).run();
          } catch {
            // The cleanup worker can remove the now-referenced multipart row safely.
          }
          return json({ media: {
            id: referenced.id, productId: referenced.product_id,
            mediaType: referenced.media_type, filename: referenced.original_filename,
            byteSize: Number(referenced.byte_size), reviewStatus: referenced.review_status, ...coverResult(referenced)
          } }, 201);
        }
        await markCompletionRetry(env, record, completionToken, "completion_reference_incomplete");
        return json({ error: "La référence média existe mais son état reste à réconcilier; aucun objet n'a été supprimé." }, 503);
      }

      let cleanupComplete = false;
      try {
        await ctx.mediaBucket.resumeMultipartUpload(record.object_key, uploadId).abort();
        const object = await ctx.mediaBucket.get(record.object_key);
        if (object) {
          // Re-check ownership in D1 immediately before deleting an unreferenced object.
          const latestReference = await env.DB.prepare(
            "SELECT id FROM media_assets WHERE private_object_key = ? LIMIT 1"
          ).bind(record.object_key).first();
          if (latestReference) {
            await markCompletionRetry(env, record, completionToken, "completed_object_became_referenced");
            return json({ error: "Un objet final est référencé; il est conservé pour réconciliation." }, 503);
          }
          await ctx.mediaBucket.delete(record.object_key);
        }
        cleanupComplete = true;
      } catch {
        cleanupComplete = false;
      }

      if (cleanupComplete) {
        try {
          await env.DB.prepare("DELETE FROM media_multipart_uploads WHERE id = ? AND completion_token = ? AND completion_state = 'claimed'").bind(record.id, completionToken).run();
        } catch {
          await markCompletionRetry(env, record, completionToken, "completion_cleanup_row_failed");
        }
      } else {
        await markCompletionRetry(env, record, completionToken, "completion_cleanup_failed");
      }
      return json({ error: "Finalisation du média indisponible; le fichier n'a pas été publié." }, 503);
    }
    return json({ media: { id: record.media_id, productId, mediaType: type.mediaType, filename: record.original_filename, byteSize: Number(record.total_size), reviewStatus: "pending", ...coverResult(record) } }, 201);
  }
  return json({ error: "Action multipart inconnue." }, 400);
}

export async function onRequestPut({ request, env, params }) {
  const productId = params?.id || "";
  const ctx = await contextFor({ request, env, productId });
  if (ctx.response) return ctx.response;
  const url = new URL(request.url);
  if (url.searchParams.get("action") !== "part") return json({ error: "Action multipart inconnue." }, 400);
  const uploadId = url.searchParams.get("uploadId") || "";
  const partNumber = Number(url.searchParams.get("partNumber"));
  if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > MAX_PARTS) return json({ error: "Numéro de bloc invalide." }, 400);
  const record = await uploadRecord(env, uploadId, ctx.user.id, productId);
  if (!record || record.status !== "uploading") return json({ error: "Transfert introuvable ou expiré." }, 404);
  if (record.cleanup_state && record.cleanup_state !== "active") return json({ error: "Transfert en cours de réconciliation." }, 409);
  if (record.completion_state !== "open") return json({ error: "Finalisation ou annulation déjà en cours." }, 409);
  const partCount = Math.ceil(Number(record.total_size) / Number(record.part_size));
  if (partNumber > partCount) return json({ error: "Numéro de bloc hors limites." }, 400);
  const expectedSize = Math.min(Number(record.part_size), Number(record.total_size) - (partNumber - 1) * Number(record.part_size));
  const body = await readBoundedBytes(request, expectedSize);
  if (!body.ok) return json({ error: body.error }, body.status);
  const bytes = body.value;
  if (bytes.byteLength !== expectedSize) return json({ error: "Taille du bloc incorrecte." }, 400);
  const exactMime = partNumber === 1 ? detectMediaMimeType(bytes.subarray(0, 80)) : (record.mime_type || FALLBACK_MIME_TYPE);
  if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE &&
      exactMime !== qaFixtureMime(record.is_cover === 1)) {
    return json({ error: "Type réel de la fixture invalide ou premier bloc non vérifié." }, 415);
  }
  const ebookMimeType = partNumber===1 && ebookStorageMime(exactMime) ? exactMime : null;
  const detectedMimeType = ebookStorageMime(exactMime) || exactMime;
  if (record.is_cover===1 && (!coverUploadEnabled(env) || partNumber!==1 || !isCoverMime(detectedMimeType) || bytes.byteLength>MAX_COVER_BYTES)) {
    return json({ error: "La couverture doit être une image JPG, PNG ou WebP vérifiable." }, 415);
  }
  // Verified transfers commit to the exact bytes before any provider write.
  if (record.resume_manifest_json != null) {
    try {
      if (!verifiedResumeEnabled(env) || !await currentScanConsent(record)) return json({ error: "Reprise vérifiée ou consentement non disponible." }, 409);
      const hashes = readVerifiedManifest(record);
      const hash = await sha256Bytes(bytes);
      if (hash !== hashes[partNumber - 1]) return json({ error: "Le bloc ne correspond pas au fichier d'origine." }, 409);
      let snapshot = record, parts = readVerifiedParts(snapshot, hashes);
      const prior = parts.find(part => part.partNumber === partNumber);
      if (prior) return json({ partNumber, etag: prior.etag, reused: true });
      const part = await ctx.mediaBucket.resumeMultipartUpload(record.object_key, uploadId).uploadPart(partNumber, bytes);
      if (part.partNumber !== partNumber || typeof part.etag !== "string" || !part.etag || part.etag.length > 256) {
        return json({ error: "Reçu du bloc invalide; transfert à réconcilier." }, 503);
      }
      // CAS prevents parallel blocks from silently losing each other's receipts.
      // Retrying the same verified bytes cannot mix a different file.
      for (let attempt = 0; attempt < 3; attempt++) {
        const next = parts.filter(item => item.partNumber !== partNumber);
        next.push({ partNumber, etag: part.etag, sha256: hash, ...(ebookMimeType?{ebookMimeType}:{}) });
        next.sort((a,b) => a.partNumber-b.partNumber);
        const updated = await env.DB.prepare(`UPDATE media_multipart_uploads SET uploaded_parts_json = ?,
          mime_type = CASE WHEN ? = 1 THEN ? ELSE mime_type END, last_activity_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
          WHERE id = ? AND upload_id = ? AND owner_user_id = ? AND product_id = ? AND status = 'uploading'
          AND cleanup_state = 'active' AND completion_state = 'open' AND uploaded_parts_json = ? AND resume_manifest_json = ?`)
          .bind(JSON.stringify(next), partNumber, detectedMimeType, snapshot.id, uploadId, ctx.user.id, productId,
            snapshot.uploaded_parts_json, record.resume_manifest_json).run();
        if (Number(updated?.meta?.changes || 0) === 1) return json({ partNumber, etag: part.etag });
        snapshot = await uploadRecord(env, uploadId, ctx.user.id, productId);
        if (!snapshot || snapshot.status !== "uploading" || snapshot.cleanup_state !== "active" ||
            snapshot.completion_state !== "open" || snapshot.resume_manifest_json !== record.resume_manifest_json) break;
        parts = readVerifiedParts(snapshot, hashes);
        if (parts.some(item => item.partNumber === partNumber && item.etag === part.etag)) return json({ partNumber, etag: part.etag, reused: true });
      }
      return json({ error: "Reçu du bloc à réconcilier; reprenez le même fichier." }, 409);
    } catch {
      return json({ error: "Bloc vérifié non confirmé; reprenez le même fichier." }, 503);
    }
  }
  let uploadedParts;
  try { uploadedParts = JSON.parse(record.uploaded_parts_json || "[]"); }
  catch { return json({ error: "État du transfert invalide." }, 409); }
  try {
    const multipart = ctx.mediaBucket.resumeMultipartUpload(record.object_key, uploadId);
    const part = await multipart.uploadPart(partNumber, bytes);
    uploadedParts = uploadedParts.filter(item => item.partNumber !== partNumber);
    uploadedParts.push({ partNumber: part.partNumber, etag: part.etag, ...(ebookMimeType?{ebookMimeType}:{}) });
    uploadedParts.sort((a, b) => a.partNumber - b.partNumber);
    const updated = await env.DB.prepare("UPDATE media_multipart_uploads SET uploaded_parts_json = ?, mime_type = ?, last_activity_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE upload_id = ? AND owner_user_id = ? AND status = 'uploading' AND cleanup_state = 'active' AND completion_state = 'open'").bind(JSON.stringify(uploadedParts), detectedMimeType, uploadId, ctx.user.id).run();
    if (Number(updated?.meta?.changes || 0) !== 1) return json({ error: "Transfert en cours de réconciliation; le bloc doit être renvoyé sur un nouveau transfert." }, 409);
    return json({ partNumber: part.partNumber, etag: part.etag });
  } catch { return json({ error: "Échec du transfert du bloc; vous pouvez le renvoyer." }, 503); }
}

// Restricted readback of a synthetic, pending PDF/PNG fixture. Never a
// buyer entitlement, scan attestation, public cover or legacy media route.
async function downloadQAFixture(env, ctx, productId, mediaId) {
  if (env.ACADEMIE_RUNTIME_MODE !== MEDIA_QA_MODE ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(mediaId)) {
    return json({error:"Fichier introuvable."},404);
  }
  const {privacyNotice:notice,sellerConsent:consent}=PRIVATE_MEDIA_SCAN_POLICY.records;
  try {
    const row=await env.DB.prepare(`SELECT m.private_object_key AS objectKey,m.byte_size AS byteSize,
      m.mime_type AS mimeType,m.original_filename AS filename,m.is_cover AS cover
      FROM media_assets m JOIN products p ON p.id=m.product_id
      JOIN media_scan_consents c ON c.media_id=m.id
      WHERE m.id=? AND p.id=? AND p.owner_user_id=? AND p.title=? AND p.status='pending'
        AND m.review_status='pending' AND c.seller_user_id=p.owner_user_id AND c.revoked_at IS NULL
        AND c.notice_version=? AND c.consent_version=? AND c.notice_text_sha256=? AND c.consent_text_sha256=?
      LIMIT 1`).bind(mediaId,productId,ctx.user.id,MEDIA_QA_FIXTURE_TITLE,notice.version,consent.version,
        await sha256Text(notice.draftFr),await sha256Text(consent.draftFr)).first();
    if (!row) return json({error:"Fichier introuvable."},404);
    if (row.objectKey!=="products/"+productId+"/"+mediaId ||
        !(row.cover === 0 || row.cover === 1) ||
        !qaFixtureMetadata(row.filename, row.byteSize, row.cover === 1) ||
        row.mimeType !== qaFixtureMime(row.cover === 1)) {
      return json({error:"Fixture invalide."},409);
    }
    const object=await ctx.mediaBucket.get(row.objectKey);
    if (!object) return json({error:"Fichier introuvable."},404);
    if (object.size!==row.byteSize || !object.body) {
      try {await object.body?.cancel();} catch {}
      return json({error:"Taille incohérente."},409);
    }
    const read=await readBoundedBytes(new Response(object.body),row.byteSize);
    if (!read.ok || read.value.byteLength!==row.byteSize ||
        detectMediaMimeType(read.value.subarray(0,80))!==row.mimeType) return json({error:"Contenu incohérent."},409);
    return new Response(read.value,{headers:{
      "Content-Type":"application/octet-stream","Content-Length":String(row.byteSize),
      "Content-Disposition":'attachment; filename="'+row.filename+'"',
      "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
      "Content-Security-Policy":"default-src 'none'; sandbox","Referrer-Policy":"no-referrer"
    }});
  } catch {return json({error:"Lecture de fixture indisponible."},503);}
}

export async function onRequestGet({ request, env, params }) {
  const productId = params?.id || "";
  const ctx = await contextFor({ request, env, productId });
  if (ctx.response) return ctx.response;
  const query = new URL(request.url).searchParams;
  if (query.has("downloadMediaId")) {
    if ([...query].length!==1) return json({error:"Paramètres invalides."},400);
    return downloadQAFixture(env,ctx,productId,query.get("downloadMediaId"));
  }
  if (query.get("transfers") === "1") {
    if (!verifiedResumeEnabled(env)) return json({ error: "Reprise vérifiée non activée." }, 503);
    try {
      const result = await withCoverSchema(hasSchema=>env.DB.prepare(`SELECT media_id, original_filename, total_size, part_size,
        uploaded_parts_json, resume_manifest_json${hasSchema?", is_cover":""}${env.ACADEMIE_RUNTIME_MODE===MEDIA_QA_MODE?", object_key, mime_type":""}, scan_consent_accepted, scan_consent_notice_version,
        scan_consent_version, scan_consent_notice_sha256, scan_consent_text_sha256, scan_consent_accepted_at
        FROM media_multipart_uploads WHERE owner_user_id = ? AND product_id = ? AND status = 'uploading'
          AND cleanup_state = 'active' AND completion_state = 'open' AND resume_manifest_json IS NOT NULL
        ORDER BY created_at, media_id LIMIT 31`).bind(ctx.user.id, productId).all());
      const items = [];
      for (const row of result.results || []) {
        if (env.ACADEMIE_RUNTIME_MODE === MEDIA_QA_MODE && !qaFixtureTransfer(row, productId)) continue;
        if (!await currentScanConsent(row) || (row.is_cover===1&&!coverUploadEnabled(env))) continue;
        const hashes = readVerifiedManifest(row);
        const parts = readVerifiedParts(row, hashes);
        items.push({ mediaId: row.media_id, filename: row.original_filename, totalSize: Number(row.total_size),
          partSize: Number(row.part_size), partCount: hashes.length, uploadedCount: parts.length, ...coverResult(row) });
      }
      return json({ items });
    } catch { return json({ error: "Liste des transferts à réconcilier." }, 503); }
  }
  const uploadId = query.get("uploadId") || "";
  const record = await uploadRecord(env, uploadId, ctx.user.id, productId);
  if (!record || record.status !== "uploading") return json({ error: "Transfert introuvable ou expiré." }, 404);
  if (record.cleanup_state && record.cleanup_state !== "active") return json({ error: "Transfert en cours de réconciliation." }, 409);
  if (record.completion_state !== "open") return json({ error: "Finalisation ou annulation déjà en cours." }, 409);
  let parts, hashes;
  try {
    hashes = readVerifiedManifest(record);
    if (hashes && (!verifiedResumeEnabled(env) || !await currentScanConsent(record) || (record.is_cover===1&&!coverUploadEnabled(env)))) return json({ error: "Reprise vérifiée ou consentement non disponible." }, 409);
    parts = hashes ? readVerifiedParts(record, hashes) : JSON.parse(record.uploaded_parts_json || "[]");
  }
  catch { return json({ error: "État du transfert invalide." }, 409); }
  return json({ uploadId, mediaId: record.media_id, totalSize: Number(record.total_size), partSize: Number(record.part_size), partCount: Math.ceil(Number(record.total_size) / Number(record.part_size)), uploadedParts: parts.map(part => part.partNumber), ...(hashes?{verifiedResume:true}:{}), ...coverResult(record) });
}


export async function onRequestDelete({ request, env, params }) {
  const productId = params?.id || "";
  const ctx = await contextFor({ request, env, productId });
  if (ctx.response) return ctx.response;
  const uploadId = new URL(request.url).searchParams.get("uploadId") || "";
  const record = await uploadRecord(env, uploadId, ctx.user.id, productId);
  if (!record) return json({ error: "Transfert introuvable." }, 404);
  if (record.cleanup_state && record.cleanup_state !== "active") return json({ error: "Transfert en cours de réconciliation." }, 409);
  if (record.completion_state !== "open") return json({ error: "Finalisation ou annulation déjà en cours." }, 409);

  const completionToken = crypto.randomUUID();
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  let claim;
  try {
    claim = await env.DB.prepare(`
      UPDATE media_multipart_uploads
      SET completion_state = 'claimed', completion_token = ?,
          completion_lease_until = ?, last_activity_at = ?
      WHERE id = ? AND upload_id = ? AND owner_user_id = ? AND product_id = ?
        AND status = 'uploading' AND cleanup_state = 'active'
        AND completion_state = 'open'
    `).bind(completionToken, leaseUntil, now.toISOString(),
      record.id, uploadId, ctx.user.id, productId).run();
  } catch {
    return json({ error: "Impossible de réserver l'annulation du transfert." }, 503);
  }
  if (Number(claim?.meta?.changes || 0) !== 1) return json({ error: "Une autre action traite déjà ce transfert." }, 409);

  try {
    await ctx.mediaBucket.resumeMultipartUpload(record.object_key, uploadId).abort();
    const object = await ctx.mediaBucket.get(record.object_key);
    if (object) {
      const referenced = await env.DB.prepare(
        "SELECT id FROM media_assets WHERE private_object_key = ? LIMIT 1"
      ).bind(record.object_key).first();
      if (referenced) {
        await env.DB.prepare(
          "DELETE FROM media_multipart_uploads WHERE id = ? AND completion_token = ? AND completion_state = 'claimed'"
        ).bind(record.id, completionToken).run();
        return json({ aborted: false, retainedReferenced: true }, 409);
      }
      await env.DB.prepare(`
        UPDATE media_multipart_uploads
        SET cleanup_state = 'orphan_review', cleanup_last_error = 'completed_object_unreferenced',
            completion_state = 'failed', completion_token = NULL, completion_lease_until = NULL
        WHERE id = ? AND completion_token = ? AND completion_state = 'claimed'
      `).bind(record.id, completionToken).run();
      return json({ error: "Un objet final existe sans référence média; il est conservé pour réconciliation admin." }, 409);
    }
    await env.DB.prepare(
      "DELETE FROM media_multipart_uploads WHERE id = ? AND completion_token = ? AND completion_state = 'claimed'"
    ).bind(record.id, completionToken).run();
  } catch {
    await markCompletionRetry(env, record, completionToken, "manual_abort_failed");
    return json({ error: "Impossible de confirmer l'annulation; la référence de transfert est conservée." }, 503);
  }
  return json({ aborted: true });
}
