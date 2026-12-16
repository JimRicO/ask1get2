import { esc, icon } from "./format.js";
import { normalize, measure } from "./recipes.js";
import { books, lessons, classics, related } from "./reference.js";

export const libraryPages = {
  library: "Fundamentals",
  books: "Books",
  classics: "Classics",
};
const byId = (id) => classics.find((r) => r.id === id);
const source = (label, url) =>
  `<a class="book-source" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
const openButton = (rec, label = rec.name) =>
  `<button class="chip" type="button" data-open="${esc(rec.id)}">${esc(label)}${icon("next")}</button>`;
const drinks = (ids) =>
  `<div class="read-drinks">${ids.map((id) => openButton(byId(id))).join("")}</div>`;
const hasWords = (needle, entry) => {
  const haystack = normalize(
    [...Object.values(entry), ...entry.drinks.map((id) => byId(id).name)].join(
      " ",
    ),
  );
  return normalize(needle)
    .split(" ")
    .every((w) => haystack.includes(w));
};
const comparisons = [
  [
    "Dry Martini",
    "Gin · vermouth",
    "Less vermouth gives gin more space. The Savoy shakes, while the IBA stirs.",
    [
      [306, "1930 · Savoy", "2:1", "Shake"],
      [201, "Today · IBA", "6:1", "Stir"],
    ],
  ],
  [
    "Aviation",
    "Gin · lemon · maraschino",
    "In 1916, two dashes of violet joined two of maraschino. Violet disappears in 1930. Today the IBA brings it back by the spoonful.",
    [
      [303, "1916 · Ensslin", "2:1", "Both accents in dashes"],
      [304, "1930 · Savoy", "2:1", "Maraschino in dashes"],
      [203, "Today · IBA", "3:1:1", "Violet by the spoon"],
    ],
  ],
  [
    "Sidecar",
    "Brandy · orange liqueur · lemon",
    "The Savoy names Cointreau. Today the IBA specifies cognac and uses more of it relative to the other two ingredients.",
    [
      [307, "1930 · Savoy", "2:1:1", "Brandy + Cointreau"],
      [204, "Today · IBA", "5:2:2", "Cognac + triple sec"],
    ],
  ],
];
function comparison(i, original) {
  const [name, legend, observation, recipes] = comparisons[i];
  const rows = recipes.slice();
  if (i === 0 && original && /martini/i.test(original.name)) {
    const gin = original.ingredients.find(([n]) => /gin/i.test(n));
    const wine = original.ingredients.find(([n]) => /vermouth|noilly/i.test(n));
    if (gin?.[1] && wine?.[1] && gin[2] === wine[2])
      rows.splice(1, 0, [
        original.id,
        "Cocktail OK",
        gin[1] + ":" + wine[1],
        "Original card",
      ]);
  }
  return `<section class="flight" aria-label="Compare recipes">
 <div class="flight-editorial"><div class="read-caption">${icon("star")} Then &amp; now</div>
 <h2>${esc(name)}</h2><p>${esc(observation)}</p>
 <div class="flight-choices" role="group" aria-label="Choose a comparison">${comparisons.map(([n], j) => `<button data-flight="${j}" aria-pressed="${i === j}">${n}</button>`).join("")}</div></div>
 <div class="ratio-side">
 <div class="ratio-key">${legend
   .split(" · ")
   .map((n, j) => `<span class="r${j}">${n}</span>`)
   .join("")}</div>
 ${rows
   .map(([id, title, ratio, method]) => {
     const values = ratio.split(":").map(Number);
     return `<button class="ratio-row" type="button" data-open="${id}" aria-label="Open ${esc(name)} · ${esc(title)}"><span class="ratio-name">${title}<small>${method}</small></span><span aria-hidden="true" class="meter">${values.map((v, j) => `<i class="r${j}" style="flex:${v}"></i>`).join("")}</span><strong>${esc(ratio)}</strong>${icon("next")}</button>`;
   })
   .join("")}
 <small>Measured pours only · Open a row for the full recipe.</small>
 </div></section>`;
}
export function partMeasures(recipe, amount, servings = 1) {
  return recipe.ingredients
    .map(([n, q, u = "part"]) => [
      n,
      u === "part" ? q * amount : q,
      u === "part" ? "ml" : u,
    ])
    .map(
      (ing) =>
        `<span>${esc(ing[0])} <b>${esc(measure(ing, servings))}</b></span>`,
    )
    .join("");
}
function practiceCalculator() {
  return `<div class="part-tool"><label>House Margarita · 1 part
 <select id="partSize">${[10, 15, 20, 25, 30].map((n) => `<option value="${n}" ${n === 20 ? "selected" : ""}>${n} ml</option>`).join("")}</select></label>
 <output id="partResult" for="partSize">${partMeasures(byId(103), 20)}</output></div>`;
}
const practice = (entry) =>
  `<p class="practice"><b>Try it</b> ${esc(entry.practice)}</p>${drinks(entry.drinks)}${source(entry.link, entry.url)}`;
function lessonsView(q, flight, original) {
  const found = lessons.filter((l) => hasWords(q, l));
  if (!found.length) return noResults;
  return `${!q ? comparison(flight, original) : ""}
 <h2 class="shelf-head">Behind the bar <span>${found.length} lessons</span></h2>
 <div class="read-grid">${found
   .map((l) => {
     const i = lessons.indexOf(l);
     return `<details class="lesson" ${q ? "open" : ""}><summary><em>0${i + 1}</em><span><small>${l.kicker}</small>${l.title}</span>${icon("down")}</summary>
 <div class="read-copy"><p>${l.body}</p>${i === 0 ? practiceCalculator() : ""}${practice(l)}</div></details>`;
   })
   .join("")}</div>`;
}
const noResults = `<p class="read-empty">No matches here. <button class="text-icon" data-action="reset">Clear search</button></p>`;
function booksView(q) {
  const found = books.filter((b) => hasWords(q, b));
  return !found.length
    ? noResults
    : `<div class="read-intro"><p>Follow a recipe through its editions. Open a book for a reading note, a tasting exercise and the source.</p></div>
 <div class="read-grid books">${found
   .map(
     (b) => `<details class="lesson book" ${q ? "open" : ""}><summary>
 <span class="binding" aria-hidden="true"><span>${icon("star")}</span>${b.year}</span>
 <span><small>${b.year} · ${esc(b.author)}</small>${esc(b.title)}<span class="chapter">${esc(b.chapter)}</span></span>${icon("down")}</summary>
 <div class="read-copy"><p>${esc(b.story)}</p>${practice(b)}</div></details>`,
   )
   .join("")}</div>`;
}
export function libraryMarkup(page, q, flight, original) {
  return `<div class="read-heading"><h1>Bar <i>library</i></h1><button class="text-icon" data-action="ideas">${icon("mix")}For you</button></div>
 <div class="tabs library-tabs" role="group" aria-label="Library sections">${Object.entries(
   libraryPages,
 )
   .map(
     ([key, t], i) =>
       `<button data-action="${key}" aria-pressed="${page === key}">${t} <span>${[lessons.length, books.length, classics.length][i]}</span></button>`,
   )
   .join("")}</div>
 ${
   page === "books"
     ? booksView(q)
     : page === "library"
       ? lessonsView(q, flight, original)
       : `<div class="read-intro"><p>Compare house pours, historical recipes and modern IBA measures. Each card links to its source.</p>${source("IBA collection", "https://iba-world.com/cocktails/")}</div>`
 }`;
}

export function connections(rec, getRec, variations) {
  const ids = rec.parent
    ? [rec.parent]
    : [
        ...new Set(related.filter((group) => group.includes(rec.id)).flat()),
      ].filter((id) => id !== rec.id);
  const others = ids.map(getRec).filter(Boolean);
  const fromBar = variations.filter((r) => r.parent === rec.id).slice(0, 3);
  const section = (label, recipes) =>
    recipes.length
      ? `<div class="connected"><b>${label}</b><div class="read-drinks">${recipes.map((r) => openButton(r, r.id === 2 ? r.name + " · Original" : r.name)).join("")}</div></div>`
      : "";
  return (
    section(rec.parent ? "Starting recipe" : "Compare recipes", others) +
    section("Variations you can make", fromBar)
  );
}

// A small, glass-specific illustration for reference drinks without a studio photo.
export function glassArt(rec) {
  const rocks = /rocks/i.test(rec.glass),
    long = /highball|flute/i.test(rec.glass),
    angular = /martini/i.test(rec.glass),
    flute = /flute/i.test(rec.glass);
  const stem = flute ? 118 : rocks || long ? 0 : 104;
  const [outline, liquid] = rocks
    ? ["M31 74H149L141 177H39Z", "M36 95H144L138 168H42Z"]
    : flute
      ? [
          "M63 13H117L112 88Q111 111 90 118Q69 111 68 88Z",
          "M67 32H113L109 86Q107 108 90 113Q73 108 71 86Z",
        ]
      : long
        ? ["M49 26H131L125 179H55Z", "M53 46H127L122 171H58Z"]
        : angular
          ? ["M16 29H164L90 104Z", "M35 45H145L90 100Z"]
          : [
              "M16 44H164Q156 97 90 104Q24 97 16 44Z",
              "M23 56H157Q142 98 90 100Q38 98 23 56Z",
            ];
  const lime = /lime|mint/i.test(rec.garnish),
    peel = /orange/i.test(rec.garnish);
  const garnish = /cherry/i.test(rec.garnish)
    ? `<path d="M98 55q0-25 23-33"/><circle cx="98" cy="55" r="10" fill="#b02d26"/>`
    : rec.garnish
      ? `<g transform="translate(${flute ? 98 : long ? 113 : 123} ${rocks ? 80 : long ? 32 : angular ? 30 : 43}) rotate(-24)"><path d="M-14-11Q-1 11 21-8Q9 17-14-3Z" fill="${lime ? "#92b358" : peel ? "#f08530" : "#f5ce58"}"/></g>`
      : "";
  return `<span class="line-drink illustration" aria-hidden="true"><svg viewBox="0 0 180 200" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="#f6e6d8" stroke-width="1.5">
 <ellipse cx="90" cy="183" rx="60" ry="4" opacity=".11" fill="#fff" stroke="none"/>
 ${stem ? `<path d="M88 ${stem}V161Q88 176 50 178H130Q92 176 92 161V${stem}" fill="#eee7"/>` : ""}
 <path d="${outline}" fill="#fff1"/><path d="${liquid}" fill="rgb(var(--tone))" fill-opacity=".86" stroke="#fff8"/>
 ${rocks ? '<g stroke="#fff9" fill="#fff3"><rect x="53" y="87" width="49" height="45" rx="7" transform="rotate(14 75 100)"/><rect x="88" y="105" width="37" height="41" rx="6" transform="rotate(-19 102 120)"/></g>' : long ? '<path d="M60 43L65 154" stroke-width="3" opacity=".5"/>' : angular ? '<path d="M35 38l55 60" stroke-width="3" opacity=".55"/>' : '<path d="M29 51Q39 84 73 92" stroke-width="4" opacity=".5"/>'}
 ${long || rec.id === 209 ? '<g fill="#fff9" stroke="none"><circle cx="94" cy="51" r="2"/><circle cx="102" cy="61" r="3"/><circle cx="83" cy="78" r="3"/><circle cx="94" cy="88" r="2"/></g>' : ""}
 ${garnish}</svg></span>`;
}
