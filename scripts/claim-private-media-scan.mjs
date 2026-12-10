import { appendFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  assertValidScanClaim,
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
  if (process.env.PRIVATE_MEDIA_SCAN_ENABLED !== "true" ||
      process.env.PRIVATE_MEDIA_SCAN_CONSENT_APPROVED !== "true" ||
      process.env.PRIVATE_MEDIA_SCAN_PROCESSOR_REVIEWED !== "true") {
    throw new Error("Private media scanning is not enabled by all required privacy and processor approvals.");
  }
  validatePrivateScanPrerequisites(process.env);
  const runnerSecret = requiredEnv("MEDIA_SCAN_RUNNER_SECRET", 32);
  const runnerTemp = requiredEnv("RUNNER_TEMP", 1);
  const outputPath = requiredEnv("GITHUB_OUTPUT", 1);
  const response = await fetch(CLAIM_URL, {
    method: "POST",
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

  const claim = await response.json();
  assertValidScanClaim(claim);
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
