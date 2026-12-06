export const STORAGE_FREE_BYTES = 100_000_000;
export const MGA_MICROS_PER_UNIT = 1_000_000;
export const STORAGE_FEE_USD_MICROS_PER_GB = 100_000; // $0.10 / decimal GB

export function calculateStorageFeeUsdMicros(totalBytes) {
  const bytes = Number(totalBytes);
  if (!Number.isSafeInteger(bytes) || bytes < 0) {
    throw new TypeError("Taille de stockage invalide.");
  }
  if (bytes <= STORAGE_FREE_BYTES) return 0;
  // Decimal GB (1 GB = 1,000,000,000 bytes); round up only to one
  // micro-dollar to avoid undercharging, never to a whole GB.
  const numerator = BigInt(bytes) * BigInt(STORAGE_FEE_USD_MICROS_PER_GB);
  const denominator = 1_000_000_000n;
  const amount = Number((numerator + denominator - 1n) / denominator);
  if (!Number.isSafeInteger(amount)) throw new RangeError("Frais de stockage hors limites USD.");
  return amount;
}

export function calculateInvoiceMGA(usdAmountMicros, rateMGA) {
  const usdMicros = Number(usdAmountMicros);
  const rate = Number(rateMGA);
  if (!Number.isSafeInteger(usdMicros) || usdMicros < 0 ||
      !Number.isFinite(rate) || rate <= 0 || rate > 1_000_000) {
    throw new TypeError("Montant USD ou taux USD/MGA invalide.");
  }
  const rateMicros = Math.round(rate * MGA_MICROS_PER_UNIT);
  if (!Number.isSafeInteger(rateMicros) || rateMicros <= 0) {
    throw new TypeError("Précision du taux USD/MGA invalide.");
  }
  const numerator = BigInt(usdMicros) * BigInt(rateMicros);
  const denominator = 1_000_000_000_000n;
  const amountMGA = Number((numerator + denominator - 1n) / denominator);
  if (!Number.isSafeInteger(amountMGA)) throw new RangeError("Facture hors limites MGA.");
  return { amountMGA, rateMGA: rate, rateMGAMicros: rateMicros };
}

export function addCalendarMonth(isoDate) {
  const date = new Date(isoDate);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Date de facturation invalide.");
  const day = date.getUTCDate();
  const targetMonth = date.getUTCMonth() + 1;
  const targetYear = date.getUTCFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  date.setUTCDate(1);
  date.setUTCFullYear(targetYear, normalizedMonth, Math.min(day, lastDay));
  return date.toISOString();
}

export function parseOfficialUsdMgaRate(html) {
  if (typeof html !== "string" || html.length > 2_000_000) {
    throw new TypeError("Publication officielle du taux indisponible.");
  }
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ");
  const match = plain.match(/USD\s+([0-9][0-9\s.,]*[0-9]|[0-9])/i);
  if (!match) throw new Error("Le taux USD n'est pas présent dans la publication officielle.");
  const raw = match[1].trim();
  const normalized = raw.includes(",")
    ? raw.replace(/\./g, "").replace(",", ".").replace(/\s/g, "")
    : raw.replace(/\s/g, "");
  const rate = Number(normalized);
  if (!Number.isFinite(rate) || rate < 100 || rate > 100_000) {
    throw new Error("Le taux USD/MGA publié est invalide.");
  }
  const usdPosition = html.search(/>\s*USD\s*</i);
  const precedingHtml = usdPosition >= 0 ? html.slice(0, usdPosition) : html;
  const dates = [...precedingHtml.matchAll(/(\d{2}\/\d{2}\/\d{4})/g)];
  const dateValue = dates.at(-1)?.[1];
  if (!dateValue) throw new Error("La date de publication du taux est absente.");
  const [day, month, year] = dateValue.split("/");
  const publishedAt = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toISOString();
  return { rateMGA: rate, publishedAt };
}


export function sellerStorageActivationAt(firstApprovedAt, policyEffectiveAt) {
  const firstApproved = Date.parse(firstApprovedAt);
  const policyEffective = Date.parse(policyEffectiveAt);
  if (!Number.isFinite(firstApproved) || !Number.isFinite(policyEffective)) {
    throw new TypeError("Date d'approbation ou d'activation de politique invalide.");
  }
  return firstApproved <= policyEffective ? policyEffectiveAt : firstApprovedAt;
}
