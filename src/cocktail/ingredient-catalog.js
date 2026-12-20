import { styles, labels } from "./extended-catalog.js";
import { photoCredits } from "./photo-credits.js";
import { ingredientKey, recognize } from "./bar.js";
import { normalize } from "./recipes.js";
import { products } from "./bottles.js";

// Stable names keep classic records portable. A category photo is only an
// example. Never treat the maker pictured in it as part of the user's stock.
export const quickNames = [
  "Gin",
  "Tonic water",
  "Lime",
  "Campari",
  "Sweet vermouth",
  "Vodka",
  "Tequila",
  "Triple sec",
  "White rum",
  "Mint",
  "Simple syrup",
  "Lemon",
  "Soda water",
  "Bourbon",
  "Angostura bitters",
  "Orange",
  "Espresso",
  "Kahlúa",
  "Ginger beer",
  "Aperol",
  "Prosecco",
  "Cola",
  "Orange juice",
  "Cherry",
];

// Image stem, short profile and a mixing tip. Artwork credits are shown alongside each reference.
const classic = {
  ...styles,
  gin: [
    "gin",
    "Juniper · Botanical",
    "Stir with dry vermouth for a Martini or pair with tonic and a twist of citrus.",
  ],
  "tonic water": [
    "tonic-water",
    "Bitter · Sparkling",
    "Pour chilled tonic over gin and ice just before serving to keep its fizz.",
  ],
  lime: [
    "lime",
    "Tart · Bright",
    "Squeeze for a Daiquiri or cut a wedge for a Gin & Tonic.",
  ],
  campari: [
    "campari",
    "Bitter orange · Herbal",
    "Stir equal parts Campari, gin and sweet vermouth over ice for a Negroni.",
  ],
  "sweet vermouth": [
    "sweet-vermouth",
    "Spiced · Bittersweet",
    "This aromatized wine softens whiskey in a Manhattan and balances Campari in a Negroni.",
  ],
  vodka: [
    "vodka",
    "Clean · Subtle",
    "Try it with espresso and coffee liqueur, or lengthen with soda and lime.",
  ],
  tequila: [
    "tequila",
    "Agave · Pepper",
    "Shake with lime and orange liqueur for a Margarita.",
  ],
  "triple sec": [
    "triple-sec",
    "Orange peel · Sweet",
    "A clear orange liqueur that balances the lime in a Margarita or Cosmopolitan.",
  ],
  "white rum": [
    "white-rum",
    "Light · Sugarcane",
    "Use with lime and simple syrup in a Daiquiri. Add mint and soda for a Mojito.",
  ],
  mint: [
    "mint",
    "Fresh · Cooling",
    "Gently press the leaves in a Mojito. Clap a sprig between your palms for the garnish.",
  ],
  "simple syrup": [
    "sugar-syrup",
    "Sweet · Neutral",
    "Dissolve equal parts sugar and water. Use a little at a time to balance fresh citrus.",
  ],
  lemon: [
    "lemon",
    "Tart · Fragrant",
    "Juice it for a Whiskey Sour or twist a strip of peel over a Martini.",
  ],
  "soda water": [
    "soda-water",
    "Crisp · Sparkling",
    "Add last and stir gently to give a Collins or highball a light finish.",
  ],
  bourbon: [
    "bourbon",
    "Oak · Vanilla",
    "Try it in an Old Fashioned with bitters, a little sweetness and orange peel.",
  ],
  "angostura bitters": [
    "angostura-bitters",
    "Warm spice · Herbal",
    "A dash or two brings depth to an Old Fashioned or Manhattan.",
  ],
  orange: [
    "orange",
    "Sweet citrus · Zest",
    "Express the peel over a Negroni, or cut a crescent for a Spritz.",
  ],
  espresso: [
    "espresso",
    "Roasted · Intense",
    "Shake a fresh shot with vodka, coffee liqueur and ice for a frothy Espresso Martini.",
  ],
  kahlua: [
    "kahlua",
    "Coffee · Caramel",
    "This coffee liqueur adds sweetness and roasted notes to an Espresso Martini.",
  ],
  "ginger beer": [
    "ginger-beer",
    "Fiery · Sparkling",
    "Pour over ice with vodka and fresh lime for a Moscow Mule.",
  ],
  aperol: [
    "aperol",
    "Orange · Bittersweet",
    "Combine with chilled Prosecco and soda over ice, then add an orange slice.",
  ],
  prosecco: [
    "prosecco",
    "Orchard fruit · Bubbly",
    "Pour this Italian sparkling wine gently into a Spritz or Bellini.",
  ],
  cola: [
    "cola",
    "Caramel · Spice",
    "Pair with rum and a generous squeeze of lime for a Cuba Libre.",
  ],
  "orange juice": [
    "orange-juice",
    "Juicy · Sweet citrus",
    "Pair with sparkling wine for a Mimosa or vodka for a Screwdriver.",
  ],
  cherry: [
    "cherry",
    "Fruity · Sweet",
    "Finish a Manhattan or a Whiskey Sour with a single cocktail cherry.",
  ],
  "dark rum": [
    "dark-rum",
    "Rich · Molasses",
    "Pair with ginger beer and lime, or float a little over a tropical rum drink.",
  ],
  rum: [
    "rum",
    "Sugarcane · Fruity",
    "Try with pineapple juice and lime. Adjust sweetness to the style of rum.",
  ],
  "spiced rum": [
    "spiced-rum",
    "Vanilla · Baking spice",
    "Serve long with cola or ginger beer and a lime wedge.",
  ],
  "rye whiskey": [
    "rye-whiskey",
    "Pepper · Grain",
    "Pair with sweet vermouth and bitters for a spicy Manhattan.",
  ],
  whiskey: [
    "whiskey",
    "Grain · Oak",
    "Try a Whiskey Sour with fresh lemon and simple syrup.",
  ],
  scotch: [
    "scotch",
    "Malt · Oak",
    "Lengthen with chilled soda or stir with sweet vermouth for a Rob Roy.",
  ],
  mezcal: [
    "mezcal",
    "Agave · Earthy",
    "Use in a Margarita variation or pair with grapefruit and lime.",
  ],
  cognac: [
    "cognac",
    "Grape · Oak",
    "Shake with orange liqueur and lemon for a Sidecar.",
  ],
  brandy: [
    "brandy",
    "Fruit · Warm spice",
    "Add a splash to a punch or shake with citrus and orange liqueur.",
  ],
  cachaca: [
    "cachaca",
    "Grassy · Cane",
    "Muddle lime with sugar and add cachaça and ice for a Caipirinha.",
  ],
  pisco: [
    "pisco",
    "Grape · Floral",
    "Shake with lime and simple syrup for a bright Pisco Sour.",
  ],
  cointreau: [
    "cointreau",
    "Orange zest · Dry",
    "Pair this orange liqueur with tequila and lime or cognac and lemon.",
  ],
  "coffee liqueur": [
    "coffee-liqueur",
    "Roasted · Sweet",
    "Stir with vodka over ice for a Black Russian.",
  ],
  "cherry liqueur": [
    "cherry-liqueur",
    "Stone fruit · Rich",
    "Add a small measure to a Negroni for extra fruit and sweetness.",
  ],
  limoncello: [
    "limoncello",
    "Lemon peel · Sweet",
    "Top with chilled sparkling wine and soda for a lemon spritz.",
  ],
  "elderflower liqueur": [
    "st-germain",
    "Floral · Delicate",
    "Mix with sparkling wine, soda and mint for a Hugo Spritz.",
  ],
  amaretto: [
    "amaretto",
    "Almond · Sweet",
    "Balance this nutty liqueur with lemon juice for an Amaretto Sour.",
  ],
  "maraschino liqueur": [
    "maraschino-liqueur",
    "Cherry · Almond",
    "A small pour gives an Aviation its distinctive stone-fruit note.",
  ],
  baileys: [
    "baileys-irish-cream",
    "Cream · Cocoa",
    "Pair with coffee or pour over ice. Keep citrus separate to avoid curdling.",
  ],
  chartreuse: [
    "green-chartreuse",
    "Herbal · Aromatic",
    "Green Chartreuse pairs with gin, lime and maraschino in a Last Word.",
  ],
  "dry vermouth": [
    "dry-vermouth",
    "Herbal · Dry",
    "Stir a little into chilled gin or vodka for a Martini.",
  ],
  champagne: [
    "champagne",
    "Dry · Sparkling",
    "Top gin, lemon and sugar with chilled Champagne for a French 75.",
  ],
  "sparkling wine": [
    "champagne",
    "Crisp · Bubbly",
    "Pour gently over a fruit purée or add to a spritz just before serving.",
  ],
  "red wine": [
    "red-wine",
    "Fruit · Tannin",
    "Float a little over a Whiskey Sour for a New York Sour.",
  ],
  "white wine": [
    "white-wine",
    "Fruit · Acidity",
    "Chill and top with soda and a lemon twist for a wine spritzer.",
  ],
  "ginger ale": [
    "ginger-ale",
    "Ginger · Sweet",
    "Use as a mild, fizzy mixer for whiskey or rum.",
  ],
  lemonade: [
    "lemonade",
    "Lemon · Sweet",
    "Add mint and plenty of ice for a citrus cooler.",
  ],
  "cream of coconut": [
    "cream-of-coconut",
    "Coconut · Creamy",
    "Blend this sweetened coconut cream with pineapple and rum for a Piña Colada.",
  ],
  "lime juice": [
    "lime-juice",
    "Tart · Fresh",
    "Shake with rum and simple syrup for a Daiquiri.",
  ],
  "lemon juice": [
    "lemon-juice",
    "Sharp · Citrusy",
    "Adds acidity to sours and a fresh lift to a Tom Collins.",
  ],
  "grapefruit juice": [
    "grapefruit-juice",
    "Bitter · Tart",
    "Pair with tequila, lime and soda for a fresh Paloma.",
  ],
  "cranberry juice": [
    "cranberry-juice",
    "Tart · Fruity",
    "Use a splash in a Cosmopolitan for acidity and a pink hue.",
  ],
  "pineapple juice": [
    "pineapple-juice",
    "Tropical · Sweet",
    "Shake hard with rum and ice for a frothy tropical drink.",
  ],
  "tomato juice": [
    "tomato-juice",
    "Savory · Rich",
    "Season with pepper, Worcestershire sauce and lemon in a Bloody Mary.",
  ],
  "apple juice": [
    "apple-juice",
    "Orchard fruit · Sweet",
    "Pair with ginger and bourbon, then brighten with a little lemon.",
  ],
  "passion fruit juice": [
    "passion-fruit-juice",
    "Tropical · Tangy",
    "Shake with rum and lime or lengthen with sparkling water.",
  ],
  grenadine: [
    "grenadine",
    "Pomegranate · Sweet",
    "Let a splash sink through orange juice in a Tequila Sunrise.",
  ],
  "agave syrup": [
    "agave-syrup",
    "Sweet · Rounded",
    "Stir a little into lime juice before adding tequila for a Tommy’s Margarita.",
  ],
  "honey syrup": [
    "honey-syrup",
    "Floral · Sweet",
    "Pair with gin and fresh lemon in a Bee’s Knees.",
  ],
  "maple syrup": [
    "maple-syrup",
    "Maple · Caramel",
    "Use a small spoonful in place of sugar in a bourbon Old Fashioned.",
  ],
  basil: [
    "basil",
    "Peppery · Green",
    "Gently muddle with lemon and gin for a Basil Smash.",
  ],
  olives: [
    "olives",
    "Briny · Savory",
    "Thread onto a pick for a Martini. Save the brine for a Dirty Martini.",
  ],
  cucumber: [
    "cucumber",
    "Cool · Crisp",
    "Add a thin ribbon to a gin and tonic or muddle into a cooler.",
  ],
  "coffee beans": [
    "coffee",
    "Roasted · Aromatic",
    "Float three coffee beans on the foam of an Espresso Martini.",
  ],
  celery: [
    "celery",
    "Green · Savory",
    "Use a crisp stalk as the garnish and stirrer in a Bloody Mary.",
  ],
  pineapple: [
    "pineapple",
    "Tropical · Juicy",
    "Cut a small wedge for a Piña Colada or muddle fresh chunks with rum.",
  ],
  rosemary: [
    "rosemary",
    "Pine · Herbal",
    "Lightly press a sprig between your palms to release its aroma before garnishing.",
  ],
  salt: [
    "salt",
    "Saline · Savory",
    "Moisten half the rim with lime and dip it into a thin layer of salt.",
  ],
  "orange bitters": [
    "orange-bitters",
    "Orange peel · Spice",
    "A dash adds citrus aroma to a Martini without adding juice.",
  ],
  "worcestershire sauce": [
    "worcestershire-sauce",
    "Savory · Tangy",
    "Season a Bloody Mary a few drops at a time.",
  ],
  vanilla: [
    "vanilla",
    "Fragrant · Warm",
    "Use just a few drops of extract or infuse a pod in syrup.",
  ],
  "green olive brine": [
    "olive-brine",
    "Saline · Savory",
    "Add a splash to a Martini, then taste before adding more.",
  ],
  "red olive brine": [
    "olive-brine",
    "Saline · Savory",
    "A small measure gives a Martini a savory finish.",
  ],
  "crushed ice": [
    "ice",
    "Chilled · Diluting",
    "Pack tightly in a julep cup and refresh the mound just before serving.",
  ],
};

