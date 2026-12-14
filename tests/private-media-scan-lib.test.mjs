import test from "node:test";
import assert from "node:assert/strict";
import {
  assertReadOnlyB2Authorization,
  buildScanFailureCallbackPayload,
  assertValidScanClaim,
  buildB2DownloadUrl,
  clamAvDatabaseArgs,
  interpretClamAvResult,
  parseClamAvVersion,
  signMediaScanCallback,
  readBoundedScanClaim,
  sendSignedScanCallback,
  validatePrivateScanPrerequisites
} from "../scripts/private-media-scan-lib.mjs";

test("ClamAV database configuration preserves defaults and rejects invalid paths", () => {
  assert.deepEqual(clamAvDatabaseArgs({}), []);
  assert.deepEqual(clamAvDatabaseArgs({ CLAMAV_DATABASE_DIRECTORY: "/var/lib/clamav" }),
    ["--database=/var/lib/clamav"]);
  for (const directory of ["", "relative/path", "--help", "/var/lib\n/clamav", "/var/lib\0/clamav", null, 42]) {
    assert.throws(() => clamAvDatabaseArgs({ CLAMAV_DATABASE_DIRECTORY: directory }), /absolute local path/);
  }
});

const jobId = "33333333-3333-4333-8333-333333333333";
const mediaId = "22222222-2222-4222-8222-222222222222";
const productId = "11111111-1111-4111-8111-111111111111";
const claim = {
  jobId, mediaId, productId,
  objectKey: `products/${productId}/${mediaId}.pdf`,
  objectSize: 8,
  mimeType: "application/pdf",
  nonce: "a".repeat(64),
  leaseToken: "b".repeat(64),
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  callbackUrl: "https://scan-mainline-preview.academie-numerique-preview.pages.dev/api/internal/media-scan-callback"
};

test("scan claim validates its IDs, exact object binding, size, tokens and canonical callback", () => {
  assert.equal(assertValidScanClaim(claim), true);
  assert.throws(() => assertValidScanClaim({ ...claim, objectKey: "products/../escape.pdf" }));
  assert.throws(() => assertValidScanClaim({ ...claim, objectSize: 0 }));
  assert.throws(() => assertValidScanClaim({ ...claim, callbackUrl: "https://evil.example/callback" }));
  assert.throws(() => assertValidScanClaim({ ...claim, nonce: "short" }));
});

test("scan claim accepts EPUB and MOBI keys only with their matching stored MIME", () => {
  for (const [extension, mimeType] of [
    ["epub", "application/epub+zip"],
    ["mobi", "application/x-mobipocket-ebook"]
  ]) {
    assert.equal(assertValidScanClaim({
      ...claim,
      objectKey: `products/${productId}/${mediaId}.${extension}`,
      mimeType
    }), true);
    assert.equal(assertValidScanClaim({
      ...claim,
      objectKey: `products/${productId}/${mediaId}`,
      mimeType
    }), true);
  }
  assert.throws(() => assertValidScanClaim({
    ...claim,
    objectKey: `products/${productId}/${mediaId}.epub`,
    mimeType: "application/pdf"
  }));
});

test("setup failure callback is bound to the exact one-time claim", () => {
  assert.deepEqual(buildScanFailureCallbackPayload(claim), {
    jobId,
    nonce: claim.nonce,
    leaseToken: claim.leaseToken,
    mediaId,
    objectKey: claim.objectKey,
    expiresAt: claim.expiresAt,
    status: "failed",
    errorCode: "runner_failed"
  });
  assert.throws(() => buildScanFailureCallbackPayload({ ...claim, callbackUrl: "https://evil.example/" }));
});

test("B2 download URL keeps the bucket and private object path encoded safely", () => {
  assert.equal(
    buildB2DownloadUrl("https://f001.backblazeb2.com", "private-bucket", claim.objectKey),
    `https://f001.backblazeb2.com/file/private-bucket/products/${productId}/${mediaId}.pdf`
  );
  assert.throws(() => buildB2DownloadUrl("http://f001.backblazeb2.com", "private-bucket", claim.objectKey));
  assert.throws(() => buildB2DownloadUrl("https://f001.backblazeb2.com", "private-bucket", "products/../escape"));
});

