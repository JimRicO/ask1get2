import { measures } from "./contracts";
import { recognize, ingredientKey, fits, assess } from "./bar.js";
import { normalize, measure } from "./recipes.js";
import { classics } from "./reference.js";
import { published } from "./published.js";
import { readLines, localDate } from "./menu.js";
import { searchOnline, fetchRecipe } from "./online.js";
import { esc, icon } from "./format.js";

const library = [...classics, ...published];
const clean = (s) => s?.trim() || "";
const compact = (s) => normalize(s).replace(/\s/g, "");
const dateFreePrice =
  /^(?:[€£$¥₹]\s*)?\d{1,4}(?:[.,]\d{1,2})?\s*(?:[¢€£$¥₹]|EUR|USD|GBP)?$/i;
export function baseRecipe(name, related = "") {
  const title = " " + normalize(name) + " ";
  return (
    library.find((r) => normalize(r.name) === normalize(name)) ||
    library.find((r) => related && normalize(r.name) === normalize(related)) ||
    library
      .filter(
        (r) =>
          r.name.length >= 5 && title.includes(" " + normalize(r.name) + " "),
      )
      .sort((a, b) => b.name.length - a.name.length)[0]
  );
}

// Summarize only cues in the transcription. Keep the source for spellings and full notes.
function localDescription(ingredients, title, other) {
  const source = normalize([title, ...other].join(" "));
  const cask =
    /\b(casked|barrel aged|cask aged|fut|tonneau|barrica|botte)\b/.test(source);
  const flavors = [];
  for (const [pattern, tag] of [
    [/\b(round|rounded|rond|ronde|redondo)\b/, "Round"],
    [/\b(intense|intenso|bold)\b/, "Intense"],
    [/\b(fresh|frais|fraiche|fresco)\b/, "Fresh"],
    [/\b(bitter|amaro|amer)\b/, "Bitter"],
    [/\b(spicy|epice|picante)\b/, "Spicy"],
  ]) {
    if (pattern.test(source)) flavors.push(tag);
  }
  const cues = flavors.map((x) => x.toLowerCase());
  if (cask) cues.push("cask-aged");
  const profile = cues.join(", ");
  const list = new Intl.ListFormat("en").format([
    ...new Set(ingredients.map((i) => i.key)),
  ]);
  let description =
    (/^[aeiou]/.test(profile) ? "An " : "A ") +
    (profile ? profile + " " : "") +
    "cocktail with " +
    list +
    ".";
  const duration = source.match(
    /\b(at least|minimum|au moins|minimo)(?: of| d| de)? (one|une?|una|a|\d+) (day|jour|dia|week|semaine|semana|month|mois|mes|year|an|ano)s?\b/,
  );
  if (cask && duration) {
    const value = Number(duration[2]) || 1;
    const unit = [
      ["day", "jour", "dia"],
      ["week", "semaine", "semana"],
      ["month", "mois", "mes"],
      ["year", "an", "ano"],
    ].find((u) => u.includes(duration[3]))[0];
    description +=
      " The menu specifies at least " +
      (value === 1 ? "one" : value) +
      " " +
      unit +
      (value === 1 ? "" : "s") +
      " in the barrel.";
  }
  return { description: description.slice(0, 500), flavors };
}

