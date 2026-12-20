import { expect, test } from "bun:test";
import { catalogue } from "./cocktail-db.server";
import {
  databaseLink,
  searchCocktailDB,
  fetchCocktailDB,
} from "./cocktail-db.js";
import { storedRecipe } from "./contracts";
import { assess } from "./bar.js";
import { measure } from "./recipes.js";

const orange = "https://cocktaildb.com/spirits/orange-liqueur/?id=4470";
const drink = (slug, label) =>
  `<a href="/recipes/${slug}/" class="link">${label}</a>`;
const card = drink("margarita", "Margarita");
const other = drink("whisky-sour", "Whiskey Sour");
const detail = `<div class="glassware-header-text">Glass</div><div class="name-text">Coupe</div>
<script>window.cocktailDB.canonicalIngredients = [{"name":"Tequila","quantity":1.5,"measure":"Ounce"},{"name":"Triple Sec","quantity":0.5,"measure":"Ounce"},{"name":"Lime Juice","quantity":0.75,"measure":"Ounce"},{"name":"Ice","quantity":0,"measure":""},{"name":"Salt","quantity":0,"measure":""}];</script>
<li class="instructions-list-item"><span class="step">Step 1</span>Salt the rim. Shake &amp; strain.</li>`;
function fixture(changes = {}) {
  const paths = [];
  const pages = {
    "/recipes/":
      '<nav><a href="/recipes/ignore/">Not a result</a></nav>' +
      other +
      '<a href="/recipes/page/2/">2</a>',
    "/recipes/page/2/": card + drink("dark-and-stormy", "Dark and Stormy"),
    "/spirits/":
      '<a class="tag-link" href="/spirits/orange-liqueur/">Orange Liqueur</a>',
    "/brands/": '<a class="tag-link" href="/brands/cointreau/">Cointreau</a>',
    "/brands/cointreau/": card,
    "/spirits/orange-liqueur/": card + card,
    "/recipes/margarita/": detail,
    ...changes,
  };
  return {
    paths,
    read: catalogue(async (path) => {
      paths.push(path);
      if (!(path in pages)) throw Error("missing page");
      return pages[path];
    }),
  };
}

test("Cocktail DB resolves live directories, aliases and links without sending personal data", async () => {
  const { read, paths } = fixture();
  const bottle = {
    name: "Triple sec",
    label: "Private bottle",
    notes: "My notes",
    inStock: true,
  };
  for (const query of [
    orange,
    "Orange liqueur",
    "Triple sec",
    "Curaçao",
    "Cointreau",
    "margari",
  ]) {
    const { rows } = await searchCocktailDB(
      { query, bottle: query === "Triple sec" ? bottle : null },
      read,
    );
    expect(rows.map((r) => r.slug)).toEqual(["margarita"]);
  }
  expect(paths.sort()).toEqual([
    "/brands/",
    "/brands/cointreau/",
    "/recipes/",
    "/recipes/page/2/",
    "/spirits/",
    "/spirits/orange-liqueur/",
  ]);
  for (const query of ["WHISKY sour", "Whiskey Sour"]) {
    const { rows } = await searchCocktailDB({ query }, read);
    expect(rows.map((r) => r.name)).toEqual(["Whiskey Sour"]);
  }
  expect(
    (await searchCocktailDB({ query: "Black and Stormy" }, read)).rows[0].slug,
  ).toBe("dark-and-stormy");
  expect((await searchCocktailDB({ query: "ignore" }, read)).rows).toEqual([]);
});

test("Cocktail DB preserves published amounts and the recipe source on saved cards", async () => {
  const { read } = fixture();
  const { rows } = await searchCocktailDB({ query: orange }, read);
  const recipe = storedRecipe.parse(
    await fetchCocktailDB(rows[0], undefined, read),
  );
  expect(recipe.ingredients).toEqual([
    ["Tequila", 1.5, "oz"],
    ["Triple Sec", 0.5, "oz"],
    ["Lime Juice", 0.75, "oz"],
  ]);
  expect(recipe.garnish).toBe("Salt");
  expect(recipe.glass).toBe("Coupe");
  expect(recipe.method).toBe("Salt the rim. Shake & strain.");
  expect(recipe.research.sources).toEqual([
    "https://cocktaildb.com/recipes/margarita/",
  ]);
  expect(
    assess(recipe, [{ name: "Cointreau", inStock: true }]).missing,
  ).toEqual(["Tequila", "Lime Juice"]);
  expect(measure(["Soda", 2, "splash"])).toBe("2 splashes");
});

test("Cocktail DB rejects unlisted pages, unverified URLs, scripts and missing pours", async () => {
  const { read, paths } = fixture();
  expect(
    databaseLink("https://cocktaildb.com.example.org/recipes/margarita/"),
  ).toBeUndefined();
  for (const slug of ["../bad", "invalid?x", "not-in-directory"]) {
    await expect(read({ section: "recipes", slug })).rejects.toThrow();
  }
  expect(paths).toEqual(["/recipes/", "/recipes/page/2/"]);
  const { rows } = await searchCocktailDB({ query: orange }, read);
  expect(
    await fetchCocktailDB(
      { ...rows[0], url: "https://example.com/" },
      undefined,
      read,
    ),
  ).toBeNull();
  for (const invalid of [
    detail.replace("1.5", "0"),
    detail.replace("Ounce", "Mystery"),
    "<script>window.cocktailDB.canonicalIngredients = run();</script>",
  ]) {
    const missing = fixture({ "/recipes/margarita/": invalid });
    expect(await fetchCocktailDB(rows[0], undefined, missing.read)).toBeNull();
  }
  const canceled = AbortSignal.abort();
  await expect(
    searchCocktailDB({ query: "test", signal: canceled }, () => {
      throw Error("should not call");
    }),
  ).rejects.toThrow(/abort/i);
});

test("A missing brand directory leaves available recipes searchable and retries on the next search", async () => {
  const { read, paths } = fixture({ "/brands/": "no links" });
  for (const query of ["margarita", "whisky sour"]) {
    const result = await searchCocktailDB({ query }, read);
    expect(result.rows).toHaveLength(1);
    expect(result.partial).toBe(true);
  }
  expect(paths.filter((p) => p === "/brands/")).toHaveLength(2);
});

test("A slow Cocktail DB page gets one retry before reporting a partial directory", async () => {
  let attempts = 0;
  const read = catalogue(async (path) => {
    if (path === "/recipes/") {
      if (++attempts === 2) return card;
    }
    throw new DOMException("Timed out", "TimeoutError");
  });
  const result = await searchCocktailDB({ query: "margarita" }, read);
  expect(result.rows[0].slug).toBe("margarita");
  expect(result.partial).toBe(true);
  expect(attempts).toBe(2);
  let failures = 0;
  const failed = catalogue(async () => {
    failures++;
    throw new DOMException("Timed out", "TimeoutError");
  });
  await expect(
    failed({ section: "recipes", slug: "margarita" }),
  ).rejects.toThrow("Timed out");
  expect(failures).toBe(2);
});
