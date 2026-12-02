import { getContentStats, formatBytes, formatDuration, computeCommissionSplit, canSubmitProduct, isPublicProduct, buildReferralUrl, setMediaReviewStatus } from "./domain.js";

const seedProducts = [
  { id:"p1", ownerType:"seller", seller:"Miora Andria", category:"Business", title:"Lancer son activité en ligne", description:"Les fondamentaux pour structurer une offre, trouver ses premiers clients et vendre avec méthode.", price:29000, rating:"4,9", media:[{type:"video",durationSeconds:2100,bytes:184000000},{type:"video",durationSeconds:1560,bytes:142000000},{type:"pdf",bytes:4200000},{type:"document",bytes:1800000}], status:"approved", icon:"↗", cover:"cover-1" },
  { id:"p2", ownerType:"admin", seller:"Académie Numérique", category:"Numérique", title:"Maîtriser les outils numériques", description:"Une méthode claire pour organiser son travail, collaborer et gagner du temps au quotidien.", price:19000, rating:"4,8", media:[{type:"video",durationSeconds:2700,bytes:220000000},{type:"pdf",bytes:7300000},{type:"pdf",bytes:2100000}], status:"approved", icon:"⌘", cover:"cover-2" },
  { id:"p3", ownerType:"seller", seller:"Hery Design", category:"Design", title:"Les bases du design graphique", description:"Couleurs, composition et identité visuelle : développez un regard solide et créez vos premiers supports.", price:35000, rating:"5,0", media:[{type:"video",durationSeconds:3900,bytes:340000000},{type:"video",durationSeconds:1800,bytes:190000000},{type:"pdf",bytes:9800000}], status:"approved", icon:"✳", cover:"cover-3" },
  { id:"p4", ownerType:"seller", seller:"Tiana R.", category:"Développement", title:"Créer son premier site web", description:"Comprendre HTML, CSS et les bases du web avec un parcours guidé et des exercices pratiques.", price:49000, rating:"4,9", media:[{type:"video",durationSeconds:5400,bytes:520000000},{type:"video",durationSeconds:2400,bytes:210000000},{type:"pdf",bytes:6200000},{type:"document",bytes:1200000}], status:"approved", icon:"</>", cover:"cover-4" }
];

