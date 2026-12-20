import { expect, test } from "bun:test";
import { options } from "./bar.js";
import { readFileSync } from "node:fs";
import {
  quickNames,
  guideFor,
  searchTerm,
  lookupNeeded,
} from "./ingredient-catalog.js";
import {
  pictureFor,
  createEnricher,
  createCutoutQueue,
  guidePanel,
  thumbnail,
} from "./ingredient-guide.js";
import { subject } from "./bottle-cutout.js";
import { ingredientData } from "./contracts";
import { matchProduct, findBottle } from "./bottle-search";

const bottle = (label = "", name = "Gin") => ({
  id: "b1",
  kind: "ingredient",
  category: "Spirits",
  name,
  label,
  inStock: true,
  revision: 1,
});
const sample = {
  title: "Tanqueray Flor de Sevilla Gin 700ml",
  url: "/products/tanqueray-flor-de-sevilla-gin-700ml?_pos=1",
  image:
    "https://cdn.shopify.com/s/files/1/0224/6554/4272/products/Tanqueray_Flor_de_Sevilla_Gin_700mL-1.jpg?v=1573617604",
};
const found = {
  summary: "A citrus-led gin.",
  sources: ["https://example.org/gin"],
  thumbnail: matchProduct([sample], "Tanqueray Flor de Sevilla Gin"),
};
const next = () => new Promise((resolve) => setTimeout(resolve, 2));

