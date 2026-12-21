import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const app = await readFile(new URL("../public/assets/app.js", import.meta.url), "utf8");
const start = app.indexOf("const member =");
const end = app.indexOf("function money(");
assert.ok(start >= 0 && end > start, "The actual authentication functions must be present.");
const authSource = app.slice(start, end);
const credential = "synthetic-google-credential";
const user = { id: "synthetic-member", displayName: "Membre test", role: "admin", referralCode: "TEST" };
const response = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

async function harness(meResponse = async () => response(200, { user })) {
  const nodes = new Map();
  const calls = [];
  const notices = [];
  const storageAccess = [];
  let googleCallback;
  let loginWidget;
  let resets = 0;
  const storage = new Proxy({}, {
    get(_target, name) { storageAccess.push(String(name)); throw new Error("Credential persistence is forbidden."); },
    set(_target, name) { storageAccess.push(String(name)); throw new Error("Credential persistence is forbidden."); }
  });
  const teamNav = [{hidden:true},{hidden:true}];
  const adminNav = [{hidden:true}];
  const document = {
    querySelectorAll(selector) { return selector === "[data-team-nav]" ? teamNav : selector === "[data-admin-nav]" ? adminNav : []; },
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, {
        textContent: "", hidden: false, classList: { contains: () => false }
      });
      return nodes.get(selector);
    }
  };
  const turnstile = {
    render(selector, options) {
      assert.equal(selector, "#turnstile-login");
      assert.equal(options.action, "login");
      loginWidget = options;
      return "synthetic-widget";
    },
    reset(id) { assert.equal(id, "synthetic-widget"); resets++; }
  };
  const google = { accounts: { id: {
    initialize(options) { googleCallback = options.callback; }, renderButton() {}
  } } };
  const context = vm.createContext({
    document, window: { turnstile, google, localStorage: storage, sessionStorage: storage },
    google, localStorage: storage, sessionStorage: storage,
    location: { search: "", reload() { notices.push("reload"); } }, URLSearchParams, Map, Set, setTimeout,
    notify: message => notices.push(message), renderEligibility() {}, renderSpace() {},
    fetch: async (path, options = {}) => {
      if (path === "/api/config") return response(200, {
        googleClientId: "synthetic.apps.googleusercontent.com", turnstileSiteKey: "synthetic-sitekey"
      });
      assert.equal(path, "/api/me", "No unrelated network access is permitted.");
      calls.push(options);
      return meResponse(calls.length, options);
    }
  });
  vm.runInContext(authSource, context);
  await vm.runInContext("initializeGoogleSignIn()", context);
  return {
    logout: () => vm.runInContext("endPageSession()", context),
    privateRead: () => vm.runInContext('api("/api/me")', context),
    calls, notices, storageAccess, teamNav, adminNav,
    google: value => googleCallback({ credential: value }),
    challenge: token => loginWidget.callback(token),
    expire: () => loginWidget["expired-callback"](),
    challengeError: () => loginWidget["error-callback"](),
    progress: () => nodes.get("#login-progress")?.textContent,
    resets: () => resets,
    state: () => JSON.parse(vm.runInContext("JSON.stringify({signedIn:Boolean(currentUser),hasIdentity:Boolean(idToken),displayName:currentUser?.displayName})", context))
  };
}

test("Google login exchanges one challenge and keeps identity only in memory after server success", async () => {
  const h = await harness();
  await h.challenge("challenge-1");
  await h.google(credential);
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].headers.Authorization, "Bearer " + credential);
  assert.equal(h.calls[0].headers["X-Turnstile-Token"], "challenge-1");
  assert.deepEqual(h.state(), { signedIn: true, hasIdentity: true, displayName: user.displayName });
  assert.deepEqual(h.storageAccess, []);
  assert.ok(h.teamNav.every(node => !node.hidden));
  assert.ok(h.adminNav.every(node => !node.hidden));
});

test("expired challenge during Google popup resumes login when a fresh challenge arrives", async () => {
  const h = await harness();
  await h.challenge("expired-challenge");
  h.expire();
  await h.google(credential);
  assert.equal(h.calls.length, 0);
  assert.deepEqual(h.state(), { signedIn: false, hasIdentity: false });
  await h.challenge("fresh-challenge");
  assert.equal(h.calls.length, 1);
  assert.equal(h.resets(), 1);
  assert.equal(h.calls[0].headers["X-Turnstile-Token"], "fresh-challenge");
  assert.equal(h.state().signedIn, true);
  assert.deepEqual(h.storageAccess, []);
});

test("server rejection of a one-time Turnstile token permits one retry with a fresh token", async () => {
  const h = await harness(async attempt => attempt === 1
    ? response(403, { error: "Vérification anti-robot requise ou invalide." })
    : response(200, { user }));
  await h.challenge("used-or-expired-token");
  await h.google(credential);
  assert.equal(h.state().hasIdentity, false);
  assert.equal(h.resets(), 1);
  await h.challenge("fresh-token");
  assert.equal(h.calls.length, 2);
  assert.deepEqual(h.calls.map(call => call.headers["X-Turnstile-Token"]), ["used-or-expired-token", "fresh-token"]);
  assert.ok(h.calls.every(call => call.headers.Authorization === "Bearer " + credential));
  assert.equal(h.state().signedIn, true);
});

test("duplicate SDK callbacks cannot start concurrent login exchanges or repeat a completed login", async () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const h = await harness(async () => pending);
  await h.challenge("challenge-1");
  const first = h.google(credential);
  assert.equal(h.calls.length, 1);
  assert.equal(h.state().signedIn, false);
  await h.challenge("challenge-2");
  await h.google(credential);
  assert.equal(h.calls.length, 1);
  finish(response(200, { user }));
  await first;
  await h.google(credential);
  await h.challenge("late-challenge");
  assert.equal(h.calls.length, 1);
  assert.equal(h.state().signedIn, true);
});

