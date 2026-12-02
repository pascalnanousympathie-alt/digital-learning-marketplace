// Legacy mobile-money webhook is intentionally disabled. Only the BNB Chain
// crypto payment flow may be enabled after on-chain verification is implemented.
export async function onRequestPost() {
  return Response.json({ error: "Les paiements mobile money sont désactivés." }, {
    status: 404,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
