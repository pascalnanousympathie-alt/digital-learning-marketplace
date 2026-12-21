// Server-only D1 adapter. No route or activation. The caller authenticates the
// seller and passes the route-bound media ID separately from the request body.
// This never grants scan permission or updates the policy table.
const id = value => typeof value === "string" && /^[\w-]{1,128}$/.test(value);
const version = value => typeof value === "string" && /^[\w.-]{1,40}$/.test(value) && !/draft/i.test(value);
const digest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

export async function recordConsentDecision(db, actor, media, body) {
  if (!id(actor) || !id(media) || body?.media !== media || !id(body.requestId) ||
      !id(body.priorId) || body.requestId === body.priorId ||
      !(body.priorRevokedAt === null || (typeof body.priorRevokedAt === "string" &&
        body.priorRevokedAt.length <= 40 && Number.isFinite(Date.parse(body.priorRevokedAt))))) {
    throw new Error("Invalid consent reference");
  }
  const renew = body.decision === "renew";
  if (renew ? (body.accepted !== true || !version(body.noticeVersion) || !version(body.consentVersion)
      || !digest(body.noticeHash) || !digest(body.consentHash))
      : (body.decision !== "withdraw" || body.priorRevokedAt !== null || body.accepted !== undefined)) {
    throw new Error("Invalid consent decision");
  }
  const args = [body.requestId, media, actor, body.priorId, body.priorRevokedAt, body.decision,
    ...(renew ? [body.noticeVersion,body.consentVersion,body.noticeHash,body.consentHash] : [null,null,null,null])];
  // Both statements execute in a D1 batch. The compare-and-set, revocation,
  // replacement and cancellation are part of one atomic SQL INSERT.
  const [, receipt] = await db.batch([
    db.prepare(`INSERT INTO media_consent_decisions(request_id,media_id,actor,prior_id,prior_revoked_at,
      decision,notice_version,consent_version,notice_hash,consent_hash) VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(request_id) DO NOTHING`).bind(...args),
    db.prepare(`SELECT request_id AS requestId,decision,decided_at AS decidedAt
      FROM media_consent_decisions WHERE request_id=? AND media_id=? AND actor=? AND prior_id=?
      AND prior_revoked_at IS ? AND decision=? AND notice_version IS ? AND consent_version IS ?
      AND notice_hash IS ? AND consent_hash IS ?
      AND EXISTS (SELECT 1 FROM media_assets m JOIN products p ON p.id=m.product_id
        WHERE m.id=media_consent_decisions.media_id AND p.owner_user_id=media_consent_decisions.actor)`).bind(...args)
  ]);
  if (receipt?.results?.length !== 1) throw new Error("Consent request conflict");
  return receipt.results[0]; // Historical receipt only, never evidence of present consent.
}