test("identity and provider errors clear pending login instead of replaying credentials", async () => {
  for (const status of [401, 500, 503]) {
    const h = await harness(async () => response(status, { error: "Connexion indisponible." }));
    await h.challenge("challenge-1");
    await h.google(credential);
    assert.deepEqual(h.state(), { signedIn: false, hasIdentity: false });
    await h.challenge("challenge-2");
    assert.equal(h.calls.length, 1);
    assert.deepEqual(h.storageAccess, []);
  }
});

test("repeated Turnstile rejection stops automatic retries and releases the pending identity", async () => {
  const h = await harness(async () => response(403, { error: "Vérification anti-robot requise ou invalide." }));
  await h.challenge("challenge-1");
  await h.google(credential);
  await h.challenge("challenge-2");
  assert.equal(h.calls.length, 2);
  assert.deepEqual(h.state(), { signedIn: false, hasIdentity: false });
  await h.challenge("challenge-3");
  assert.equal(h.calls.length, 2);
});

test("missing Google credential never starts an authentication request", async () => {
  const h = await harness();
  await h.challenge("challenge-1");
  await h.google(undefined);
  assert.equal(h.calls.length, 0);
  assert.deepEqual(h.state(), { signedIn: false, hasIdentity: false });
});

test("navigation reflects only the role returned by the authenticated server", async () => {
  for (const role of ["member","moderator","admin"]) {
    const h = await harness(async () => response(200,{user:{...user,role}}));
    assert.ok(h.teamNav.every(node => node.hidden));
    assert.ok(h.adminNav.every(node => node.hidden));
    await h.challenge("synthetic-challenge");
    await h.google(credential);
    assert.ok(h.teamNav.every(node => node.hidden === (role === "member")));
    assert.ok(h.adminNav.every(node => node.hidden === (role !== "admin")));
  }
});

test("login reports each step without revealing credentials or accepting a partial login",async()=>{
  const h=await harness();
  await h.google(credential);
  assert.match(h.progress(),/Compte Google reçu.*anti-robot/);
  assert.equal(h.calls.length,0);
  h.challengeError();
  assert.match(h.progress(),/anti-robot indisponible ou refusée/);
  await h.challenge("challenge-1");
  assert.match(h.progress(),/Connexion confirmée/);
  assert.equal(h.state().signedIn,true);
  assert.doesNotMatch(h.progress(),/synthetic|challenge-1/);
});

test("login errors have persistent safe messages and invalid successful responses are rejected",async()=>{
  for(const [status,body,expected] of [
    [401,{error:"synthetic private details"},/Identité Google non validée/],
    [503,{error:"synthetic private details"},/Service de connexion temporairement indisponible/],
    [200,{user:null},/Connexion non confirmée/]
  ]){
    const h=await harness(async()=>response(status,body));
    await h.challenge("challenge-1");
    await h.google(credential);
    assert.match(h.progress(),expected);
    assert.doesNotMatch(h.progress(),/synthetic|challenge-1/);
    assert.equal(h.state().signedIn,false);
    assert.equal(h.state().hasIdentity,false);
  }
});

for (const mode of ["logout", "401", "403"]) {
  test("Page session handling " + mode, async () => {
    const h = await harness(async n => n === 1 ? response(200,{user}) : response(Number(mode),{}));
    await h.challenge("challenge");
    await h.google(credential);
    assert.equal(h.state().signedIn,true);
    if (mode === "logout") h.logout();
    else await assert.rejects(h.privateRead(), error => String(error.status) === mode);
    assert.equal(h.state().signedIn, mode === "403");
    assert.equal(h.state().hasIdentity, mode === "403");
    assert.equal(h.notices.includes("reload"), mode !== "403");
    assert.deepEqual(h.storageAccess, []);
  });
}

const privateMediaSource = authSource + "\n" +
  app.slice(app.indexOf("async function fetchPrivateMedia"),app.indexOf("// Read at most one 8 MiB")) +
  app.slice(app.indexOf("let activePreviewUrl ="),app.indexOf('document.querySelector("#withdrawal-request-form").addEventListener'));
for (const action of [
  'multipartRequest("product","GET")',
  'readSellerMediaReceipt("product","media",{size:1})',
  'previewModerationMedia(button)',
  'downloadModerationMedia(button)',
  'openPurchasedMedia(button,true)'
]) {
  for (const status of [401,403]) test("private media session "+status+" "+action, async()=>{
    let reloads=0, requests=0;
    const context=vm.createContext({
      location:{search:"",reload(){reloads++;}}, URLSearchParams, Blob, notify(){},
      button:{dataset:{purchase:"purchase",media:"media",mediaId:"media",mediaType:"application/pdf"}},
      fetch:async (path,options)=>{
        requests++;
        assert.match(path,/^\/api\//);
        assert.equal(options.headers.Authorization,"Bearer synthetic");
        return response(status,{error:"denied"});
      }
    });
    vm.runInContext(privateMediaSource+'\ncurrentUser={id:"member"}; idToken="synthetic";',context);
    const call=vm.runInContext(action,context);
    if (/^(multipart|readSeller)/.test(action)) await assert.rejects(call,/denied/);
    else await call;
    assert.equal(requests,1);
    assert.equal(reloads,status===401?1:0);
    assert.equal(vm.runInContext("Boolean(currentUser && idToken)",context),status===403);
  });
}
