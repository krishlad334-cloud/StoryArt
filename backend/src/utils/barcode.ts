import zlib from 'zlib';

/**
 * Standard ISO/IEC 15417 Code 128 bar-width module patterns (codes 0..106).
 * Every symbol except 106 (Stop, 13 modules) is 6 alternating bar/space widths summing to 11.
 */
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

const sanitizeCode128BValue = (raw: string): string => {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^\x20-\x7e]/g, '');
  return cleaned.length > 0 ? cleaned.slice(0, 48) : 'STORYART';
};

/** Encode printable ASCII text into binary Code 128-B bar modules (1 = black bar, 0 = white space). */
export function encodeCode128BModules(rawValue: string): { value: string; modules: number[] } {
  const value = sanitizeCode128BValue(rawValue);
  const startCode = 104; // Start Code B
  const codes: number[] = [startCode];
  let checksum = startCode;

  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i) - 32;
    codes.push(code);
    checksum += code * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop symbol

  const modules: number[] = [];
  for (const symbol of codes) {
    const pattern = CODE128_PATTERNS[symbol];
    for (let idx = 0; idx < pattern.length; idx += 1) {
      const width = Number(pattern[idx]);
      const bit = idx % 2 === 0 ? 1 : 0;
      for (let repeat = 0; repeat < width; repeat += 1) {
        modules.push(bit);
      }
    }
  }

  return { value, modules };
}

const crc32Table = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (buf: Buffer): number => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = crc32Table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
};

const pngChunk = (type: string, data: Buffer): Buffer => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
};

/** Generate a lossless grayscale PNG buffer of a Code 128-B barcode for PDFs & email CID attachments. */
export function generateCode128Png(
  rawValue: string,
  options?: { moduleWidth?: number; height?: number; marginModules?: number }
): Buffer {
  const { modules } = encodeCode128BModules(rawValue);
  const moduleWidth = Math.max(1, Math.min(4, options?.moduleWidth ?? 2));
  const height = Math.max(24, Math.min(120, options?.height ?? 44));
  const marginModules = Math.max(4, options?.marginModules ?? 8);

  const width = (modules.length + marginModules * 2) * moduleWidth;
  const rowByteLength = 1 + width; // Filter byte (0) + grayscale bytes
  const rawScanlines = Buffer.alloc(rowByteLength * height, 255);

  const singleRow = Buffer.alloc(rowByteLength, 255);
  singleRow[0] = 0;
  for (let mIdx = 0; mIdx < modules.length; mIdx += 1) {
    if (modules[mIdx] === 1) {
      const startX = 1 + (marginModules + mIdx) * moduleWidth;
      for (let px = 0; px < moduleWidth; px += 1) {
        singleRow[startX + px] = 17; // Deep slate-black bar (#111)
      }
    }
  }

  for (let y = 0; y < height; y += 1) {
    singleRow.copy(rawScanlines, y * rowByteLength);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit grayscale
  ihdr[9] = 0; // Color type 0 (Grayscale)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(rawScanlines, { level: 6 });

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Render an email-safe HTML table representation of a Code 128-B barcode.
 * Works consistently across Gmail, Outlook, Brevo API, Resend API, and SMTP without broken SVG/CID tags.
 */
export function generateCode128EmailHtml(
  rawValue: string,
  options?: { modulePx?: number; heightPx?: number }
): string {
  const { value, modules } = encodeCode128BModules(rawValue);
  const modulePx = Math.max(1, Math.min(3, options?.modulePx ?? 1));
  const heightPx = Math.max(18, Math.min(60, options?.heightPx ?? 28));

  const runs: Array<{ dark: boolean; count: number }> = [];
  for (const bit of modules) {
    const dark = bit === 1;
    const prev = runs[runs.length - 1];
    if (prev && prev.dark === dark) {
      prev.count += 1;
    } else {
      runs.push({ dark, count: 1 });
    }
  }

  const cells = runs
    .map(
      (run) =>
        `<td width="${run.count * modulePx}" height="${heightPx}" bgcolor="${
          run.dark ? '#111827' : '#FFFFFF'
        }" style="width:${run.count * modulePx}px;height:${heightPx}px;background:${
          run.dark ? '#111827' : '#FFFFFF'
        };padding:0;margin:0;font-size:0;line-height:0;">&nbsp;</td>`
    )
    .join('');

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" aria-label="Barcode ${value}" style="border-collapse:collapse;background:#FFFFFF;border:1px solid #EAE2D3;display:inline-table;"><tr><td style="padding:4px 8px;background:#FFFFFF;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>${cells}</tr></table></td></tr></table>`;
}
