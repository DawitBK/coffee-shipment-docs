import ExifReader from 'exifreader';

export interface CaptureTimeResult {
  capturedAt: number;
  source: 'exif' | 'fallback-order';
}

// EXIF datetime tags look like "YYYY:MM:DD HH:MM:SS".
function parseExifDateTime(value: string): number | null {
  const match = value.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const date = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Reads a photo's EXIF capture timestamp. If missing (screenshots, or a
 * sharing app that stripped metadata), falls back to `fallbackOrder` —
 * the file's position within its share batch — offset from "now" so
 * fallback photos still sort in received order relative to each other
 * and relative to already-stored EXIF-dated photos in the same session.
 */
export async function extractCapturedAt(file: File | Blob, fallbackOrder: number): Promise<CaptureTimeResult> {
  try {
    const buffer = await file.arrayBuffer();
    const tags = ExifReader.load(buffer, { expanded: true });
    const exifTags = tags.exif ?? {};
    const raw =
      (exifTags.DateTimeOriginal as { description?: string } | undefined)?.description ??
      (exifTags.DateTimeDigitized as { description?: string } | undefined)?.description ??
      (exifTags.DateTime as { description?: string } | undefined)?.description;
    if (raw) {
      const parsed = parseExifDateTime(raw);
      if (parsed !== null) {
        return { capturedAt: parsed, source: 'exif' };
      }
    }
  } catch {
    // Unreadable/corrupt EXIF — fall through to the fallback below.
  }
  return { capturedAt: Date.now() + fallbackOrder, source: 'fallback-order' };
}
