import { normalize } from "./recipes.js";

export const groups = {
  Spirits: [
    "Gin",
    "Vodka",
    "Tequila",
    "White rum",
    "Dark rum",
    "Rum",
    "Bourbon",
    "Rye whiskey",
    "Whiskey",
    "Scotch",
    "Mezcal",
    "Cognac",
    "Brandy",
    "Old Tom gin",
    "Cruxland gin",
    "Cape Fynbos gin",
    "Blind Tiger Green gin",
    "Spiced rum",
    "Cachaça",
    "Pisco",
  ],
  Liqueurs: [
    "Campari",
    "Aperol",
    "Cointreau",
    "Triple sec",
    "Kahlúa",
    "Coffee liqueur",
    "Cherry liqueur",
    "Limoncello",
    "Amarula Cream",
    "Elderflower liqueur",
    "Amaretto",
    "Maraschino liqueur",
    "Baileys",
    "Chartreuse",
  ],
  "Wine & vermouth": [
    "Sweet vermouth",
    "Dry vermouth",
    "Noilly Prat vermouth",
    "Champagne",
    "Prosecco",
    "Sparkling wine",
    "Caperitif",
    "Red wine",
    "White wine",
    "Rosé",
  ],
  Mixers: [
    "Tonic water",
    "Soda water",
    "Ginger beer",
    "Ginger ale",
    "Cola",
    "Grapefruit soda",
    "Lemonade",
    "Espresso",
    "Cream of coconut",
  ],
  Juices: [
    "Lime juice",
    "Lemon juice",
    "Orange juice",
    "Grapefruit juice",
    "Cranberry juice",
    "Pineapple juice",
    "Tomato juice",
    "Cucumber juice",
    "Dragon fruit juice",
    "Watermelon juice",
    "Apple juice",
    "Passion fruit juice",
  ],
  Syrups: [
    "Simple syrup",
    "Grenadine",
    "Agave syrup",
    "Chili orange syrup",
    "Blueberry syrup",
    "Honey syrup",
    "Orgeat",
    "Maple syrup",
  ],
  Garnishes: [
    "Lime",
    "Lemon",
    "Orange",
    "Grapefruit",
    "Mint",
    "Basil",
    "Cherry",
    "Olives",
    "Cucumber",
    "Coffee beans",
    "Lychee",
    "Celery",
    "Pineapple",
    "Pomelo",
    "Rosemary",
    "Salt",
    "Chipotle",
  ],
  "Bitters & extras": [
    "Angostura bitters",
    "Orange bitters",
    "Tabasco",
    "Worcestershire sauce",
    "Aquafaba",
    "Vanilla",
    "Red olive brine",
    "Green olive brine",
    "Charcoal powder",
    "Pasteurized egg yolk",
    "Crushed ice",
  ],
  Other: [],
};
export const options = Object.values(groups).flat();
export const units = [
  "part",
  "ml",
  "cl",
  "oz",
  "dash",
  "drop",
  "tsp",
  "tbsp",
  "bar spoon",
  "coffee spoon",
  "leaf",
  "slice",
  "wedge",
  "piece",
  "small handful",
  "To top",
  "To fill",
  "For foam",
  "To taste",
];
const aliases = new Map();
for (const [canonical, ...variants] of [
  [
    "Sweet vermouth",
    "red vermouth",
    "vermouth rosso",
    "rosso vermouth",
    "vermouth rouge",
    "sweet red vermouth",
    "martini rosso",
  ],
  [
    "Dry vermouth",
    "extra dry vermouth",
    "vermouth extra dry",
    "martini extra dry",
  ],
  ["Noilly Prat vermouth", "noilly prat", "noilly prat dry"],
  [
    "White rum",
    "blanco rum",
    "silver rum",
    "light rum",
    "ron blanco",
    "rhum blanc",
  ],
  ["Whiskey", "whisky", "irish whiskey", "irish whisky"],
  ["Rye whiskey", "rye", "rye whisky"],
  ["Bourbon", "bourbon whiskey", "bourbon whisky"],
  ["Scotch", "scotch whisky", "scotch whiskey"],
  ["Gin", "london dry gin", "dry gin", "london dry"],
  [
    "Tequila",
    "tequila blanco",
    "blanco tequila",
    "silver tequila",
    "reposado tequila",
    "tequila reposado",
  ],
  [
    "Simple syrup",
    "sugar syrup",
    "sugar cane syrup",
    "sirop de sucre",
    "simple",
    "simple sugar syrup",
  ],
  ["Agave syrup", "agave nectar", "agave"],
  ["Tonic water", "tonic", "indian tonic", "indian tonic water"],
  [
    "Soda water",
    "soda",
    "club soda",
    "sparkling water",
    "seltzer",
    "seltzer water",
    "sparkling mineral water",
  ],
  ["Cola", "coke", "coca cola", "pepsi"],
  [
    "Mint",
    "chopped mint leaves",
    "mint leaves",
    "mint leaf",
    "mint sprig",
    "mint sprigs",
    "spearmint",
  ],
  ["Aquafaba", "chickpea brine aquafaba", "chickpea brine", "chick pea brine"],
  [
    "Angostura bitters",
    "angostura",
    "aromatic bitters",
    "angostura aromatic bitters",
  ],
  [
    "Cherry",
    "cocktail cherry",
    "maraschino cherry",
    "cherries",
    "cocktail cherries",
  ],
  ["Olives", "olive", "green olives"],
  ["Lychee", "litchi", "lychees"],
  ["Triple sec", "orange liqueur", "triple sec liqueur"],
  ["Kahlúa", "kahlua coffee liqueur", "kahlua original"],
  ["Basil", "basil leaves", "basil leaf"],
  ["Celery", "celery stalk"],
  ["Amarula Cream", "amarula"],
  ["Grapefruit soda", "squirt", "fresca", "jarritos grapefruit"],
  ["Espresso", "espresso shot"],
  ["Grenadine", "grenadine syrup"],
  ["Coffee beans", "coffee bean"],
  ["Cream of coconut", "coco lopez"],
  ["Vanilla", "vanilla extract"],
])
  for (const term of variants)
    aliases.set(normalize(term), normalize(canonical));