test("all Quick Add items immediately display a distinct local photo, profile and mixing tip", () => {
  expect(quickNames).toHaveLength(24);
  const paths = new Set();
  for (const name of quickNames) {
    const item = bottle("", name);
    const ref = guideFor(item);
    expect(ref.exact).toBe(true);
    expect(lookupNeeded(item)).toBe(false);
    expect(ref.profile.length).toBeGreaterThan(5);
    expect(ref.tip.length).toBeGreaterThan(20);
    expect(ref.src).toStartWith("/cocktail-assets/ingredients/");
    expect(guidePanel(item)).toContain(ref.src);
    expect(thumbnail(item)).toContain(ref.src);
    const file = readFileSync("public" + ref.src);
    expect(file.subarray(8, 12).toString()).toBe("WEBP");
    paths.add(ref.src);
  }
  expect(paths.size).toBe(24);
});
test("the original bottle replaces a type example, including existing bars, typographic quotes and label edits", () => {
  for (const label of [
    "Hendrick’s",
    "Hendrick's",
    "Hendricks",
    "HENDRICKS GIN",
    "Hendrick’s Original Gin 700ml",
  ]) {
    const ref = guideFor(bottle(label));
    expect(ref.src).toEndWith("/hendricks.webp");
    expect(ref.tip).toMatch(/cucumber/);
    expect(ref.exact).toBe(true);
  }
  expect(guideFor(bottle("Hendrick’s Orbium")).exact).toBe(false);
  expect(guideFor(bottle("Hendrick’s", "Vodka")).src).not.toContain(
    "hendricks",
  );
  expect(guideFor(bottle("Tanqueray")).src).toEndWith("/tanqueray.webp");
  expect(guideFor(bottle("", "Kahlua")).src).toEndWith("/kahlua.webp");
  expect(guideFor(bottle("", "Limes")).src).toEndWith("/lime.webp");
  expect(guideFor(bottle("", "Gin")).src).toEndWith("/gin.webp");
});
test("a preferred personal photo overrides a product, removal restores the reference", () => {
  const item = {
    ...bottle("Hendrick's"),
    photo: "https://example.org/personal.jpg",
    photoMode: "scan",
    research: found,
  };
  expect(pictureFor(item).src).toBe(item.photo);
  expect(guidePanel(item)).toContain("My photo");
  expect(pictureFor({ ...item, photo: null }).src).toEndWith("/hendricks.webp");
  expect(
    pictureFor({ ...bottle("Tanqueray Flor de Sevilla"), research: found }).src,
  ).toBe(found.thumbnail.url);
  expect(searchTerm(bottle("Hendrick's Gin"))).toBe("Hendrick's Gin");
});
test("a specific edition requires a full catalog match and a trusted image and source", () => {
  expect(found.thumbnail.url).toContain("width=260");
  expect(found.thumbnail.source).toBe(
    "https://mrliquor.com.au/products/tanqueray-flor-de-sevilla-gin-700ml",
  );
  expect(matchProduct([sample], "Tanqueray Gin", "Tanqueray")).toBeNull();
  for (const bad of [
    { url: "https://unknown.example/products/gin" },
    { image: "https://cdn.shopify.com.malicious.example/image.jpg" },
    { image: "javascript:test" },
    { title: "Unrelated Gin" },
  ]) {
    expect(
      matchProduct([{ ...sample, ...bad }], "Tanqueray Flor de Sevilla Gin"),
    ).toBeNull();
  }
  const saved = ingredientData.parse({
    ...bottle("Tanqueray Flor de Sevilla"),
    research: found,
  });
  expect(saved.research.thumbnail).toEqual(found.thumbnail);
  const noPhoto = ingredientData.parse({
    ...bottle(),
    research: {
      ...found,
      thumbnail: { ...found.thumbnail, url: "http://other.example/test.png" },
    },
  });
  expect(noPhoto.research.thumbnail).toBeUndefined();
  expect(noPhoto.research.summary).toBe(found.summary);
});
test("research checks preferences, skips local hits and deduplicates requests across renders", async () => {
  let enabled = false,
    started = 0,
    writes = 0,
    updates = 0;
  const rows = [
    bottle("Tanqueray Flor de Sevilla"),
    { ...bottle("Hendrick’s"), id: "b2" },
  ];
  const service = {
    autoResearch: () => enabled,
    async research(kind, term, options) {
      started++;
      expect(kind).toBe("ingredient");
      expect(term).toBe("Tanqueray Flor de Sevilla Gin");
      expect(options.automatic).toBe(true);
      return found;
    },
    async saveResearch() {
      writes++;
      return true;
    },
  };
  const enrich = createEnricher(
    service,
    () => rows,
    (item, data) => {
      item.research = data;
      updates++;
    },
    new AbortController().signal,
  );
  enrich(rows);
  expect(started).toBe(0);
  enabled = true;
  enrich(rows);
  enrich(rows);
  await next();
  expect([started, writes, updates]).toEqual([1, 1, 1]);
  expect(rows[0].research).toEqual(found);
});
test("late web responses are dropped if the bottle changes or the account closes", async () => {
  for (const mode of ["rename", "delete", "signout", "disable"]) {
    let writes = 0,
      updates = 0,
      resolve,
      enabled = true;
    const rows = [bottle("Tanqueray Flor de Sevilla")],
      controller = new AbortController();
    const service = {
      autoResearch: () => enabled,
      research: () => new Promise((r) => (resolve = r)),
      saveResearch: async () => {
        writes++;
        return true;
      },
    };
    const enrich = createEnricher(
      service,
      () => rows,
      () => updates++,
      controller.signal,
    );
    enrich(rows);
    if (mode === "rename") rows[0].label = "Hendrick’s";
    if (mode === "signout") controller.abort();
    if (mode === "delete") rows.pop();
    if (mode === "disable") enabled = false;
    resolve(found);
    await next();
    expect([writes, updates]).toEqual([0, 0]);
  }
});

test("every ingredient in the picker has a real image and a guide", () => {
  for (const name of options) {
    const ref = guideFor({ name });
    expect(ref?.profile.length).toBeGreaterThan(4);
    expect(ref.tip).toBeTruthy();
    expect(
      readFileSync("public" + ref.src)
        .subarray(8, 12)
        .toString(),
    ).toBe("WEBP");
  }
});

