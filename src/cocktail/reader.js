import { createWorker } from "tesseract.js";
const assets = "/cocktail-assets/reader-7/";

// All OCR runs on this device. Load the worker only after a deliberate scan.
export async function readMenu(canvas, signal, progress) {
  signal.throwIfAborted();
  let worker, timer;
  const interrupted = () => {
    void worker?.terminate();
  };
  signal.addEventListener("abort", interrupted, { once: true });
  try {
    const initialized = createWorker("eng", 1, {
      workerPath: assets + "worker.min.js",
      workerBlobURL: false,
      corePath: assets + "tesseract-core-lstm.wasm.js",
      langPath: assets,
      cacheMethod: "none",
      logger: ({ status, progress: value }) => {
        if (status === "recognizing text" && !signal.aborted)
          progress(Math.round(value * 100));
      },
    });
    const expired = new Promise((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            Error("Reading timed out. Try a sharper crop or paste the menu."),
          ),
        55000,
      );
    });
    try {
      worker = await Promise.race([initialized, expired]);
    } finally {
      if (!worker) void initialized.then((w) => w.terminate()).catch(() => {});
    }
    signal.throwIfAborted();
    const input = readingCanvas(canvas);
    await worker.setParameters({
      tessedit_pageseg_mode: input.low ? "11" : "6",
      preserve_interword_spaces: "1",
    });
    const result = await Promise.race([
      worker.recognize(input.canvas),
      expired,
    ]);
    return { text: result.data.text, confidence: result.data.confidence };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", interrupted);
    interrupted();
  }
}

// Isolate the ink for OCR only. The color photo retained in the journal is untouched.
// A dark restaurant page can have very little contrast on the green/blue channels.
export function readingCanvas(input) {
  const w = input.width,
    h = input.height;
  const ctx = input.getContext("2d", { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data,
    hist = new Uint32Array(256);
  for (let j = 0; j < d.length; j += 4) {
    const value = Math.round(
      Math.max(d[j], d[j + 1], d[j + 2]) * 0.85 + d[j + 1] * 0.15,
    );
    d[j] = value;
    hist[value]++;
  }
  let level = 0,
    seen = 0;
  while (level < 255 && (seen += hist[level]) < w * h * 0.8) level++;
  const low = level < 210;
  if (!low) return { canvas: input, low };
  const min = Math.round(level * 0.44),
    gain = 255 / Math.max(30, Math.round(level * 0.73));
  for (let j = 0; j < d.length; j += 4)
    d[j] = d[j + 1] = d[j + 2] = (d[j] - min) * gain;
  // Estimate the text baseline by maximizing horizontal alignment of short ink edges.
  const xs = [],
    ys = [];
  for (let y = 6; y < h * 0.65 - 6; y++)
    for (let x = Math.floor(w * 0.12); x < w * 0.88; x += 2) {
      const i = (y * w + x) * 4;
      if (d[i] < 95 && d[i - w * 20] > 115 && d[i + w * 20] > 115) {
        xs.push(x - w / 2);
        ys.push(y);
      }
    }
  let best = 0,
    angle = 0;
  if (xs.length > 100)
    for (let a = -6; a <= 6.001; a += 0.2) {
      const shift = Math.tan((a * Math.PI) / 180);
      const rows = new Uint32Array(h + 2 * w);
      let score = 0;
      for (let i = 0; i < xs.length; i++)
        score += rows[Math.round(ys[i] + shift * xs[i]) + w]++;
      if (score > best) {
        best = score;
        angle = a;
      }
    }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").putImageData(image, 0, 0);
  if (Math.abs(angle) < 0.5) return { canvas, low };
  const aligned = document.createElement("canvas");
  aligned.width = w;
  aligned.height = h;
  const c = aligned.getContext("2d");
  c.translate(w / 2, h / 2);
  c.rotate((angle * Math.PI) / 180);
  c.drawImage(canvas, -w / 2, -h / 2);
  return { canvas: aligned, low };
}