test("B2 v4 authorization reads its nested storageApi scope and returns only safe download credentials", () => {
  const valid = {
    authorizationToken: "opaque-account-token",
    apiInfo: {
      storageApi: {
        downloadUrl: "https://f001.backblazeb2.com",
        allowed: {
          capabilities: ["readFiles"],
          buckets: [{ id: "bucket-1", name: "private-bucket" }],
          namePrefix: "products/"
        }
      }
    }
  };
  assert.deepEqual(
    assertReadOnlyB2Authorization(valid, "private-bucket", claim.objectKey),
    {
      authorizationToken: "opaque-account-token",
      downloadUrl: "https://f001.backblazeb2.com"
    }
  );

  const invalidCases = [
    {
      ...valid,
      apiInfo: {
        storageApi: {
          ...valid.apiInfo.storageApi,
          allowed: {
            capabilities: ["readFiles", "writeFiles"],
            buckets: [{ id: "bucket-1", name: "private-bucket" }],
            namePrefix: "products/"
          }
        }
      }
    },
    {
      ...valid,
      apiInfo: {
        storageApi: {
          ...valid.apiInfo.storageApi,
          allowed: {
            capabilities: ["readFiles", "listFiles"],
            buckets: [{ id: "bucket-1", name: "private-bucket" }],
            namePrefix: "products/"
          }
        }
      }
    },
    {
      ...valid,
      apiInfo: {
        storageApi: {
          ...valid.apiInfo.storageApi,
          allowed: {
            capabilities: ["readFiles"],
            buckets: [
              { id: "bucket-1", name: "private-bucket" },
              { id: "bucket-2", name: "other-bucket" }
            ],
            namePrefix: "products/"
          }
        }
      }
    },
    {
      ...valid,
      apiInfo: {
        storageApi: {
          ...valid.apiInfo.storageApi,
          allowed: {
            capabilities: ["writeFiles"],
            buckets: [{ id: "bucket-1", name: "private-bucket" }],
            namePrefix: "products/"
          }
        }
      }
    },
    {
      ...valid,
      apiInfo: {
        storageApi: {
          ...valid.apiInfo.storageApi,
          allowed: {
            capabilities: ["readFiles"],
            buckets: [{ id: "bucket-1", name: "private-bucket" }],
            namePrefix: "other/"
          }
        }
      }
    },
    {
      ...valid,
      apiInfo: {
        storageApi: {
          ...valid.apiInfo.storageApi,
          downloadUrl: "http://f001.backblazeb2.com"
        }
      }
    }
  ];
  for (const invalid of invalidCases) {
    assert.throws(() => assertReadOnlyB2Authorization(invalid, "private-bucket", claim.objectKey));
  }

  // Reject the old, incorrect assumption that v4 returns these fields at the response root.
  assert.throws(() => assertReadOnlyB2Authorization({
    authorizationToken: "opaque",
    downloadUrl: "https://f001.backblazeb2.com",
    allowed: {
      capabilities: ["readFiles"],
      buckets: [{ id: "bucket-1", name: "private-bucket" }],
      namePrefix: "products/"
    }
  }, "private-bucket", claim.objectKey));
});

test("ClamAV results are clean or infected only when the process completed within all limits", () => {
  assert.equal(interpretClamAvResult(0, "media.bin: OK"), "clean");
  assert.equal(interpretClamAvResult(1, "media.bin: Eicar-Test-Signature FOUND"), "infected");
  assert.throws(() => interpretClamAvResult(1, "media.bin: Heuristics.Limits.Exceeded FOUND"));
  assert.throws(() => interpretClamAvResult(1, "media.bin: Heuristics.Encrypted.Zip FOUND"));
  assert.throws(() => interpretClamAvResult(2, "scanner error"));
});

test("ClamAV version must include a current signature database version", () => {
  const result = parseClamAvVersion(`ClamAV 1.4.3/27846/${new Date().toUTCString()}`);
  assert.equal(result.scannerVersion, "1.4.3");
  assert.match(result.signatureDatabaseVersion, /^27846@/);
  assert.throws(() => parseClamAvVersion("ClamAV 1.4.3"));
});

