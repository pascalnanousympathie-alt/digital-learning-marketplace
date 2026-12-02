const PROVIDERS = new Set(["mvola", "orange_money", "airtel_money"]);
const MAX_BODY_BYTES = 16_384;
const MAX_CLOCK_SKEW_SECONDS = 300;

function hexToBytes(value) {
  if (!/^[0-9a-f]{64}$/i.test(value)) return null;
  return Uint8Array.from(value.match(/.{2}/g), pair => Number.parseInt(pair, 16));
}

async function verifySignature(secret, timestamp, rawBody, signatureHeader) {
  const match = /^v1=([0-9a-f]{64})$/i.exec(signatureHeader || "");
  const supplied = match && hexToBytes(match[1]);
  if (!supplied) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`)));
  if (expected.length !== supplied.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ supplied[i];
  return diff === 0;
}

export async function onRequestPost({ request, env, params }) {
  const provider = typeof params?.provider === "string" ? params.provider : "";
  if (!PROVIDERS.has(provider)) return Response.json({ error: "Prestataire non pris en charge." }, { status: 404 });
  if (!env?.DB) return Response.json({ error: "Base de données non configurée." }, { status: 503 });
  const secretName = `PAYMENT_WEBHOOK_SECRET_${provider.toUpperCase()}`;
  const secret = env[secretName];
  if (typeof secret !== "string" || secret.length < 32) return Response.json({ error: "Webhook non configuré." }, { status: 503 });

  const timestamp = request.headers.get("x-marketplace-timestamp") || "";
  const timestampNumber = Number(timestamp);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!/^\d{10}$/.test(timestamp) || !Number.isSafeInteger(timestampNumber) || Math.abs(nowSeconds - timestampNumber) > MAX_CLOCK_SKEW_SECONDS) {
    return Response.json({ error: "Horodatage webhook invalide ou expiré." }, { status: 401 });
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return Response.json({ error: "Webhook trop volumineux." }, { status: 413 });
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return Response.json({ error: "Webhook trop volumineux." }, { status: 413 });
  if (!await verifySignature(secret, timestamp, rawBody, request.headers.get("x-marketplace-signature"))) {
    return Response.json({ error: "Signature webhook invalide." }, { status: 401 });
  }

  let event;
  try { event = JSON.parse(rawBody); } catch { return Response.json({ error: "JSON webhook invalide." }, { status: 400 }); }
  if (!event || typeof event !== "object" || Array.isArray(event) ||
      typeof event.eventId !== "string" || event.eventId.length < 1 || event.eventId.length > 160 ||
      typeof event.merchantReference !== "string" || !/^AN-[A-F0-9]{32}$/.test(event.merchantReference) ||
      !["payment.succeeded", "payment.failed"].includes(event.eventType) ||
      !Number.isSafeInteger(event.amountMGA) || event.amountMGA < 1 || event.currency !== "MGA" ||
      typeof event.providerTransactionId !== "string" || event.providerTransactionId.length < 1 || event.providerTransactionId.length > 160) {
    return Response.json({ error: "Événement de paiement invalide." }, { status: 400 });
  }

  try {
    const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawBody)))].map(x => x.toString(16).padStart(2, "0")).join("");
    const previous = await env.DB.prepare(`SELECT payload_sha256, processing_status FROM payment_events WHERE provider = ? AND provider_event_id = ? LIMIT 1`).bind(provider, event.eventId).first();
    if (previous) {
      if (previous.payload_sha256 !== digest) return Response.json({ error: "Identifiant d'événement déjà utilisé avec un autre contenu." }, { status: 409 });
      if (previous.processing_status === "processed" || previous.processing_status === "ignored") return Response.json({ received: true, duplicate: true });
    }

    const attempt = await env.DB.prepare(`SELECT id, purchase_id AS purchaseId, expected_amount_mga AS amountMGA, status, provider_transaction_id AS providerTransactionId, expires_at AS expiresAt
      FROM payment_attempts WHERE provider = ? AND merchant_reference = ? LIMIT 1`).bind(provider, event.merchantReference).first();
    if (!attempt) return Response.json({ error: "Référence de paiement inconnue." }, { status: 404 });
    if (Number(attempt.amountMGA) !== event.amountMGA) return Response.json({ error: "Montant payé différent du montant attendu." }, { status: 409 });
    if (attempt.status === "paid") {
      if (attempt.providerTransactionId !== event.providerTransactionId) return Response.json({ error: "Cette commande a déjà été réglée par une autre transaction." }, { status: 409 });
      return Response.json({ received: true, alreadyPaid: true });
    }
    if (attempt.status !== "pending" || Date.parse(attempt.expiresAt) <= Date.now()) return Response.json({ error: "Tentative de paiement expirée ou inactive." }, { status: 409 });

    const reusedTransaction = await env.DB.prepare(`SELECT id FROM payment_attempts
      WHERE provider = ? AND provider_transaction_id = ? AND id <> ? LIMIT 1`)
      .bind(provider, event.providerTransactionId, attempt.id).first();
    if (reusedTransaction) return Response.json({ error: "Identifiant de transaction prestataire déjà utilisé." }, { status: 409 });

    const success = event.eventType === "payment.succeeded";
    const newStatus = success ? "paid" : "failed";
    const eventId = crypto.randomUUID();
    const paidAt = new Date().toISOString();
    const statements = [
      env.DB.prepare(`INSERT INTO payment_events (id, provider, provider_event_id, purchase_id, event_type, payload_sha256, processing_status, processed_at)
        VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL) ON CONFLICT(provider, provider_event_id) DO NOTHING`)
        .bind(eventId, provider, event.eventId, attempt.purchaseId, event.eventType, digest),
      env.DB.prepare(`UPDATE payment_attempts SET status = ?, provider_transaction_id = ?, updated_at = ?
        WHERE id = ? AND status = 'pending' AND EXISTS (
          SELECT 1 FROM payment_events WHERE provider = ? AND provider_event_id = ? AND payload_sha256 = ? AND processing_status = 'pending'
        )`).bind(newStatus, event.providerTransactionId, paidAt, attempt.id, provider, event.eventId, digest),
      ...(success ? [env.DB.prepare(`UPDATE purchases SET status = 'paid', paid_at = ?
        WHERE id = ? AND status = 'pending' AND EXISTS (
          SELECT 1 FROM payment_attempts WHERE id = ? AND status = 'paid'
        )`).bind(paidAt, attempt.purchaseId, attempt.id)] : []),
      env.DB.prepare(`UPDATE payment_events SET processing_status = ?, processed_at = ?
        WHERE provider = ? AND provider_event_id = ? AND payload_sha256 = ? AND processing_status = 'pending'`)
        .bind(success ? "processed" : "ignored", paidAt, provider, event.eventId, digest)
    ];
    await env.DB.batch(statements);
    if (success) {
      const purchase = await env.DB.prepare("SELECT status FROM purchases WHERE id = ? LIMIT 1").bind(attempt.purchaseId).first();
      if (purchase?.status !== "paid") return Response.json({ error: "Paiement reçu mais confirmation transactionnelle à réconcilier." }, { status: 503 });
    }
    return Response.json({ received: true, purchaseId: attempt.purchaseId, paymentStatus: newStatus }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Traitement webhook indisponible; le prestataire peut réessayer." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
