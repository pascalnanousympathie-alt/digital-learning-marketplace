export function getContentStats(media = []) {
  const items = media.filter(item => item && item.status !== "rejected");
  return items.reduce((stats, item) => {
    const type = String(item.type || "").toLowerCase();
    if (["video", "mp4", "webm", "mov"].includes(type)) {
      stats.videos += 1;
      stats.durationSeconds += Math.max(0, Number(item.durationSeconds) || 0);
    } else if (["pdf", "document", "doc", "docx", "ebook"].includes(type)) {
      stats.documents += 1;
    }
    stats.bytes += Math.max(0, Number(item.bytes) || 0);
    return stats;
  }, { videos: 0, documents: 0, durationSeconds: 0, bytes: 0 });
}

export function formatBytes(bytes) {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return value + " o";
  const units = ["Ko", "Mo", "Go", "To"];
  let amount = value / 1024;
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024;
    unit += 1;
  }
  return amount.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " " + units[unit];
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours) return hours + " h " + String(minutes).padStart(2, "0") + " min";
  return minutes + " min";
}

export function formatWalletUnits(currency, amountMinor) {
  const code = typeof currency === "string" ? currency : "";
  const amount = Number(amountMinor);
  if (!/^[A-Z0-9]{3,10}$/.test(code) || !Number.isSafeInteger(amount) || amount < 0) {
    throw new TypeError("Montant ou devise du portefeuille invalide.");
  }
  const formatted = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount);
  return code === "MGA" ? formatted + " Ar" : formatted + " unités mineures " + code;
}

export function netPaidAmount(grossAmount, discountAmount = 0) {
  const gross = Number(grossAmount);
  const discount = Number(discountAmount);
  if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(discount) || gross < 0 || discount < 0 || discount > gross) {
    throw new TypeError("Montants invalides: MGA entiers positifs requis.");
  }
  return gross - discount;
}

export function computeCommissionSplit({ grossAmount, discountAmount = 0, providerFee = 0, ownerType = "seller", sellerIsAffiliate = false, hasAffiliate = true }) {
  const net = netPaidAmount(grossAmount, discountAmount);
  if (!Number.isSafeInteger(providerFee) || providerFee < 0) throw new TypeError("Frais prestataire invalides.");
  let seller = 0, affiliate = 0, admin = 0;
  if (ownerType === "admin") {
    affiliate = hasAffiliate ? Math.floor(net / 2) : 0;
    admin = net - affiliate;
  } else if (sellerIsAffiliate) {
    seller = Math.floor(net / 2);
    admin = net - seller;
  } else if (hasAffiliate) {
    seller = Math.floor(net / 2);
    affiliate = Math.floor(net / 4);
    admin = net - seller - affiliate;
  } else {
    seller = Math.floor(net / 2);
    admin = net - seller;
  }
  return { gross: grossAmount, discount: discountAmount, net, providerFee, seller, affiliate, admin, total: seller + affiliate + admin };
}

export function canSubmitProduct(completedPurchaseCount) {
  return Number.isInteger(completedPurchaseCount) && completedPurchaseCount >= 1;
}

export function isPublicProduct(product) {
  return product?.status === "approved";
}

// UI hint only. The server still requires a durable clean inspection record
// for every media item before it can approve the product.
export function canAttemptMediaApproval(media, scannerBindingState) {
  if (!Array.isArray(media)) return false;
  return scannerBindingState === "configured" &&
    media.some(file => file && file.cover !== 1 && file.cover !== true) &&
    media.every(file => file?.inspectionVerified === 1 && file.scanStatus === "clean" &&
      !["pending", "running"].includes(file.scanJobStatus));
}

export function setMediaReviewStatus(media = [], status) {
  if (!Array.isArray(media) || !["pending", "approved", "rejected"].includes(status)) {
    throw new TypeError("Statut de moderation invalide.");
  }
  return media.map(item => ({ ...item, status }));
}

export function buildReferralUrl(origin, memberCode) {
  if (!memberCode || !/^[A-Z0-9-]{4,32}$/i.test(memberCode)) throw new TypeError("Code de parrainage invalide.");
  return new URL("/?ref=" + encodeURIComponent(memberCode), origin).toString();
}


const CATALOGUE_CATEGORIES = new Set(["Business", "Numérique", "Design", "Développement"]);
function catalogueCount(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
}

