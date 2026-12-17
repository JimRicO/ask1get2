import { expect, test } from "bun:test";
import { books, classics, lessons, related } from "./reference.js";
import { libraryMarkup, partMeasures, connections } from "./library.js";
import {
  assess,
  bottleSuggestions,
  compose,
  groupFor,
  ingredientNames,
  rank,
  recognize,
} from "./bar.js";
import { recipeData } from "./contracts";
import { measure, slug, matches } from "./recipes.js";
import { classics as originalHouse } from "./classics.js";

const find = (id) => classics.find((r) => r.id === id);
const stock = (...names) =>
  names.map((name, id) => ({
    name,
    id,
    category: groupFor(name),
    inStock: true,
    label: "",
  }));
const draft = (r) =>
  recipeData.safeParse({
    ...r,
    ingredients: r.ingredients.map(([n, q, u = "part"]) => [n, q, u]),
  });

test("the catalog expands without changing saved house identities and ratios", () => {
  expect(new Set(classics.map(slug)).size).toBe(60);
  expect(new Set(classics.map((r) => r.id)).size).toBe(60);
  for (const old of originalHouse)
    expect(find(old.id).ingredients).toEqual(old.ingredients);
  expect(classics.filter((r) => r.edition === "IBA")).toHaveLength(27);
  expect(
    classics.filter(
      (r) => r.edition.includes("19") || r.edition.includes("18"),
    ),
  ).toHaveLength(7);
  for (const r of classics) {
    expect(draft(r).success).toBe(true);
    expect(r.research.sources.every((s) => s.startsWith("https://"))).toBe(
      true,
    );
    expect(r.research.sources.length).toBeGreaterThan(0);
    for (const row of r.ingredients)
      expect(measure(row, 24)).not.toMatch(/NaN|undefined/);
  }
  expect(
    rank(classics, stock(...ingredientNames)).filter((m) => m.ready),
  ).toHaveLength(classics.length);
});

