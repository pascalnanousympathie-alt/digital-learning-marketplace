import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequestPost, onRequestPut, onRequestGet, onRequestDelete } from "../functions/api/products/[id]/media.js";
import { MAX_SCANNABLE_MEDIA_BYTES } from "../functions/_shared/media-limits.js";
import { PRIVATE_MEDIA_SCAN_POLICY } from "../config/private-media-scan-policy.js";

const noticeVersion = PRIVATE_MEDIA_SCAN_POLICY.records.privacyNotice.version;
const consentVersion = PRIVATE_MEDIA_SCAN_POLICY.records.sellerConsent.version;

const clientId = "marketplace-test.apps.googleusercontent.com";
const productId = "11111111-1111-4111-8111-111111111111";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "media-test-key", use: "sig", alg: "RS256" };
const originalFetch = globalThis.fetch;
const pdf = Uint8Array.from([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x37]);

function token() {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: "media-test-key" });
  const claims = encode({ iss: "https://accounts.google.com", aud: clientId, sub: "seller-subject", email: "seller@example.test", email_verified: true, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+3600 });
  const input = header + "." + claims;
  return input + "." + sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
}
function makeEnv({ owner = true, status = "pending", mediaCount = 0, activeCount = 0, failBatch = false } = {}) {
  const state = {
    upload: null, objects: new Map(), audits: [], media: [], inspections: [], consents: [],
    nextUpload: 1, failComplete: false, failDelete: false, failAbort: false,
    failCompleteBatch: false, throwAfterCompleteBatch: false, throwAfterCreateBatch: false,
    uploadReadBarrier: null, uploadReadCount: 0, releaseUploadReads: null
  };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        sql,
        args,
        bind(...values) { args = values; this.args = values; return this; },
        async first() {
          if (sql.includes("FROM users")) return { id:"seller-1", displayName:"Seller", role:"member", kycStatus:"not_started" };
          if (sql.includes("FROM products")) return owner ? { id:productId, status } : null;
          if (sql.includes("private_object_key")) return state.media.find(media => media.private_object_key === args[0]) || null;
          if (sql.includes("FROM media_inspections")) return state.inspections.find(item => item.media_id === args[0]) || null;
          if (sql.includes("FROM media_scan_consents")) return state.consents.find(item => item.media_id === args[0] && item.seller_user_id === args[1] && item.revoked_at === null) || null;
          if (sql.includes("media_count")) return { media_count:mediaCount };
          if (sql.includes("SELECT id FROM media_assets WHERE id = ?")) return state.media.find(media=>media.id===args[0])||null;
          if (sql.includes("upload_count")) return { upload_count:activeCount + (state.upload ? 1 : 0) };
          if (sql.includes("FROM media_multipart_uploads")) {
            const key=sql.includes("WHERE media_id = ?")?"media_id":"upload_id";
            if (!state.upload || state.upload[key] !== args[0] || state.upload.owner_user_id !== args[1] || state.upload.product_id !== args[2]) return null;
            const projection = sql.slice(sql.indexOf("SELECT") + 6, sql.indexOf("FROM media_multipart_uploads"));
            const snapshot = projection.trim() === "*" ? { ...state.upload } : Object.fromEntries(projection.split(",").map(column => {
              const name = column.trim().split(/\s+AS\s+/i).at(-1).trim().split(/\s+/).at(-1);
              return [name, state.upload[name]];
            }));
            if (state.uploadReadBarrier) {
              state.uploadReadCount++;
              if (state.uploadReadCount === 2) state.releaseUploadReads();
              await state.uploadReadBarrier;
            }
            return snapshot;
          }
          return null;
        },
        async run() {
          if (sql.includes("UPDATE media_multipart_uploads")) {
            if (sql.includes("SET completion_state = 'claimed'")) {
              const [token, leaseUntil, lastActivityAt, rowId, uploadId, ownerId, scopedProductId] = args;
              const eligible = state.upload && state.upload.id === rowId &&
                state.upload.upload_id === uploadId && state.upload.owner_user_id === ownerId &&
                state.upload.product_id === scopedProductId && state.upload.status === "uploading" &&
                state.upload.cleanup_state === "active" && state.upload.completion_state === "open";
              if (!eligible) return { meta:{ changes:0 } };
              state.upload.completion_state = "claimed";
              state.upload.completion_token = token;
              state.upload.completion_lease_until = leaseUntil;
              state.upload.last_activity_at = lastActivityAt;
              return { meta:{ changes:1 } };
            }
            if (sql.includes("SET completion_state = 'failed'")) {
              if (!state.upload || state.upload.completion_token !== args.at(-1)) return { meta:{ changes:0 } };
              state.upload.completion_state = "failed";
              state.upload.completion_token = null;
              state.upload.completion_lease_until = null;
              state.upload.cleanup_state = "retry";
              state.upload.cleanup_last_error = args[0];
              state.upload.last_activity_at = args[1];
              return { meta:{ changes:1 } };
            }
            if (sql.includes("SET cleanup_state = 'orphan_review'")) {
              if (state.upload) {
                state.upload.cleanup_state = "orphan_review";
                state.upload.completion_state = "failed";
                state.upload.completion_token = null;
                state.upload.completion_lease_until = null;
              }
              return { meta:{ changes:1 } };
            }
            if (sql.includes("uploaded_parts_json")) {
              if (!state.upload || state.upload.completion_state !== "open") return { meta:{ changes:0 } };
              state.upload.uploaded_parts_json = args[0];
              state.upload.mime_type = args[1];
              state.upload.last_activity_at = "refreshed-after-success";
              return { meta:{ changes:1 } };
            }
          }
          if (sql.includes("DELETE FROM media_multipart_uploads")) {
            if (sql.includes("completion_token = ?") &&
                (!state.upload || state.upload.completion_token !== args.at(-1) ||
                 state.upload.completion_state !== "claimed")) return { meta:{ changes:0 } };
            state.upload = null;
            return { meta:{ changes:1 } };
          }
          return { meta:{ changes:1 } };
        }
      };
    },
    async batch(statements) {
      if (failBatch) throw new Error("Simulated D1 batch failure");
      if (state.failCompleteBatch && statements.some(statement => statement.sql.includes("INSERT INTO media_assets"))) {
        throw new Error("Simulated D1 completion batch failure");
      }
      for (const statement of statements) {
        const a = statement.args;
        if (statement.sql.includes("INSERT INTO media_multipart_uploads")) {
          state.upload = {
            id:a[0], product_id:a[1], owner_user_id:a[2], media_id:a[3],
            object_key:a[4], upload_id:a[5], original_filename:a[6],
            mime_type:a[7], total_size:a[8], part_size:a[9],
            uploaded_parts_json:"[]", status:"uploading", last_activity_at:"created",
            cleanup_state:"active", completion_state:"open",
            completion_token:null, completion_lease_until:null,
            scan_consent_accepted:1, scan_consent_notice_version:a[10],
            scan_consent_version:a[11], scan_consent_notice_sha256:a[12],
            scan_consent_text_sha256:a[13], scan_consent_accepted_at:a[14]
          };
        } else if (statement.sql.includes("INSERT INTO media_assets")) {
          state.media.push({ id:a[0], product_id:a[1], media_type:a[2], private_object_key:a[3], original_filename:a[4], mime_type:a[5], byte_size:a[6], review_status:"pending" });
        } else if (statement.sql.includes("INSERT INTO media_inspections")) {
          state.inspections.push({ id:a[0], media_id:a[1], status:"pending" });
        } else if (statement.sql.includes("INSERT INTO media_scan_consents")) {
          state.consents.push({
            id:a[0], media_id:a[1], seller_user_id:a[2],
            notice_version:a[3], consent_version:a[4],
            notice_text_sha256:a[5], consent_text_sha256:a[6],
            accepted_at:a[7], revoked_at:null
          });
        } else if (statement.sql.includes("INSERT INTO audit_log")) {
          const action = statement.sql.includes("seller_media_upload_started") ? "seller_media_upload_started" :
            statement.sql.includes("seller_media_scan_consent_accepted") ? "seller_media_scan_consent_accepted" : "seller_media_uploaded";
          state.audits.push({ action, resource_id:a[2] });
        } else if (statement.sql.includes("DELETE FROM media_multipart_uploads")) {
          if (statement.sql.includes("completion_token = ?") &&
              (!state.upload || state.upload.completion_token !== a.at(-1) ||
               state.upload.completion_state !== "claimed")) {
            throw new Error("Multipart completion lease was lost before commit.");
          }
          state.upload = null;
        }
      }
      if (state.throwAfterCreateBatch && statements.some(statement => statement.sql.includes("INSERT INTO media_multipart_uploads"))) {
        throw new Error("Simulated lost D1 create response after commit.");
      }
      if (state.throwAfterCompleteBatch && statements.some(statement => statement.sql.includes("INSERT INTO media_assets"))) {
        throw new Error("Simulated lost D1 completion response after commit.");
      }
      return statements.map(() => ({ meta:{ changes:1 } }));
    }
  };
  const MEDIA_BUCKET = {
    async createMultipartUpload(key, options) {
      const uploadId = "upload-" + state.nextUpload++;
      state.objects.set(uploadId, { key, options, parts:new Map(), completed:false });
      return {
        key, uploadId,
        abort:async () => {
          if (state.failAbort) throw new Error("Simulated multipart abort failure");
          state.objects.delete(uploadId);
        }
      };
    },
    resumeMultipartUpload(key, uploadId) {
      const upload = state.objects.get(uploadId);
      if (!upload || upload.key !== key) throw new Error("Multipart upload missing");
      return {
        async uploadPart(partNumber, bytes) {
          upload.parts.set(partNumber, Buffer.from(bytes));
          return { partNumber, etag:"etag-" + partNumber };
        },
        async complete(parts) {
          if (state.failComplete) throw new Error("Simulated multipart completion failure");
          assert.equal(parts.length, upload.parts.size);
          upload.completed = true;
          upload.bytes = Buffer.concat([...upload.parts.entries()].sort((a,b)=>a[0]-b[0]).map(entry=>entry[1]));
          state.objects.set(key, upload);
          state.objects.delete(uploadId);
          return { size:upload.bytes.length, httpEtag:"complete-etag" };
        },
        async abort() {
          if (state.failAbort) throw new Error("Simulated multipart abort failure");
          state.objects.delete(uploadId);
        }
      };
    },
    async get(key) { const object = state.objects.get(key); return object ? { body: object.bytes || new Uint8Array([1]) } : null; },
    async delete(key) {
      if (state.failDelete) throw new Error("Simulated private object deletion failure");
      state.objects.delete(key);
    }
  };
  return { DB, MEDIA_BUCKET, GOOGLE_CLIENT_ID:clientId, state };
}
function request(method, url, body, headers = {}) {
  let requestBody = body;
  if (method === "POST" && typeof body === "string") {
    try {
      const parsed = JSON.parse(body);
      if (parsed.action === "create" && parsed.scanConsentAccepted === undefined) {
        parsed.scanConsentAccepted = true;
        parsed.noticeVersion = noticeVersion;
        parsed.consentVersion = consentVersion;
      }
      requestBody = JSON.stringify(parsed);
    } catch { /* Keep non-JSON bodies unchanged. */ }
  }
  return new Request("https://marketplace.test" + url, {
    method, headers:{ Authorization:"Bearer " + token(), ...headers },
    ...(requestBody === undefined ? {} : { body:requestBody })
  });
}
async function withKeys(fn) {
  globalThis.fetch = async url => {
    assert.equal(url, "https://www.googleapis.com/oauth2/v3/certs");
    return new Response(JSON.stringify({ keys:[jwk] }), { headers:{ "cache-control":"public, max-age=300" } });
  };
  try { return await fn(); } finally { globalThis.fetch = originalFetch; }
}
const params = { id:productId };
const route = "/api/products/" + productId + "/media";