// Full product names and declared aliases only. No substring match between editions.
const branded = [
  [
    "hendricks",
    "gin",
    "Hendrick's|Hendrick's Original|Hendrick's Original Gin|Hendrick's Gin Original|Hendrick's Scottish Gin|Hendrick's London Dry Gin",
    "Cucumber · Rose",
    "Rose and cucumber soften the juniper. Serve with tonic and a thin ribbon of cucumber.",
  ],
  [
    "bombay-sapphire",
    "gin",
    "Bombay Sapphire|Bombay Sapphire London Dry",
    "Citrus · Spice",
  ],
  ["tanqueray", "gin", "Tanqueray|Tanqueray London Dry", "Juniper · Citrus"],
  ["beefeater", "gin", "Beefeater|Beefeater London Dry"],
  ["gordons", "gin", "Gordon's|Gordon's London Dry"],
  ["the-botanist", "gin", "The Botanist|The Botanist Islay Dry"],
  ["roku", "gin", "Roku|Roku Japanese"],
  ["gin", "gin", "Plymouth|Plymouth English"],
  ["absolut-vodka", "vodka", "Absolut|Absolut Original"],
  ["grey-goose", "vodka", "Grey Goose"],
  ["ketel-one", "vodka", "Ketel One"],
  ["belvedere", "vodka", "Belvedere"],
  ["vodka", "vodka", "Smirnoff|Smirnoff No 21|Smirnoff Red"],
  ["patron-silver", "tequila", "Patrón Silver|Patrón Tequila Silver"],
  ["jose-cuervo", "tequila", "Jose Cuervo Especial Gold"],
  [
    "bacardi",
    "white rum",
    "Bacardi|Bacardi Superior|Bacardi Carta Blanca|Bacardi White",
  ],
  [
    "havana-club",
    "white rum",
    "Havana Club 3|Havana Club 3 Años|Havana Club 3 Year Old",
  ],
  [
    "captain-morgan",
    "spiced rum",
    "Captain Morgan|Captain Morgan Spiced|Captain Morgan Original Spiced Gold",
  ],
  [
    "malibu",
    "rum",
    "Malibu|Malibu Coconut",
    "Coconut · Sweet",
    "Pair with pineapple juice and fresh lime for a tropical highball.",
  ],
  ["irish-whiskey", "whiskey", "Jameson|Jameson Irish"],
  [
    "jack-daniels",
    "whiskey",
    "Jack Daniel's|Jack Daniel's Old No 7|Jack Daniels Tennessee|Jack Daniel's Old No 7 Tennessee|Jack Daniel’s Old No 7 Tennessee Sour Mash|Jack Daniel's Old No 7 Brand Tennessee Sour Mash|Jack Daniel's Old No 7 Black Label|Jack Daniel's Tennessee Sour Mash",
  ],
  [
    "johnnie-walker-black",
    "scotch",
    "Johnnie Walker Black|Johnnie Walker Black Label",
  ],
  ["glenfiddich-12", "scotch", "Glenfiddich 12|Glenfiddich 12 Year Old"],
  ["makers-mark", "bourbon", "Maker's Mark"],
  ["woodford-reserve", "bourbon", "Woodford Reserve"],
  ["hennessy-vs", "cognac", "Hennessy VS|Hennessy Very Special"],
  ["martini-rosso", "sweet vermouth", "Martini Rosso|Martini & Rossi Rosso"],
  [
    "dry-vermouth",
    "dry vermouth",
    "Martini Extra Dry|Martini & Rossi Extra Dry",
  ],
  ["st-germain", "elderflower liqueur", "St Germain|St Germain Elderflower"],
  ["grand-marnier", "triple sec", "Grand Marnier|Grand Marnier Cordon Rouge"],
  ["amaretto", "amaretto", "Disaronno|Disaronno Originale"],
  [
    "baileys-irish-cream",
    "baileys",
    "Baileys|Baileys Irish Cream|Baileys Original Irish Cream",
  ],
  [
    "moet-chandon",
    "champagne",
    "Moët & Chandon Impérial Brut|Moët Chandon Impérial|Moët Chandon Brut Impérial",
  ],
  [
    "veuve-clicquot",
    "champagne",
    "Veuve Clicquot Brut|Veuve Clicquot Yellow Label",
  ],
  ["cola", "cola", "Coca Cola|Coca Cola Original|Coke"],
  [
    "angostura-bitters",
    "angostura bitters",
    "Angostura|Angostura Aromatic Bitters",
  ],
  ["kahlua", "kahlua", "Kahlúa|Kahlúa Original|Kahlúa Coffee Liqueur"],
  ["campari", "campari", "Campari|Campari Bitter"],
  ["aperol", "aperol", "Aperol|Aperol Aperitivo"],
  ["cointreau", "cointreau", "Cointreau|Cointreau Triple Sec"],
];
const compact = (s) =>
  normalize(s || "")
    .replace(/\bdistilled (?=(?:london )?dry gin\b)/g, "")
    .replace(/\s*\b\d+(?:\s+\d+)?\s*(?:ml|cl|l|fl oz|oz|litres?|liters?)$/, "")
    .replace(/\bwhisky\b/g, "whiskey")
    .replaceAll(" ", "");
