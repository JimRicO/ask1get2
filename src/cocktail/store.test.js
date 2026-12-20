import { test, expect } from "bun:test";
import { createClient } from "@supabase/supabase-js";
import { cocktailStore } from "./store";
import { remixDraft } from "./recipes.js";
import { classics } from "./reference.js";
import { menuRecord } from "./menu.js";

const owner = "43241546-d33b-4bd2-9c64-af6857ec2411";
function fixture() {
  const requests = [];
  let row;
  const respond = (value) =>
    new Response(JSON.stringify(value), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  const client = createClient("https://test.supabase.co", "testing", {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: async (url, options) => {
        const { pathname, searchParams } = new URL(url);
        const kind = options.method;
        requests.push({
          kind,
          pathname,
          query: Object.fromEntries(searchParams),
        });
        if (pathname.startsWith("/storage/")) {
          const signed = "/storage/v1/object/sign/cocktail-photos";
          if (pathname === signed)
            return respond(
              JSON.parse(options.body).paths.map((path) => ({
                path,
                signedURL:
                  "/object/sign/cocktail-photos/" + path + "?token=test",
              })),
            );
          return respond({ Key: pathname });
        }
        if (pathname.endsWith("/wines"))
          return respond([{ wine_name: "Prosecco", wine_type: "sparkling" }]);
        if (pathname.endsWith("/cocktail_catalog"))
          return respond({ card_png: "iVBORw0KGgo=" });
        if (kind === "GET") return respond(row ? [row] : []);
        if (kind === "POST")
          row = { photo_path: null, ...JSON.parse(options.body) };
        else if (searchParams.get("revision") !== "eq." + row?.revision)
          return respond([]);
        else if (kind === "PATCH")
          row = { ...row, ...JSON.parse(options.body) };
        else if (kind === "DELETE") {
          const result = row;
          row = null;
          return respond([result]);
        }
        return respond([row]);
      },
    },
  });
  return { store: cocktailStore(client, owner), requests };
}
test("bar writes are account scoped and stale updates fail", async () => {
  const { store, requests } = fixture();
  const id = crypto.randomUUID(),
    kind = "ingredient";
  const data = { name: "Gin", category: "Spirits", inStock: true };
  const item = await store.change({ id, kind, revision: 0, data });
  expect(item.revision).toBe(1);
  const updated = await store.change({
    id,
    kind,
    revision: 1,
    data: { ...data, inStock: false },
  });
  expect(updated.inStock).toBe(false);
  expect(updated.revision).toBe(2);
  expect((await store.list())[0].inStock).toBe(false);
  await expect(store.change({ id, kind, revision: 1, data })).rejects.toThrow(
    "has changed",
  );
  await store.change({ kind: "delete", id, revision: 2 });
  expect(await store.list()).toHaveLength(0);
  expect(
    requests
      .filter((r) => r.kind !== "POST")
      .every((r) => r.query.user_id === "eq." + owner),
  ).toBe(true);
});
test("a photo belongs to the owner and survives stock changes until intentionally removed", async () => {
  const { store, requests } = fixture();
  const id = crypto.randomUUID(),
    kind = "ingredient";
  const data = { name: "Basil", category: "Garnishes", inStock: true };
  const item = await store.change({
    id,
    kind,
    revision: 0,
    data,
    image: "data:image/jpeg;base64,/9j/2Q==",
  });
  expect(item.photo).toContain("/cocktail-photos/" + owner + "/");
  const updated = await store.change({
    id,
    kind,
    revision: 1,
    data: { ...item, inStock: false },
  });
  expect(updated.photo).toBe(item.photo);
  const cleared = await store.change({
    id,
    kind,
    revision: 2,
    data,
    image: null,
  });
  expect(cleared.photo).toBeUndefined();
  expect(
    requests.filter(
      (r) => r.kind === "DELETE" && r.pathname.includes("cocktail-photos"),
    ),
  ).toHaveLength(1);
});
test("wine selection only reads owned, available, active wines and the original card loads by id", async () => {
  const { store, requests } = fixture();
  const wines = await store.wines();
  expect(wines[0].name).toBe("Prosecco");
  expect(requests[0]).toMatchObject({
    kind: "GET",
    query: {
      current_stock: "gt.0",
      archived_at: "is.null",
      user_id: "eq." + owner,
    },
  });
  expect(await store.card(3)).toBe("data:image/png;base64,iVBORw0KGgo=");
  expect(requests[1]).toMatchObject({
    kind: "GET",
    query: { id: "eq.3", select: "card_png" },
  });
});

