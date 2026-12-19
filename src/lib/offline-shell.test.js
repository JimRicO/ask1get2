import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("sign-out still removes the legacy media cache", async () => {
  const listeners = new Map();
  const deleted = [];
  runInNewContext(
    readFileSync(new URL("../../public/cellar-sw.js", import.meta.url), "utf8"),
    {
      importScripts() {},
      self: {
        archive: { files: [], revision: "sample" },
        addEventListener: (name, handler) => listeners.set(name, handler),
      },
      caches: {
        delete: async (name) => {
          deleted.push(name);
          return true;
        },
      },
    },
  );
  let completion;
  listeners.get("message")({
    data: { type: "CLEAR_PRIVATE_MEDIA" },
    waitUntil: (pending) => {
      completion = pending;
    },
  });
  await completion;
  expect(deleted).toEqual(["wv-cellar-shell-v1"]);
});

test("only the public reader is used for offline navigation and private requests pass through", async () => {
  const callbacks = {};
  const html = "/wv-offline/index.html";
  const origin = "https://example.test";
  const files = [html, "/wv-offline/view.js"];
  runInNewContext(
    readFileSync(new URL("../../public/cellar-sw.js", import.meta.url), "utf8"),
    {
      URL,
      importScripts() {},
      self: {
        archive: { files, revision: "1" },
        location: { origin },
        addEventListener: (key, fn) => (callbacks[key] = fn),
      },
      caches: {
        open: async () => ({
          match: async (req) =>
            typeof req === "string" ? req : new URL(req.url).pathname,
        }),
      },
      fetch: async () => {
        throw Error("Offline");
      },
    },
  );
  function respond(path, mode = "navigate", method = "GET") {
    let result;
    callbacks.fetch({
      request: { url: new URL(path, origin).href, mode, method },
      respondWith(v) {
        result = v;
      },
    });
    return result;
  }
  for (const path of [
    "/",
    "/cellar",
    "/wine/12",
    "/cocktail",
    "/cocktail#mine",
    "/cocktail#bar",
    "/profile",
  ]) {
    expect(await respond(path)).toBe(html);
  }
  expect(await respond("/wv-offline/view.js", "cors")).toBe(
    "/wv-offline/view.js",
  );
  for (const path of [
    "/auth",
    "/api/secret",
    "/_serverFn/fn",
    "/rest/v1/wines",
    "/audio/test.mp3",
    "https://other.test/cellar",
  ]) {
    expect(respond(path)).toBeUndefined();
  }
  expect(respond("/cellar", "cors")).toBeUndefined();
  expect(respond("/cocktail", "navigate", "POST")).toBeUndefined();
  expect(respond("/wv-offline/view.js?token=private", "cors")).toBeUndefined();
});
