import { ANQA_MODE } from "../_shared/candidate-workspace-mode.js";
import { getMediaBucket } from "../_shared/b2-storage.js";

export async function onRequestGet({ env }) {
  // This checks configuration shape only; it does not claim that remote storage is reachable.
  const mediaBucket = getMediaBucket(env);
  const storage = mediaBucket ? (mediaBucket === env?.MEDIA_BUCKET ? "r2" : "b2") : null;
  // This reports binding presence only; it does not claim the scanner is healthy or has scanned media.
  const mediaScanner = typeof env?.MEDIA_SCANNER?.fetch === "function" ? "configured" : "not-configured";
  // Verifier binding presence only; this is not provider health or authentication E2E proof.
  const turnstileServerVerification = typeof env?.TURNSTILE_SECRET_KEY === "string" && env.TURNSTILE_SECRET_KEY !== ""
    ? "configured" : "not-configured";
  // Configuration-shape check only: the queue runner is GitHub Actions, not a permanent host.
  const runnerSecret = env?.MEDIA_SCAN_RUNNER_SECRET;
  const callbackSecret = env?.MEDIA_SCAN_CALLBACK_SECRET;
  const runnerReady = typeof runnerSecret === "string" && runnerSecret.length >= 32 &&
    !/[\r\n\0]/.test(runnerSecret);
  const callbackReady = typeof callbackSecret === "string" && callbackSecret.length >= 32 &&
    !/[\r\n\0]/.test(callbackSecret);
  const legacyDispatch = typeof env?.MEDIA_SCAN_DISPATCH?.fetch === "function";
  const mediaScanDispatch = runnerReady && callbackReady
    ? "github-actions-queue"
    : legacyDispatch ? "configured" : "not-configured";

  return Response.json({
    ok: true,
    service: "digital-learning-marketplace",
    mode: "application",
    database: typeof env?.DB?.prepare === "function" ? "configured" : "not-configured",
    turnstileServerVerification,
    mediaScanner,
    mediaScanDispatch,
    payments: env?.ACADEMIE_RUNTIME_MODE === ANQA_MODE ? "sandbox" : "disabled",
    storage: mediaBucket ? "configured" : "not-configured",
    storageProvider: storage,
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
