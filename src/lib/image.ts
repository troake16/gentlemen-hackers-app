export interface Shrunk {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Resize a photo in the browser and re-encode it as JPEG, once per requested size,
 * so uploads from a phone stay small and fast. Decodes the file only once (iPhone
 * Safari has tight canvas memory limits). Keeps the aspect ratio and never scales up.
 * EXIF orientation is applied by createImageBitmap, and HEIC decodes in Safari.
 */
export async function shrinkImageSizes(file: Blob, sizes: { max: number; quality: number }[]): Promise<Shrunk[]> {
  const bmp = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    const out: Shrunk[] = [];
    for (const { max, quality } of sizes) {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const width = Math.round(bmp.width * k);
      const height = Math.round(bmp.height * k);
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, 0, 0, width, height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that photo"))), "image/jpeg", quality),
      );
      out.push({ blob, width, height });
    }
    return out;
  } finally {
    bmp.close();
    canvas.width = canvas.height = 0; // release the backing store right away on iOS
  }
}

/** One resized JPEG (see shrinkImageSizes). */
export async function shrinkImage(file: Blob, max = 1600, quality = 0.85): Promise<Shrunk> {
  return (await shrinkImageSizes(file, [{ max, quality }]))[0];
}
