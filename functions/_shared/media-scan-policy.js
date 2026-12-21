const REQUIRED_APPROVALS = [
  "PRIVATE_MEDIA_SCAN_ENABLED",
  "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
  "PRIVATE_MEDIA_SCAN_CONSENT_APPROVED",
  "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED",
  "PRIVATE_MEDIA_SCAN_OWNER_APPROVED",
  "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED"
];

function present(value) {
  return typeof value === "string" && value.trim().length > 0 &&
    !value.includes(String.fromCharCode(10)) &&
    !value.includes(String.fromCharCode(13)) &&
    !value.includes(String.fromCharCode(0));
}

export function approvedPolicy(policy, env) {
  const records = policy?.records;
  const target = policy?.target;
  return policy?.status === "approved" &&
    records?.privacyNotice?.status === "approved" &&
    records?.sellerConsent?.status === "approved" &&
    records?.sellerConsent?.perJobEnforcementImplemented === true &&
    records?.processorReview?.status === "approved" &&
    records?.ownerApproval?.status === "approved" &&
    REQUIRED_APPROVALS.every(name => env?.[name] === "true") &&
    env?.PRIVATE_MEDIA_SCAN_B2_BUCKET_NAME === target?.bucket &&
    env?.PRIVATE_MEDIA_SCAN_B2_PREFIX === target?.prefix &&
    env?.PRIVATE_MEDIA_SCAN_B2_PERMISSIONS === "readFiles" &&
    env?.PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED === "true" &&
    present(records?.privacyNotice?.version) &&
    env?.PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION === records.privacyNotice.version &&
    present(records?.sellerConsent?.version) &&
    env?.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION === records.sellerConsent.version &&
    typeof records?.privacyNotice?.draftFr === "string" && records.privacyNotice.draftFr.trim().length > 0 &&
    typeof records?.sellerConsent?.draftFr === "string" && records.sellerConsent.draftFr.trim().length > 0 &&
    present(env?.PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF) &&
    present(env?.PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID) &&
    present(env?.PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID);
}