for (const fruit of [
  "lime",
  "lemon",
  "orange",
  "grapefruit",
  "cucumber",
  "pineapple",
  "pomelo",
]) {
  for (const suffix of [
    "s",
    " slice",
    " slices",
    " wheel",
    " wheels",
    " peel",
    " twist",
    " wedge",
    " wedges",
    " zest",
    " rind",
  ])
    aliases.set(fruit + suffix, fruit);
}
const brands = [
  ["Bombay Sapphire", "Gin"],
  ["Tanqueray", "Gin"],
  ["Hendrick’s", "Gin", "hendricks", "hendrick"],
  ["Beefeater", "Gin"],
  ["Gordon’s", "Gin", "gordons", "gordon s"],
  ["Monkey 47", "Gin"],
  ["The Botanist", "Gin"],
  ["Roku", "Gin"],
  ["Aviation", "Gin"],
  ["Malfy", "Gin"],
  ["Plymouth Gin", "Gin"],
  ["Cape Fynbos", "Cape Fynbos gin"],
  ["Cruxland", "Cruxland gin"],
  ["Blind Tiger Green", "Blind Tiger Green gin"],
  ["Absolut", "Vodka"],
  ["Grey Goose", "Vodka"],
  ["Ketel One", "Vodka"],
  ["Tito’s", "Vodka", "titos", "tito s"],
  ["Belvedere", "Vodka"],
  ["Smirnoff", "Vodka"],
  ["Cîroc", "Vodka"],
  ["Stolichnaya", "Vodka"],
  ["Patrón", "Tequila"],
  ["Don Julio", "Tequila"],
  ["Casamigos", "Tequila"],
  ["Espolòn", "Tequila"],
  ["Jose Cuervo", "Tequila"],
  ["Clase Azul", "Tequila"],
  ["Bacardí Superior", "White rum"],
  ["Bacardí Carta Blanca", "White rum"],
  ["Bacardí", "Rum"],
  ["Havana Club", "Rum"],
  ["Captain Morgan", "Spiced rum"],
  ["Goslings", "Dark rum", "gosling s"],
  ["Myers’s", "Dark rum", "myers s"],
  ["Mount Gay", "Rum"],
  ["Maker’s Mark", "Bourbon", "makers mark", "maker s mark"],
  ["Woodford Reserve", "Bourbon"],
  ["Buffalo Trace", "Bourbon"],
  ["Bulleit Rye", "Rye whiskey"],
  ["Bulleit Bourbon", "Bourbon"],
  ["Jim Beam", "Bourbon"],
  ["Wild Turkey", "Bourbon"],
  ["Jack Daniel’s", "Whiskey", "jack daniels", "jack daniel s"],
  ["Jameson", "Whiskey"],
  ["Johnnie Walker", "Scotch"],
  ["Glenfiddich", "Scotch"],
  ["Macallan", "Scotch"],
  ["Hennessy", "Cognac"],
  ["Rémy Martin", "Cognac"],
  ["Noilly Prat", "Noilly Prat vermouth"],
  ["Martini Rosso", "Sweet vermouth"],
  ["Martini Extra Dry", "Dry vermouth"],
  ["Carpano Antica", "Sweet vermouth"],
  ["Dolin Rouge", "Sweet vermouth"],
  ["Dolin Dry", "Dry vermouth"],
  ["St-Germain", "Elderflower liqueur", "st germain"],
  ["Disaronno", "Amaretto"],
  ["Grand Marnier", "Triple sec"],
  ["Mr Black", "Coffee liqueur"],
  ["Kahlúa", "Kahlúa"],
  ["Cointreau", "Cointreau"],
  ["Aperol", "Aperol"],
  ["Campari", "Campari"],
  ["Angostura", "Angostura bitters"],
  ["Amarula", "Amarula Cream"],
  ["Coca-Cola", "Cola"],
  ["Pepsi", "Cola"],
  ["Fever-Tree", "Tonic water", "fever tree indian tonic"],
  ["Veuve Clicquot", "Champagne"],
  ["Moët & Chandon", "Champagne", "moet chandon"],
].map(([label, name, ...variants]) => ({
  label,
  name,
  terms: [label, ...variants].map(normalize),
}));
const known = new Map(options.map((name) => [normalize(name), name]));
const clean = (s) =>
  normalize(s).replace(
    /^(freshly squeezed |fresh |organic |freshly pressed )/,
    "",
  );
