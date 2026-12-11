/**
 * Read-only B2 authorization-scope preflight.
 *
 * Does not list/download objects, claim scan jobs or transmit seller media.
 * Provide ONLY a dedicated scanner Application Key through the environment.
 * Never use the B2 Master Key. No credentials or authorization tokens are logged.
 */
import { pathToFileURL } from "node:url";
import { assertReadOnlyB2Authorization } from "./private-media-scan-lib.mjs";

export const SCANNER_BUCKET = "academie-numerique-private";
export const SCANNER_PREFIX = "products/";
const AUTH_URL = "https://api.backblazeb2.com/b2api/v4/b2_authorize_account";

export async function verifyScannerB2Scope(env, fetchImpl = fetch) {
  const id = env?.B2_READONLY_KEY_ID;
  const secret = env?.B2_READONLY_APPLICATION_KEY;
  if (typeof id !== "string" || id.length < 10 ||
      typeof secret !== "string" || secret.length < 20 ||
      /[\r\n\0]/.test(id) || /[\r\n\0]/.test(secret)) {
    const error = new Error("Dedicated scanner credentials are not configured.");
    error.code = "B2_SCANNER_CREDENTIALS_UNAVAILABLE";
    throw error;
  }
  const response = await fetchImpl(AUTH_URL, {
    method: "GET",
    redirect: "error",
    headers: {
      Authorization: "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(15000)
  });
  if (!response?.ok) throw new Error("B2 authorization request failed.");
  const auth = await response.json();
  // Do not print, return, persist, or reuse the authorization token.
  assertReadOnlyB2Authorization(auth, SCANNER_BUCKET, SCANNER_PREFIX + "_scope-check");
  return { bucket: SCANNER_BUCKET, prefix: SCANNER_PREFIX, capabilities: ["readFiles"] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  verifyScannerB2Scope(process.env).then(result => {
    console.log("PASS: B2 scanner scope is readFiles-only for " + result.bucket + "/" + result.prefix);
    console.log("This does not authorize scanning or activate any governance gate.");
  }).catch(error => {
    console.error(error?.code === "B2_SCANNER_CREDENTIALS_UNAVAILABLE"
      ? "BLOCKED: Configure valid B2_READONLY_KEY_ID and B2_READONLY_APPLICATION_KEY scanner credentials in the execution environment."
      : "BLOCKED: B2 scanner scope could not be verified. Check credential validity and the exact readFiles-only bucket/prefix restriction.");
    process.exitCode = 1;
  });
}
