import { getMediaBucket } from "../_shared/b2-storage.js";

export async function onRequestGet({ env }) {
  // This checks configuration shape only; it does not claim that remote storage is reachable.
  const mediaBucket = getMediaBucket(env);
  const storage = mediaBucket ? (env?.MEDIA_BUCKET ? "r2" : "b2") : null;

  return Response.json({
    ok: true,
    service: "digital-learning-marketplace",
    mode: "preview-capable",
    database: typeof env?.DB?.prepare === "function" ? "configured" : "not-configured",
    payments: "disabled",
    storage: mediaBucket ? "configured" : "not-configured",
    storageProvider: storage,
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