test("an exact label updates old scans without deleting them, while type examples keep the scan", () => {
  const photo = "https://example.org/own-bottle.jpg";
  const scan = { ...bottle("Canadian Club 100% Rye", "Rye whiskey"), photo };
  expect(pictureFor(scan).src).toEndWith("canadian-club-rye.webp");
  expect(thumbnail(scan)).toContain('data-fallback="' + photo + '"');
  expect(pictureFor({ ...scan, photoMode: "scan" }).src).toBe(photo);
  expect(
    pictureFor({ ...scan, photoMode: "clean", cleanThumb: "small-jpeg" }).src,
  ).toBe("small-jpeg");
  expect(
    pictureFor({
      ...scan,
      label: "Canadian Club Classic 12",
      name: "Canadian whisky",
    }).src,
  ).toEndWith("canadian-club-12.webp");
  expect(
    pictureFor({ ...scan, label: "Canadian Club Special Edition" }).src,
  ).toBe(photo);
  expect(pictureFor({ ...bottle("", "Rhum vanille"), photo }).personal).toBe(
    true,
  );
  expect(pictureFor({ ...bottle("", "Gin"), photo }).personal).toBe(true);
  expect(guidePanel({ ...bottle("", "Gin"), photo })).toContain(
    "Clean background with AI",
  );
  expect(guideFor(bottle("", "Gin Hendrick's 700ml")).src).toEndWith(
    "hendricks.webp",
  );
  expect(guideFor(bottle("", "Hendrick’s Orbium Gin")).exact).toBe(false);
  expect(guideFor(bottle("Tanqueray No. Ten")).src).toEndWith(
    "tanqueray-ten.webp",
  );
  expect(guideFor(bottle("Tanqueray No. Ten Reserve")).exact).toBe(false);
  expect(
    searchTerm(bottle("Chambord Black Raspberry Liqueur", "Chambord")),
  ).toBe("Chambord Black Raspberry Liqueur");
});
test("a saved note without a photo requests only the photo and preserves every source", async () => {
  const previous = {
    summary: "Prior tasting notes",
    sources: ["https://example.org/prior"],
    profile: "Spice · Citrus",
  };
  const item = {
    ...bottle("Tanqueray Flor de Sevilla"),
    photo: "https://example.org/private",
    research: previous,
  };
  let options,
    saved,
    calls = 0;
  const svc = {
    autoResearch: () => true,
    async research(kind, term, params) {
      calls++;
      options = params;
      return { thumbnail: found.thumbnail };
    },
    async saveResearch(row, result) {
      saved = result;
      return true;
    },
  };
  const run = createEnricher(
    svc,
    () => [item],
    (row, result) => {
      row.research = result;
    },
    new AbortController().signal,
  );
  run([item]);
  await next();
  run([item]);
  expect(options).toEqual({
    automatic: true,
    photoOnly: true,
    label: item.label,
    withPhoto: true,
  });
  expect(calls).toBe(1);
  expect(saved).toEqual({ ...previous, thumbnail: found.thumbnail });
  expect(lookupNeeded(item)).toBe(false);
  expect(pictureFor(item).src).toBe(found.thumbnail.url);
  expect(pictureFor({ ...item, photoMode: "scan" }).src).toBe(item.photo);
});
test("only matching catalog and product image domains are accepted", () => {
  const candidate = {
    ...sample,
    image:
      "https://cdn.shopify.com/s/files/1/3026/9496/files/Photo_1.jpg?v=123",
  };
  expect(matchProduct([candidate], candidate.title)).toBeNull();
  expect(
    matchProduct(
      [candidate],
      candidate.title,
      undefined,
      "https://mothercityliquor.co.za",
    )?.url,
  ).toContain("3026/9496");
  expect(
    matchProduct(
      [{ ...candidate, url: "https://example.org/products/fake" }],
      candidate.title,
      undefined,
      "https://mothercityliquor.co.za",
    ),
  ).toBeNull();
});

