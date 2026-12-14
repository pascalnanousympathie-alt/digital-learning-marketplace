import { PRIVATE_MEDIA_SCAN_POLICY } from "../../../config/private-media-scan-policy.js";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};

function json(data, status = 200) {
  return Response.json(data, { status, headers: NO_STORE_HEADERS });
}

function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}

function present(value) {
  return typeof value === "string" && value.trim().length > 0 &&
    !value.includes(String.fromCharCode(10)) &&
    !value.includes(String.fromCharCode(13)) &&
    !value.includes(String.fromCharCode(0));
}

/**
 * Authenticated Preview-only readiness API for the central policy manifest.
 * Returns policy metadata and draft governance text, never credential values.
 * All approvals remain false until separately evidenced and reviewed.
 */
export async function onRequestGet({ request, env }) {
  const secret = env?.MEDIA_SCAN_STATUS_SECRET;
  if (!present(secret) || secret.length < 32) {
    return json({ error: "Authentification de disponibilité non configurée." }, 503);
  }
  if (!constantTimeEqual(
    request.headers.get("authorization") || "",
    `Bearer ${secret}`
  )) {
    return json({ error: "Authentification invalide." }, 401);
  }
  if (typeof env?.OPERATIONS_AGENT?.fetch !== "function") {
    return json({ error: "Agent Preview indisponible." }, 503);
  }

  const target = PRIVATE_MEDIA_SCAN_POLICY.target;
  const records = PRIVATE_MEDIA_SCAN_POLICY.records;
  const checks = {
    statusSecretConfigured: true,
    policyStatusApproved: PRIVATE_MEDIA_SCAN_POLICY.status === "approved",
    privacyNoticeRecordApproved: records.privacyNotice.status === "approved",
    sellerConsentRecordApproved: records.sellerConsent.status === "approved",
    processorReviewRecordApproved: records.processorReview.status === "approved",
    ownerApprovalRecordApproved: records.ownerApproval.status === "approved",
    b2BucketExact: env.PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME === target.bucket,
    b2PrefixExact: env.PRIVATE_MEDIA_SCAN_B2_PREFIX === target.prefix,
    b2ReadOnlyPermissionDeclared:
      env.PRIVATE_MEDIA_SCAN_B2_PERMISSIONS === target.permissions[0] &&
      target.permissions.length === 1,
    b2ScopeManuallyVerified: env[target.manuallyVerifiedVariable] === "true",
    privacyNoticeVersionPresent: present(env[records.privacyNotice.versionVariable]),
    privacyNoticeVersionExact: present(records.privacyNotice.version) &&
      env[records.privacyNotice.versionVariable] === records.privacyNotice.version,
    privacyNoticeTextPresent: typeof records.privacyNotice.draftFr === "string" &&
      records.privacyNotice.draftFr.trim().length > 0,
    privacyNoticePublished: env[records.privacyNotice.publishedVariable] === "true",
    sellerConsentVersionPresent: present(env[records.sellerConsent.versionVariable]),
    sellerConsentVersionExact: present(records.sellerConsent.version) &&
      env[records.sellerConsent.versionVariable] === records.sellerConsent.version,
    sellerConsentTextPresent: typeof records.sellerConsent.draftFr === "string" &&
      records.sellerConsent.draftFr.trim().length > 0,
    sellerConsentApproved: env.PRIVATE_MEDIA_SCAN_CONSENT_APPROVED === "true",
    sellerConsentEvidenceReferencePresent:
      present(env[records.sellerConsent.evidenceReferenceVariable]),
    sellerConsentPerJobEnforcementImplemented:
      records.sellerConsent.perJobEnforcementImplemented === true &&
      env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED === "true",
    processorReviewApproved:
      env[records.processorReview.approvalVariable] === "true",
    processorReviewReferencePresent:
      present(env[records.processorReview.referenceVariable]),
    ownerApprovalGranted: env[records.ownerApproval.approvalVariable] === "true",
    ownerApprovalReferencePresent:
      present(env[records.ownerApproval.referenceVariable]),
    scannerEnabled: env.PRIVATE_MEDIA_SCAN_ENABLED === "true"
  };
  const blockers = Object.entries(checks)
    .filter(([, passed]) => !passed)
    .map(([name]) => name);

  return json({
    schemaVersion: 1,
    checkedAt: new Date().toISOString(),
    ready: blockers.length === 0,
    policy: PRIVATE_MEDIA_SCAN_POLICY,
    target: {
      environment: PRIVATE_MEDIA_SCAN_POLICY.environment,
      bucket: target.bucket,
      prefix: target.prefix
    },
    requiredB2Permissions: [...target.permissions],
    checks,
    approvalReferences: {
      privacyNoticeVersion: present(env[records.privacyNotice.versionVariable])
        ? env[records.privacyNotice.versionVariable] : null,
      sellerConsentVersion: present(env[records.sellerConsent.versionVariable])
        ? env[records.sellerConsent.versionVariable] : null,
      sellerConsentEvidenceRef: present(env[records.sellerConsent.evidenceReferenceVariable])
        ? env[records.sellerConsent.evidenceReferenceVariable] : null,
      processorReviewId: present(env[records.processorReview.referenceVariable])
        ? env[records.processorReview.referenceVariable] : null,
      ownerApprovalId: present(env[records.ownerApproval.referenceVariable])
        ? env[records.ownerApproval.referenceVariable] : null
    },
    blockers
  });
}
