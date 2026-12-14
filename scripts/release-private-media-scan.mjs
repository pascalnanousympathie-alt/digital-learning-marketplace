import { readFile, rm } from "node:fs/promises";
import {
  buildScanFailureCallbackPayload,
  sendSignedScanCallback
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
  await sendSignedScanCallback(claim, payload, callbackSecret);
  process.stdout.write("Private-media scan lease released after scanner setup failure.\n");
}

main().catch(() => {
  console.error("Scanner setup failed; private media remains pending for retry.");
  process.exitCode = 1;
});
