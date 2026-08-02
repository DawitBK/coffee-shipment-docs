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
 * sharing app that stripped metadata), falls back to the file's own
 * `lastModified` — the real filesystem timestamp Android sets from the
 * camera's capture time — which reflects true chronology even when EXIF
 * is gone. Only if that's unavailable does it fall back to `fallbackOrder`
 * (the file's position within its share batch), which carries no real
 * timing information and is a last resort, not a real ordering signal:
 * gallery multi-select order does not reliably match capture order (many
 * Android galleries display/select newest-first).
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

  if (file instanceof File && file.lastModified) {
    return { capturedAt: file.lastModified, source: 'fallback-order' };
  }
  return { capturedAt: Date.now() + fallbackOrder, source: 'fallback-order' };
}
