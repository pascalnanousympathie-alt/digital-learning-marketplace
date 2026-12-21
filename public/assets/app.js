import { mountConsent } from "./seller-media-consent.js";
import { bindPageNavigation } from "./page-navigation.js?v=20261215-navigation-v1";
import { getContentStats, formatBytes, formatDuration, formatWalletUnits, computeCommissionSplit, isPublicProduct, canAttemptMediaApproval, buildReferralUrl, normalizeCatalogueItem, tokenUnitsFromDisplay, encodeErc20TransferData, validateSellerFileSelection, sellerDepositLabel } from "./domain.js?v=20261221-inspection-v1";

const member = { name:"", referralCode:"" };
let idToken = null;
let currentUser = null;
let catalogueProducts = [];
let catalogueSource = "unavailable";
let catalogueOffset = 0;
let catalogueHasMore = false;
let catalogueLoading = false;
let catalogueServerRefinements = false;
let catalogueRequestId = 0;
let catalogueSearchTimer = null;
let activeCategory = "Tous";
let query = "";
let pendingUploadProductId = null;
let pendingUploadFiles = [];
let pendingCoverFile = null;
let selectedCoverPreviewUrl = null;
let uploadedPendingFiles = new Set();
let pendingMultipartIds = new Map();
let pendingMultipartMediaIds = new Map();
let sellerSubmissionBusy = false;
let sellerRecovery = null;
let sellerProposalAttempt = null;
let sellerDepositRequestId = 0;
let sellerDepositNextOffset = null;
let sellerSelectionRevision = 0;
let loginTurnstileWidgetId = null;
let sellerTurnstileWidgetId = null;
let loginTurnstileToken = "";
let sellerTurnstileToken = "";
let pendingGoogleCredential = null;
let loginExchangeInFlight = false;
let loginTurnstileRetries = 0;
let turnstileSiteKey = "";
let turnstilePollActive = false;
let connectedWalletAddress = null;
let activeProduct = null;
let checkoutState = null;
let papiCheckoutState = null;
let papiSandboxPaymentsEnabled = false;
let consentDecisionsEnabled = false;
let verifiedMultipartResumeEnabled = false;
let productCoversEnabled = false;
let sellerSubmissionPlanEnabled = false;
let sellerWorkspaceEnabled = false;
let candidateMetadataOnly = false;
let sellerWorkspaceOwner = null;
let sellerWorkspaceRequestId = 0;
let sellerServerDraft = null;
let sellerDraftLoaded = false;
let sellerEditingDraft = null;
let bscCheckoutEnabled = false;
const checkoutStatesByProduct = new Map();
const papiCheckoutStatesByProduct = new Map();
const pendingCheckoutStatesByPurchase = new Map();
let productDetailRequestId = 0;
const checkoutIdempotencyKeys = new Map();
const papiCheckoutIdempotencyKeys = new Map();
const referralCodeFromUrl = new URLSearchParams(location.search).get("ref") || "";
const BSC_CHAIN_ID = "0x38";
const BSC_USDT_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const BSC_CHAIN_PARAMS = { chainId:BSC_CHAIN_ID, chainName:"BNB Smart Chain", nativeCurrency:{name:"BNB",symbol:"BNB",decimals:18}, rpcUrls:["https://bsc-dataseed.bnbchain.org"], blockExplorerUrls:["https://bscscan.com"] };