test("existing bar scans use the matching edition on first render and keep the private fallback", () => {
  const photo = "https://example.org/private.jpg";
  for (const [label, name, file] of [
    [
      "Klein Constantia Vin de Constance Natural Sweet Wine",
      "Dessert wine",
      "vin-de-constance",
    ],
    [
      "DaVinci Gourmet Cane Sugar Classic Syrup",
      "Cane sugar syrup",
      "davinci-cane",
    ],
    [
      "Jack Daniel's Old No. 7 Tennessee Sour Mash Whiskey",
      "Tennessee whiskey",
      "jack-daniels",
    ],
    [
      "Jack Daniel’s Old No 7 Tennessee Whiskey 750 ml",
      "Whiskey",
      "jack-daniels",
    ],
    [
      "DaVinci Gourmet Classic Cane Sugar Syrup",
      "Simple syrup",
      "davinci-cane",
    ],
    [
      "Klein Constantia Vin de Constance",
      "Natural sweet wine",
      "vin-de-constance",
    ],
    ["Herradura Añejo Tequila", "Añejo tequila", "herradura-anejo"],
    [
      "Bombay Sapphire Distilled London Dry Gin",
      "London dry gin",
      "bombay-sapphire",
    ],
    ["Fee Brothers Fee Foam", "Cocktail foamer", "fee-foam"],
    ["Angostura orange bitters", "Orange bitters", "angostura-orange"],
    [
      "Peychaud's Aromatic Cocktail Bitters",
      "Peychaud's bitters",
      "peychauds-aromatic",
    ],
    ["Reyka Small Batch Vodka", "Vodka", "reyka-vodka"],
    ["Herradura", "Anejo tequila", "herradura-anejo"],
    ["Herradura Añejo", "Añejo tequila", "herradura-anejo"],
    ["Herradura Tequila Añejo", "Tequila", "herradura-anejo"],
    ["Angostura", "Orange bitters", "angostura-orange"],
    ["Angostura", "Angostura bitters", "angostura-aromatic"],
    [
      "Peychaud’s Aromatic Cocktail Bitters 5 fl oz",
      "Bitters",
      "peychauds-aromatic",
    ],
    ["Reyka", "Vodka", "reyka-vodka"],
    ["Dolin Rouge Vermouth de Chambéry", "Sweet vermouth", "dolin-rouge"],
    ["Dolin Vermouth de Chambery Rouge 750ml", "Red vermouth", "dolin-rouge"],
    ["Select Aperitivo Pilla", "Aperitivo", "select-aperitivo"],
    ["Pilla Select Aperitivo", "Aperitif", "select-aperitivo"],
    ["Noilly Prat Extra Dry", "Dry vermouth", "noilly-extra-dry"],
    ["Noilly Prat Original Dry", "Dry vermouth", "noilly-prat"],
    ["Campari Milano Bitter", "Campari", "campari-milano"],
  ]) {
    const item = { ...bottle(label, name), photo };
    const product = pictureFor(item);
    expect(product.product).toBe(true);
    expect(product.src).toEndWith("/" + file + ".webp");
    expect(
      readFileSync("public" + product.src)
        .subarray(8, 12)
        .toString(),
    ).toBe("WEBP");
    expect(guidePanel(item)).toContain(product.source);
    expect(lookupNeeded(item)).toBe(false);
    expect(thumbnail(item)).toContain('data-fallback="' + photo + '"');
    expect(pictureFor({ ...item, photoMode: "scan" }).src).toBe(photo);
  }
  for (const label of [
    "Dolin Blanc",
    "Noilly Prat Rouge",
    "Noilly Prat Extra Dry Special Edition",
  ]) {
    expect(pictureFor({ ...bottle(label, "Vermouth"), photo }).src).toBe(photo);
  }
});

test("catalog matching accepts the correct store and preserves flavor, color and age", () => {
  const origin = "https://www.bittersandbottles.com";
  const candidate = {
    vendor: "Lillet",
    title: "Blanc Aperitif 750 ml",
    featured_image: {
      url: "//cdn.shopify.com/s/files/1/1569/9643/files/lillet.jpg?v=12",
    },
    url: "/products/lillet-blanc?_pos=2",
  };
  const check = (entry, q = "Lillet Blanc Aperitivo", label = "Lillet Blanc") =>
    matchProduct([entry], q, label, origin);
  expect(check(candidate)?.source).toBe(origin + "/products/lillet-blanc");
  expect(check({ ...candidate, title: "Rosé Aperitif" })).toBeNull();
  expect(
    check({ ...candidate, title: "Blanc Aperitif Limited Edition" }),
  ).toBeNull();
  expect(check({ ...candidate, title: "Blanc Aperitif 12 Years" })).toBeNull();
  expect(check({ ...candidate, image: sample.image })).toBeNull();
  expect(
    check({ ...candidate, url: "https://uptownspirits.com/products/other" }),
  ).toBeNull();
  expect(
    check(
      { ...candidate, title: "Noilly Prat Original Dry Vermouth" },
      "Noilly Prat Extra Dry Vermouth",
      "Noilly Prat Extra Dry",
    ),
  ).toBeNull();
  expect(
    check(
      { ...candidate, title: "Lillet Blanc Aperitif" },
      "Lillet Blanc Aperitif Aperitivo",
      "Lillet Blanc Aperitif",
    )?.title,
  ).toBe("Lillet Blanc Aperitif");
});

