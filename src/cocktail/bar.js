import { normalize } from "./recipes.js";
import { spiritStyle, mayBeSpirit, isPandan, searchTerms } from "./families.js";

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
    "Aperitivo",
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
  "splash",
  "cup",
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
    "Aperitivo",
    "select aperitivo",
    "select aperitivo pilla",
    "pilla select aperitivo",
  ],
  [
    "White rum",
    "blanco rum",
    "silver rum",
    "light rum",
    "ron blanco",
    "rhum blanc",
  ],
  ["Rum", "rhum", "ron"],
  ["Rhum agricole", "agricole rum", "rum agricole", "agricole rhum"],
  [
    "Aged rhum agricole",
    "rhum vieux agricole",
    "rhum agricole vieux",
    "aged agricole rum",
    "aged rum agricole",
  ],
  [
    "White rhum agricole",
    "rhum blanc agricole",
    "rhum agricole blanc",
    "white agricole rum",
  ],
  ["Gin", "ginebra"],
  ["Whiskey", "whisky"],
  ["Irish whiskey", "Irish whisky", "Jameson Irish whiskey"],
  [
    "Peychaud’s bitters",
    "Peychaud's bitter",
    "Peychauds",
    "Peychauds bitters",
    "Peychaud’s",
  ],
  ["Yellow Chartreuse", "chartreuse jaune", "chartreuse yellow"],
  ["Green Chartreuse", "chartreuse verte", "chartreuse green"],
  ["Fernet", "fernet branca"],
  [
    "Maraschino liqueur",
    "Luxardo maraschino",
    "Maraschino",
    "Luxardo maraschino liqueur",
  ],
  ["Bénédictine", "Benedictine DOM", "DOM benedictine"],
  ["White cane sugar", "cane sugar", "white sugar", "sugar"],
  ["Amaro Nonino", "Amaro Nonino Quintessentia", "Nonino Amaro"],
  ["Sloe gin", "sloe gin liqueur"],
  [
    "Canadian whisky",
    "Canadian whiskey",
    "Canadian Club",
    "Canadian Club Classic Aged 12 Years",
  ],
  ["Aged rum", "rhum vieux", "aged rhum", "ron anejo"],
  ["Crème de cassis", "cassis", "blackcurrant liqueur"],
  ["Black raspberry liqueur", "Chambord", "Chambord Black Raspberry Liqueur"],
  ["Crème de violette", "violet liqueur"],
  ["Sugar cube", "sugar cubes"],
  ["Rye whiskey", "rye", "rye whisky"],
  ["Bourbon", "bourbon whiskey", "bourbon whisky"],
  ["Scotch", "scotch whisky", "scotch whiskey"],
  ["London dry gin", "london dry"],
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
  ["Jameson", "Irish whiskey"],
  ["Johnnie Walker", "Scotch"],
  ["Glenfiddich", "Scotch"],
  ["Macallan", "Scotch"],
  ["Hennessy", "Cognac"],
  ["Rémy Martin", "Cognac"],
  ["Noilly Prat", "Noilly Prat vermouth"],
  ["Martini Rosso", "Sweet vermouth"],
  ["Martini Extra Dry", "Dry vermouth"],
  ["Carpano Antica", "Sweet vermouth"],
  ["Antica Formula", "Sweet vermouth"],
  ["H by Hine", "Cognac"],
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
const specialties = {
  Spirits: [
    "Aged rum",
    "Rhum agricole",
    "Aged rhum agricole",
    "White rhum agricole",
    "Canadian whisky",
    "Dry gin",
    "London dry gin",
    "Irish whiskey",
    "Absinthe",
  ],
  Liqueurs: [
    "Sloe gin",
    "Pandan liqueur",
    "Black raspberry liqueur",
    "Crème de cassis",
    "Green Chartreuse",
    "Yellow Chartreuse",
    "Amaro Nonino",
    "Fernet",
    "Bénédictine",
    "Drambuie",
    "Crème de violette",
    "Curaçao",
  ],
  "Wine & vermouth": ["Lillet Blanc", "Dry white wine"],
  "Bitters & extras": [
    "Peychaud’s bitters",
    "Sugar cube",
    "White cane sugar",
    "Superfine sugar",
  ],
};
export const ingredientNames = [
  ...options,
  ...Object.values(specialties).flat(),
];
const known = new Map(ingredientNames.map((name) => [normalize(name), name]));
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
  for (const [category, names] of [
    ...Object.entries(groups),
    ...Object.entries(specialties),
  ])
    if (names.some((name) => normalize(name) === k)) return category;
  if (isPandan(k)) return "Liqueurs";
  if (spiritStyle(k)) return "Spirits";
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
  if (isPandan(n))
    return {
      name: "Pandan liqueur",
      category: "Liqueurs",
      label: n === "pandan liqueur" ? "" : text,
    };
  const brand = brandMatch(n);
  const style = spiritStyle(n);
  if (style && (!brand || brand.name === "Rum") && /\b(ron|rum|rhum)\b/.test(n))
    return {
      name: style,
      category: "Spirits",
      label: brand?.label || (normalize(style) === n ? "" : text),
    };
  const found = terms.find((t) => contains(n, t));
  const specific = known.get(aliases.get(found) || found);
  if (!specific && (!brand || brand.label === "Fever-Tree")) return null;
  let name = brand?.name || specific;
  if (
    (name === "Rum" && / rum$/.test(specific || "")) ||
    (name === "Gin" &&
      ["London dry gin", "Dry gin", "Sloe gin"].includes(specific)) ||
    (brand?.label === "Fever-Tree" &&
      specific &&
      groupFor(specific) === "Mixers")
  )
    name = specific;
  if (spiritStyle(normalize(name)) && !mayBeSpirit({}, n, "")) return null;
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
    "irish whiskey": ["whiskey"],
    "london dry gin": ["dry gin", "gin"],
    "green chartreuse": ["chartreuse"],
    "yellow chartreuse": ["chartreuse"],
    cointreau: ["triple sec"],
    kahlua: ["coffee liqueur"],
    "noilly prat vermouth": ["dry vermouth"],
    champagne: ["sparkling wine", "champagne or prosecco"],
    prosecco: ["sparkling wine", "champagne or prosecco"],
    "dry white wine": ["white wine"],
    "canadian whisky": ["whiskey"],
    "aged rum": ["rum"],
    "aged rhum agricole": ["rhum agricole", "aged rum", "rum"],
    "white rhum agricole": ["rhum agricole", "white rum", "rum"],
    "rhum agricole": ["rum"],
    "dry gin": ["gin"],
    cognac: ["brandy"],
    lime: ["lime juice"],
    lemon: ["lemon juice"],
    orange: ["orange juice"],
    grapefruit: ["grapefruit juice"],
    pineapple: ["pineapple juice"],
    cucumber: ["cucumber juice"],
  }),
);
// Search the saved label and ingredient without changing either. A bottle
// listed as just Scotch or Bourbon still belongs in a whiskey search.
export function bottleSearch(query) {
  const literal = normalize(query);
  const words = (searchTerms(literal) || literal).split(" ");
  return (item) => {
    const text = normalize([item.name, item.category, item.label].join(" "));
    if (text.includes(literal)) return true;
    const indexed = searchTerms(text);
    return words.every(
      (word) =>
        indexed.includes(word) || (word === "whiskey" && fits(item, "Whiskey")),
    );
  };
}

