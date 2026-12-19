import { expect, test } from "bun:test";
import { assess, bottleSuggestions, fits, provides, recognize } from "./bar.js";
import { recipeData, storedRecipe } from "./contracts";
import { menuKey, menuRecord, readLines } from "./menu.js";
import {
  onlineDraft,
  searchOnline,
  fetchRecipe,
  relevantRows,
} from "./online.js";
import { drinksFor, foodFor } from "./pairings.js";
import { published } from "./published.js";
import { classics } from "./reference.js";
import { matches, remixDraft } from "./recipes.js";

const library = [...classics, ...published];
const bottle = (name, label = "", category = "Spirits") => ({
  name,
  label,
  category,
  inStock: true,
});
const karukera = bottle(
  "Aged rhum agricole",
  "Karukera Black Edition Alligator Rhum Vieux Agricole",
);
const pandan = bottle(
  "Pandan liqueur",
  "Bandoeng ’22 Pandan Liqueur",
  "Liqueurs",
);
const menu = {
  title: "Green Light",
  venue: "Test bar",
  location: "Queens",
  date: "2026-12-18",
  price: "$18",
  listing: "Pandan liqueur, prosecco",
};
test("Karukera matches agricole, aged and general rum. Different pours remain variations", () => {
  expect(recognize(karukera.label).name).toBe(karukera.name);
  for (const name of [
    "Rum",
    "Rhum",
    "Ron",
    "Aged rum",
    "Rhum agricole",
    "Rhum vieux agricole",
  ])
    expect(provides(karukera, name)).toBe(true);
  for (const name of [
    "White rum",
    "Spiced rum",
    "Dark rum",
    "Bacardí Superior",
    "Cachaça",
  ])
    expect(fits(karukera, name)).toBe(false);
  const result = bottleSuggestions(karukera, [karukera], library);
  const ids = result.all.map((r) => r.rec.id);
  for (const id of [116, 227, 401]) expect(ids).toContain(id);
  expect(ids).not.toContain(121);
  expect(ids).not.toContain(102);
  expect(result.mixes.map((r) => r.rec.name)).toContain("Aged Rum Daiquiri");
  const empty = { ...karukera, inStock: false };
  expect(provides(empty, "Rum")).toBe(false);
  expect(bottleSuggestions(empty, [empty], library).all.length).toBeGreaterThan(
    0,
  );
  expect(bottleSuggestions(empty, [karukera, empty], library).ready).toEqual(
    [],
  );
});
test("stock aliases work in context, never turning syrup, liqueur or a zero-proof label into rum", () => {
  expect(fits(bottle("Ron añejo"), "Aged rum")).toBe(true);
  expect(fits(bottle("Rhum blanc agricole"), "White rum")).toBe(true);
  expect(fits(bottle("Rum", karukera.label), "Aged rum")).toBe(true);
  expect(fits(bottle("Whisky canadien"), "Whiskey")).toBe(true);
  expect(fits(bottle("Ginebra"), "Gin")).toBe(true);
  for (const s of [
    "Coconut rum liqueur",
    "Rum bitters",
    "Rhum sans alcool",
    "Rum syrup",
    "Non-alcoholic rum",
  ]) {
    expect(fits(bottle(s), "Rum")).toBe(false);
    expect(recognize(s)?.name).not.toBe("Rum");
  }
  expect(fits(bottle("Rum", "Dark rum liqueur", "Liqueurs"), "Rum")).toBe(
    false,
  );
  expect(fits(bottle("Rum"), "Rhum vieux agricole")).toBe(false);
});
test("the producer recipes have a source, valid measures and require pandan liqueur, not syrup", () => {
  const picks = bottleSuggestions(pandan, [pandan], library);
  expect(picks.all.map((r) => r.rec.id).sort()).toEqual([402, 403, 404]);
  expect(fits(pandan, "Chili & pandan sugar syrup")).toBe(false);
  for (const recipe of published) {
    expect(recipeData.parse(recipe).research.sources.length).toBe(1);
    expect(recipeData.safeParse(remixDraft(recipe)).success).toBe(true);
  }
  expect(
    fits(bottle("Pandan syrup", "Pandan", "Syrups"), "Pandan liqueur"),
  ).toBe(false);
  expect(assess(published[1], [pandan, bottle("Prosecco")]).ready).toBe(true);
});
test("Black and Stormy surfaces a possible name while rhum/ron also find rum recipes", () => {
  const drink = classics.find((r) => r.id === 121);
  for (const q of [
    "Black and Stormy",
    "Dark ’n’ Stormy",
    "Black & Stormy",
    "Rhum",
    "Ron",
  ])
    expect(matches(drink, q)).toBe(true);
  expect(matches(drink, "Black Russian")).toBe(false);
});
function online(name, slug, ingredients) {
  return {
    name,
    slug,
    ingredients,
    url: "https://24cocktails.com/cocktail/" + slug + "?utm_source=ai",
  };
}
const stormy = online("Dark and Stormy", "dark_and_stormy", [
  "Dark rum",
  "Ginger beer",
]);
const recipe = {
  ...stormy,
  base: "rum",
  glass: "Highball",
  steps: ["Build over ice."],
  ingredients: [
    { name: "Dark rum", ml: 50 },
    { name: "Ginger beer", amount: "To top" },
    { name: "Bitters", amount: "2 dashes", optional: true },
  ],
};
test("web lookup tries the requested name first, then related names, and preserves provenance", async () => {
  const calls = [];
  const read = async (url, options) => {
    expect(options.credentials).toBe("omit");
    expect(options.referrerPolicy).toBe("no-referrer");
    const { pathname, searchParams } = new URL(url);
    if (pathname.includes("/recipe/")) return Response.json(recipe);
    calls.push(searchParams.get("q"));
    return Response.json({
      results:
        calls.length === 1
          ? []
          : [stormy, stormy, online("Other", "other", ["Gin"])],
    });
  };
  const rows = await searchOnline(
    { query: "Black and Stormy", stock: [karukera] },
    read,
  );
  expect(calls).toEqual(["Black and Stormy", "stormy"]);
  expect(rows.length).toBe(1);
  expect(rows[0].match.missing).toContain("Dark rum");
  const draft = await fetchRecipe(rows[0], null, undefined, read);
  expect(draft.research.sources).toEqual([stormy.url]);
  expect(draft.ingredients).toEqual([
    ["Dark rum", 50, "ml"],
    ["Ginger beer", null, "To top"],
  ]);
  expect(draft.research.summary).toContain("2 dashes");
  expect(draft.glass).toBe("Highball");
});
test("online bottle searches share only the mixing ingredient and recheck measures", async () => {
  const sent = [];
  const rows = await searchOnline(
    { bottle: pandan, stock: [karukera, pandan] },
    async (url) => {
      sent.push(new URL(url).searchParams.get("q"));
      return Response.json({
        results: [
          online("Pandan", "syrup", ["Pandan sugar syrup"]),
          online("Spritz", "spritz", ["Pandan liqueur", "Prosecco"]),
        ],
      });
    },
  );
  expect(sent).toEqual(["pandan liqueur"]);
  expect(rows.map((r) => r.slug)).toEqual(["spritz"]);
  expect(onlineDraft(recipe, pandan)).toBeNull();
  expect(
    onlineDraft({ ...recipe, ingredients: [{ name: "Gin", amount: "?" }] }),
  ).toBeNull();
  expect(
    onlineDraft({
      ...recipe,
      url: "https://example.org/cocktail/dark_and_stormy",
    }),
  ).toBeNull();
  const stop = new AbortController();
  stop.abort();
  await expect(
    searchOnline({ query: "test", stock: [], signal: stop.signal }, () => {
      throw Error("should not request");
    }),
  ).rejects.toThrow(/abort/i);
});
test("a regional rum swap is visible on the result and saved draft, with other pours unchanged", () => {
  const original = "Martinique agricole rhum vieux (extra aged)";
  const entry = online("Example", "example", [
    "Brugal Extra Viejo Reserva Rum",
    original,
  ]);
  const rows = relevantRows(
    { results: [entry, online("High", "high", ["Overproof aged rum"])] },
    karukera,
    [karukera],
    "aged rum",
  );
  expect(rows.length).toBe(1);
  expect(rows[0].swap).toContain(original);
  const detail = {
    ...recipe,
    ...entry,
    ingredients: entry.ingredients.map((name) => ({ name, ml: 10 })),
  };
  const draft = onlineDraft(detail, karukera);
  expect(draft.research.summary).toContain(rows[0].swap);
  expect(draft.ingredients.map((i) => i[0])).toEqual([
    entry.ingredients[0],
    "Aged rhum agricole",
  ]);
  expect(onlineDraft(detail).ingredients[1][0]).toBe(original);
});
test("menu parsing separates the printed price and ingredients, keeping OCR corrections editable", () => {
  expect(
    readLines(
      "COCKTAILS\nGreen Light ~~ $18\nPandan liqueur, prosecco\nNightcap — rum, lime | 19 €",
    ),
  ).toEqual([
    { title: menu.title, listing: menu.listing, price: menu.price },
    { title: "Nightcap", listing: "rum, lime", price: "19 €" },
  ]);
  expect(readLines("House drink\nRum, bitters\n$15")[0].price).toBe("$15");
  expect(menuKey(menu)).toBe(menuKey({ ...menu, title: "GREEN LIGHT" }));
  expect(menuKey(menu)).not.toBe(menuKey({ ...menu, venue: "Elsewhere" }));
});
test("menu-only entries are searchable but never mistaken for complete drinks", () => {
  const data = menuRecord(menu);
  expect(storedRecipe.parse(data)).toEqual(data);
  expect(recipeData.safeParse(data).success).toBe(false);
  expect(matches(data, "Queens pandan")).toBe(true);
  expect(assess(data, [pandan]).ready).toBe(false);
  expect(drinksFor("seafood", [data], []).choices).toEqual([]);
  expect(() => menuRecord({ ...menu, url: "javascript:void(0)" })).toThrow();
  const version = remixDraft({ ...published[1], menu });
  expect(recipeData.parse(version).menu).toEqual(menu);
  expect(data.ingredients).toEqual([]);
});
test("pairing works in both directions and the ready-only switch honors missing ingredients", () => {
  expect(foodFor(published[1])).toHaveLength(3);
  expect(drinksFor("Chocolate cake", library, []).choices[0].rec.name).toBe(
    "Espresso Martini",
  );
  expect(drinksFor("Seared scallops", library, []).styles).toContain("Seafood");
  expect(drinksFor("House special", library, []).generic).toBe(true);
  const sparkling = bottle("Prosecco");
  const choices = drinksFor(
    "Coconut curry",
    library,
    [pandan, sparkling],
    true,
  ).choices;
  expect(choices.map((v) => v.rec.id)).toEqual([402]);
  expect(
    drinksFor(
      "Coconut curry",
      library,
      [pandan, { ...sparkling, inStock: false }],
      true,
    ).choices,
  ).toEqual([]);
});
