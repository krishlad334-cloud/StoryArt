import crypto from 'crypto';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFStream,
} from 'pdf-lib';
import zlib from 'zlib';
import { detectImageMimeType } from '../utils/imageMime';

export interface ExtractedPdfImage {
  index: number;
  width: number;
  height: number;
  mimeType: 'image/jpeg' | 'image/png';
  orientation: 'portrait' | 'landscape' | 'square' | 'panoramic';
  buffer: Buffer;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterPngScanlines(
  decompressed: Buffer,
  width: number,
  height: number,
  channels: number
): Buffer | null {
  const rowBytes = width * channels;
  if (decompressed.length >= height * (rowBytes + 1)) {
    const out = Buffer.alloc(height * rowBytes);
    let inPos = 0;
    for (let y = 0; y < height; y += 1) {
      const filterType = decompressed[inPos];
      inPos += 1;
      const outRowOffset = y * rowBytes;
      const prevRowOffset = (y - 1) * rowBytes;

      if (filterType > 4) {
        // Not PNG-filtered rows; return raw slice fallback below
        return decompressed.subarray(0, height * rowBytes);
      }

      for (let x = 0; x < rowBytes; x += 1) {
        const rawByte = decompressed[inPos + x] ?? 0;
        const a = x >= channels ? out[outRowOffset + x - channels] : 0;
        const b = y > 0 ? out[prevRowOffset + x] : 0;
        const c = y > 0 && x >= channels ? out[prevRowOffset + x - channels] : 0;

        let val = rawByte;
        if (filterType === 1) val = (rawByte + a) & 0xff;
        else if (filterType === 2) val = (rawByte + b) & 0xff;
        else if (filterType === 3) val = (rawByte + ((a + b) >> 1)) & 0xff;
        else if (filterType === 4) val = (rawByte + paethPredictor(a, b, c)) & 0xff;

        out[outRowOffset + x] = val;
      }
      inPos += rowBytes;
    }
    return out;
  }

  if (decompressed.length >= height * rowBytes) {
    return decompressed.subarray(0, height * rowBytes);
  }
  return null;
}

function encodeRawPixelsToPng(params: {
  pixels: Buffer;
  width: number;
  height: number;
  colorType: 0 | 2 | 6; // 0 = Gray, 2 = RGB, 6 = RGBA
  channels: number;
}): Buffer {
  const { pixels, width, height, colorType, channels } = params;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = width * channels;
  const rawWithFilter = Buffer.alloc(height * (rowStride + 1));
  for (let y = 0; y < height; y += 1) {
    const srcStart = y * rowStride;
    const dstStart = y * (rowStride + 1);
    rawWithFilter[dstStart] = 0; // filter type 0 (None)
    pixels.copy(rawWithFilter, dstStart + 1, srcStart, srcStart + rowStride);
  }

  const compressedIdat = zlib.deflateSync(rawWithFilter, { level: 6 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressedIdat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function getFilterNames(dict: PDFDict): string[] {
  const filter = dict.get(PDFName.of('Filter'));
  if (!filter) return [];
  if (filter instanceof PDFName) return [filter.decodeText()];
  if (filter instanceof PDFArray) {
    const out: string[] = [];
    for (let i = 0; i < filter.size(); i += 1) {
      const item = filter.get(i);
      if (item instanceof PDFName) out.push(item.decodeText());
    }
    return out;
  }
  return [];
}

function resolveColorSpaceInfo(
  pdfDoc: PDFDocument,
  dict: PDFDict
): { kind: 'rgb' | 'gray' | 'cmyk' | 'indexed' | 'unknown'; palette?: Buffer } {
  const cs = pdfDoc.context.lookup(dict.get(PDFName.of('ColorSpace')));
  if (cs instanceof PDFName) {
    const name = cs.decodeText();
    if (name === 'DeviceRGB') return { kind: 'rgb' };
    if (name === 'DeviceGray') return { kind: 'gray' };
    if (name === 'DeviceCMYK') return { kind: 'cmyk' };
    return { kind: 'unknown' };
  }
  if (cs instanceof PDFArray && cs.size() > 0) {
    const first = pdfDoc.context.lookup(cs.get(0));
    if (first instanceof PDFName) {
      const name = first.decodeText();
      if (name === 'ICCBased' && cs.size() >= 2) {
        const profile = pdfDoc.context.lookup(cs.get(1));
        if (profile instanceof PDFStream) {
          const n = profile.dict.get(PDFName.of('N'));
          const components = n instanceof PDFNumber ? n.asNumber() : 0;
          if (components === 3) return { kind: 'rgb' };
          if (components === 1) return { kind: 'gray' };
          if (components === 4) return { kind: 'cmyk' };
        }
      }
      if (name === 'Indexed' && cs.size() >= 4) {
        const baseCs = pdfDoc.context.lookup(cs.get(1));
        const isRgbBase =
          baseCs instanceof PDFName && baseCs.decodeText() === 'DeviceRGB';
        const lookupObj = pdfDoc.context.lookup(cs.get(3));
        if (isRgbBase) {
          if (lookupObj instanceof PDFRawStream) {
            try {
              const filters = getFilterNames(lookupObj.dict);
              const bytes = Buffer.from(lookupObj.contents);
              const palette = filters.includes('FlateDecode')
                ? zlib.inflateSync(bytes)
                : bytes;
              return { kind: 'indexed', palette };
            } catch {
              return { kind: 'unknown' };
            }
          }
          if (lookupObj && 'asBytes' in lookupObj && typeof lookupObj.asBytes === 'function') {
            return { kind: 'indexed', palette: Buffer.from(lookupObj.asBytes()) };
          }
        }
      }
    }
  }
  return { kind: 'unknown' };
}

export function inferOrientationFromDimensions(
  width: number,
  height: number
): 'portrait' | 'landscape' | 'square' | 'panoramic' {
  if (!width || !height) return 'portrait';
  const ratio = width / height;
  if (ratio >= 1.75) return 'panoramic';
  if (ratio >= 1.12) return 'landscape';
  if (ratio <= 0.89) return 'portrait';
  return 'square';
}

export async function extractImagesFromPdfBuffer(
  pdfBuffer: Buffer,
  options: { maxImages?: number; minWidth?: number; minHeight?: number } = {}
): Promise<ExtractedPdfImage[]> {
  const maxImages = options.maxImages ?? 100;
  const minWidth = options.minWidth ?? 96;
  const minHeight = options.minHeight ?? 96;

  if (pdfBuffer.length < 5 || pdfBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('INVALID_PDF_HEADER');
  }

  const pdfDoc = await PDFDocument.load(pdfBuffer, {
    ignoreEncryption: true,
    updateMetadata: false,
  });

  const extracted: ExtractedPdfImage[] = [];
  const seenDigests = new Set<string>();

  for (const [, obj] of pdfDoc.context.enumerateIndirectObjects()) {
    if (extracted.length >= maxImages) break;
    if (!(obj instanceof PDFRawStream)) continue;

    const dict = obj.dict;
    const subtype = dict.get(PDFName.of('Subtype'));
    if (!(subtype instanceof PDFName) || subtype.decodeText() !== 'Image') continue;

    const widthObj = dict.get(PDFName.of('Width'));
    const heightObj = dict.get(PDFName.of('Height'));
    const width = widthObj instanceof PDFNumber ? widthObj.asNumber() : 0;
    const height = heightObj instanceof PDFNumber ? heightObj.asNumber() : 0;

    if (width < minWidth || height < minHeight || width > 12000 || height > 12000) {
      continue;
    }

    const bpcObj = dict.get(PDFName.of('BitsPerComponent'));
    const bitsPerComponent = bpcObj instanceof PDFNumber ? bpcObj.asNumber() : 8;
    const filters = getFilterNames(dict);
    const csInfo = resolveColorSpaceInfo(pdfDoc, dict);
    const rawBytes = Buffer.from(obj.contents);

    let finalBuffer: Buffer | null = null;
    let finalMime: 'image/jpeg' | 'image/png' | null = null;

    if (filters.includes('DCTDecode') && csInfo.kind !== 'cmyk') {
      const jpegData = filters[0] === 'FlateDecode' ? zlib.inflateSync(rawBytes) : rawBytes;
      if (detectImageMimeType(jpegData) === 'image/jpeg') {
        finalBuffer = jpegData;
        finalMime = 'image/jpeg';
      }
    } else if (filters.length === 1 && filters[0] === 'FlateDecode' && bitsPerComponent === 8) {
      try {
        const inflated = zlib.inflateSync(rawBytes);
        const decodeParms = pdfDoc.context.lookup(dict.get(PDFName.of('DecodeParms')));
        const predictorObj =
          decodeParms instanceof PDFDict ? decodeParms.get(PDFName.of('Predictor')) : undefined;
        const predictor = predictorObj instanceof PDFNumber ? predictorObj.asNumber() : 1;

        if (csInfo.kind === 'rgb') {
          const pixels =
            predictor >= 10
              ? unfilterPngScanlines(inflated, width, height, 3)
              : inflated.length >= width * height * 3
                ? inflated.subarray(0, width * height * 3)
                : null;
          if (pixels) {
            finalBuffer = encodeRawPixelsToPng({
              pixels,
              width,
              height,
              colorType: 2,
              channels: 3,
            });
            finalMime = 'image/png';
          }
        } else if (csInfo.kind === 'gray') {
          const pixels =
            predictor >= 10
              ? unfilterPngScanlines(inflated, width, height, 1)
              : inflated.length >= width * height
                ? inflated.subarray(0, width * height)
                : null;
          if (pixels) {
            finalBuffer = encodeRawPixelsToPng({
              pixels,
              width,
              height,
              colorType: 0,
              channels: 1,
            });
            finalMime = 'image/png';
          }
        } else if (csInfo.kind === 'indexed' && csInfo.palette && csInfo.palette.length >= 3) {
          const idxPixels =
            predictor >= 10
              ? unfilterPngScanlines(inflated, width, height, 1)
              : inflated.length >= width * height
                ? inflated.subarray(0, width * height)
                : null;
          if (idxPixels) {
            const rgbPixels = Buffer.alloc(width * height * 3);
            const maxColorIdx = Math.floor(csInfo.palette.length / 3) - 1;
            for (let p = 0; p < width * height; p += 1) {
              const colorIdx = Math.min(maxColorIdx, idxPixels[p] ?? 0);
              rgbPixels[p * 3] = csInfo.palette[colorIdx * 3];
              rgbPixels[p * 3 + 1] = csInfo.palette[colorIdx * 3 + 1];
              rgbPixels[p * 3 + 2] = csInfo.palette[colorIdx * 3 + 2];
            }
            finalBuffer = encodeRawPixelsToPng({
              pixels: rgbPixels,
              width,
              height,
              colorType: 2,
              channels: 3,
            });
            finalMime = 'image/png';
          }
        }
      } catch {
        // Ignore non-standard compressed streams so valid images continue extracting
      }
    }

    if (!finalBuffer || !finalMime) continue;
    if (detectImageMimeType(finalBuffer) !== finalMime) continue;

    const digest = crypto.createHash('sha256').update(finalBuffer).digest('hex');
    if (seenDigests.has(digest)) continue;
    seenDigests.add(digest);

    extracted.push({
      index: extracted.length + 1,
      width,
      height,
      mimeType: finalMime,
      orientation: inferOrientationFromDimensions(width, height),
      buffer: finalBuffer,
    });
  }

  return extracted;
}
