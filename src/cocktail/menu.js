import { esc } from "./format.js";
import { normalize } from "./recipes.js";
import { menuCard } from "./contracts";

const priceRE =
  /(?:^|\s|\.{2,}|—|–|\|)([$€£¥₹]\s?\d{1,5}(?:[.,]\d{1,2})?|\d{1,5}(?:[.,]\d{1,2})?\s?(?:[$€£¥₹]|USD|EUR|GBP|CHF|ZAR)?)[ ]*$/i;
const category =
  /^(?:cocktails?|signature cocktails?|house (?:drinks|cocktails)|mocktails?|classics|drinks|food|menu|desserts?|starters?|mains?|appetizers?|entrees?|plates?|small plates|large plates|from the (?:grill|sea)|wine|sides|beer|plats|boissons|les cocktails)$/i;
export function readLines(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const splitLine = (line) => {
    const price = line.match(priceRE);
    const stripped = (price ? line.slice(0, price.index) : line)
      .replace(/[\s.·|~—–-]+$/g, "")
      .trim();
    const [title, ...rest] = stripped.split(/\s*[|–—]\s*|\s+-\s+|\s*:\s+/);
    return {
      title: title.trim(),
      price: price?.[1]?.trim() || "",
      listing: rest.join(" · "),
    };
  };
  const rows = [];
  const withPrices = lines.some((l) => priceRE.test(l));
  for (const text of lines) {
    const item = splitLine(text);
    if (!item.price && !item.listing && category.test(item.title)) continue;
    const prev = rows.at(-1);
    if (!item.title && item.price && prev) {
      prev.price = item.price;
      continue;
    }
    const details = /[,·•]|(?:\d+\s?(?:ml|oz|cl)\b)/i.test(text);
    if (
      prev &&
      !item.listing &&
      ((!item.price &&
        (details ||
          (withPrices &&
            !prev.listing &&
            !/^[A-Z '\u2019]+$/.test(item.title)))) ||
        (item.price && !prev.price && details))
    ) {
      prev.listing = [prev.listing, item.title].filter(Boolean).join(" ");
      if (item.price) prev.price = item.price;
    } else if (item.title) rows.push(item);
  }
  return rows;
}

export function menuRecord(menu) {
  return menuCard.parse({
    menuOnly: true,
    menu,
    name: menu.title,
    base: "Menu",
    ingredients: [],
    flavors: ["Menu"],
    description: "",
    method: "",
    glass: "",
    garnish: "",
  });
}
export const menuKey = (menu) =>
  [menu.venue, menu.location, menu.date, menu.title].map(normalize).join("|");
export function menuInfo(menu, reconstructed = false) {
  if (!menu) return "";
  return `<section class="menu-source">
    <div class="eyebrow">${reconstructed ? "Reconstruction · menu inspiration" : "Original menu listing"}</div>
    <b>${esc(menu.title)}${menu.price ? " · " + esc(menu.price) : ""}</b>
    ${menu.listing ? `<p>${esc(menu.listing)}</p>` : ""}
    <small>${esc([menu.venue, menu.location, menu.date].filter(Boolean).join(" · "))}</small>
    ${menu.url ? `<a href="${esc(menu.url)}" target="_blank" rel="noreferrer noopener">View source ↗</a>` : ""}
    ${reconstructed ? "<p>Measures and method below are a personal interpretation.</p>" : ""}
  </section>`;
}
export function localDate(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