test("book and skill links resolve, with searchable lessons and historical sources", () => {
  expect(books).toHaveLength(8);
  expect(lessons).toHaveLength(8);
  for (const e of [...books, ...lessons]) {
    expect(e.url.startsWith("https://")).toBe(true);
    for (const id of e.drinks) expect(find(id)).toBeDefined();
  }
  for (const group of related)
    for (const id of group) if (id !== 2) expect(find(id)).toBeDefined();
  const page = libraryMarkup("books", "Bullock", 0);
  expect(page).toContain("The Ideal Bartender");
  expect(page).not.toContain("Harry Craddock");
  expect(libraryMarkup("library", "dilution", 0)).toContain("Control dilution");
  expect(libraryMarkup("library", "", 0)).not.toContain('data-open="2"');
  expect(
    libraryMarkup("library", "", 0, {
      id: 2,
      name: "Dry Martini",
      ingredients: [
        ["Gin", 3],
        ["Noilly Prat vermouth", 1],
      ],
    }),
  ).toContain("3:1");
  expect(matches(find(211), "Martinez")).toBe(true);
  expect(matches(find(306), "Savoy 1930")).toBe(true);
  expect(connections(find(303), find, [])).toContain("Aviation · IBA");
});
test("historical versions retain separate slugs, measures, and method", () => {
  expect(find(306).ingredients).toEqual([
    ["Dry gin", 2, "part"],
    ["Dry vermouth", 1, "part"],
  ]);
  expect(find(306).method).toContain("Shake");
  expect(find(201).ingredients).toEqual([
    ["Gin", 60, "ml"],
    ["Dry vermouth", 10, "ml"],
  ]);
  expect(find(201).method).toContain("Stir");
  const scaled = partMeasures(find(303), 20, 2);
  expect(scaled).toContain("80 ml");
  expect(scaled).toContain("40 ml");
  expect(scaled).toContain("4 dashes");
  expect(partMeasures(find(203), 20, 2)).toContain("2 bar spoons");
  expect(partMeasures(find(219), 15, 3)).toContain("To top");
  expect(find(304).ingredients.some(([n]) => n === "Crème de violette")).toBe(
    false,
  );
});
test("stock recognizes specific styles and refuses false positives", () => {
  for (const wrong of ["Yellow Chartreuse", "Chartreuse"])
    expect(
      assess(find(206), stock("Gin", wrong, "Lime", "Luxardo maraschino"))
        .missing,
    ).toEqual(["Green Chartreuse"]);
  expect(
    assess(
      find(206),
      stock("Gin", "Chartreuse verte", "Lime", "Luxardo maraschino"),
    ).ready,
  ).toBe(true);
  expect(
    assess(find(217), stock("Cachaça", "Lime juice", "White sugar")).ready,
  ).toBe(false);
  expect(assess(find(217), stock("Cachaça", "Lime", "White sugar")).ready).toBe(
    true,
  );
  expect(assess(find(201), stock("Sloe gin", "Dry vermouth")).ready).toBe(
    false,
  );
  expect(
    assess(
      find(211),
      stock("Gin", "Sweet vermouth", "Maraschino", "Orange bitters"),
    ).missing,
  ).toEqual(["London dry gin"]);
  expect(recognize("Tanqueray London dry gin").name).toBe("London dry gin");
  expect(
    assess(find(107), stock("Rum", "Lime", "Simple syrup")).missing,
  ).toEqual(["White rum"]);
  expect(
    assess(
      find(224),
      stock("Whiskey", "Sweet vermouth", "Green Chartreuse", "Angostura"),
    ).missing,
  ).toEqual(["Irish whiskey"]);
  expect(
    assess(
      find(224),
      stock("Jameson", "Sweet vermouth", "Green Chartreuse", "Angostura"),
    ).ready,
  ).toBe(true);
});
test("a variation has a reason, a real source, and only ingredients in stock", () => {
  const items = stock("Mezcal", "Sweet vermouth", "Campari");
  const list = compose(items, classics);
  expect(list.map((x) => x.name)).toEqual(["Mezcal Negroni"]);
  expect(list[0].parent).toBe(101);
  expect(list[0].research.sources).toEqual(find(101).research.sources);
  expect(list[0].description).toContain("Smoke");
  expect(assess(find(101), items).missing).toEqual(["Gin"]);
  expect(
    compose(items, [...classics, { ...list[0], kind: "recipe", id: "copy" }]),
  ).toHaveLength(0);
  items[0].inStock = false;
  expect(compose(items, classics)).toHaveLength(0);
  expect(compose(stock("Tequila", "Campari", "Lime"), classics)).toHaveLength(
    0,
  );
});
test("wine, historical riffs and family suggestions remain editable, scaled and available", () => {
  const cases = [
    [["Chambord", "Champagne"], "Black Raspberry Royal"],
    [["Chambord", "Prosecco"], "Sparkling Raspberry"],
    [
      ["Brandy", "Lemon", "Superfine sugar", "Red wine"],
      "Continental Sour with Brandy",
    ],
    [["Gin", "Lime", "Rosemary syrup"], "Rosemary Gin Sour"],
    [["Tequila", "Agave syrup", "Lime"], "Agave Margarita"],
    [["Canadian whisky", "Ginger ale"], "Whiskey & Ginger ale"],
    [["Aged rum", "Lime", "Simple syrup"], "Aged Rum Daiquiri"],
    [["Simple syrup", "Lemon juice", "Soda water"], "Simple Fizz"],
  ];
  for (const [names, expected] of cases) {
    const items = stock(...names);
    const mixes = compose(items, classics);
    expect(mixes.map((m) => m.name)).toContain(expected);
    for (const r of mixes) {
      expect(find(r.parent)).toBeDefined();
      expect(draft(r).success).toBe(true);
      expect(assess(r, items).ready).toBe(true);
      expect(r.research.sources.length).toBeGreaterThan(0);
    }
  }
  const full = compose(stock(...ingredientNames), classics);
  expect(new Set(full.map((r) => r.id)).size).toBe(full.length);
  for (const r of full) expect(draft(r).success).toBe(true);
});

test("bottle suggestions use the selected label even with another vermouth earlier on the shelf", () => {
  const items = stock(
    "Sweet vermouth",
    "Sweet vermouth",
    "Campari",
    "Gin",
    "Vodka",
    "Tonic water",
  );
  items[0].label = "Martini Rosso";
  const dolin = items[1];
  dolin.label = "Dolin Rouge Vermouth de Chambéry";
  const personal = {
    kind: "recipe",
    id: "private",
    name: "Red house",
    ingredients: [
      [dolin.label, 1],
      ["Gin", 2],
    ],
  };
  const original = {
    id: 2,
    name: "House pour",
    ingredients: [
      ["Sweet vermouth", 1],
      ["Vodka", 1],
    ],
  };
  const picks = bottleSuggestions(dolin, items, [
    ...classics,
    personal,
    original,
  ]);
  const negroni = picks.ready.find((m) => m.rec.id === 101);
  expect(negroni.rows.find((row) => row.selected).item).toBe(dolin);
  expect(picks.classics.map((m) => m.rec.id)).toContain(101);
  expect(picks.ready.map((m) => m.rec.id)).toContain("private");
  expect(picks.ready.map((m) => m.rec.id)).toContain(2);
  expect(picks.classics.every((m) => m.rec.kind === "classic")).toBe(true);
  expect(picks.all.every((m) => m.rows.some((row) => row.item === dolin))).toBe(
    true,
  );
  expect(picks.near.some((m) => m.rec.name === "Americano")).toBe(true);
  expect(picks.near.some((m) => m.rec.name === "Manhattan")).toBe(true);
  expect(picks.near.every((m) => [1, 2].includes(m.missing.length))).toBe(true);
  expect(picks.all.map((m) => m.rec.name)).not.toContain("Gin & Tonic");
  expect(picks.all.map((m) => m.missing.length)).toEqual(
    picks.all.map((m) => m.missing.length).sort((a, b) => a - b),
  );
});

