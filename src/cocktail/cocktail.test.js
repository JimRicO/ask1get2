import { test, expect } from "bun:test";
import {
  assess,
  bottleSearch,
  rank,
  groupFor,
  recognize,
  compose,
  groups,
  units,
} from "./bar.js";
import { classics } from "./classics.js";
import { measure, slug, remixDraft, guidanceCard } from "./recipes.js";
import { classics as library } from "./reference.js";
import {
  cellarIngredient,
  ingredientData,
  recipeData,
  evidence,
  scanResult,
  parseResult,
  searchedRecipe,
  measures,
  ingredientGroups,
} from "./contracts";
import { references } from "./lookup.js";
import { bindPhotoInput } from "./photos.js";

test("My Bar finds whisky and whiskey across labels, ingredients and styles", () => {
  const stock = [
    {
      name: "Tennessee whiskey",
      label: "Jack Daniel's Old No. 7 Tennessee Sour Mash Whiskey",
    },
    { name: "Rye whiskey", label: "Canadian Club 100% Rye" },
    { name: "Single malt", label: "Glenfiddich 12 Year Old Scotch Whisky" },
    { name: "Canadian whisky", label: "Crown Royal", inStock: false },
    { name: "Bourbon", label: "Maker's Mark" },
    { name: "Scotch" },
    { name: "Coffee liqueur", label: "Kahlúa", category: "Liqueurs" },
    { name: "Gin", label: "Bombay Sapphire" },
  ];
  const find = (query) => stock.filter(bottleSearch(query));
  for (const query of ["Whiskey", "  WHISKY  ", "wHiSkEy"])
    expect(find(query)).toEqual(stock.slice(0, 6));
  expect(find("rye whisky")).toEqual([stock[1]]);
  expect(find("Scotch whiskey")).toEqual([stock[2], stock[5]]);
  expect(find("Crown whiskey")).toEqual([stock[3]]);
  expect(find("whiskey gin")).toEqual([]);
  expect(find("kahlua")).toEqual([stock[6]]);
  expect(find("Liqueurs")).toEqual([stock[6]]);
  expect(find("Jack Dan")).toEqual([stock[0]]);
  expect(find("")).toEqual(stock);
});

test("camera and gallery selections survive shadow DOM event cleanup and allow retries", async () => {
  const file = new File(["bottle"], "label.jpg", { type: "image/jpeg" });
  for (const id of ["capture", "upload"]) {
    let opened = 0;
    const button = {};
    const input = { id, files: [], click: () => opened++ };
    const received = [];
    bindPhotoInput(button, input, async (photo, fromLibrary) => {
      await Promise.resolve();
      received.push([photo, fromLibrary]);
    });
    button.onclick();
    expect(opened).toBe(1);
    // Cancelling the picker must leave the current photo alone.
    input.onchange({ target: input });
    for (let attempt = 0; attempt < 2; attempt++) {
      input.files = [file];
      input.value = file.name;
      const event = { target: input, currentTarget: input };
      const pending = input.onchange(event);
      event.target = event.currentTarget = null;
      input.files = [];
      expect(input.value).toBe("");
      await pending;
      expect(received).toHaveLength(attempt + 1);
      expect(received[attempt][0]).toBe(file);
      expect(received[attempt][1]).toBe(id === "upload");
    }
  }
});

const inventory = (...names) =>
  names.map((name, id) => ({
    name,
    id,
    category: groupFor(name),
    inStock: true,
    label: "",
  }));