const brands = new Map();
for (const [file, base, aliases, flavor, tip] of [...branded, ...labels]) {
  const [, profile, uses] = classic[base];
  for (const alias of aliases.split("|")) {
    for (const title of [alias, alias + " " + base, base + " " + alias]) {
      brands.set(compact(title), {
        file,
        base,
        profile: flavor || profile,
        tip: tip || uses,
      });
    }
  }
}
const typeFamilies = [
  [
    "gin",
    "old tom gin",
    "london dry gin",
    "cape fynbos gin",
    "cruxland gin",
    "blind tiger green gin",
  ],
  [
    "rum",
    "white rum",
    "spiced rum",
    "dark rum",
    "aged rum",
    "rhum agricole",
    "aged rhum agricole",
  ],
  ["rum punch", "passion fruit rum punch", "punch", "rhum punch"],
  ["tequila", "cristalino tequila", "tequila cristalino"],
  [
    "vermouth",
    "bianco vermouth",
    "dry vermouth",
    "sweet vermouth",
    "noilly prat vermouth",
  ],
  ["pandan liqueur", "liqueur", "pandan"],
  ["black raspberry liqueur", "raspberry liqueur", "liqueur", "chambord"],
  [
    "whiskey",
    "scotch",
    "bourbon",
    "rye whiskey",
    "irish whiskey",
    "tennessee whiskey",
    "canadian whiskey",
  ],
  ["champagne", "sparkling wine"],
  ["coffee liqueur", "kahlua"],
  ["triple sec", "cointreau", "orange liqueur"],
  ["bitters", "angostura bitters"],
  ["bitters", "orange bitters"],
  ["bitters", "peychaud s bitters"],
  ["cocktail foamer", "foamer", "foaming agent", "cocktail foam"],
  [
    "liqueur",
    "baileys",
    "elderflower liqueur",
    "amaretto",
    "kahlua",
    "cointreau",
    "triple sec",
  ],
  ["aperitif", "aperitivo", "aperol", "campari"],
];
const styleAliases = new Map(
  Object.entries({
    chambord: "black raspberry liqueur",
    "raspberry liqueur": "black raspberry liqueur",
    "rhum vanille": "vanilla rum",
    "rhum arrange vanille": "vanilla rum",
    "rhum vieux": "aged rum",
    "rhum ambre": "aged rum",
    "rhum vieux agricole": "aged rhum agricole",
    "rhum agricole vieux": "aged rhum agricole",
    "agricole rum": "rhum agricole",
    "agricole rhum": "rhum agricole",
    rhum: "rum",
    "rhum epice": "spiced rum",
    "canadian whisky": "canadian whiskey",
    "tennessee sour mash whiskey": "tennessee whiskey",
    "tennessee whisky": "tennessee whiskey",
    "cane sugar syrup": "simple syrup",
    "cane syrup": "simple syrup",
    "natural sweet wine": "dessert wine",
    "sweet wine": "dessert wine",
    "rye whisky": "rye whiskey",
    "tequila cristalino": "cristalino tequila",
    "liqueur de pandan": "pandan liqueur",
    "egg nog": "eggnog",
    "sirop de groseille pays": "hibiscus syrup",
    "sirop d hibiscus": "hibiscus syrup",
    "sirop de gwozey peyi": "hibiscus syrup",
    "rose wine": "rose",
    "orgeat syrup": "orgeat",
    "tabasco sauce": "tabasco",
    strawberries: "strawberry",
    absinth: "absinthe",
  }),
);
const styleOf = (name) =>
  styleAliases.get(normalize(name)) || ingredientKey(name);