test("an empty bottle is discoverable but cannot borrow a same-style bottle's stock", () => {
  const items = stock("Dry vermouth", "Dry vermouth", "Gin");
  const item = items[1];
  item.label = "Noilly Prat Extra Dry";
  item.inStock = false;
  const picks = bottleSuggestions(item, items, classics);
  expect(picks.ready).toHaveLength(0);
  expect(picks.near.find((m) => m.rec.id === 201)?.missing).toEqual([
    "Dry vermouth",
  ]);
  expect(picks.classics.some((m) => m.rec.name.includes("1930"))).toBe(true);
  expect(assess(find(201), items).ready).toBe(true);
  item.inStock = true;
  expect(
    bottleSuggestions(item, items, classics)
      .ready.find((m) => m.rec.id === 201)
      .rows.find((r) => r.selected).item,
  ).toBe(item);
});

test("Select has its own measured riffs without counting as Campari or Aperol", () => {
  const items = stock("Aperitivo", "Gin", "Sweet vermouth");
  const item = items[0];
  item.label = "Select Aperitivo Pilla";
  const picks = bottleSuggestions(item, items, classics);
  expect(picks.ready.map((m) => m.rec.name)).toContain("Aperitivo Negroni");
  expect(picks.all.map((m) => m.rec.id)).not.toContain(101);
  expect(picks.all.map((m) => m.rec.id)).not.toContain(108);
  const spritz = picks.mixes.find((m) => m.rec.name === "Aperitivo Spritz");
  expect(spritz.missing).toEqual(["Prosecco", "Soda water"]);
  expect(spritz.rec.ingredients).toEqual([
    ["Prosecco", 3, "part"],
    ["Aperitivo", 2, "part"],
    ["Soda water", 1, "part"],
  ]);
  expect(draft(spritz.rec).success).toBe(true);
  expect(compose(items, classics).some((r) => r.id === spritz.rec.id)).toBe(
    false,
  );
  items.push(...stock("Soda water", "Prosecco"));
  expect(
    bottleSuggestions(item, items, classics).ready.some(
      (m) => m.rec.id === spritz.rec.id,
    ),
  ).toBe(true);
  expect(find(108).ingredients[1][0]).toBe("Aperol");
});

test("names, notes, garnishes and competing brands alone cannot qualify a drink", () => {
  const items = stock("Gin", "Sweet vermouth", "Soda water");
  items[0].label = "Tanqueray";
  const recipes = [
    {
      id: "other",
      kind: "recipe",
      ingredients: [
        ["Hendrick’s", 1],
        ["Soda water", 1],
      ],
    },
    {
      id: "name",
      kind: "recipe",
      name: "Tanqueray",
      garnish: "Gin",
      description: "Gin",
      ingredients: [["Soda water", 2]],
    },
  ];
  expect(bottleSuggestions(items[0], items, recipes).all).toHaveLength(0);
  const unknown = stock("House cordial")[0];
  expect(
    bottleSuggestions(unknown, [unknown, ...items], classics).all,
  ).toHaveLength(0);
});

test("filtering happens before the variation limit for a bottle in a large bar", () => {
  const items = stock(...ingredientNames);
  const item = items.find((i) => i.name === "Pisco");
  const picks = bottleSuggestions(item, items, classics);
  expect(picks.mixes.length).toBeGreaterThan(0);
  expect(
    picks.mixes.every((m) => m.rows.some((row) => row.item === item)),
  ).toBe(true);
  expect(new Set(picks.all.map((m) => m.rec.id)).size).toBe(picks.all.length);
});