test("multipart create refuses upload when the seller has not explicitly accepted scan processing", async () => withKeys(async () => {
  const env = makeEnv();
  const res = await onRequestPost({
    request:request("POST",route,JSON.stringify({
      action:"create",filename:"lesson.pdf",mimeType:"application/pdf",
      totalSize:pdf.length,scanConsentAccepted:false,
      noticeVersion,consentVersion
    }),{"Content-Type":"application/json"}),
    env, params
  });
  assert.equal(res.status,400);
  assert.equal(env.state.objects.size,0);
  assert.equal(env.state.upload,null);
}));

test("multipart upload creates private upload state and records audit", async () => withKeys(async () => {
  const env = makeEnv();
  const res = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  assert.equal(res.status,200);
  const body = await res.json();
  assert.equal(body.partCount,1);
  assert.equal(body.partSize,8*1024*1024);
  assert.equal(env.state.upload.status,"uploading");
  assert.equal(env.state.upload.cleanup_state,"active");
  assert.equal(env.state.upload.completion_state,"open");
  assert.equal(env.state.upload.completion_token,null);
  assert.equal(env.state.upload.last_activity_at,"created");
  assert.equal(env.state.upload.scan_consent_accepted,1);
  assert.equal(env.state.upload.scan_consent_notice_version,noticeVersion);
  assert.equal(env.state.upload.scan_consent_version,consentVersion);
  assert.match(env.state.upload.scan_consent_notice_sha256,/^[0-9a-f]{64}$/);
  assert.match(env.state.upload.scan_consent_text_sha256,/^[0-9a-f]{64}$/);
  assert.ok(env.state.upload.scan_consent_accepted_at);
  assert.equal(env.state.audits[0].action,"seller_media_upload_started");
}));

