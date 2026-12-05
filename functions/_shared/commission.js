export const SYSTEM_CLEARING_USER_ID = "00000000-0000-4000-8000-000000000001";

function add(rows, beneficiaryUserId, beneficiaryRole, amountMGA) {
  if (amountMGA > 0) rows.push({ beneficiaryUserId, beneficiaryRole, amountMGA });
}

export function buildCommissionAllocations({
  netPaidMga,
  ownerUserId,
  ownerRole,
  referrerUserId = null,
  adminUserId = null
}) {
  if (!Number.isSafeInteger(netPaidMga) || netPaidMga < 0) {
    throw new TypeError("Le montant net doit être un entier MGA sûr et positif.");
  }
  if (typeof ownerUserId !== "string" || !ownerUserId || typeof ownerRole !== "string" || !ownerRole) {
    throw new TypeError("Le propriétaire du produit est invalide.");
  }

  const rows = [];
  if (netPaidMga === 0) return rows;

  if (ownerRole === "admin") {
    const hasExternalAffiliate = Boolean(referrerUserId && referrerUserId !== ownerUserId);
    if (hasExternalAffiliate) {
      const affiliate = Math.floor(netPaidMga / 2);
      add(rows, referrerUserId, "affiliate", affiliate);
      add(rows, ownerUserId, "admin", netPaidMga - affiliate);
    } else {
      add(rows, ownerUserId, "admin", netPaidMga);
    }
  } else {
    if (typeof adminUserId !== "string" || !adminUserId || adminUserId === ownerUserId) {
      throw new TypeError("Le compte administrateur de la plateforme est introuvable.");
    }
    const seller = Math.floor(netPaidMga / 2);
    const isSellerAffiliate = referrerUserId === ownerUserId;
    if (isSellerAffiliate || !referrerUserId) {
      add(rows, ownerUserId, "seller", seller);
      add(rows, adminUserId, "admin", netPaidMga - seller);
    } else {
      const affiliate = Math.floor(netPaidMga / 4);
      add(rows, ownerUserId, "seller", seller);
      add(rows, referrerUserId, "affiliate", affiliate);
      add(rows, adminUserId, "admin", netPaidMga - seller - affiliate);
    }
  }

  const total = rows.reduce((sum, row) => sum + row.amountMGA, 0);
  if (total !== netPaidMga || rows.some(row => !Number.isSafeInteger(row.amountMGA) || row.amountMGA <= 0)) {
    throw new Error("La répartition des commissions n'est pas équilibrée.");
  }
  return rows;
}
