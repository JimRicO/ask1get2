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
  guidePanel,
  thumbnail,
} from "./ingredient-guide.js";
import { ingredientData } from "./contracts";
import { matchProduct } from "./bottle-search";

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
