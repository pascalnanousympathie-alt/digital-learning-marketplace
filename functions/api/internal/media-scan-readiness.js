const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};

const REQUIRED = Object.freeze({
  bucket: "academie-numerique-private",
  prefix: "products/",
  permissions: "readFiles"
});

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
    !/[\r\n\0]/.test(value);
}

/**
 * Internal Preview readiness manifest for private-media scanning.
 * Never returns credential values. Approval identifiers are opaque references,
 * not the approval documents themselves. All gates default to false.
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

  const checks = {
    statusSecretConfigured: true,
    b2BucketExact: env.PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME === REQUIRED.bucket,
    b2PrefixExact: env.PRIVATE_MEDIA_SCAN_B2_PREFIX === REQUIRED.prefix,
    b2ReadOnlyPermissionDeclared: env.PRIVATE_MEDIA_SCAN_B2_PERMISSIONS === REQUIRED.permissions,
    b2ScopeManuallyVerified: env.PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED === "true",
    privacyNoticeVersionPresent: present(env.PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION),
    sellerConsentVersionPresent: present(env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION),
    privacyNoticePublished: env.PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED === "true",
    sellerConsentPolicyVersionPresent: present(env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION),
    sellerConsentEvidenceReferencePresent: present(env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF),
    // Per-seller consent is not yet persisted and enforced on each scan job.
    sellerConsentPerJobEnforcementImplemented: false,
    processorReviewApproved: env.PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED === "true",
    processorReviewReferencePresent: present(env.PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID),
    ownerApprovalGranted: env.PRIVATE_MEDIA_SCAN_OWNER_APPROVED === "true",
    ownerApprovalReferencePresent: present(env.PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID),
    scannerEnabled: env.PRIVATE_MEDIA_SCAN_ENABLED === "true"
  };
  const blockers = Object.entries(checks)
    .filter(([, passed]) => !passed)
    .map(([name]) => name);

  return json({
    schemaVersion: 1,
    checkedAt: new Date().toISOString(),
    ready: blockers.length === 0,
    target: { environment: "preview", bucket: REQUIRED.bucket, prefix: REQUIRED.prefix },
    requiredB2Permissions: [REQUIRED.permissions],
    checks,
    approvalReferences: {
      privacyNoticeVersion: present(env.PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION)
        ? env.PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION : null,
      sellerConsentVersion: present(env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION)
        ? env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION : null,
      sellerConsentEvidenceRef: present(env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF)
        ? env.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF : null,
      processorReviewId: present(env.PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID)
        ? env.PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID : null,
      ownerApprovalId: present(env.PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID)
        ? env.PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID : null
    },
    blockers
  });
}