const STORAGE = { submissions:"anm_submissions_v1", purchase:"anm_demo_purchases_v1" };
const member = { name:"Nanou", referralCode:"MADA2026", completedPurchases:Number(localStorage.getItem(STORAGE.purchase) || 1) };
let submissions = load(STORAGE.submissions, []);
let activeCategory = "Tous";
let query = "";

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save() { localStorage.setItem(STORAGE.submissions, JSON.stringify(submissions)); }
function money(value) { return new Intl.NumberFormat("fr-FR").format(value) + " Ar"; }
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
}
function allProducts() { return [...seedProducts, ...submissions.filter(isPublicProduct)]; }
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
function renderProducts() {
  const products = allProducts().filter(isPublicProduct).filter(product => {
    const categoryMatch = activeCategory === "Tous" || product.category === activeCategory;
    const haystack = (product.title + " " + product.description + " " + product.seller).toLowerCase();
    return categoryMatch && haystack.includes(query.toLowerCase());
  });
  document.querySelector("#result-count").textContent = products.length + (products.length > 1 ? " contenus" : " contenu");
  document.querySelector("#product-grid").innerHTML = products.length ? products.map(product => {
    const stats = getContentStats(product.media);
    return `<article class="product-card">
      <div class="product-cover ${escapeHtml(product.cover || "cover-2")}"><span class="cover-category">${escapeHtml(product.category)}</span><span class="cover-icon">${escapeHtml(product.icon || "✦")}</span></div>
      <div class="card-body"><div class="card-meta"><span>PAR ${escapeHtml(product.seller)}</span><span>★ ${escapeHtml(product.rating || "Nouveau")}</span></div>
        <h3>${escapeHtml(product.title)}</h3><p class="product-desc">${escapeHtml(product.description)}</p>
        <div class="content-stats"><span>▶ ${stats.videos} vidéos</span><span>▤ ${stats.documents} documents</span><span>◷ ${formatDuration(stats.durationSeconds)}</span><span>↓ ${formatBytes(stats.bytes)}</span></div>
        <div class="card-bottom"><div class="price">${money(product.price)} <small>/ accès</small></div><button class="card-link" data-product="${escapeHtml(product.id)}">Découvrir →</button></div>
      </div></article>`;
  }).join("") : '<div class="empty-state">Aucun contenu ne correspond à votre recherche.</div>';
}
function renderSpace() {
  document.querySelector("#purchase-count").textContent = member.completedPurchases;
  document.querySelector("#referral-link").textContent = buildReferralUrl(location.origin, member.referralCode);
  document.querySelector("#activity-list").innerHTML = [
    ["Votre espace de démonstration est prêt","Aujourd'hui"],
    ["Code de parrainage global créé","MADA2026"],
    ["Paiements et retraits réels désactivés","Sécurité"]
  ].map(item => `<div class="activity-item"><strong>${item[0]}</strong><span>${item[1]}</span></div>`).join("");
}
function renderEligibility() {
  const eligible = canSubmitProduct(member.completedPurchases);
  document.querySelector("#seller-eligibility").textContent = eligible ? "Éligible en mode démo" : "Un achat terminé est nécessaire";
  document.querySelector("#seller-form").querySelector("button[type=submit]").disabled = !eligible;
}
function renderModeration() {
  const pending = submissions.filter(item => item.status === "pending");
  document.querySelector("#pending-count").textContent = pending.length;
  document.querySelector("#moderation-list").innerHTML = pending.length ? pending.map(product => {
    const stats = getContentStats(product.media);
    return `<article class="moderation-card"><div><h3>${escapeHtml(product.title)}</h3><p>${escapeHtml(product.description)}</p><div class="moderation-meta">Vendeur : ${escapeHtml(product.seller)} · ${escapeHtml(product.category)} · ${money(product.price)} · ${stats.videos} vidéo(s) · ${stats.documents} document(s) · ${formatBytes(stats.bytes)}</div></div><div class="moderation-actions"><button class="btn-small approve" data-approve="${escapeHtml(product.id)}">Approuver</button><button class="btn-small reject" data-reject="${escapeHtml(product.id)}">Refuser</button></div></article>`;
  }).join("") : '<div class="empty-state">Aucune proposition en attente. Les nouveaux contenus apparaîtront ici.</div>';
  document.querySelector("#pending-count").textContent = pending.length;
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
function classify(file) {
  const name = file.name.toLowerCase();
  if (file.type.startsWith("video/")) return "video";
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (name.endsWith(".doc") || name.endsWith(".docx")) return "document";
  if (name.endsWith(".epub")) return "ebook";
  return "document";
}
async function collectMedia(files) {
  const result = [];
  for (const file of files) {
    const type = classify(file);
    result.push({ type, name:file.name, bytes:file.size, durationSeconds:type === "video" ? await getVideoDuration(file) : 0, status:"pending" });
  }
  return result;
}

document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => setView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => setView(button.dataset.go)));
document.querySelector("#browse-button").addEventListener("click", () => document.querySelector("#catalogue-content").scrollIntoView({behavior:"smooth"}));
document.querySelector("#filters").addEventListener("click", event => {
  const button = event.target.closest("[data-category]"); if (!button) return;
  activeCategory = button.dataset.category;
  document.querySelectorAll(".filter-chip").forEach(chip => chip.classList.toggle("active", chip === button));
  renderProducts();
});
document.querySelector("#search-input").addEventListener("input", event => { query = event.target.value.trim(); renderProducts(); });
document.querySelector("#product-grid").addEventListener("click", event => {
  const button = event.target.closest("[data-product]"); if (!button) return;
  const product = allProducts().find(item => item.id === button.dataset.product);
  notify(product ? product.title + " — aperçu de démonstration" : "Contenu introuvable");
});
document.querySelector("#copy-referral").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(buildReferralUrl(location.origin, member.referralCode)); notify("Lien global copié."); }
  catch { notify("Copie non disponible dans ce navigateur."); }
});
document.querySelector("#media-files").addEventListener("change", async event => {
  const media = await collectMedia([...event.target.files]);
  const stats = getContentStats(media);
  const names = media.map(item => escapeHtml(item.name) + (item.type === "video" ? " · " + formatDuration(item.durationSeconds) : "")).join("<br>");
  document.querySelector("#media-summary").innerHTML = media.length ? names + `<hr><strong>${stats.videos} vidéo(s)</strong> · <strong>${stats.documents} document(s)</strong> · ${formatDuration(stats.durationSeconds)} · ${formatBytes(stats.bytes)}<br><small>Informations calculées depuis les fichiers sélectionnés.</small>` : "Aucun fichier sélectionné.";
});
document.querySelector("#seller-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!canSubmitProduct(member.completedPurchases)) { notify("Un achat terminé est requis."); return; }
  const form = event.currentTarget;
  const data = new FormData(form);
  const media = await collectMedia([...document.querySelector("#media-files").files]);
  const product = {
    id: "sub-" + crypto.randomUUID(), ownerType:"seller", seller:member.name, category:String(data.get("category")),
    title:String(data.get("title")).trim(), description:String(data.get("description")).trim(),
    price:Number(data.get("price")), media, status:"pending", rating:"Nouveau", icon:"✦", cover:"cover-2",
    createdAt:new Date().toISOString()
  };
  if (!product.title || product.description.length < 20 || !Number.isSafeInteger(product.price) || product.price < 1000) { notify("Vérifiez les champs du formulaire."); return; }
  submissions.push(product); save(); form.reset();
  document.querySelector("#media-summary").textContent = "Aucun fichier sélectionné.";
  document.querySelector("#seller-message").textContent = "Proposition enregistrée localement et placée en attente de modération.";
  renderModeration(); notify("Proposition envoyée en mode démo.");
});
document.querySelector("#moderation-list").addEventListener("click", event => {
  const approve = event.target.closest("[data-approve]");
  const reject = event.target.closest("[data-reject]");
  const item = submissions.find(product => product.id === (approve?.dataset.approve || reject?.dataset.reject));
  if (!item) return;
  item.status = approve ? "approved" : "rejected";
  item.media = setMediaReviewStatus(item.media || [], item.status);
  item.reviewedAt = new Date().toISOString();
  save(); renderModeration(); renderProducts();
  notify(approve ? "Contenu approuvé dans la démonstration." : "Contenu refusé dans la démonstration.");
});
document.querySelector("#profile-button").addEventListener("click", () => notify("Profil membre — environnement de démonstration"));

renderProducts();
renderSpace();
renderEligibility();
renderModeration();

// Exemple de calcul vérifiable : les frais prestataire restent séparés de la base des commissions.
window.marketplaceDemo = { computeCommissionSplit };
