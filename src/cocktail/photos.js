import { normalizeImageOrientation } from "../lib/normalizeImageOrientation";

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
