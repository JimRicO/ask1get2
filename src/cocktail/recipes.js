import { searchTerms, relatedName } from "./families.js";
export function measure([, qty, unit = "part"], servings = 1) {
  if (qty === null) return unit;
  const n = Number((qty * servings).toFixed(4));
  const whole = Math.floor(n);
  const fraction = (n - whole) * 4;
  const value = Number.isInteger(fraction)
    ? (whole || "") + ["", "¼", "½", "¾"][fraction]
    : String(n);
  const plurals = {
    dash: "dashes",
    splash: "splashes",
    leaf: "leaves",
    ml: "ml",
    cl: "cl",
    oz: "oz",
    tsp: "tsp",
    tbsp: "tbsp",
  };
  return value + " " + (n <= 1 ? unit : plurals[unit] || unit + "s");
}

export const normalize = (str) =>
  str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export const slug = (recipe) => normalize(recipe.name).replaceAll(" ", "-");

// Copy the editable single-serving formula. A fresh draft must never carry
// the source's database identity, private photo, or edition attribution.
export function remixDraft(recipe) {
  const suffix = " Remix";
  // A generated variation may disappear when stock changes. Its starting
  // recipe is a permanent record in the catalog.
  const variation = recipe.kind === "mix";
  return {
    ...(recipe.menu ? { menu: recipe.menu } : {}),
    ...(recipe.scanSource ? { scanSource: { ...recipe.scanSource } } : {}),
    name: recipe.name.slice(0, 100 - suffix.length).trimEnd() + suffix,
    base: recipe.base,
    flavors: [...recipe.flavors],
    ingredients: recipe.ingredients.map(([name, amount, unit = "part"]) => [
      name,
      amount,
      unit,
    ]),
    method: recipe.method,
    description: recipe.description,
    glass: recipe.glass,
    garnish: recipe.garnish,
    inspiredBy: {
      id: String(variation ? recipe.parent : recipe.id),
      name: variation ? recipe.from : recipe.name,
    },
  };
}

// Keep the catalog's ingredient guidance relevant even for a remix of a remix.
// Private tasting notes are stored separately under the individual recipe ID.
export function guidanceCard(recipe, originals) {
  if (recipe.note || !recipe.inspiredBy) return recipe;
  const ingredients = recipe.ingredients.map(([name]) => normalize(name));
  if (ingredients.some((name) => /\bcharcoal\b/.test(name)))
    return originals.find((card) => card.id === 4);
  if (ingredients.includes("watermelon juice"))
    return originals.find((card) => card.id === 6);
}

export function matches(recipe, query) {
  const source = normalize(
    [
      recipe.name,
      recipe.base,
      recipe.garnish,
      recipe.glass,
      ...recipe.flavors,
      ...recipe.ingredients.map((i) => i[0]),
      recipe.aliases,
      recipe.menu?.venue,
      recipe.menu?.location,
      recipe.menu?.title,
      recipe.menu?.listing,
      recipe.journal?.venue,
      recipe.journal?.location,
      recipe.journal?.creator,
      recipe.journal?.origin,
      ...(recipe.scanSource?.labels.map(([, key]) => key) || []),
    ].join(" "),
  );
  const q = normalize(query);
  const alternative = relatedName(q);
  if (
    alternative &&
    searchTerms(normalize(recipe.name)) === searchTerms(normalize(alternative))
  )
    return true;
  const words = searchTerms(q) || q;
  const indexed = searchTerms(source);
  return words.split(" ").every((word) => indexed.includes(word));
}
