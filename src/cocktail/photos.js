import { normalizeImageOrientation } from "../lib/normalizeImageOrientation";

// The shadow DOM can clear a change event's target as soon as dispatch ends.
// Pass the selection itself to the async editor and allow same-file retries.
export function bindPhotoInput(button, input, receive) {
  button.onclick = () => input.click();
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const fromLibrary = input.id === "upload";
    input.value = "";
    return receive(file, fromLibrary);
  };
}

export async function preparePhoto(file) {
  if (!file || file.size > 32 * 1024 * 1024)
    throw Error("Choose a photo smaller than 32 MB.");
  const source = new Image();
  const url = URL.createObjectURL(await normalizeImageOrientation(file));
  try {
    source.src = url;
    await source.decode();
    const canvas = document.createElement("canvas");
    const ratio = Math.min(
      1,
      1600 / Math.max(source.naturalWidth, source.naturalHeight),
    );
    canvas.width = Math.round(source.naturalWidth * ratio);
    canvas.height = Math.round(source.naturalHeight * ratio);
    const c = canvas.getContext("2d");
    c.fillStyle = "white";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(source, 0, 0, canvas.width, canvas.height);
    let jpeg = canvas.toDataURL("image/jpeg", 0.84);
    if (jpeg.length > 1450000) jpeg = canvas.toDataURL("image/jpeg", 0.64);
    if (jpeg.length > 1450000 || jpeg.length < 40) throw Error();
    return { canvas, jpeg };
  } catch {
    throw Error("Couldn’t open this photo. Try a smaller JPEG or PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Shared by the on-device cutout and the explicitly requested cellar tool.
// Only the browser ever receives the private signed URL.
export async function readScan(source, signal) {
  const original = await fetch(source, { signal, cache: "no-store" });
  if (!original.ok) throw Error("Photo not available");
  const input = await preparePhoto(
    new File([await original.blob()], "scan.jpg", { type: "image/jpeg" }),
  );
  signal.throwIfAborted();
  return input;
}

export async function cleanedThumbnail(source, clean, signal) {
  const input = await readScan(source, signal);
  const output = await clean(input.jpeg);
  signal.throwIfAborted();
  if (
    typeof output !== "string" ||
    output.length > 16000000 ||
    !/^data:image\/(?:png|jpe?g|webp);base64,/i.test(output)
  )
    throw Error("Invalid preview");
  const blob = await (await fetch(output, { signal })).blob();
  const { canvas } = await preparePhoto(
    new File([blob], "bottle.png", { type: blob.type }),
  );
  const thumb = document.createElement("canvas");
  const ratio = Math.min(1, 320 / Math.max(canvas.width, canvas.height));
  thumb.width = Math.max(1, Math.round(canvas.width * ratio));
  thumb.height = Math.max(1, Math.round(canvas.height * ratio));
  thumb.getContext("2d").drawImage(canvas, 0, 0, thumb.width, thumb.height);
  const small = thumb.toDataURL("image/jpeg", 0.85);
  if (small.length > 90000 || small.length < 100)
    throw Error("Invalid thumbnail");
  return small;
}
