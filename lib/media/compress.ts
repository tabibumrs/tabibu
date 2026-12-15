import { Image } from "react-native-compressor";
import type { LocalFile } from "@/types/files";

/** Longest edge an uploaded photo keeps — plenty for a full-screen viewer
 * and a zoomed ID scan, a fraction of a raw camera frame. */
export const MAX_IMAGE_EDGE = 2048;

/**
 * Shrinks a picked image before upload (react-native-compressor: resize to
 * MAX_IMAGE_EDGE, re-encode as JPEG). Anything that isn't a raster photo —
 * PDFs, office documents, GIFs — passes through untouched. Never throws: a
 * failed compression just uploads the original.
 */
export async function compressForUpload(file: LocalFile): Promise<LocalFile> {
  if (!isCompressibleImage(file.mimeType)) return file;
  try {
    const uri = await Image.compress(file.uri, {
      compressionMethod: "manual",
      maxWidth: MAX_IMAGE_EDGE,
      maxHeight: MAX_IMAGE_EDGE,
      quality: 0.8,
      output: "jpg",
    });
    return {
      uri,
      name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
      mimeType: "image/jpeg",
    };
  } catch {
    return file;
  }
}

export function isCompressibleImage(mimeType: string): boolean {
  return /^image\/(jpe?g|png|webp|heic|heif)$/i.test(mimeType);
}
