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

export function lookup(editor, service, launch, kind, catalog = []) {
  const wine = kind === "wine";
  editor.innerHTML = `<form id="entry-form">
    <div class="form-title"><h2 id="formTitle">${wine ? "From my cellar" : "Find a recipe"}</h2>
    <button type="button" class="circle close" aria-label="Close search">${icon("close")}</button></div>
    <div class="form-content">
      <label class="field">${wine ? "Search in-stock wines" : "Cocktail name"}
      <input type="search" name="query" placeholder="${wine ? "Name, vintage or style" : "Try a Paper Plane"}" maxlength="100" autocomplete="off" ${wine ? "" : "required"}></label>
      <p class="helper">${wine ? "Pick a wine to add a copy to your bar. Wine Cellar stock stays unchanged." : "Choose a recipe from the bar library to adapt privately, or search the web."}</p>
      ${wine ? "" : '<div class="lookup-result library-result" aria-live="polite"></div>'}
      <div class="lookup-result remote-result" role="status">${wine ? "Loading your wines…" : ""}</div>
    </div>
    ${
      wine
        ? ""
        : `<footer><div id="normal-actions"><button type="button" class="text-icon cancel">Cancel</button>
      <button type="submit" class="primary">${icon("search")}Search web</button></div></footer>`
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
  query.oninput = () => {
    result.textContent = "";
    const q = normalize(query.value);
    const items = q
      ? catalog
          .filter((r) => matches(r, q))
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
          `<button type="button" data-index="${i}"><span>${esc(r.name)}<small>${esc(r.edition)} · ${esc(r.attribution)}</small></span>${icon("plus")}</button>`,
      )
      .join("");
    local.onclick = (e) => {
      const selected = e.target.closest("[data-index]");
      if (selected)
        launch("recipe", {
          ...items[Number(selected.dataset.index)],
          photo: false,
        });
    };
  };
  query.focus();
  form.querySelector(".cancel").onclick = close;
  const search = form.querySelector("button[type=submit]");
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!query.value.trim() || search.disabled) return;
    search.disabled = query.disabled = true;
    result.textContent = "Searching for a recipe and checking sources…";
    try {
      const draft = await service.research("recipe", query.value.trim());
      if (!live()) return;
      if (draft?.disabled) {
        result.textContent =
          "Web research is turned off in Profile. Enable it there to search.";
        return;
      }
      if (!draft) {
        result.textContent =
          "No recipe with a source found. Try another name or create it by hand.";
        return;
      }
      launch("recipe", draft);
    } catch {
      if (live())
        result.textContent =
          "Web search is unavailable. Try again or create a recipe by hand.";
    } finally {
      search.disabled = query.disabled = false;
    }
  };
}
