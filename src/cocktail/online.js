import { assess, fits, ingredientKey } from "./bar.js";
import { normalize } from "./recipes.js";
import { isPandan, relatedName, searchTerms, spiritStyle } from "./families.js";
import { searchedRecipe } from "./contracts";

const host = "https://24cocktails.com";
const validSlug = (s) =>
  typeof s === "string" && /^[a-zA-Z0-9_-]{1,140}$/.test(s);
function page(entry) {
  try {
    const url = new URL(entry.url);
    return validSlug(entry.slug) &&
      url.origin === host &&
      !url.username &&
      !url.password &&
      url.pathname === "/cocktail/" + entry.slug
      ? url.href
      : null;
  } catch {
    return null;
  }
}
const tidy = (s) => (typeof s === "string" ? s.trim() : "");
const ingredient = (s) =>
  tidy(s)
    .replace(/ \(freshly squeezed\)$/i, "")
    .replace(/^dark\/black\/blackstrap rum$/i, "Dark rum")
    .replace(/^angostura aromatic bitters$/i, "Angostura bitters");
export function bottleQuery(bottle) {
  const key = ingredientKey(bottle.name);
  if (isPandan(key)) return "pandan liqueur";
  const style = spiritStyle(key);
  return style && fits(bottle, style) ? style : key;
}
// A regional/brand-specific pour may be adapted to a matching style. Only
// change one pour and keep the original requirement visible on the saved card.
function adaptRum(ingredients, bottle) {
  if (!bottle || ingredients.some(([name]) => fits(bottle, name))) return "";
  const alternatives = ingredients.flatMap(([name], index) => {
    const key = normalize(name);
    const style = spiritStyle(key);
    if (
      ![
        "White rum",
        "Aged rum",
        "Dark rum",
        "Aged rhum agricole",
        "White rhum agricole",
      ].includes(style) ||
      /\b(overproof|proof|flavored|flavoured|infused|coconut|pineapple|banana|vanilla|spice|spiced|blackstrap|navy)\b/.test(
        key,
      ) ||
      !fits(bottle, style)
    )
      return [];
    return [{ index, style, name }];
  });
  const pick =
    alternatives.find((a) => a.style === bottleQuery(bottle)) ??
    alternatives[0];
  if (!pick) return "";
  ingredients[pick.index][0] = pick.style;
  return "Variation · " + pick.style + " in place of " + pick.name + ".";
}
export function relevantRows(raw, bottle, stock, query) {
  if (!Array.isArray(raw?.results)) throw Error("Invalid catalogue");
  const rows = [];
  const q = searchTerms(normalize(query));
  const alt = relatedName(normalize(query));
  const seen = new Set();
  for (const entry of raw.results) {
    const link = page(entry);
    if (
      !link ||
      !tidy(entry.name) ||
      entry.name.length > 100 ||
      seen.has(entry.slug) ||
      !Array.isArray(entry.ingredients) ||
      !entry.ingredients.length ||
      entry.ingredients.length > 30
    )
      continue;
    const ingredients = entry.ingredients.map((s) => [ingredient(s)]);
    if (ingredients.some(([n]) => !n || n.length > 100)) continue;
    const swap = adaptRum(ingredients, bottle);
    const rec = { name: entry.name, ingredients };
    const match = assess(rec, stock, bottle);
    if (bottle && !match.rows.some((r) => r.selected)) continue;
    const title = searchTerms(normalize(entry.name));
    const score =
      title === q
        ? 0
        : title.startsWith(q)
          ? 1
          : alt && title.startsWith("dark stormy")
            ? 2
            : 3;
    if (alt && score === 3) continue;
    rows.push({ ...rec, slug: entry.slug, url: link, match, score, swap });
    seen.add(entry.slug);
  }
  return rows.sort(
    (a, b) =>
      (bottle ? Number(!!a.swap) - Number(!!b.swap) : a.score - b.score) ||
      a.match.missing.length - b.match.missing.length,
  );
}
async function request(path, signal, read) {
  const stop = new AbortController();
  const abort = () => stop.abort();
  const timeout = setTimeout(abort, 12000);
  signal?.throwIfAborted();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    const res = await read(host + "/api/v1/" + path, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: stop.signal,
    });
    if (!res.ok) throw Error("Catalogue unavailable");
    return await res.json();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
