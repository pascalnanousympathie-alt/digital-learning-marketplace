import { getContentStats, formatBytes, formatDuration, computeCommissionSplit, buildReferralUrl } from "./domain.js";
import {
  filterCatalogueProducts,
  mergeCataloguePage,
  buildCataloguePageUrl,
  cataloguePageHasMore,
  validBscWalletAddress,
  validBscTransactionHash
} from "./catalogue.js";

let catalogueProducts = [];
let catalogueLoading = false;
let catalogueError = null;
let catalogueNextPageError = null;
let catalogueOffset = 0;
let catalogueHasMore = false;
let catalogueRequestVersion = 0;
let catalogueAbortController = null;
const CATALOGUE_PAGE_SIZE = 50;
let checkoutProduct = null;
let activeCheckout = null;
let checkoutBusy = false;
const checkoutIdempotencyKeys = new Map();

const member = { name:"", referralCode:"" };
let idToken = null;
let currentUser = null;
let activeCategory = "Tous";
let query = "";
let pendingUploadProductId = null;
let pendingUploadFiles = [];
let uploadedPendingFiles = new Set();
let pendingMultipartIds = new Map();
let sellerSubmissionBusy = false;
let connectedWalletAddress = null;
const BSC_CHAIN_ID = "0x38";
const BSC_TOKEN_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const BSC_CHAIN_PARAMS = { chainId:BSC_CHAIN_ID, chainName:"BNB Smart Chain", nativeCurrency:{name:"BNB",symbol:"BNB",decimals:18}, rpcUrls:["https://bsc-dataseed.bnbchain.org"], blockExplorerUrls:["https://bscscan.com"] };

