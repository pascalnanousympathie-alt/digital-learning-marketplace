/** Read JSON without buffering an unbounded request body. */
export async function readBoundedJson(request, maxBytes = 2048, { allowEmpty = false, emptyValue = null } = {}) {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    if (!/^\d+$/.test(declared)) {
      try { await request.body?.cancel(); } catch { /* Reject malformed length. */ }
      return { ok: false, status: 400, error: "Longueur de requête invalide." };
    }
    if (!Number.isSafeInteger(Number(declared)) || Number(declared) > maxBytes) {
      try { await request.body?.cancel(); } catch { /* Reject oversized input. */ }
      return { ok: false, status: 413, error: "Requête trop volumineuse." };
    }
  }
  if (!request.body) return allowEmpty ? { ok: true, value: emptyValue } : { ok: false, status: 400, error: "Corps JSON invalide." };

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch { /* Reject oversized input. */ }
        return { ok: false, status: 413, error: "Requête trop volumineuse." };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: "Corps JSON invalide." };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let decoded;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, status: 400, error: "Corps JSON invalide." };
  }
  if (allowEmpty && decoded.trim() === "") return { ok: true, value: emptyValue };
  try {
    return { ok: true, value: JSON.parse(decoded) };
  } catch {
    return { ok: false, status: 400, error: "Corps JSON invalide." };
  }
}

/** Read a binary request body into a bounded buffer and cancel on overflow. */
export async function readBoundedBytes(request, maxBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) {
    return { ok: false, status: 500, error: "Limite de lecture invalide." };
  }
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    if (!/^\d+$/.test(declared)) {
      try { await request.body?.cancel(); } catch { /* Reject malformed length. */ }
      return { ok: false, status: 400, error: "Longueur de requête invalide." };
    }
    if (!Number.isSafeInteger(Number(declared)) || Number(declared) > maxBytes) {
      try { await request.body?.cancel(); } catch { /* Reject oversized input. */ }
      return { ok: false, status: 413, error: "Requête trop volumineuse." };
    }
  }
  if (!request.body) return { ok: false, status: 400, error: "Corps de fichier vide." };

  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > maxBytes - total) {
        try { await reader.cancel(); } catch { /* Reject oversized input. */ }
        return { ok: false, status: 413, error: "Requête trop volumineuse." };
      }
      buffer.set(value, total);
      total += value.byteLength;
    }
  } catch {
    return { ok: false, status: 400, error: "Lecture du fichier impossible." };
  } finally {
    reader.releaseLock();
  }
  return { ok: true, value: buffer.subarray(0, total) };
}


/** Read a binary request body into a bounded buffer and cancel on overflow. */
export async function readBoundedBytes(request, maxBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) {
    return { ok: false, status: 500, error: "Limite de lecture invalide." };
  }
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    if (!/^\d+$/.test(declared)) {
      try { await request.body?.cancel(); } catch { /* Reject malformed length. */ }
      return { ok: false, status: 400, error: "Longueur de requête invalide." };
    }
    if (!Number.isSafeInteger(Number(declared)) || Number(declared) > maxBytes) {
      try { await request.body?.cancel(); } catch { /* Reject oversized input. */ }
      return { ok: false, status: 413, error: "Requête trop volumineuse." };
    }
  }
  if (!request.body) return { ok: false, status: 400, error: "Corps de fichier vide." };

  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > maxBytes - total) {
        try { await reader.cancel(); } catch { /* Reject oversized input. */ }
        return { ok: false, status: 413, error: "Requête trop volumineuse." };
      }
      buffer.set(value, total);
      total += value.byteLength;
    }
  } catch {
    return { ok: false, status: 400, error: "Lecture du fichier impossible." };
  } finally {
    reader.releaseLock();
  }
  return { ok: true, value: buffer.subarray(0, total) };
}