const contains = (text, word) => (" " + text + " ").includes(" " + word + " ");
const brandMatch = (text) =>
  brands.find((x) => x.terms.some((v) => contains(text, v)));
export const ingredientKey = (s) => {
  const n = clean(s);
  if (known.has(n)) return n;
  if (aliases.has(n)) return aliases.get(n);
  const brand = brandMatch(n);
  if (
    brand &&
    brand.terms.some((t) => n === t || n === t + " " + normalize(brand.name))
  )
    return normalize(brand.name);
  return n;
};
export const groupFor = (s) => {
  const k = ingredientKey(s);
  for (const [category, names] of Object.entries(groups))
    if (names.some((name) => normalize(name) === k)) return category;
  for (const [pattern, category] of [
    [/\b(gin|tequila|whisky|vodka|rum|whiskey|mezcal|bourbon)$/, "Spirits"],
    [/\bliqueur$/, "Liqueurs"],
    [/\bjuice$/, "Juices"],
    [/\bsyrup$/, "Syrups"],
    [/\bbitters$/, "Bitters & extras"],
  ])
    if (pattern.test(k)) return category;
  return "Other";
};
const terms = [...new Set([...known.keys(), ...aliases.keys()])]
  .filter((n) => n.length > 2 && !["simple", "soda", "sugar"].includes(n))
  .sort((a, b) => b.length - a.length);
export function recognize(text) {
  const n = clean(text);
  const brand = brandMatch(n);
  const found = terms.find((t) => contains(n, t));
  const specific = known.get(aliases.get(found) || found);
  if (!specific && (!brand || brand.label === "Fever-Tree")) return null;
  let name = brand?.name || specific;
  if (
    (name === "Rum" && / rum$/.test(specific || "")) ||
    (brand?.label === "Fever-Tree" &&
      specific &&
      groupFor(specific) === "Mixers")
  )
    name = specific;
  return {
    name,
    label: brand && brand.label !== name ? brand.label : "",
    category: groupFor(name),
  };
}

