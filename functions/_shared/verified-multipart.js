import { MAX_SCANNABLE_MEDIA_BYTES } from "./media-limits.js";

// The v1 manifest commits to every byte, ordered in fixed 8 MiB chunks.
// It is not the SHA-256 of the concatenated file or a clean scanner verdict.
export const VERIFIED_PART_SIZE = 8 * 1024 * 1024;
export const VERIFIED_MAX_PARTS = MAX_SCANNABLE_MEDIA_BYTES / VERIFIED_PART_SIZE;
export const VERIFIED_PROTOCOL = "verified-v1";
export function verifiedResumeEnabled(env) {
  return env?.VERIFIED_MULTIPART_RESUME_ENABLED === "true";
}
export function canonicalManifest(hashes, totalSize, partSize) {
  if (!Number.isSafeInteger(totalSize) || totalSize < 1 || totalSize > MAX_SCANNABLE_MEDIA_BYTES ||
      partSize !== VERIFIED_PART_SIZE || !Array.isArray(hashes) ||
      hashes.length !== Math.ceil(totalSize / partSize) || hashes.length > VERIFIED_MAX_PARTS ||
      hashes.some(hash => typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash))) {
    throw new Error("Manifeste de fichier invalide.");
  }
  return JSON.stringify(hashes);
}
export function readVerifiedManifest(record) {
  if (record.resume_manifest_json == null) return null;
  const hashes = JSON.parse(record.resume_manifest_json);
  if (canonicalManifest(hashes, Number(record.total_size), Number(record.part_size)) !== record.resume_manifest_json) {
    throw new Error("Identité de fichier à réconcilier.");
  }
  return hashes;
}
export function readVerifiedParts(record, hashes) {
  const parts = JSON.parse(record.uploaded_parts_json);
  if (!Array.isArray(parts) || parts.length > hashes.length ||
      parts.some((part, index) => !part || !Number.isInteger(part.partNumber) ||
        part.partNumber < 1 || part.partNumber > hashes.length ||
        (index > 0 && parts[index - 1].partNumber >= part.partNumber) ||
        typeof part.etag !== "string" || !part.etag || part.etag.length > 256 ||
        part.sha256 !== hashes[part.partNumber - 1])) {
    throw new Error("Blocs vérifiés à réconcilier.");
  }
  return parts;
}
export async function sha256Bytes(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map(value => value.toString(16).padStart(2, "0")).join("");
}