function authHeaders() { return idToken ? { Authorization: `Bearer ${idToken}` } : {}; }
function endPageSession() {
  if (!currentUser) return;
  idToken = currentUser = pendingGoogleCredential = null;
  member.name = member.referralCode = loginTurnstileToken = sellerTurnstileToken = "";
  // Discard private views, pending callbacks and temporary object URLs together.
  location.reload();
}
async function api(path, options = {}) {
  const session = currentUser;
  const response = await fetch(path, { ...options, headers: { ...authHeaders(), ...(options.headers || {}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && session && session === currentUser && !options.headers?.Authorization) {
      endPageSession();
    }
    const error = new Error(payload.error || `Erreur serveur (${response.status}).`);
    error.status = response.status;
    if (response.status === 409 && (path === "/api/papi/checkout" || path.startsWith("/api/papi/status?")) &&
        ["refunded", "chargeback"].includes(payload.status) && typeof payload.purchaseId === "string") {
      error.papiTerminalStatus = payload.status;
      error.papiPurchaseId = payload.purchaseId;
    }
    throw error;
  }
  return payload;
}
function updateAuthUI() {
  const status = document.querySelector("#auth-status");
  const profile = document.querySelector("#profile-button");
  const googleSignIn = document.querySelector("#google-signin");
  status.textContent = currentUser ? "CONNECTÉ" : "NON CONNECTÉ";
  profile.textContent = currentUser ? (currentUser.displayName || "M").trim().slice(0,1).toUpperCase() : "?";
  profile.title = currentUser ? currentUser.displayName : "Profil non connecté";
  profile.setAttribute?.("aria-label", currentUser ? "Profil : " + (currentUser.displayName || "Membre") : "Profil non connecté");
  const canModerate = ["moderator", "admin"].includes(currentUser?.role);
  document.querySelectorAll?.("[data-team-nav]").forEach(node => { node.hidden = !canModerate; });
  document.querySelectorAll?.("[data-admin-nav]").forEach(node => { node.hidden = currentUser?.role !== "admin"; });
  if (googleSignIn) googleSignIn.hidden = Boolean(currentUser);
  const loginChallenge = document.querySelector("#turnstile-login");
  if (loginChallenge) loginChallenge.hidden = Boolean(currentUser);
  const authEntry = document.querySelector("#auth-entry");
  if (authEntry) authEntry.hidden = Boolean(currentUser);
  const aiPanel = document.querySelector("#ai-router-panel");
  if (aiPanel) aiPanel.hidden = currentUser?.role !== "admin";
  const operationsPanel = document.querySelector("#operations-agent-panel");
  if (operationsPanel) operationsPanel.hidden = currentUser?.role !== "admin";
}
// Persistent, non-sensitive progress, independent of transient toasts.
function setLoginProgress(message) {
  const node=document.querySelector("#login-progress");
  if(node)node.textContent=message;
}
function resetLoginTurnstile() {
  loginTurnstileToken = "";
  if (loginTurnstileWidgetId !== null) window.turnstile?.reset(loginTurnstileWidgetId);
}
async function completePendingGoogleSignIn() {
  if (currentUser || loginExchangeInFlight || !pendingGoogleCredential || !loginTurnstileToken) return;
  loginExchangeInFlight = true;
  setLoginProgress("Vérification du compte par le serveur…");
  const credential = pendingGoogleCredential;
  const turnstileToken = loginTurnstileToken;
  loginTurnstileToken = "";
  try {
    const result = await api("/api/me", { headers: {
      Authorization: `Bearer ${credential}`, "X-Turnstile-Token": turnstileToken
    } });
    if(!result.user || typeof result.user.id!=="string" || !result.user.id)
      throw new Error("Réponse de connexion invalide.");
    currentUser = result.user;
    idToken = credential;
    pendingGoogleCredential = null;
    loginTurnstileRetries = 0;
    loginTurnstileToken = "";
    member.name = currentUser.displayName || "Membre";
    member.referralCode = currentUser.referralCode || "";
    updateAuthUI(); renderEligibility(); renderSpace();
    if (document.querySelector("#view-vendeur")?.classList.contains("active")) renderSellerDeposits();
    setLoginProgress("Connexion confirmée par Académie Numérique.");
    notify("Connexion réussie.");
  } catch (error) {
    idToken = null; currentUser = null;
    // /api/me returns 403 only for an invalid/expired one-time Turnstile token.
    // Retain the Google credential in memory for one fresh challenge, never an unbounded retry.
    if (error.status === 403 && loginTurnstileRetries === 0) {
      loginTurnstileRetries = 1;
      setLoginProgress("Compte Google reçu. Renouvelez la vérification anti-robot.");
      notify("La vérification anti-robot a expiré ou a été refusée. Validez la nouvelle vérification pour terminer la connexion.");
    } else {
      pendingGoogleCredential = null;
      loginTurnstileRetries = 0;
      const message = error.status === 401
        ? "Identité Google non validée. Recommencez la connexion Google."
        : error.status === 403
        ? "Vérification anti-robot refusée. Recommencez la connexion."
        : error.status === 503
        ? "Service de connexion temporairement indisponible. Réessayez plus tard."
        : "Connexion non confirmée par le serveur. Réessayez.";
      setLoginProgress(message);
      notify(message);
    }
    updateAuthUI();
  } finally {
    loginExchangeInFlight = false;
    if (!currentUser) resetLoginTurnstile();
  }
}
function renderTurnstileWidgets() {
  if (!turnstileSiteKey || turnstilePollActive) return;
  turnstilePollActive = true;
  let attempts = 0;
  const tryRender = () => {
    if (!window.turnstile) {
      if (attempts++ < 60) setTimeout(tryRender, 150);
      else {
        turnstilePollActive = false;
        setLoginProgress("Service anti-robot indisponible. Rechargez la page.");
        notify("Le service de vérification anti-robot ne répond pas. La connexion et les dépôts restent protégés.");
      }
      return;
    }
    if (loginTurnstileWidgetId === null && document.querySelector("#turnstile-login")) {
      loginTurnstileWidgetId = window.turnstile.render("#turnstile-login", {
        sitekey: turnstileSiteKey, action:"login",
        size: window.matchMedia?.("(max-width: 380px)")?.matches ? "compact" : "normal",
        callback: token => {
          if (currentUser) return;
          loginTurnstileToken = typeof token === "string" ? token : "";
          if(loginTurnstileToken&&!pendingGoogleCredential&&!loginExchangeInFlight)
            setLoginProgress("Vérification anti-robot reçue. Sélectionnez votre compte Google.");
          return completePendingGoogleSignIn();
        },
        "expired-callback": () => {
          loginTurnstileToken = "";
          if(!currentUser&&!loginExchangeInFlight)
            setLoginProgress("Vérification anti-robot expirée. Terminez la nouvelle vérification.");
        },
        "error-callback": () => {
          loginTurnstileToken = "";
          if(!currentUser&&!loginExchangeInFlight)
            setLoginProgress("Vérification anti-robot indisponible ou refusée. Réessayez.");
        }
      });
    }
    const sellerView = document.querySelector("#view-vendeur");
    if (!candidateMetadataOnly && sellerTurnstileWidgetId === null && sellerView?.classList.contains("active")) {
      sellerTurnstileWidgetId = window.turnstile.render("#turnstile-seller", {
        sitekey: turnstileSiteKey, action:"seller_submission",
        size: window.matchMedia?.("(max-width: 980px)")?.matches ? "compact" : "normal",
        callback: token => { sellerTurnstileToken = token; },
        "expired-callback": () => { sellerTurnstileToken = ""; },
        "error-callback": () => { sellerTurnstileToken = ""; }
      });
    }
    turnstilePollActive = false;
  };
  tryRender();
}

async function initializeGoogleSignIn() {
  const target = document.querySelector("#google-signin");
  let clientId = "";
  try {
    const response = await fetch("/api/config", { headers: { Accept:"application/json" } });
    const config = await response.json().catch(() => ({}));
    if (response.ok && typeof config.googleClientId === "string") clientId = config.googleClientId;
    if (response.ok && typeof config.turnstileSiteKey === "string") turnstileSiteKey = config.turnstileSiteKey;
    if (response.ok && typeof config.papiSandboxPaymentsEnabled === "boolean") papiSandboxPaymentsEnabled = config.papiSandboxPaymentsEnabled;
    if (response.ok && typeof config.bscCheckoutEnabled === "boolean") bscCheckoutEnabled = config.bscCheckoutEnabled;
    if (response.ok && config.verifiedMultipartResumeEnabled === true) verifiedMultipartResumeEnabled = true;
    productCoversEnabled = response.ok && config.productCoversEnabled === true && verifiedMultipartResumeEnabled;
    sellerSubmissionPlanEnabled = response.ok && config.sellerSubmissionPlanEnabled === true && verifiedMultipartResumeEnabled;
    sellerWorkspaceEnabled = response.ok && config.sellerWorkspaceEnabled === true;
    candidateMetadataOnly = response.ok && config.candidateMetadataOnly === true;
    consentDecisionsEnabled = sellerWorkspaceEnabled && !candidateMetadataOnly && config.mediaConsentDecisionsEnabled === true;
    if(candidateMetadataOnly){
      updateSellerFormLock();
      renderCandidateSpace();
    }
    const workspace = document.querySelector("#seller-workspace");
    if(workspace)workspace.hidden=!sellerWorkspaceEnabled;
    const draftSave = document.querySelector("#seller-draft-save");
    if(draftSave)draftSave.hidden=!sellerWorkspaceEnabled;
    const coverField = document.querySelector("#seller-cover-field");
    if (coverField) coverField.hidden = !productCoversEnabled;
  } catch {
    // Keep authentication unavailable rather than guessing or using a stale client ID.
  }
  if (!turnstileSiteKey) {
    setLoginProgress("Configuration anti-robot indisponible.");
    target.textContent = "Vérification anti-robot à configurer";
    return;
  }
  renderTurnstileWidgets();
  if (!clientId) {
    setLoginProgress("Configuration Google indisponible.");
    target.textContent = "OAuth à configurer";
    return;
  }
  let googleWaitAttempts=0;
  const waitForGoogle = () => {
    if (!window.google?.accounts?.id) {
      if(googleWaitAttempts++<60)return setTimeout(waitForGoogle,150);
      setLoginProgress("Service Google indisponible. Rechargez la page.");
      return;
    }
    google.accounts.id.initialize({ client_id: clientId, callback: async ({ credential }) => {
      if (currentUser || loginExchangeInFlight) return;
      if (typeof credential !== "string" || !credential) {
        pendingGoogleCredential = null;
        loginTurnstileRetries = 0;
        setLoginProgress("Google n’a pas confirmé votre identité. Réessayez.");
        notify("La connexion Google n'a pas fourni de jeton valide. Réessayez.");
        return;
      }
      if (pendingGoogleCredential !== credential) {
        pendingGoogleCredential = credential;
        loginTurnstileRetries = 0;
      }
      if (!loginTurnstileToken) {
        resetLoginTurnstile();
        setLoginProgress("Compte Google reçu. Terminez la vérification anti-robot.");
        notify("Connexion Google reçue. Terminez la vérification anti-robot pour continuer.");
        return;
      }
      await completePendingGoogleSignIn();
    } });
    google.accounts.id.renderButton(target, { theme:"outline", size:"medium", text:"signin_with", shape:"pill" });
  };
  waitForGoogle();
}
function money(value) { return new Intl.NumberFormat("fr-FR").format(value) + " Ar"; }
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
}
function allProducts() { return catalogueProducts.filter(isPublicProduct); }
function notify(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message; toast.classList.add("show");
  clearTimeout(notify.timer); notify.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function scrollBehavior() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth";
}
function setView(name) {
  if (!["catalogue","espace","vendeur","moderation"].includes(name)) return false;
  if (name === "moderation" && (typeof currentUser === "undefined" || !["admin","moderator"].includes(currentUser?.role))) return false;
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === "view-" + name));
  document.querySelectorAll(".nav-link").forEach(button => {
    const active = button.dataset.view === name;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (name === "moderation") renderModeration();
  if (name === "espace") renderSpace();
  if (name === "vendeur") {
    renderEligibility();
    renderSellerDeposits();
    renderTurnstileWidgets();
  }
  window.scrollTo({top:0,behavior:scrollBehavior()});
  return true;
}
function navigateShortcut(button) {
  const viewName = button.dataset.go;
  if (!["catalogue", "espace", "vendeur", "moderation"].includes(viewName)) return;
  if (!setView(viewName)) return;
  const sectionId = (button.dataset.section || "").replace(/^#/, "");
  if (!/^[a-z][a-z0-9-]*$/.test(sectionId)) return;
  const view = document.querySelector("#view-" + viewName);
  const section = document.querySelector("#" + sectionId);
  if (!section || !view?.contains(section) || section.hidden || section.closest("[hidden]")) return;
  if (viewName === "catalogue") document.documentElement?.setAttribute?.("data-page", sectionId);
  section.setAttribute("tabindex", "-1");
  section.focus({ preventScroll: true });
  section.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}
function cataloguePreferences() {
  const format = document.querySelector("#format-filter")?.value || "all";
  const budgetRaw = document.querySelector("#budget-filter")?.value || "";
  const sort = document.querySelector("#catalogue-sort")?.value || "default";
  const duration = document.querySelector("#duration-filter")?.value || "all";
  const budget = budgetRaw !== "" && Number.isSafeInteger(Number(budgetRaw)) && Number(budgetRaw) >= 0 && Number(budgetRaw) <= 100000000 ? Number(budgetRaw) : null;
  return { format, budget, sort, duration };
}
function refineLoadedProducts(products, { format = "all", budget = null, sort = "default", duration = "all" } = {}) {
  const filtered = products.filter(product => {
    const stats = product.stats || getContentStats(product.media);
    if (format === "video" && !(stats.videos > 0)) return false;
    if (format === "documents" && !(stats.documents > 0)) return false;
    if (format === "mixed" && !(stats.videos > 0 && stats.documents > 0)) return false;
    const seconds=Number(stats.durationSeconds)||0;
    if(duration!=="all"&&(!(stats.videos>0)||seconds<=0))return false;
    if(duration==="short"&&seconds>1800)return false;
    if(duration==="medium"&&(seconds<=1800||seconds>7200))return false;
    if(duration==="long"&&seconds<=7200)return false;
    return budget === null || product.price <= budget;
  });
  if (sort === "price-asc") filtered.sort((a,b) => a.price - b.price);
  if (sort === "price-desc") filtered.sort((a,b) => b.price - a.price);
  if (sort === "title") filtered.sort((a,b) => a.title.localeCompare(b.title,"fr"));
  return filtered;
}
function productCoverMarkup(product, className) {
  if ((product?.hasCover !== true && product?.hasCover !== 1) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(product.id||"")) return "";
  return '<img class="'+className+'" src="/api/products/'+encodeURIComponent(product.id)+'/cover" alt="" loading="lazy" decoding="async">';
}
function renderProducts() {
  const prefs = cataloguePreferences();
  const filtered = prefs.format !== "all" || prefs.budget !== null || prefs.duration !== "all";
  const refined = filtered || prefs.sort !== "default";
  const searchActive = Boolean(query || activeCategory !== "Tous" || filtered);
  const serverRefined = typeof catalogueServerRefinements !== "undefined" && catalogueServerRefinements;
  const publicProducts = allProducts().filter(isPublicProduct).filter(product => {
    const categoryMatch = activeCategory === "Tous" || product.category === activeCategory;
    const haystack = (product.title + " " + product.description + " " + product.seller).toLowerCase();
    return categoryMatch && haystack.includes(query.toLowerCase());
  });
  const products=serverRefined?publicProducts:refineLoadedProducts(publicProducts,prefs);
  const scope=document.querySelector("#catalogue-refinement-note");
  if(scope)scope.textContent=serverRefined?"Les filtres sont appliqués à tout le catalogue approuvé avant la pagination.":"Filtres locaux : seules les formations déjà chargées sont prises en compte.";
  document.querySelector("#result-count").textContent = products.length + (products.length > 1 ? " contenus" : " contenu") + (catalogueSource === "api" ? " · Catalogue en ligne" : " · Catalogue indisponible") + (refined ? (serverRefined?" · Résultats filtrés":" · Résultats chargés") : "");
  const reset = document.querySelector("#catalogue-reset");
  if (reset) reset.hidden = !(searchActive || refined);
  const retry = document.querySelector("#catalogue-retry");
  if (retry) retry.hidden = catalogueSource !== "unavailable";
  document.querySelector("#catalogue-load-more").hidden = catalogueSource !== "api" || !catalogueHasMore;
  document.querySelector("#catalogue-load-more").disabled = catalogueLoading;
  const categoryArt = new Map([["Business","business"],["Design","design"],["Développement","development"],["Numérique","digital"]]);
  document.querySelector("#product-grid").innerHTML = products.length ? products.map(product => {
    const stats = product.stats || getContentStats(product.media);
    const artwork = categoryArt
      .get(product.category) || (stats.videos ? "video" : "books");
    return `<article class="product-card" data-art="${artwork}">
      <div class="product-cover ${escapeHtml(product.cover || "cover-2")}"><span class="cover-icon">${escapeHtml(product.icon || "✦")}</span>${productCoverMarkup(product,"product-cover-photo")}<span class="cover-category">${escapeHtml(product.category)}</span></div>
      <div class="card-body"><div class="card-meta"><span>PAR ${escapeHtml(product.seller)}</span><span>${product.rating ? "★ " + escapeHtml(product.rating) : "Sans avis"}</span></div>
        <h3>${escapeHtml(product.title)}</h3><p class="product-desc">${escapeHtml(product.description)}</p>
        <div class="content-stats"><span>▶ ${stats.videos} vidéos</span><span>▤ ${stats.documents} documents</span><span>◷ ${formatDuration(stats.durationSeconds)}</span><span>↓ ${formatBytes(stats.bytes)}</span></div>
        <div class="card-bottom"><div class="price">${money(product.price)} <small>/ accès</small></div><button class="card-link" data-product="${escapeHtml(product.id)}" aria-label="Découvrir ${escapeHtml(product.title)}">Découvrir →</button></div>
      </div></article>`;
  }).join("") : `<div class="empty-state catalogue-empty"><span class="empty-mark" aria-hidden="true">${catalogueSource === "unavailable" ? "↻" : "✦"}</span><div><h3>${catalogueSource === "unavailable" ? "Catalogue temporairement indisponible" : searchActive ? "Aucun résultat pour cette recherche" : "Le catalogue prend forme"}</h3><p>${catalogueSource === "unavailable" ? "Réessayez dans quelques instants pour découvrir les contenus disponibles." : searchActive ? "Modifiez les filtres, le mot-clé ou chargez d’autres contenus si disponibles." : "Les premières formations et ressources apparaîtront ici après leur validation. Revenez découvrir la sélection."}</p></div></div>`;
}
async function openProductDetail(product) {
  const requestId = ++productDetailRequestId;
  if (activeProduct?.id !== product.id) {
    checkoutState = checkoutStatesByProduct.get(product.id) || null;
    papiCheckoutState = papiCheckoutStatesByProduct.get(product.id) || null;
  }
  activeProduct = product;
  const dialog = document.querySelector("#product-detail-dialog");
  const content = dialog.querySelector(".product-detail-content");
  const title = dialog.querySelector("#product-detail-title");
  title.textContent = product.title || "Détail du contenu";
  content.innerHTML = '<div class="empty-state">Chargement de la fiche produit…</div>';
  if (!dialog.open) dialog.showModal();

  try {
    let detail = product;
    if (product.source === "api") {
      const response = await fetch("/api/products/" + encodeURIComponent(product.id), { headers: { Accept:"application/json" } });
      const payload = await response.json().catch(() => ({}));
      if (requestId !== productDetailRequestId) return;
      if (!response.ok || !payload.product) throw new Error(payload.error || "Fiche produit indisponible.");
      detail = payload.product;
    }
    if (requestId !== productDetailRequestId) return;
    const media = Array.isArray(detail.media) ? detail.media : [];
    const stats = detail.stats || getContentStats(media.map(file => ({ type:file.type, durationSeconds:file.durationSeconds, bytes:file.byteSize ?? file.bytes ?? 0 })));
    const formatLabel = stats.videos > 0 && stats.documents > 0 ? "Formation & ressources"
      : stats.videos > 0 ? "Formation vidéo" : stats.documents > 0 ? "Documents & e-books" : "Ressource numérique";
    const formatIcon = stats.videos > 0 ? "▶" : "▤";
    const mediaList = media.length ? media.map((file, index) =>
      '<li><span class="detail-file-index" aria-hidden="true">' + String(index + 1).padStart(2, "0") +
      '</span><div class="detail-file-copy"><strong>' + escapeHtml(file.filename || "Fichier") + '</strong><small>' + formatBytes(file.byteSize ?? file.bytes ?? 0) +
      (file.durationSeconds ? " · " + formatDuration(file.durationSeconds) : "") + '</small></div><span class="detail-file-type">' +
      escapeHtml(file.type === "video" ? "Vidéo" : file.type === "pdf" ? "PDF" : file.type === "ebook" ? "E-book" : "Document") + '</span></li>'
    ).join("") : '<li class="detail-empty">Aucun fichier publié n’est actuellement listé pour ce contenu.</li>';
    const paymentActions = [];
    if (papiSandboxPaymentsEnabled && ["api","resume"].includes(product.source)) {
      paymentActions.push(`
        <div class="papi-sandbox-actions">
          <label for="papi-provider">Moyen de paiement sandbox</label>
          <select id="papi-provider">
            <option value="MVOLA">MVola</option>
            <option value="ORANGE_MONEY">Orange Money</option>
            <option value="AIRTEL_MONEY">Airtel Money</option>
            <option value="BRED">Carte bancaire (BRED)</option>
          </select>
          <button id="product-detail-papi-checkout" class="btn btn-primary" type="button">Continuer vers le paiement sécurisé</button>
          <small>Environnement sandbox uniquement · aucun paiement réel.</small>
        </div>`);
    }
    if (bscCheckoutEnabled && ["api","resume"].includes(product.source)) {
      paymentActions.push('<button id="product-detail-checkout" class="btn btn-primary" type="button">Préparer le paiement BNB</button>');
    }
    if (!paymentActions.length) {
      paymentActions.push('<small class="payment-unavailable">Aucun moyen de paiement n’est activé sur cet environnement de prévisualisation.</small>');
    }
    content.innerHTML = `
      <div class="product-detail-overview"><div class="detail-format-art" aria-hidden="true"><span>${formatIcon}</span><i></i><i></i>${productCoverMarkup(detail,"detail-cover-photo")}</div><div>
        <span class="detail-format-tag">${formatLabel}</span>
        <div class="product-detail-meta"><span>${escapeHtml(detail.category || product.category)}</span><span>Par ${escapeHtml(detail.seller || product.seller)}</span></div>
        <p class="product-detail-description">${escapeHtml(detail.description || "Aucune description supplémentaire.")}</p>
      </div></div>
      <dl class="product-detail-stats"><div><dt>Vidéos</dt><dd>${stats.videos}</dd></div><div><dt>Documents</dt><dd>${stats.documents}</dd></div><div><dt>Durée totale</dt><dd>${formatDuration(stats.durationSeconds)}</dd></div><div><dt>Taille totale</dt><dd>${formatBytes(stats.bytes)}</dd></div></dl>
      <div class="detail-section-heading"><h3>Ce contenu comprend</h3><small>Métadonnées des fichiers publiés</small></div><ul class="product-detail-files">${mediaList}</ul>
      <div class="product-detail-purchase">
        <div><small>Prix d’accès</small><strong>${money(detail.priceMga ?? detail.price)}</strong></div>
        <div class="product-payment-methods">${paymentActions.join("")}</div>
      </div>
      <div id="product-detail-checkout-panel"></div>
      <p class="product-detail-notice">Après confirmation du paiement, les fichiers autorisés sont accessibles depuis votre bibliothèque. Un retour depuis la page du prestataire ne suffit pas à débloquer le contenu.</p>
    `;
    const papiProviderSelect = content.querySelector("#papi-provider");
    if (papiProviderSelect && papiCheckoutState?.productId === product.id &&
        Object.hasOwn(PAPI_PROVIDER_LABELS, papiCheckoutState.provider)) {
      papiProviderSelect.value = papiCheckoutState.provider;
    }
    renderProductCheckoutPanel();
  } catch (error) {
    if (requestId !== productDetailRequestId) return;
    content.innerHTML = '<div class="empty-state">' + escapeHtml(error.message) + '</div>';
  }
}

function renderProductCheckoutPanel() {
  const panel = document.querySelector("#product-detail-checkout-panel");
  if (!panel) return;
  if (papiCheckoutState) {
    const state = papiCheckoutState;
    if (["refunded", "chargeback"].includes(state.status)) {
      panel.innerHTML = '<div class="checkout-state"><strong>' +
        (state.status === "refunded" ? "Achat remboursé" : "Paiement contesté") +
        '</strong><small>Accès à ce contenu révoqué. Aucun lien de paiement actif pour cette commande.</small></div>';
      return;
    }
    if (state.status === "paid") {
      panel.innerHTML = '<div class="checkout-state checkout-paid"><strong>Paiement sandbox confirmé</strong><button id="product-detail-library" class="btn-small" type="button">Voir ma bibliothèque</button><button id="product-detail-papi-status" class="btn-small" type="button">Actualiser le statut</button></div>';
      return;
    }
    const expires = state.expiresAt ? new Date(state.expiresAt).toLocaleString("fr-FR") : "—";
    panel.innerHTML = `
      <div class="checkout-state">
        <strong>Paiement via Papi · sandbox</strong>
        <div><span>Moyen choisi</span><b>${escapeHtml(state.providerLabel || state.provider || "")}</b></div>
        <div><span>Montant</span><b>${money(state.amountMGA)} MGA</b></div>
        <div><span>Expiration du lien</span><small>${escapeHtml(expires)}</small></div>
        ${state.paymentLink
          ? `<a class="btn btn-primary papi-payment-link" href="${escapeHtml(state.paymentLink)}" target="_blank" rel="noopener noreferrer">Ouvrir la page de paiement sécurisée</a>`
          : '<small>Le lien de paiement est en cours de vérification par le serveur.</small>'}
        <button id="product-detail-papi-status" class="btn-small" type="button">Vérifier le statut</button>
        <small>${escapeHtml(state.message || "Le contenu reste verrouillé jusqu’à confirmation du callback signé.")}</small>
      </div>`;
    return;
  }
  if (!checkoutState) { panel.innerHTML = ""; return; }
  const quote = checkoutState.quote;
  if (checkoutState.phase === "paid") {
    panel.innerHTML = '<div class="checkout-state checkout-paid"><strong>Paiement confirmé · contenu débloqué</strong><button id="product-detail-library" class="btn-small" type="button">Voir ma bibliothèque</button></div>';
    return;
  }
  if (checkoutState.transactionHash) {
    const confirmations = Number(checkoutState.confirmations || 0);
    panel.innerHTML = `
      <div class="checkout-state">
        <strong>Transaction envoyée sur BNB Smart Chain</strong>
        <code>${escapeHtml(checkoutState.transactionHash)}</code>
        <small>${confirmations ? confirmations + " / 12 confirmations" : "En attente de vérification des confirmations"}</small>
        <button id="product-detail-confirm" class="btn-small" type="button">${confirmations ? "Vérifier à nouveau" : "Vérifier le paiement"}</button>
      </div>`;
    return;
  }
  if (quote.expiresAt && Date.parse(quote.expiresAt) <= Date.now()) {
    panel.innerHTML = '<div class="checkout-state"><strong>Cotation expirée</strong><small>Aucun nouveau transfert ne sera lancé avec cette cotation.</small><button id="product-detail-renew-quote" class="btn-small" type="button">Préparer un nouveau devis</button></div>';
    return;
  }
  panel.innerHTML = `
    <div class="checkout-state">
      <strong>Devis BNB Smart Chain</strong>
      <div><span>Montant exact</span><b>${escapeHtml(quote.amountUSDT)} BSC-USD</b></div>
      <div><span>Adresse de réception</span><code>${escapeHtml(quote.recipient)}</code></div>
      <div><span>Contrat BEP-20</span><code>${escapeHtml(quote.tokenContract)}</code></div>
      <div><span>Expiration</span><small>${escapeHtml(new Date(quote.expiresAt).toLocaleString("fr-FR"))}</small></div>
      ${connectedWalletAddress
        ? '<button id="product-detail-pay" class="btn btn-primary" type="button">Envoyer depuis mon wallet</button>'
        : '<button id="product-detail-connect-wallet" class="btn btn-primary" type="button">Connect Wallet</button>'}
      <small>Prévoir du BNB pour les frais réseau. Le wallet affichera la transaction à confirmer. Le site ne possède aucune clé privée.</small>
    </div>`;
}

const PAPI_PROVIDER_LABELS = Object.freeze({
  MVOLA: "MVola",
  ORANGE_MONEY: "Orange Money",
  AIRTEL_MONEY: "Airtel Money",
  BRED: "Carte bancaire (BRED)"
});

// Accept terminal status only from the authenticated API and the exact order.
function applyPapiTerminalError(error, state) {
  if (error?.status !== 409 || !["refunded", "chargeback"].includes(error.papiTerminalStatus) ||
      !state?.purchaseId || state.purchaseId !== error.papiPurchaseId) return false;
  Object.assign(state, { status: error.papiTerminalStatus, paymentLink: null, expiresAt: null, message: error.message });
  papiCheckoutStatesByProduct.set(state.productId, state);
  pendingCheckoutStatesByPurchase.delete(state.purchaseId);
  if (papiCheckoutState === state) renderProductCheckoutPanel();
  return true;
}

async function resumeExistingPapiCheckout(state) {
  const product = activeProduct;
  if (!state?.purchaseId || !product || state.productId !== product.id) {
    notify("Commande Papi introuvable pour ce produit.");
    return;
  }
  const key = state.productId + ":" + state.provider;
  const idempotencyKey = papiCheckoutIdempotencyKeys.get(key) || crypto.randomUUID();
  papiCheckoutIdempotencyKeys.set(key, idempotencyKey);
  const button = document.querySelector("#product-detail-papi-checkout");
  if (button) button.disabled = true;
  try {
    const payload = await api("/api/papi/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ purchaseId: state.purchaseId })
    });
    if (payload.status === "paid") {
      Object.assign(state, {
        status: "paid",
        paymentLink: null,
        message: "Paiement sandbox confirmé."
      });
      papiCheckoutStatesByProduct.set(product.id, state);
      papiCheckoutState = state;
      renderProductCheckoutPanel();
      renderSpace();
      notify("Paiement sandbox confirmé.");
      return;
    }
    if (payload.status === "confirming") {
      Object.assign(state, {
        status: "confirming",
        paymentLink: null,
        message: payload.message || "Confirmation du prestataire en attente."
      });
    } else {
      const paymentLink = new URL(payload.paymentLink);
      if (paymentLink.protocol !== "https:" ||
          !["payment-form.papi.mg", "pay.papi.mg", "link.papi.mg"].includes(paymentLink.hostname) ||
          payload.isTestMode !== true || payload.currency !== "MGA") {
        throw new Error("Le serveur n'a pas retourné un lien sandbox Papi vérifié.");
      }
      Object.assign(state, {
        status: "pending",
        paymentLink: paymentLink.href,
        amountMGA: Number(payload.amountMGA),
        expiresAt: payload.expiresAt,
        message: "Nouveau lien sandbox vérifié. Aucun fonds réel ne doit être transféré."
      });
    }
    papiCheckoutStatesByProduct.set(product.id, state);
    papiCheckoutState = state;
    renderProductCheckoutPanel();
    notify(state.status === "confirming"
      ? "Paiement déjà signalé par Papi; rapprochement de la notification signé en attente."
      : "Lien sandbox renouvelé pour la même commande.");
  } catch (error) {
    applyPapiTerminalError(error, state);
    notify(error.message || "Reprise du paiement Papi impossible.");
  } finally {
    if (button) button.disabled = false;
  }
}

async function preparePapiCheckout() {
  const product = activeProduct;
  checkoutState = null;
  if (!product || !["api", "resume"].includes(product.source)) return;
  if (!papiSandboxPaymentsEnabled) {
    notify("Le paiement Papi sandbox n'est pas activé sur cet environnement.");
    return;
  }
  if (!idToken || !currentUser) {
    notify("Connectez-vous avec Google avant de préparer un achat.");
    return;
  }
  const select = document.querySelector("#papi-provider");
  const provider = select?.value || "";
  if (!Object.prototype.hasOwnProperty.call(PAPI_PROVIDER_LABELS, provider)) {
    notify("Choisissez un moyen de paiement valide.");
    return;
  }
  const stateKey = product.id + ":" + provider;
  const selectedState = papiCheckoutState?.productId === product.id &&
    papiCheckoutState?.provider === provider
      ? papiCheckoutState
      : papiCheckoutStatesByProduct.get(product.id);
  const existing = selectedState?.provider === provider ? selectedState : null;
  if (existing?.status === "paid") {
    papiCheckoutState = existing;
    renderProductCheckoutPanel();
    await refreshPapiPaymentStatus();
    return;
  }
  if (["refunded", "chargeback"].includes(existing?.status)) {
    // A new explicit purchase is possible; never reuse the reversed order.
    papiCheckoutIdempotencyKeys.delete(stateKey);
    papiCheckoutStatesByProduct.delete(product.id);
    papiCheckoutState = null;
    renderProductCheckoutPanel();
    notify("Cette commande est annulée. Vous pouvez préparer un nouvel achat.");
    return;
  }
  if (existing?.status === "confirming") {
    papiCheckoutState = existing;
    renderProductCheckoutPanel();
    await refreshPapiPaymentStatus();
    return;
  }
  if (existing?.purchaseId) {
    if (existing.status === "pending" && existing.paymentLink &&
        (!existing.expiresAt || Date.parse(existing.expiresAt) > Date.now())) {
      papiCheckoutState = existing;
      renderProductCheckoutPanel();
      return;
    }
    await resumeExistingPapiCheckout(existing);
    return;
  }
  const button = document.querySelector("#product-detail-papi-checkout");
  if (button) button.disabled = true;
  try {
    let key = papiCheckoutIdempotencyKeys.get(stateKey);
    if (!key) {
      key = crypto.randomUUID();
      papiCheckoutIdempotencyKeys.set(stateKey, key);
    }
    const body = { productId: product.id, provider };
    if (/^[A-Z0-9-]{4,32}$/i.test(referralCodeFromUrl)) body.referralCode = referralCodeFromUrl.toUpperCase();
    const payload = await api("/api/papi/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(body)
    });
    if (payload.status === "paid") {
      papiCheckoutState = {
        productId: product.id, purchaseId: payload.purchaseId,
        provider, providerLabel: PAPI_PROVIDER_LABELS[provider],
        status: "paid", amountMGA: Number(product.priceMga ?? product.price) || 0
      };
      papiCheckoutStatesByProduct.set(product.id, papiCheckoutState);
      renderProductCheckoutPanel();
      renderSpace();
      notify("Paiement sandbox confirmé.");
      return;
    }
    if (payload.status === "confirming") {
      papiCheckoutState = {
        productId: product.id, purchaseId: payload.purchaseId,
        provider, providerLabel: PAPI_PROVIDER_LABELS[provider],
        status: "confirming", amountMGA: Number(product.priceMga ?? product.price) || 0,
        message: payload.message || "Confirmation du prestataire en attente."
      };
    } else {
      const paymentLink = new URL(payload.paymentLink);
      if (paymentLink.protocol !== "https:" ||
          !["payment-form.papi.mg", "pay.papi.mg", "link.papi.mg"].includes(paymentLink.hostname) ||
          payload.isTestMode !== true || payload.currency !== "MGA") {
        throw new Error("Le serveur n'a pas retourné un lien sandbox Papi vérifié.");
      }
      papiCheckoutState = {
        productId: product.id,
        purchaseId: payload.purchaseId,
        provider,
        providerLabel: PAPI_PROVIDER_LABELS[provider],
        status: payload.status || "pending",
        paymentLink: paymentLink.href,
        amountMGA: Number(payload.amountMGA),
        expiresAt: payload.expiresAt,
        message: "Sandbox vérifié. Aucun fonds réel ne doit être transféré."
      };
    }
    papiCheckoutStatesByProduct.set(product.id, papiCheckoutState);
    checkoutState = null;
    if (activeProduct?.id === product.id) {
      renderProductCheckoutPanel();
      notify("Lien de paiement sandbox prêt. Vous serez redirigé vers la page sécurisée de Papi.");
    }
  } catch (error) {
    if (error.status === 409 && ["refunded", "chargeback"].includes(error.papiTerminalStatus) && error.papiPurchaseId) {
      const terminal = { productId: product.id, purchaseId: error.papiPurchaseId, provider };
      if (activeProduct?.id === product.id) papiCheckoutState = terminal;
      applyPapiTerminalError(error, terminal);
    }
    if (/n'est plus active|expiré|désactivé/i.test(error.message || "")) {
      papiCheckoutIdempotencyKeys.delete(stateKey);
    }
    notify(error.message || "Préparation du paiement Papi impossible.");
  } finally {
    if (button) button.disabled = false;
  }
}

