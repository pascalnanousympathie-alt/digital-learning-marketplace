import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyMediaType,
  detectMediaMimeType,
  isSafeInlineMediaType,
  isSafeMediaObjectKey,
  isStoredMediaMimeType
} from "../functions/_shared/media-types.js";

test("detects common document, archive, image, audio and video signatures", () => {
  const samples = [
    ["application/pdf", [0x25,0x50,0x44,0x46,0x2d]],
    ["video/mp4", [0,0,0,24,0x66,0x74,0x79,0x70,0,0,0,0]],
    ["video/webm", [0x1a,0x45,0xdf,0xa3]],
    ["application/zip", [0x50,0x4b,0x03,0x04]],
    ["application/vnd.rar", [0x52,0x61,0x72,0x21,0x1a,0x07,0]],
    ["application/x-7z-compressed", [0x37,0x7a,0xbc,0xaf,0x27,0x1c]],
    ["image/png", [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]],
    ["image/jpeg", [0xff,0xd8,0xff]],
    ["image/bmp", [0x42,0x4d,0,0]],
    ["image/tiff", [0x49,0x49,0x2a,0x00]],
    ["video/quicktime", [0,0,0,24,0x66,0x74,0x79,0x70,0x71,0x74,0x20,0x20]],
    ["audio/wav", [0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x41,0x56,0x45]],
    ["audio/mpeg", [0x49,0x44,0x33,0x04]]
  ];
  for (const [expected, bytes] of samples) {
    assert.equal(detectMediaMimeType(Uint8Array.from(bytes)), expected);
    assert.equal(isStoredMediaMimeType(expected), true);
  }
});

function makeEpubSample() {
  const filename = new TextEncoder().encode("mimetype");
  const content = new TextEncoder().encode("application/epub+zip");
  const bytes = new Uint8Array(30 + filename.length + content.length);
  bytes.set([0x50, 0x4b, 0x03, 0x04], 0);
  bytes[26] = filename.length;
  bytes.set(filename, 30);
  bytes.set(content, 30 + filename.length);
  return bytes;
}

function makeMobiSample() {
  const bytes = new Uint8Array(68);
  bytes.set(new TextEncoder().encode("BOOKMOBI"), 60);
  return bytes;
}

test("detects EPUB and MOBI signatures as stored e-books", () => {
  for (const [mime, bytes] of [
    ["application/epub+zip", makeEpubSample()],
    ["application/x-mobipocket-ebook", makeMobiSample()]
  ]) {
    assert.equal(detectMediaMimeType(bytes), mime);
    assert.equal(isStoredMediaMimeType(mime), true);
    assert.equal(classifyMediaType(mime), "ebook");
    assert.equal(isSafeInlineMediaType(mime), false);
  }
});

test("unknown and executable-like bytes are stored as opaque binary, never executable MIME", () => {
  assert.equal(detectMediaMimeType(Uint8Array.from([0x4d,0x5a,0,0,0,0])), "application/octet-stream");
  assert.equal(detectMediaMimeType(new TextEncoder().encode("<html>unsafe</html>")), "application/octet-stream");
  assert.equal(classifyMediaType("application/octet-stream"), "document");
});

test("only PDF and supported video formats are eligible for inline rendering", () => {
  for (const mime of ["application/pdf","video/mp4","video/webm"]) assert.equal(isSafeInlineMediaType(mime), true);
  for (const mime of ["application/zip","application/epub+zip","application/x-mobipocket-ebook","image/png","audio/mpeg","application/octet-stream"]) assert.equal(isSafeInlineMediaType(mime), false);
});

test("media object keys are bound to product and media UUIDs and support legacy extensions", () => {
  const productId = "11111111-1111-4111-8111-111111111111";
  const mediaId = "22222222-2222-4222-8222-222222222222";
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/${mediaId}`), true);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/${mediaId}.pdf`, "application/pdf"), true);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/${mediaId}.epub`, "application/epub+zip"), true);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/${mediaId}.mobi`, "application/x-mobipocket-ebook"), true);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/${mediaId}`, "application/epub+zip"), true);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/${mediaId}`, "application/x-mobipocket-ebook"), true);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/${mediaId}.epub`, "application/pdf"), false);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, `products/${productId}/other.pdf`), false);
  assert.equal(isSafeMediaObjectKey(productId, mediaId, "../public/file.pdf"), false);
});
