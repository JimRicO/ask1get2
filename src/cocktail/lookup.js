import { discovery, recipePreview } from "./discovery.js";
import { esc, icon } from "./format.js";
import { matches, normalize } from "./recipes.js";

export function references(research, attribution) {
  if (!research?.sources?.length) return "";
  const links = research.sources
    .map((url) => {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:") return "";
        return `<a href="${esc(parsed.href)}" target="_blank" rel="noopener noreferrer">${esc(parsed.hostname.replace(/^www\./, ""))} ↗</a>`;
      } catch {
        return "";
      }
    })
    .join("");
  return `<div class="source-box">${research.summary ? `<p>${esc(research.summary)}</p>` : ""}<small>${esc(attribution || "Sources")}</small><div>${links}</div></div>`;
}

export function lookup(
  editor,
  service,
  launch,
  kind,
  catalog = [],
  stock = [],
  initial = "",
  menu,
) {
  const wine = kind === "wine";
  editor.innerHTML = `<form id="entry-form">
    <div class="form-title"><h2 id="formTitle">${wine ? "From my cellar" : "Find a recipe"}</h2>
    <button type="button" class="circle close" aria-label="Close search">${icon("close")}</button></div>
    <div class="form-content">
      <label class="field">${wine ? "Search in-stock wines" : "Cocktail, spirit or brand"}
      <input type="search" name="query" placeholder="${wine ? "Name, vintage or style" : "Try a Paper Plane or orange liqueur"}" maxlength="100" autocomplete="off" ${wine ? "" : "required"}></label>
      <p class="helper">${wine ? "Pick a wine to add a copy to your bar. Wine Cellar stock stays unchanged." : "Open a result to check its ingredients and source before saving."}</p>
      ${wine ? "" : '<div class="lookup-result library-result" aria-live="polite"></div>'}
      <div class="${wine ? "lookup-result" : "discovery"} remote-result" role="status">${wine ? "Loading your wines…" : ""}</div>
    </div>
    ${
      wine
        ? ""
        : `<footer><div id="normal-actions"><button type="button" class="text-icon cancel">Cancel</button>
      <button type="submit" class="primary">${icon("search")}Search online</button></div></footer>`
    }
  </form>`;
  const form = editor.querySelector("form"),
    query = form.elements.query,
    result = form.querySelector(".remote-result");
  const live = () => form.isConnected && editor.open;
  const close = () => editor.close();
  form.querySelector(".close").onclick = close;
  editor.oncancel = null;
  editor.onclose = null;
  if (!editor.open) editor.showModal();
  editor.scrollTop = 0;
  if (wine) {
    form.onsubmit = (e) => e.preventDefault();
    service
      .wines()
      .then((items) => {
        if (!live()) return;
        function display() {
          const q = query.value.trim().toLocaleLowerCase();
          const matches = items.filter((item) =>
            (item.label + " " + item.name).toLocaleLowerCase().includes(q),
          );
          result.innerHTML = matches.length
            ? matches
                .map(
                  (item, i) =>
                    `<button type="button" data-index="${i}"><span>${esc(item.label)}<small>${esc(item.name)}</small></span>${icon("plus")}</button>`,
                )
                .join("")
            : items.length
              ? "No matching wines."
              : "You have no wines in stock.";
          result.onclick = (e) => {
            const row = e.target.closest("button[data-index]");
            if (row) launch("ingredient", matches[Number(row.dataset.index)]);
          };
        }
        query.oninput = display;
        display();
      })
      .catch((err) => {
        if (live()) result.textContent = err.message;
      });
    return;
  }
  const local = form.querySelector(".library-result");
  if (service.webPolicy?.() === "off") {
    form.querySelector('[type="submit"]').hidden = true;
  }
  const owner = new AbortController();
  editor.onclose = () => owner.abort();
  const show = discovery(service, launch, owner.signal);
  const update = (submit = false) => {
    const q = normalize(query.value);
    const items = q
      ? catalog
          .filter((r) => matches(r, q) && !r.menuOnly)
          .sort(
            (a, b) =>
              Number(normalize(b.name).startsWith(q)) -
              Number(normalize(a.name).startsWith(q)),
          )
          .slice(0, 6)
      : [];
    local.innerHTML = items
      .map(
        (r, i) =>
          `<details><summary>${esc(r.name)}<small>${esc(r.edition || "Original")}</small></summary><div data-choice="${i}"></div></details>`,
      )
      .join("");
    for (const el of local.querySelectorAll("[data-choice]")) {
      recipePreview(el, items[Number(el.dataset.choice)], {
        stock,
        launch,
        menu,
      });
    }
    show(result, {
      query: query.value,
      stock,
      count: items.length,
      menu,
      dialog: true,
      submit,
    });
  };
  query.oninput = () => update();
  query.value = initial;
  update();
  query.focus();
  form.querySelector(".cancel").onclick = close;
  form.onsubmit = (e) => {
    e.preventDefault();
    update(true);
    result.scrollIntoView({ block: "nearest" });
  };
}