test("catalog only mode fills a fresh entry without sending a scan or triggering text research", async () => {
  const scan = {
    ...bottle("Tanqueray Flor de Sevilla"),
    photo: "https://example.org/private.jpg",
  };
  const rows = [
    scan,
    { ...scan, id: "pinned", photoMode: "scan" },
    { ...scan, id: "clean", photoMode: "clean", cleanThumb: "custom" },
    { ...scan, id: "plain", name: "Gin", label: "" },
    { ...scan, id: "local", label: "Hendrick’s" },
  ];
  const requests = [],
    writes = [];
  let photos = false;
  const enrich = createEnricher(
    {
      autoResearch: () => false,
      autoPhotos: () => photos,
      async research(...args) {
        requests.push(args);
        return { thumbnail: found.thumbnail };
      },
      async saveResearch(row, result) {
        writes.push(row.id);
        ingredientData.parse({ ...row, research: result });
        return true;
      },
    },
    () => rows,
    (row, result) => {
      row.research = result;
    },
    new AbortController().signal,
  );
  enrich(rows);
  expect(requests).toHaveLength(0);
  photos = true;
  enrich(rows);
  enrich(rows);
  await next();
  expect(requests).toEqual([
    [
      "ingredient",
      "Tanqueray Flor de Sevilla Gin",
      {
        label: scan.label,
        automatic: true,
        withPhoto: true,
        photoOnly: true,
      },
    ],
  ]);
  expect(writes).toEqual(["b1"]);
  expect(scan.research.sources).toEqual([found.thumbnail.source]);
  expect(pictureFor(scan).src).toBe(found.thumbnail.url);
  expect(thumbnail(scan)).toContain(scan.photo);
});

test("a failed or empty catalog request retries after a cooldown, with one lookup for two saved bottles", async () => {
  const rows = [
    bottle("Tanqueray Flor de Sevilla"),
    { ...bottle("Tanqueray Flor de Sevilla"), id: "another" },
  ];
  let clock = 0,
    calls = 0;
  const run = createEnricher(
    {
      autoResearch: () => false,
      autoPhotos: () => true,
      async research() {
        calls++;
        if (calls === 1) throw Error("offline");
        if (calls === 2) return null;
        return { thumbnail: found.thumbnail };
      },
      async saveResearch() {
        return true;
      },
    },
    () => rows,
    (row, result) => {
      row.research = result;
    },
    new AbortController().signal,
    () => clock,
  );
  for (let i = 1; i <= 3; i++) {
    run(rows);
    await next();
    run(rows);
    expect(calls).toBe(i);
    clock += 300001;
  }
  expect(
    rows.every((row) => pictureFor(row)?.src === found.thumbnail.url),
  ).toBe(true);
});

test("opting out while a catalog match is pending prevents a write", async () => {
  const rows = [bottle("Tanqueray Flor de Sevilla")];
  let photos = true,
    writes = 0;
  const run = createEnricher(
    {
      autoResearch: () => false,
      autoPhotos: () => photos,
      async research() {
        return { thumbnail: found.thumbnail };
      },
      async saveResearch() {
        writes++;
        return true;
      },
    },
    () => rows,
    () => writes++,
    new AbortController().signal,
  );
  run(rows);
  photos = false;
  await next();
  expect(writes).toBe(0);
});

test("a different flavor, spirit or special release keeps the user's scan", () => {
  for (const [label, name] of [
    ["Klein Constantia Sauvignon Blanc", "Dessert wine"],
    ["Jack Daniel’s Old No. 7 Single Barrel", "Whiskey"],
    ["DaVinci Gourmet Cane Sugar Free Syrup", "Cane sugar syrup"],
    ["Angostura Cocoa Bitters", "Orange bitters"],
    ["Herradura Legend Añejo Tequila", "Añejo tequila"],
    ["Herradura Extra Añejo", "Tequila"],
    ["Herradura Añejo", "Reposado tequila"],
    ["Bombay Sapphire East", "Gin"],
    ["Peychaud’s Barrel Aged Bitters", "Peychaud's bitters"],
    ["Fee Brothers Orange Bitters", "Cocktail foamer"],
    ["Reyka Rhubarb Cosmopolitan", "Vodka"],
  ]) {
    const item = { ...bottle(label, name), photo: "scan.jpg" };
    expect(pictureFor(item).src).toBe(item.photo);
  }
});

