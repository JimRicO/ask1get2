// Parse the stock side. Never relax a named or more specific recipe requirement.
const blocked =
  /\b(liqueur|liqueurs|licor|cordial|cream|creme|syrup|sirop|jarabe|bitters|extract|flavouring|essence|beer|wine|vermouth|cocktail|sloe|alcohol free|non alcoholic|zero proof|sans alcool|sin alcohol|alcoholless|0 0)\b/;
const syrups =
  /\b(syrup|sirop|jarabe|extract|bitters|cream|creme de coco|soda|juice|leaf|leaves|paste|tea)\b/;
export function isPandan(text) {
  return (
    /\bpandan\b/.test(text) &&
    /\b(liqueur|licor|bandoeng|liqueurs)\b/.test(text) &&
    !syrups.test(text)
  );
}
export function spiritStyle(text) {
  if (blocked.test(text)) return "";
  if (/\b(rhum|ron|rum)\b/.test(text)) {
    const agricole = /\b(agricole|agricola)\b/.test(text);
    if (/\b(blanc|blanco|blanca|white|silver|light|plata)\b/.test(text))
      return agricole ? "White rhum agricole" : "White rum";
    if (/\b(spiced|epice|especiado)\b/.test(text)) return "Spiced rum";
    if (/\b(dark|blackstrap|brun|oscuro|negro)\b/.test(text)) return "Dark rum";
    if (
      /\b(aged|vieux|viejo|vieilli|anejo|reserva|extra vieux|xo|vsop|hors d age|anos|ans|years)\b/.test(
        text,
      )
    )
      return agricole ? "Aged rhum agricole" : "Aged rum";
    return agricole ? "Rhum agricole" : "Rum";
  }
  if (/\b(whisky|whiskey|bourbon)\b/.test(text)) {
    if (/\b(rye|seigle|centeno)\b/.test(text)) return "Rye whiskey";
    if (/\bbourbon\b/.test(text)) return "Bourbon";
    if (/\b(scotch|ecossais|escoces)\b/.test(text)) return "Scotch";
    if (/\b(irish|irlandais|irlandes)\b/.test(text)) return "Irish whiskey";
    if (/\b(canadian|canadien|canadiense)\b/.test(text))
      return "Canadian whisky";
    return "Whiskey";
  }
  if (/\b(gin|ginebra)\b/.test(text))
    return /\blondon dry\b/.test(text)
      ? "London dry gin"
      : /\bdry\b/.test(text)
        ? "Dry gin"
        : "Gin";
  for (const [pattern, name] of [
    [/\b(vodka|wodka)\b/, "Vodka"],
    [/\btequila\b/, "Tequila"],
    [/\b(mezcal|mescal)\b/, "Mezcal"],
    [/\bcognac\b/, "Cognac"],
    [/\b(brandy|armagnac)\b/, "Brandy"],
    [/\bpisco\b/, "Pisco"],
    [/\bcachaca\b/, "Cachaça"],
    [/\babsinthe\b/, "Absinthe"],
  ])
    if (pattern.test(text)) return name;
  return "";
}
export function mayBeSpirit(item, name, label) {
  return (
    ![
      "Liqueurs",
      "Syrups",
      "Mixers",
      "Juices",
      "Wine & vermouth",
      "Garnishes",
      "Bitters & extras",
    ].includes(item.category) && !blocked.test(name + " " + label)
  );
}
export function searchTerms(str) {
  return str
    .replace(/\b(rhum|ron)\b/g, "rum")
    .replace(/\b(anejo|vieux|vieilli|viejo)\b/g, "aged")
    .replace(/\b(blanc|blanco)\b/g, "white")
    .replace(/\bwhisky\b/g, "whiskey")
    .replace(/\b(ginebra)\b/g, "gin")
    .replace(/\b(licor|liqueurs)\b/g, "liqueur")
    .replace(/\b(and|n)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export const relatedName = (query) =>
  /^(black|dark) stormy$/.test(searchTerms(query)) ? "Dark & Stormy" : "";