test("multipart upload accepts a file larger than the former 25 MiB application cap", async () => withKeys(async () => {
  const env = makeEnv();
  const res = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"large.pdf",mimeType:"application/pdf",totalSize:26*1024*1024}),{"Content-Type":"application/json"}), env, params });
  assert.equal(res.status,200);
  assert.equal((await res.json()).partCount,4);
}));

test("multipart uploads at the complete-scan ceiling use bounded adaptive parts", async () => withKeys(async () => {
  const env = makeEnv();
  const totalSize = MAX_SCANNABLE_MEDIA_BYTES;
  const res = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"large-lesson.pdf",mimeType:"application/pdf",totalSize}),{"Content-Type":"application/json"}), env, params });
  assert.equal(res.status,200);
  const body = await res.json();
  assert.equal(body.partSize,8 * 1024 * 1024);
  assert.equal(body.partCount,256);
  assert.equal(env.state.upload.part_size,body.partSize);
}));

test("multipart uploads larger than the complete-scan ceiling are rejected before storage allocation", async () => withKeys(async () => {
  const env = makeEnv();
  const totalSize = MAX_SCANNABLE_MEDIA_BYTES + 1;
  const res = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"unscannable.pdf",mimeType:"application/pdf",totalSize}),{"Content-Type":"application/json"}), env, params });
  assert.equal(res.status,413);
  assert.match((await res.json()).error,/inspection antivirus complète/);
  assert.equal(env.state.objects.size,0);
  assert.equal(env.state.upload,null);
}));

