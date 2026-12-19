import "fake-indexeddb/auto";
import { expect, test } from "bun:test";
import { pages, barSync } from "./offline-sync";
import {
  saveCellarSnapshot,
  readCellarSnapshot,
  cacheWine,
  clearOfflineCellars,
  saveBarSnapshot,
  changeBarSnapshot,
  readBarSnapshot,
  saveCatalog,
  readCatalog,
  forgetWine,
} from "./offline-cellar";

test("offline inventory stays scoped to the signed-in account and clears on sign-out", async () => {
  await clearOfflineCellars();
  await saveCellarSnapshot("account-a", [
    { id: "bottle-a", wine_name: "Test wine", current_stock: 2 },
  ]);
  expect((await readCellarSnapshot("account-a"))?.wines[0]?.current_stock).toBe(
    2,
  );
  expect(await readCellarSnapshot("account-b")).toBeNull();
  await cacheWine("account-a", {
    id: "bottle-a",
    wine_name: "Test wine",
    current_stock: 1,
  });
  expect((await readCellarSnapshot("account-a"))?.wines).toHaveLength(1);
  expect((await readCellarSnapshot("account-a"))?.wines[0]?.current_stock).toBe(
    1,
  );
  await clearOfflineCellars();
  expect(await readCellarSnapshot("account-a")).toBeNull();
});

const recipe = {
  id: "r",
  user_id: "a",
  kind: "recipe",
  revision: 1,
  payload: {
    name: "Casked Vieux Carré",
    ingredients: [["Cognac", 1, "part"]],
    journal: { notes: "Paris" },
  },
};
const bottle = {
  id: "b",
  user_id: "a",
  kind: "ingredient",
  revision: 1,
  photo_path: "a/private.jpg",
  payload: { name: "Peychaud's bitters", inStock: true },
};

test("offline copies are independent, handle changes, omit photo paths and clear together", async () => {
  await clearOfflineCellars();
  await Promise.all([
    saveBarSnapshot("a", [recipe, bottle]),
    saveCellarSnapshot("a", [{ id: "wine", user_id: "a" }]),
    saveCatalog("a", [
      { id: 1, recipe: { name: "Original" }, drink_png: "private" },
    ]),
  ]);
  expect(await readBarSnapshot("b")).toBeNull();
  expect(await readCatalog("b")).toBeNull();
  expect(JSON.stringify(await readCatalog("a"))).not.toContain("private");
  expect(JSON.stringify(await readBarSnapshot("a"))).not.toContain("private");
  await saveBarSnapshot("a", [{ ...recipe, user_id: "b" }]);
  expect((await readBarSnapshot("a")).entries).toHaveLength(2);
  await changeBarSnapshot("a", {
    ...bottle,
    revision: 2,
    payload: { name: "Bitters", inStock: false },
  });
  expect((await readBarSnapshot("a")).entries[0].payload.inStock).toBe(false);
  await changeBarSnapshot("a", "b");
  expect((await readBarSnapshot("a")).entries).toEqual([
    { id: "r", kind: "recipe", revision: 1, payload: recipe.payload },
  ]);
  await forgetWine("a", "wine");
  expect((await readCellarSnapshot("a")).wines).toHaveLength(0);
  await clearOfflineCellars();
  expect(await readBarSnapshot("a")).toBeNull();
  expect(await readCatalog("a")).toBeNull();
});

test("pagination keeps the last complete bar if a later page fails", async () => {
  const many = await pages((from, to) =>
    Promise.resolve({
      data: Array.from(
        { length: Math.min(1001 - from, to - from + 1) },
        (_, i) => from + i,
      ),
      error: null,
    }),
  );
  expect(many.length).toBe(1001);
  expect(many.at(-1)).toBe(1000);
  await saveBarSnapshot("a", [bottle]);
  const query = {
    select() {
      return this;
    },
    eq() {
      return this;
    },
    order() {
      return this;
    },
    range(from) {
      return Promise.resolve(
        from
          ? { data: null, error: Error("lost connection") }
          : { data: new Array(500).fill(recipe), error: null },
      );
    },
  };
  await expect(barSync.load({ from: () => query }, "a")).rejects.toThrow(
    "lost connection",
  );
  expect((await readBarSnapshot("a")).entries[0].id).toBe("b");
  await clearOfflineCellars();
});
