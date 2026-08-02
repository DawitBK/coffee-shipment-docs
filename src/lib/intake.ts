import { extractCapturedAt } from './exif';
import { isHeic, convertHeicToJpeg } from './heic';
import { compressForEmbedding, makeThumbnail } from './imageResize';

export interface ProcessedPhoto {
  originalFileName: string;
  mimeType: string;
  fileBlob: Blob;
  thumbnailBlob: Blob;
  capturedAt: number;
  exifSource: 'exif' | 'fallback-order';
  receivedOrder: number;
}

/**
 * Turns raw incoming files (from the share-target intercept, or the plain
 * upload-form fallback) into ready-to-store photo records: EXIF timestamp
 * read from the original bytes, HEIC converted to JPEG so it can later be
 * drawn/embedded, then downscaled for storage + a small thumbnail for
 * on-screen review lists.
 */
export async function processIncomingFiles(files: File[]): Promise<ProcessedPhoto[]> {
  const results: ProcessedPhoto[] = [];
  for (let i = 0; i < files.length; i++) {
    const original = files[i];
    const { capturedAt, source } = await extractCapturedAt(original, i);

    const decodable = isHeic(original) ? await convertHeicToJpeg(original) : original;

    const [fileBlob, thumbnailBlob] = await Promise.all([
      compressForEmbedding(decodable),
      makeThumbnail(decodable),
    ]);

    results.push({
      originalFileName: original.name,
      mimeType: fileBlob.type || 'image/jpeg',
      fileBlob,
      thumbnailBlob,
      capturedAt,
      exifSource: source,
      receivedOrder: i,
    });
  }
  return results;
}
