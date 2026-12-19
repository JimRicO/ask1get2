import { normalize } from "./recipes.js";
import { esc, icon } from "./format.js";
import { assess } from "./bar.js";

// Estimate the dominant characteristics from the actual formula. We don't
// imply a precise sugar concentration or ABV for unknown bottles.
export function tasteOf(rec) {
  const names = normalize(rec.ingredients.map((i) => i[0]).join(" "));
  const text = names + " " + normalize([rec.base, ...rec.flavors].join(" "));
  const sour = /lime|lemon|grapefruit|citron|citrus|sour|yuzu|verjus/.test(
    text,
  );
  const bitter =
    /campari|aperol|bitter|amaro|aperitivo|fernet|gentian|tonic/.test(text);
  const bubbles = names.match(
    /soda water|soda|tonic water|tonic|ginger beer|sparkling wine|prosecco|champagne|cola|ginger ale/,
  )?.[0];
  const fizzy = !!bubbles || /sparkling|bubbly/.test(text);
  const citrus = names.match(/lime|lemon|grapefruit|yuzu/)?.[0];
  const roast = /coffee|espresso|cacao|chocolate|kahlua/.test(text);
  const rich = /cream|coconut|creamy|dairy|amarula|baileys|orgeat/.test(text);
  const sweet =
    /sweet|syrup|sugar|honey|liqueur|coconut|orgeat|grenadine|pineapple|mango|passion fruit|liqueurs/.test(
      text,
    ) || rich;
  const strong =
    /rye|whisk|scotch|rum|rhum|cognac|bourbon|brandy|bold|mezcal|tequila|spirit forward/.test(
      text,
    );
  const tropical =
    /pandan|mango|pineapple|coconut|passion fruit|banana|lychee|litchi|tropical/.test(
      text,
    );
  const herbal =
    /\bgin\b|mint|basil|herb|absinthe|chartreuse|cucumber|vermouth|rosemary/.test(
      text,
    );
  const spice = /ginger|chili|chilli|jalapeno|spice|spicy|tabasco/.test(text);
  const weight =
    rich || roast || (strong && !fizzy && !sour)
      ? 3
      : strong || bitter || sweet
        ? 2
        : 1;
  return {
    sour,
    bitter,
    fizzy,
    bubbles,
    citrus,
    roast,
    rich,
    sweet,
    strong,
    tropical,
    herbal,
    spice,
    weight,
  };
}