test("multipart part is authenticated, signature checked and resumable", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  const bad = await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",Uint8Array.from([1,2,3,4,5,6,7,8])), env, params });
  assert.equal(bad.status,200, await bad.text());
  assert.equal(env.state.upload.mime_type,"application/octet-stream");
  const good = await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
  assert.equal(good.status,200);
  const status = await onRequestGet({ request:request("GET",route + "?uploadId=" + uploadId), env, params });
  assert.deepEqual((await status.json()).uploadedParts,[1]);
  assert.equal(env.state.upload.last_activity_at,"refreshed-after-success");
}));

test("multipart first-part signatures accept valid MP4/WebM and reject mismatched bytes", async () => withKeys(async () => {
  const samples = [
    { filename:"lesson.mp4", mimeType:"video/mp4", bytes:Uint8Array.from([0,0,0,24,0x66,0x74,0x79,0x70,0,0,0,0]) },
    { filename:"lesson.webm", mimeType:"video/webm", bytes:Uint8Array.from([0x1a,0x45,0xdf,0xa3]) }
  ];
  for (const sample of samples) {
    const env = makeEnv();
    const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:sample.filename,mimeType:sample.mimeType,totalSize:sample.bytes.length}),{"Content-Type":"application/json"}), env, params });
    assert.equal(create.status,200);
    const { uploadId } = await create.json();
    const valid = await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",sample.bytes), env, params });
    assert.equal(valid.status,200, sample.mimeType + " should accept its file signature");
  }

  for (const sample of samples) {
    const env = makeEnv();
    const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:sample.filename,mimeType:sample.mimeType,totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
    assert.equal(create.status,200);
    const { uploadId } = await create.json();
    const invalid = await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
    assert.equal(invalid.status,200, sample.mimeType + " filename must not override detected bytes");
    assert.equal(env.state.upload.mime_type,"application/pdf");
    assert.equal(JSON.parse(env.state.upload.uploaded_parts_json).length,1);
  }
}));

