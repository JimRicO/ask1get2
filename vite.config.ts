// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

import { copyFileSync, mkdirSync } from "node:fs";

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

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
