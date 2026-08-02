export function isHeic(file: File | Blob, fileName?: string): boolean {
  const type = file.type.toLowerCase();
  if (type === 'image/heic' || type === 'image/heif') return true;
  const name = (fileName ?? (file instanceof File ? file.name : '')).toLowerCase();
  return name.endsWith('.heic') || name.endsWith('.heif');
}

/**
 * Android Chrome can't decode HEIF pixel data natively (unlike EXIF
 * metadata, which reads fine straight out of the HEIC container) — this
 * re-encodes to JPEG in pure JS so the photo can later be drawn to a
 * canvas / embedded in the PDF.
 */
export async function convertHeicToJpeg(file: File, quality = 0.85): Promise<File> {
  const heic2any = (await import('heic2any')).default;
  const result = await heic2any({ blob: file, toType: 'image/jpeg', quality });
  const blob = Array.isArray(result) ? result[0] : result;
  const newName = file.name.replace(/\.(heic|heif)$/i, '.jpg');
  return new File([blob], newName, { type: 'image/jpeg' });
}
