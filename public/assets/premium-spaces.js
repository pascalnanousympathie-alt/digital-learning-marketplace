// Enhance existing authorized views only. No extra request, stored query or copy of private data.
const icons = {
  "member-summary": "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "member-library": "M4 4v16 M8 4v16 M12 6v14 M16 4l5 15",
  "member-wallet": "M21 8H5a2 2 0 0 1 0-4h13v4 M3 6v12a2 2 0 0 0 2 2h16V8 M21 12h-6v4h6",
  "member-referral": "M10 14l4-4 M8 10l-3 3a4 4 0 0 0 6 6l3-3 M16 14l3-3a4 4 0 0 0-6-6l-3 3",
  "member-activity": "M3 12h4l3-8 4 16 3-8h4",
  "seller-deposits": "M3 5h7l2 3h9v12H3z",
  "seller-rules": "M5 3h14v18H5z M9 9h6 M9 13h6 M9 17h3",
  "seller-form": "M12 4v16 M4 12h16",
  "admin-content-queue": "M12 3l8 3v6q-1 6-8 9-7-3-8-9V6z M8 12l3 3 5-6",
  "withdrawal-review-panel": "M3 9h18L12 3z M6 12v6 M12 12v6 M18 12v6 M3 21h18",
  "operations-agent-panel": "M3 12h4l3-8 4 16 3-8h4",
  "ai-router-panel": "M10 4q0 10 9 10-9 0-9 8 0-8-8-8 8 0 8-10z M19 2v6 M16 5h6"
};

function addIcon(node, key) {
  if (!node || !Object.hasOwn(icons,key)) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("aria-hidden","true");
  svg.setAttribute("focusable","false");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("class","space-icon");
  svg.setAttribute("width","18");
  svg.setAttribute("height","18");
  const path = document.createElementNS(svg.namespaceURI,"path");
  path.setAttribute("d",icons[key]);
  svg.append(path);
  node.prepend(svg);
}

const fold = text => text.normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase("fr").trim();
export function filterLoadedTitles(cards, titleSelector, query) {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  let matches = 0;
  for (const card of cards) {
    const title = fold(card.querySelector(titleSelector)?.textContent || "");
    const excluded = !terms.every(term => title.includes(term));
    // Never clear the app's hidden attribute or change a disabled action.
    card.classList.toggle("space-filtered-out",excluded);
    if (!excluded) matches++;
  }
  return matches;
}

function addSearch(id, selector, title, label) {
  const list = document.getElementById(id);
  if (!list) return;
  const bar = document.createElement("div");
  bar.className = "space-filter";
  const input = document.createElement("input");
  input.type = "search";
  input.autocomplete = "off";
  input.maxLength = 120;
  input.placeholder = "Rechercher par titre";
  input.setAttribute("aria-label",label);
  input.setAttribute("aria-controls",id);
  const count = document.createElement("span");
  count.setAttribute("role","status");
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "btn-small";
  clear.textContent = "Effacer";
  bar.append(input,clear,count);
  list.before(bar);
  function refresh() {
    const cards = list.querySelectorAll(selector);
    if (!cards.length) input.value = "";
    bar.hidden = !cards.length;
    clear.hidden = !input.value;
    const result = filterLoadedTitles(cards,title,input.value);
    count.textContent = result + " sur " + cards.length + (cards.length===1 ? " titre chargé" : " titres chargés");
  }
  clear.addEventListener("click",()=>{input.value="";refresh();input.focus();});
  input.addEventListener("input",refresh);
  new MutationObserver(refresh).observe(list,{childList:true});
  refresh();
}

if (typeof document !== "undefined") {
  for (const link of document.querySelectorAll(".content-view .section-shortcuts a[href^='#']")) {
    addIcon(link,link.getAttribute("href").slice(1));
  }
  ["member-wallet","member-activity","withdrawal-review-panel","member-library"].forEach((key,index)=>{
    addIcon(document.querySelectorAll("#member-summary .stat-card > span")[index],key);
  });
  addSearch("purchased-list",":scope > .purchased-item","h3","Rechercher dans ma bibliothèque");
  addSearch("seller-deposits-list",":scope > .seller-deposit-card","strong","Rechercher dans mes dépôts chargés");
  addSearch("moderation-list",":scope > .moderation-card","h3","Rechercher dans les contenus à examiner");
}
