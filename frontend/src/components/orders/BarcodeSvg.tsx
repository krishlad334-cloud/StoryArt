'use client';

import React, { useMemo } from 'react';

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

function buildCode128Bars(raw: string): { sanitized: string; bars: Array<{ x: number; w: number }>; totalWidth: number } {
  const sanitized = String(raw || '')
    .trim()
    .replace(/[^\x20-\x7e]/g, '')
    .slice(0, 48) || 'STORYART';

  const startCode = 104;
  const codes: number[] = [startCode];
  let checksum = startCode;

  for (let i = 0; i < sanitized.length; i += 1) {
    const code = sanitized.charCodeAt(i) - 32;
    codes.push(code);
    checksum += code * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106);

  const quiet = 8;
  let cursor = quiet;
  const bars: Array<{ x: number; w: number }> = [];

  for (const symbol of codes) {
    const pattern = CODE128_PATTERNS[symbol];
    for (let idx = 0; idx < pattern.length; idx += 1) {
      const w = Number(pattern[idx]);
      if (idx % 2 === 0) {
        bars.push({ x: cursor, w });
      }
      cursor += w;
    }
  }

  return { sanitized, bars, totalWidth: cursor + quiet };
}

interface BarcodeSvgProps {
  value: string;
  height?: number;
  showValue?: boolean;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 36,
  showValue = true,
  className = '',
}: BarcodeSvgProps) {
  const encoded = useMemo(() => buildCode128Bars(value), [value]);

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${encoded.totalWidth} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Barcode for ${encoded.sanitized}`}
        className="w-full bg-white"
        style={{ height }}
      >
        <rect x={0} y={0} width={encoded.totalWidth} height={height} fill="#FFFFFF" />
        {encoded.bars.map((bar, i) => (
          <rect key={i} x={bar.x} y={0} width={bar.w} height={height} fill="#111827" />
        ))}
      </svg>
      {showValue && (
        <span className="mt-0.5 font-mono text-[8.5px] font-semibold tracking-[0.14em] text-[#111827]">
          {encoded.sanitized}
        </span>
      )}
    </div>
  );
}