async function refreshPapiPaymentStatus() {
  const state = papiCheckoutState;
  if (!state?.purchaseId || !idToken || state.checking) return;
  state.checking = true;
  const button = document.querySelector("#product-detail-papi-status");
  if (button) button.disabled = true;
  try {
    const payload = await api("/api/papi/status?purchaseId=" + encodeURIComponent(state.purchaseId), { headers: { Accept: "application/json" } });
    state.status = payload.status || state.status;
    if (payload.status === "paid") {
      state.status = "paid";
      state.message = "Paiement sandbox confirmé.";
      papiCheckoutStatesByProduct.set(state.productId, state);
      renderProductCheckoutPanel();
      renderSpace();
      notify("Paiement sandbox confirmé. Le contenu est accessible dans la bibliothèque.");
      return;
    }
    if (payload.status === "expired" || payload.status === "disabled") {
      state.status = payload.status;
      state.message = "Lien expiré ou désactivé. Reprenez cette même commande pour générer un nouveau lien.";
      state.paymentLink = null;
    } else if (payload.status === "confirming") {
      state.message = payload.message || "Paiement constaté; rapprochement du callback signé en attente.";
    } else {
      state.message = payload.paymentStatus === "FAILED"
        ? "La dernière tentative a échoué. Le lien peut rester réutilisable jusqu'à son expiration."
        : "Paiement en attente de confirmation du prestataire.";
    }
    state.expiresAt = payload.expiresAt || state.expiresAt;
    papiCheckoutStatesByProduct.set(state.productId, state);
    renderProductCheckoutPanel();
  } catch (error) {
    applyPapiTerminalError(error, state);
    notify(error.message || "Statut Papi indisponible.");
  } finally {
    state.checking = false;
    if (papiCheckoutState === state) {
      const currentButton = document.querySelector("#product-detail-papi-status");
      if (currentButton) currentButton.disabled = false;
    }
  }
}

