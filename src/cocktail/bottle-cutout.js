import { readScan } from "./photos.js";

const size = 320;
function canvas(width, height) {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  return el;
}

// Discard unconnected background objects. Preserve the original pixels of
// the largest subject, including label text and highlights inside the glass.
export function subject(mask) {
  if (mask?.length !== size * size) return null;
  const labels = new Int32Array(mask.length);
  const queue = new Int32Array(mask.length);
  let group = 0,
    best;
  for (let start = 0; start < mask.length; start++) {
    if (labels[start] || !(mask[start] > 0.24)) continue;
    group++;
    let tail = 0,
      left = size,
      top = size,
      right = 0,
      bottom = 0,
      confident = 0;
    function add(i) {
      if (!labels[i] && mask[i] > 0.24) {
        labels[i] = group;
        queue[tail++] = i;
      }
    }
    add(start);
    for (let head = 0; head < tail; head++) {
      const i = queue[head],
        x = i % size,
        y = Math.floor(i / size);
      if (mask[i] > 0.65) confident++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x) add(i - 1);
      if (x < size - 1) add(i + 1);
      if (y) add(i - size);
      if (y < size - 1) add(i + size);
    }
    if (confident > (best?.confident ?? 0))
      best = {
        group,
        confident,
        left,
        top,
        width: right - left + 1,
        height: bottom - top + 1,
        area: tail,
      };
  }
  // An empty mask or a full-frame prediction would replace a usable photo
  // with blank paper or an unaltered background.
  if (
    !best ||
    best.confident < 0.01 * mask.length ||
    best.area > 0.94 * mask.length
  )
    return null;
  const alpha = new Uint8ClampedArray(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (labels[i] === best.group) alpha[i] = (mask[i] - 0.24) * 510;
  }
  // Glass reflections and white neck bands can leave small holes.
  for (let x = best.left; x < best.left + best.width; x++) {
    let previous = -1;
    for (let y = best.top; y < best.top + best.height; y++) {
      if (alpha[y * size + x] < 200) continue;
      if (previous >= 0 && y - previous <= size * 0.08)
        for (let row = previous + 1; row < y; row++)
          alpha[row * size + x] = 255;
      previous = y;
    }
  }
  return { ...best, alpha };
}

function compose(source, mask) {
  const region = subject(mask);
  if (
    !region ||
    region.height < size * 0.4 ||
    (source.height > source.width &&
      region.width * source.width > 1.1 * region.height * source.height)
  )
    throw Error("No distinct upright subject");
  const { left, top, width, height, alpha } = region;
  const matte = canvas(size, size);
  const ctx = matte.getContext("2d"),
    pixels = ctx.createImageData(size, size);
  for (let i = 0; i < alpha.length; i++) pixels.data[4 * i + 3] = alpha[i];
  ctx.putImageData(pixels, 0, 0);
  const out = canvas(256, 320);
  const c = out.getContext("2d");
  const sx = source.width / size,
    sy = source.height / size;
  const ratio = Math.min(246 / (width * sx), 310 / (height * sy));
  const w = width * sx * ratio,
    h = height * sy * ratio;
  const x = (out.width - w) / 2,
    y = (out.height - h) / 2;
  c.imageSmoothingQuality = "high";
  c.drawImage(source, left * sx, top * sy, width * sx, height * sy, x, y, w, h);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(matte, left, top, width, height, x, y, w, h);
  // White multiplies into the same cream paper as the product catalog.
  c.globalCompositeOperation = "destination-over";
  c.fillStyle = "white";
  c.fillRect(0, 0, out.width, out.height);
  const jpeg = out.toDataURL("image/jpeg", 0.9);
  if (jpeg.length > 90000 || jpeg.length < 100)
    throw Error("Invalid thumbnail");
  return jpeg;
}

// Run a single worker per bar, only on demand. Reuse its weights for a
// backfill, then promptly release the WASM heap on mobile or sign-out.
export function bottleCutter(signal) {
  let worker, idle;
  function close() {
    clearTimeout(idle);
    worker?.terminate();
    worker = undefined;
  }
  signal.addEventListener("abort", close, { once: true });
  return async (source) => {
    signal.throwIfAborted();
    const { canvas: original } = await readScan(source, signal);
    signal.throwIfAborted();
    clearTimeout(idle);
    const ctx = canvas(size, size).getContext("2d");
    ctx.drawImage(original, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    worker ??= new Worker("/cocktail-assets/bottle-mask.js", {
      type: "module",
    });
    try {
      const mask = await new Promise((resolve, reject) => {
        const timer = setTimeout(fail, 90000);
        const finish = () => {
          clearTimeout(timer);
          signal.removeEventListener("abort", fail);
          worker.onmessage = worker.onerror = worker.onmessageerror = null;
        };
        function fail() {
          if (worker) finish();
          else clearTimeout(timer);
          reject(Error("Background removal unavailable"));
        }
        signal.addEventListener("abort", fail, { once: true });
        worker.onerror = worker.onmessageerror = fail;
        worker.onmessage = ({ data }) => {
          if (!data.mask) return fail();
          finish();
          resolve(data.mask);
        };
        worker.postMessage(data, [data.buffer]);
      });
      signal.throwIfAborted();
      idle = setTimeout(close, 20000);
      return compose(original, mask);
    } catch (error) {
      close();
      throw error;
    }
  };
}
