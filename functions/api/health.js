import { getMediaBucket } from "../_shared/b2-storage.js";

export async function onRequestGet({ env }) {
  // This checks configuration shape only; it does not claim that remote storage is reachable.
  const mediaBucket = getMediaBucket(env);
  const storage = mediaBucket ? (env?.MEDIA_BUCKET ? "r2" : "b2") : null;
  // This reports binding presence only; it does not claim the scanner is healthy or has scanned media.
  const mediaScanner = typeof env?.MEDIA_SCANNER?.fetch === "function" ? "configured" : "not-configured";
  // This reports the asynchronous dispatch binding's presence only, not scanner health.
  const mediaScanDispatch = typeof env?.MEDIA_SCAN_DISPATCH?.fetch === "function" ? "configured" : "not-configured";

  return Response.json({
    ok: true,
    service: "digital-learning-marketplace",
    mode: "application",
    database: typeof env?.DB?.prepare === "function" ? "configured" : "not-configured",
    mediaScanner,
    mediaScanDispatch,
    payments: "disabled",
    storage: mediaBucket ? "configured" : "not-configured",
    storageProvider: storage,
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
