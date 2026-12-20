import { cocktailDBInput, searchedRecipe } from "./contracts";
import { normalize } from "./recipes.js";
import { searchTerms, relatedName } from "./families.js";

const host = "https://cocktaildb.com";
function reference({ section, slug }) {
  const id = cocktailDBInput.parse({ section, slug });
  if (id.section === "index") throw Error("Invalid Cocktail DB link");
  return host + "/" + id.section + "/" + id.slug + "/";
}
export function databaseLink(query) {
  try {
    const url = new URL(query);
    if (url.origin !== host || url.username || url.password) return;
    const path = url.pathname.match(
      /^\/(recipes|spirits|brands)\/([a-z0-9-]+)\/?$/,
    );
    if (path) return { section: path[1], slug: path[2] };
  } catch {
    /* Normal name search. */
  }
}

const key = (s) => searchTerms(normalize(s.replace(/['’]/g, "")));
function collectionKey(term) {
  if (
    /^(triple sec|(?:blue |orange |dry )?curacao|liqueur d orange)$/.test(term)
  )
    return "orange liqueur";
  if (/^(aged |spiced )?rum( agricole)?$/.test(term)) return "rum";
  if (/^(london )?dry gin$/.test(term)) return "gin";
  if (term === "angostura bitters") return "angostura";
  if (term === "scotch whiskey") return "scotch";
  if (term === "bourbon whiskey") return "bourbon";
  return term;
}

// Match names locally. Only directory IDs are sent back for a collection or drink.
export async function searchCocktailDB({ query, bottle, signal }, read) {
  signal?.throwIfAborted();
  const { entries, partial } = await read({ section: "index" }, signal);
  signal?.throwIfAborted();
  const link = !bottle && databaseLink(query);
  const term = key(query);
  const alt = relatedName(normalize(query));
  const words = term.split(" ");
  const tag = collectionKey(term);
  const collection = entries.find(
    (entry) =>
      entry.section !== "recipes" &&
      (link
        ? entry.section === link.section && entry.slug === link.slug
        : key(entry.name) === tag || key(entry.slug) === tag),
  );
  const rows =
    link || (!collection && !bottle && term)
      ? entries
          .filter((e) => {
            if (e.section !== "recipes") return false;
            if (link) return link.section === "recipes" && link.slug === e.slug;
            const title = key(e.name);
            return (
              words.every((w) =>
                title.split(" ").some((part) => part.startsWith(w)),
              ) ||
              (alt && title === key(alt))
            );
          })
          .sort(
            (a, b) =>
              Number(key(b.name) === term) - Number(key(a.name) === term),
          )
      : [];
  if (collection) {
    const { section, slug } = collection;
    const listing = await read({ section, slug }, signal);
    signal?.throwIfAborted();
    rows.push(...listing.entries);
  }
  const unique = new Map(rows.map((entry) => [entry.slug, entry]));
  return {
    rows: [...unique.values()].map((entry) => ({
      ...entry,
      url: reference(entry),
    })),
    collection: collection && {
      name: collection.name,
      url: reference(collection),
    },
    partial,
  };
}

const units = new Map(
  Object.entries({
    ounce: "oz",
    oz: "oz",
    ml: "ml",
    cl: "cl",
    dash: "dash",
    drop: "drop",
    teaspoon: "tsp",
    tablespoon: "tbsp",
    "bar spoon": "bar spoon",
    splash: "splash",
    cup: "cup",
    part: "part",
    slice: "slice",
    wedge: "wedge",
    leaf: "leaf",
    piece: "piece",
  }),
);

export async function fetchCocktailDB(row, signal, read) {
  if (row.section !== "recipes" || row.url !== reference(row)) return null;
  signal?.throwIfAborted();
  const { recipe } = await read({ section: "recipes", slug: row.slug }, signal);
  signal?.throwIfAborted();
  if (!recipe || recipe.slug !== row.slug || recipe.name !== row.name)
    return null;
  const ingredients = [],
    garnish = [];
  const method = recipe.steps.join("\n");
  let uncertain = false;
  for (const { name, quantity, measure } of recipe.ingredients) {
    const label = normalize(name);
    if (!quantity && /^(ice|ice cubes|crushed ice)$/.test(label)) continue;
    if (
      !measure &&
      ((/\b(twist|peel|wedge|slice|maraschino cherry)$/.test(label) &&
        (!quantity ||
          (/garnish|twist/i.test(method) && !/muddle/i.test(method)))) ||
        (!quantity &&
          /^(coarse salt|salt|sugar|corn syrup|coconut flakes)$/.test(label) &&
          /\brim\b/i.test(method)))
    ) {
      garnish.push((quantity > 1 ? quantity + " " : "") + name);
      continue;
    }
    if (
      !quantity &&
      !measure &&
      normalize(method).includes("top with " + label)
    ) {
      ingredients.push([name, null, "To top"]);
      continue;
    }
    const unit = measure
      ? units.get(
          normalize(measure)
            .replace(/dashes$/, "dash")
            .replace(/splashes$/, "splash")
            .replace(/s$/, ""),
        )
      : "piece";
    if (!quantity || !unit) return null;
    if (/\b(or|and)$/i.test(name)) uncertain = true;
    ingredients.push([name, quantity, unit]);
  }
  const result = searchedRecipe.safeParse({
    name: recipe.name,
    base: ingredients[0]?.[0],
    flavors: ["Mixed"],
    ingredients,
    method,
    glass: recipe.glass,
    garnish: garnish.join(", "),
    research: {
      summary:
        "Recipe from Cocktail DB." +
        (uncertain
          ? " Check the incomplete ingredient name against the original before saving."
          : ""),
      sources: [row.url],
    },
  });
  return result.success ? result.data : null;
}
