const encoder = new TextEncoder();
const EMPTY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

const MAX_B2_ERROR_RESPONSE_BYTES = 4096;
const MAX_B2_XML_RESPONSE_BYTES = 16 * 1024;

async function readBoundedResponseText(response, maxBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) {
    throw new Error("Invalid B2 response size limit.");
  }

  const declared = response.headers.get("content-length");
  if (declared !== null) {
    if (!/^\d+$/.test(declared) || !Number.isSafeInteger(Number(declared))) {
      try { await response.body?.cancel(); } catch { /* Reject malformed response length. */ }
      throw new Error("Backblaze B2 response length is invalid.");
    }
    if (Number(declared) > maxBytes) {
      try { await response.body?.cancel(); } catch { /* Reject oversized response. */ }
      throw new Error("Backblaze B2 response exceeded the configured size limit.");
    }
  }

  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > maxBytes - totalBytes) {
        try { await reader.cancel(); } catch { /* Reject oversized response. */ }
        throw new Error("Backblaze B2 response exceeded the configured size limit.");
      }
      totalBytes += value.byteLength;
      chunks.push(value);
    }
  } catch (error) {
    if (String(error?.message || "").includes("configured size limit")) throw error;
    throw new Error("Backblaze B2 response could not be read.");
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Backblaze B2 response is not valid UTF-8.");
  }
}

function awsEncode(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, char => "%" + char.charCodeAt(0).toString(16).toUpperCase());
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
}

async function sha256(value) {
  return hex(await crypto.subtle.digest("SHA-256", value instanceof ArrayBuffer ? value : encoder.encode(value)));
}

async function hmac(key, value) {
  const imported = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", imported, encoder.encode(value)));
}

