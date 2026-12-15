import type { LocalFile } from "@/types/files";

/** Longest edge an uploaded photo keeps — mirrors compress.ts. */
export const MAX_IMAGE_EDGE = 2048;

/**
 * Web counterpart of compress.ts — react-native-compressor is native-only,
 * so the browser resizes on a canvas and re-encodes as JPEG. Non-images
 * (and anything the browser can't decode, e.g. HEIC) pass through.
 */
export async function compressForUpload(file: LocalFile): Promise<LocalFile> {
  if (!isCompressibleImage(file.mimeType)) return file;
  try {
    const source = file.file ?? (await (await fetch(file.uri)).blob());
    const bitmap = await createImageBitmap(source);
    const scale = Math.min(
      1,
      MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")
      ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (!blob || (source.size && blob.size >= source.size)) return file;
    return {
      uri: URL.createObjectURL(blob),
      name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
      mimeType: "image/jpeg",
      size: blob.size,
      file: blob,
    };
  } catch {
    return file;
  }
}

export function isCompressibleImage(mimeType: string): boolean {
  return /^image\/(jpe?g|png|webp)$/i.test(mimeType);
}
