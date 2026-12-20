import { expect, test } from "bun:test";
import { createInstallController } from "./install-prompt";

function host({ install, standalone = false, userAgent = "Mozilla/5.0 (Linux; Android 14) Chrome/130" } = {}) {
  const handlers = {};
  return {
    handlers,
    fire: (type, event = {}) => handlers[type].forEach((fn) => fn(event)),
    addEventListener(type, fn) {
      (handlers[type] ??= []).push(fn);
    },
    matchMedia: () => ({ matches: standalone, addEventListener() {} }),
    navigator: { userAgent, ...(install ? { install } : {}) },
  };
}
function deferredPrompt(result) {
  const event = {
    calls: 0,
    prevented: false,
    preventDefault() {
      this.prevented = true;
    },
    prompt() {
      this.calls++;
      return typeof result === "function" ? result() : Promise.resolve(result);
    },
  };
  return event;
}

test("a captured prompt opens on click, once, and acceptance marks the app installed", async () => {
  const c = createInstallController();
  const h = host();
  c.start(h);
  c.start(h); // navigation or remount must not add listeners
  expect(h.handlers.beforeinstallprompt.length).toBe(1);
  const event = deferredPrompt({ outcome: "accepted" });
  h.fire("beforeinstallprompt", event);
  expect(event.prevented).toBe(true);
  const first = c.request();
  expect(event.calls).toBe(1); // called synchronously in the click
  expect(c.getState().busy).toBe(true);
  await c.request(); // concurrent click is ignored
  await first;
  expect(event.calls).toBe(1);
  expect(c.getState()).toEqual({ installed: true, busy: false, help: null });
});

test("dismissal is not a failure: no help, not installed, event not reused", async () => {
  const c = createInstallController();
  const h = host();
  c.start(h);
  const event = deferredPrompt({ outcome: "dismissed" });
  h.fire("beforeinstallprompt", event);
  await c.request();
  expect(c.getState()).toEqual({ installed: false, busy: false, help: null });
  await c.request(); // no mechanism left: brief guidance, old event untouched
  expect(event.calls).toBe(1);
  expect(c.getState().help).toBe("menu");
  h.fire("beforeinstallprompt", deferredPrompt({ outcome: "dismissed" }));
  expect(c.getState().help).toBeNull(); // stale help cleared by a fresh prompt
});

test("no install mechanism shows platform guidance only after a click", async () => {
  const c = createInstallController();
  c.start(host({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1" }));
  expect(c.getState().help).toBeNull();
  await c.request();
  expect(c.getState()).toEqual({ installed: false, busy: false, help: "ios" });
});

test("a rejected deferred prompt shows guidance and is not prompted again", async () => {
  const c = createInstallController();
  const h = host();
  c.start(h);
  const event = deferredPrompt(() => Promise.reject(new Error("boom")));
  h.fire("beforeinstallprompt", event);
  await c.request();
  expect(c.getState()).toEqual({ installed: false, busy: false, help: "menu" });
  await c.request();
  expect(event.calls).toBe(1);
});

test("navigator.install() is preferred; a rejection never chains a second dialog in the same click", async () => {
  let calls = 0;
  const c = createInstallController();
  const h = host({
    install: () => {
      calls++;
      return Promise.reject(Object.assign(new Error("bad"), { name: "DataError" }));
    },
  });
  c.start(h);
  const event = deferredPrompt({ outcome: "accepted" });
  h.fire("beforeinstallprompt", event);
  await c.request();
  expect(calls).toBe(1);
  expect(event.calls).toBe(0);
  expect(c.getState()).toEqual({ installed: false, busy: false, help: "retry" });
  await c.request(); // a fresh click uses the deferred prompt
  expect(calls).toBe(1);
  expect(event.calls).toBe(1);
  expect(c.getState().installed).toBe(true);
});

test("navigator.install(): success installs, AbortError is a quiet cancel that can be retried", async () => {
  let next = () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" }));
  const c = createInstallController();
  c.start(host({ install: () => next() }));
  await c.request();
  expect(c.getState()).toEqual({ installed: false, busy: false, help: null });
  next = () => Promise.resolve({});
  await c.request();
  expect(c.getState().installed).toBe(true);
});

test("a synchronous navigator.install() throw falls back to the deferred prompt in the same click", async () => {
  const c = createInstallController();
  const h = host({
    install: () => {
      throw Object.assign(new Error("frame"), { name: "InvalidStateError" });
    },
  });
  c.start(h);
  const event = deferredPrompt({ outcome: "dismissed" });
  h.fire("beforeinstallprompt", event);
  await c.request();
  expect(event.calls).toBe(1);
  expect(c.getState().help).toBeNull();
});

test("standalone display and appinstalled mark the app installed and block prompts", async () => {
  const standalone = createInstallController();
  standalone.start(host({ standalone: true }));
  expect(standalone.getState().installed).toBe(true);

  const c = createInstallController();
  const h = host();
  c.start(h);
  const event = deferredPrompt({ outcome: "accepted" });
  h.fire("beforeinstallprompt", event);
  h.fire("appinstalled");
  expect(c.getState().installed).toBe(true);
  await c.request();
  expect(event.calls).toBe(0);
});