const gives = new Map(
  Object.entries({
    "white rum": ["rum"],
    "dark rum": ["rum"],
    "spiced rum": ["rum"],
    bourbon: ["whiskey", "bourbon or rye"],
    "rye whiskey": ["whiskey", "bourbon or rye"],
    scotch: ["whiskey"],
    cointreau: ["triple sec"],
    kahlua: ["coffee liqueur"],
    "noilly prat vermouth": ["dry vermouth"],
    champagne: ["sparkling wine"],
    prosecco: ["sparkling wine"],
    cognac: ["brandy"],
    lime: ["lime juice"],
    lemon: ["lemon juice"],
    orange: ["orange juice"],
    grapefruit: ["grapefruit juice"],
    pineapple: ["pineapple juice"],
    cucumber: ["cucumber juice"],
  }),
);
export function provides(item, name) {
  if (!item.inStock) return false;
  const want = ingredientKey(name),
    have = ingredientKey(item.name);
  if (want === have || (item.label && clean(item.label) === clean(name)))
    return true;
  if (gives.get(have)?.includes(want)) return true;
  return (
    [
      "gin",
      "vodka",
      "tequila",
      "rum",
      "whiskey",
      "mezcal",
      "bourbon",
      "brandy",
    ].includes(want) && have.endsWith(" " + want)
  );
}
const ignore = new Set([
  "ice",
  "ice cubes",
  "crushed ice",
  "water",
  "still water",
]);
export function assess(rec, stock) {
  const rows = rec.ingredients.map(([name]) => {
    const optional =
      ignore.has(ingredientKey(name)) ||
      (rec.id === 3 && name === "Pasteurized egg yolk");
    const item = stock.find((item) => provides(item, name));
    return { name, item, optional };
  });
  const needed = rows.filter((r) => !r.optional);
  const missing = needed.filter((r) => !r.item).map((r) => r.name);
  const garnishes = (rec.garnish || "")
    .split(/\s+(?:and|&)\s+|,\s*/i)
    .filter(Boolean);
  const garnishMissing = garnishes.filter(
    (g) =>
      !g
        .split(/\s+or\s+/i)
        .some((part) => stock.some((i) => provides(i, part))),
  );
  return {
    rec,
    rows,
    missing,
    total: needed.length,
    have: needed.length - missing.length,
    ready: needed.length > 0 && !missing.length,
    garnishMissing,
  };
}
export function rank(recipes, stock) {
  return recipes
    .map((r) => assess(r, stock))
    .filter((m) => m.have > 0)
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        a.garnishMissing.length - b.garnishMissing.length ||
        b.have / b.total - a.have / a.total ||
        b.have - a.have,
    );
}