const courses = [
  [
    "Spicy",
    /\b(spicy|spiced|epice|piment|chilli|chili|jalapeno|thai|taco[s]?|hot wings|szechuan|curry|kimchi|gochujang|harissa|picante|diavola|sichuan)\b/,
    "Coconut curry with Thai basil",
    2,
    {
      sweet: 4,
      tropical: 4,
      fizzy: 2,
      sour: 1,
      spice: -4,
      bitter: -3,
      strong: -2,
    },
  ],
  [
    "Dessert",
    /\b(cake|chocolat[e]?|cocoa|cacao|mousse|gelato|ice cream|tart|tarte|tiramisu|brownie|creme brulee|pudding|dessert|affogato|sorbet)\b/,
    "Dark chocolate tart with sea salt",
    3,
    { roast: 7, sweet: 4, rich: 4, strong: 1, sour: -4, herbal: -2 },
  ],
  [
    "Grilled",
    /\b(beef|boeuf|burger[s]?|brisket|steak|bavette|bbq|barbecue|grill(ed)?|lamb|pork|agneau|asado|duck|canard|ribs|smoked|ribeye|roast|porc|short rib|entrecote)\b/,
    "Charred steak with black pepper",
    3,
    { strong: 5, spice: 2, bitter: 2, sour: 1, roast: -2, rich: -3 },
  ],
  [
    "Seafood",
    /\b(seafood|oyster[s]?|huitre[s]?|fish|scallop[s]?|prawn[s]?|shrimp|crevettes?|clam[s]?|mussel[s]?|salmon|saumon|tuna|crab|lobster|homard|sushi|sashimi|ceviche|crudo|poke|tartare|cod|bass|poisson|thon|trout|snapper)\b/,
    "Seared scallops with lemon",
    1,
    {
      sour: 4,
      fizzy: 3,
      herbal: 2,
      rich: -4,
      strong: -1,
      roast: -6,
      bitter: -1,
    },
  ],
  [
    "Crisp & fried",
    /\b(fried|fries|frites|fritters?|crispy|tempura|calamari|schnitzel|katsu|croquettes?|chips|fish and chips)\b/,
    "Crispy calamari with aioli",
    2,
    { fizzy: 5, sour: 4, bitter: 1, rich: -4, roast: -4 },
  ],
  [
    "Savory",
    /\b(salumi|ham|olives?|charcuterie|salami|prosciutto|chorizo|tomato|tomate|pizza|pasta|spaghetti|risotto|cheese|fromage|burrata|parmesan|salty|savory|savoury|parmesan|carbonara)\b/,
    "Prosciutto and aged Parmesan",
    2,
    { bitter: 5, fizzy: 3, herbal: 2, roast: -5, rich: -3 },
  ],
  [
    "Fresh",
    /\b(chicken|poulet|greens|salad|salade|vegan|vegetables?|asparagus|avocado|courgette|basil|fresh|legumes|vegetarian|tofu|mushrooms?|light|herbs?)\b/,
    "Herb salad with shaved fennel",
    1,
    { herbal: 4, sour: 3, fizzy: 2, rich: -3, roast: -4, strong: -1 },
  ],
  [
    "Fragrant",
    /\b(satay|coconut|lemongrass|asian|ginger|lime|thai|pandan|noodles|sesame|dumplings?|ramen|tropical|fragrant)\b/,
    "Chicken satay with lime and peanuts",
    2,
    { tropical: 5, spice: 2, sour: 3, sweet: 2, roast: -5 },
  ],
  [
    "Balanced",
    null,
    "Roast chicken with herbs",
    2,
    { sour: 2, fizzy: 2, herbal: 1, roast: -2, rich: -1 },
  ],
];
const reason = {
  sour: "Acidity brightens each bite",
  bitter: "Bitterness balances salt and fat",
  fizzy: "Bubbles refresh the palate",
  roast: "Roasted notes echo toasted and chocolate flavors",
  rich: "A creamy texture mirrors the richness of the dish",
  sweet: "Sweetness softens the edges of spice",
  strong: "A pronounced spirit stands up to a deep sear",
  tropical: "Tropical aromatics complement fragrant seasoning",
  herbal: "Botanical notes pick up fresh herbs",
  spice: "Spice echoes the char and seasoning",
};
function fit(notes, [label, , , weight, targets]) {
  const positives = Object.entries(targets)
    .filter(([k, v]) => notes[k] && v > 0)
    .sort((a, b) => b[1] - a[1]);
  const score =
    Object.entries(targets).reduce((n, [k, v]) => n + (notes[k] ? v : 0), 0) -
    Math.abs(weight - notes.weight) * 2;
  const key = positives[0]?.[0];
  let why = reason[key] || "Match the intensity of the drink to the dish";
  if (key === "fizzy" && notes.bubbles)
    why = "Bubbles from " + notes.bubbles + " refresh the palate between bites";
  if (key === "sour" && notes.citrus)
    why = "The acidity of " + notes.citrus + " brightens the dish";
  if (key === "strong" && label === "Dessert")
    why = "A spirit-forward drink balances the richness of chocolate";
  if (key === "sweet" && label === "Dessert")
    why = "Sweetness helps the drink hold its own beside dessert";
  if (key === "sweet" && label === "Fragrant")
    why = "A little sweetness balances savory seasoning";
  return { score, why: why + "." };
}
export function foodFor(rec) {
  const notes = tasteOf(rec);
  return courses
    .slice(0, -1)
    .map((c) => ({ dish: c[2], ...fit(notes, c) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
export function drinksFor(dish, recipes, stock, onlyReady = false) {
  const keys = courses.filter((c) => c[1]?.test(normalize(dish)));
  if (!keys.length) keys.push(courses.at(-1));
  const choices = [];
  for (const rec of recipes) {
    if (rec.menuOnly || !rec.ingredients.length) continue;
    const m = assess(rec, stock);
    if (m.incomplete || (onlyReady && !m.ready)) continue;
    const notes = tasteOf(rec);
    const fits = keys
      .map((c) => fit(notes, c))
      .sort((a, b) => b.score - a.score);
    const taste = fits.reduce((n, r) => n + r.score, 0) / fits.length;
    const score =
      taste +
      (m.ready ? 4 : Math.min(2, (2 * m.have) / m.total)) -
      Math.min(3, m.missing.length) * 0.25;
    choices.push({ rec, stock: m, score, why: fits[0].why });
  }
  return {
    styles: keys.map((c) => c[0]),
    generic: keys[0] === courses.at(-1),
    choices: choices
      .sort(
        (a, b) =>
          b.score - a.score || a.stock.missing.length - b.stock.missing.length,
      )
      .slice(0, 3),
  };
}
export function foodMarkup(rec) {
  return `<details class="food-suggestions"><summary>${icon("plate")}Food pairings${icon("down")}</summary>
   ${foodFor(rec)
     .map((r) => `<p><b>${esc(r.dish)}</b><small>${esc(r.why)}</small></p>`)
     .join("")}</details>`;
}
export function pairDialog(
  editor,
  { recipes, stock, openRecipe, scan, dishes = [] },
) {
  editor.innerHTML = `<form id="entry-form" class="food-form">
    <div class="form-title"><h2 id="formTitle">Food pairings</h2>
       <button type="button" class="circle close" aria-label="Close pairings">${icon("close")}</button></div>
    <div class="form-content">
      <label class="field">What’s on the table?<textarea name="dish" rows="3" placeholder="Grilled steak, pepper sauce…">${esc(dishes.join("\n"))}</textarea></label>
      <p class="helper">One dish per line. Include the sauce, seasoning and cooking method for a closer match.</p>
      <div class="tool-row"><button type="submit" class="primary">${icon("plate")}Find pairings</button>
      <button type="button" id="food-scan" class="text-icon">${icon("camera")}Scan food menu</button></div>
      <label class="check-row"><input type="checkbox" name="ready"> Only drinks I can make now</label>
      <div class="pair-results" aria-live="polite"></div>
    </div></form>`;
  const form = editor.querySelector("form"),
    out = form.querySelector(".pair-results"),
    field = form.elements.dish;
  form.querySelector(".close").onclick = () => editor.close();
  form.querySelector("#food-scan").onclick = scan;
  editor.onclose = null;
  editor.oncancel = null;
  if (!editor.open) editor.showModal();
  editor.scrollTop = 0;
  function display() {
    const list = field.value
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!list.length) {
      out.textContent = "Enter a dish or scan the food menu.";
      field.focus();
      return;
    }
    const results = [];
    out.innerHTML = list
      .map((dish) => {
        const { styles, generic, choices } = drinksFor(
          dish,
          recipes,
          stock,
          form.elements.ready.checked,
        );
        return `<section><h3>${esc(dish)}</h3><small>${generic ? "General suggestions · add a flavor or cooking style to refine" : esc(styles.join(" · "))}</small>
      ${
        choices
          .map(
            ({
              rec,
              stock: m,
              why,
            }) => `<button type="button" data-pair="${results.push(rec) - 1}"><b>${esc(rec.name)}${icon("next")}</b>
        <span>${esc(why)}</span><small class="${m.ready ? "available" : ""}">${m.ready ? "Ready to mix" : esc("Missing " + m.missing.join(", "))}</small></button>`,
          )
          .join("") ||
        "<p>No ready drinks. Clear the stock filter to see alternatives.</p>"
      }</section>`;
      })
      .join("");
    out.onclick = (e) => {
      const b = e.target.closest("[data-pair]");
      if (b) {
        editor.close();
        openRecipe(results[Number(b.dataset.pair)]);
      }
    };
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    display();
  };
  form.elements.ready.onchange = display;
  if (dishes.length) display();
  else field.focus();
}