test("background research stays with its owner, keeps the user revision and loses to manual edits", async () => {
  const { store, requests } = fixture();
  const id = crypto.randomUUID();
  const item = await store.change({
    id,
    kind: "ingredient",
    revision: 0,
    data: { name: "Gin", category: "Spirits", label: "My Gin", inStock: true },
  });
  const found = {
    summary: "Juniper and citrus",
    sources: ["https://example.org/"],
  };
  expect(await store.saveResearch(item, found)).toBe(true);
  const write = requests.at(-1);
  expect(write.query).toMatchObject({
    id: "eq." + id,
    user_id: "eq." + owner,
    kind: "eq.ingredient",
    revision: "eq.1",
    "payload->research": "is.null",
  });
  const fresh = (await store.list())[0];
  expect(fresh.revision).toBe(item.revision);
  expect(fresh.research).toEqual(found);
  await store.change({
    id,
    kind: "ingredient",
    revision: 1,
    data: { ...item, label: "Other Gin" },
  });
  expect(await store.saveResearch(item, found)).toBe(false);
  expect((await store.list())[0].label).toBe("Other Gin");
});

test("a later photo match fills the missing thumbnail and never replaces existing notes or an uploaded photo", async () => {
  const { store, requests } = fixture();
  const id = crypto.randomUUID();
  const research = {
    summary: "Saved description",
    sources: ["https://example.org/first"],
  };
  const old = await store.change({
    kind: "ingredient",
    id,
    revision: 0,
    data: {
      name: "Gin",
      label: "Example",
      category: "Spirits",
      inStock: true,
      research,
      photoMode: "bottle",
    },
    image: "data:image/jpeg;base64,/9j/AA==",
  });
  const thumbnail = {
    url: "https://cdn.shopify.com/s/files/1/3026/9496/files/Example.jpg?width=260",
    source: "https://mothercityliquor.co.za/products/example",
    title: "Example Gin",
  };
  expect(
    await store.saveResearch(old, {
      summary: "New",
      sources: ["https://example.org/new"],
      thumbnail,
    }),
  ).toBe(true);
  expect(requests.at(-1).query).toMatchObject({
    "payload->research->thumbnail": "is.null",
    user_id: "eq." + owner,
    revision: "eq.1",
  });
  const restored = (await store.list())[0];
  expect(restored.photo).toBe(old.photo);
  expect(restored.research).toEqual({ ...research, thumbnail });
  expect(restored.photoMode).toBe("bottle");
  const pinned = await store.change({
    kind: "ingredient",
    id,
    revision: 1,
    data: { ...restored, photoMode: "scan" },
  });
  expect(pinned.photoMode).toBe("scan");
  expect(pinned.photo).toBe(old.photo);
  expect(await store.saveResearch(pinned, { ...research, thumbnail })).toBe(
    false,
  );
});

test("a remix is inserted under its own ID and retains its source after reload and edits", async () => {
  const { store, requests } = fixture();
  const source = {
    ...classics.find((r) => r.id === 209),
    kind: "recipe",
    id: crypto.randomUUID(),
    revision: 2,
  };
  const id = crypto.randomUUID(),
    data = remixDraft(source);
  data.ingredients.push(["Gin", 1, "part"]);
  await store.change({ id, kind: "recipe", revision: 0, data });
  expect(requests[0].kind).toBe("POST");
  const [saved] = await store.list();
  expect(saved.id).toEqual(id);
  expect(saved.revision).toBe(1);
  expect(saved.inspiredBy).toEqual({ id: source.id, name: source.name });
  expect(saved.ingredients).toEqual(data.ingredients);
  expect(saved.flavors).toEqual(source.flavors);
  const edited = await store.change({
    id,
    kind: "recipe",
    revision: 1,
    data: { ...saved, name: "My house version" },
  });
  expect(edited.inspiredBy).toEqual(saved.inspiredBy);
  expect(
    requests.filter((r) => r.kind === "PATCH").map((r) => r.query.id),
  ).toEqual(["eq." + id]);
});