export function provides(item, name) {
  return item.inStock && fits(item, name);
}
// A bottle can belong in a recipe even when it is waiting to be restocked.
export function fits(item, name) {
  const want = ingredientKey(name),
    have = ingredientKey(item.name);
  const labelText = clean(item.label || "");
  if (labelText && labelText === clean(name) && !spiritStyle(want)) return true;
  if (
    want === "pandan liqueur" &&
    !["Syrups", "Mixers", "Juices"].includes(item.category) &&
    isPandan(have + " " + labelText)
  )
    return true;
  if (spiritStyle(want) && !mayBeSpirit(item, have, labelText)) return false;
  if (want === have || (labelText && labelText === clean(name))) return true;
  if (gives.get(have)?.includes(want)) return true;
  if (item.label) {
    const label = ingredientKey(item.label);
    if (label === want || gives.get(label)?.includes(want)) return true;
  }
  if (!mayBeSpirit(item, have, labelText)) return false;
  const style = normalize(spiritStyle(have) || spiritStyle(labelText));
  if (!style) return false;
  const describes = (key) => key === want || !!gives.get(key)?.includes(want);
  if (describes(style)) return true;
  // Only refine a generic ingredient with a label from the same family.
  const variant = normalize(spiritStyle(labelText));
  return !!variant && gives.get(variant)?.includes(style) && describes(variant);
}
const ignore = new Set([
  "ice",
  "ice cubes",
  "crushed ice",
  "water",
  "still water",
]);
function matchesBottle(bottle, name, stock) {
  if (!fits(bottle, name)) return false;
  const role = clean(name);
  if (role === clean(bottle.label || "") || role === clean(bottle.name))
    return true;
  // Preserve explicit brands in personal recipes.
  const required = brandMatch(role);
  if (required && normalize(required.name) !== role) {
    return required.terms.some((t) =>
      contains(clean(bottle.label || bottle.name), t),
    );
  }
  return (
    known.has(role) || !stock.some((i) => i.label && clean(i.label) === role)
  );
}
export function assess(rec, stock, bottle) {
  const rows = rec.ingredients.map(([name]) => {
    // Keep the verbatim line on screen. A translated mixing name may also
    // match a generic ingredient, but never silently relax a brand requirement.
    const alias = rec.scanSource?.labels.find(([label]) => label === name)?.[1];
    const required = brandMatch(clean(name));
    const role = alias && !required ? alias : name;
    const originalBrand = (item) =>
      required &&
      required.terms.some((term) =>
        contains(clean(item.label || item.name), term),
      );
    const supports = (item) =>
      matchesBottle(item, name, stock) ||
      (!!rec.scanSource &&
        ((role !== name && matchesBottle(item, role, stock)) ||
          !!originalBrand(item)));
    const optional =
      ignore.has(ingredientKey(name)) ||
      (rec.id === 3 && name === "Pasteurized egg yolk");
    const selected = !!bottle && !optional && supports(bottle);
    const item = selected
      ? bottle.inStock
        ? bottle
        : undefined
      : stock.find(
          (item) =>
            item.inStock &&
            (rec.scanSource ? supports(item) : provides(item, name)),
        );
    return { name, item, optional, selected };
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
  const incomplete =
    !!rec.scanSource &&
    (!rec.method || rec.ingredients.some((i) => i[2] === "Not listed"));
  return {
    rec,
    incomplete,
    rows,
    missing,
    total: needed.length,
    have: needed.length - missing.length,
    ready: !incomplete && needed.length > 0 && !missing.length,
    garnishMissing,
  };
}
export function rank(recipes, stock, bottle) {
  return recipes
    .map((r) => assess(r, stock, bottle))
    .filter((m) => (bottle ? m.rows.some((row) => row.selected) : m.have > 0))
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        (bottle &&
          Number(a.rec.kind === "mix") - Number(b.rec.kind === "mix")) ||
        a.garnishMissing.length - b.garnishMissing.length ||
        b.have / b.total - a.have / a.total ||
        b.have - a.have,
    );
}

export function bottleSuggestions(bottle, stock, recipes) {
  const variations = compose(stock, recipes, bottle);
  const all = rank([...recipes, ...variations], stock, bottle);
  return {
    all,
    ready: all.filter((m) => m.ready),
    near: all.filter((m) => m.missing.length === 1 || m.missing.length === 2),
    classics: all.filter((m) => m.rec.kind === "classic"),
    mixes: all.filter((m) => m.rec.kind === "mix"),
  };
}

// A proposed swap keeps the parent's measured ingredient roles intact.
// Only use the substitutions below, and never rewrite an original or a personal recipe.
const swaps = [
  [
    108,
    "Aperol",
    "Aperitivo",
    "Aperitivo Spritz",
    "Use dry Prosecco to balance the bittersweet aperitivo. Finish with a green olive.",
    "Pour the chilled Prosecco, aperitivo and soda over ice. Stir gently.",
  ],
  [
    101,
    "Campari",
    "Aperitivo",
    "Aperitivo Negroni",
    "Keep the three pours equal for the first taste. Adjust the vermouth for the sweetness of your aperitivo.",
    "Stir the three ingredients over ice. Strain over a large cube.",
  ],
  [
    123,
    "Vodka",
    "Aperitivo",
    "Aperitivo & Soda",
    "Soda keeps the bittersweet finish light and lets the aperitivo lead.",
    "Pour the aperitivo over ice in a tall glass. Add the cold soda and stir once.",
  ],
  [
    225,
    "Crème de cassis",
    "Black raspberry liqueur",
    "Black Raspberry Kir",
    "Raspberry takes the place of blackcurrant. Start with the same small measure so the dry wine still leads.",
    "Pour the liqueur first and add the chilled white wine.",
  ],
  [
    226,
    "Crème de cassis",
    "Black raspberry liqueur",
    "Black Raspberry Royal",
    "Black raspberry changes the berry note. Keep the Champagne cold and pour slowly.",
    "Add the liqueur to a flute and top gently with chilled Champagne.",
  ],
  [
    226,
    "Champagne",
    "Prosecco",
    "Prosecco Cassis",
    "Prosecco can bring a softer fruit note. A dry bottle will balance the blackcurrant.",
    "Place the liqueur in a flute and add cold Prosecco slowly.",
  ],
  [
    121,
    "Dark rum",
    "Aged rum",
    "Aged Rum & Ginger",
    "An aged rum brings oak and spice. This is a variation on the dark rum highball.",
    "Pour ginger beer over ice, top with the aged rum and stir once.",
  ],
  [
    107,
    "White rum",
    "Aged rum",
    "Aged Rum Daiquiri",
    "The aged rum adds barrel notes. Check the balance before adding any more syrup.",
  ],
  [
    101,
    "Gin",
    "Mezcal",
    "Mezcal Negroni",
    "Smoke takes the place of juniper. Keep the bitter and sweet measures equal.",
    "Stir with ice and strain over a large cube.",
  ],
  [
    101,
    "Campari",
    "Aperol",
    "Aperol Negroni",
    "Aperol makes the finish lighter and sweeter. Taste before adding more vermouth.",
    "Stir with ice and strain over a large cube.",
  ],
  [
    101,
    "Gin",
    "White rum",
    "White Rum Negroni",
    "White rum brings a softer cane note to the same bitter and sweet pair.",
    "Stir with ice and strain over a large cube.",
  ],
  [
    201,
    "Gin",
    "Vodka",
    "Vodka Martini",
    "The vermouth is easier to pick out without gin’s botanicals. Keep the six-to-one ratio.",
    "Stir both ingredients with ice. Strain into a cold Martini glass.",
  ],
  [
    103,
    "Tequila",
    "Mezcal",
    "Mezcal Margarita",
    "Mezcal brings smoke to the tequila role. Keep the lime and triple sec equal to start.",
  ],
  [
    103,
    "Triple sec",
    "Agave syrup",
    "Agave Margarita",
    "Agave sweetens the lime without the orange note. Start with half as much syrup as liqueur, then taste.",
    null,
    0.5,
  ],
  [
    110,
    "Simple syrup",
    "Maple syrup",
    "Maple Whiskey Sour",
    "Maple syrup usually tastes richer than simple syrup. Start with two thirds of the original syrup measure.",
    null,
    2 / 3,
  ],
  [
    110,
    "Simple syrup",
    "Honey syrup",
    "Honey Whiskey Sour",
    "Honey adds aroma and body. Keep the lemon fixed while you adjust for the strength of your syrup.",
  ],
  [
    107,
    "White rum",
    "Dark rum",
    "Dark Rum Daiquiri",
    "Dark rum can bring richer caramel notes. Keep the lime and taste before increasing the syrup.",
  ],
  [
    104,
    "Bourbon or rye",
    "Cognac",
    "Cognac Old Fashioned",
    "Cognac brings fruit where whiskey brings grain. Keep both dashes of bitters.",
    "Stir everything with ice and strain over a large cube.",
  ],
  [
    109,
    "Bourbon or rye",
    "Scotch",
    "Scotch Manhattan",
    "Scotch can add smoke or malt. Use the same sweet vermouth to compare the base.",
    "Stir with ice and strain into a cold coupe.",
  ],
  [
    113,
    "Gin",
    "Vodka",
    "Vodka Collins",
    "A more neutral base brings the lemon forward. Keep the still portion separate from the bubbles.",
    "Shake everything except the soda with ice. Strain over fresh ice and add soda last.",
  ],
  [
    108,
    "Aperol",
    "Campari",
    "Campari Spritz",
    "Campari gives a stronger bitter finish. Keep the Prosecco cold and pour gently.",
    "Build over ice with Prosecco, then Campari, then soda. Stir gently.",
  ],
  [
    108,
    "Prosecco",
    "Sparkling wine",
    "Sparkling Wine Spritz",
    "A different wine changes the acidity and sweetness. Start with a dry sparkling wine if available.",
    "Pour the cold sparkling wine over ice. Add Aperol and soda and stir gently.",
  ],
  [
    115,
    "Champagne",
    "Prosecco",
    "Prosecco 75",
    "Prosecco can contribute more fruit. Taste the citrus base before topping.",
    "Shake gin, lemon and syrup with ice, strain into a flute and finish with chilled Prosecco.",
  ],
  [
    112,
    "Vodka",
    "Bourbon",
    "Bourbon Mule",
    "Bourbon adds vanilla and oak to the ginger and lime.",
    "Stir the spirit and lime with ice, then add the cold ginger beer.",
  ],
  [
    112,
    "Vodka",
    "Tequila",
    "Tequila Mule",
    "Tequila brings an agave note to the ginger and lime.",
    "Stir the spirit and lime with ice, then add the cold ginger beer.",
  ],
  [
    105,
    "Gin",
    "Vodka",
    "Vodka Tonic",
    "A neutral base leaves the tonic’s bitterness more prominent.",
    "Pour the spirit over ice, top with cold tonic and stir gently.",
  ],
  [
    217,
    "Cachaça",
    "Vodka",
    "Caipiroska",
    "The IBA suggests this vodka variation. Use whole lime wedges for the peel oils.",
    "Gently press the lime wedges with sugar. Add cracked ice and vodka, then stir.",
  ],
  [
    305,
    "Whiskey",
    "Gin",
    "Continental Sour with Gin",
    "Bullock also lists gin. Juniper meets the aroma of the wine. We keep the adapted 45 ml pour.",
  ],
  [
    305,
    "Whiskey",
    "Brandy",
    "Continental Sour with Brandy",
    "Bullock also lists brandy. Its fruit echoes the wine. We keep the adapted 45 ml pour.",
  ],
];
const signature = (items) =>
  items
    .map(([n]) => ingredientKey(n))
    .sort()
    .join("|");
export function compose(stock, existing, bottle) {
  const catalog = new Map(
    existing.filter((r) => r.kind === "classic").map((r) => [r.id, r]),
  );
  const active = stock.filter((i) => i.inStock && i !== bottle);
  // Include the selected bottle when building candidates, then assess its
  // actual availability below. For you still offers only complete variations.
  if (bottle) active.unshift(bottle);
  if (!bottle && active.length < 2) return [];
  const has = (n) => active.some((i) => fits(i, n));
  const seen = new Set(existing.map((r) => signature(r.ingredients)));
  const suggestions = [];
  const shake =
    "Shake with ice and strain into a chilled glass. Taste before changing the sweetness.";
  function propose(
    parent,
    name,
    ingredients,
    change,
    why,
    method,
    base,
    extra = {},
  ) {
    const key = signature(ingredients);
    if (!parent || seen.has(key)) return;
    const from = parent.name;
    const summary = `Adapted from ${from}. The linked source describes the starting recipe.`;
    const rec = {
      kind: "mix",
      id: "mix-" + parent.id + "-" + normalize(name).replaceAll(" ", "-"),
      parent: parent.id,
      name: name.slice(0, 100),
      edition: "Bar variation",
      description: change + " " + why,
      from,
      base,
      ingredients,
      method: method || shake,
      flavors: parent.flavors,
      glass: parent.glass,
      garnish: "",
      color: parent.color,
      ...extra,
      aliases: from + " variation",
      attribution: "Starting recipe · " + from,
      ...(parent.research?.sources?.length
        ? { research: { summary, sources: parent.research.sources } }
        : {}),
    };
    if (bottle && !ingredients.some(([name]) => fits(bottle, name))) return;
    const match = assess(rec, stock, bottle);
    if (bottle ? match.missing.length > 2 : !match.ready) return;
    suggestions.push(rec);
    seen.add(key);
  }
  for (const [
    id,
    out,
    replacement,
    title,
    reason,
    method,
    factor = 1,
  ] of swaps) {
    const parent = catalog.get(id);
    if (
      !parent ||
      (!bottle && !has(replacement)) ||
      !parent.ingredients.some(([n]) => n === out)
    )
      continue;
    if (id === 108 && out === "Prosecco" && has("Prosecco")) continue;
    const ingredients = parent.ingredients.map(([n, q, u = "part"]) =>
      n === out ? [replacement, Number((q * factor).toFixed(4)), u] : [n, q, u],
    );
    propose(
      parent,
      title,
      ingredients,
      `Use ${replacement.toLowerCase()} in place of ${out.toLowerCase()} in the ${parent.name}.`,
      reason,
      id === 305 ? parent.method : method,
      parent.ingredients[0][0] === out ? replacement : parent.base,
    );
  }
  // A family exercise may change several ingredients. Expose the template and
  // its adjustments in the saved draft. Never pick a liqueur as a syrup.
  const spirits = [
    "Gin",
    "Vodka",
    "Tequila",
    "Mezcal",
    "White rum",
    "Dark rum",
    "Aged rum",
    "Spiced rum",
    "Rum",
    "Whiskey",
    "Cognac",
    "Brandy",
    "Pisco",
    "Cachaça",
  ].filter(
    (n) =>
      has(n) &&
      !(n === "Brandy" && has("Cognac")) &&
      !(
        n === "Rum" &&
        ["White rum", "Dark rum", "Aged rum", "Spiced rum"].some(has)
      ),
  );
  const citrus = ["Lemon juice", "Lime juice"].filter(has);
  const sweet = [
    ...new Map(
      active
        .filter(
          (i) =>
            i.category === "Syrups" &&
            (/ syrup$/i.test(i.name) ||
              ingredientKey(i.name) === "simple syrup"),
        )
        .map((i) => [ingredientKey(i.name), i.name]),
    ).values(),
  ].slice(0, 4);
  if (
    catalog.has(226) &&
    has("Black raspberry liqueur") &&
    has("Sparkling wine") &&
    !has("Champagne")
  ) {
    propose(
      catalog.get(226),
      "Sparkling Raspberry",
      [
        ["Sparkling wine", 90, "ml"],
        ["Black raspberry liqueur", 10, "ml"],
      ],
      "Use the Kir Royal ratio with your sparkling wine and black raspberry liqueur.",
      "A dry wine offsets the raspberry sweetness.",
      "Add the liqueur first, then pour in the chilled wine slowly.",
      "Sparkling wine",
    );
  }
  for (const spirit of spirits) {
    if (catalog.has(123) && has("Soda water") && spirit !== "Vodka") {
      propose(
        catalog.get(123),
        spirit + " Highball",
        [
          [spirit, 1, "part"],
          ["Soda water", 3, "part"],
        ],
        `Use ${spirit.toLowerCase()} in the house Vodka Soda’s one-to-three ratio.`,
        "Plain soda lets you taste the base. Keep both the glass and mixer cold.",
        "Build over ice and add the sparkling water last. Stir gently.",
        spirit,
        { color: "128 174 187", flavors: ["Bubbly", "Fresh"] },
      );
    }
    const style = ingredientKey(spirit);
    const rum = style === "rum" || style.endsWith(" rum");
    if (catalog.has(123))
      for (const [mixer, eligible, advice] of [
        [
          "Ginger ale",
          rum || ["whiskey", "vodka", "brandy", "cognac"].includes(style),
          "Sweet ginger makes a softer finish than plain soda.",
        ],
        [
          "Cola",
          rum || style === "whiskey",
          "Cola adds sweetness and spice. Taste before adding any syrup.",
        ],
        [
          "Ginger beer",
          rum || ["whiskey", "vodka", "tequila"].includes(style),
          "Use a spicy ginger beer to bring some bite to the finish.",
        ],
        [
          "Grapefruit soda",
          ["tequila", "mezcal", "gin", "vodka"].includes(style),
          "Grapefruit adds a tart, slightly bitter edge.",
        ],
      ]) {
        if (!eligible || !has(mixer)) continue;
        propose(
          catalog.get(123),
          spirit + " & " + mixer,
          [
            [spirit, 1, "part"],
            [mixer, 3, "part"],
          ],
          `Keep the house Vodka Soda’s one-to-three highball ratio with ${spirit.toLowerCase()} and ${mixer.toLowerCase()}.`,
          advice,
          "Pour the spirit over fresh ice. Add the cold mixer last, then stir gently.",
          spirit,
          { color: "194 126 65", flavors: ["Bubbly"] },
        );
      }
    if (catalog.has(125) && (rum || style === "tequila" || style === "vodka")) {
      for (const juice of [
        "Orange juice",
        "Pineapple juice",
        "Cranberry juice",
      ].filter(has)) {
        const title = spirit + " & " + juice.replace(/ juice$/, "");
        propose(
          catalog.get(125),
          title,
          [
            [spirit, 1, "part"],
            [juice, 2, "part"],
          ],
          `Start with the house Screwdriver’s one-to-two ratio using ${spirit.toLowerCase()} and ${juice.toLowerCase()}.`,
          "Use cold juice and taste it first. Tart juice changes the balance considerably.",
          "Build in a tall glass over ice, adding juice last. Stir to combine.",
          spirit,
        );
      }
    }
    for (const juice of citrus)
      for (const syrup of sweet) {
        if (!catalog.has(110)) continue;
        const plain = ingredientKey(syrup) === "simple syrup";
        const accent = plain ? "" : syrup.replace(/ syrup$/i, "") + " ";
        const name =
          accent +
          spirit +
          " Sour" +
          (citrus.length > 1 ? " · " + juice.split(" ")[0] : "");
        const q = plain ? 0.75 : 0.5;
        propose(
          catalog.get(110),
          name,
          [
            [spirit, 2, "part"],
            [juice, 1, "part"],
            [syrup, q, "part"],
          ],
          `Follow the house Whiskey Sour with two parts ${spirit.toLowerCase()} to one part ${juice.toLowerCase()}.`,
          plain
            ? "Keep the original ¾ part of simple syrup. Taste for acidity after chilling."
            : `Start with ½ part of ${syrup.toLowerCase()} instead of ¾ part simple syrup. Taste and add a few drops if the citrus dominates.`,
          shake,
          spirit,
          { glass: "Coupe", color: "183 159 84", flavors: ["Citrusy"] },
        );
      }
  }
  if (catalog.has(219) && has("Soda water") && citrus.length) {
    for (const syrup of sweet) {
      propose(
        catalog.get(219),
        syrup.replace(/ syrup$/i, "") + " Fizz",
        [
          [citrus[0], 1, "part"],
          [syrup, 0.5, "part"],
          ["Soda water", 4, "part"],
        ],
        "Borrow the citrus, syrup and soda of a Gin Fizz and leave out the gin.",
        "Use extra soda for a long drink. Adjust the syrup only after adding bubbles.",
        "Shake the juice and syrup with ice. Strain and gently top with cold soda.",
        "Alcohol-free",
        { flavors: ["Bubbly", "Citrusy"] },
      );
    }
  }
  // Filter before limiting so a large bar still shows the selected bottle.
  return bottle
    ? rank(suggestions, stock, bottle)
        .slice(0, 24)
        .map((m) => m.rec)
    : suggestions.slice(0, 24);
}