// Assemble variations using measured builds. Never invent an ingredient or
// treat a garnish as a substitute for a missing base.
export function compose(stock, existing) {
  const distinct = new Map();
  for (const item of stock)
    if (item.inStock) {
      const k = ingredientKey(item.name);
      if (!distinct.has(k) || !distinct.get(k).label) distinct.set(k, item);
    }
  const active = [...distinct.values()];
  const bases = active.filter((i) => i.category === "Spirits");
  const get = (names) =>
    active.find((item) => names.some((n) => provides(item, n)));
  const fizz = active.filter(
    (i) =>
      i.category === "Mixers" &&
      !["espresso", "cream of coconut"].includes(ingredientKey(i.name)),
  );
  const citrus = get(["Lemon juice", "Lime juice"]);
  const syrups = active.filter((i) => i.category === "Syrups");
  const sweet = syrups[0];
  const juices = active.filter(
    (i) =>
      i.category === "Juices" &&
      !["lemon juice", "lime juice", "tomato juice"].includes(
        ingredientKey(i.name),
      ),
  );
  const vermouth = get(["Dry vermouth", "Sweet vermouth"]);
  const liqueurs = active.filter(
    (i) =>
      i.category === "Liqueurs" &&
      !/cream|amarula|baileys|coffee|kahlua/.test(ingredientKey(i.name)),
  );
  const garnish = active.find(
    (i) =>
      i.category === "Garnishes" &&
      [
        "mint",
        "lemon",
        "lime",
        "orange",
        "grapefruit",
        "basil",
        "rosemary",
        "cucumber",
      ].includes(ingredientKey(i.name)),
  );
  const variations = [];
  function build(base, title, parts, method, flavor, glass) {
    if (
      existing.some(
        (r) =>
          r.ingredients.length === parts.length &&
          r.ingredients.every(([n]) =>
            parts.some(([item]) => provides(item, n)),
          ),
      )
    )
      return;
    const ingredients = parts.map(([item, amount, as]) => [
      as || item.name,
      amount,
      "part",
    ]);
    const name = title.slice(0, 100);
    const id = "mix-" + parts.map(([i]) => i.id).join(".");
    if (variations.some((r) => r.id === id || r.name === name)) return;
    variations.push({
      id,
      name,
      kind: "mix",
      ingredients,
      description:
        "From your bar · " +
        parts.map(([i]) => i.label || i.name).join(", ") +
        ".",
      base: base.name,
      flavors: [flavor],
      garnish: garnish?.name || "",
      glass,
      method,
      color:
        {
          Citrusy: "166 167 49",
          Fresh: "110 161 168",
          Fruity: "208 61 73",
          Herbal: "108 141 80",
        }[flavor] || "210 93 38",
    });
  }
  for (const base of bases) {
    if (citrus)
      for (const sweet of syrups.slice(0, 3)) {
        const juice = provides(citrus, "Lime juice")
          ? "Lime juice"
          : "Lemon juice";
        const syrup =
          ingredientKey(sweet.name) === "simple syrup"
            ? ""
            : sweet.name.replace(/ syrup$/i, "") + " ";
        build(
          base,
          syrup + base.name + " Sour",
          [
            [base, 2],
            [citrus, 1, juice],
            [sweet, 0.5],
          ],
          "Shake with plenty of ice. Taste for sweetness, then strain into a chilled coupe.",
          "Citrusy",
          "Coupe",
        );
      }
    if (vermouth) {
      build(
        base,
        base.name + " & " + vermouth.name,
        [
          [base, 2],
          [vermouth, 1],
        ],
        "Stir both ingredients with ice until very cold, then strain into a chilled glass.",
        "Herbal",
        "Coupe",
      );
    }
    for (const juice of juices.slice(0, 2)) {
      const fruit = juice.name.replace(/ juice$/i, "");
      const title =
        ingredientKey(base.name) === "vodka" &&
        ingredientKey(juice.name) === "orange juice"
          ? "Screwdriver"
          : fruit + " & " + base.name;
      build(
        base,
        title,
        [
          [base, 1],
          [juice, 2],
        ],
        "Fill a tall glass with ice, add the spirit and juice, then stir until cold.",
        "Fruity",
        "Highball glass",
      );
    }
    if (citrus)
      for (const liqueur of liqueurs.slice(0, 2)) {
        const juice = provides(citrus, "Lime juice")
          ? "Lime juice"
          : "Lemon juice";
        build(
          base,
          liqueur.name + " & " + base.name + " Sour",
          [
            [base, 2],
            [liqueur, 1],
            [citrus, 0.75, juice],
          ],
          "Shake with ice until chilled. Fine strain into a cold coupe.",
          "Citrusy",
          "Coupe",
        );
      }
    for (const mixer of fizz.slice(0, 4)) {
      build(
        base,
        base.name + " & " + mixer.name,
        [
          [base, 1],
          [mixer, 3],
        ],
        "Fill a highball with ice. Pour in the spirit and slowly top with the cold mixer. Stir gently.",
        "Fresh",
        "Highball glass",
      );
    }
  }
  const soda = get(["Soda water"]);
  if (soda && sweet && citrus) {
    const juice = provides(citrus, "Lime juice") ? "Lime juice" : "Lemon juice";
    build(
      sweet,
      sweet.name.replace(/ syrup$/i, "") + " Fizz",
      [
        [sweet, 0.5],
        [citrus, 1, juice],
        [soda, 4],
      ],
      "Stir the syrup and citrus juice over ice, then add cold soda and stir once more.",
      "Bubbly",
      "Highball glass",
    );
  }
  const wine = get(["Sparkling wine"]);
  if (wine && soda)
    for (const liqueur of liqueurs) {
      build(
        liqueur,
        liqueur.name + " Spritz",
        [
          [wine, 3],
          [liqueur, 1],
          [soda, 1],
        ],
        "Pour the chilled wine, liqueur and soda over ice in a wine glass. Stir gently.",
        "Bubbly",
        "Wine glass",
      );
    }
  // Rotate bases as well as build styles when the bar has a large selection.
  const byBase = new Map();
  for (const drink of variations) {
    if (!byBase.has(drink.base)) byBase.set(drink.base, []);
    byBase.get(drink.base).push(drink);
  }
  const result = [];
  while (result.length < variations.length && result.length < 24) {
    for (const drinks of byBase.values())
      if (drinks.length) result.push(drinks.shift());
  }
  return result.slice(0, 24);
}
