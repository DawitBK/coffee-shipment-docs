import imageCompression from 'browser-image-compression';

/**
 * Downscale/recompress a photo before it's stored or embedded in a PDF.
 * Full-res Android camera photos (often 8+ MB, 12MP+) would otherwise
 * balloon PDF size and generation time across multiple cert sections.
 */
export async function compressForEmbedding(file: File): Promise<Blob> {
  return imageCompression(file, {
    maxWidthOrHeight: 1600,
    initialQuality: 0.7,
    useWebWorker: true,
    fileType: 'image/jpeg',
  });
}

export async function makeThumbnail(file: File): Promise<Blob> {
  return imageCompression(file, {
    maxWidthOrHeight: 320,
    initialQuality: 0.6,
    useWebWorker: true,
    fileType: 'image/jpeg',
  });
}
