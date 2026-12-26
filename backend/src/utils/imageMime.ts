import path from 'path';

export type SupportedImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
export type SupportedDigitalMimeType =
  | SupportedImageMimeType
  | 'application/pdf'
  | 'application/zip';

export const ALLOWED_DIGITAL_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.zip',
]);

export function detectImageMimeType(buffer: Buffer): SupportedImageMimeType | undefined {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer.toString('ascii', 1, 4) === 'PNG' &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }

  return undefined;
}

export function detectDigitalAssetMimeType(
  buffer: Buffer,
  originalFilename?: string
): SupportedDigitalMimeType | undefined {
  if (originalFilename) {
    const ext = path.extname(originalFilename).toLowerCase();
    if (!ALLOWED_DIGITAL_EXTENSIONS.has(ext)) {
      return undefined;
    }
  }

  const imageMime = detectImageMimeType(buffer);
  if (imageMime) {
    return imageMime;
  }

  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    ((buffer[2] === 0x03 && buffer[3] === 0x04) || (buffer[2] === 0x05 && buffer[3] === 0x06))
  ) {
    return 'application/zip';
  }

  return undefined;
}
