import type { SavedImage } from "./db";
const MAX_IMPORT = 10 * 1024 * 1024;
export async function validateImport(file: File): Promise<Blob> {
  if (!file.size || file.size > MAX_IMPORT)
    throw new Error("Choose an image smaller than 10 MB.");
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const jpeg = head[0] === 255 && head[1] === 216 && head[2] === 255;
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every(
    (byte, i) => head[i] === byte,
  );
  const webp =
    String.fromCharCode(...head.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...head.slice(8, 12)) === "WEBP";
  if (!jpeg && !png && !webp)
    throw new Error(
      "Choose a JPEG, PNG, or WebP image. SVG and other file types are not imported.",
    );
  const blob = new Blob([await file.arrayBuffer()], {
    type: jpeg ? "image/jpeg" : png ? "image/png" : "image/webp",
  });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 32_000_000)
      throw new Error("Choose an image with fewer than 32 million pixels.");
  } catch {
    throw new Error(
      "This image could not be opened, or its dimensions are too large.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
  return blob;
}
export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export async function exportImage(image: SavedImage) {
  const extension =
    image.blob.type === "image/png"
      ? "png"
      : image.blob.type === "image/webp"
        ? "webp"
        : "jpg";
  const file = new File([image.blob], `sidequest-${image.id}.${extension}`, {
    type: image.blob.type,
  });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: "Sidequest image",
        text: image.prompt,
      });
      return;
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
    }
  }
  download(file, file.name);
}