// Conservative fallback for a single printed card. Never infer amounts from a price,
// year or product name. Keep the transcription accessible even when OCR is uncertain.
export function fromText(text, mode = "auto") {
  const lines = text
    .split(/\n/)
    .map((x) => x.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  const prices = lines.filter(
    (s) => dateFreePrice.test(s) || /[$€£¥]\s*\d|\d\s*[$€£¥]/.test(s),
  );
  const menu = () => ({
    kind: "menu",
    rows: readLines(text),
    text,
    uncertain: "Check the transcription, prices and line breaks.",
  });
  if (mode === "food" || prices.length > 1) return menu();
  const index = lines.findIndex((x) => /\p{L}{3}/u.test(x) && x.length >= 4);
  if (index < 0) return mode === "menu" ? menu() : null;
  const first = lines[index].replace(
    /\s+(?:[$€£¥]\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*[$€£¥])$/,
    "",
  );
  const ref = baseRecipe(first);
  const ingredients = [];
  const other = [];
  for (const line of lines.slice(index + 1)) {
    if (
      !/\p{L}{3}/u.test(line) ||
      line.length > 100 ||
      dateFreePrice.test(line)
    )
      continue;
    const qty = line.match(
      /^(\d+(?:[.,]\d+)?)\s*(ml|cl|oz|parts?|dashes|dash|tsp|tbsp)\s+(.+)/i,
    );
    const original = qty?.[3] || line;
    const hit = recognize(original);
    if (!hit || /[,;:]/.test(original) || original.split(" ").length > 7) {
      if (ingredients.length && original.length > 7) other.push(original);
      continue;
    }
    const prev = ingredients.at(-1);
    if (
      prev &&
      ingredientKey(prev.name) === ingredientKey(hit.name) &&
      hit.label &&
      !qty &&
      !prev.name.includes(hit.label)
    ) {
      prev.name = (prev.name + " " + original).slice(0, 100);
      continue;
    }
    ingredients.push({
      name: original,
      key: hit.name,
      amount: qty ? Number(qty[1].replace(",", ".")) : null,
      unit: qty
        ? qty[2]
            .toLowerCase()
            .replace(/^parts?$/, "part")
            .replace(/^dashes$/, "dash")
        : "",
      printed: qty ? qty[1] + qty[2] : "",
    });
  }
  if (ingredients.length < 2 || ingredients.length > 30 || first.length > 100)
    return mode === "menu" || prices.length ? menu() : null;
  const title =
    ref && normalize(first).endsWith(normalize(ref.name))
      ? first
          .slice(0, first.length - ref.name.length)
          .toLowerCase()
          .replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase()) + ref.name
      : first;
  const price =
    prices[0]?.match(
      /(?:[$€£¥₹]\s*)?\d+(?:[.,]\d+)?\s*(?:[¢€£$¥₹]|EUR|USD|GBP)?$/i,
    )?.[0] || "";
  const summary = localDescription(ingredients, title, other);
  return {
    kind: "cocktail",
    title,
    ingredients,
    raw: text.slice(0, 12000),
    language: /\b(notre|avec|vieillissement|renseignez|chez|aussi)\b/i.test(
      text,
    )
      ? "French"
      : "",
    related: ref?.name || "",
    ...summary,
    price: price.replace(/¢$/, "").trim(),
    uncertain:
      "Read on this device. Check spelling, currency and ingredients against the photo.",
  };
}

export function scanControls() {
  return '<div class="read-mode"><p class="helper">Wine Cellar AI reads photos in multiple languages. Your notes stay private.</p><label class="check-row"><input type="checkbox" name="localOnly"> Read on this device only (limited languages)</label></div>';
}
export async function readPhoto(
  prepared,
  { service, mode, signal, progress, localOnly },
) {
  signal.throwIfAborted();
  if (!localOnly && service.scan) {
    progress("Identifying the photo and its language…");
    let result;
    try {
      result = await service.scan(
        prepared.jpeg,
        mode,
        navigator.language || "en",
      );
    } catch {
      /* Continue on device. */
    }
    signal.throwIfAborted();
    if (
      result?.kind === "bottle" ||
      result?.kind === "menu" ||
      result?.kind === "cocktail"
    )
      return result;
    if (result?.name && result?.category) return { ...result, kind: "bottle" };
  }
  if (mode === "bottle") return null;
  progress("Reading the photo on this device…");
  const { readMenu } = await import("./reader.js");
  signal.throwIfAborted();
  const { text } = await readMenu(prepared.canvas, signal, (p) =>
    progress("Reading text · " + p + "%"),
  );
  signal.throwIfAborted();
  return fromText(text, mode);
}

