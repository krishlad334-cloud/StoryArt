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

export interface RasterImageDimensions {
  width: number;
  height: number;
  mimeType: SupportedImageMimeType;
}

/**
 * Read pixel width & height directly from PNG, JPEG, or WEBP headers without external decoders.
 */
export function readRasterImageDimensions(buffer: Buffer): RasterImageDimensions | null {
  const mimeType = detectImageMimeType(buffer);
  if (!mimeType) return null;

  if (mimeType === 'image/png' && buffer.length >= 24) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width > 0 && height > 0) {
      return { width, height, mimeType };
    }
    return null;
  }

  if (mimeType === 'image/jpeg') {
    let offset = 2;
    while (offset + 4 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      if (marker === 0xd9 || marker === 0xda) {
        break;
      }
      const segmentLen = buffer.readUInt16BE(offset + 2);
      if (segmentLen < 2 || offset + 2 + segmentLen > buffer.length) {
        break;
      }
      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;
      if (isSof && segmentLen >= 7) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        if (width > 0 && height > 0) {
          return { width, height, mimeType };
        }
      }
      offset += 2 + segmentLen;
    }
    return null;
  }

  if (mimeType === 'image/webp' && buffer.length >= 30) {
    const chunkTag = buffer.toString('ascii', 12, 16);
    if (chunkTag === 'VP8X' && buffer.length >= 30) {
      const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
      const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
      if (width > 0 && height > 0) return { width, height, mimeType };
    } else if (chunkTag === 'VP8L' && buffer.length >= 25) {
      const bits = buffer.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height, mimeType };
    } else if (chunkTag === 'VP8 ' && buffer.length >= 30) {
      const width = buffer.readUInt16LE(26) & 0x3fff;
      const height = buffer.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0) return { width, height, mimeType };
    }
  }

  return null;
}

/**
 * Proportionally fit an image inside a fixed card box while preserving aspect ratio.
 */
export function fitImageInBox(
  naturalWidth: number,
  naturalHeight: number,
  boxWidth: number,
  boxHeight: number
): { width: number; height: number; offsetX: number; offsetY: number } {
  const safeW = naturalWidth > 0 ? naturalWidth : boxWidth;
  const safeH = naturalHeight > 0 ? naturalHeight : boxHeight;
  const scale = Math.min(boxWidth / safeW, boxHeight / safeH);
  const width = Math.max(1, safeW * scale);
  const height = Math.max(1, safeH * scale);
  return {
    width,
    height,
    offsetX: (boxWidth - width) / 2,
    offsetY: (boxHeight - height) / 2,
  };
}
