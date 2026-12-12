import test from "node:test";
import assert from "node:assert/strict";
import { createBackblazeB2Storage, getMediaBucket } from "../functions/_shared/b2-storage.js";

const config = {
  B2_S3_ENDPOINT: "https://s3.us-west-004.backblazeb2.com",
  B2_BUCKET: "academy-private-media",
  B2_KEY_ID: "test-key-id",
  B2_APPLICATION_KEY: "test-application-secret"
};
const objectKey = "products/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.pdf";

function response(body = "", status = 200, headers = {}) {
  return new Response(status === 204 || status === 304 ? null : body, { status, headers });
}

test("B2 multipart lifecycle signs requests and preserves private object metadata", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), ...init, headers: new Headers(init.headers) });
    if (init.method === "POST" && String(url).includes("?uploads=")) {
      return response("<InitiateMultipartUploadResult><UploadId>upload-id-123</UploadId></InitiateMultipartUploadResult>");
    }
    if (init.method === "PUT") return response("", 200, { etag: '"part-etag-1"' });
    if (init.method === "POST") return response("<CompleteMultipartUploadResult><ETag>&quot;done-etag&quot;</ETag></CompleteMultipartUploadResult>");
    if (init.method === "GET") return response("%PDF-1.7", 200, { "content-length": "8", "content-type": "application/pdf", "cache-control": "private, no-store", etag: '"object-etag"' });
    if (init.method === "DELETE") return response("", 204);
    throw new Error("Unexpected S3 request");
  };

  const storage = createBackblazeB2Storage(config, fetchImpl);
  const upload = await storage.createMultipartUpload(objectKey, {
    httpMetadata: { contentType: "application/pdf", cacheControl: "private, no-store" },
    customMetadata: { productId: "product-1", mediaId: "media-1" }
  });
  assert.equal(upload.uploadId, "upload-id-123");
  assert.equal(calls[0].method, "POST");
  assert.match(calls[0].url, /\\?uploads=null$/);
  assert.match(calls[0].url, /academy-private-media\/products\//);
  assert.equal(calls[0].headers.get("x-amz-meta-productid"), "product-1");
  assert.equal(calls[0].headers.get("x-amz-meta-mediaid"), "media-1");
  assert.equal(calls[0].headers.get("cache-control"), "private, no-store");
  assert.match(calls[0].headers.get("authorization"), /^AWS4-HMAC-SHA256 Credential=test-key-id\//);
  assert.match(calls[0].headers.get("authorization"), /SignedHeaders=.*host/);
  assert.match(calls[0].headers.get("authorization"), /SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date;x-amz-meta-mediaid;x-amz-meta-productid,/);

  const part = await storage.resumeMultipartUpload(objectKey, upload.uploadId).uploadPart(1, new TextEncoder().encode("%PDF-1.7"));
  assert.deepEqual(part, { partNumber: 1, etag: '"part-etag-1"' });
  const completed = await storage.resumeMultipartUpload(objectKey, upload.uploadId).complete([part]);
  assert.equal(completed.httpEtag, '"done-etag"');
  assert.match(calls[2].body, /<ETag>"part-etag-1"<\/ETag>/);
  assert.match(calls[2].body, /^<CompleteMultipartUpload xmlns="http:\/\/s3\.amazonaws\.com\/doc\/2006-03-01\/">/);
  assert.match(calls[2].body, /<ETag>"part-etag-1"<\/ETag><PartNumber>1<\/PartNumber>/);

  const object = await storage.get(objectKey);
  assert.equal(object.size, 8);
  assert.equal(object.httpMetadata.contentType, "application/pdf");
  assert.equal(object.httpMetadata.cacheControl, "private, no-store");
  assert.equal(await new Response(object.body).text(), "%PDF-1.7");

  await storage.delete(objectKey);
  assert.equal(calls.at(-1).method, "DELETE");
  assert.match(calls.at(-1).url, /academy-private-media\/products\//);
  assert.doesNotMatch(calls.at(-1).url, /uploadId=/);
  for (const call of calls) {
    assert.match(call.headers.get("authorization") || "", /^AWS4-HMAC-SHA256 /);
    assert.match(call.headers.get("x-amz-content-sha256") || "", /^[a-f0-9]{64}$/);
  }
});

test("B2 multipart abort targets an active upload before completion", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), ...init, headers: new Headers(init.headers) });
    if (init.method === "POST") return response("<InitiateMultipartUploadResult><UploadId>upload-id-123</UploadId></InitiateMultipartUploadResult>");
    if (init.method === "PUT") return response("", 200, { etag: '\"part-etag-1\"' });
    if (init.method === "DELETE") return response("", 204);
    throw new Error("Unexpected S3 request");
  };
  const storage = createBackblazeB2Storage(config, fetchImpl);
  const upload = await storage.createMultipartUpload(objectKey);
  const part = await storage.resumeMultipartUpload(objectKey, upload.uploadId).uploadPart(1, new TextEncoder().encode("partial"));
  assert.equal(part.etag, '\"part-etag-1\"');
  await upload.abort();
  assert.deepEqual(calls.map(call => call.method), ["POST", "PUT", "DELETE"]);
  assert.match(calls[2].url, /uploadId=upload-id-123/);
  for (const call of calls) {
    assert.match(call.headers.get("authorization") || "", /^AWS4-HMAC-SHA256 /);
    assert.match(call.headers.get("x-amz-content-sha256") || "", /^[a-f0-9]{64}$/);
  }
});