export function normalizeCatalogueItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new TypeError("Produit catalogue invalide.");
  }
  const id = typeof item.id === "string" ? item.id.trim() : "";
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const seller = typeof item.seller === "string" ? item.seller.trim() : "";
  const category = typeof item.category === "string" ? item.category : "";
  const price = Number(item.price_mga);
  if (!id || !title || !seller || !CATALOGUE_CATEGORIES.has(category) ||
      !Number.isSafeInteger(price) || price < 0) {
    throw new TypeError("Produit catalogue incomplet ou invalide.");
  }
  return {
    id,
    title,
    description: typeof item.description === "string" ? item.description : "",
    seller,
    category,
    price,
    rating: "",
    media: [],
    stats: {
      videos: catalogueCount(item.video_count),
      documents: catalogueCount(item.document_count),
      durationSeconds: catalogueCount(item.duration_seconds),
      bytes: catalogueCount(item.byte_size)
    },
    status: "approved",
    icon: "✦",
    ...(item.has_cover===1||item.has_cover===true?{hasCover:true}:{}),
    cover: ({ Business: "cover-1", Numérique: "cover-2", Design: "cover-3", Développement: "cover-4" })[category],
    source: "api"
  };
}

export function tokenUnitsFromDisplay(amount, decimals = 18) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new TypeError("Nombre de décimales de token invalide.");
  }
  const match = /^(0|[1-9][0-9]*)(?:\.([0-9]+))?$/.exec(String(amount));
  if (!match || (match[2] || "").length > decimals) {
    throw new TypeError("Montant de token invalide.");
  }
  const scale = 10n ** BigInt(decimals);
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] || "").padEnd(decimals, "0") || "0");
  const units = whole * scale + fraction;
  if (units <= 0n || units >= 2n ** 256n) throw new TypeError("Montant de token hors limites.");
  return units.toString();
}

export function encodeErc20TransferData(recipient, amountUnits) {
  if (typeof recipient !== "string" || !/^0x[0-9a-f]{40}$/i.test(recipient)) {
    throw new TypeError("Adresse de réception ERC-20 invalide.");
  }
  let units;
  try { units = BigInt(amountUnits); }
  catch { throw new TypeError("Montant ERC-20 invalide."); }
  if (units <= 0n || units >= 2n ** 256n) throw new TypeError("Montant ERC-20 hors limites.");
  return "0xa9059cbb" + recipient.slice(2).toLowerCase().padStart(64, "0") + units.toString(16).padStart(64, "0");
}


// Client-side preflight only; server admission remains authoritative.
export const SELLER_MAX_FILES=30;
export const SELLER_MAX_FILE_BYTES=2*1024*1024*1024;
export function sellerFileIdentity(file) {
  return JSON.stringify([file.name,file.size,file.lastModified,file.type]);
}
export function validateSellerFileSelection(files) {
  if(!Array.isArray(files)||files.length>SELLER_MAX_FILES)throw new Error("Choisissez au maximum 30 fichiers par produit.");
  const seen=new Set();
  for(const file of files){
    if(!file||!Number.isSafeInteger(file.size)||file.size<=0)throw new Error("Retirez les fichiers vides avant de continuer.");
    if(file.size>SELLER_MAX_FILE_BYTES)throw new Error("Chaque fichier doit faire au maximum 2 Gio pour être inspecté intégralement.");
    const key=sellerFileIdentity(file);
    if(seen.has(key))throw new Error("Un même fichier est sélectionné plusieurs fois. Retirez le doublon.");
    seen.add(key);
  }
}
export function sellerDepositLabel(item) {
  if(item.status==="approved")return "Publié";
  if(item.status==="rejected")return "Refusé";
  if(item.status==="archived")return "Archivé";
  if(item.status==="draft")return "Brouillon";
  if(item.status!=="pending")return "Statut à vérifier";
  if(item.unfinishedTransfers>0)return "Transfert à vérifier";
  if(item.issueCount>0)return "Contrôle à revoir";
  if(item.plannedRemaining>0)return "Lot à compléter";
  if(item.canCompleteEmpty===true)return "Dépôt à compléter";
  if(item.fileCount>0&&item.cleanCount===item.fileCount&&!item.coverPending)return "En attente de modération";
  return "En attente du contrôle de sécurité";
}