test("24 distinct classic recipes scale and can be edited without losing their measures", () => {
  expect(new Set(classics.map(slug)).size).toBe(24);
  for (const rec of classics) {
    const ingredients = rec.ingredients.map(([n, q, u = "part"]) => [n, q, u]);
    expect(recipeData.safeParse({ ...rec, ingredients }).success).toBe(true);
    for (const item of ingredients)
      expect(measure(item, 3)).not.toMatch(/NaN|undefined/);
  }
  expect(measure(["Gin", 1.25], 2)).toBe("2½ parts");
  expect(measure(["Mint", 8, "leaf"], 2)).toBe("16 leaves");
  expect(measures).toEqual(units);
  expect(ingredientGroups).toEqual(Object.keys(groups));
});
test("ingredient guidance follows the formula without copying personal notes", () => {
  const originals = [
    { id: 4, note: "Powder guidance" },
    { id: 6, note: "Juice guidance" },
  ];
  const draft = remixDraft({
    ...library[0],
    notes: "Private",
    ingredients: [["Charcoal powder", 0.25, "coffee spoon"]],
  });
  expect(guidanceCard(draft, originals)).toBe(originals[0]);
  expect(draft.notes).toBeUndefined();
  expect(guidanceCard(draft, [])).toBeUndefined();
  draft.ingredients = [["Watermelon juice", 1, "part"]];
  expect(guidanceCard(draft, originals)).toBe(originals[1]);
  draft.ingredients = [["Lime", 1, "part"]];
  expect(guidanceCard(draft, originals)).toBeUndefined();
});
test("a label stays distinct from the mixing ingredient, and an unavailable bottle no longer matches", () => {
  const items = inventory(
    "Gin",
    "Tonic water",
    "Lime",
    "Sweet vermouth",
    "Campari",
  );
  Object.assign(items[0], recognize("Tanqueray London dry gin"));
  expect(items[0].label).toBe("Tanqueray");
  expect(
    rank(classics, items)
      .filter((m) => m.ready)
      .map((m) => m.rec.name),
  ).toEqual(["Gin & Tonic", "Negroni"]);
  items[1].inStock = false;
  expect(
    rank(classics, items)
      .filter((m) => m.ready)
      .map((m) => m.rec.name),
  ).toEqual(["Negroni"]);
  expect(assess(classics[4], items).missing).toEqual(["Tonic water"]);
  expect(assess(classics[0], items).garnishMissing).toEqual(["Orange peel"]);
});
test("copying an in-stock wine produces a useful cocktail match without changing cellar data", () => {
  const wine = Object.freeze({
    wine_name: "Prosecco brut",
    producer: "Example",
    vintage_year: 2022,
    wine_type: "sparkling",
    appellation: null,
    region: null,
    current_stock: 2,
  });
  const item = cellarIngredient(wine);
  expect(item.name).toBe("Prosecco");
  expect(item.label).toBe("Example Prosecco brut 2022");
  expect(
    assess(
      classics.find((c) => c.name === "Aperol Spritz"),
      [item, ...inventory("Aperol", "Soda water")],
    ).ready,
  ).toBe(true);
  expect(wine.current_stock).toBe(2);
  expect(
    cellarIngredient({ ...wine, wine_name: "Brut", appellation: "Champagne" })
      .name,
  ).toBe("Champagne");
});
test("custom ingredients support personal recipes and makeable suggestions", () => {
  const items = inventory("Gin", "Rosemary syrup", "Lime", "Pink pepper");
  const personal = {
    id: "house",
    ingredients: [
      ["Gin", 2],
      ["Pink pepper", 1, "dash"],
    ],
  };
  expect(rank([personal], items)[0].ready).toBe(true);
  const mixes = compose(items, classics);
  expect(mixes.some((r) => r.name === "Rosemary Gin Sour")).toBe(true);
  expect(mixes.every((r) => assess(r, items).ready)).toBe(true);
  items[1].inStock = false;
  expect(compose(items, classics).length).toBe(0);
});
test("a scan must have an ingredient, saved details omit client-only fields", () => {
  expect(scanResult.safeParse(parseResult("No match")).success).toBe(false);
  expect(scanResult.safeParse({}).success).toBe(false);
  const data = ingredientData.parse({
    ...parseResult('{"name":"Gin","category":"Spirits","label":"Example"}'),
    inStock: true,
    photo: "private-url",
    id: "other",
    user_id: "bad",
  });
  expect(data).toEqual({
    name: "Gin",
    category: "Spirits",
    label: "Example",
    inStock: true,
  });
});
test("web results require sources and valid recipe amounts", () => {
  const research = evidence.parse({
    summary: "Example",
    sources: [
      "javascript:alert(0)",
      "https://example.org/test",
      "http://example.org",
    ],
  });
  expect(research.sources).toEqual(["https://example.org/test"]);
  expect(
    references({ sources: ["javascript:alert(0)"], summary: "<script>" }),
  ).not.toContain("javascript:");
  expect(evidence.safeParse({ sources: [] }).success).toBe(false);
  const recipe = {
    name: "Test",
    base: "Gin",
    flavors: ["Fresh"],
    ingredients: [["Gin", 45, "ml"]],
    method: "Stir.",
    research,
  };
  expect(searchedRecipe.safeParse(recipe).success).toBe(true);
  expect(
    searchedRecipe.safeParse({ ...recipe, ingredients: [["Gin", null, "ml"]] })
      .success,
  ).toBe(false);
  expect(
    searchedRecipe.safeParse({ ...recipe, research: undefined }).success,
  ).toBe(false);
});

