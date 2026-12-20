import { esc, icon } from "./format.js";
import { measure, normalize, remixDraft } from "./recipes.js";
import { assess, fits } from "./bar.js";
import { relatedName } from "./families.js";
import { searchOnline, fetchRecipe, bottleQuery } from "./online.js";
import {
  databaseLink,
  searchCocktailDB,
  fetchCocktailDB,
} from "./cocktail-db.js";

const credit = (url) =>
  `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(new URL(url).hostname.replace(/^www\./, ""))} ↗</a>`;
function availability(match) {
  return match.ready
    ? '<span class="available">Ready to mix</span>'
    : "Missing " + esc(match.missing.join(", "));
}

// Only the selected formula enters the editor. Neither source IDs nor private photos transfer.
export function recipePreview(
  container,
  record,
  { stock, bottle, launch, menu },
) {
  const match = assess(record, stock, bottle);
  const source = record.research?.sources?.[0];
  container.innerHTML = `<div class="online-detail">
    <h3>${esc(record.name)}</h3>
    ${record.research?.summary ? `<p class="helper">${esc(record.research.summary)}</p>` : ""}
    <div class="web-inventory">${bottle && !match.rows.some((r) => r.selected) ? "Related recipe · Check the bottle listed below.<br>" : ""}${availability(match)}</div>
    <ul>${record.ingredients.map((row) => `<li><span>${esc(row[0])}</span><b>${esc(measure(row))}</b></li>`).join("")}</ul>
    <p>${esc(record.method)}</p>
    <small>${esc([record.glass, record.garnish].filter(Boolean).join(" · "))}</small>
    ${source ? credit(source) : ""}
    <div class="tool-row"><button type="button" class="secondary" data-choose>${icon("plus")}${menu ? "Use as a reconstruction" : "Add to my recipes"}</button>
    ${menu ? "" : '<button type="button" class="text-icon" data-adapt>' + icon("mix") + "Remix cocktail</button>"}</div></div>`;
  function choose(remix) {
    const {
      name,
      base,
      ingredients,
      flavors,
      description,
      method,
      glass,
      garnish,
      research,
    } = record;
    const draft = {
      name,
      base,
      ingredients,
      flavors,
      description,
      method,
      glass,
      garnish,
      research,
    };
    if (record.id) draft.inspiredBy = { id: String(record.id), name };
    if (menu) draft.menu = menu;
    if (remix) {
      draft.name = remixDraft({ ...record, id: record.id || "online" }).name;
      if (research)
        draft.research = {
          ...research,
          summary: (
            "Starting recipe · " +
            name +
            ". " +
            research.summary
          ).slice(0, 800),
        };
      draft.onlineRemix = true;
    }
    launch("recipe", draft);
  }
  container.querySelector("[data-choose]").onclick = () => choose(false);
  const adapt = container.querySelector("[data-adapt]");
  if (adapt) adapt.onclick = () => choose(true);
}

