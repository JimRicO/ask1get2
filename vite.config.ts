// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { build } from "vite";

// Build a tiny independent reader. A cold launch must not depend on the
// router's SSR response, private URLs, a token refresh or previously visited pages.
const output = "public/wv-offline";
await build({
  configFile: false,
  root: "src/offline",
  publicDir: false,
  base: "/wv-offline/",
  build: {
    outDir: "../../" + output,
    emptyOutDir: true,
    assetsDir: "",
    modulePreload: false,
  },
});
const files = [
  ...readdirSync(output).map((file) => "/wv-offline/" + file),
  "/manifest.json",
  ...readdirSync("public/icons")
    .filter((name) => name.startsWith("wv-"))
    .map((name) => "/icons/" + name),
  "/cocktail-assets/fonts/BodoniModa_400Regular.woff",
  "/cocktail-assets/fonts/DMSans_400Regular.woff",
  "/cocktail-assets/fonts/DMSans_700Bold.woff",
].sort();
const revision = createHash("sha256");
for (const file of [...files, "/cellar-sw.js"])
  revision.update(file).update(readFileSync("public" + file));
writeFileSync(
  output + "/precache.js",
  "self.archive = " +
    JSON.stringify({
      revision: revision.digest("hex").slice(0, 16),
      files,
      html: readFileSync(output + "/index.html", "utf8"),
    }) +
    ";\n",
);

// Tesseract resolves the language file by an exact name. Keep its assets on
// the same origin, out of the client bundle and off the network until a scan.
const reader = "public/cocktail-assets/reader-7";
mkdirSync(reader, { recursive: true });
for (const file of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js/dist/worker.min.js.LICENSE.txt",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/LICENSE",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
]) {
  copyFileSync("node_modules/" + file, reader + "/" + file.split("/").pop());
}
copyFileSync("node_modules/tesseract.js/LICENSE.md", reader + "/LICENSE.txt");

// Downloaded by the bottle worker only when there is no usable pack shot.
// The model and the single-threaded runtime are served from our own origin.
const cutout = "public/cocktail-assets/cutout-v1";
mkdirSync(cutout, { recursive: true });
for (const [from, to] of [
  ["@rmbg/model-u2netp/u2netp.onnx", "u2netp.onnx"],
  ["onnxruntime-web/dist/ort.wasm.bundle.min.mjs", "runtime.js"],
  [
    "onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
    "ort-wasm-simd-threaded.wasm",
  ],
]) {
  copyFileSync("node_modules/" + from, cutout + "/" + to);
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
