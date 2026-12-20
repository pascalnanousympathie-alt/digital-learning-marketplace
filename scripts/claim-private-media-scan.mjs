import { appendFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";
import {
  readBoundedScanClaim,
  validatePrivateScanPrerequisites
} from "./private-media-scan-lib.mjs";

const PREVIEW_ORIGIN = "https://scan-mainline-preview.academie-numerique-preview.pages.dev";
const CLAIM_URL = `${PREVIEW_ORIGIN}/api/internal/media-scan-claim`;

function requiredEnv(name, minLength = 1) {
  const value = process.env[name];
  if (typeof value !== "string" || value.length < minLength ||
      /[\r\n\0]/.test(value)) {
    throw new Error("Required scanner configuration is unavailable.");
  }
  return value;
}

async function main() {
  const records = PRIVATE_MEDIA_SCAN_POLICY.records;
  if (PRIVATE_MEDIA_SCAN_POLICY.status !== "approved" ||
      records.privacyNotice.status !== "approved" ||
      records.sellerConsent.status !== "approved" ||
      records.processorReview.status !== "approved" ||
      records.processorReview.executionBackend !== "github-hosted" ||
      records.ownerApproval.status !== "approved") {
    throw new Error("The central privacy and processor policy has not been formally approved.");
  }

  const requiredApprovals = [
    "PRIVATE_MEDIA_SCAN_ENABLED",
    "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_PUBLISHED",
    "PRIVATE_MEDIA_SCAN_CONSENT_APPROVED",
    "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED",
    "PRIVATE_MEDIA_SCAN_OWNER_APPROVED",
    "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_PER_JOB_ENFORCED"
  ];
  if (requiredApprovals.some(name => process.env[name] !== "true")) {
    throw new Error("Private media scanning is not enabled by all required governance approvals.");
  }

  const target = PRIVATE_MEDIA_SCAN_POLICY.target;
  if (process.env.B2_READONLY_BUCKET_NAME !== target.bucket ||
      process.env.PRIVATE_MEDIA_SCAN_B2_PREFIX !== target.prefix ||
      process.env.PRIVATE_MEDIA_SCAN_B2_PERMISSIONS !== target.permissions[0] ||
      process.env.PRIVATE_MEDIA_SCAN_B2_READONLY_SCOPE_VERIFIED !== "true") {
    throw new Error("The dedicated B2 scanner key scope is not verified against the central policy.");
  }

  const requiredEvidence = [
    "PRIVATE_MEDIA_SCAN_PRIVACY_NOTICE_VERSION",
    "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_VERSION",
    "PRIVATE_MEDIA_SCAN_SELLER_CONSENT_EVIDENCE_REF",
    "PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEW_ID",
    "PRIVATE_MEDIA_SCAN_OWNER_APPROVAL_ID"
  ];
  for (const name of requiredEvidence) requiredEnv(name, 1);
  if (process.env[records.privacyNotice.versionVariable] !== records.privacyNotice.version ||
      process.env[records.sellerConsent.versionVariable] !== records.sellerConsent.version) {
    throw new Error("The scanner governance versions do not match the current policy.");
  }
  if (PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent.perJobEnforcementImplemented !== true) {
    throw new Error("Per-file seller consent enforcement is not implemented.");
  }

  validatePrivateScanPrerequisites(process.env);
  const runnerSecret = requiredEnv("MEDIA_SCAN_RUNNER_SECRET", 32);
  const runnerTemp = requiredEnv("RUNNER_TEMP", 1);
  const outputPath = requiredEnv("GITHUB_OUTPUT", 1);
  const response = await fetch(CLAIM_URL, {
    method: "POST",
    redirect: "error",
    headers: {
      "Authorization": `Bearer ${runnerSecret}`,
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: "{}",
    signal: AbortSignal.timeout(15_000)
  });

  if (response.status === 404) {
    await appendFile(outputPath, "has_job=false\n", { encoding: "utf8" });
    process.stdout.write("No pending private-media scan job.\n");
    return;
  }
  if (!response.ok) {
    throw new Error("The Preview scan queue did not return a valid claim.");
  }

  const claim = await readBoundedScanClaim(response);
  const claimPath = join(runnerTemp, "academie-media-scan-claim.json");
  await writeFile(claimPath, JSON.stringify(claim), {
    encoding: "utf8",
    mode: 0o600,
    flag: "wx"
  });
  await appendFile(outputPath, "has_job=true\n", { encoding: "utf8" });
  process.stdout.write("One private-media scan job was claimed securely.\n");
}

main().catch(() => {
  console.error("Private-media scan queue claim failed closed.");
  process.exitCode = 1;
});