export function photoDraft(result, jpeg) {
  const labels = [],
    warnings = [];
  const ingredients = result.ingredients.map((row) => {
    labels.push([row.name, clean(row.key)]);
    const unit = clean(row.unit);
    const open = unit.startsWith("To ") || unit === "For foam";
    const evidence = clean(row.printed);
    if (
      evidence &&
      !/[$€£¥₹¢%]|\b(?:years?|ans?|semaines?|weeks?|days?|jours?|USD|EUR|GBP|proof)\b/i.test(
        evidence,
      ) &&
      measures.includes(unit) &&
      (open || row.amount > 0) &&
      result.raw
        .normalize("NFKC")
        .replace(/\s/g, "")
        .toLowerCase()
        .includes(evidence.normalize("NFKC").replace(/\s/g, "").toLowerCase())
    )
      return [row.name, open ? null : row.amount, unit];
    if (evidence || row.amount)
      warnings.push(row.name + (evidence ? " · " + evidence : ""));
    return [row.name, null, "Not listed"];
  });
  const reason = [
    result.uncertain,
    warnings.length ? "Verify quantities for " + warnings.join(", ") : "",
  ]
    .filter(Boolean)
    .join(" ");
  const base = labels[0][1] || ingredients[0][0];
  const journal = {
    venue: result.venue,
    location: result.location,
    price: result.price,
    creator: result.creator,
    origin: result.source,
    date: localDate(),
  };
  return {
    name: result.title,
    base,
    ingredients,
    method: result.method || "",
    glass: result.glass || "",
    garnish: result.garnish || "",
    flavors: result.flavors?.length ? result.flavors : ["From a photo"],
    description:
      result.description ||
      ingredients
        .map((i) => i[0])
        .join(", ")
        .slice(0, 500),
    scanSource: {
      language: result.language || "",
      raw: result.raw,
      related: result.related || "",
      labels,
      uncertain: reason.slice(0, 800),
    },
    journal,
    photo: jpeg,
    newPhoto: true,
  };
}

export function photoInfo(source) {
  if (!source) return "";
  return (
    '<section class="scan-summary"><div class="eyebrow">' +
    esc(["From a photo", source.language].filter(Boolean).join(" · ")) +
    "</div>" +
    (source.reconstruction
      ? '<p class="reconstruction">' + esc(source.reconstruction) + "</p>"
      : "") +
    (source.uncertain
      ? '<p class="doubt">' + esc(source.uncertain) + "</p>"
      : "") +
    '<details><summary>Original text</summary><p dir="auto">' +
    esc(source.raw) +
    "</p></details></section>"
  );
}

const mixingName = (name, source) =>
  source.labels.find(([n]) => n === name)?.[1] || name;
export function proposeFormula(draft, formula) {
  if (!formula || !draft.scanSource) return null;
  const used = new Set(),
    changes = [];
  const ingredients = draft.ingredients.map(([name, n, unit], i) => {
    const key = mixingName(name, draft.scanSource);
    const match = (predicate) =>
      formula.ingredients.findIndex(([s], j) => !used.has(j) && predicate(s));
    let at = match((s) => ingredientKey(s) === ingredientKey(key));
    if (at < 0) at = match((s) => fits({ name: key }, s));
    if (at < 0 && i === 0 && fits({ name: key }, "Whiskey"))
      at = match((s) => fits({ name: s }, "Whiskey"));
    if (at < 0) return [name, n, unit];
    used.add(at);
    if (unit !== "Not listed") return [name, n, unit];
    const [ref, q, u = "part"] = formula.ingredients[at];
    const next = [name, q, u];
    changes.push(
      name +
        " · " +
        measure(next) +
        (ingredientKey(ref) !== ingredientKey(key)
          ? " (" + ref + " in the reference)"
          : ""),
    );
    return next;
  });
  const method =
    !draft.method &&
    used.size === formula.ingredients.length &&
    used.size === draft.ingredients.length
      ? formula.method
      : "";
  if (!changes.length && !method) return null;
  return { ingredients, method, changes, formula };
}

