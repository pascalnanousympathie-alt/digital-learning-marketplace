import { PRIVATE_MEDIA_SCAN_POLICY as policy } from "../../../config/private-media-scan-policy.js";
import { workspaceJson as json, workspaceBody, workspaceUser, isWorkspaceId } from "../../_shared/seller-workspace.js";
import { sha256Bytes } from "../../_shared/verified-multipart.js";
import { recordConsentDecision } from "../../_shared/consent-renewal.js";

const unavailable = () => json({error:"Gestion des consentements indisponible."},503);
const invalid = () => json({error:"Demande de consentement invalide."},400);
const conflict = () => json({error:"La décision ou la notice a changé. Actualisez le fichier."},409);
const reference = ["media","priorId","priorRevokedAt","decision","requestId"];
const terms = ["noticeVersion","consentVersion","noticeHash","consentHash"];
const text = value => typeof value === "string" && value.trim().length > 0;
const hash = value => sha256Bytes(new TextEncoder().encode(value));

// Do not derive approval from a client-provided hash, a version or a flag alone.
// An empty policy leaves the withdrawal path available.
async function approvedOffer(env) {
  const {privacyNotice:n,sellerConsent:c,processorReview:p,ownerApproval:o}=policy.records;
  if (![policy,n,c,p,o].every(record=>record.status==="approved") ||
      ![n,c].every(r=>text(r.draftFr) && text(r.version) && !/draft/i.test(r.version) &&
        env[r.versionVariable]===r.version) ||
      ![n.publishedVariable,"PRIVATE_MEDIA_SCAN_CONSENT_APPROVED",p.approvalVariable,o.approvalVariable,
        "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED"].every(key=>env[key]==="true") ||
      ![c.evidenceReferenceVariable,p.referenceVariable,o.referenceVariable].every(key=>text(env[key])) ||
      c.perJobEnforcementImplemented!==true) return null;
  const approved=await env.DB.prepare(`SELECT notice_version AS noticeVersion,consent_version AS consentVersion,
    notice_hash AS noticeHash,consent_hash AS consentHash FROM media_consent_policy WHERE singleton=1`).first();
  if (!approved || approved.noticeVersion!==n.version || approved.consentVersion!==c.version ||
      approved.noticeHash!==await hash(n.draftFr) || approved.consentHash!==await hash(c.draftFr)) return null;
  return {...approved,noticeText:n.draftFr,consentText:c.draftFr};
}

async function handle({request,env}) {
  if (env?.MEDIA_CONSENT_DECISIONS_ENABLED!=="true") return unavailable();
  const url=new URL(request.url), query=url.searchParams, post=request.method==="POST";
  const media=query.get("media"), product=query.get("product");
  if (query.size!==1 || !(isWorkspaceId(media) || (!post && isWorkspaceId(product)))) return invalid();
  if (request.headers.has("origin") && request.headers.get("origin")!==url.origin)
    return json({error:"Origine interdite."},403);
  const auth=await workspaceUser(request,env);
  if (auth.response) return auth.response;
  const db=env.DB, actor=auth.user.id;
  try {
    // Fail closed on the old 0020 schema or a partial proposal installation.
    const schema=await db.prepare(`SELECT count(*) AS n FROM sqlite_schema WHERE
      (type='trigger' AND name IN ('consent_decide','consent_cancel_jobs','consent_job_exact_policy',
      'media_scan_consent_matches_product_owner','media_scan_consent_evidence_immutable',
      'media_scan_consent_revocation_once','media_scan_job_requires_active_seller_consent',
      'consent_decision_immutable','consent_decision_no_delete','consent_identity_locked','consent_no_delete'))
      OR (type='table' AND name IN ('media_consent_decisions','media_consent_policy'))
      OR (type='index' AND name IN ('media_consent_revision','media_consent_active'))`).first();
    if (schema?.n!==15) return unavailable();
    const owned=` FROM media_assets m JOIN products p ON p.id=m.product_id
      JOIN media_scan_consents c ON c.media_id=m.id AND c.seller_user_id=p.owner_user_id
      WHERE p.owner_user_id=? AND c.revision=(SELECT max(revision) FROM media_scan_consents WHERE media_id=m.id)`;
    if (product) {
      const rows=await db.prepare("SELECT m.id AS media,m.original_filename AS filename"+owned+
        " AND p.id=? ORDER BY m.id").bind(actor,product).all();
      return json({items:rows.results});
    }
    const prior=await db.prepare("SELECT c.id AS priorId,c.revoked_at AS priorRevokedAt"+owned+
      " AND m.id=?").bind(actor,media).first();
    if (!prior) return json({error:"Fichier introuvable."},404);
    if (!post) return json({media,...prior,offer:await approvedOffer(env)});
    const {response,body}=await workspaceBody(request,2048);
    if (response) return response;
    const renew=body.decision==="renew";
    const fields=renew ? [...reference,"accepted",...terms] : reference;
    if (body.media!==media || !isWorkspaceId(body.requestId) || Object.keys(body).length!==fields.length ||
        !fields.every(field=>Object.hasOwn(body,field))) return invalid();
    if (renew) {
      if (body.accepted!==true) return invalid();
      const offer=await approvedOffer(env);
      if (!offer || !terms.every(key=>offer[key]===body[key])) return conflict();
    }
    // The trigger performs the final atomic ownership, revision and policy checks.
    // Never infer current consent from an idempotent historical receipt.
    return json(await recordConsentDecision(db,actor,media,body));
  } catch (error) {
    if (/^Invalid consent (reference|decision)$/.test(error.message)) return invalid();
    if (/stale or unauthorized decision|unapproved policy|Consent request conflict/.test(error.message)) return conflict();
    return unavailable();
  }
}

export const onRequestGet=handle;
export const onRequestPost=handle;