async function prepareProductCheckout() {
  const product = activeProduct;
  papiCheckoutState = null;
  if (!product || !["api", "resume"].includes(product.source)) return;
  if (!idToken || !currentUser) { notify("Connectez-vous avec Google avant de préparer un achat."); return; }
  const existingState = checkoutStatesByProduct.get(product.id);
  if (existingState && (existingState.transactionHash || existingState.phase === "paid" ||
      (existingState.quote?.expiresAt && Date.parse(existingState.quote.expiresAt) > Date.now()))) {
    checkoutState = existingState;
    renderProductCheckoutPanel();
    return;
  }
  if (existingState) {
    checkoutStatesByProduct.delete(product.id);
    checkoutIdempotencyKeys.delete(product.id);
  }
  const button = document.querySelector("#product-detail-checkout");
  if (button) button.disabled = true;
  try {
    let key = checkoutIdempotencyKeys.get(product.id);
    if (!key) {
      key = crypto.randomUUID();
      checkoutIdempotencyKeys.set(product.id, key);
    }
    const body = { productId: product.id };
    if (/^[A-Z0-9-]{4,32}$/i.test(referralCodeFromUrl)) body.referralCode = referralCodeFromUrl.toUpperCase();
    const payload = await api("/api/checkout", {
      method: "POST",
      headers: { "Content-Type":"application/json", "Idempotency-Key":key },
      body: JSON.stringify(body)
    });
    const quote = payload.checkout;
    if (!quote || Number(quote.chainId) !== 56 || quote.tokenContract?.toLowerCase() !== BSC_USDT_CONTRACT.toLowerCase()) {
      throw new Error("Le serveur a retourné une cotation BNB invalide.");
    }
    if (quote.status === "pending" && (!quote.expiresAt || Date.parse(quote.expiresAt) <= Date.now())) {
      checkoutIdempotencyKeys.delete(product.id);
      throw new Error("Cette cotation a expiré. Relancez la préparation du paiement.");
    }
    if (!["pending", "paid"].includes(quote.status)) throw new Error("Cette commande n'est plus payable.");
    const state = {
      productId: product.id,
      quote,
      phase: quote.status === "paid" ? "paid" : "quoted",
      transactionHash: null,
      senderAddress: null,
      confirmations: 0,
      sending: false
    };
    checkoutStatesByProduct.set(product.id, state);
    if (activeProduct?.id === product.id) {
      checkoutState = state;
      renderProductCheckoutPanel();
    }
    if (quote.status === "paid") renderSpace();
    notify(quote.status === "paid" ? "Cet achat est déjà confirmé." : "Cotation BNB prête. Vérifiez le montant et le destinataire.");
  } catch (error) {
    notify(error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function sendProductPayment() {
  const state = checkoutState;
  if (!state || state.phase !== "quoted" || state.sending) return;
  if (!window.ethereum?.request || !connectedWalletAddress) {
    notify("Connectez d'abord votre wallet compatible.");
    return;
  }
  if (Date.parse(state.quote.expiresAt) <= Date.now()) {
    notify("La cotation a expiré. Préparez un nouveau paiement.");
    return;
  }
  state.sending = true;
  const payButton = document.querySelector("#product-detail-pay");
  if (payButton) payButton.disabled = true;
  try {
    let chainId = await window.ethereum.request({ method:"eth_chainId" });
    if (chainId !== BSC_CHAIN_ID) {
      await connectBscWallet();
      chainId = await window.ethereum.request({ method:"eth_chainId" });
    }
    if (chainId !== BSC_CHAIN_ID) throw new Error("Le wallet doit être sur BNB Smart Chain.");
    const quote = state.quote;
    if (quote.tokenContract?.toLowerCase() !== BSC_USDT_CONTRACT.toLowerCase() ||
        !/^0x[0-9a-fA-F]{40}$/.test(quote.recipient || "")) {
      throw new Error("Contrat ou destinataire de paiement invalide.");
    }
    const amountUnits = tokenUnitsFromDisplay(quote.amountUSDT, 18);
    const data = encodeErc20TransferData(quote.recipient, amountUnits);
    const senderAddress = connectedWalletAddress;
    const transactionHash = await window.ethereum.request({
      method:"eth_sendTransaction",
      params:[{ from:senderAddress, to:BSC_USDT_CONTRACT, data }]
    });
    if (typeof transactionHash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(transactionHash)) {
      throw new Error("Le wallet n'a pas retourné de hash de transaction valide.");
    }
    state.transactionHash = transactionHash;
    state.senderAddress = senderAddress;
    state.phase = "submitted";
    checkoutStatesByProduct.set(state.productId, state);
    if (checkoutState === state) renderProductCheckoutPanel();
    notify("Transaction envoyée. Enregistrement sécurisé du suivi en cours.");
    await confirmProductPayment();
  } catch (error) {
    if (error.code === 4001) notify("Transaction refusée dans le wallet; aucun paiement n'a été envoyé.");
    else notify(error.message || "Envoi BNB impossible.");
  } finally {
    state.sending = false;
    if (checkoutState === state) {
      const currentPayButton = document.querySelector("#product-detail-pay");
      if (currentPayButton) currentPayButton.disabled = false;
    }
  }
}

async function confirmProductPayment() {
  const state = checkoutState;
  if (!state?.transactionHash || !state.senderAddress || state.confirming) return;
  state.confirming = true;
  const button = document.querySelector("#product-detail-confirm");
  if (button) button.disabled = true;
  try {
    const result = await api("/api/crypto/confirm", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body:JSON.stringify({
        purchaseId:state.quote.purchaseId,
        transactionHash:state.transactionHash,
        walletAddress:state.senderAddress
      })
    });
    if (result.status === "confirming") {
      state.phase = "confirming";
      state.confirmations = Number(result.confirmations) || 0;
      checkoutStatesByProduct.set(state.productId, state);
      if (checkoutState === state) renderProductCheckoutPanel();
      notify("Paiement détecté; attente des 12 confirmations BNB.");
      return;
    }
    if (result.status === "paid") {
      state.phase = "paid";
      checkoutStatesByProduct.set(state.productId, state);
      checkoutIdempotencyKeys.delete(state.productId);
      if (checkoutState === state) renderProductCheckoutPanel();
      renderSpace();
      notify(result.latePayment ? "Paiement exact confirmé après expiration du devis; signalé dans le journal d’audit." : "Paiement confirmé. Le contenu est débloqué dans votre bibliothèque.");
    }
  } catch (error) {
    notify(error.message);
  } finally {
    state.confirming = false;
    if (checkoutState === state) {
      const currentButton = document.querySelector("#product-detail-confirm");
      if (currentButton) currentButton.disabled = false;
    }
  }
}

async function loadCatalogue(reset = true) {
  if (!reset && (catalogueLoading || !catalogueHasMore || catalogueSource !== "api")) return;
  const requestId = ++catalogueRequestId;
  const offset = reset ? 0 : catalogueOffset;
  if (reset) {
    catalogueProducts = [];
    catalogueOffset = 0;
    catalogueHasMore = false;
    catalogueServerRefinements = false;
    document.querySelector("#result-count").textContent = "Chargement du catalogue…";
    document.querySelector("#product-grid").innerHTML = '<div class="empty-state catalogue-loading"><span class="loading-indicator" aria-hidden="true"></span>Chargement des contenus approuvés…</div>';
    const retry = document.querySelector("#catalogue-retry");
    if (retry) retry.hidden = true;
  }
  catalogueLoading = true;
  document.querySelector("#catalogue-load-more").disabled = true;
  const params = new URLSearchParams({ limit:"50", offset:String(offset) });
  if (activeCategory !== "Tous") params.set("category", activeCategory);
  if (query) params.set("q", query);
  const prefs=cataloguePreferences();
  if(prefs.format!=="all")params.set("format",prefs.format);
  if(prefs.budget!==null)params.set("budget",String(prefs.budget));
  if(prefs.sort!=="default")params.set("sort",prefs.sort);
  if(prefs.duration!=="all")params.set("duration",prefs.duration);
  try {
    const response = await fetch("/api/products?" + params.toString(), { headers: { Accept:"application/json" } });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(payload.items)) {
      throw new Error(payload.error || `Catalogue indisponible (HTTP ${response.status}).`);
    }
    if (requestId !== catalogueRequestId) return;
    const serverRefined=payload.refinementVersion===1;
    if(!reset&&catalogueServerRefinements!==serverRefined)throw new Error("Version du catalogue modifiée.");
    catalogueServerRefinements=serverRefined;
    const page = payload.items.map(normalizeCatalogueItem);
    catalogueProducts = reset ? page : [...catalogueProducts, ...page];
    catalogueOffset = offset + page.length;
    catalogueHasMore = page.length === 50;
    catalogueSource = "api";
  } catch (error) {
    if (requestId !== catalogueRequestId) return;
    if (reset) {
      catalogueProducts = [];
      catalogueOffset = 0;
      catalogueSource = "unavailable";
    } else {
      notify("Impossible de charger la suite du catalogue.");
    }
    catalogueHasMore = false;
  } finally {
    if (requestId === catalogueRequestId) {
      catalogueLoading = false;
      renderProducts();
    }
  }
}

async function renderWallet() {
  const available = document.querySelector("#wallet-available");
  const pending = document.querySelector("#wallet-pending");
  const reserved = document.querySelector("#wallet-reserved");
  const accounts = document.querySelector("#wallet-accounts-list");
  const history = document.querySelector("#wallet-history-list");
  if (!idToken || !currentUser) {
    available.textContent = pending.textContent = reserved.textContent = "—";
    if (accounts) accounts.innerHTML = '<div class="empty-state">Connectez-vous pour consulter les soldes multi-devises.</div>';
    history.innerHTML = '<div class="empty-state">Connectez-vous pour consulter le portefeuille.</div>';
    return;
  }
  try {
    const wallet = await api("/api/me/wallet");
    available.textContent = money(wallet.availableMGA);
    pending.textContent = money(wallet.pendingCommissionsMGA);
    reserved.textContent = money(wallet.reservedMGA);
    const walletAccounts = Array.isArray(wallet.accounts) ? wallet.accounts : [];
    if (accounts) {
      accounts.innerHTML = walletAccounts.length ? walletAccounts.map(account => {
        const currency = String(account.currency || "");
        return `<article class="stat-card wallet-account-card">
          <div class="wallet-account-head"><span>${escapeHtml(currency)}</span><strong>${escapeHtml(formatWalletUnits(currency, account.balanceMinor))}</strong></div>
          <div class="wallet-account-meta"><span>Disponible · ${escapeHtml(formatWalletUnits(currency, account.availableMinor))}</span><span>Réservé · ${escapeHtml(formatWalletUnits(currency, account.reservedMinor))}</span></div>
        </article>`;
      }).join("") : '<div class="empty-state">Aucun compte multi-devises actif pour le moment.</div>';
    }
    const entries = Array.isArray(wallet.history) ? wallet.history : [];
    history.innerHTML = entries.length ? entries.map(entry => {
      const currency = String(entry.currency || "MGA");
      const credit = Number(entry.creditMinor ?? entry.creditMGA) || 0;
      const debit = Number(entry.debitMinor ?? entry.debitMGA) || 0;
      const amount = credit - debit;
      const label = String(entry.type || "Mouvement").replaceAll("_", " ");
      return `<div class="activity-item"><strong>${escapeHtml(label)} · ${escapeHtml(entry.referenceType || "wallet")}</strong><span>${amount >= 0 ? "+" : "−"}${escapeHtml(formatWalletUnits(currency, Math.abs(amount)))} · ${escapeHtml(entry.postedAt || "")}</span></div>`;
    }).join("") : '<div class="empty-state">Aucun mouvement comptabilisé pour le moment. Le solde affiché reste à zéro tant qu’aucune écriture validée n’existe.</div>';
  } catch (error) {
    available.textContent = pending.textContent = reserved.textContent = "Indisponible";
    if (accounts) accounts.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    history.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}

function withdrawalIdempotencyKey() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return "withdrawal-" + [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
}

async function renderWithdrawals() {
  const form = document.querySelector("#withdrawal-request-form");
  const submit = document.querySelector("#withdrawal-request-submit");
  const status = document.querySelector("#withdrawal-request-status");
  const list = document.querySelector("#withdrawal-request-list");
  if (!form || !submit || !status || !list) return;
  const amountInput = form.querySelector('[name="amountMinor"]');
  if (!idToken || !currentUser) {
    submit.disabled = true;
    amountInput.disabled = true;
    status.textContent = "Connectez-vous pour consulter vos demandes de retrait.";
    list.innerHTML = '<div class="empty-state">Aucune demande affichée.</div>';
    return;
  }
  submit.disabled = true;
  amountInput.disabled = true;
  status.textContent = "Vérification des conditions de retrait…";
  list.innerHTML = '<div class="empty-state">Chargement de vos demandes…</div>';
  try {
    const payload = await api("/api/me/withdrawals");
    const enabled = payload.requestEnabled === true;
    submit.disabled = !enabled;
    amountInput.disabled = !enabled;
    status.textContent = enabled
      ? "Toute demande est d’abord placée en attente de conformité. Aucun versement automatique n’est effectué."
      : payload.disabledReason || "Les demandes de retrait sont actuellement désactivées.";
    const items = Array.isArray(payload.items) ? payload.items : [];
    list.innerHTML = items.length ? items.map(item => {
      const labels = {
        pending: "En attente",
        compliance_hold: "Bloquée — contrôle conformité/risque",
        approved: "En attente de contrôles finaux",
        rejected: "Refusée",
        paid: "Payée",
        cancelled: "Annulée"
      };
      return `<article class="activity-item withdrawal-history-item">
        <strong>${escapeHtml(formatWalletUnits(String(item.currency || ""), Number(item.amountMinor)))} · ${escapeHtml(labels[item.status] || item.status || "Statut inconnu")}</strong>
        <span>${escapeHtml(item.riskReason || "Aucun motif") } · ${escapeHtml(item.createdAt || "")}</span>
      </article>`;
    }).join("") : '<div class="empty-state">Aucune demande de retrait enregistrée.</div>';
  } catch (error) {
    status.textContent = error.message;
    list.innerHTML = '<div class="empty-state">Historique des retraits indisponible.</div>';
  }
}

function renderPendingCheckouts(items = []) {
  const list = document.querySelector("#pending-checkouts-list");
  if (!list) return;
  if (!items.length) {
    list.innerHTML = '<div class="empty-state">Aucun paiement en attente. Les commandes non réglées apparaîtront ici.</div>';
    return;
  }
  list.innerHTML = items.map(item => {
    const isPapi = item.kind === "papi";
    const tx = isPapi
      ? '<small>' + escapeHtml(PAPI_PROVIDER_LABELS[item.provider] || item.provider) + ' · ' +
        escapeHtml(String(item.amountMGA)) + ' MGA · ' +
        (item.status === "initiating" ? "initialisation en cours"
          : item.status === "expired" ? "lien expiré · reprise possible"
          : item.status === "disabled" ? "lien désactivé · reprise possible"
          : item.paymentStatus === "FAILED" ? "dernière tentative échouée · nouvel essai possible"
          : "confirmation en attente") + '</small>'
      : item.transactionHash
        ? '<small>Transaction enregistrée · <code>' + escapeHtml(item.transactionHash) + '</code></small>'
        : '<small>Devis ' + (Date.parse(item.expiresAt) <= Date.now() ? "expiré" : "valide") + ' · transfert non enregistré</small>';
    const amount = isPapi
      ? escapeHtml(String(item.amountMGA)) + ' MGA · Papi sandbox'
      : escapeHtml(item.amountUSDT) + ' BSC-USD · BNB Smart Chain';
    return `<article class="purchased-item pending-checkout-item">
      <div class="purchased-item-head"><div>
        <span class="purchased-category">${escapeHtml(item.category || "Formation")}</span>
        <h3>${escapeHtml(item.title || "Contenu")}</h3>
        <p>${amount}</p>
        ${tx}
      </div><button class="btn-small" type="button" data-resume-checkout="${escapeHtml(item.purchaseId)}">Reprendre</button></div>
    </article>`;
  }).join("");
}

async function renderCandidateSpace() {
  const message="Fonction non activée dans cet environnement de validation.";
  const unavailable='<div class="empty-state">'+message+'</div>';
  for(const selector of ["#wallet-available","#wallet-pending","#wallet-reserved"]){
    document.querySelector(selector).textContent="Non activé";
  }
  for(const selector of ["#wallet-accounts-list","#wallet-history-list","#pending-checkouts-list","#withdrawal-request-list"]){
    document.querySelector(selector).innerHTML=unavailable;
  }
  for(const selector of ["#wallet-connect","#refresh-pending-checkouts","#withdrawal-amount","#withdrawal-request-submit"]){
    document.querySelector(selector).disabled=true;
  }
  document.querySelector("#wallet-status").textContent=message;
  document.querySelector("#withdrawal-request-status").textContent=message;
  checkoutStatesByProduct.clear();
  papiCheckoutStatesByProduct.clear();
  pendingCheckoutStatesByPurchase.clear();
  checkoutState=null;
  papiCheckoutState=null;
  const count=document.querySelector("#purchase-count");
  const list=document.querySelector("#purchased-list");
  const activity=document.querySelector("#activity-list");
  document.querySelector("#referral-link").textContent=member.referralCode
    ? buildReferralUrl(location.origin,member.referralCode)
    : "Disponible après configuration du compte";
  const request=Symbol();
  renderCandidateSpace.latest=request;
  count.textContent="—";
  if(!currentUser||!idToken){
    list.innerHTML='<div class="empty-state">Connectez-vous pour consulter votre bibliothèque.</div>';
    activity.innerHTML='<div class="activity-item"><strong>Authentification Google</strong><span>En attente</span></div>';
    return;
  }
  list.innerHTML='<div class="empty-state" role="status">Chargement de vos achats confirmés…</div>';
  const owner=currentUser.id,token=idToken;
  const stale=()=>renderCandidateSpace.latest!==request||currentUser?.id!==owner||idToken!==token;
  activity.innerHTML='<div class="activity-item"><strong>Authentification Google</strong><span>Connecté · mode validation</span></div>';
  try{
    const {items}=await api("/api/me/purchases");
    if(stale())return;
    if(!Array.isArray(items))throw Error("Bibliothèque indisponible.");
    count.textContent=String(items.length);
    list.innerHTML=items.length?items.map(item=>'<article class="purchased-item"><h3>'+escapeHtml(item.title||"Contenu")+'</h3><p>Accès aux fichiers non activé dans cet environnement.</p></article>').join("")
      :'<div class="empty-state">Aucun achat payé dans cet environnement de validation. Les paiements sont désactivés.</div>';
  }catch{
    if(stale())return;
    list.innerHTML='<div class="empty-state">Bibliothèque momentanément indisponible.</div>';
  }
}

async function renderSpace() {
  if(candidateMetadataOnly)return renderCandidateSpace();
  document.querySelector("#referral-link").textContent = member.referralCode
    ? buildReferralUrl(location.origin, member.referralCode)
    : "Disponible après configuration du compte";
  const activity = document.querySelector("#activity-list");
  const list = document.querySelector("#purchased-list");
  if (!currentUser || !idToken) {
    document.querySelector("#purchase-count").textContent = "—";
    checkoutStatesByProduct.clear();
    papiCheckoutStatesByProduct.clear();
    pendingCheckoutStatesByPurchase.clear();
    checkoutState = null;
    papiCheckoutState = null;
    renderPendingCheckouts([]);
    renderWallet();
    renderWithdrawals();
    list.innerHTML = '<div class="empty-state">Connectez-vous pour accéder à votre bibliothèque personnelle.</div>';
    activity.innerHTML = '<div class="activity-item"><strong>Authentification Google</strong><span>En attente</span></div>';
    return;
  }
  list.innerHTML = '<div class="empty-state">Chargement de vos achats confirmés…</div>';
  renderWithdrawals();
  try {
    const [purchaseResult, checkoutResult] = await Promise.allSettled([
      api("/api/me/purchases"),
      api("/api/me/checkouts")
    ]);
    if (purchaseResult.status !== "fulfilled") throw purchaseResult.reason;
    const { items = [] } = purchaseResult.value;
    const pending = checkoutResult.status === "fulfilled" ? checkoutResult.value.items || [] : [];
    checkoutStatesByProduct.clear();
    papiCheckoutStatesByProduct.clear();
    pendingCheckoutStatesByPurchase.clear();
    for (const item of pending) {
      const product = {
        id: item.productId, source:"resume", title:item.title,
        seller:item.seller || "", category:item.category || "",
        description:item.description || "", price:item.priceMga || 0, media:[]
      };
      if (item.kind === "papi") {
        const state = {
          productId:item.productId, product, purchaseId:item.purchaseId,
          provider:item.provider, providerLabel:PAPI_PROVIDER_LABELS[item.provider] || item.provider,
          status:item.status, paymentLink:item.paymentLink || null,
          amountMGA:item.amountMGA, expiresAt:item.expiresAt,
          message:item.paymentStatus === "FAILED"
            ? "La dernière tentative a échoué; le lien peut rester réutilisable."
            : "Paiement sandbox en attente de confirmation."
        };
        pendingCheckoutStatesByPurchase.set(item.purchaseId, { kind:"papi", state });
        if (!papiCheckoutStatesByProduct.has(item.productId)) {
          papiCheckoutStatesByProduct.set(item.productId, state);
        }
        continue;
      }
      const quote = {
        purchaseId: item.purchaseId,
        chainId: item.chainId,
        tokenContract: item.tokenContract,
        tokenSymbol: item.tokenSymbol,
        tokenDecimals: item.tokenDecimals,
        amountUSDT: item.amountUSDT,
        recipient: item.recipient,
        status: item.status,
        expiresAt: item.expiresAt
      };
      const state = {
        productId:item.productId, product, quote,
        phase:item.transactionHash ? "confirming" : "quoted",
        transactionHash:item.transactionHash || null,
        senderAddress:item.senderAddress || null,
        confirmations:0, sending:false, confirming:false
      };
      pendingCheckoutStatesByPurchase.set(item.purchaseId, { kind:"bsc", state });
      if (!checkoutStatesByProduct.has(item.productId)) {
        checkoutStatesByProduct.set(item.productId, state);
      }
    }
    renderPendingCheckouts(pending);
    renderWallet();
    document.querySelector("#purchase-count").textContent = String(items.length);
    list.innerHTML = items.length ? items.map(item => `<article class="purchased-item"><div class="purchased-item-head"><div><span class="purchased-category">${escapeHtml(item.category)}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description || "")}</p></div><span class="paid-pill">PAYÉ · DÉBLOQUÉ</span></div><div class="purchased-files">${item.media.length ? item.media.map(file => `<div class="purchased-file"><span><strong>${file.type === "video" ? "Vidéo" : file.type === "pdf" ? "PDF" : "Document"}</strong> · ${escapeHtml(file.filename)} · ${formatBytes(file.byteSize)}</span><div>${["application/pdf", "video/mp4", "video/webm"].includes(file.mimeType) ? `<button class="btn-small purchased-view" data-purchase="${escapeHtml(item.purchaseId)}" data-media="${escapeHtml(file.id)}" data-mime="${escapeHtml(file.mimeType)}" data-filename="${escapeHtml(file.filename)}">Consulter</button>` : ""}<button class="btn-small purchased-download" data-purchase="${escapeHtml(item.purchaseId)}" data-media="${escapeHtml(file.id)}" data-filename="${escapeHtml(file.filename)}">Télécharger</button></div></div>`).join("") : '<span class="moderation-meta">Votre achat est confirmé. Les fichiers seront disponibles dès validation du contenu.</span>'}</div></article>`).join("") : '<div class="empty-state">Aucun achat payé pour le moment. Vos contenus débloqués apparaîtront ici après confirmation du paiement.</div>';
    activity.innerHTML = [
      ["Authentification Google", "Connecté"],
      ["Bibliothèque personnelle", `${items.length} achat(s) payé(s)`],
      ["Paiements en attente", `${pending.length} commande(s) BNB/Papi à reprendre`],
      ["Wallet interne", "Consultation MGA · opérations désactivées"]
    ].map(item => `<div class="activity-item"><strong>${escapeHtml(item[0])}</strong><span>${escapeHtml(item[1])}</span></div>`).join("");
    if (checkoutResult.status !== "fulfilled") {
      renderPendingCheckouts([]);
      document.querySelector("#pending-checkouts-list").innerHTML = `<div class="empty-state">${escapeHtml(checkoutResult.reason?.message || "Suivi des paiements momentanément indisponible.")}</div>`;
    }
  } catch (error) {
    document.querySelector("#purchase-count").textContent = "—";
    renderWallet();
    list.innerHTML = `<div class="empty-state">${escapeHtml(error.message)} <button class="btn-small" id="retry-purchases" type="button">Réessayer</button></div>`;
    document.querySelector("#pending-checkouts-list").innerHTML = '<div class="empty-state">Suivi des paiements indisponible.</div>';
    activity.innerHTML = '<div class="activity-item"><strong>Bibliothèque personnelle</strong><span>Indisponible</span></div>';
  }
}

function renderEligibility() {
  const eligible = Boolean(currentUser?.canSubmitFormation);
  const status = document.querySelector("#seller-eligibility");
  const detail = document.querySelector("#seller-eligibility-detail");
  const button = document.querySelector("#seller-form").querySelector("button[type=submit]");

  if (!currentUser) {
    status.textContent = "Connectez-vous avec Google";
    if (detail) detail.textContent = "Connexion nécessaire pour vérifier les droits de soumission.";
  } else if (currentUser.role === "admin" && eligible) {
    status.textContent = "Administrateur — première formation autorisée";
    if (detail) detail.textContent = "Votre proposition restera en attente jusqu'à sa validation par modération.";
  } else if (eligible) {
    status.textContent = "Membre actif — formation payée confirmée";
    if (detail) detail.textContent = `${currentUser.paidCourseCount || 0} formation(s) vidéo payée(s) confirmée(s) par le serveur.`;
  } else {
    status.textContent = "Formation payée requise avant soumission";
    if (detail) detail.textContent = "Aucune formation payée avec vidéo approuvée n'est associée à ce compte. Un achat d'ebook ou de documents seul ne suffit pas.";
  }

  if(candidateMetadataOnly){
    button.disabled=true;
    button.title="Les dépôts de fichiers ne sont pas ouverts dans cet environnement de validation.";
    if(detail)detail.textContent += " Espace de validation : brouillons et notifications uniquement.";
    return;
  }
  button.disabled = !eligible || sellerSubmissionBusy;
  button.title = eligible ? "Envoyer la proposition pour modération" : "Soumission indisponible tant que les conditions ne sont pas remplies";
}
function updateSellerFormLock() {
  const form=document.querySelector("#seller-form");
  const locked=Boolean(sellerRecovery||sellerProposalAttempt||pendingUploadProductId||sellerSubmissionBusy);
  for(const name of ["title","description","price"])form.elements.namedItem(name).readOnly=locked;
  form.elements.namedItem("category").disabled=locked;
  document.querySelector("#media-files").disabled=candidateMetadataOnly||Boolean(pendingUploadProductId||sellerProposalAttempt||sellerSubmissionBusy);
  const coverField=document.querySelector("#seller-cover-field"),coverInput=document.querySelector("#seller-cover-file");
  if(coverField)coverField.hidden=!productCoversEnabled||Boolean(sellerRecovery?.hasCover);
  if(coverInput)coverInput.disabled=!productCoversEnabled||Boolean(sellerRecovery?.hasCover||pendingUploadProductId||sellerProposalAttempt||sellerSubmissionBusy);
  document.querySelector("#media-scan-consent").disabled=sellerSubmissionBusy;
  const clear=document.querySelector("#seller-recovery-clear");
  clear.hidden=!sellerRecovery&&!sellerProposalAttempt;
  clear.textContent=sellerProposalAttempt?"Quitter cette tentative (sans suppression)":"Nouveau dépôt";
  clear.disabled=Boolean(pendingUploadProductId||sellerSubmissionBusy);
  const note=document.querySelector("#seller-recovery-note");
  note.hidden=!sellerRecovery&&!sellerProposalAttempt;
  note.textContent=sellerProposalAttempt?"La tentative est conservée dans cette page. Vérifiez son enregistrement avant de créer un autre dépôt.":"Vous complétez un dépôt existant. Ses informations restent inchangées.";
  renderEligibility();
  updateSellerDraftControls();
}
async function renderSellerDeposits({append=false}={}) {
  if(!append)refreshSellerWorkspace();
  const requestId=++sellerDepositRequestId;
  const owner=currentUser?.id;
  const list=document.querySelector("#seller-deposits-list");
  const status=document.querySelector("#seller-deposits-status");
  const more=document.querySelector("#seller-deposits-more");
  more.hidden=true;
  if(!append){list.replaceChildren();sellerDepositNextOffset=null;}
  if(!idToken||!owner){status.textContent="Connectez-vous pour retrouver vos dépôts privés.";return;}
  status.textContent="Chargement de vos dépôts…";
  try{
    const data=await api("/api/me/seller-deposits?limit=10&offset="+(append?(sellerDepositNextOffset??0):0));
    if(requestId!==sellerDepositRequestId||currentUser?.id!==owner)return;
    const items=Array.isArray(data.items)?data.items:[];
    for(const item of items){
      const card=document.createElement("article");
      card.className="seller-deposit-card";
      const title=document.createElement("strong");title.textContent=item.title;
      const state=document.createElement("p");state.textContent=sellerDepositLabel(item);
      const detail=document.createElement("small");detail.textContent=String(item.fileCount)+" fichier(s) enregistré(s) · "+formatBytes(item.byteSize)+" · "+String(item.cleanCount)+" contrôle(s) clean";
      card.append(title,state,detail);
      if(item.hasCover){
        const illustration=document.createElement("small");illustration.textContent=item.coverPending?"Image de couverture : contrôle en attente":"Image de couverture enregistrée";card.append(illustration);
      }
      if(Number(item.plannedCount||0)>0){
        const planned=document.createElement("p");planned.textContent=(item.plannedCount-item.plannedRemaining)+"/"+item.plannedCount+" éléments enregistrés dans le lot.";card.append(planned);
        const button=document.createElement("button");button.type="button";button.className="btn-small";button.textContent="Voir le lot de fichiers";
        const region=document.createElement("div");region.className="verified-transfer-list seller-plan-list";region.hidden=true;
        button.addEventListener("click",()=>loadSellerPlan(item.id,region,button));
        card.append(button,region);
      }
      if(typeof consentDecisionsEnabled!=="undefined" && consentDecisionsEnabled){
        const session=currentUser;
        mountConsent(card,item.id,api,()=>Boolean(idToken)&&currentUser===session&&currentUser?.id===owner);
      }
      if(item.rejectionReason){
        const reason=document.createElement("p");reason.textContent="Motif : "+item.rejectionReason;card.append(reason);
      }
      if(item.unfinishedTransfers>0){
        const warning=document.createElement("p");warning.textContent="Un transfert incomplet est enregistré. Ne créez pas un doublon.";card.append(warning);
        if(verifiedMultipartResumeEnabled&&item.status==="pending"&&currentUser?.canSubmitFormation){
          const button=document.createElement("button");button.type="button";button.className="btn-small";button.textContent="Retrouver les transferts vérifiables";
          const region=document.createElement("div");region.className="verified-transfer-list";region.hidden=true;
          button.addEventListener("click",()=>loadVerifiedSellerTransfers(item.id,region,button));
          card.append(button,region);
        }else{
          const help=document.createElement("small");help.textContent="Si la sélection d'origine a été perdue, demandez une vérification du transfert.";card.append(help);
        }
      }
      if(item.canCompleteEmpty===true&&currentUser?.canSubmitFormation){
        const button=document.createElement("button");button.type="button";button.className="btn-small";
        button.textContent="Compléter ce dépôt";button.dataset.sellerResume=item.id;
        card.append(button);
      }
      list.append(card);
    }
    sellerDepositNextOffset=Number.isSafeInteger(data.nextOffset)?data.nextOffset:null;
    more.hidden=sellerDepositNextOffset===null;
    status.textContent=list.children.length?"Vos dépôts sont conservés par le serveur. Un dépôt privé n'est pas encore publié.":"Vous n'avez encore aucun dépôt.";
  }catch(error){
    if(requestId!==sellerDepositRequestId||currentUser?.id!==owner)return;
    status.textContent=error.message+" Utilisez Actualiser pour réessayer.";
  }
}
// Workspace stores text and read receipts, never File objects or identity tokens.
function sellerDraftFields(form) {
  const value=name=>form.elements.namedItem(name).value;
  return {title:value("title").trim(),description:value("description").trim(),category:value("category"),
    priceMga:value("price").trim()===""?null:Number(value("price"))};
}
function sellerDraftMatches(a,b) {
  return Boolean(a&&b&&a.title===b.title&&a.description===b.description&&a.category===b.category&&a.priceMga===b.priceMga);
}
function updateSellerDraftControls() {
  const save=document.querySelector("#seller-draft-save"),resume=document.querySelector("#seller-draft-resume");
  if(!save||!resume)return;
  const blocked=!sellerWorkspaceEnabled||!idToken||!currentUser||currentUser.id!==sellerWorkspaceOwner||sellerSubmissionBusy||sellerRecovery||sellerProposalAttempt||pendingUploadProductId;
  save.hidden=!sellerWorkspaceEnabled;
  save.disabled=Boolean(blocked||!currentUser?.canSubmitFormation||!sellerDraftLoaded||
    (sellerServerDraft&&sellerEditingDraft?.id!==sellerServerDraft.id));
  resume.hidden=!sellerServerDraft;
  resume.disabled=Boolean(blocked||!sellerDraftLoaded);
}
function renderSellerDraftStatus() {
  const status=document.querySelector("#seller-draft-status");
  if(!status)return;
  if(!idToken||!currentUser){status.textContent="Connectez-vous pour retrouver votre brouillon privé.";}
  else if(!sellerDraftLoaded){status.textContent="Brouillon indisponible. Actualisez pour réessayer.";}
  else if(sellerServerDraft){
    status.textContent="Brouillon enregistré : "+(sellerServerDraft.title||"Sans titre")+" · version "+sellerServerDraft.revision+".";
    if(sellerEditingDraft?.id===sellerServerDraft.id&&sellerEditingDraft.revision!==sellerServerDraft.revision)
      status.textContent+=" Une version plus récente existe : reprenez-la avant d’enregistrer.";
  }else status.textContent="Aucun brouillon enregistré.";
  updateSellerDraftControls();
}
function renderSellerNotifications(payload,owner) {
  const list=document.querySelector("#seller-notifications-list"),status=document.querySelector("#seller-notifications-status");
  list.replaceChildren();
  const items=Array.isArray(payload.items)?payload.items:[];
  status.textContent=String(payload.unreadCount||0)+" non lue(s) · jusqu’à 20 décisions, non lues en priorité.";
  if(!items.length){status.textContent="Aucune décision de modération à afficher.";return;}
  for(const item of items){
    const card=document.createElement("article");card.className="seller-deposit-card seller-notification";
    const title=document.createElement("strong");title.textContent=item.title;
    const label=document.createElement("p");label.textContent=({approved:"Produit approuvé",rejected:"Produit refusé",requested_changes:"Modifications demandées"}[item.action]||"Décision de modération")+(item.readAt?" · Lue":" · Nouvelle");
    card.append(title,label);
    if(item.reason){const reason=document.createElement("small");reason.textContent="Motif : "+item.reason;card.append(reason);}
    if(!item.readAt){
      const read=document.createElement("button");read.type="button";read.className="btn-small";read.textContent="Marquer comme lue";
      read.addEventListener("click",async()=>{
        if(!idToken||currentUser?.id!==owner||read.disabled)return;
        read.disabled=true;
        try{
          const receipt=await api("/api/me/seller-notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({eventId:item.id})});
          if(currentUser?.id!==owner||!card.isConnected)return;
          if(receipt.eventId!==item.id||!receipt.readAt)throw new Error("Confirmation de lecture invalide.");
          read.remove();label.textContent=label.textContent.replace(/ · Nouvelle$/," · Lue");
          // Explicit refresh after a read; no timers or background polling.
          await refreshSellerWorkspace();
        }catch(error){if(currentUser?.id===owner&&card.isConnected){read.disabled=false;notify(error.message);}}
      });
      card.append(read);
    }
    list.append(card);
  }
}
async function refreshSellerWorkspace() {
  if(!sellerWorkspaceEnabled)return;
  const owner=idToken?currentUser?.id||null:null;
  // Clear private presentation even while an earlier submission is busy.
  // A same-owner refresh must not invalidate an outstanding save receipt.
  if(sellerSubmissionBusy&&sellerWorkspaceOwner===owner)return;
  const requestId=++sellerWorkspaceRequestId;
  const list=document.querySelector("#seller-notifications-list"),status=document.querySelector("#seller-notifications-status");
  if(sellerWorkspaceOwner!==owner){
    // Never expose a restored draft from a previous authenticated account.
    if(sellerWorkspaceOwner&&sellerEditingDraft&&!pendingUploadProductId&&!sellerProposalAttempt&&!sellerRecovery){
      document.querySelector("#seller-form").reset();
      clearSellerCoverPreview();
      syncSellerMediaConsent();
      document.querySelector("#media-summary").textContent="Aucun fichier sélectionné.";
    }
    sellerWorkspaceOwner=owner;sellerServerDraft=null;sellerEditingDraft=null;sellerDraftLoaded=false;
    list.replaceChildren();
    status.textContent=owner?"Chargement de vos notifications…":"Connectez-vous pour consulter vos notifications.";
    renderSellerDraftStatus();
  }
  if(!owner||!idToken){status.textContent="Connectez-vous pour consulter vos notifications.";renderSellerDraftStatus();return;}
  if(sellerSubmissionBusy)return;
  const [draft,notifications]=await Promise.allSettled([
    api("/api/me/seller-draft",{cache:"no-store"}),
    api("/api/me/seller-notifications",{cache:"no-store"})
  ]);
  if(currentUser?.id!==owner||requestId!==sellerWorkspaceRequestId)return;
  sellerDraftLoaded=draft.status==="fulfilled"&&Object.hasOwn(draft.value,"draft");
  if(sellerDraftLoaded)sellerServerDraft=draft.value.draft;
  else sellerServerDraft=null;
  renderSellerDraftStatus();
  if(notifications.status==="fulfilled")renderSellerNotifications(notifications.value,owner);
  else{list.replaceChildren();status.textContent="Notifications indisponibles. Actualisez pour réessayer.";}
}
async function saveSellerDraft() {
  const form=document.querySelector("#seller-form");
  if(!sellerWorkspaceEnabled||!sellerDraftLoaded||!idToken||!currentUser?.canSubmitFormation||currentUser.id!==sellerWorkspaceOwner||
    sellerSubmissionBusy||sellerRecovery||sellerProposalAttempt||pendingUploadProductId)return;
  if(sellerServerDraft&&sellerEditingDraft?.id!==sellerServerDraft.id){notify("Reprenez le brouillon déjà enregistré.");return;}
  const owner=currentUser.id,fields=sellerDraftFields(form);
  // Preserve a new id across an uncertain save; never create a second draft.
  if(!sellerEditingDraft)sellerEditingDraft={id:crypto.randomUUID(),revision:0};
  const attempt={id:sellerEditingDraft.id,revision:sellerEditingDraft.revision,...fields};
  sellerSubmissionBusy=true;updateSellerFormLock();
  // Invalidate an earlier GET so it cannot replace the newly saved receipt.
  ++sellerWorkspaceRequestId;
  try{
    const reply=await api("/api/me/seller-draft",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(attempt)});
    if(currentUser?.id!==owner||!idToken)return;
    const saved=reply.draft;
    if(saved?.id!==attempt.id||!Number.isSafeInteger(saved.revision)||saved.revision<1||
      ![attempt.revision,attempt.revision+1].includes(saved.revision)||!sellerDraftMatches(saved,fields))
      throw new Error("Confirmation du brouillon incohérente.");
    sellerServerDraft=saved;sellerEditingDraft=saved;sellerDraftLoaded=true;
    notify("Brouillon enregistré. Les fichiers ne sont pas envoyés.");
  }catch(error){if(currentUser?.id===owner)notify(error.message);}
  finally{
    sellerSubmissionBusy=false;updateSellerFormLock();
    if(currentUser?.id===owner&&idToken)renderSellerDraftStatus();
    else await refreshSellerWorkspace();
  }
}
function resumeSellerDraft() {
  if(!sellerWorkspaceEnabled||!sellerDraftLoaded||!sellerServerDraft||!idToken||currentUser?.id!==sellerWorkspaceOwner||
    sellerSubmissionBusy||sellerRecovery||sellerProposalAttempt||pendingUploadProductId)return;
  const form=document.querySelector("#seller-form"),fields=sellerDraftFields(form);
  if(document.querySelector("#media-files").files.length||currentSellerCover()){notify("Retirez d’abord les fichiers sélectionnés.");return;}
  if((fields.title||fields.description)&&!sellerDraftMatches(fields,sellerServerDraft)&&
    !window.confirm("Remplacer les informations saisies par le brouillon enregistré ?"))return;
  const draft=sellerServerDraft;
  form.elements.namedItem("title").value=draft.title;
  form.elements.namedItem("description").value=draft.description;
  form.elements.namedItem("category").value=draft.category;
  form.elements.namedItem("price").value=draft.priceMga??"";
  sellerEditingDraft=draft;
  renderSellerDraftStatus();
  form.elements.namedItem("title").focus();
  notify("Brouillon retrouvé. Sélectionnez vos fichiers lorsque vous êtes prêt.");
}
document.querySelector("#seller-draft-save")?.addEventListener("click",saveSellerDraft);
document.querySelector("#seller-draft-resume")?.addEventListener("click",resumeSellerDraft);
document.querySelector("#seller-workspace-refresh")?.addEventListener("click",refreshSellerWorkspace);

function sellerPlanFilename(value) {
  const cleaned=String(value||"file").replace(/[\\/\x00-\x1f\x7f]/g,"_").replace(/^\.+/,"").trim().slice(0,180);
  return cleaned||"file";
}
function makeSellerPlan(files,coverFile) {
  return files.map(file=>({mediaId:crypto.randomUUID(),filename:sellerPlanFilename(file.name),byteSize:file.size,cover:file===coverFile}));
}
function sameSellerPlan(actual,expected) {
  return JSON.stringify(actual.map(({mediaId,filename,byteSize,cover})=>({mediaId,filename,byteSize,cover})))===JSON.stringify(expected);
}
function seedSellerPlanIds(attempt,files,coverFile) {
  const plan=attempt.product.plan;
  if(!plan)return;
  if(plan.length!==files.length||plan.some((item,index)=>item.filename!==sellerPlanFilename(files[index].name)||item.byteSize!==files[index].size||item.cover!==(files[index]===coverFile)))throw new Error("La sélection ne correspond plus au lot.");
  for(const [index,file] of files.entries())pendingMultipartMediaIds.set((file===coverFile?"cover:":"content:")+fileSignature(file),plan[index].mediaId);
}
async function loadSellerPlan(productId,region,button) {
  if(!idToken||!currentUser||sellerSubmissionBusy)return;
  const owner=currentUser.id;
  button.disabled=true;region.hidden=false;region.textContent="Chargement du lot privé…";
  try{
    const payload=await api("/api/products/"+encodeURIComponent(productId)+"/plan");
    if(currentUser?.id!==owner||!region.isConnected)return;
    if(payload.productId!==productId||!Array.isArray(payload.items))throw new Error("Lot incohérent.");
    region.replaceChildren();
    for(const item of payload.items){
      const row=document.createElement("div");row.className="verified-transfer planned-file";
      const title=document.createElement("strong");title.textContent=(item.cover?"Couverture · ":"")+item.filename;
      const detail=document.createElement("small");
      detail.textContent=formatBytes(item.byteSize)+" · "+({recorded:"Enregistré",transferring:"Transfert à reprendre",not_started:"Non commencé",reconcile:"À réconcilier"}[item.state]||"Statut à vérifier");
      row.append(title,detail);
      if(item.state==="not_started"&&payload.status==="pending"&&verifiedMultipartResumeEnabled&&currentUser?.canSubmitFormation&&(!item.cover||productCoversEnabled)){
        const label=document.createElement("label");label.textContent="Resélectionnez le fichier prévu (aucun octet encore reçu)";
        const input=document.createElement("input");input.type="file";label.append(input);
        if(item.cover)input.accept="image/jpeg,image/png,image/webp";
        // Copy the visible, current provisional notice as text; not HTML.
        const notice=document.createElement("div");notice.className="planned-file-notice";
        const original=document.querySelector("#media-scan-consent");
        if(!original?.parentElement?.parentElement)throw new Error("Notice de contrôle indisponible.");
        for(const paragraph of original.parentElement.parentElement.querySelectorAll("p")){
          const copy=document.createElement("p");copy.textContent=paragraph.textContent;notice.append(copy);
        }
        const consentLabel=document.createElement("label");consentLabel.className="checkbox-label";
        const consent=document.createElement("input");consent.type="checkbox";consentLabel.append(consent,document.createTextNode(original.parentElement.textContent.trim()));
        const action=document.createElement("button");action.type="button";action.className="btn-small";action.textContent="Transférer ce fichier";action.disabled=true;
        const status=document.createElement("p");status.setAttribute("role","status");
        const sync=()=>{action.disabled=input.files.length!==1||!consent.checked;};
        input.addEventListener("change",sync);consent.addEventListener("change",sync);
        action.addEventListener("click",()=>startPlannedSellerFile(productId,item,input,consent,action,status,owner));
        row.append(label,notice,consentLabel,action,status);
      }else if(item.state==="transferring"){
        const help=document.createElement("small");help.textContent="Utilisez « Retrouver les transferts vérifiables » pour continuer les blocs manquants.";row.append(help);
      }else if(item.state==="reconcile"){
        const help=document.createElement("small");help.textContent="Le transfert doit être réconcilié avant tout nouvel envoi.";row.append(help);
      }
      region.append(row);
    }
  }catch(error){if(currentUser?.id===owner&&region.isConnected)region.textContent=error.message;}
  finally{button.disabled=false;}
}
async function startPlannedSellerFile(productId,item,input,consent,button,status,owner) {
  if(!idToken||currentUser?.id!==owner||!currentUser?.canSubmitFormation||!verifiedMultipartResumeEnabled||sellerSubmissionBusy||pendingUploadProductId||sellerProposalAttempt)return;
  const file=input.files[0];
  if(input.files.length!==1||!file||file.size!==item.byteSize||sellerPlanFilename(file.name)!==item.filename||!consent.checked){
    status.textContent="Choisissez le fichier prévu, de même nom et taille, puis acceptez la notice.";return;
  }
  const assertSession=()=>{if(!idToken||currentUser?.id!==owner)throw new Error("Reconnectez le compte à l’origine du dépôt.");};
  sellerSubmissionBusy=true;sellerSelectionRevision++;
  input.disabled=true;consent.disabled=true;button.disabled=true;updateSellerFormLock();
  try{
    if(item.cover){if(!productCoversEnabled)throw new Error("Couverture indisponible.");validateSellerCover(file);}
    const fresh=await api("/api/products/"+encodeURIComponent(productId)+"/plan");
    assertSession();
    const same=fresh.items?.find(x=>x.mediaId===item.mediaId);
    if(fresh.productId!==productId||fresh.status!=="pending"||!same||same.state!=="not_started"||same.filename!==item.filename||same.byteSize!==item.byteSize||same.cover!==item.cover)throw new Error("Le lot a changé. Actualisez Mes dépôts.");
    await uploadSellerMedia(productId,file,(sent,total)=>{status.textContent="Transfert : "+formatBytes(sent)+" / "+formatBytes(total);},null,item.mediaId,true,{
      verified:true,cover:item.cover===true,assertSession,onHashProgress:(read,total)=>{status.textContent="Vérification : "+formatBytes(read)+" / "+formatBytes(total);}
    });
    assertSession();status.textContent="Fichier enregistré. Le contrôle de sécurité reste obligatoire.";notify("Fichier du lot enregistré.");
  }catch(error){if(currentUser?.id===owner)status.textContent=error.message+" Actualisez le lot avant de réessayer.";}
  finally{
    sellerSubmissionBusy=false;input.disabled=false;consent.disabled=false;
    // Refresh state after any attempted write; never blindly recreate.
    button.disabled=true;updateSellerFormLock();
    if(currentUser?.id===owner)renderSellerDeposits();
  }
}
async function loadVerifiedSellerTransfers(productId, region, button) {
  if(!verifiedMultipartResumeEnabled||!currentUser?.canSubmitFormation||!idToken||sellerSubmissionBusy)return;
  const owner=currentUser.id;
  button.disabled=true;
  region.hidden=false;
  region.textContent="Recherche des transferts…";
  try{
    const payload=await multipartRequest(productId,"GET",null,"?transfers=1");
    if(currentUser?.id!==owner||!region.isConnected)return;
    region.replaceChildren();
    const items=Array.isArray(payload.items)?payload.items:[];
    if(!items.length){
      region.textContent="Aucun transfert vérifiable actuellement. Les anciens transferts ou consentements à renouveler nécessitent une réconciliation; aucun doublon ne sera créé.";
      return;
    }
    for(const item of items){
      const row=document.createElement("div");row.className="verified-transfer";
      const title=document.createElement("strong");title.textContent=(item.cover===true?"Couverture · ":"")+item.filename;
      const detail=document.createElement("small");detail.textContent=formatBytes(item.totalSize)+" · "+item.uploadedCount+"/"+item.partCount+" blocs reconnus";
      const label=document.createElement("label");label.textContent="Resélectionnez le fichier d’origine";
      const input=document.createElement("input");input.type="file";label.append(input);
      const action=document.createElement("button");action.type="button";action.className="btn-small";action.textContent="Vérifier et reprendre";action.disabled=true;
      const status=document.createElement("p");status.setAttribute("role","status");
      input.addEventListener("change",()=>{action.disabled=input.files.length!==1;status.textContent="";});
      action.addEventListener("click",()=>recoverVerifiedSellerTransfer(productId,item,input,action,status));
      row.append(title,detail,label,action,status);region.append(row);
    }
  }catch(error){
    if(currentUser?.id===owner&&region.isConnected)region.textContent=error.message+" Aucun transfert n’a été recréé.";
  }finally{button.disabled=false;}
}

async function recoverVerifiedSellerTransfer(productId,item,input,button,status) {
  if(!verifiedMultipartResumeEnabled||!currentUser?.canSubmitFormation||!idToken||sellerSubmissionBusy||pendingUploadProductId||sellerProposalAttempt)return;
  const file=input.files[0];
  if(!file||input.files.length!==1||file.size!==item.totalSize){
    status.textContent="Sélectionnez le fichier d’origine de la taille exacte indiquée.";return;
  }
  const owner=currentUser.id;
  const assertSession=()=>{if(!idToken||currentUser?.id!==owner)throw new Error("Reconnectez le compte à l’origine du dépôt.");};
  sellerSubmissionBusy=true;
  sellerSelectionRevision++;
  input.disabled=true;button.disabled=true;
  updateSellerFormLock();
  let completed=false;
  try{
    await uploadSellerMedia(productId,file,(sent,total)=>{
      status.textContent="Transfert : "+formatBytes(sent)+" / "+formatBytes(total)+" reconnus.";
    },null,item.mediaId,false,{
      verified:true,resumeOnly:true,cover:item.cover===true,assertSession,
      onHashProgress:(read,total)=>{status.textContent="Vérification du fichier : "+formatBytes(read)+" / "+formatBytes(total)+".";}
    });
    assertSession();
    status.textContent="Fichier enregistré. Il reste privé jusqu’au contrôle et à la modération.";
    completed=true;
    notify("Transfert repris et confirmé.");
  }catch(error){
    if(currentUser?.id===owner)status.textContent=error.message+" Le dépôt est conservé; aucun nouveau transfert automatique.";
  }finally{
    sellerSubmissionBusy=false;
    input.disabled=false;button.disabled=completed||input.files.length!==1;
    updateSellerFormLock();
    if(completed&&currentUser?.id===owner)renderSellerDeposits();
  }
}

async function recoverEmptySellerDeposit(id,button) {
  if(!currentUser?.canSubmitFormation||sellerSubmissionBusy||pendingUploadProductId)return;
  if(sellerProposalAttempt){notify("Vérifiez d’abord la tentative en cours.");return;}
  const owner=currentUser.id;
  button.disabled=true;
  try{
    const result=await api("/api/me/seller-deposits?id="+encodeURIComponent(id));
    if(currentUser?.id!==owner||sellerSubmissionBusy||pendingUploadProductId||sellerProposalAttempt)return;
    const item=result.items?.[0];
    if(item?.id!==id||item.canCompleteEmpty!==true||item.status!=="pending"||item.fileCount!==0||item.unfinishedTransfers!==0)throw new Error("Ce dépôt a changé. Actualisez le suivi avant de continuer.");
    const form=document.querySelector("#seller-form");
    // Never silently discard a typed proposal or a selected file.
    if(form.elements.namedItem("title").value||form.elements.namedItem("description").value||document.querySelector("#media-files").files.length||currentSellerCover()){
      if(!sellerRecovery||sellerRecovery.id!==id)throw new Error("Terminez d'abord le formulaire actuel ou effacez volontairement sa sélection.");
    }
    sellerRecovery=item;
    form.elements.namedItem("title").value=item.title;
    form.elements.namedItem("description").value=item.description;
    form.elements.namedItem("category").value=item.category;
    form.elements.namedItem("price").value=item.priceMga;
    updateSellerFormLock();
    document.querySelector("#seller-message").textContent="Dépôt existant retrouvé. Ajoutez vos fichiers sans créer une nouvelle proposition.";
    document.querySelector("#media-files").focus();
  }catch(error){notify(error.message);}
  finally{button.disabled=false;}
}
document.querySelector("#seller-deposits-refresh").addEventListener("click",()=>renderSellerDeposits());
document.querySelector("#seller-deposits-more").addEventListener("click",()=>{if(sellerDepositNextOffset!==null)renderSellerDeposits({append:true});});
document.querySelector("#seller-deposits-list").addEventListener("click",event=>{
  const button=event.target.closest("[data-seller-resume]");
  if(button)recoverEmptySellerDeposit(button.dataset.sellerResume,button);
});
document.querySelector("#seller-recovery-clear").addEventListener("click",()=>{
  if(sellerSubmissionBusy||pendingUploadProductId||(!sellerRecovery&&!sellerProposalAttempt))return;
  if(sellerProposalAttempt){
    if(!window.confirm("Quitter cette tentative ? Un dépôt déjà enregistré reste dans Mes dépôts. Aucun fichier du serveur ne sera supprimé."))return;
    sellerProposalAttempt=null;
  }else if(document.querySelector("#media-files").files.length||currentSellerCover()){
    notify("Retirez d'abord les fichiers sélectionnés.");return;
  }
  sellerRecovery=null;
  sellerEditingDraft=null;
  document.querySelector("#seller-form").reset();
  clearSellerCoverPreview();
  document.querySelector("#media-scan-consent").required=false;
  document.querySelector("#media-summary").textContent="Aucun fichier sélectionné.";
  document.querySelector("#seller-message").textContent="Le dépôt précédent est conservé sur votre compte.";
  updateSellerFormLock();
});
function renderModeration() {
  renderWithdrawalReview();
  const list = document.querySelector("#moderation-list");
  const scannerWarning = document.querySelector("#moderation-scanner-warning");
  const scannerWarningText = document.querySelector("#moderation-scanner-warning-text");
  if (!idToken) {
    list.innerHTML = '<div class="empty-state">Connectez-vous avec un compte autorisé pour consulter la modération.</div>';
    document.querySelector("#pending-count").textContent = "0";
    if (scannerWarning) scannerWarning.hidden = true;
    return;
  }
  if (scannerWarning) scannerWarning.hidden = true;
  list.innerHTML = '<div class="empty-state">Chargement de la file sécurisée…</div>';
  return Promise.all([
    api("/api/admin/moderation"),
    api("/api/health").catch(() => null)
  ]).then(([{ items = [], scanPolicyApproved }, health]) => {
    const scannerState = ["github-actions-queue", "configured"].includes(health?.mediaScanDispatch)
      ? "configured" : "not-configured";
    if (scannerWarning && scannerWarningText) {
      scannerWarning.hidden = false;
      if (scanPolicyApproved !== true) {
        scannerWarningText.textContent = "Analyse privée indisponible. Les validations de confidentialité et de consentement sont requises avant tout envoi.";
      } else if (!health) {
        scannerWarningText.textContent = "Le statut de la file GitHub Actions est indisponible. Par prudence, les fichiers restent privés et l’approbation est bloquée.";
      } else if (scannerState !== "configured") {
        scannerWarningText.textContent = "File GitHub Actions non configurée : les fichiers restent privés. Configurez le secret Runner et le secret callback Preview avant de mettre une analyse en file.";
      } else {
        scannerWarningText.textContent = "File d’analyse GitHub Actions configurée côté Preview. L’activation du workflow et ses Secrets GitHub doivent encore être vérifiés. Les fichiers restent privés jusqu’à l’attestation antivirus et à la modération.";
      }
    }
    document.querySelector("#pending-count").textContent = items.length;
    list.innerHTML = items.length ? items.map(product => {
      const productMedia = Array.isArray(product.media) ? product.media : [];
      const canApprove = scanPolicyApproved === true && canAttemptMediaApproval(product.media, scannerState);
      const media = productMedia.map(file => {
        const safe = ["application/pdf", "video/mp4", "video/webm"].includes(file.mimeType) && file.reviewStatus === "pending";
        const label = file.cover===1||file.cover===true ? "Image de couverture" : file.mimeType === "application/pdf" ? "PDF" : file.mimeType === "video/mp4" ? "Vidéo MP4" : file.mimeType === "video/webm" ? "Vidéo WebM" : "Fichier non prévisualisable";
        const filename = escapeHtml(file.filename || "Fichier sans nom");
        const size = formatBytes(Number(file.byteSize) || 0);
        const jobState = file.scanJobStatus || "";
        const inspectionState = file.scanStatus || "";
        const scanLabel = jobState === "running" ? "Analyse en cours"
          : jobState === "pending" ? "En attente GitHub Actions"
          : inspectionState === "clean" ? (file.inspectionVerified === 1 ? "Inspection validée" : "Attestation incomplète")
          : inspectionState === "infected" ? "Fichier infecté"
          : inspectionState === "error" ? "Échec — à relancer"
          : "Pas encore analysé";
        const canQueueScan = scanPolicyApproved === true && currentUser?.role === "admin" &&
          scannerState === "configured" && file.reviewStatus === "pending" &&
          ["", "pending", "error"].includes(inspectionState) &&
          !["pending", "running"].includes(jobState);
        const scanAction = canQueueScan
          ? '<button class="btn-small" data-media-scan="1" data-media-id="' + escapeHtml(file.id) + '">Analyser via GitHub Actions</button>'
          : "";
        const previewAction = safe
          ? '<button class="btn-small media-preview" data-media-preview="1" data-media-id="' + escapeHtml(file.id) + '" data-media-type="' + escapeHtml(file.mimeType) + '">Voir le fichier</button>'
          : '<button class="btn-small" data-media-download="1" data-media-id="' + escapeHtml(file.id) + '" data-filename="' + filename + '">Télécharger pour examen</button>';
        return '<div class="review-media"><span><strong>' + escapeHtml(label) + '</strong> · ' + filename + ' · ' + size + '<br><small>' + escapeHtml(scanLabel) + '</small></span>' + previewAction + scanAction + '</div>';
      }).join("");
      const approvalTitle = canApprove
        ? "L’approbation reste soumise à une inspection clean durable vérifiée par le serveur."
        : scanPolicyApproved !== true ? "Approbation bloquée. Politique de traitement non validée."
        : scannerState !== "configured" ? "Approbation bloquée. Scanner indisponible."
        : "Un contenu hors couverture et une inspection complète de chaque fichier sont requis.";
      const approveButton = '<button class="btn-small approve" data-approve="' + escapeHtml(product.id) + '" title="' + escapeHtml(approvalTitle) + '"' + (canApprove ? "" : " disabled") + '>Approuver</button>';
      const rejectButton = '<button class="btn-small reject" data-reject="' + escapeHtml(product.id) + '">Refuser</button>';
      const seller = escapeHtml(product.seller);
      const category = escapeHtml(product.category);
      const price = money(product.priceMGA);
      return '<article class="moderation-card"><div><h3>' + escapeHtml(product.title) + '</h3><p>' + escapeHtml(product.description) + '</p><div class="moderation-meta">Vendeur : ' + seller + ' · ' + category + ' · ' + price + ' · ' + productMedia.length + ' fichier(s)</div><div class="review-media-list">' + (media || '<span class="moderation-meta">Aucun fichier joint.</span>') + '</div></div><div class="moderation-actions">' + approveButton + rejectButton + '</div></article>';
    }).join("") : '<div class="empty-state">Aucune proposition en attente.</div>';
  }).catch(error => {
    document.querySelector("#pending-count").textContent = "—";
    list.innerHTML = '<div class="empty-state">' + escapeHtml(error.message) + '</div>';
  });
}
function renderWithdrawalReview() {
  const panel = document.querySelector("#withdrawal-review-panel");
  const list = document.querySelector("#withdrawal-review-list");
  if (!panel || !list) return;
  if (!idToken || currentUser?.role !== "admin") {
    panel.hidden = true;
    list.innerHTML = "";
    return;
  }
  panel.hidden = false;
  list.innerHTML = '<div class="empty-state">Chargement de la file de conformité…</div>';
  api("/api/admin/withdrawals").then(({ items = [] }) => {
    list.innerHTML = items.length ? items.map(item => {
      const actionable = ["pending", "compliance_hold"].includes(item.status);
      const statusLabel = item.status === "pending" ? "En attente"
        : item.status === "compliance_hold" ? "Bloqué — revue conformité"
        : item.status === "approved" ? "Approbation antérieure — aucun versement disponible"
        : String(item.status || "inconnu");
      const amount = formatWalletUnits(String(item.currency || ""), Number(item.amountMinor));
      const actions = actionable
        ? `<form class="withdrawal-review-form" data-withdrawal-id="${escapeHtml(item.id)}">
            <label>Motif obligatoire de revue
              <input name="reason" type="text" minlength="5" maxlength="500" required placeholder="Décrivez le contrôle effectué">
            </label>
            <div class="moderation-actions">
              <button class="btn-small" type="button" data-withdrawal-action="hold">Maintenir le blocage</button>
              <button class="btn-small reject" type="button" data-withdrawal-action="reject">Refuser la demande</button>
            </div>
          </form>`
        : '<p class="moderation-meta">Aucune action de versement n’est disponible dans cette interface.</p>';
      return `<article class="moderation-card withdrawal-review-card">
        <div>
          <h3>${escapeHtml(item.displayName || "Membre")}</h3>
          <p><strong>${escapeHtml(amount)}</strong> · ${escapeHtml(statusLabel)}</p>
          <div class="moderation-meta">KYC : ${escapeHtml(item.kycStatus || "inconnu")} · Créée le ${escapeHtml(item.createdAt || "")}</div>
          <p class="moderation-meta">Motif actuel : ${escapeHtml(item.riskReason || "Aucun motif enregistré")}</p>
        </div>
        ${actions}
      </article>`;
    }).join("") : '<div class="empty-state">Aucune demande de retrait à examiner.</div>';
  }).catch(error => {
    list.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  });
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
  if (file.size <= 0) throw new Error(`${file.name}: le fichier est vide.`);
  const declared = typeof file.type === "string" ? file.type.toLowerCase() : "";
  return /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(declared) && declared.length <= 120
    ? declared : "application/octet-stream";
}
function classify(file) {
  const mimeType = uploadMime(file);
  return mimeType === "application/pdf" ? "pdf" : mimeType.startsWith("video/") ? "video" : "document";
}
function fileSignature(file) { return `${file.name}\u0000${file.size}\u0000${file.lastModified}\u0000${file.type}`; }
async function fetchPrivateMedia(path, options) {
  const session = currentUser;
  const response = await fetch(path, options);
  if (response.status === 401 && session && session === currentUser) endPageSession();
  return response;
}
async function multipartRequest(productId, method, body, query = "") {
  const options = {
    method,
    headers: { ...authHeaders(), ...(body instanceof Blob ? { "Content-Type":"application/octet-stream" } : { "Content-Type":"application/json" }) }
  };
  if (method !== "GET") options.body = body instanceof Blob ? body : JSON.stringify(body);
  const response = await fetchPrivateMedia(`/api/products/${encodeURIComponent(productId)}/media${query}`, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || `Erreur transfert (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return payload;
}
async function readSellerMediaReceipt(productId,mediaId,file,cover=false) {
  const response=await fetchPrivateMedia("/api/me/seller-deposits?id="+encodeURIComponent(productId)+"&mediaId="+encodeURIComponent(mediaId),{headers:authHeaders(),cache:"no-store"});
  if(response.status===404)return null;
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||"La confirmation du fichier reste indisponible.");
  const media=data.media;
  if(data.recorded!==true||media?.id!==mediaId||media.productId!==productId||media.byteSize!==file.size||Boolean(media.cover)!==cover||!["pending","approved","rejected"].includes(media.reviewStatus)){
    throw new Error("La confirmation reçue ne correspond pas au fichier. Ne recommencez pas le dépôt.");
  }
  return {media,recoveredReceipt:true};
}
// Read at most one 8 MiB slice into memory; no credentials, filenames or
// media bytes are persisted by the browser. SHA-256 commits to every chunk.
async function computeVerifiedFileManifest(file, onProgress, assertSession=()=>{}) {
  const partSize=8*1024*1024;
  if(!Number.isSafeInteger(file.size)||file.size<1||file.size>2*1024*1024*1024||!crypto.subtle)throw new Error("Vérification cryptographique indisponible pour ce fichier.");
  const hashes=[];
  onProgress?.(0,file.size);
  for(let offset=0;offset<file.size;offset+=partSize){
    assertSession();
    const end=Math.min(file.size,offset+partSize);
    const bytes=await file.slice(offset,end).arrayBuffer();
    if(bytes.byteLength!==end-offset)throw new Error("Le fichier sélectionné a changé.");
    const digest=await crypto.subtle.digest("SHA-256",bytes);
    assertSession();
    hashes.push([...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,"0")).join(""));
    onProgress?.(end,file.size);
  }
  return hashes;
}
async function uploadSellerMedia(productId, file, onProgress, existingUploadId = null, existingMediaId = null, checkReceipt = true, options = {}) {
  const mimeType = uploadMime(file);
  let uploadId=existingUploadId, mediaId=existingMediaId;
  const verified=options.verified===true, resumeOnly=options.resumeOnly===true, cover=options.cover===true;
  const assertSession=options.assertSession||(()=>{});
  let verifiedIdentity=false;
  try {
    assertSession();
    if(resumeOnly&&(!verified||!mediaId))throw new Error("Identité du transfert manquante.");
    if(cover&&(!verified||file.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(mimeType)))throw new Error("Couverture JPG, PNG ou WebP de 5 Mio maximum requise.");
    // An acknowledged completion may have lost its HTTP response. Ask the
    // owner-scoped receipt endpoint before trying to use an expired upload ID.
    if(mediaId&&checkReceipt&&!resumeOnly){
      const receipt=await readSellerMediaReceipt(productId,mediaId,file,cover);
      assertSession();
      if(receipt){onProgress?.(file.size,file.size);return receipt;}
    }
    let state=null, partHashes=null;
    if(verified){
      if(!mediaId)mediaId=crypto.randomUUID();
      partHashes=await computeVerifiedFileManifest(file,options.onHashProgress,assertSession);
      assertSession();
      if(resumeOnly||uploadId){
        const resumed=await multipartRequest(productId,"POST",{action:"resume",mediaId,partHashes},"?protocol=verified-v1");
        assertSession();
        if(resumed.mediaId!==mediaId||!resumed.uploadId||(uploadId&&resumed.uploadId!==uploadId)||resumed.verifiedResume!==true||Boolean(resumed.cover)!==cover)throw new Error("Identité du transfert inattendue.");
        uploadId=resumed.uploadId;state=resumed;verifiedIdentity=true;
      }
    }
    if(!uploadId){
      const started=await multipartRequest(productId,"POST",{
        action:"create",filename:file.name,mimeType,totalSize:file.size,
        ...(mediaId?{clientMediaId:mediaId}:{}),
        scanConsentAccepted:true,noticeVersion:"draft-2",consentVersion:"draft-2",
        ...(verified?{partHashes}:{}),...(cover?{cover:true}:{})
      },verified?"?protocol=verified-v1":"");
      assertSession();
      if(verified&&(started.verifiedResume!==true||Boolean(started.cover)!==cover))throw new Error("Le serveur n’a pas confirmé le protocole vérifié.");
      if(mediaId&&started.mediaId!==mediaId)throw new Error("Identité de transfert inattendue; vérifiez Mes dépôts.");
      uploadId=started.uploadId;mediaId=started.mediaId||mediaId;
      if(!uploadId)throw new Error("Identifiant de transfert indisponible.");
    }
    assertSession();
    if(!state)state=await multipartRequest(productId, "GET", null, "?uploadId="+encodeURIComponent(uploadId));
    assertSession();
    if(verified&&(state.verifiedResume!==true||state.mediaId!==mediaId||state.uploadId!==uploadId||state.totalSize!==file.size||state.partSize!==8*1024*1024||Boolean(state.cover)!==cover))throw new Error("Le transfert vérifié ne correspond pas au fichier.");
    if(!verified&&state.verifiedResume===true)throw new Error("Ce transfert exige une vérification cryptographique. Retrouvez-le dans Mes dépôts.");
    if(verified)verifiedIdentity=true;
    if(state.mediaId&&mediaId&&state.mediaId!==mediaId)throw new Error("Identité du fichier à vérifier.");
    mediaId=state.mediaId||mediaId;
    if((state.totalSize!==undefined&&state.totalSize!==file.size)||!Number.isSafeInteger(state.partSize)||state.partSize<=0||!Number.isSafeInteger(state.partCount)||state.partCount!==Math.ceil(file.size/state.partSize)||!Array.isArray(state.uploadedParts)||state.uploadedParts.some(n=>!Number.isSafeInteger(n)||n<1||n>state.partCount))throw new Error("État du transfert incompatible avec le fichier sélectionné.");
    const uploaded = new Set(state.uploadedParts);
    if(verified&&uploaded.size!==state.uploadedParts.length)throw new Error("Reçus de blocs incohérents.");
    const partBytes = number => Math.max(0, Math.min(state.partSize, file.size - (number - 1) * state.partSize));
    let confirmedBytes = [...uploaded].reduce((total, number) => total + partBytes(number), 0);
    onProgress?.(confirmedBytes, file.size);
    for (let partNumber = 1; partNumber <= state.partCount; partNumber++) {
      if (uploaded.has(partNumber)) continue;
      const start = (partNumber - 1) * state.partSize;
      const chunk = file.slice(start, Math.min(file.size, start + state.partSize));
      assertSession();
      try {
        const received=await multipartRequest(productId, "PUT", chunk, "?action=part&uploadId="+encodeURIComponent(uploadId)+"&partNumber="+partNumber);
        assertSession();
        if(verified&&(received.partNumber!==partNumber||typeof received.etag!=="string"||!received.etag)){
          const error=new Error("Reçu du bloc non confirmé.");
          error.partReceiptUnconfirmed=true;
          throw error;
        }
      } catch(error) {
        // A lost response is not proof that the provider or DB rejected
        // the part. Ask once for the same manifest's acknowledged state.
        // Never automatically repeat PUT, create, abort or complete here.
        const uncertain=error?.partReceiptUnconfirmed===true||
          ["TypeError","AbortError","TimeoutError"].includes(error?.name)||
          [408,502,503,504].includes(error?.status);
        if(!verified||!verifiedIdentity||!uncertain)throw error;
        try {
          assertSession();
          const receipt=await multipartRequest(productId,"POST",{action:"resume",mediaId,partHashes},"?protocol=verified-v1");
          assertSession();
          if(receipt.verifiedResume!==true||receipt.mediaId!==mediaId||receipt.uploadId!==uploadId||
              receipt.totalSize!==file.size||receipt.partSize!==state.partSize||receipt.partCount!==state.partCount||
              Boolean(receipt.cover)!==cover||!Array.isArray(receipt.uploadedParts)||
              receipt.uploadedParts.some(n=>!Number.isSafeInteger(n)||n<1||n>state.partCount))throw error;
          const acknowledged=new Set(receipt.uploadedParts);
          if(acknowledged.size!==receipt.uploadedParts.length||!acknowledged.has(partNumber)||
              [...uploaded].some(n=>!acknowledged.has(n)))throw error;
          for(const n of acknowledged)uploaded.add(n);
        } catch {
          // Preserve the original failure and the retry references below.
          throw error;
        }
      }
      uploaded.add(partNumber);
      confirmedBytes=[...uploaded].reduce((total,number)=>total+partBytes(number),0);
      onProgress?.(confirmedBytes, file.size);
    }
    try{
      assertSession();
      const completed=await multipartRequest(productId,"POST",{action:"complete",uploadId});
      assertSession();
      if(!completed.media?.id||(mediaId&&(completed.media.id!==mediaId||completed.media.productId!==productId||completed.media.byteSize!==file.size||Boolean(completed.media.cover)!==cover))){
        throw new Error("La confirmation du fichier est indisponible. Conservez ce dépôt pour vérification.");
      }
      return completed;
    }catch(error){
      // Do not issue a second create or complete merely because the response
      // was lost. At most one read-only receipt check; keep both references.
      if(mediaId&&(!verified||verifiedIdentity)){
        try{assertSession();const receipt=await readSellerMediaReceipt(productId,mediaId,file,cover);assertSession();if(receipt)return receipt;}
        catch{/* Preserve the original transfer error and retry references. */}
      }
      throw error;
    }
  } catch (error) {
    if(uploadId)error.uploadId=uploadId;
    if(mediaId)error.mediaId=mediaId;
    throw error;
  }
}
function renderUploadProgress({ phase, filename = "", fileIndex = 0, fileCount = 0, completedFiles = 0, sent = 0, total = 0 }) {
  const panel = document.querySelector("#upload-progress");
  const bar = document.querySelector("#upload-progress-bar");
  const label = document.querySelector("#upload-progress-label");
  const detail = document.querySelector("#upload-progress-detail");
  if (!panel || !bar || !label || !detail) return;
  panel.hidden = false;
  panel.dataset.state = phase;
  bar.hidden = phase === "error";
  bar.removeAttribute("value");
  bar.removeAttribute("aria-valuetext");
  if (phase === "complete") {
    bar.max = fileCount || 1;
    bar.value = bar.max;
    label.textContent = fileCount ? "Transferts confirmés" : "Proposition enregistrée";
    detail.textContent = fileCount ? `${fileCount} fichier(s) enregistré(s) dans le stockage privé. La modération reste nécessaire.` : "Le contenu a été proposé sans fichier joint et attend la modération.";
  } else if (phase === "error") {
    label.textContent = "Le dépôt n’est pas terminé";
    detail.textContent = `${completedFiles} sur ${fileCount} fichier(s) confirmé(s). Consultez le message ci-dessous avant de reprendre le même dépôt.`;
  } else if (phase === "uploading") {
    const acknowledged = Math.min(Math.max(0, sent), total);
    label.textContent = acknowledged === total && total > 0 ? `Finalisation de ${filename}…` : `Transfert de ${filename}…`;
    if (total > 0 && acknowledged < total) {
      bar.max = total;
      bar.value = acknowledged;
      bar.setAttribute("aria-valuetext", `${formatBytes(acknowledged)} sur ${formatBytes(total)}`);
    }
    detail.textContent = `Fichier ${fileIndex} sur ${fileCount} · ${formatBytes(acknowledged)} / ${formatBytes(total)} reconnus · ${completedFiles} fichier(s) confirmé(s).`;
  } else {
    label.textContent = "Préparation du dépôt…";
    detail.textContent = "La proposition est en cours d’enregistrement. Aucun fichier n’est encore confirmé.";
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
    notify("Wallet connecté à BNB Smart Chain.");
    renderProductCheckoutPanel();
  } catch (error) {
    if (error.code === 4001) notify("Connexion refusée dans le wallet.");
    else notify(error.message || "Connexion wallet impossible.");
  } finally { button.disabled = false; }
}
document.querySelector("#wallet-connect").addEventListener("click", () => {
  if (connectedWalletAddress) {
    connectedWalletAddress = null;
    document.querySelector("#wallet-status").textContent = "Adresse effacée de cette page; l’autorisation du wallet reste inchangée.";
    document.querySelector("#wallet-connect").textContent = "Connect Wallet";
    renderProductCheckoutPanel();
    return;
  }
  connectBscWallet();
});
if (window.ethereum?.on) window.ethereum.on("accountsChanged", accounts => {
  connectedWalletAddress = Array.isArray(accounts) && /^0x[0-9a-fA-F]{40}$/.test(accounts[0] || "") ? accounts[0] : null;
  document.querySelector("#wallet-status").textContent = connectedWalletAddress ? `Connecté · ${connectedWalletAddress.slice(0,6)}…${connectedWalletAddress.slice(-4)}` : "Wallet déconnecté.";
  document.querySelector("#wallet-connect").textContent = connectedWalletAddress ? "Effacer" : "Connect Wallet";
  renderProductCheckoutPanel();
});
if (window.ethereum?.on) window.ethereum.on("chainChanged", chainId => {
  if (chainId !== BSC_CHAIN_ID) { connectedWalletAddress = null; document.querySelector("#wallet-status").textContent = "Le wallet a changé de réseau. Reconnectez-le à BNB Chain."; document.querySelector("#wallet-connect").textContent = "Connect Wallet"; }
  renderProductCheckoutPanel();
});

document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.section) navigateShortcut({dataset:{go:button.dataset.view,section:button.dataset.section}});
  else setView(button.dataset.view);
}));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", event => {
  event.preventDefault();
  navigateShortcut(button);
}));
document.querySelector("#browse-button").addEventListener("click", () => document.querySelector("#catalogue-content").scrollIntoView({behavior:scrollBehavior()}));
document.querySelector("#filters").addEventListener("click", event => {
  const button = event.target.closest("[data-category]"); if (!button) return;
  activeCategory = button.dataset.category;
  document.querySelectorAll(".filter-chip").forEach(chip => {
    chip.classList.toggle("active", chip === button);
    chip.setAttribute("aria-pressed", String(chip === button));
  });
  loadCatalogue(true);
});
document.querySelector("#search-input").addEventListener("input", event => {
  query = event.target.value.trim();
  clearTimeout(catalogueSearchTimer);
  catalogueSearchTimer = setTimeout(() => loadCatalogue(true), 250);
});
document.querySelector("#catalogue-load-more").addEventListener("click", () => loadCatalogue(false));
for (const selector of ["#format-filter", "#budget-filter", "#catalogue-sort", "#duration-filter"]) {
  document.querySelector(selector)?.addEventListener("change", event => {
    if(event.currentTarget.checkValidity?.()===false){event.currentTarget.reportValidity();return;}
    clearTimeout(catalogueSearchTimer);loadCatalogue(true);
  });
}
document.querySelector("#catalogue-retry")?.addEventListener("click", () => { if (!catalogueLoading) loadCatalogue(true); });
document.querySelector("#catalogue-reset")?.addEventListener("click", () => {
  clearTimeout(catalogueSearchTimer);
  activeCategory = "Tous"; query = "";
  for (const [selector, value] of [["#search-input", ""], ["#format-filter", "all"], ["#budget-filter", ""], ["#catalogue-sort", "default"], ["#duration-filter", "all"]]) {
    const control = document.querySelector(selector);
    if (control) control.value = value;
  }
  document.querySelectorAll(".filter-chip").forEach(chip => {
    const active = chip.dataset.category === "Tous";
    chip.classList.toggle("active", active);
    chip.setAttribute("aria-pressed", String(active));
  });
  loadCatalogue(true);
});
document.addEventListener("error",event=>{
  if(event.target?.matches?.(".product-cover-photo,.detail-cover-photo"))event.target.hidden=true;
},true);
document.querySelector("#product-grid").addEventListener("click", event => {
  const button = event.target.closest("[data-product]"); if (!button) return;
  const product = allProducts().find(item => item.id === button.dataset.product);
  if (product) openProductDetail(product);
  else notify("Contenu introuvable");
});
document.querySelector("#product-detail-close").addEventListener("click", () => document.querySelector("#product-detail-dialog").close());
document.querySelector("#product-detail-dialog").addEventListener("click", async event => {
  if (event.target === event.currentTarget) { event.currentTarget.close(); return; }
  if (event.target.closest("#product-detail-papi-checkout")) await preparePapiCheckout();
  else if (event.target.closest("#product-detail-papi-status")) await refreshPapiPaymentStatus();
  else if (event.target.closest("#product-detail-checkout")) await prepareProductCheckout();
  else if (event.target.closest("#product-detail-connect-wallet")) { await connectBscWallet(); renderProductCheckoutPanel(); }
  else if (event.target.closest("#product-detail-pay")) await sendProductPayment();
  else if (event.target.closest("#product-detail-confirm")) await confirmProductPayment();
  else if (event.target.closest("#product-detail-renew-quote")) await prepareProductCheckout();
  else if (event.target.closest("#product-detail-library")) { document.querySelector("#product-detail-dialog").close(); setView("espace"); }
});
document.querySelector("#copy-referral").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(buildReferralUrl(location.origin, member.referralCode)); notify("Lien global copié."); }
  catch { notify("Copie non disponible dans ce navigateur."); }
});
function clearSellerCoverPreview() {
  if(selectedCoverPreviewUrl)URL.revokeObjectURL(selectedCoverPreviewUrl);
  selectedCoverPreviewUrl=null;
  const preview=document.querySelector("#seller-cover-preview");
  if(preview){preview.hidden=true;preview.removeAttribute("src");}
}
function currentSellerCover() {
  if(!productCoversEnabled||sellerRecovery?.hasCover)return null;
  return document.querySelector("#seller-cover-file")?.files[0]||null;
}
function syncSellerMediaConsent() {
  const consent=document.querySelector("#media-scan-consent");
  if(consent)consent.required=Boolean(document.querySelector("#media-files")?.files.length||currentSellerCover());
}
function validateSellerCover(file) {
  if(file&&(!Number.isSafeInteger(file.size)||file.size<=0||file.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type)))throw new Error("Choisissez une image JPG, PNG ou WebP de 5 Mio maximum.");
}
document.querySelector("#seller-cover-file")?.addEventListener("change",event=>{
  clearSellerCoverPreview();
  try{
    const file=currentSellerCover();validateSellerCover(file);
    if(file){
      selectedCoverPreviewUrl=URL.createObjectURL(file);
      const preview=document.querySelector("#seller-cover-preview");
      preview.src=selectedCoverPreviewUrl;preview.hidden=false;
    }
  }catch(error){event.target.value="";notify(error.message);}
  syncSellerMediaConsent();
});
document.querySelector("#media-files").addEventListener("change", async event => {
  if(pendingUploadProductId||sellerSubmissionBusy)return;
  const revision=++sellerSelectionRevision;
  let media;
  try {
    const files=[...event.target.files];
    validateSellerFileSelection(files);
    media=await collectMedia(files);
  }catch(error){
    if(revision!==sellerSelectionRevision)return;
    event.target.value="";
    syncSellerMediaConsent();
    document.querySelector("#media-summary").textContent=error.message;
    return;
  }
  if(revision!==sellerSelectionRevision||pendingUploadProductId||sellerSubmissionBusy)return;
  syncSellerMediaConsent();
  const stats = getContentStats(media);
  const names = media.map(item => escapeHtml(item.name) + (item.type === "video" ? " · " + formatDuration(item.durationSeconds) : "")).join("<br>");
  document.querySelector("#media-summary").innerHTML = media.length ? names + `<hr><strong>${stats.videos} vidéo(s)</strong> · <strong>${stats.documents} document(s)</strong> · ${formatDuration(stats.durationSeconds)} · ${formatBytes(stats.bytes)}<br><small>Informations calculées depuis les fichiers sélectionnés.</small>` : "Aucun fichier sélectionné.";
});
async function readSellerProposalReceipt(attempt) {
  let result;
  try { result=await api("/api/me/seller-deposits?id="+encodeURIComponent(attempt.id)); }
  catch(error) { if(error.status===404)return null;throw error; }
  const item=result.items?.[0], original=attempt.product;
  if(item?.id!==attempt.id||item.status!=="pending"||(!original.plan&&item.canCompleteEmpty!==true)||item.fileCount!==0||item.unfinishedTransfers!==0||
    item.title!==original.title||item.description!==original.description||item.category!==original.category||item.priceMga!==original.priceMga){
    throw new Error("Ce dépôt est enregistré mais a changé. Consultez Mes dépôts avant toute nouvelle soumission.");
  }
  if(original.plan){
    const saved=await api("/api/products/"+encodeURIComponent(attempt.id)+"/plan");
    if(saved.productId!==attempt.id||saved.status!=="pending"||!Array.isArray(saved.items)||!sameSellerPlan(saved.items,original.plan)||saved.items.some(x=>x.state!=="not_started"))throw new Error("Le lot enregistré a changé. Consultez Mes dépôts.");
  }
  return item;
}

document.querySelector("#seller-form").addEventListener("submit", async event => {
  event.preventDefault();
  if(candidateMetadataOnly){notify("Le dépôt de fichiers n’est pas encore ouvert dans cet environnement.");return;}
  if (!idToken || !currentUser) { notify("Connectez-vous avec Google avant de proposer un contenu."); return; }
  if (sellerSubmissionBusy) return;
  if (!currentUser.canSubmitFormation) { notify("Une formation vidéo payée est nécessaire pour proposer un contenu."); return; }
  const form = event.currentTarget;
  const submitButton = form.querySelector("button[type=submit]");
  const fileInput = document.querySelector("#media-files");
  const selectedFiles = pendingUploadProductId ? pendingUploadFiles.filter(file=>file!==pendingCoverFile) : (sellerProposalAttempt?.files || [...fileInput.files]);
  const coverFile = pendingUploadProductId ? pendingCoverFile : (sellerProposalAttempt ? sellerProposalAttempt.coverFile||null : currentSellerCover());
  const transferFiles = coverFile ? [coverFile,...selectedFiles] : selectedFiles;
  const scanConsent = document.querySelector("#media-scan-consent");
  if (transferFiles.length && !scanConsent?.checked) {
    notify("Acceptez l'information sur le contrôle de sécurité pour chaque fichier avant le transfert.");
    scanConsent?.focus();
    return;
  }
  const message = document.querySelector("#seller-message");
  const product = sellerRecovery || sellerProposalAttempt?.product || (() => {
    const data = new FormData(form);
    return { title:String(data.get("title")).trim(), description:String(data.get("description")).trim(), category:String(data.get("category")), priceMga:Number(data.get("price")) };
  })();
  if (!pendingUploadProductId && (product.title.length < 4 || product.title.length > 120 || product.description.length < 20 || product.description.length > 5000 || !["Business","Numérique","Design","Développement"].includes(product.category) || !Number.isSafeInteger(product.priceMga) || product.priceMga < 1000 || product.priceMga > 100000000)) {
    notify("Vérifiez les champs du formulaire."); return;
  }
  try {
    validateSellerFileSelection(selectedFiles);
    validateSellerCover(coverFile);
    if(coverFile&&!productCoversEnabled)throw new Error("Le transfert de couverture est momentanément indisponible.");
    selectedFiles.forEach(uploadMime);
    if (sellerRecovery && !selectedFiles.length) throw new Error("Ajoutez au moins un fichier au dépôt existant.");
  } catch (error) { notify(error.message); return; }

  if(!pendingUploadProductId&&!sellerRecovery&&!sellerProposalAttempt&&sellerEditingDraft){
    if(currentUser.id!==sellerWorkspaceOwner||sellerEditingDraft.revision<1||!sellerDraftMatches(sellerEditingDraft,product)){
      notify("Enregistrez les modifications du brouillon avant de soumettre.");return;
    }
  }
  const uploadOwner=currentUser.id;
  const assertUploadSession=()=>{if(!idToken||currentUser?.id!==uploadOwner)throw new Error("Reconnectez le compte à l’origine du dépôt.");};
  sellerSubmissionBusy = true;
  sellerSelectionRevision++;
  updateSellerFormLock();
  submitButton.textContent = "Enregistrement et transfert…";
  renderUploadProgress({ phase: "preparing", fileCount: transferFiles.length });
  try {
    if (!pendingUploadProductId && sellerRecovery) {
      const fresh = await api("/api/me/seller-deposits?id="+encodeURIComponent(sellerRecovery.id));
      const item = fresh.items?.[0];
      if (item?.id !== sellerRecovery.id || item.canCompleteEmpty !== true || item.fileCount !== 0 || item.unfinishedTransfers !== 0) throw new Error("Ce dépôt a changé. Vérifiez son état avant de continuer.");
      pendingUploadProductId = item.id;
      pendingUploadFiles = transferFiles;
      pendingCoverFile = coverFile;
      uploadedPendingFiles = new Set();
    }
    if (!pendingUploadProductId && sellerProposalAttempt) {
      if (sellerProposalAttempt.ownerId!==currentUser.id) throw new Error("Reconnectez le compte à l'origine du dépôt.");
      const receipt=await readSellerProposalReceipt(sellerProposalAttempt);
      if(receipt){
        assertUploadSession();
        seedSellerPlanIds(sellerProposalAttempt,transferFiles,coverFile);
        pendingUploadProductId=receipt.id;
        pendingUploadFiles=transferFiles;
        pendingCoverFile=coverFile;
        uploadedPendingFiles=new Set();
        sellerProposalAttempt=null;
      }
    }
    if (!pendingUploadProductId) {
      if (!sellerTurnstileToken) throw new Error("Validez la vérification anti-robot avant la soumission.");
      const turnstileToken = sellerTurnstileToken;
      sellerTurnstileToken = "";
      if (sellerTurnstileWidgetId !== null) window.turnstile?.reset(sellerTurnstileWidgetId);
      const isFirstAttempt=!sellerProposalAttempt;
      if(!sellerProposalAttempt){
        const submitted= sellerSubmissionPlanEnabled&&selectedFiles.length?{...product,plan:makeSellerPlan(transferFiles,coverFile)}:product;
        sellerProposalAttempt={id:sellerEditingDraft?.id||crypto.randomUUID(),ownerId:currentUser.id,product:submitted,files:selectedFiles,coverFile};
      }
      let created;
      try {
        created=await api("/api/products"+(sellerProposalAttempt.product.plan?"?protocol=planned-v1":""), {
          method:"POST",
          headers:{ "Content-Type":"application/json", "X-Turnstile-Token":turnstileToken, "Idempotency-Key":sellerProposalAttempt.id },
          body:JSON.stringify(sellerProposalAttempt.product)
        });
      }catch(error){
        // Definite pre-insert validation/auth refusal on the first call
        // allows correction. Never discard a previously uncertain attempt.
        if(isFirstAttempt&&([400,401,403,415].includes(error.status)||(sellerEditingDraft&&error.status===409)))sellerProposalAttempt=null;
        throw error;
      }
      assertUploadSession();
      if (created.product?.id!==sellerProposalAttempt.id||created.product?.status!=="pending"||Boolean(created.planned)!==Boolean(sellerProposalAttempt.product.plan)) throw new Error("La confirmation du dépôt est incertaine. Vérifiez Mes dépôts avant de recommencer.");
      seedSellerPlanIds(sellerProposalAttempt,transferFiles,coverFile);
      pendingUploadProductId = created.product.id;
      pendingUploadFiles = transferFiles;
      pendingCoverFile = coverFile;
      uploadedPendingFiles = new Set();
      sellerProposalAttempt=null;
    }
    for (const [index, file] of pendingUploadFiles.entries()) {
      const isCover=file===pendingCoverFile;
      const signature = (isCover?"cover:":"content:")+fileSignature(file);
      if (uploadedPendingFiles.has(signature)) continue;
      message.textContent = `Transfert de ${file.name}…`;
      renderUploadProgress({ phase: "uploading", filename: file.name, fileIndex: index + 1, fileCount: pendingUploadFiles.length, completedFiles: uploadedPendingFiles.size, total: file.size });
      const retryFile=pendingMultipartMediaIds.has(signature);
      if(!retryFile)pendingMultipartMediaIds.set(signature,crypto.randomUUID());
      const result = await uploadSellerMedia(pendingUploadProductId, file, (sent, total) => {
        message.textContent = `Transfert de ${file.name} : ${formatBytes(sent)} / ${formatBytes(total)}…`;
        renderUploadProgress({ phase: "uploading", filename: file.name, fileIndex: index + 1, fileCount: pendingUploadFiles.length, completedFiles: uploadedPendingFiles.size, sent, total });
      }, pendingMultipartIds.get(signature) || null, pendingMultipartMediaIds.get(signature) || null,retryFile,{
        verified:verifiedMultipartResumeEnabled,cover:isCover,assertSession:assertUploadSession,
        onHashProgress:(read,total)=>{
          message.textContent="Vérification de "+file.name+" : "+formatBytes(read)+" / "+formatBytes(total)+"…";
        }
      });
      pendingMultipartIds.delete(signature);
      pendingMultipartMediaIds.delete(signature);
      uploadedPendingFiles.add(signature);
    }
    const totalConfirmed = uploadedPendingFiles.size;
    const uploadedCover = Boolean(pendingCoverFile);
    const uploadedCount = totalConfirmed - (uploadedCover?1:0);
    renderUploadProgress({ phase: "complete", fileCount: totalConfirmed });
    form.reset();
    clearSellerCoverPreview();
    document.querySelector("#media-scan-consent").required = false;
    sellerRecovery = null;
    sellerEditingDraft = null;
    sellerProposalAttempt = null;
    pendingUploadProductId = null;
    pendingUploadFiles = [];
    pendingCoverFile = null;
    uploadedPendingFiles = new Set();
    pendingMultipartIds = new Map();
    pendingMultipartMediaIds = new Map();
    document.querySelector("#media-summary").textContent = uploadedCount ? `${uploadedCount} fichier(s) transféré(s) dans le stockage privé et soumis à modération.` : "Proposition enregistrée sans fichier joint.";
    if(uploadedCover)document.querySelector("#media-summary").textContent+=" Image de couverture privée enregistrée.";
    message.textContent = totalConfirmed ? "Fichiers enregistrés. Vous pouvez quitter cette page et retrouver le statut dans Mes dépôts." : "Dépôt privé enregistré. Ajoutez vos fichiers plus tard depuis Mes dépôts.";
    if (["admin","moderator"].includes(currentUser?.role)) renderModeration();
    notify(uploadedCount ? "Proposition et transferts terminés." : "Dépôt enregistré.");
  } catch (error) {
    renderUploadProgress({ phase: "error", fileCount: pendingUploadFiles.length || transferFiles.length, completedFiles: uploadedPendingFiles.size });
    if ((error.uploadId||error.mediaId) && pendingUploadFiles.length) {
      const failedFile = pendingUploadFiles.find(file => !uploadedPendingFiles.has((file===pendingCoverFile?"cover:":"content:")+fileSignature(file)));
      if (failedFile) {
        const signature=(failedFile===pendingCoverFile?"cover:":"content:")+fileSignature(failedFile);
        if(error.uploadId)pendingMultipartIds.set(signature,error.uploadId);
        if(error.mediaId)pendingMultipartMediaIds.set(signature,error.mediaId);
      }
    }
    if (pendingUploadProductId) {
      message.textContent = `Dépôt ${pendingUploadProductId} créé. ${uploadedPendingFiles.size}/${pendingUploadFiles.length} fichier(s) transféré(s). Erreur : ${error.message} Renvoyez le formulaire sans modifier les fichiers pour reprendre sans créer un doublon.`;
    } else {
      message.textContent = sellerProposalAttempt ? "Enregistrement à vérifier. Reprenez cette même tentative : aucun nouveau dépôt ne sera créé sans vérification. "+error.message : error.message;
    }
    notify(error.message);
  } finally {
    sellerSubmissionBusy = false;
    updateSellerFormLock();
    submitButton.textContent = pendingUploadProductId ? "Reprendre le transfert" : sellerProposalAttempt ? "Vérifier et reprendre" : "Envoyer pour modération";
    renderSellerDeposits();
  }
});

let activePreviewUrl = null;
async function previewModerationMedia(button) {
  const mediaId = button.dataset.mediaId;
  const mimeType = button.dataset.mediaType;
  if (!mediaId || !["application/pdf", "video/mp4", "video/webm"].includes(mimeType)) return;
  button.disabled = true;
  try {
    const response = await fetchPrivateMedia(`/api/admin/media/${encodeURIComponent(mediaId)}`, { headers: authHeaders() });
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
async function downloadModerationMedia(button) {
  const mediaId = button.dataset.mediaId;
  if (!mediaId) return;
  button.disabled = true;
  try {
    const response = await fetchPrivateMedia(`/api/admin/media/${encodeURIComponent(mediaId)}`, { headers: authHeaders() });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || `Téléchargement refusé (${response.status}).`);
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = button.dataset.filename || "media-a-examiner";
    document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    notify("Téléchargement sécurisé préparé.");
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
    const response = await fetchPrivateMedia(url, { headers: authHeaders() });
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

document.querySelector("#withdrawal-request-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = document.querySelector("#withdrawal-request-status");
  const submit = document.querySelector("#withdrawal-request-submit");
  const amountMinor = Number(form.elements.amountMinor.value);
  if (!currentUser || !idToken) {
    status.textContent = "Connexion requise.";
    return;
  }
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    status.textContent = "Saisissez un montant entier positif en Ariary.";
    return;
  }
  submit.disabled = true;
  try {
    await api("/api/me/withdrawals", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": withdrawalIdempotencyKey()
      },
      body: JSON.stringify({ amountMinor, currency: "MGA" })
    });
    form.reset();
    await renderWithdrawals();
    status.textContent = "Demande enregistrée en attente de conformité. Aucun paiement n’a été envoyé.";
    notify("Demande de retrait enregistrée en attente de contrôle.");
  } catch (error) {
    await renderWithdrawals();
    status.textContent = error.message;
  }
});

document.querySelector("#pending-checkouts-list").addEventListener("click", event => {
  const button = event.target.closest("[data-resume-checkout]");
  if (!button) return;
  const selected = pendingCheckoutStatesByPurchase.get(button.dataset.resumeCheckout);
  const state = selected?.state;
  if (!state?.product) { notify("Cette commande ne peut pas être reprise depuis le catalogue."); return; }
  if (selected.kind === "papi") { papiCheckoutState = state; checkoutState = null; }
  else { checkoutState = state; papiCheckoutState = null; }
  activeProduct = state.product;
  openProductDetail(state.product);
});

document.querySelector("#purchased-list").addEventListener("click", async event => {
  const view = event.target.closest(".purchased-view");
  const download = event.target.closest(".purchased-download");
  if (view) await openPurchasedMedia(view, false);
  else if (download) await openPurchasedMedia(download, true);
});
document.querySelector("#refresh-purchases").addEventListener("click", renderSpace);
document.querySelector("#refresh-pending-checkouts").addEventListener("click", renderSpace);
document.querySelector("#purchased-list").addEventListener("click", event => {
  if (event.target.closest("#retry-purchases")) renderSpace();
});

document.querySelector("#media-preview-close").addEventListener("click", closeMediaPreview);
document.querySelector("#media-preview-dialog").addEventListener("click", event => {
  if (event.target === event.currentTarget) closeMediaPreview();
});
document.querySelector("#media-preview-dialog").addEventListener("close", event => {
  if (event.currentTarget.open) return;
  if (activePreviewUrl) URL.revokeObjectURL(activePreviewUrl);
  activePreviewUrl = null;
});

document.querySelector("#moderation-list").addEventListener("click", async event => {
  const scan = event.target.closest("[data-media-scan]");
  if (scan) {
    const mediaId = scan.dataset.mediaId;
    if (!mediaId || !idToken || currentUser?.role !== "admin") {
      notify("Action réservée à un administrateur authentifié.");
      return;
    }
    scan.disabled = true;
    try {
      const result = await api(`/api/admin/media/${encodeURIComponent(mediaId)}/scan-job`, {
        method: "POST"
      });
      notify(result.status === "queued"
        ? "Analyse enregistrée dans la file D1. Le runner GitHub Actions doit être activé sur main et disposer de ses Secrets; le fichier reste privé jusqu’à l’attestation et à la modération."
        : "La demande d’analyse n’a pas été mise en file.");
      await renderModeration();
    } catch (error) {
      notify(error.message);
      scan.disabled = false;
    }
    return;
  }
  const download = event.target.closest("[data-media-download]");
  if (download) { await downloadModerationMedia(download); return; }
  const preview = event.target.closest("[data-media-preview]");
  if (preview) { await previewModerationMedia(preview); return; }
  const approve = event.target.closest("[data-approve]");
  const reject = event.target.closest("[data-reject]");
  const button = approve || reject;
  if (!button || button.disabled) return;
  const reason = reject ? window.prompt("Motif obligatoire du refus (5 à 1000 caractères) :") : "";
  if (reject && (!reason || reason.trim().length < 5)) { notify("Refus annulé : motif requis."); return; }
  try {
    await api("/api/admin/moderation", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ productId:button.dataset.approve || button.dataset.reject, decision:approve ? "approved" : "rejected", reason:reason || "" }) });
    renderModeration(); notify(approve ? "Contenu approuvé." : "Contenu refusé.");
  } catch (error) { notify(error.message); }
});

document.querySelector("#withdrawal-review-list").addEventListener("click", async event => {
  const button = event.target.closest("[data-withdrawal-action]");
  if (!button) return;
  if (!idToken || currentUser?.role !== "admin") {
    notify("Accès réservé à un administrateur authentifié.");
    return;
  }
  const form = button.closest(".withdrawal-review-form");
  const requestId = form?.dataset.withdrawalId || "";
  const reason = form?.querySelector("[name=reason]")?.value.trim() || "";
  if (!requestId || reason.length < 5 || reason.length > 500) {
    notify("Un motif de revue de 5 à 500 caractères est obligatoire.");
    return;
  }
  button.disabled = true;
  try {
    const action = button.dataset.withdrawalAction;
    await api("/api/admin/withdrawals/" + encodeURIComponent(requestId) + "/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason })
    });
    notify(action === "hold" ? "Demande maintenue en attente de conformité." : "Demande de retrait refusée.");
    renderWithdrawalReview();
  } catch (error) {
    notify(error.message);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#ai-router-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const prompt = document.querySelector("#ai-router-prompt").value.trim();
  const task = document.querySelector("#ai-router-task").value;
  const status = document.querySelector("#ai-router-status");
  const result = document.querySelector("#ai-router-result");
  const submit = document.querySelector("#ai-router-submit");
  if (!currentUser || currentUser.role !== "admin" || !idToken) {
    status.textContent = "Accès réservé à un compte administrateur authentifié.";
    return;
  }
  if (!prompt || prompt.length > 12000) {
    status.textContent = "Saisissez une demande de 1 à 12 000 caractères.";
    return;
  }
  if (/(-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:sk-[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{30,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{15,})\b)/i.test(prompt)) {
    status.textContent = "Envoi bloqué : un format ressemblant à un secret ou une clé a été détecté.";
    return;
  }
  submit.disabled = true;
  result.hidden = true;
  status.textContent = "Analyse en cours…";
  try {
    const response = await api("/api/admin/ai-router", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, messages: [{ role: "user", content: prompt }] })
    });
    document.querySelector("#ai-router-result-meta").textContent =
      response.provider + " · " + response.model + (response.fallback ? " · fallback utilisé" : "");
    document.querySelector("#ai-router-result-text").textContent = response.text || "";
    result.hidden = false;
    status.textContent = "Réponse reçue. Vérifiez toujours les propositions et exécutez les tests avant toute modification.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});


function renderOperationsAgentRecords(records = []) {
  const list = document.querySelector("#operations-agent-results");
  if (!list) return;
  if (!records.length) {
    list.innerHTML = '<div class="empty-state">Aucun diagnostic enregistré pour le moment.</div>';
    return;
  }
  list.innerHTML = records.slice(0, 25).map(record => {
    const report = record.report && typeof record.report === "object" ? record.report : record;
    const status = String(record.status || report.status || "unknown");
    const statusLabel = status === "reachable" ? "Endpoints accessibles"
      : status === "degraded" ? "État dégradé"
      : status === "blocked" ? "Diagnostic bloqué"
      : status === "error" ? "Erreur du diagnostic" : "Statut inconnu";
    const blockers = Array.isArray(report.blockers) ? report.blockers : [];
    const notes = Array.isArray(report.notes) ? report.notes : [];
    const checks = report.checks && typeof report.checks === "object" ? report.checks : {};
    return `<article class="operations-agent-record">
      <div class="operations-agent-record-head"><strong>${escapeHtml(statusLabel)}</strong><span>${escapeHtml(record.createdAt || report.checkedAt || "")}</span></div>
      <p class="operations-agent-record-meta">Référence : ${escapeHtml(record.id || "—")}</p>
      <p class="operations-agent-record-meta">Blocages : ${blockers.length ? blockers.map(escapeHtml).join(" · ") : "Aucun signal bloquant détecté"}</p>
      ${notes.length ? `<p class="operations-agent-record-meta">Notes : ${notes.map(escapeHtml).join(" · ")}</p>` : ""}
      <details><summary>Détails des contrôles</summary><pre>${escapeHtml(JSON.stringify(checks, null, 2))}</pre></details>
    </article>`;
  }).join("");
}
async function loadOperationsAgentHistory() {
  const status = document.querySelector("#operations-agent-status");
  const refresh = document.querySelector("#operations-agent-refresh");
  if (!status || !refresh) return;
  if (!idToken || currentUser?.role !== "admin") { status.textContent = "Accès réservé à un administrateur authentifié."; return; }
  refresh.disabled = true;
  status.textContent = "Chargement de l’historique sécurisé…";
  try {
    const response = await api("/api/admin/operations");
    const records = Array.isArray(response.items) ? response.items : [];
    renderOperationsAgentRecords(records);
    status.textContent = records.length ? `${records.length} diagnostic(s) enregistré(s).` : "Aucun diagnostic n’a encore été exécuté.";
  } catch (error) { status.textContent = error.message; }
  finally { refresh.disabled = false; }
}
async function runOperationsAgentAudit() {
  const status = document.querySelector("#operations-agent-status");
  const runButton = document.querySelector("#operations-agent-run");
  const refresh = document.querySelector("#operations-agent-refresh");
  if (!status || !runButton) return;
  if (!idToken || currentUser?.role !== "admin") { status.textContent = "Accès réservé à un administrateur authentifié."; return; }
  runButton.disabled = true;
  if (refresh) refresh.disabled = true;
  status.textContent = "Diagnostic Preview en cours — trois requêtes HTTP fixes en lecture seule…";
  try {
    const record = await api("/api/admin/operations", { method: "POST" });
    renderOperationsAgentRecords([record]);
    status.textContent = record.status === "reachable" ? "Diagnostic terminé. Les endpoints contrôlés répondent." : "Diagnostic terminé avec un état à examiner. Consultez les blocages ci-dessous.";
  } catch (error) { status.textContent = error.message; }
  finally { runButton.disabled = false; if (refresh) refresh.disabled = false; }
}
document.querySelector("#operations-agent-run").addEventListener("click", runOperationsAgentAudit);
document.querySelector("#operations-agent-refresh").addEventListener("click", loadOperationsAgentHistory);

function profilePresentation(user) {
  if (!user) return {
    name: "Bienvenue dans votre espace",
    role: "Non connecté",
    session: "Connectez-vous avec Google depuis le bloc de connexion pour retrouver votre bibliothèque, votre portefeuille et votre lien de parrainage."
  };
  const roles = { member: "Membre", moderator: "Modérateur", admin: "Administrateur" };
  return {
    name: typeof user.displayName === "string" && user.displayName.trim() ? user.displayName.trim() : "Membre",
    role: Object.hasOwn(roles, user.role) ? roles[user.role] : "Compte connecté",
    session: "Votre compte est connecté. Vos contenus et vos opérations sont disponibles dans votre espace personnel."
  };
}
let profileReturnFocus = null;
let profileNavigationPending = false;
function openProfile(trigger) {
  const dialog = document.querySelector("#profile-dialog");
  if (!dialog || dialog.open) return;
  const presentation = profilePresentation(currentUser);
  for (const [id, value] of Object.entries({ "profile-name": presentation.name, "profile-role": presentation.role, "profile-session": presentation.session })) {
    const node = document.querySelector("#" + id);
    if (node) node.textContent = value;
  }
  const actions = document.querySelector("#profile-actions");
  if (actions) actions.hidden = !currentUser;
  profileReturnFocus = trigger?.closest("#quick-launcher") ? document.querySelector("#launcher-toggle") : trigger || document.querySelector("#profile-button");
  profileNavigationPending = false;
  dialog.showModal();
}
document.querySelector("#profile-button").addEventListener("click", event => openProfile(event.currentTarget));
document.querySelectorAll("[data-profile-open]").forEach(button => button.addEventListener("click", () => openProfile(button)));
document.querySelector("#profile-logout")?.addEventListener("click", () => endPageSession());
document.querySelector("#profile-close")?.addEventListener("click", () => document.querySelector("#profile-dialog")?.close());
document.querySelector("#profile-dialog")?.addEventListener("click", event => {
  if (event.target.closest("[data-go]")) {
    profileNavigationPending = true;
    event.currentTarget.close();
  } else if (event.target === event.currentTarget) event.currentTarget.close();
}, true);
document.querySelector("#profile-dialog")?.addEventListener("close", () => {
  if (!profileNavigationPending) profileReturnFocus?.focus();
  profileNavigationPending = false;
});

loadCatalogue();
renderSpace();
renderEligibility();
renderModeration();
updateAuthUI();
bindPageNavigation({doc:document,view:window,getRole:()=>currentUser?.role,openRoute:route=>{
  if(route.section) navigateShortcut({dataset:{go:route.view,section:route.section}});
  else setView(route.view);
}});
initializeGoogleSignIn();

// Exemple de calcul vérifiable : les frais prestataire restent séparés de la base des commissions.
window.marketplaceDemo = { computeCommissionSplit };
