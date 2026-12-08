const MAX_RPC_RESPONSE_BYTES = 256 * 1024;
const RPC_TIMEOUT_MS = 10_000;

async function readRpcPayload(response) {
  const declared = response.headers.get("content-length");
  if (declared !== null) {
    if (!/^[0-9]+$/.test(declared) || !Number.isSafeInteger(Number(declared))) {
      try { await response.body?.cancel(); } catch { /* Reject malformed RPC response. */ }
      throw new Error("RPC response has an invalid Content-Length.");
    }
    if (Number(declared) > MAX_RPC_RESPONSE_BYTES) {
      try { await response.body?.cancel(); } catch { /* Reject oversized RPC response. */ }
      throw new Error("RPC response exceeded the configured size limit.");
    }
  }
  if (!response.body) throw new Error("RPC response is empty.");
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > MAX_RPC_RESPONSE_BYTES - total) {
        try { await reader.cancel(); } catch { /* Reject oversized RPC response. */ }
        throw new Error("RPC response exceeded the configured size limit.");
      }
      total += value.byteLength;
      chunks.push(value);
    }
  } catch (error) {
    if (String(error?.message || "").includes("configured size limit")) throw error;
    throw new Error("RPC response could not be read.");
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("RPC response is not valid UTF-8.");
  }
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("RPC response JSON is invalid.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      payload.jsonrpc !== "2.0" || payload.id !== 1 ||
      (Object.hasOwn(payload, "error") && payload.error !== null) ||
      !Object.hasOwn(payload, "result")) {
    throw new Error("RPC response does not match the JSON-RPC contract.");
  }
  return payload;
}

export async function rpc(url, method, params) {
  let endpoint;
  try { endpoint = new URL(url); } catch { throw new Error("RPC endpoint is invalid."); }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
    throw new Error("RPC endpoint must use HTTPS without embedded credentials.");
  }
  const response = await fetch(endpoint.toString(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(RPC_TIMEOUT_MS)
  });
  if (!response.ok) {
    try { await response.body?.cancel(); } catch { /* The HTTP status already failed. */ }
    throw new Error("RPC unavailable");
  }
  const payload = await readRpcPayload(response);
  return payload.result;
}
