import { expect, test } from "bun:test";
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
  title: "Tanqueray No. Ten Gin 700ml",
  url: "/products/tanqueray-no-ten-gin-700ml?_pos=1",
  image:
    "https://cdn.shopify.com/s/files/1/0224/6554/4272/products/Tanqueray_No.Ten_Gin_700mL-1.jpg?v=1573617604",
};
const found = {
  summary: "A citrus-led gin.",
  sources: ["https://example.org/gin"],
  thumbnail: matchProduct([sample], "Tanqueray No. Ten Gin"),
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
test("personal photos override all catalog and research photos, removal restores the reference", () => {
  const item = {
    ...bottle("Hendrick's"),
    photo: "https://example.org/personal.jpg",
    research: found,
  };
  expect(pictureFor(item).src).toBe(item.photo);
  expect(guidePanel(item)).not.toContain("<img");
  expect(pictureFor({ ...item, photo: null }).src).toEndWith("/hendricks.webp");
  expect(
    pictureFor({ ...bottle("Tanqueray No. Ten"), research: found }).src,
  ).toBe(found.thumbnail.url);
  expect(searchTerm(bottle("Hendrick's Gin"))).toBe("Hendrick's Gin");
});
test("a specific edition requires a full catalog match and a trusted image and source", () => {
  expect(found.thumbnail.url).toContain("width=260");
  expect(found.thumbnail.source).toBe(
    "https://mrliquor.com.au/products/tanqueray-no-ten-gin-700ml",
  );
  expect(matchProduct([sample], "Tanqueray Gin", "Tanqueray")).toBeNull();
  for (const bad of [
    { url: "https://unknown.example/products/gin" },
    { image: "https://cdn.shopify.com.malicious.example/image.jpg" },
    { image: "javascript:test" },
    { title: "Unrelated Gin" },
  ]) {
    expect(
      matchProduct([{ ...sample, ...bad }], "Tanqueray No. Ten Gin"),
    ).toBeNull();
  }
  const saved = ingredientData.parse({
    ...bottle("Tanqueray No. Ten"),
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
    bottle("Tanqueray No. Ten"),
    { ...bottle("Hendrick’s"), id: "b2" },
  ];
  const service = {
    autoResearch: () => enabled,
    async research(kind, term, options) {
      started++;
      expect(kind).toBe("ingredient");
      expect(term).toBe("Tanqueray No. Ten Gin");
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
    const rows = [bottle("Tanqueray No. Ten")],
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