test("multipart completion writes pending media and audit without exposing object key", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
  const complete = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"complete",uploadId}),{"Content-Type":"application/json"}), env, params });
  assert.equal(complete.status,201);
  const payload = await complete.json();
  assert.equal(payload.media.reviewStatus,"pending");
  assert.equal(payload.media.byteSize,pdf.length);
  assert.equal(Object.hasOwn(payload.media,"private_object_key"),false);
  assert.equal(env.state.media.length,1);
  assert.equal(env.state.consents.length,1);
  assert.equal(env.state.consents[0].media_id,payload.media.id);
  assert.equal(env.state.consents[0].seller_user_id,"seller-1");
  assert.equal(env.state.consents[0].notice_version,noticeVersion);
  assert.equal(env.state.consents[0].consent_version,consentVersion);
  assert.match(env.state.consents[0].notice_text_sha256,/^[0-9a-f]{64}$/);
  assert.match(env.state.consents[0].consent_text_sha256,/^[0-9a-f]{64}$/);
  assert.ok(env.state.audits.some(item => item.action === "seller_media_scan_consent_accepted"));
  assert.equal(env.state.audits.at(-1).action,"seller_media_uploaded");
  assert.deepEqual(env.state.inspections, [{ id: env.state.inspections[0].id, media_id: payload.media.id, status:"pending" }]);
  assert.equal(env.state.upload,null);
}));

test("a zero-row multipart delete triggers reconciliation without deleting the committed private media", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
  const batch = env.DB.batch.bind(env.DB);
  env.DB.batch = async statements => {
    const results = await batch(statements.filter(statement => !statement.sql.includes("DELETE FROM media_multipart_uploads")));
    return statements.map(statement => statement.sql.includes("DELETE FROM media_multipart_uploads")
      ? { meta:{ changes:0 } }
      : results.shift());
  };
  let objectChecks = 0;
  const getObject = env.MEDIA_BUCKET.get.bind(env.MEDIA_BUCKET);
  env.MEDIA_BUCKET.get = async key => { objectChecks++; return getObject(key); };
  env.MEDIA_BUCKET.delete = async () => { assert.fail("A referenced private object must never be deleted."); };
  const complete = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"complete",uploadId}),{"Content-Type":"application/json"}), env, params });
  assert.equal(complete.status,201);
  assert.equal(env.state.upload,null);
  assert.equal(objectChecks,1);
  assert.equal(env.state.media.length,1);
  assert.equal(env.state.consents.length,1);
  assert.equal(env.state.media[0].review_status,"pending");
  assert.equal(env.state.objects.has(env.state.media[0].private_object_key),true);
}));