test("B2 multipart abort treats NoSuchUpload as an already-aborted upload only", async () => {
  const calls = [];
  let abortCount = 0;
  const storage = createBackblazeB2Storage(config, async (url, init) => {
    calls.push({ url:String(url), method:init.method });
    if (init.method === "POST") return response("<InitiateMultipartUploadResult><UploadId>upload-id-123</UploadId></InitiateMultipartUploadResult>");
    if (init.method === "DELETE" && String(url).includes("uploadId=")) {
      abortCount++;
      return abortCount === 1 ? response("",204) : response("<Error><Code>NoSuchUpload</Code></Error>",404);
    }
    throw new Error("Unexpected S3 request");
  });
  const upload = await storage.createMultipartUpload(objectKey);
  await upload.abort();
  await upload.abort();
  assert.deepEqual(calls.map(call=>call.method),["POST","DELETE","DELETE"]);

  const invalid = createBackblazeB2Storage(config, async (_url, init) =>
    init.method === "POST"
      ? response("<InitiateMultipartUploadResult><UploadId>upload-id-456</UploadId></InitiateMultipartUploadResult>")
      : response("<Error><Code>NoSuchBucket</Code></Error>",404));
  const missing = await invalid.createMultipartUpload(objectKey);
  await assert.rejects(missing.abort(),/could not confirm multipart upload cleanup/i);
});

test("B2 object lookup maps S3 404 to a missing private object", async () => {
  const storage = createBackblazeB2Storage(config, async () => response("Not found", 404));
  assert.equal(await storage.get(objectKey), null);
});

test("B2 object deletion is idempotent only for a missing object, not a missing bucket", async () => {
  const missingObject = createBackblazeB2Storage(config, async (_url, init) => {
    assert.equal(init.method, "DELETE");
    return response("<Error><Code>NoSuchKey</Code></Error>", 404);
  });
  await missingObject.delete(objectKey);

  const missingBucket = createBackblazeB2Storage(config, async () =>
    response("<Error><Code>NoSuchBucket</Code></Error>", 404));
  await assert.rejects(missingBucket.delete(objectKey), /could not confirm private object deletion/i);
});

test("B2 adapter rejects unsafe endpoints and incomplete configuration", () => {
  assert.throws(() => createBackblazeB2Storage({ ...config, B2_S3_ENDPOINT: "http://s3.us-west-004.backblazeb2.com" }));
  assert.throws(() => createBackblazeB2Storage({ ...config, B2_S3_ENDPOINT: "https://example.com" }));
  assert.equal(getMediaBucket({ ...config, B2_APPLICATION_KEY: "" }), null);
});

test("configured Backblaze B2 takes precedence over a legacy MEDIA_BUCKET binding", () => {
  const legacy = { get: async () => null };
  const storage = getMediaBucket({ MEDIA_BUCKET: legacy, ...config });
  assert.notEqual(storage, legacy);
  assert.equal(typeof storage.createMultipartUpload, "function");
});

test("legacy MEDIA_BUCKET is only a fallback when B2 credentials are unavailable", () => {
  const legacy = { get: async () => null };
  assert.equal(getMediaBucket({ MEDIA_BUCKET: legacy }), legacy);
});

test("B2 adapter accepts extensionless UUID-bound media object keys", async () => {
  const key = "products/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222";
  const storage = createBackblazeB2Storage(config, async (_url, init) => {
    if (init.method === "POST") return response("<InitiateMultipartUploadResult><UploadId>extensionless-upload</UploadId></InitiateMultipartUploadResult>");
    return response("", 204);
  });
  const upload = await storage.createMultipartUpload(key);
  assert.equal(upload.uploadId, "extensionless-upload");
  await storage.delete(key);
});
test("B2 adapter accepts EPUB and MOBI legacy suffixes for private object operations", async () => {
  const keys = [
    "products/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.epub",
    "products/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.mobi"
  ];
  const calls = [];
  const storage = createBackblazeB2Storage(config, async (url, init) => {
    calls.push({ url: String(url), method: init.method });
    if (init.method === "POST") return response("<InitiateMultipartUploadResult><UploadId>ebook-upload</UploadId></InitiateMultipartUploadResult>");
    if (init.method === "GET") return response("ebook", 200, { "content-length": "5" });
    if (init.method === "DELETE") return response("", 204);
    throw new Error("Unexpected B2 request");
  });
  for (const key of keys) {
    const upload = await storage.createMultipartUpload(key);
    assert.equal(upload.uploadId, "ebook-upload");
    const object = await storage.get(key);
    assert.equal(await new Response(object.body).text(), "ebook");
    await storage.delete(key);
  }
  assert.deepEqual(calls.map(call => call.method), ["POST", "GET", "DELETE", "POST", "GET", "DELETE"]);
});