test("catalog lookup handles style wording, missing categories and sizes without mixing editions", () => {
  const check = (title, query) => matchProduct([{ ...sample, title }], query);
  expect(
    searchTerm(
      bottle("Peychaud’s Aromatic Cocktail Bitters", "Peychaud's bitters"),
    ),
  ).toBe("Peychaud’s Aromatic Cocktail Bitters");
  expect(
    check("Fords London Dry Gin 750ml", "Ford's Distilled London Dry Gin"),
  ).not.toBeNull();
  expect(
    check("Herradura Anejo 700ml", "Herradura Añejo Tequila"),
  ).not.toBeNull();
  expect(check("Herradura Anejo Rum", "Herradura Añejo Tequila")).toBeNull();
  expect(check("Herradura Legend Anejo", "Herradura Añejo Tequila")).toBeNull();
  expect(
    check("Angostura Orange Bitters 4 fl. oz", "Angostura Orange Bitters"),
  ).not.toBeNull();
  expect(
    check("Angostura Aromatic Bitters", "Angostura Orange Bitters"),
  ).toBeNull();
  expect(
    check("Peychaud’s Barrel Aged Bitters", "Peychaud's Bitters"),
  ).toBeNull();
});

test("a shorter catalog retry still verifies the entire requested bottle", async () => {
  const previous = globalThis.fetch;
  const searched = [];
  globalThis.fetch = async (url) => {
    const term = url.searchParams.get("q");
    searched.push(term);
    const products = [{ ...sample, title: "Tanqueray London Dry Gin" }];
    if (term === "tanqueray flor") products.push(sample);
    return Response.json({ resources: { results: { products } } });
  };
  try {
    const photo = await findBottle(
      "Tanqueray Flor de Sevilla Gin",
      "Tanqueray Flor de Sevilla",
    );
    expect(searched).toContain("Tanqueray Flor de Sevilla");
    expect(searched).toContain("tanqueray flor");
    expect(photo?.title).toBe(sample.title);
    expect(await findBottle("Tanqueray Flor de Sevilla 10 Gin")).toBeNull();
  } finally {
    globalThis.fetch = previous;
  }
});

test("a one-word name on an existing scan gets a catalog check without a label", async () => {
  const item = { ...bottle("", "Sipsmith"), photo: "private.jpg" };
  const queries = [];
  const enrich = createEnricher(
    {
      autoPhotos: () => true,
      autoResearch: () => false,
      async research(kind, query, options) {
        queries.push([query, options]);
        return null;
      },
    },
    () => [item],
    () => {},
    new AbortController().signal,
  );
  enrich([item]);
  await next();
  expect(queries).toEqual([
    [
      "Sipsmith",
      { automatic: true, photoOnly: true, withPhoto: true, label: "" },
    ],
  ]);
  expect(pictureFor(item).src).toBe(item.photo);
});

