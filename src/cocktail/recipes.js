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
    ].join(" "),
  );
  return normalize(query)
    .split(" ")
    .every((word) => source.includes(word));
}