test("concurrent multipart completion requests are serialized and cannot delete the committed object", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
  let releaseReads;
  env.state.uploadReadBarrier = new Promise(resolve => { releaseReads = resolve; });
  env.state.releaseUploadReads = releaseReads;

  const completeRequest = () => onRequestPost({
    request:request("POST",route,JSON.stringify({action:"complete",uploadId}),{"Content-Type":"application/json"}),
    env, params
  });
  const [first,second] = await Promise.all([completeRequest(),completeRequest()]);
  assert.deepEqual([first.status,second.status].sort((a,b)=>a-b),[201,409]);
  assert.equal(env.state.media.length,1);
  assert.equal(env.state.inspections.length,1);
  assert.equal(env.state.upload,null);
  assert.equal(env.state.objects.has("products/" + productId + "/" + env.state.media[0].id),true);
}));

test("a lost D1 completion response preserves the already referenced private object", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
  env.state.throwAfterCompleteBatch = true;
  const response = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"complete",uploadId}),{"Content-Type":"application/json"}), env, params });
  assert.equal(response.status,201);
  assert.equal(env.state.media.length,1);
  assert.equal(env.state.inspections.length,1);
  assert.equal(env.state.objects.has("products/" + productId + "/" + env.state.media[0].id),true);
}));

test("multipart completion failure aborts the incomplete storage upload and removes its D1 state", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
  env.state.failComplete = true;
  const complete = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"complete",uploadId}),{"Content-Type":"application/json"}), env, params });
  assert.equal(complete.status,503);
  assert.equal(env.state.objects.size,0);
  assert.equal(env.state.upload,null);
}));

test("multipart completion preserves its D1 retry reference when remote cleanup fails", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  await onRequestPut({ request:request("PUT",route + "?action=part&uploadId=" + uploadId + "&partNumber=1",pdf), env, params });
  env.state.failComplete = true;
  env.state.failAbort = true;
  const complete = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"complete",uploadId}),{"Content-Type":"application/json"}), env, params });
  assert.equal(complete.status,503);
  assert.equal(env.state.upload.upload_id,uploadId);
  assert.equal(env.state.upload.status,"uploading");
  assert.equal(env.state.upload.cleanup_state,"retry");
  assert.equal(env.state.upload.completion_state,"failed");
  assert.equal(env.state.upload.completion_token,null);
  assert.ok(env.state.upload.last_activity_at);
  assert.equal(env.state.objects.size,1);
}));

test("multipart part cancels a chunked body larger than the exact expected part size", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({
    request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}),
    env,
    params
  });
  assert.equal(create.status,200);
  const { uploadId } = await create.json();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(pdf.length + 1));
      controller.close();
    }
  });
  const oversizedPart = new Request("https://marketplace.test" + route +
    "?action=part&uploadId=" + encodeURIComponent(uploadId) + "&partNumber=1", {
      method:"PUT",
      headers:{ Authorization:"Bearer " + token(), "Content-Type":"application/octet-stream" },
      body,
      duplex:"half"
    });
  const response = await onRequestPut({ request:oversizedPart, env, params });
  assert.equal(response.status,413);
  assert.equal(env.state.objects.get(uploadId).parts.size,0);
  assert.equal(env.state.upload.uploaded_parts_json,"[]");
}));

test("multipart completion refuses missing parts and abort removes upload state", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  const complete = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"complete",uploadId}),{"Content-Type":"application/json"}), env, params });
  assert.equal(complete.status,409);
  const aborted = await onRequestDelete({ request:request("DELETE",route + "?uploadId=" + uploadId), env, params });
  assert.equal(aborted.status,200);
  assert.equal(env.state.upload,null);
}));

