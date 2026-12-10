import { readFile, rm } from "node:fs/promises";
import {
  buildScanFailureCallbackPayload,
  signMediaScanCallback
} from "./private-media-scan-lib.mjs";

function requiredEnv(name, minLength = 1) {
  const value = process.env[name];
  if (typeof value !== "string" || value.length < minLength ||
      /[\r\n\0]/.test(value)) {
    throw new Error("Required scanner recovery configuration is unavailable.");
  }
  return value;
}

async function main() {
  const claimPath = requiredEnv("SCAN_CLAIM_PATH", 1);
  let claim;
  try {
    claim = JSON.parse(await readFile(claimPath, "utf8"));
  } finally {
    await rm(claimPath, { force: true });
  }

  const callbackSecret = requiredEnv("MEDIA_SCAN_CALLBACK_SECRET", 32);
  const payload = buildScanFailureCallbackPayload(claim);
  const signed = signMediaScanCallback(payload, callbackSecret);
  const response = await fetch(claim.callbackUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Media-Scan-Signature": signed.signature,
      "Accept": "application/json"
    },
    body: signed.body,
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) {
    throw new Error("Preview did not accept the scanner setup failure notification.");
  }
  process.stdout.write("Private-media scan lease released after scanner setup failure.\n");
}

main().catch(() => {
  console.error("Scanner setup failed; private media remains pending for retry.");
  process.exitCode = 1;
});
