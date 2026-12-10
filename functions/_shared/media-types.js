const STORED_MIME_TYPES = new Set([
  "application/pdf", "video/mp4", "video/webm", "application/epub+zip", "application/x-mobipocket-ebook", "application/zip",
  "application/vnd.rar", "application/x-7z-compressed", "application/gzip",
  "image/png", "image/jpeg", "image/gif", "image/bmp", "image/tiff", "image/webp",
  "audio/wav", "audio/mpeg", "audio/ogg", "audio/flac",
  "video/avi", "video/quicktime", "video/mpeg", "application/octet-stream"
]);

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

export function detectMediaMimeType(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || []);
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  if (bytes.length >= 5 && starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(...bytes.subarray(8, 12));
    return brand === "qt  " ? "video/quicktime" : "video/mp4";
  }
  if (bytes.length >= 4 && starts(0x1a, 0x45, 0xdf, 0xa3)) return "video/webm";
  if (bytes.length >= 68 && String.fromCharCode(...bytes.subarray(60, 68)) === "BOOKMOBI") return "application/x-mobipocket-ebook";
  if (bytes.length >= 30 && starts(0x50, 0x4b, 0x03, 0x04) && bytes[8] === 0 && bytes[9] === 0) {
    const filenameLength = bytes[26] | (bytes[27] << 8);
    const extraLength = bytes[28] | (bytes[29] << 8);
    const dataStart = 30 + filenameLength + extraLength;
    if (filenameLength === 8 && dataStart + 20 <= bytes.length &&
        String.fromCharCode(...bytes.subarray(30, 38)) === "mimetype" &&
        String.fromCharCode(...bytes.subarray(dataStart, dataStart + 20)) === "application/epub+zip") {
      return "application/epub+zip";
    }
  }
  if (bytes.length >= 4 && starts(0x50, 0x4b, 0x03, 0x04)) return "application/zip";
  if (bytes.length >= 7 && starts(0x52, 0x61, 0x72, 0x21, 0x1a, 0x07)) return "application/vnd.rar";
  if (bytes.length >= 6 && starts(0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c)) return "application/x-7z-compressed";
  if (bytes.length >= 2 && starts(0x1f, 0x8b)) return "application/gzip";
  if (bytes.length >= 8 && starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (bytes.length >= 2 && starts(0x42, 0x4d)) return "image/bmp";
  if (bytes.length >= 4 && (starts(0x49, 0x49, 0x2a, 0x00) || starts(0x4d, 0x4d, 0x00, 0x2a))) return "image/tiff";
  if (bytes.length >= 3 && starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (bytes.length >= 6 && (String.fromCharCode(...bytes.subarray(0, 6)) === "GIF87a" || String.fromCharCode(...bytes.subarray(0, 6)) === "GIF89a")) return "image/gif";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") return "image/webp";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WAVE") return "audio/wav";
  if (bytes.length >= 3 && String.fromCharCode(...bytes.subarray(0, 3)) === "ID3") return "audio/mpeg";
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  if (bytes.length >= 4 && starts(0x4f, 0x67, 0x67, 0x53)) return "audio/ogg";
  if (bytes.length >= 4 && starts(0x66, 0x4c, 0x61, 0x43)) return "audio/flac";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "AVI ") return "video/avi";
  if (bytes.length >= 4 && starts(0, 0, 1) && [0xba, 0xbb].includes(bytes[3])) return "video/mpeg";
  return "application/octet-stream";
}

export function classifyMediaType(mimeType) {
  if (mimeType === "application/pdf") return "pdf";
  if (typeof mimeType === "string" && mimeType.startsWith("video/")) return "video";
  if (mimeType === "application/epub+zip" || mimeType === "application/x-mobipocket-ebook") return "ebook";
  return "document";
}

export function isStoredMediaMimeType(mimeType) {
  return STORED_MIME_TYPES.has(mimeType);
}

export function isSafeInlineMediaType(mimeType) {
  return mimeType === "application/pdf" || mimeType === "video/mp4" || mimeType === "video/webm";
}

export function isSafeMediaObjectKey(productId, mediaId, key, mimeType) {
  if (typeof productId !== "string" || typeof mediaId !== "string" || typeof key !== "string") return false;
  if (!new RegExp("^" + UUID + "$", "i").test(productId) || !new RegExp("^" + UUID + "$", "i").test(mediaId)) return false;
  const match = key.match(new RegExp("^products/" + productId + "/" + mediaId + "(?:\\.(pdf|mp4|webm|epub|mobi))?$", "i"));
  if (!match) return false;
  if (!match[1] || typeof mimeType !== "string") return true;
  const legacyMime = {
    pdf:"application/pdf",
    mp4:"video/mp4",
    webm:"video/webm",
    epub:"application/epub+zip",
    mobi:"application/x-mobipocket-ebook"
  }[match[1].toLowerCase()];
  return legacyMime === mimeType;
}