test("B2 adapter refuses non-product object keys and invalid multipart manifests", async () => {
  const storage = createBackblazeB2Storage(config, async () => response("<InitiateMultipartUploadResult><UploadId>x</UploadId></InitiateMultipartUploadResult>"));
  await assert.rejects(storage.createMultipartUpload("../public/file.pdf"), /Invalid private object key/);
  const multipart = storage.resumeMultipartUpload(objectKey, "upload-x");
  await assert.rejects(multipart.complete([{ partNumber: 2, etag: '"x"' }]), /Invalid multipart completion manifest/);
  await assert.rejects(multipart.uploadPart(0, new Uint8Array([1])), /Invalid multipart part number/);
});


function oversizedResponseStream(byteCount) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(byteCount));
      controller.close();
    }
  });
}

test("B2 rejects and cancels an oversized streamed S3 error response", async () => {
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(4097));
      // Keep the stream open so the reader's overflow path must cancel it.
    },
    cancel() { cancelled = true; }
  });
  const storage = createBackblazeB2Storage(config, async () => new Response(body, { status: 500 }));
  await assert.rejects(storage.get(objectKey), /response invalid or too large/i);
  assert.equal(cancelled, true);
});

test("B2 rejects oversized streamed multipart XML before parsing upload ID", async () => {
  const storage = createBackblazeB2Storage(config, async (_url, init) => {
    assert.equal(init.method, "POST");
    return new Response(oversizedResponseStream(16 * 1024 + 1));
  });
  await assert.rejects(storage.createMultipartUpload(objectKey), /configured size limit/i);
});

test("B2 rejects oversized streamed XML while confirming multipart abort", async () => {
  let abortResponse = false;
  const storage = createBackblazeB2Storage(config, async (_url, init) => {
    if (init.method === "POST") {
      return response("<InitiateMultipartUploadResult><UploadId>upload-id-123</UploadId></InitiateMultipartUploadResult>");
    }
    assert.equal(init.method, "DELETE");
    abortResponse = true;
    return new Response(oversizedResponseStream(4097), { status: 404 });
  });
  const upload = await storage.createMultipartUpload(objectKey);
  await assert.rejects(upload.abort(), /configured size limit/i);
  assert.equal(abortResponse, true);
});

test("B2 signed requests refuse redirects without following a second endpoint",async()=>{
  for(const status of [301,302,303,307,308]){
    let calls=0,cancelled=false;
    const storage=createBackblazeB2Storage(config,async (url,init)=>{
      calls++;
      assert.equal(init.redirect,"manual");
      assert.equal(new URL(url).hostname,"s3.us-west-004.backblazeb2.com");
      return new Response(new ReadableStream({cancel(){cancelled=true;}}),{
        status,headers:{Location:"https://unexpected.example.test/secret-fixture"}
      });
    });
    await assert.rejects(storage.createMultipartUpload(objectKey),error=>
      /redirect refused/i.test(error.message)&&!error.message.includes("unexpected.example"));
    assert.equal(calls,1);
    assert.equal(cancelled,true);
  }
});

test("B2 provider errors cannot echo private object names or credentials in exceptions",async()=>{
  const storage=createBackblazeB2Storage(config,async(_url,init)=>{
    assert.equal(init.redirect,"manual");
    return response("<Error><Message>private-fixture.pdf signed-credential-secret</Message></Error>",403);
  });
  await assert.rejects(storage.get(objectKey),error=>
    error.message==="Backblaze B2 S3 request failed (403)."&&
    !/private-fixture|signed-credential/.test(error.message));
});

test("partial B2 configuration never falls back to a different storage backend",()=>{
  const legacy={get(){throw Error("legacy storage must not be touched");}};
  for(const partial of [
    {B2_BUCKET:"candidate-bucket"}, {B2_APPLICATION_KEY:""}, {B2_KEY_ID:undefined},
    {...config,B2_S3_ENDPOINT:"https://unexpected.example.test"}
  ]) assert.equal(getMediaBucket({MEDIA_BUCKET:legacy,...partial}),null);
  assert.equal(getMediaBucket({MEDIA_BUCKET:legacy}),legacy);
});
