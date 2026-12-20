// Only a small, normalized RGB frame enters this worker. It never receives a
// storage URL, account data or a bottle name. See cutout-notices.txt.
import { env, InferenceSession, Tensor } from "./cutout-v1/runtime.js";

const asset = (name) => new URL("./cutout-v1/" + name, import.meta.url).href;
env.wasm.numThreads = 1;
env.wasm.wasmPaths = { wasm: asset("ort-wasm-simd-threaded.wasm") };
let session;
const size = 320;
const area = size * size;

// The U2NETP export takes RGB channels in separate planes, normalized with
// the training set mean and standard deviation.
function input(rgba) {
  const values = new Float32Array(3 * area);
  // Lift shadows for detection only. Render from the original exposure.
  let light = 0;
  for (let i = 0; i < rgba.length; i += 4)
    light += rgba[i] + rgba[i + 1] + rgba[i + 2];
  if (light / (area * 3) < 64) {
    const curve = Uint8ClampedArray.from(
      { length: 256 },
      (_, v) => 255 * Math.sqrt(v / 255),
    );
    for (let i = 0; i < rgba.length; i++) rgba[i] = curve[rgba[i]];
  }
  for (let i = 0; i < area; i++) {
    values[i] = (rgba[4 * i] / 255 - 0.485) / 0.229;
    values[i + area] = (rgba[4 * i + 1] / 255 - 0.456) / 0.224;
    values[i + area * 2] = (rgba[4 * i + 2] / 255 - 0.406) / 0.225;
  }
  return new Tensor("float32", values, [1, 3, size, size]);
}

self.onmessage = async ({ data }) => {
  try {
    session ??= await InferenceSession.create(asset("u2netp.onnx"), {
      executionProviders: ["wasm"],
    });
    const output = session.outputNames[0];
    const result = await session.run({ [session.inputNames[0]]: input(data) }, [
      output,
    ]);
    const mask = result[output].data.slice();
    self.postMessage({ mask }, [mask.buffer]);
  } catch {
    self.postMessage({ error: true });
  }
};