function authHeaders() { return idToken ? { Authorization: `Bearer ${idToken}` } : {}; }
async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { ...authHeaders(), ...(options.headers || {}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Erreur serveur (${response.status}).`);
  return payload;
}
function updateAuthUI() {
  const status = document.querySelector("#auth-status");
  const profile = document.querySelector("#profile-button");
  status.textContent = currentUser ? "CONNECTÉ" : "NON CONNECTÉ";
  profile.textContent = currentUser ? (currentUser.displayName || "M").trim().slice(0,1).toUpperCase() : "?";
  profile.title = currentUser ? currentUser.displayName : "Profil non connecté";
}
function initializeGoogleSignIn() {
  const clientId = window.MARKETPLACE_CONFIG?.googleClientId;
  if (!clientId) {
    document.querySelector("#google-signin").textContent = "OAuth à configurer";
    return;
  }
  const waitForGoogle = () => {
    if (!window.google?.accounts?.id) return setTimeout(waitForGoogle, 150);
    google.accounts.id.initialize({ client_id: clientId, callback: async ({ credential }) => {
      idToken = credential;
      try {
        const result = await api("/api/me");
        currentUser = result.user;
        member.name = currentUser.displayName || "Membre";
        member.referralCode = currentUser.referralCode || "";
        updateAuthUI(); renderEligibility(); renderSpace();
        notify("Connexion réussie.");
      } catch (error) {
        idToken = null; currentUser = null; updateAuthUI(); notify(error.message);
      }
    } });
    google.accounts.id.renderButton(document.querySelector("#google-signin"), { theme:"outline", size:"medium", text:"signin_with", shape:"pill" });
  };
  waitForGoogle();
}
function money(value) { return new Intl.NumberFormat("fr-FR").format(value) + " Ar"; }
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
}
function notify(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message; toast.classList.add("show");
  clearTimeout(notify.timer); notify.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function setView(name) {
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === "view-" + name));
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === name));
  if (name === "moderation") renderModeration();
  if (name === "espace") renderSpace();
  if (name === "vendeur") renderEligibility();
  window.scrollTo({top:0,behavior:"smooth"});
}
async function loadProducts({ reset = true } = {}) {
  if (!reset && (catalogueLoading || !catalogueHasMore)) return;
  if (reset) {
    catalogueRequestVersion += 1;
    catalogueAbortController?.abort();
    catalogueProducts = [];
    catalogueOffset = 0;
    catalogueHasMore = false;
    catalogueError = null;
    catalogueNextPageError = null;
    catalogueLoading = false;
    document.querySelector("#product-grid").innerHTML = '<div class="empty-state">Chargement du catalogue approuvé…</div>';
    document.querySelector("#result-count").textContent = "Chargement…";
  }

  const requestVersion = catalogueRequestVersion;
  const requestOffset = reset ? 0 : catalogueOffset;
  const controller = new AbortController();
  catalogueAbortController = controller;
  catalogueLoading = true;
  renderCataloguePagination();

  try {
    const url = buildCataloguePageUrl({
      limit: CATALOGUE_PAGE_SIZE,
      offset: requestOffset,
      category: activeCategory,
      query
    });
    const payload = await api(url, { signal: controller.signal });
    if (requestVersion !== catalogueRequestVersion) return;
    const rows = Array.isArray(payload.items) ? payload.items : [];
    catalogueProducts = mergeCataloguePage(catalogueProducts, rows, reset);
    catalogueOffset = requestOffset + rows.length;
    catalogueHasMore = cataloguePageHasMore(rows, CATALOGUE_PAGE_SIZE);
    catalogueError = null;
    catalogueNextPageError = null;
    renderProducts();
  } catch (error) {
    if (requestVersion !== catalogueRequestVersion || error.name === "AbortError") return;
    if (reset) {
      catalogueProducts = [];
      catalogueError = error.message;
    } else {
      catalogueNextPageError = error.message;
    }
    renderProducts();
  } finally {
    if (requestVersion === catalogueRequestVersion) {
      catalogueLoading = false;
      renderProducts();
    }
  }
}
function renderCataloguePagination() {
  const container = document.querySelector("#catalogue-pagination");
  if (catalogueNextPageError) {
    container.innerHTML = `<p class="catalogue-page-error">Impossible de charger la suite : ${escapeHtml(catalogueNextPageError)}</p><button class="btn-small" id="retry-load-more" type="button">Réessayer</button>`;
    return;
  }
  if (!catalogueHasMore && !(catalogueLoading && catalogueProducts.length)) {
    container.innerHTML = "";
    return;
  }
  container.innerHTML = `<button class="btn btn-primary" id="load-more-products" type="button" ${catalogueLoading ? "disabled" : ""}>${catalogueLoading ? "Chargement…" : "Charger plus"}</button>`;
}
function renderProducts() {
  const products = filterCatalogueProducts(catalogueProducts, activeCategory, query);
  const countLabel = products.length === 1 ? " contenu" : " contenus";
  const shownLabel = products.length === 1 ? " affiché" : " affichés";
  document.querySelector("#result-count").textContent = `${products.length}${countLabel}${catalogueHasMore ? shownLabel : ""}`;
  if (!products.length) {
    document.querySelector("#product-grid").innerHTML = catalogueError
      ? `<div class="empty-state">Catalogue indisponible : ${escapeHtml(catalogueError)} <button class="btn-small" id="retry-catalogue" type="button">Réessayer</button></div>`
      : catalogueLoading && catalogueOffset === 0
        ? '<div class="empty-state">Chargement du catalogue approuvé…</div>'
        : '<div class="empty-state">Aucun contenu approuvé ne correspond à votre recherche.</div>';
    renderCataloguePagination();
    return;
  }
  document.querySelector("#product-grid").innerHTML = products.map(product => {
    const coverClass = product.category === "Numérique" ? "cover-2"
      : product.category === "Design" ? "cover-3"
      : product.category === "Développement" ? "cover-4" : "";
    return `<article class="product-card">
      <div class="product-cover ${coverClass}"><span class="cover-category">${escapeHtml(product.category)}</span><span class="cover-icon">✦</span></div>
      <div class="card-body"><div class="card-meta"><span>PAR ${escapeHtml(product.seller)}</span><span>Contenu approuvé</span></div>
        <h3>${escapeHtml(product.title)}</h3><p class="product-desc">${escapeHtml(product.description)}</p>
        <div class="content-stats"><span>▶ ${product.videoCount} vidéos</span><span>▤ ${product.documentCount} documents</span><span>◷ ${formatDuration(product.durationSeconds)}</span><span>↓ ${formatBytes(product.byteSize)}</span></div>
        <div class="card-bottom"><div class="price">${money(product.priceMga)} <small>/ accès</small></div><button class="card-link" data-buy-product="${escapeHtml(product.id)}">Acheter →</button></div>
      </div></article>`;
  }).join("");
  renderCataloguePagination();
}
function updateCheckoutWalletUI() {
  const status = document.querySelector("#checkout-wallet-status");
  const connect = document.querySelector("#checkout-connect-wallet");
  const hash = document.querySelector("#checkout-transaction-hash").value.trim();
  const confirm = document.querySelector("#checkout-confirm");
  const hasWallet = Boolean(connectedWalletAddress && validBscWalletAddress(connectedWalletAddress));
  const matchesCheckoutWallet = Boolean(
    hasWallet && activeCheckout &&
    activeCheckout.walletAddress.toLowerCase() === connectedWalletAddress.toLowerCase()
  );
  status.textContent = hasWallet
    ? `Wallet BNB connecté · ${connectedWalletAddress.slice(0, 6)}…${connectedWalletAddress.slice(-4)}`
    : "Connectez votre wallet sur BNB Smart Chain pour préparer la commande.";
  connect.textContent = hasWallet ? "Wallet connecté" : "Connect Wallet";
  confirm.disabled = checkoutBusy || !activeCheckout || !matchesCheckoutWallet || !validBscTransactionHash(hash);
  if (activeCheckout && hasWallet && !matchesCheckoutWallet) {
    status.textContent = "Le wallet actif est différent de celui utilisé pour préparer cette commande.";
  }
}

function openCheckout(productId) {
  if (!currentUser || !idToken) {
    notify("Connectez-vous avec Google avant de préparer un achat.");
    return;
  }
  const product = catalogueProducts.find(item => item.id === productId);
  if (!product) {
    notify("Ce contenu n'est plus disponible dans le catalogue approuvé.");
    return;
  }
  checkoutProduct = product;
  activeCheckout = null;
  document.querySelector("#checkout-product-title").textContent = product.title;
  document.querySelector("#checkout-product-price").textContent = money(product.priceMga);
  document.querySelector("#checkout-referral-code").value =
    (new URLSearchParams(location.search).get("ref") || "").trim().toUpperCase();
  document.querySelector("#checkout-quote").hidden = true;
  document.querySelector("#checkout-transaction-hash").value = "";
  document.querySelector("#checkout-create").disabled = false;
  document.querySelector("#checkout-create").textContent = "Calculer le montant BNB";
  document.querySelector("#checkout-message").textContent =
    "Étape de préparation uniquement. Aucun transfert n'est envoyé par le site.";
  document.querySelector("#checkout-dialog").showModal();
  updateCheckoutWalletUI();
}

async function createCheckout() {
  if (!checkoutProduct || !idToken || !currentUser) {
    notify("Connectez-vous et choisissez un contenu approuvé.");
    return;
  }
  if (!connectedWalletAddress || !validBscWalletAddress(connectedWalletAddress)) {
    document.querySelector("#checkout-message").textContent = "Connectez d'abord un wallet sur BNB Smart Chain.";
    return;
  }
  if (checkoutBusy) return;

  const referralCode = document.querySelector("#checkout-referral-code").value.trim().toUpperCase();
  const keyScope = `${checkoutProduct.id}:${referralCode}`;
  let idempotencyKey = checkoutIdempotencyKeys.get(keyScope);
  if (!idempotencyKey) {
    idempotencyKey = crypto.randomUUID();
    checkoutIdempotencyKeys.set(keyScope, idempotencyKey);
  }

  const button = document.querySelector("#checkout-create");
  const message = document.querySelector("#checkout-message");
  checkoutBusy = true;
  button.disabled = true;
  button.textContent = "Calcul de la cotation…";
  try {
    const body = { productId: checkoutProduct.id };
    if (referralCode) body.referralCode = referralCode;
    const payload = await api("/api/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey
      },
      body: JSON.stringify(body)
    });
    if (!payload.checkout?.purchaseId || !validBscWalletAddress(payload.checkout.recipient) ||
        payload.checkout.tokenContract?.toLowerCase() !== BSC_TOKEN_CONTRACT.toLowerCase() ||
        !/^[0-9]+(?:\.[0-9]{1,6})?$/.test(String(payload.checkout.amountUSDT || "")) ||
        !Number.isSafeInteger(Number(payload.checkout.amountMGA)) ||
        payload.checkout.chainId !== 56 ||
        !Number.isFinite(Date.parse(payload.checkout.expiresAt))) {
      throw new Error("La réponse de cotation est incomplète ou invalide.");
    }

    activeCheckout = { ...payload.checkout, walletAddress: connectedWalletAddress };
    document.querySelector("#checkout-amount-usdt").textContent = `${payload.checkout.amountUSDT} BSC-USD`;
    document.querySelector("#checkout-amount-mga").textContent = money(payload.checkout.amountMGA);
    document.querySelector("#checkout-token-contract").textContent = payload.checkout.tokenContract;
    document.querySelector("#checkout-recipient").textContent = payload.checkout.recipient;
    document.querySelector("#checkout-purchase-id").textContent = payload.checkout.purchaseId;
    document.querySelector("#checkout-expiry").textContent =
      new Date(payload.checkout.expiresAt).toLocaleString("fr-FR");
    document.querySelector("#checkout-quote").hidden = false;
    document.querySelector("#checkout-transaction-hash").value = "";
    message.textContent =
      "Cotation créée. Le site n'envoie aucune transaction : le transfert manuel depuis le wallet reste une action distincte de votre part.";
  } catch (error) {
    if (error.message.includes("cotation existante a expiré")) {
      checkoutIdempotencyKeys.delete(keyScope);
      message.textContent = "La cotation a expiré. Cliquez à nouveau sur « Calculer le montant BNB » pour obtenir une nouvelle commande.";
      button.textContent = "Recréer une cotation";
    } else {
      message.textContent = error.message;
      button.textContent = "Réessayer la cotation";
    }
    button.disabled = false;
  } finally {
    checkoutBusy = false;
    if (activeCheckout) button.textContent = "Cotation créée";
    else if (!button.disabled && !button.textContent.includes("Recréer")) button.textContent = "Réessayer la cotation";
    updateCheckoutWalletUI();
  }
}

async function confirmCheckoutPayment() {
  const hashInput = document.querySelector("#checkout-transaction-hash");
  const hash = hashInput.value.trim();
  const message = document.querySelector("#checkout-message");
  if (!activeCheckout || !validBscTransactionHash(hash)) {
    message.textContent = "Saisissez un hash de transaction BNB valide.";
    return;
  }
  if (!connectedWalletAddress ||
      activeCheckout.walletAddress.toLowerCase() !== connectedWalletAddress.toLowerCase()) {
    message.textContent = "Reconnectez le même wallet que celui ayant envoyé le paiement.";
    return;
  }
  if (checkoutBusy) return;

  checkoutBusy = true;
  updateCheckoutWalletUI();
  document.querySelector("#checkout-create").disabled = true;
  message.textContent = "Vérification de la transaction et des confirmations BNB…";
  try {
    const result = await api("/api/crypto/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purchaseId: activeCheckout.purchaseId,
        transactionHash: hash,
        walletAddress: activeCheckout.walletAddress
      })
    });
    if (result.status === "confirming") {
      message.textContent = `Transaction détectée : ${result.confirmations}/${result.required} confirmations. Relancez la vérification après quelques blocs.`;
      return;
    }
    if (result.status !== "paid") throw new Error("Le paiement n'a pas pu être confirmé.");
    document.querySelector("#checkout-dialog").close();
    activeCheckout = null;
    checkoutProduct = null;
    renderSpace();
    notify("Paiement vérifié. Le contenu payé sera chargé dans votre bibliothèque.");
  } catch (error) {
    message.textContent = error.message;
  } finally {
    checkoutBusy = false;
    document.querySelector("#checkout-create").disabled = false;
    updateCheckoutWalletUI();
  }
}

async function copyCheckoutRecipient() {
  if (!activeCheckout?.recipient) return;
  try {
    await navigator.clipboard.writeText(activeCheckout.recipient);
    notify("Adresse BNB copiée.");
  } catch {
    document.querySelector("#checkout-message").textContent = "Copie indisponible; sélectionnez l'adresse affichée.";
  }
}

async function renderWallet() {
  const available = document.querySelector("#wallet-available");
  const pending = document.querySelector("#wallet-pending");
  const commissionAvailable = document.querySelector("#wallet-commission-available");
  const reserved = document.querySelector("#wallet-reserved");
  const history = document.querySelector("#wallet-history-list");
  if (!idToken || !currentUser) {
    available.textContent = commissionAvailable.textContent = pending.textContent = reserved.textContent = "—";
    history.innerHTML = '<div class="empty-state">Connectez-vous pour consulter le portefeuille.</div>';
    return;
  }
  try {
    const wallet = await api("/api/me/wallet");
    available.textContent = money(wallet.availableMGA);
    commissionAvailable.textContent = money(wallet.availableCommissionsMGA);
    pending.textContent = money(wallet.pendingCommissionsMGA);
    reserved.textContent = money(wallet.reservedMGA);
    history.innerHTML = wallet.history.length ? wallet.history.map(entry => {
      const credit = Number(entry.creditMGA) || 0;
      const debit = Number(entry.debitMGA) || 0;
      const amount = credit - debit;
      const label = String(entry.type || "Mouvement").replaceAll("_", " ");
      return `<div class="activity-item"><strong>${escapeHtml(label)} · ${escapeHtml(entry.referenceType || "wallet")}</strong><span>${amount >= 0 ? "+" : "−"}${money(Math.abs(amount))} · ${escapeHtml(entry.postedAt || "")}</span></div>`;
    }).join("") : '<div class="empty-state">Aucun mouvement MGA comptabilisé pour le moment. Le solde affiché reste à zéro tant qu’aucune écriture validée n’existe.</div>';
  } catch (error) {
    available.textContent = commissionAvailable.textContent = pending.textContent = reserved.textContent = "Indisponible";
    history.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}

async function renderSpace() {
  document.querySelector("#referral-link").textContent = member.referralCode
    ? buildReferralUrl(location.origin, member.referralCode)
    : "Disponible après configuration du compte";
  const activity = document.querySelector("#activity-list");
  const list = document.querySelector("#purchased-list");
  if (!currentUser || !idToken) {
    document.querySelector("#purchase-count").textContent = "—";
    renderWallet();
    list.innerHTML = '<div class="empty-state">Connectez-vous pour accéder à votre bibliothèque personnelle.</div>';
    activity.innerHTML = '<div class="activity-item"><strong>Authentification Google</strong><span>En attente</span></div>';
    return;
  }
  list.innerHTML = '<div class="empty-state">Chargement de vos achats confirmés…</div>';
  try {
    const { items = [] } = await api("/api/me/purchases");
    renderWallet();
    document.querySelector("#purchase-count").textContent = String(items.length);
    list.innerHTML = items.length ? items.map(item => `<article class="purchased-item"><div class="purchased-item-head"><div><span class="purchased-category">${escapeHtml(item.category)}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description || "")}</p></div><span class="paid-pill">PAYÉ · DÉBLOQUÉ</span></div><div class="purchased-files">${item.media.length ? item.media.map(file => `<div class="purchased-file"><span><strong>${file.type === "video" ? "Vidéo" : file.type === "pdf" ? "PDF" : "Document"}</strong> · ${escapeHtml(file.filename)} · ${formatBytes(file.byteSize)}</span><div><button class="btn-small purchased-view" data-purchase="${escapeHtml(item.purchaseId)}" data-media="${escapeHtml(file.id)}" data-mime="${escapeHtml(file.mimeType)}" data-filename="${escapeHtml(file.filename)}">Consulter</button><button class="btn-small purchased-download" data-purchase="${escapeHtml(item.purchaseId)}" data-media="${escapeHtml(file.id)}" data-filename="${escapeHtml(file.filename)}">Télécharger</button></div></div>`).join("") : '<span class="moderation-meta">Votre achat est confirmé. Les fichiers seront disponibles dès validation du contenu.</span>'}</div></article>`).join("") : '<div class="empty-state">Aucun achat payé pour le moment. Vos contenus débloqués apparaîtront ici après confirmation du paiement.</div>';
    activity.innerHTML = [
      ["Authentification Google", "Connecté"],
      ["Bibliothèque personnelle", `${items.length} achat(s) payé(s)`],
      ["Wallet interne", "Consultation MGA · opérations désactivées"]
    ].map(item => `<div class="activity-item"><strong>${escapeHtml(item[0])}</strong><span>${escapeHtml(item[1])}</span></div>`).join("");
  } catch (error) {
    document.querySelector("#purchase-count").textContent = "—";
    renderWallet();
    list.innerHTML = `<div class="empty-state">${escapeHtml(error.message)} <button class="btn-small" id="retry-purchases" type="button">Réessayer</button></div>`;
    activity.innerHTML = '<div class="activity-item"><strong>Bibliothèque personnelle</strong><span>Indisponible</span></div>';
  }
}

function renderEligibility() {
  const eligible = Boolean(currentUser);
  document.querySelector("#seller-eligibility").textContent = eligible ? "Connecté — éligibilité vérifiée au serveur" : "Connectez-vous avec Google";
  document.querySelector("#seller-form").querySelector("button[type=submit]").disabled = !eligible;
}
function renderModeration() {
  const list = document.querySelector("#moderation-list");
  if (!idToken) { list.innerHTML = '<div class="empty-state">Connectez-vous avec un compte autorisé pour consulter la modération.</div>'; document.querySelector("#pending-count").textContent = "0"; return; }
  list.innerHTML = '<div class="empty-state">Chargement de la file sécurisée…</div>';
  api("/api/admin/moderation").then(({ items = [] }) => {
    document.querySelector("#pending-count").textContent = items.length;
    list.innerHTML = items.length ? items.map(product => {
      const media = (product.media || []).map(file => {
        const safe = ["application/pdf", "video/mp4", "video/webm"].includes(file.mimeType) && file.reviewStatus === "pending";
        const label = file.mimeType === "application/pdf" ? "PDF" : file.mimeType === "video/mp4" ? "Vidéo MP4" : file.mimeType === "video/webm" ? "Vidéo WebM" : "Fichier non prévisualisable";
        return `<div class="review-media"><span><strong>${escapeHtml(label)}</strong> · ${escapeHtml(file.filename || "Fichier sans nom")} · ${formatBytes(Number(file.byteSize) || 0)}</span>${safe ? `<button class="btn-small media-preview" data-media-id="${escapeHtml(file.id)}" data-media-type="${escapeHtml(file.mimeType)}">Voir le fichier</button>` : `<span class="moderation-meta">${escapeHtml(file.reviewStatus || "inconnu")}</span>`}</div>`;
      }).join("");
      return `<article class="moderation-card"><div><h3>${escapeHtml(product.title)}</h3><p>${escapeHtml(product.description)}</p><div class="moderation-meta">Vendeur : ${escapeHtml(product.seller)} · ${escapeHtml(product.category)} · ${money(product.priceMGA)} · ${(product.media || []).length} fichier(s)</div><div class="review-media-list">${media || '<span class="moderation-meta">Aucun fichier joint.</span>'}</div></div><div class="moderation-actions"><button class="btn-small approve" data-approve="${escapeHtml(product.id)}">Approuver</button><button class="btn-small reject" data-reject="${escapeHtml(product.id)}">Refuser</button></div></article>`;
    }).join("") : '<div class="empty-state">Aucune proposition en attente.</div>';
  }).catch(error => { document.querySelector("#pending-count").textContent = "—"; list.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`; });
}
function getVideoDuration(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => { const duration = Number.isFinite(video.duration) ? Math.round(video.duration) : 0; URL.revokeObjectURL(url); resolve(duration); };
    video.onerror = () => { URL.revokeObjectURL(url); resolve(0); };
    video.src = url;
  });
}
function uploadMime(file) {
  const name = file.name.toLowerCase();
  const byExtension = name.endsWith(".pdf") ? "application/pdf" : name.endsWith(".mp4") ? "video/mp4" : name.endsWith(".webm") ? "video/webm" : "";
  if (!byExtension) throw new Error(`${file.name}: seuls les fichiers PDF, MP4 et WebM sont acceptés.`);
  if (file.type && file.type !== byExtension) throw new Error(`${file.name}: le type MIME ne correspond pas à son extension.`);
  if (file.size <= 0) throw new Error(`${file.name}: le fichier est vide.`);
  return byExtension;
}
function classify(file) {
  return uploadMime(file) === "application/pdf" ? "pdf" : "video";
}
function fileSignature(file) { return `${file.name}\u0000${file.size}\u0000${file.lastModified}\u0000${file.type}`; }
async function multipartRequest(productId, method, body, query = "") {
  const options = {
    method,
    headers: { ...authHeaders(), ...(body instanceof Blob ? { "Content-Type":"application/octet-stream" } : { "Content-Type":"application/json" }) }
  };
  if (method !== "GET") options.body = body instanceof Blob ? body : JSON.stringify(body);
  const response = await fetch(`/api/products/${encodeURIComponent(productId)}/media${query}`, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Erreur transfert (${response.status}).`);
  return payload;
}
async function uploadSellerMedia(productId, file, onProgress, existingUploadId = null) {
  const mimeType = uploadMime(file);
  const started = existingUploadId ? { uploadId: existingUploadId } : await multipartRequest(productId, "POST", { action:"create", filename:file.name, mimeType, totalSize:file.size });
  const uploadId = started.uploadId;
  try {
    const state = await multipartRequest(productId, "GET", null, `?uploadId=${encodeURIComponent(uploadId)}`);
    const uploaded = new Set(state.uploadedParts);
    for (let partNumber = 1; partNumber <= state.partCount; partNumber++) {
      if (uploaded.has(partNumber)) continue;
      const start = (partNumber - 1) * state.partSize;
      const chunk = file.slice(start, Math.min(file.size, start + state.partSize));
      await multipartRequest(productId, "PUT", chunk, `?action=part&uploadId=${encodeURIComponent(uploadId)}&partNumber=${partNumber}`);
      onProgress?.(Math.min(file.size, start + chunk.size), file.size);
    }
    return await multipartRequest(productId, "POST", { action:"complete", uploadId });
  } catch (error) {
    error.uploadId = uploadId;
    throw error;
  }
}

async function collectMedia(files) {
  const result = [];
  for (const file of files) {
    const type = classify(file);
    result.push({ type, name:file.name, bytes:file.size, durationSeconds:type === "video" ? await getVideoDuration(file) : 0, status:"pending" });
  }
  return result;
}

async function connectBscWallet() {
  const status = document.querySelector("#wallet-status");
  const button = document.querySelector("#wallet-connect");
  if (!window.ethereum?.request) { notify("Aucun wallet compatible détecté. Ouvrez le site dans MetaMask ou Trust Wallet."); return; }
  button.disabled = true;
  try {
    const accounts = await window.ethereum.request({ method:"eth_requestAccounts" });
    if (!Array.isArray(accounts) || !accounts[0] || !/^0x[0-9a-fA-F]{40}$/.test(accounts[0])) throw new Error("Adresse wallet invalide.");
    let chainId = await window.ethereum.request({ method:"eth_chainId" });
    if (chainId !== BSC_CHAIN_ID) {
      try { await window.ethereum.request({ method:"wallet_switchEthereumChain", params:[{ chainId:BSC_CHAIN_ID }] }); }
      catch (switchError) {
        if (switchError.code !== 4902) throw switchError;
        await window.ethereum.request({ method:"wallet_addEthereumChain", params:[BSC_CHAIN_PARAMS] });
      }
      chainId = await window.ethereum.request({ method:"eth_chainId" });
    }
    if (chainId !== BSC_CHAIN_ID) throw new Error("Le wallet n'est pas sur BNB Smart Chain.");
    connectedWalletAddress = accounts[0];
    status.textContent = `Connecté · ${accounts[0].slice(0,6)}…${accounts[0].slice(-4)} · BNB Smart Chain`;
    button.textContent = "Effacer";
    updateCheckoutWalletUI();
    notify("Wallet connecté à BNB Smart Chain.");
  } catch (error) {
    if (error.code === 4001) notify("Connexion refusée dans le wallet.");
    else notify(error.message || "Connexion wallet impossible.");
  } finally {
    button.disabled = false;
    updateCheckoutWalletUI();
  }
}
document.querySelector("#wallet-connect").addEventListener("click", () => {
  if (connectedWalletAddress) {
    connectedWalletAddress = null;
    document.querySelector("#wallet-status").textContent = "Adresse effacée de cette page; l’autorisation du wallet reste inchangée.";
    document.querySelector("#wallet-connect").textContent = "Connect Wallet";
    updateCheckoutWalletUI();
    return;
  }
  connectBscWallet();
});
if (window.ethereum?.on) window.ethereum.on("accountsChanged", accounts => {
  connectedWalletAddress = Array.isArray(accounts) && accounts[0] ? accounts[0] : null;
  document.querySelector("#wallet-status").textContent = connectedWalletAddress ? `Connecté · ${connectedWalletAddress.slice(0,6)}…${connectedWalletAddress.slice(-4)}` : "Wallet déconnecté.";
  document.querySelector("#wallet-connect").textContent = connectedWalletAddress ? "Effacer" : "Connect Wallet";
  updateCheckoutWalletUI();
});
if (window.ethereum?.on) window.ethereum.on("chainChanged", chainId => {
  if (chainId !== BSC_CHAIN_ID) { connectedWalletAddress = null; document.querySelector("#wallet-status").textContent = "Le wallet a changé de réseau. Reconnectez-le à BNB Chain."; document.querySelector("#wallet-connect").textContent = "Connect Wallet"; }
  else if (connectedWalletAddress) document.querySelector("#wallet-status").textContent = `Connecté · ${connectedWalletAddress.slice(0,6)}…${connectedWalletAddress.slice(-4)} · BNB Smart Chain`;
  updateCheckoutWalletUI();
});

document.querySelector("#checkout-close").addEventListener("click", () => document.querySelector("#checkout-dialog").close());
document.querySelector("#checkout-connect-wallet").addEventListener("click", () => connectBscWallet());
document.querySelector("#checkout-create").addEventListener("click", createCheckout);
document.querySelector("#checkout-confirm").addEventListener("click", confirmCheckoutPayment);
document.querySelector("#checkout-copy-recipient").addEventListener("click", copyCheckoutRecipient);
document.querySelector("#checkout-transaction-hash").addEventListener("input", updateCheckoutWalletUI);

document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => setView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => setView(button.dataset.go)));
document.querySelector("#browse-button").addEventListener("click", () => document.querySelector("#catalogue-content").scrollIntoView({behavior:"smooth"}));
document.querySelector("#filters").addEventListener("click", event => {
  const button = event.target.closest("[data-category]"); if (!button) return;
  activeCategory = button.dataset.category;
  document.querySelectorAll(".filter-chip").forEach(chip => chip.classList.toggle("active", chip === button));
  clearTimeout(catalogueSearchTimer);
  loadProducts({ reset:true });
});
let catalogueSearchTimer = null;
document.querySelector("#search-input").addEventListener("input", event => {
  query = event.target.value.trim();
  clearTimeout(catalogueSearchTimer);
  catalogueSearchTimer = setTimeout(() => {
    catalogueSearchTimer = null;
    loadProducts({ reset:true });
  }, 250);
});
document.querySelector("#catalogue-pagination").addEventListener("click", event => {
  if (event.target.closest("#retry-load-more")) catalogueNextPageError = null;
  if (event.target.closest("#load-more-products, #retry-load-more")) loadProducts({ reset:false });
});
document.querySelector("#product-grid").addEventListener("click", event => {
  if (event.target.closest("#retry-catalogue")) {
    loadProducts();
    return;
  }
  const button = event.target.closest("[data-buy-product]");
  if (button) openCheckout(button.dataset.buyProduct);
});
document.querySelector("#copy-referral").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(buildReferralUrl(location.origin, member.referralCode)); notify("Lien global copié."); }
  catch { notify("Copie non disponible dans ce navigateur."); }
});
document.querySelector("#media-files").addEventListener("change", async event => {
  if (pendingUploadProductId && [...event.target.files].map(fileSignature).join("\u0001") !== pendingUploadFiles.map(fileSignature).join("\u0001")) {
    event.target.value = "";
    document.querySelector("#seller-message").textContent = "Un transfert est en attente de reprise. Conservez la sélection initiale et renvoyez le formulaire pour terminer ce même dépôt.";
    return;
  }
  let media;
  try { media = await collectMedia([...event.target.files]); }
  catch (error) { event.target.value = ""; document.querySelector("#media-summary").textContent = error.message; return; }
  const stats = getContentStats(media);
  const names = media.map(item => escapeHtml(item.name) + (item.type === "video" ? " · " + formatDuration(item.durationSeconds) : "")).join("<br>");
  document.querySelector("#media-summary").innerHTML = media.length ? names + `<hr><strong>${stats.videos} vidéo(s)</strong> · <strong>${stats.documents} document(s)</strong> · ${formatDuration(stats.durationSeconds)} · ${formatBytes(stats.bytes)}<br><small>Informations calculées depuis les fichiers sélectionnés.</small>` : "Aucun fichier sélectionné.";
});
document.querySelector("#seller-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!idToken || !currentUser) { notify("Connectez-vous avec Google avant de proposer un contenu."); return; }
  if (sellerSubmissionBusy) return;
  const form = event.currentTarget;
  const submitButton = form.querySelector("button[type=submit]");
  const fileInput = document.querySelector("#media-files");
  const selectedFiles = [...fileInput.files];
  const message = document.querySelector("#seller-message");
  const product = (() => {
    const data = new FormData(form);
    return { title:String(data.get("title")).trim(), description:String(data.get("description")).trim(), category:String(data.get("category")), priceMga:Number(data.get("price")) };
  })();
  if (!pendingUploadProductId && (!product.title || product.description.length < 20 || !Number.isSafeInteger(product.priceMga) || product.priceMga < 1000)) {
    notify("Vérifiez les champs du formulaire."); return;
  }
  try {
    selectedFiles.forEach(uploadMime);
    if (pendingUploadProductId && selectedFiles.map(fileSignature).join("\u0001") !== pendingUploadFiles.map(fileSignature).join("\u0001")) {
      throw new Error("Conservez les mêmes fichiers pour reprendre le transfert du dépôt déjà créé.");
    }
  } catch (error) { notify(error.message); return; }

  sellerSubmissionBusy = true;
  submitButton.disabled = true;
  submitButton.textContent = "Enregistrement et transfert…";
  try {
    if (!pendingUploadProductId) {
      const created = await api("/api/products", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(product) });
      if (!created.product?.id) throw new Error("Le serveur n'a pas retourné l'identifiant du dépôt.");
      pendingUploadProductId = created.product.id;
      pendingUploadFiles = selectedFiles;
      uploadedPendingFiles = new Set();
    }
    for (const file of pendingUploadFiles) {
      const signature = fileSignature(file);
      if (uploadedPendingFiles.has(signature)) continue;
      message.textContent = `Transfert de ${file.name}…`;
      const result = await uploadSellerMedia(pendingUploadProductId, file, (sent, total) => {
        message.textContent = `Transfert de ${file.name} : ${formatBytes(sent)} / ${formatBytes(total)}…`;
      }, pendingMultipartIds.get(signature) || null);
      pendingMultipartIds.delete(signature);
      uploadedPendingFiles.add(signature);
    }
    const uploadedCount = uploadedPendingFiles.size;
    form.reset();
    pendingUploadProductId = null;
    pendingUploadFiles = [];
    uploadedPendingFiles = new Set();
    pendingMultipartIds = new Map();
    document.querySelector("#media-summary").textContent = uploadedCount ? `${uploadedCount} fichier(s) transféré(s) dans le stockage privé et soumis à modération.` : "Proposition enregistrée sans fichier joint.";
    message.textContent = "Proposition et fichiers enregistrés. Le contenu attend la vérification de l'équipe.";
    renderModeration();
    notify("Proposition et transferts terminés.");
  } catch (error) {
    if (error.uploadId && pendingUploadFiles.length) {
      const failedFile = pendingUploadFiles.find(file => !uploadedPendingFiles.has(fileSignature(file)));
      if (failedFile) pendingMultipartIds.set(fileSignature(failedFile), error.uploadId);
    }
    if (pendingUploadProductId) {
      message.textContent = `Dépôt ${pendingUploadProductId} créé. ${uploadedPendingFiles.size}/${pendingUploadFiles.length} fichier(s) transféré(s). Erreur : ${error.message} Renvoyez le formulaire sans modifier les fichiers pour reprendre sans créer un doublon.`;
    } else {
      message.textContent = error.message;
    }
    notify(error.message);
  } finally {
    sellerSubmissionBusy = false;
    submitButton.disabled = !currentUser;
    submitButton.innerHTML = 'Envoyer pour modération <span>→</span>';
  }
});

let activePreviewUrl = null;
async function previewModerationMedia(button) {
  const mediaId = button.dataset.mediaId;
  const mimeType = button.dataset.mediaType;
  if (!mediaId || !["application/pdf", "video/mp4", "video/webm"].includes(mimeType)) return;
  button.disabled = true;
  try {
    const response = await fetch(`/api/admin/media/${encodeURIComponent(mediaId)}`, { headers: authHeaders() });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || `Lecture refusée (${response.status}).`);
    }
    const blob = await response.blob();
    if (blob.type !== mimeType) throw new Error("Le type du fichier reçu ne correspond pas aux métadonnées.");
    closeMediaPreview();
    activePreviewUrl = URL.createObjectURL(blob);
    const dialog = document.querySelector("#media-preview-dialog");
    const content = dialog.querySelector(".media-preview-content");
    content.replaceChildren();
    if (mimeType === "application/pdf") {
      const frame = document.createElement("iframe");
      frame.src = activePreviewUrl; frame.title = "Aperçu PDF sécurisé";
      content.append(frame);
    } else {
      const video = document.createElement("video");
      video.src = activePreviewUrl; video.controls = true; video.playsInline = true;
      content.append(video);
    }
    dialog.showModal();
  } catch (error) { notify(error.message); }
  finally { button.disabled = false; }
}
function closeMediaPreview() {
  const dialog = document.querySelector("#media-preview-dialog");
  if (dialog.open) dialog.close();
  dialog.querySelector(".media-preview-content").replaceChildren();
  if (activePreviewUrl) URL.revokeObjectURL(activePreviewUrl);
  activePreviewUrl = null;
}

async function openPurchasedMedia(button, download = false) {
  const purchaseId = button.dataset.purchase;
  const mediaId = button.dataset.media;
  if (!purchaseId || !mediaId) return;
  button.disabled = true;
  try {
    const url = `/api/purchases/${encodeURIComponent(purchaseId)}/media/${encodeURIComponent(mediaId)}${download ? "?download=1" : ""}`;
    const response = await fetch(url, { headers: authHeaders() });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || `Accès refusé (${response.status}).`);
    }
    const blob = await response.blob();
    const filename = button.dataset.filename || "contenu";
    if (download) {
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      notify("Téléchargement préparé.");
      return;
    }
    const mimeType = button.dataset.mime;
    if (!["application/pdf", "video/mp4", "video/webm"].includes(mimeType) || blob.type !== mimeType) throw new Error("Format de fichier non autorisé.");
    closeMediaPreview();
    activePreviewUrl = URL.createObjectURL(blob);
    const dialog = document.querySelector("#media-preview-dialog");
    dialog.querySelector("#media-preview-title").textContent = filename;
    const content = dialog.querySelector(".media-preview-content");
    content.replaceChildren();
    if (mimeType === "application/pdf") {
      const frame = document.createElement("iframe"); frame.src = activePreviewUrl; frame.title = filename; content.append(frame);
    } else {
      const video = document.createElement("video"); video.src = activePreviewUrl; video.controls = true; video.playsInline = true; content.append(video);
    }
    dialog.showModal();
  } catch (error) { notify(error.message); }
  finally { button.disabled = false; }
}

document.querySelector("#purchased-list").addEventListener("click", async event => {
  const view = event.target.closest(".purchased-view");
  const download = event.target.closest(".purchased-download");
  if (view) await openPurchasedMedia(view, false);
  else if (download) await openPurchasedMedia(download, true);
});
document.querySelector("#refresh-purchases").addEventListener("click", renderSpace);
document.querySelector("#purchased-list").addEventListener("click", event => {
  if (event.target.closest("#retry-purchases")) renderSpace();
});

document.querySelector("#media-preview-close").addEventListener("click", closeMediaPreview);
document.querySelector("#media-preview-dialog").addEventListener("click", event => {
  if (event.target === event.currentTarget) closeMediaPreview();
});
document.querySelector("#media-preview-dialog").addEventListener("close", () => {
  if (activePreviewUrl) URL.revokeObjectURL(activePreviewUrl);
  activePreviewUrl = null;
});

document.querySelector("#moderation-list").addEventListener("click", async event => {
  const preview = event.target.closest("[data-media-id]");
  if (preview) { await previewModerationMedia(preview); return; }
  const approve = event.target.closest("[data-approve]");
  const reject = event.target.closest("[data-reject]");
  const button = approve || reject;
  if (!button) return;
  const reason = reject ? window.prompt("Motif obligatoire du refus (5 à 1000 caractères) :") : "";
  if (reject && (!reason || reason.trim().length < 5)) { notify("Refus annulé : motif requis."); return; }
  try {
    await api("/api/admin/moderation", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ productId:button.dataset.approve || button.dataset.reject, decision:approve ? "approved" : "rejected", reason:reason || "" }) });
    renderModeration(); notify(approve ? "Contenu approuvé." : "Contenu refusé.");
  } catch (error) { notify(error.message); }
});
document.querySelector("#profile-button").addEventListener("click", () => notify(currentUser ? `Connecté : ${currentUser.displayName}` : "Connectez-vous avec Google."));

loadProducts();
renderSpace();
renderEligibility();
renderModeration();
updateAuthUI();
initializeGoogleSignIn();

// Exemple de calcul vérifiable : les frais prestataire restent séparés de la base des commissions.
window.marketplaceDemo = { computeCommissionSplit };
