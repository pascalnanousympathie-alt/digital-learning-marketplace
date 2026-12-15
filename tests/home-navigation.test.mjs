import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { getContentStats, formatBytes, formatDuration, isPublicProduct } from "../public/assets/domain.js";

const [app, enhancements] = await Promise.all([
  readFile(new URL("../public/assets/app.js", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/ui-enhancements.js", import.meta.url), "utf8")
]);
const coreStart = app.indexOf("function money(");
const coreEnd = app.indexOf("async function openProductDetail(");
const bindingsStart = app.indexOf('document.querySelectorAll("[data-view]")');
const bindingsEnd = app.indexOf('document.querySelector("#filters").addEventListener');
assert.ok(coreStart >= 0 && coreEnd > coreStart && bindingsStart >= 0 && bindingsEnd > bindingsStart);

function harness() {
  const trace = [];
  const nodes = new Map();
  const node = (id, dataset = {}) => {
    const attributes = new Map();
    const classes = new Set();
    const listeners = new Map();
    return {
      id, dataset, listeners, textContent: "", innerHTML: "", hidden: false,
      setAttribute: (key, value) => attributes.set(key, value),
      getAttribute: key => attributes.get(key) ?? null,
      removeAttribute: key => attributes.delete(key),
      classList: {
        contains: name => classes.has(name),
        add: name => classes.add(name),
        remove: name => classes.delete(name),
        toggle(name, force) {
          const next = force ?? !classes.has(name);
          if (next) classes.add(name); else classes.delete(name);
          return next;
        }
      },
      addEventListener(name, callback, capture = false) {
        const current = listeners.get(name) ?? [];
        current.push({ callback, capture });
        listeners.set(name, current);
      },
      dispatch(name, event = {}) {
        for (const { callback } of listeners.get(name) ?? []) callback(event);
      },
      focus() { trace.push(`focus:${id}`); },
      closest(selector) { return selector.split(",").includes("[data-go]") && dataset.go ? this : null; },
      scrollIntoView(options) { trace.push({ target: id, behavior: options.behavior }); }
    };
  };
  const views = ["catalogue", "espace", "vendeur", "moderation"].map(name => node(`view-${name}`));
  const navigation = views.map(view => node(`nav-${view.id}`, { view: view.id.slice(5) }));
  const brand = node("brand", { go: "catalogue" });
  const shortcut = node("shortcut", { go: "espace" });
  for (const id of ["result-count", "catalogue-load-more", "product-grid", "browse-button", "catalogue-content", "launcher-toggle", "launcher-close", "quick-launcher"]) nodes.set(`#${id}`, node(id));
  const dialog = nodes.get("#quick-launcher");
  dialog.open = false;
  dialog.showModal = () => { dialog.open = true; trace.push("open"); };
  dialog.close = () => { dialog.open = false; trace.push("close"); dialog.dispatch("close"); };
  let reducedMotion = false;
  const context = vm.createContext({
    document: {
      documentElement: { dataset: {} },
      querySelector: selector => nodes.get(selector) ?? null,
      querySelectorAll: selector => ({ ".view": views, ".nav-link": navigation, "[data-view]": navigation, "[data-go]": [brand, shortcut] })[selector] ?? [],
      addEventListener() {}
    },
    window: {
      innerWidth: 1024,
      matchMedia: () => ({ matches: reducedMotion }),
      scrollTo: options => trace.push({ target: "window", behavior: options.behavior }),
      addEventListener() {}
    },
    localStorage: { getItem: () => null, setItem() {} },
    currentUser: {role:"admin"},
    catalogueProducts: [], catalogueSource: "api", catalogueHasMore: false, catalogueLoading: false,
    activeCategory: "Tous", query: "",
    getContentStats, formatBytes, formatDuration, isPublicProduct,
    renderModeration: () => trace.push("moderation"),
    renderSpace: () => trace.push("espace"),
    renderEligibility: () => trace.push("eligibility"),
    renderSellerDeposits: () => trace.push("seller-deposits"),
    renderTurnstileWidgets: () => trace.push("seller-turnstile")
  });
  vm.runInContext(app.slice(coreStart, coreEnd), context);
  vm.runInContext(app.slice(bindingsStart, bindingsEnd), context);
  vm.runInContext(enhancements, context);
  return { context, nodes, views, navigation, brand, shortcut, dialog, trace, reduceMotion: value => { reducedMotion = value; } };
}

test("brand returns from Admin to catalogue without anchor navigation and exposes the active page", () => {
  const h = harness();
  h.context.setView("moderation");
  assert.equal(h.navigation[3].getAttribute("aria-current"), "page");
  let prevented = false;
  h.brand.dispatch("click", { preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(h.views[0].classList.contains("active"), true);
  assert.equal(h.views[3].classList.contains("active"), false);
  assert.equal(h.navigation[0].getAttribute("aria-current"), "page");
  assert.equal(h.navigation[3].getAttribute("aria-current"), null);
  h.context.setView("vendeur");
  assert.ok(h.trace.includes("eligibility") && h.trace.includes("seller-turnstile"));
  assert.ok(h.trace.includes("seller-deposits"), "Seller navigation must refresh the owner deposit list");
});

test("view navigation and browse control respect reduced motion", () => {
  const h = harness();
  h.context.setView("catalogue");
  assert.equal(h.trace.at(-1).behavior, "smooth");
  h.reduceMotion(true);
  h.context.setView("catalogue");
  assert.equal(h.trace.at(-1).behavior, "auto");
  h.nodes.get("#browse-button").dispatch("click");
  assert.deepEqual(h.trace.at(-1), { target: "catalogue-content", behavior: "auto" });
});

test("quick launcher closes before route activation and returns focus after Escape", () => {
  const h = harness();
  const trigger = h.nodes.get("#launcher-toggle");
  trigger.dispatch("click");
  assert.equal(h.dialog.open, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(h.dialog.listeners.get("click")[0].capture, true);
  const event = { target: h.shortcut, preventDefault() {} };
  h.dialog.dispatch("click", event);
  h.shortcut.dispatch("click", event);
  assert.ok(h.trace.indexOf("close") < h.trace.indexOf("espace"));
  assert.equal(h.views[1].classList.contains("active"), true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(h.trace.includes("focus:launcher-toggle"), false, "navigation must not steal focus from its destination");

  trigger.dispatch("click");
  let cancelled = false;
  h.dialog.dispatch("cancel", { preventDefault() { cancelled = true; } });
  assert.equal(cancelled, true);
  assert.equal(h.dialog.open, false);
  assert.equal(h.trace.at(-1), "focus:launcher-toggle");
});

test("empty catalogue distinguishes no published contents, filtered results and unavailable service", () => {
  const h = harness();
  const grid = h.nodes.get("#product-grid");
  h.context.renderProducts();
  assert.match(grid.innerHTML, /class="empty-state catalogue-empty"/);
  assert.match(grid.innerHTML, /<h3>Le catalogue prend forme<\/h3>/);
  assert.doesNotMatch(grid.innerHTML, /Aucun résultat/);
  h.context.query = "design";
  h.context.renderProducts();
  assert.match(grid.innerHTML, /Aucun résultat pour cette recherche/);
  h.context.query = "";
  h.context.activeCategory = "Business";
  h.context.renderProducts();
  assert.match(grid.innerHTML, /Aucun résultat pour cette recherche/);
  h.context.catalogueSource = "unavailable";
  h.context.renderProducts();
  assert.match(grid.innerHTML, /Catalogue temporairement indisponible/);
  assert.doesNotMatch(grid.innerHTML, /Le catalogue prend forme|Aucun résultat/);
  assert.equal(h.nodes.get("#catalogue-load-more").hidden, true);
});

test("redesigned catalogue still renders only approved products and escapes product text", () => {
  const h = harness();
  h.context.catalogueProducts = [
    { id: "pending", status: "pending", title: "Private course", description: "Private", seller: "Seller", category: "Design" },
    { id: "approved", status: "approved", title: "Design <img src=x>", description: "Un guide pratique", seller: "Créateur", category: "Design", price: 10000, media: [] }
  ];
  h.context.renderProducts();
  const html = h.nodes.get("#product-grid").innerHTML;
  assert.doesNotMatch(html, /Private course|data-product="pending"|<img/);
  assert.match(html, /Design &lt;img src=x&gt;/);
  assert.match(html, /data-product="approved"/);
  assert.match(h.nodes.get("#result-count").textContent, /^1 contenu/);
});

test("anonymous or member navigation cannot activate the moderation view",()=>{
 const h=harness();h.context.setView("catalogue");
 for(const user of [null,{role:"member"}]){h.context.currentUser=user;assert.equal(h.context.setView("moderation"),false);assert.ok(h.views[0].classList.contains("active"));assert.equal(h.views[3].classList.contains("active"),false);}
});