test("menu entries preserve their private photo and editable printed source across reloads", async () => {
  const { store, requests } = fixture();
  const id = crypto.randomUUID();
  const menu = {
    title: "Nightcap",
    venue: "Bar",
    location: "Queens",
    listing: "Rum, bitters",
    price: "$14",
    date: "2026-12-18",
    url: "https://example.org/menu",
  };
  const first = await store.change({
    id,
    kind: "recipe",
    revision: 0,
    data: menuRecord(menu),
    image: "data:image/jpeg;base64,/9j/AA==",
  });
  expect(first.photo).toContain(owner);
  const [saved] = await store.list();
  expect(saved.menu).toEqual(menu);
  expect(saved.menuOnly).toBe(true);
  expect(saved.ingredients).toEqual([]);
  const updated = await store.change({
    id,
    kind: "recipe",
    revision: 1,
    data: menuRecord({ ...menu, price: "$15" }),
  });
  expect(updated.photo).toBe(first.photo);
  expect(updated.menu.price).toBe("$15");
  expect(requests.find((r) => r.kind === "PATCH").query.user_id).toBe(
    "eq." + owner,
  );
});

test("photo recipes reload with their owner-scoped image and journal, including incomplete measures", async () => {
  const { store, requests } = fixture();
  const id = crypto.randomUUID(),
    journal = {
      origin: "From a book",
      venue: "A bar",
      date: "2026-12-18",
      creator: "Alex",
      price: "13€",
      notes: "Tasting notes",
      rating: 4,
    };
  const data = {
    name: "夜",
    base: "Gin",
    flavors: ["Fresh"],
    ingredients: [["ジン", null, "Not listed"]],
    method: "",
    scanSource: {
      raw: "夜 · ジン",
      language: "Japanese",
      related: "",
      uncertain: "",
      labels: [["ジン", "Gin"]],
    },
    journal,
  };
  await store.change({
    id,
    kind: "recipe",
    revision: 0,
    data,
    image: "data:image/jpeg;base64,/9j/AA==",
  });
  const [saved] = await store.list();
  expect(saved.journal).toEqual(journal);
  expect(saved.photo).toContain(owner);
  const edited = await store.change({
    id,
    kind: "recipe",
    revision: 1,
    data: { ...saved, journal: { ...journal, notes: "New note" } },
  });
  expect(edited.photo).toBe(saved.photo);
  expect(edited.scanSource).toEqual(data.scanSource);
  expect((await store.list())[0].journal.notes).toBe("New note");
  expect(requests.find((r) => r.kind === "PATCH").query.user_id).toBe(
    "eq." + owner,
  );
});

test("automatic cleanup saves a small copy on the original account and photo without changing its revision or research", async () => {
  const { store, requests } = fixture();
  const id = crypto.randomUUID(),
    kind = "ingredient";
  const data = {
    name: "Whiskey",
    label: "Unknown",
    inStock: true,
    category: "Spirits",
    research: { summary: "Keep", sources: ["https://example.org/"] },
  };
  const preview = "data:image/jpeg;base64,/9j/2Q==";
  const item = await store.change({
    kind,
    id,
    revision: 0,
    data,
    image: preview,
  });
  expect(await store.saveCutout(item, "malformed")).toBe(false);
  expect(await store.saveCutout({ ...item, photoMode: "scan" }, preview)).toBe(
    false,
  );
  expect(await store.saveCutout(item, preview)).toBe(true);
  const update = requests.at(-1);
  expect(update.kind).toBe("PATCH");
  expect(update.query).toMatchObject({
    "payload->cleanThumb": "is.null",
    "payload->research->thumbnail": "is.null",
    user_id: "eq." + owner,
    revision: "eq.1",
    id: "eq." + id,
    kind: "eq.ingredient",
  });
  expect(update.query.photo_path).toStartWith("eq." + owner + "/");
  const restored = (await store.list())[0];
  expect(restored.photo).toBe(item.photo);
  expect(restored.cleanThumb).toBe(preview);
  expect(restored.photoMode).toBeUndefined();
  expect(restored.research).toEqual(data.research);
  expect(restored.revision).toBe(1);
  expect(await store.saveCutout(restored, preview)).toBe(false);
  await store.change({
    kind,
    id,
    revision: 1,
    data: { ...data, label: "Replacement" },
    image: null,
  });
  expect(await store.saveCutout(item, preview)).toBe(false);
  expect((await store.list())[0].cleanThumb).toBeUndefined();
});
