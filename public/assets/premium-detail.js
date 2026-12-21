// Progressive enhancement over the rendered public manifest. No media URL or
// private response is read here. App.js retains ownership of checkout and access.
function fold(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function filterFiles(entries, query) {
  const words = fold(query).trim().split(/\s+/);
  let visible = 0;
  for (const entry of entries) {
    entry.row.hidden = !words.every(word => entry.key.includes(word));
    if (!entry.row.hidden) visible++;
  }
  return visible;
}

function addFileSearch(content) {
  const list = content.querySelector(".product-detail-files");
  if (!list || list.children.length < 4 || content.querySelector(".detail-file-search")) return;
  const entries = Array.from(list.children, row => ({
    row,
    key: fold([row.querySelector("strong"), row.querySelector(".detail-file-type")]
      .map(node => node?.textContent || "").join(" "))
  }));
  const group = document.createElement("div");
  group.className = "detail-file-search";
  const input = document.createElement("input");
  input.type = "search";
  input.autocomplete = "off";
  input.maxLength = 100;
  input.placeholder = "Filtrer par nom ou format";
  input.setAttribute("aria-label", "Filtrer les fichiers par nom ou format");
  list.id = "detail-file-list";
  input.setAttribute("aria-controls", list.id);
  const result = document.createElement("span");
  result.setAttribute("role", "status");
  const refresh = () => {
    const n = filterFiles(entries, input.value);
    result.textContent = n ? n + " sur " + entries.length : "Aucun fichier correspondant";
  };
  input.addEventListener("input", refresh);
  group.append(input, result);
  list.before(group);
  refresh();
}

export function installReader(dialog) {
  const close = dialog.querySelector("#media-preview-close");
  const slot = dialog.querySelector(".media-preview-content");
  if (!slot || !close || dialog.querySelector(".reader-expand")) return;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "btn-small reader-expand";
  toggle.setAttribute("aria-controls", slot.id = "reader-stage");
  const resize = expanded => {
    dialog.classList.toggle("reader-expanded", expanded);
    toggle.textContent = expanded ? "Réduire" : "Agrandir";
    toggle.setAttribute("aria-label", toggle.textContent + " le lecteur");
  };
  resize(false);
  toggle.addEventListener("click", () => resize(!dialog.classList.contains("reader-expanded")));
  close.before(toggle);
  // Native Escape closes the dialog without going through the close button.
  // Release the viewer then too, unless another media item has already opened.
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    resize(false);
    slot.querySelector("video")?.pause();
    slot.replaceChildren();
  });
}

if (typeof document !== "undefined") {
  const content = document.querySelector("#product-detail-dialog .product-detail-content");
  if (content) {
    addFileSearch(content);
    new MutationObserver(() => addFileSearch(content)).observe(content, {childList: true});
  }
  const reader = document.querySelector("#media-preview-dialog");
  if (reader) installReader(reader);
}