function local(file, profile, tip, exact, product = false) {
  const link = products[file];
  return {
    src: "/cocktail-assets/ingredients/" + file + ".webp",
    credit: link ? "Mr Liquor" : "TheCocktailDB",
    source: link
      ? "https://mrliquor.com.au/products/" + link
      : "https://www.thecocktaildb.com/",
    paper: !!link,
    ...photoCredits[file],
    profile,
    tip,
    exact,
    product,
  };
}
function matchesStyle(base, key, name, label) {
  // Recipe matching folds blanco and reposado into "tequila". A product
  // image must also agree with the edition written on the bottle.
  if (base === "tequila" && normalize(name) !== "tequila") {
    const edition = (s) =>
      normalize(s).replace(/\b(silver|plata)\b/g, "blanco");
    const style = edition(name)
      .replace(/\btequila\b/g, "")
      .trim();
    const stated = edition(label).match(
      /\b(extra anejo|anejo|reposado|blanco|cristalino|gold)\b/,
    );
    return !!stated && stated[0] === style;
  }
  return (
    key === base ||
    typeFamilies.some((f) => f.includes(key) && f.includes(base))
  );
}

export function guideFor({ name = "", label = "" }) {
  const key = styleOf(name);
  const maker = compact(label),
    type = compact(name);
  const sameName = !maker || !type || maker === type;
  // A scan may split the maker and edition between the two fields.
  // Check the full identity first (e.g. Angostura + Orange bitters).
  const combined =
    !sameName && (brands.get(maker + type) || brands.get(type + maker));
  const found = combined || brands.get(maker || type);
  if (
    found &&
    (combined || sameName || matchesStyle(found.base, key, name, label))
  ) {
    return local(found.file, found.profile, found.tip, true, true);
  }
  // A free-form scan may put both brand and style in the ingredient field.
  // Preserve the flavor guide without marking a partial product name as matched.
  const match = recognize(name);
  const inferred = match && styleOf(match.name);
  const direct = Object.hasOwn(classic, key);
  const style = direct ? key : inferred;
  if (!style || !Object.hasOwn(classic, style)) return null;
  const [file, profile, tip] = classic[style];
  const exact =
    direct &&
    !!name &&
    sameName &&
    (!match?.label ||
      compact(name) === compact(key) ||
      styleAliases.has(normalize(name)));
  return local(file, profile, tip, exact);
}

export function lookupNeeded(item) {
  if (item.kind !== "ingredient" || guideFor(item)?.exact) return false;
  return (
    !item.research ||
    (!item.research.thumbnail && !["scan", "clean"].includes(item.photoMode))
  );
}
export function searchTerm({ name, label = "" }) {
  const brand = label.trim(),
    type = name.trim();
  if (!brand) return type;
  const contains = (a, b) =>
    (" " + normalize(a) + " ").includes(" " + normalize(b) + " ");
  // Don't append parts of the style already present in a longer label.
  const terms = new Set(normalize(brand).split(" "));
  if (
    !type ||
    contains(brand, type) ||
    compact(brand).endsWith(compact(type)) ||
    normalize(type)
      .split(" ")
      .every((term) => terms.has(term))
  )
    return brand;
  return contains(type, brand) ? type : brand + " " + type;
}
