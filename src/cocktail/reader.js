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
    await worker.setParameters({
      tessedit_pageseg_mode: "6",
      preserve_interword_spaces: "1",
    });
    const result = await Promise.race([worker.recognize(canvas), expired]);
    return { text: result.data.text, confidence: result.data.confidence };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", interrupted);
    interrupted();
  }
}
