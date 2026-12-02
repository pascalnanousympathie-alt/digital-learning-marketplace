export async function onRequestGet() {
  return Response.json({
    ok: true,
    service: "digital-learning-marketplace",
    mode: "prototype",
    payments: "disabled",
    storage: "not-configured",
    timestamp: new Date().toISOString()
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}