export function setupReview(
  form,
  item,
  stock,
  service,
  signal,
  readDraft,
  setResearch,
) {
  const panel = form.querySelector(".scan-review");
  if (!panel) return;
  const out = panel.querySelector(".bar-check"),
    button = panel.querySelector(".rebuild"),
    preview = panel.querySelector(".proposal");
  function update() {
    const draft = readDraft(),
      m = assess(draft, stock);
    out.innerHTML =
      "<b>" +
      m.have +
      " of " +
      m.total +
      " ingredients in my bar</b>" +
      (m.missing.length
        ? "<p>Missing · " + esc(m.missing.join(", ")) + "</p>"
        : "");
    const gaps =
      draft.ingredients.some((i) => i[2] === "Not listed") || !draft.method;
    panel.querySelector(".gaps").hidden = !gaps;
    button.hidden = !gaps;
    const names = draft.ingredients.map((i) => i[0]).filter(Boolean);
    panel.querySelector(".scan-lines").textContent = names.join(" · ");
    preview.replaceChildren();
  }
  form.querySelector("#lines").addEventListener("input", update);
  form.querySelector("[name=method]").addEventListener("input", update);
  form.querySelector("#name").addEventListener("input", update);
  form.querySelector(".recipe-lines").addEventListener("click", (e) => {
    if (e.target.closest("button")) update();
  });
  button.onclick = async () => {
    const draft = readDraft();
    let proposal = proposeFormula(
      draft,
      baseRecipe(draft.name, item.scanSource.related),
    );
    if (!proposal && service.webPolicy?.() !== "off") {
      if (
        service.webPolicy?.() === "ask" &&
        !window.confirm(
          "Search the online catalogue using only the cocktail name?",
        )
      )
        return;
      button.disabled = true;
      preview.textContent = "Looking for a published reference…";
      try {
        const query = item.scanSource.related || draft.name;
        const rows = await searchOnline({ query, stock, signal });
        const row = rows.find((r) => compact(r.name) === compact(query));
        if (row)
          proposal = proposeFormula(
            draft,
            await fetchRecipe(row, null, signal),
          );
      } catch {
        /* Keep the original available even when the index is down. */
      } finally {
        button.disabled = false;
      }
    }
    if (
      signal.aborted ||
      !form.isConnected ||
      JSON.stringify(readDraft()) !== JSON.stringify(draft)
    )
      return;
    if (!proposal) {
      preview.textContent =
        "No close reference found. Save the original now or fill in your own measures.";
      return;
    }
    const { changes, formula, method, ingredients } = proposal;
    const note =
      "Reconstruction based on " +
      formula.name +
      ". Suggested " +
      (changes.length && method
        ? "measures and method"
        : method
          ? "method"
          : "measures") +
      " are estimates, not printed on the card.";
    preview.innerHTML =
      "<p>" +
      esc(note) +
      "</p>" +
      changes.map((s) => "<p>" + esc(s) + "</p>").join("") +
      (method ? "<p>" + esc(method) + "</p>" : "") +
      (formula.research?.sources[0]
        ? '<a href="' +
          esc(formula.research.sources[0]) +
          '" target="_blank" rel="noreferrer noopener">View reference ↗</a>'
        : "") +
      '<button class="secondary" type="button">Apply suggestions</button>';
    preview.scrollIntoView({ block: "nearest" });
    preview.querySelector("button").onclick = () => {
      if (JSON.stringify(draft) !== JSON.stringify(readDraft()))
        return update();
      for (const [i, row] of [
        ...form.querySelectorAll(".ingredient-line"),
      ].entries()) {
        const [, n, u] = ingredients[i];
        if (row.querySelector(".unit").value !== "Not listed") continue;
        const select = row.querySelector(".unit");
        select.value = u;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        row.querySelector(".amount").value = n ?? "";
      }
      if (method) form.querySelector("[name=method]").value = method;
      item.scanSource = { ...item.scanSource, reconstruction: note };
      setResearch(formula.research);
      form.querySelector(".scan-summary").outerHTML = photoInfo(
        item.scanSource,
      );
      update();
      preview.textContent = "Suggestions applied. Review before saving.";
    };
  };
  update();
}
export function reviewMarkup(item) {
  if (!item.scanSource) return "";
  return (
    '<div class="scan-review"><div class="eyebrow">Ingredients</div><p class="scan-lines" dir="auto"></p><p class="helper gaps">You can save this with missing measures or instructions.</p><details><summary>Check my bar</summary><div class="bar-check"></div></details><button type="button" class="text-icon rebuild">' +
    icon("mix") +
    'Reconstruct recipe</button><div class="proposal" role="status"></div></div>'
  );
}