export async function searchOnline(
  { query, bottle, stock, signal },
  read = fetch,
) {
  // Only a name (or the selected mixing ingredient) goes to the public index.
  const name = (bottle ? bottleQuery(bottle) : query.trim()).slice(0, 100);
  if (!name) return [];
  const candidates = [name];
  if (!bottle && relatedName(normalize(name))) candidates.push("stormy");
  else if (bottle) {
    const k = normalize(name);
    if (k.includes("agricole")) candidates.push("aged rum", "rum");
    else if (k.endsWith(" liqueur"))
      candidates.push(k.replace(/ liqueur$/, ""));
  } else if (/\b(and|n)\b/gi.test(name) || /[&’']/.test(name))
    candidates.push(searchTerms(normalize(name)));
  for (const term of new Set(candidates)) {
    const raw = await request(
      "search?q=" + encodeURIComponent(term),
      signal,
      read,
    );
    const rows = relevantRows(raw, bottle, stock, name);
    if (rows.length) return rows.slice(0, 6);
  }
  return [];
}
function amountOf(item) {
  const name = ingredient(item.name);
  const text = tidy(item.amount).toLowerCase();
  const amount = Number(item.ml);
  if (Number.isFinite(amount) && amount > 0) return [name, amount, "ml"];
  if (/^(top up|top|to top|fill|top with|to fill)/.test(text))
    return [name, null, "To top"];
  if (text === "to taste") return [name, null, "To taste"];
  const m = text.match(
    /^(\d+(?:[.,]\d+)?)(?:\s*(ml|cl|oz|drops?|dash(?:es)?|bar spoons?|tsp|tbsp|teaspoons?|tablespoons?|pieces?|pcs?\.?|slices?|wedges?|leaves|leaf|parts?))?$/,
  );
  if (!m) return null;
  const unit = (m[2] || "piece")
    .replace(/dashes$/, "dash")
    .replace(/leaves$/, "leaf")
    .replace(/s$/, "");
  const map = {
    pc: "piece",
    "pc.": "piece",
    "pcs.": "piece",
    teaspoon: "tsp",
    tablespoon: "tbsp",
  };
  return [name, Number(m[1].replace(",", ".")), map[unit] || unit];
}
export function onlineDraft(entry, bottle) {
  const link = page(entry);
  if (!link || !Array.isArray(entry.ingredients) || !Array.isArray(entry.steps))
    return null;
  const ingredients = [],
    extras = [];
  for (const item of entry.ingredients) {
    if (!item || !tidy(item.name)) return null;
    if (item.optional) {
      extras.push([item.amount, item.name].filter(Boolean).join(" "));
      continue;
    }
    if (/^(ice|ice cubes|crushed ice)$/i.test(item.name)) continue;
    const row = amountOf(item);
    // Do not substitute made-up measures, or silently drop a required ingredient.
    if (!row) return null;
    ingredients.push(row);
  }
  const swap = adaptRum(ingredients, bottle);
  if (
    !ingredients.length ||
    (bottle && !ingredients.some(([n]) => fits(bottle, n)))
  )
    return null;
  const base = tidy(entry.base);
  const flavors = (Array.isArray(entry.categories) ? entry.categories : [])
    .filter((s) =>
      [
        "sour",
        "bitter",
        "sweet",
        "fruity",
        "spicy",
        "tropical",
        "creamy",
      ].includes(s),
    )
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .slice(0, 3);
  const result = searchedRecipe.safeParse({
    name: entry.name,
    base:
      !base || base === "other"
        ? ingredients[0][0]
        : base === "na"
          ? "Alcohol-free"
          : base.charAt(0).toUpperCase() + base.slice(1),
    flavors: flavors.length ? flavors : ["Mixed"],
    glass: tidy(entry.glass),
    garnish: tidy(entry.garnish)
      .replace(/^garnish with (?:a |an )?/i, "")
      .replace(/\.$/, ""),
    ingredients,
    method: entry.steps.map(tidy).filter(Boolean).join("\n"),
    description: tidy(entry.description).slice(0, 500),
    research: {
      summary:
        (swap ? swap + " " : "") +
        "Recipe from 24cocktails.com." +
        (extras.length
          ? " Optional ingredients include " + extras.join(", ") + "."
          : ""),
      sources: [link],
    },
  });
  return result.success ? result.data : null;
}
export async function fetchRecipe(row, bottle, signal, read = fetch) {
  if (!page(row)) return null;
  const entry = await request("recipe/" + row.slug + "?lang=en", signal, read);
  return entry?.slug === row.slug ? onlineDraft(entry, bottle) : null;
}