test("an Americano remix preserves all editable fields including unmeasured soda", () => {
  const original = library.find((r) => r.name === "Americano");
  const draft = remixDraft(original);
  expect(draft.name).toBe("Americano Remix");
  expect(draft.inspiredBy).toEqual({
    id: String(original.id),
    name: "Americano",
  });
  expect(draft.ingredients).toEqual([
    ["Campari", 30, "ml"],
    ["Sweet vermouth", 30, "ml"],
    ["Soda water", null, "To top"],
  ]);
  for (const field of [
    "base",
    "flavors",
    "method",
    "garnish",
    "glass",
    "description",
  ])
    expect(draft[field]).toEqual(original[field]);
  expect(draft.research).toBeUndefined();
  draft.ingredients[0][1] = 20;
  draft.ingredients.push(["Gin", 15, "ml"]);
  draft.flavors.push("Herbal");
  expect(original.ingredients[0][1]).toBe(30);
  expect(original.ingredients).toHaveLength(3);
  expect(original.flavors).toEqual(["Bittersweet", "Bubbly"]);
  expect(recipeData.parse(draft)).toEqual(draft);
});

test("every classic produces a valid per-serving draft, with missing units treated as parts", () => {
  for (const source of library) {
    const parsed = recipeData.parse(remixDraft(source));
    expect(parsed.ingredients).toEqual(
      source.ingredients.map(([n, q, u = "part"]) => [n, q, u]),
    );
    expect(parsed.inspiredBy.id).toBe(String(source.id));
  }
});

test("remixing a private recipe never reuses its storage identity, old credit or photo", () => {
  const source = {
    ...library[0],
    kind: "recipe",
    id: crypto.randomUUID(),
    name: "A".repeat(100),
    revision: 3,
    photo: "https://example.org/private.jpg",
    inspiredBy: { id: "2", name: "Earlier" },
  };
  const draft = remixDraft(source);
  for (const field of [
    "id",
    "kind",
    "revision",
    "photo",
    "drink",
    "box",
    "edition",
    "attribution",
  ])
    expect(draft[field]).toBeUndefined();
  expect(draft.inspiredBy).toEqual({ id: source.id, name: source.name });
  expect(draft.name).toHaveLength(100);
  expect(draft.name).toEndWith(" Remix");
  expect(recipeData.safeParse(draft).success).toBe(true);
  expect(
    searchedRecipe.parse({ ...draft, research: source.research }).inspiredBy,
  ).toBeUndefined();
});

test("a bar remix keeps its changed formula and links to the enduring starting recipe", () => {
  const variation = compose(
    inventory("Aperitivo", "Prosecco", "Soda water"),
    library,
  ).find((r) => r.name === "Aperitivo Spritz");
  const draft = remixDraft(variation);
  expect(draft.name).toBe("Aperitivo Spritz Remix");
  expect(draft.ingredients).toEqual(variation.ingredients);
  expect(draft.inspiredBy).toEqual({ id: "108", name: "Aperol Spritz" });
  expect(recipeData.parse(draft)).toEqual(draft);
});