// One request per visible query. A page, filter or account change invalidates late responses.
export function discovery(service, launch, signal) {
  let key = "",
    controller,
    timer;
  const stop = () => {
    clearTimeout(timer);
    controller?.abort();
    key = "";
  };
  signal?.addEventListener("abort", stop, { once: true });
  return function update(
    el,
    {
      query = "",
      bottle,
      stock = [],
      count = 0,
      enabled = true,
      menu,
      dialog = false,
      submit = false,
    } = {},
  ) {
    const term = bottle ? bottleQuery(bottle) : query.trim();
    const policy = service.webPolicy?.() ?? "ask";
    const id = JSON.stringify([
      enabled,
      term,
      bottle?.id,
      bottle?.label,
      policy,
      count,
      stock.map((i) => [i.id, i.revision, i.inStock]),
    ]);
    if (key === id) {
      if (submit) el.querySelector("[data-online]")?.click();
      return;
    }
    stop();
    key = id;
    el.hidden = !enabled || term.length < 2;
    el.replaceChildren();
    if (el.hidden) return;
    controller = new AbortController();
    const active = controller.signal;
    const live = () =>
      !active.aborted &&
      el.isConnected &&
      (!dialog || el.closest("dialog")?.open);
    const alt =
      !bottle &&
      /^black\b/.test(normalize(term)) &&
      relatedName(normalize(term));
    const hint = alt
      ? `<p class="helper">Possible match · <b>${esc(alt)}</b>. You can also search for “${esc(term)}”.</p>`
      : "";
    const direct = !bottle && databaseLink(term);
    const label = direct
      ? "Open in Cocktail DB"
      : bottle
        ? "Find more with " + term
        : "Search online for “" + term + "”";
    el.innerHTML =
      hint +
      (policy === "off"
        ? '<p class="helper">Online search is off in Profile. You can still use the saved collection.</p>'
        : `<div class="tool-row"><button type="button" class="text-icon" data-online>${icon("search")}${esc(label)}</button></div>
     <div class="catalogues"></div>
     <button type="button" class="text-icon wider-web" hidden>Search the wider web</button><div class="extra-result"></div>`);
    if (policy === "off") return;
    const button = el.querySelector("[data-online]"),
      results = el.querySelector(".catalogues"),
      extra = el.querySelector(".extra-result"),
      wide = el.querySelector(".wider-web");
    const options = { stock, bottle, launch, menu };
    function rowFor(row) {
      const box = document.createElement("details");
      const db = row.section === "recipes";
      const summary = db
        ? "View ingredients and measures"
        : (row.swap ? esc(row.swap) + "<br>" : "") + availability(row.match);
      box.innerHTML = `<summary><strong>${esc(row.name)}</strong><span>${summary}</span>${icon("down")}</summary><div class="web-body"></div>`;
      const details = box.querySelector(".web-body");
      let loading = false,
        done = false;
      box.ontoggle = async () => {
        if (!box.open || loading || done) return;
        loading = true;
        details.textContent = "Loading measures…";
        try {
          const draft = db
            ? await fetchCocktailDB(row, active, service.cocktailDB)
            : await fetchRecipe(row, bottle, active);
          if (!live()) return;
          if (draft) {
            if (db) {
              const match = assess(draft, stock, bottle);
              box.querySelector("summary span").innerHTML =
                bottle && !match.rows.some((r) => r.selected)
                  ? "Related recipe"
                  : availability(match);
            }
            recipePreview(details, draft, options);
          } else
            details.innerHTML = `<p>Check the original for the complete measures. ${credit(row.url)}</p>`;
          done = true;
        } catch {
          if (live())
            details.innerHTML = `<p>Couldn’t load the recipe. Reopen to retry or view ${credit(row.url)}.</p>`;
        } finally {
          loading = false;
        }
      };
      return box;
    }
    // Render each source as it settles so a slow or unavailable source
    // never blocks the other one. Keep distinct published formulas separate.
    async function showSource(
      name,
      lookup,
      section = document.createElement("section"),
    ) {
      section.className = "online-source";
      section.innerHTML =
        '<div class="online-status" role="status"></div><div class="online-list"></div>';
      if (!section.parentNode) results.append(section);
      const status = section.querySelector(".online-status");
      const list = section.querySelector(".online-list");
      const unavailable = () => {
        status.textContent = name + " is unavailable right now. ";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "text-icon";
        retry.textContent = "Retry " + name;
        retry.onclick = () => {
          if (live()) void showSource(name, lookup, section);
        };
        status.append(retry);
      };
      status.textContent = "Checking " + name + "…";
      try {
        const { rows, collection, partial } = await lookup();
        if (!live()) return;
        if (!rows.length) {
          if (partial) unavailable();
          else status.textContent = "No matches at " + name + ".";
          return;
        }
        const title = collection
          ? `<a href="${esc(collection.url)}" target="_blank" rel="noopener noreferrer">${esc(name)} · ${esc(collection.name)} ↗</a>`
          : esc(name);
        status.innerHTML =
          title +
          " · " +
          rows.length +
          (rows.length === 1 ? " recipe" : " recipes") +
          (partial ? " · Partial results" : "");
        list.replaceChildren(...rows.slice(0, 6).map(rowFor));
        if (rows.length > 6) {
          const more = document.createElement("button");
          more.type = "button";
          more.className = "text-icon";
          more.textContent = "Show " + (rows.length - 6) + " more from " + name;
          more.onclick = () => {
            const next = rows.slice(6).map(rowFor);
            list.append(...next);
            more.remove();
            next[0].querySelector("summary").focus({ preventScroll: true });
          };
          section.append(more);
        }
        return true;
      } catch {
        if (live()) unavailable();
      }
    }
    button.onclick = async () => {
      clearTimeout(timer);
      if (!live() || button.disabled) return;
      button.disabled = true;
      results.replaceChildren();
      const request = { query: term, bottle, stock, signal: active };
      const searches = [
        showSource("Cocktail DB", () =>
          searchCocktailDB(request, service.cocktailDB),
        ),
      ];
      if (!direct)
        searches.push(
          showSource("24cocktails", async () => ({
            rows: await searchOnline(request),
          })),
        );
      const found = await Promise.all(searches);
      if (live()) {
        button.disabled = false;
        button.hidden = found.some(Boolean);
        wide.hidden = !!direct;
      }
    };
    // Preserve the existing explicit, search-grounded Wine Cellar lookup as a fallback.
    wide.onclick = async () => {
      wide.disabled = true;
      extra.textContent = "Checking published recipes and sources…";
      try {
        const draft = await service.research(
          "recipe",
          bottle
            ? "Cocktail featuring " + term + " as a required ingredient"
            : term,
        );
        if (!live()) return;
        if (
          !draft?.research?.sources?.length ||
          (bottle && !draft.ingredients.some(([n]) => fits(bottle, n)))
        )
          extra.textContent = draft?.disabled
            ? "Research is off in Profile."
            : "No other recipe with a verifiable source found.";
        else recipePreview(extra, draft, options);
      } catch {
        if (live())
          extra.textContent = "Web search is unavailable. Please try again.";
      } finally {
        wide.disabled = false;
      }
    };
    if (submit) button.click();
    else if (
      policy === "auto" &&
      (bottle ? count < 4 : count === 0 || alt) &&
      term.length >= 3
    )
      timer = setTimeout(() => button.click(), bottle ? 220 : 800);
  };
}