test("unmatched scans are cut out once each, after lookup, even with prior notes or an empty catalog", async () => {
  const a = { ...bottle("Unknown reserve"), photo: "private-a" };
  const b = {
    ...a,
    id: "b",
    photo: "private-b",
    research: { summary: "Keep", sources: ["https://example.org"] },
  };
  const rows = [
    a,
    b,
    { ...a, id: "other", label: "Tanqueray", photo: "known" },
    { ...a, id: "generic", name: "Gin", label: "", photo: "generic" },
    { ...a, id: "manual", photoMode: "scan" },
    { ...a, id: "custom", cleanThumb: "kept" },
    { ...a, id: "no-photo", photo: undefined },
  ];
  const signal = new AbortController().signal;
  const log = [];
  const needCutout = createCutoutQueue({
    signal,
    getStock: () => rows,
    async cut(photo) {
      log.push("cut " + photo);
      return "clean " + photo;
    },
    async save() {
      return true;
    },
    notify(row, clean) {
      row.cleanThumb = clean;
    },
  });
  const enrich = createEnricher(
    {
      autoResearch: () => false,
      autoPhotos: () => true,
      needCutout,
      async research(kind, term) {
        log.push("lookup " + term);
        throw Error("unavailable");
      },
    },
    () => rows,
    () => {},
    signal,
  );
  enrich(rows);
  enrich(rows);
  await next();
  enrich(rows);
  await next();
  expect(log.filter((x) => x.startsWith("cut ")).sort()).toEqual([
    "cut generic",
    "cut private-a",
    "cut private-b",
  ]);
  expect(log.indexOf("cut private-a")).toBeGreaterThan(
    log.indexOf("lookup Unknown reserve Gin"),
  );
  expect(pictureFor(a).src).toBe("clean private-a");
  expect(pictureFor(b).src).toBe("clean private-b");
  expect(thumbnail(a)).toContain('data-fallback="private-a"');
  expect(b.research.summary).toBe("Keep");
  expect(pictureFor({ ...a, photoMode: "scan" }).src).toBe("private-a");
  expect(pictureFor({ ...a, label: "Tanqueray" }).product).toBe(true);
  expect(pictureFor({ ...a, research: found }).src).toBe(found.thumbnail.url);
});
test("a stale cutout cannot replace a changed, manually selected or deleted bottle", async () => {
  for (const change of [
    "rename",
    "delete",
    "signout",
    "photo",
    "choice",
    "catalog",
  ]) {
    const row = { ...bottle("Unknown"), photo: "private" };
    const controller = new AbortController(),
      rows = [row];
    let resolve,
      writes = 0;
    const queue = createCutoutQueue({
      signal: controller.signal,
      getStock: () => rows,
      cut: () => new Promise((r) => (resolve = r)),
      save: () => ++writes,
      notify: () => ++writes,
    });
    queue(row);
    await next();
    if (change === "rename") row.label = "Different";
    if (change === "delete") rows.length = 0;
    if (change === "signout") controller.abort();
    if (change === "photo") row.photo = "replacement";
    if (change === "choice") row.photoMode = "scan";
    if (change === "catalog") row.research = found;
    resolve("thumbnail");
    await next();
    expect(writes).toBe(0);
  }
});
test("catalog download failures use the scan only for the current image, preserving its credit", async () => {
  const row = {
    ...bottle("Tanqueray Flor de Sevilla"),
    photo: "scan",
    research: found,
  };
  let cuts = 0;
  const queue = createCutoutQueue({
    getStock: () => [row],
    signal: new AbortController().signal,
    cut: () => {
      cuts++;
      return "cutout";
    },
    save: () => true,
    notify: (row, src) => {
      row.cleanThumb = src;
    },
  });
  queue(row);
  queue(row, "old-link");
  await next();
  expect(cuts).toBe(0);
  queue(row, found.thumbnail.url);
  queue(row, found.thumbnail.url);
  await next();
  expect(cuts).toBe(1);
  expect(thumbnail(row)).toContain('data-fallback="cutout"');
  expect(pictureFor(row).source).toBe(found.thumbnail.source);
  expect(row.photo).toBe("scan");
});
test("an empty or full mask is rejected and a detached background spot is dropped", () => {
  const input = new Float32Array(320 * 320);
  expect(subject(input)).toBeNull();
  expect(subject(input.fill(1))).toBeNull();
  input.fill(0);
  for (let y = 15; y < 315; y++) input.fill(1, y * 320 + 120, y * 320 + 190);
  input[25] = 1;
  input.fill(0, 80 * 320 + 132, 80 * 320 + 142);
  const result = subject(input);
  expect(result.width).toBe(70);
  expect(result.height).toBe(300);
  expect(result.alpha[25]).toBe(0);
  expect(result.alpha[80 * 320 + 136]).toBe(255);
});

test("unbundled syrups search the producer first and still require the right flavor and edition", async () => {
  const fetcher = globalThis.fetch;
  const calls = [];
  const entry = {
    vendor: "DaVinci Gourmet",
    title: "Classic Lime Syrup",
    image:
      "https://cdn.shopify.com/s/files/1/0774/6813/9813/files/lime.jpg?v=123",
    url: "/products/davinci-gourmet-classic-lime-syrup",
  };
  globalThis.fetch = async (url) => {
    calls.push([url.origin, url.searchParams.get("q")]);
    const products = [
      { ...entry, title: "Sugar Free Lime Syrup" },
      { ...entry, title: "Classic Lemon Syrup" },
      entry,
    ];
    return Response.json({ resources: { results: { products } } });
  };
  try {
    const match = await findBottle("Da Vinci Gourmet Classic Lime Syrup");
    expect(calls).toEqual([
      ["https://davincigourmet.com", "Classic Lime Syrup"],
    ]);
    expect(match?.title).toBe(entry.title);
    expect(
      matchProduct([entry], "DaVinci Gourmet Classic Lime Syrup"),
    ).toBeNull();
  } finally {
    globalThis.fetch = fetcher;
  }
});
