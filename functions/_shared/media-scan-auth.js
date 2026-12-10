const encoder = new TextEncoder();
const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidMediaScanRunnerSecret(secret) {
  return typeof secret === "string" && secret.length >= 32 &&
    !/[\\r\\n\\0]/.test(secret);
}

export async function deriveMediaScanToken(secret, purpose, jobId) {
  if (!isValidMediaScanRunnerSecret(secret) ||
      !["nonce", "lease"].includes(purpose) ||
      typeof jobId !== "string" || !JOB_ID.test(jobId)) {
    throw new Error("Invalid media scan token input.");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const message = encoder.encode(`academie-numerique:media-scan:v1:${purpose}:${jobId}`);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return [...digest].map(value => value.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export function constantTimeEqualText(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let index = 0; index < a.length; index++) mismatch |= a[index] ^ b[index];
  return mismatch === 0;
}