test("manual abort retains a completed object that has no media reference", async () => withKeys(async () => {
  const env = makeEnv();
  const create = await onRequestPost({ request:request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"}), env, params });
  const { uploadId } = await create.json();
  env.state.objects.set(env.state.upload.object_key, { bytes:pdf });
  const aborted = await onRequestDelete({ request:request("DELETE",route + "?uploadId=" + uploadId), env, params });
  assert.equal(aborted.status,409);
  assert.ok(env.state.objects.has(env.state.upload.object_key));
  assert.equal(env.state.upload.cleanup_state,"orphan_review");
  assert.equal(env.state.upload.completion_state,"failed");
  assert.equal(env.state.upload.completion_token,null);
}));

test("multipart upload enforces product ownership, product state and the 30-media quota", async () => withKeys(async () => {
  const notOwner = makeEnv({owner:false});
  const req = () => request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"});
  assert.equal((await onRequestPost({request:req(),env:notOwner,params})).status,404);
  const published = makeEnv({status:"approved"});
  assert.equal((await onRequestPost({request:req(),env:published,params})).status,409);
  const full = makeEnv({mediaCount:30});
  assert.equal((await onRequestPost({request:req(),env:full,params})).status,409);
}));

test("multipart upload rejects unauthenticated requests and accepts arbitrary declared MIME types", async () => withKeys(async () => {
  const env = makeEnv();
  const unauthenticated = new Request("https://marketplace.test" + route, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}) });
  assert.equal((await onRequestPost({request:unauthenticated,env,params})).status,401);
  const invalid = request("POST",route,JSON.stringify({action:"create",filename:"lesson.zip",mimeType:"application/zip",totalSize:pdf.length}),{"Content-Type":"application/json"});
  const accepted = await onRequestPost({request:invalid,env,params});
  assert.equal(accepted.status,200);
  assert.equal(env.state.objects.size,1);
  assert.equal(env.state.upload.mime_type,"application/octet-stream");
}));

test("multipart create aborts the R2 upload when the D1 transaction fails", async () => withKeys(async () => {
  const env = makeEnv({failBatch:true});
  const req = request("POST",route,JSON.stringify({action:"create",filename:"lesson.pdf",mimeType:"application/pdf",totalSize:pdf.length}),{"Content-Type":"application/json"});
  const response = await onRequestPost({request:req,env,params});
  assert.equal(response.status,503);
  assert.equal(env.state.objects.size,0);
}));


test("multipart create reuses the exact owner attempt after a lost acknowledgment",async()=>withKeys(async()=>{
  const env=makeEnv();
  const clientMediaId="10000000-0000-4000-8000-000000000088";
  const data={action:"create",clientMediaId,filename:"fixture.pdf",mimeType:"application/pdf",totalSize:pdf.length};
  const create=body=>onRequestPost({request:request("POST",route,JSON.stringify(body),{"Content-Type":"application/json"}),env,params});
  env.state.throwAfterCreateBatch=true;
  const recovered=await create(data);
  assert.equal(recovered.status,200);
  const first=await recovered.json();
  assert.equal(first.mediaId,clientMediaId);assert.equal(first.reused,true);
  assert.ok(env.state.objects.has(first.uploadId),"Committed upload must not be aborted");
  env.state.throwAfterCreateBatch=false;
  const retry=await create(data);assert.equal(retry.status,200);assert.equal((await retry.json()).uploadId,first.uploadId);
  assert.equal((await create({...data,totalSize:pdf.length+1})).status,409);
  assert.equal((await create({...data,filename:"different.pdf"})).status,409);
  assert.equal((await create({...data,clientMediaId:"invalid"})).status,400);
  assert.equal(env.state.nextUpload,2);
  assert.equal(env.state.audits.filter(x=>x.action==="seller_media_upload_started").length,1);
}));