function xmlValue(xml, name) {
  const opening = "<" + name + ">";
  const closing = "</" + name + ">";
  const start = xml.indexOf(opening);
  if (start < 0) return "";
  const valueStart = start + opening.length;
  const end = xml.indexOf(closing, valueStart);
  if (end < 0) return "";
  return xml.slice(valueStart, end).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function canonicalQuery(entries) {
  return entries
    .map(([key, value]) => [awsEncode(key), awsEncode(value)])
    .sort((a, b) => compareText(a[0], b[0]) || compareText(a[1], b[1]))
    .map(([key, value]) => key + "=" + value)
    .join("&");
}

function safeObjectKey(key) {
  return typeof key === "string" && /^products\/[0-9a-f-]{36}\/[0-9a-f-]{36}(?:\.(?:pdf|mp4|webm|epub|mobi))?$/i.test(key);
}

function safeEndpoint(value) {
  let endpoint;
  try { endpoint = new URL(value); } catch { return null; }
  if (endpoint.protocol !== "https:" || endpoint.port || endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== "/" ||
      !/^s3\.[a-z0-9-]+\.backblazeb2\.com$/i.test(endpoint.hostname)) return null;
  return endpoint;
}

export function createBackblazeB2Storage(env, fetchImpl = fetch) {
  const endpoint = safeEndpoint(env.B2_S3_ENDPOINT);
  const bucket = typeof env.B2_BUCKET === "string" ? env.B2_BUCKET.trim() : "";
  const keyId = typeof env.B2_KEY_ID === "string" ? env.B2_KEY_ID.trim() : "";
  const applicationKey = typeof env.B2_APPLICATION_KEY === "string" ? env.B2_APPLICATION_KEY : "";
  if (!endpoint || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) || !keyId || !applicationKey) {
    throw new Error("Backblaze B2 private storage configuration is incomplete or invalid.");
  }

  const region = endpoint.hostname.slice(3, -".backblazeb2.com".length);
  async function request(method, key, { query = [], headers = {}, body, payloadHash, allowNotFound = false } = {}) {
    if (!safeObjectKey(key)) throw new Error("Invalid private object key.");
    const date = new Date();
    const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const path = "/" + awsEncode(bucket) + "/" + key.split("/").map(awsEncode).join("/");
    const queryString = canonicalQuery(query);
    const url = endpoint.origin + path + (queryString ? "?" + queryString : "");
    const bodyHash = payloadHash || (body === undefined ? EMPTY_SHA256 : await sha256(body));
    const requestHeaders = new Headers(headers);
    requestHeaders.set("x-amz-content-sha256", bodyHash);
    requestHeaders.set("x-amz-date", amzDate);

    const canonicalHeaderEntries = [
      ["host", endpoint.host],
      ...[...requestHeaders.entries()].map(([name, value]) => [name.toLowerCase(), value.trim().replace(/\s+/g, " ")])
    ].sort((a, b) => compareText(a[0], b[0]));
    const canonicalHeaders = canonicalHeaderEntries.map(([name, value]) => name + ":" + value + "\n").join("");
    const signedHeaders = canonicalHeaderEntries.map(([name]) => name).join(";");
    const canonicalRequest = [method, path, queryString, canonicalHeaders, signedHeaders, bodyHash].join("\n");
    const scope = dateStamp + "/" + region + "/s3/aws4_request";
    const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256(canonicalRequest)].join("\n");

    const dateKey = await hmac(encoder.encode("AWS4" + applicationKey), dateStamp);
    const regionKey = await hmac(dateKey, region);
    const serviceKey = await hmac(regionKey, "s3");
    const signingKey = await hmac(serviceKey, "aws4_request");
    const signature = hex(await crypto.subtle.sign(
      "HMAC",
      await crypto.subtle.importKey("raw", signingKey, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
      encoder.encode(stringToSign)
    ));
    requestHeaders.set("Authorization", "AWS4-HMAC-SHA256 Credential=" + keyId + "/" + scope +
      ", SignedHeaders=" + signedHeaders + ", Signature=" + signature);

    // A signed private-media request is valid only for this exact endpoint.
    // Never forward the signature or upload body to a redirect destination.
    const response = await fetchImpl(url, {
      method, headers: requestHeaders, redirect: "manual", ...(body === undefined ? {} : { body })
    });
    if (response.redirected || (response.status >= 300 && response.status < 400)) {
      try { await response.body?.cancel(); } catch { /* No follow-up request. */ }
      throw new Error("Backblaze B2 S3 redirect refused.");
    }
    if (allowNotFound && response.status === 404) return response;
    if (!response.ok) {
      try {
        await readBoundedResponseText(response, MAX_B2_ERROR_RESPONSE_BYTES);
      } catch {
        throw new Error("Backblaze B2 S3 request failed (" + response.status + "; response invalid or too large).");
      }
      // Provider messages can echo object names, signatures or request details.
      // Return only the HTTP status; do not include the raw XML or Location.
      throw new Error("Backblaze B2 S3 request failed (" + response.status + ").");
    }
    return response;
  }

  function resumeMultipartUpload(key, uploadId) {
    if (!safeObjectKey(key) || typeof uploadId !== "string" || !uploadId) {
      throw new Error("Invalid private multipart upload reference.");
    }
    return {
      async uploadPart(partNumber, bytes) {
        if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) throw new Error("Invalid multipart part number.");
        const response = await request("PUT", key, {
          query: [["partNumber", String(partNumber)], ["uploadId", uploadId]],
          body: bytes instanceof ArrayBuffer ? bytes : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
        });
        const etag = response.headers.get("etag");
        if (!etag) throw new Error("Backblaze B2 did not return a multipart ETag.");
        return { partNumber, etag };
      },
      async complete(parts) {
        if (!Array.isArray(parts) || !parts.length || parts.some((part, index) =>
          part.partNumber !== index + 1 || typeof part.etag !== "string" || !part.etag)) {
          throw new Error("Invalid multipart completion manifest.");
        }
        const xml = '<CompleteMultipartUpload xmlns="http://s3.amazonaws.com/doc/2006-03-01/">' + parts.map(part =>
          "<Part><ETag>" +
          part.etag.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") +
          "</ETag><PartNumber>" + part.partNumber + "</PartNumber></Part>").join("") + "</CompleteMultipartUpload>";
        const response = await request("POST", key, {
          query: [["uploadId", uploadId]],
          headers: { "content-type": "application/xml" },
          body: xml
        });
        const text = await readBoundedResponseText(response, MAX_B2_XML_RESPONSE_BYTES);
        if (/<Error>/.test(text)) throw new Error("Backblaze B2 rejected multipart completion.");
        return { httpEtag: xmlValue(text, "ETag") };
      },
      async abort() {
        const response = await request("DELETE", key, {
          query: [["uploadId", uploadId]],
          allowNotFound: true
        });
        if (response.status === 404) {
          const code = xmlValue(await readBoundedResponseText(response, MAX_B2_ERROR_RESPONSE_BYTES), "Code");
          if (code === "NoSuchUpload") return;
          throw new Error("Backblaze B2 could not confirm multipart upload cleanup.");
        }
      }
    };
  }

  return {
    async createMultipartUpload(key, options = {}) {
      if (!safeObjectKey(key)) throw new Error("Invalid private object key.");
      const headers = {};
      if (options.httpMetadata?.contentType) headers["content-type"] = options.httpMetadata.contentType;
      if (options.httpMetadata?.cacheControl) headers["cache-control"] = options.httpMetadata.cacheControl;
      for (const [name, value] of Object.entries(options.customMetadata || {})) {
        if (!/^[a-z0-9-]{1,64}$/i.test(name) || typeof value !== "string") throw new Error("Invalid object metadata.");
        headers["x-amz-meta-" + name.toLowerCase()] = value;
      }
      const response = await request("POST", key, { query: [["uploads", "null"]], headers });
      const uploadId = xmlValue(await readBoundedResponseText(response, MAX_B2_XML_RESPONSE_BYTES), "UploadId");
      if (!uploadId) throw new Error("Backblaze B2 did not return a multipart upload ID.");
      const multipart = resumeMultipartUpload(key, uploadId);
      return { key, uploadId, abort: multipart.abort };
    },
    resumeMultipartUpload,
    async get(key) {
      const response = await request("GET", key, { allowNotFound: true });
      if (response.status === 404) return null;
      return {
        body: response.body,
        size: Number(response.headers.get("content-length")) || undefined,
        httpEtag: response.headers.get("etag") || undefined,
        httpMetadata: {
          contentType: response.headers.get("content-type") || undefined,
          cacheControl: response.headers.get("cache-control") || undefined
        }
      };
    },
    async delete(key) {
      const response = await request("DELETE", key, { allowNotFound: true });
      if (response.status === 404) {
        const code = xmlValue(await readBoundedResponseText(response, MAX_B2_ERROR_RESPONSE_BYTES), "Code");
        if (code === "NoSuchKey" || code === "NotFound") return;
        throw new Error("Backblaze B2 could not confirm private object deletion.");
      }
    }
  };
}

export function getMediaBucket(env) {
  // Backblaze B2 is the configured source of truth for this marketplace.
  // Prefer it whenever its dedicated credentials are present; retain the
  // legacy binding fallback only for isolated tests/older preview setups.
  // Once any B2 binding is present, an incomplete or invalid B2
  // configuration must fail closed, not read/write another storage backend.
  if (["B2_S3_ENDPOINT","B2_BUCKET","B2_KEY_ID","B2_APPLICATION_KEY"]
    .some(name=>env && Object.hasOwn(env,name))) {
    try { return createBackblazeB2Storage(env); } catch { return null; }
  }
  if (env?.MEDIA_BUCKET) return env.MEDIA_BUCKET;
  return null;
}
