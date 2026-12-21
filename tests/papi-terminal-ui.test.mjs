import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../public/assets/app.js", import.meta.url), "utf8");
function sourceBetween(start, end) {
  const a = app.indexOf(start), b = app.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return app.slice(a, b);
}
function harness(status, purchaseId = "fixture-order", responseStatus = 409) {
  const state = { purchaseId: "fixture-order", productId: "fixture-product", status: "paid",
    paymentLink: "https://payment-form.papi.mg/fixture", expiresAt: "2026-12-12T12:00:00Z" };
  const panel = { innerHTML: "" }, button = { disabled: false };
  const messages = [];
  const states = new Map([[state.productId, state]]);
  const pending = new Map([[state.purchaseId, { kind: "papi", state }]]);
  const context = vm.createContext({
    currentUser: { id: "fixture-member" }, idToken: "fixture-only", papiCheckoutState: state,
    papiCheckoutStatesByProduct: states, pendingCheckoutStatesByPurchase: pending,
    document: { querySelector: selector => selector === "#product-detail-checkout-panel" ? panel : button },
    fetch: async () => new Response(JSON.stringify({ status, purchaseId, error: "Commande annulée" }), { status: responseStatus }),
    notify: message => messages.push(message), renderSpace: () => {},
    encodeURIComponent, money: String, escapeHtml: String
  });
  for (const [a,b] of [
    ["function authHeaders()", "function updateAuthUI()"],
    ["function renderProductCheckoutPanel()", "const PAPI_PROVIDER_LABELS"],
    ["function applyPapiTerminalError(", "async function resumeExistingPapiCheckout("],
    ["async function refreshPapiPaymentStatus()", "async function prepareProductCheckout()"]
  ]) vm.runInContext(sourceBetween(a,b), context);
  return { state, panel, button, messages, states, pending, context };
}

for (const status of ["refunded", "chargeback"]) {
  test("Papi UI clears historical payment link and access claim after " + status, async () => {
    const h = harness(status);
    vm.runInContext("renderProductCheckoutPanel()", h.context);
    assert.match(h.panel.innerHTML, /Actualiser le statut/);
    assert.doesNotMatch(h.panel.innerHTML, /contenu débloqué/);
    await vm.runInContext("refreshPapiPaymentStatus()", h.context);
    assert.equal(h.state.status, status);
    assert.equal(h.state.paymentLink, null);
    assert.equal(h.state.expiresAt, null);
    assert.equal(h.pending.size, 0);
    assert.match(h.panel.innerHTML, /Accès à ce contenu révoqué/);
    assert.doesNotMatch(h.panel.innerHTML, /checkout-paid|payment-form|product-detail-library/);
    assert.equal(h.button.disabled, false);
  });
}

test("Papi UI ignores a terminal response for another purchase or a nonterminal conflict", async () => {
  for (const [status, purchaseId] of [["refunded", "different-order"], ["blocked", "fixture-order"]]) {
    const h = harness(status, purchaseId);
    await vm.runInContext("refreshPapiPaymentStatus()", h.context);
    assert.equal(h.state.status, "paid");
    assert.equal(h.pending.size, 1);
    assert.equal(h.state.checking, false);
  }
});

test("Unrelated API errors cannot be interpreted as Papi reversal state", async () => {
  const h = harness("refunded");
  await assert.rejects(vm.runInContext('api("/api/products")', h.context), error =>
    error.status === 409 && error.papiTerminalStatus === undefined);
});