test("scanner prerequisites are validated before claiming any D1 job", () => {
  const valid = {
    MEDIA_SCAN_RUNNER_SECRET: "runner-secret-value-with-at-least-32-characters",
    MEDIA_SCAN_CALLBACK_SECRET: "callback-secret-value-with-at-least-32-characters",
    B2_READONLY_KEY_ID: "readonly-key-id",
    B2_READONLY_APPLICATION_KEY: "readonly-application-key-value",
    B2_READONLY_BUCKET_NAME: "academie-private-bucket"
  };
  assert.equal(validatePrivateScanPrerequisites(valid), true);
  for (const name of Object.keys(valid)) {
    const missing = { ...valid };
    delete missing[name];
    assert.throws(() => validatePrivateScanPrerequisites(missing));
    const short = { ...valid, [name]: "x" };
    assert.throws(() => validatePrivateScanPrerequisites(short));
  }
  assert.throws(() => validatePrivateScanPrerequisites({
    ...valid, B2_READONLY_BUCKET_NAME: "bad bucket name"
  }));
  assert.throws(() => validatePrivateScanPrerequisites({
    ...valid, MEDIA_SCAN_RUNNER_SECRET: "x".repeat(40) + "\n"
  }));
});

test("callback signing returns the HMAC header without exposing the secret", () => {
  const signed = signMediaScanCallback({ status: "clean" }, "test-callback-secret-with-more-than-32-characters");
  assert.equal(signed.body, '{"status":"clean"}');
  assert.match(signed.signature, /^sha256=[a-f0-9]{64}$/);
  assert.equal(signed.body.includes("test-callback-secret"), false);
});

test("claim object key must use a literal dot and string UUIDs",()=>{
  for(const bad of [
    {...claim,objectKey:"products/"+productId+"/"+mediaId+"Xpdf"},
    {...claim,jobId:[claim.jobId]},
    {...claim,mediaId:[claim.mediaId]}
  ])assert.throws(()=>assertValidScanClaim(bad));
});

test("future signature timestamps do not satisfy scanner freshness",()=>{
  assert.throws(()=>parseClamAvVersion("ClamAV 1.5.5/30000/"+new Date(Date.now()+3600000).toUTCString()));
});

test("bounded claim reads only valid canonical JSON within 16 KiB",async()=>{
  const valid=Response.json(claim);
  assert.deepEqual(await readBoundedScanClaim(valid),claim);
  for(const response of [
    new Response(JSON.stringify(claim),{headers:{"content-type":"text/plain"}}),
    new Response(JSON.stringify(claim),{headers:{"content-type":"application/json","content-length":"20000"}}),
    Response.json({...claim,padding:"x".repeat(20000)}),
    Response.json({...claim,callbackUrl:"https://example.invalid/"}),
    new Response("not json",{headers:{"content-type":"application/json"}})
  ])await assert.rejects(readBoundedScanClaim(response),/response was rejected/);
});

test("signed callback uses exact endpoint and never follows or retries redirects",async()=>{
  const payload=buildScanFailureCallbackPayload(claim), secret="synthetic-secret-value-for-callback-test";
  let calls=0;
  await assert.rejects(sendSignedScanCallback(claim,payload,secret,async(url,init)=>{
    calls++;
    assert.equal(url,claim.callbackUrl);assert.equal(init.redirect,"error");
    assert.equal(init.method,"POST");assert.deepEqual(JSON.parse(init.body),payload);
    assert.match(init.headers["X-Media-Scan-Signature"],/^sha256=[a-f0-9]{64}$/);
    return new Response(null,{status:307,headers:{Location:"https://example.invalid/"}});
  }),/acknowledgement was not confirmed/);
  assert.equal(calls,1);
  await assert.rejects(sendSignedScanCallback(claim,{...payload,mediaId:productId},secret,async()=>{calls++;}),/not bound/);
  assert.equal(calls,1);
  await sendSignedScanCallback(claim,payload,secret,async()=>new Response(null,{status:200}));
});
