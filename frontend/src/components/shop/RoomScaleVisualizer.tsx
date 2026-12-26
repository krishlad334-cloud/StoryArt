'use client';

import React, { useMemo, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { SafeImage } from '@/components/ui/SafeImage';
import { cn } from '@/lib/utils';

interface Props {
  title: string;
  imageUrl: string;
  sizeLabel?: string;
  orientation?: 'portrait' | 'landscape' | 'square' | 'panoramic';
  isRollerBlind?: boolean;
}

const WALL_PRESETS = [
  { key: 'ivory', label: 'Warm Ivory', bg: 'bg-[#F3ECE0]', wainscot: 'border-[#E2D6C3]' },
  { key: 'sage', label: 'Sage Plaster', bg: 'bg-[#E5ECE4]', wainscot: 'border-[#CBD8C9]' },
  { key: 'clay', label: 'Soft Clay', bg: 'bg-[#EFE2D5]', wainscot: 'border-[#DFCABB]' },
] as const;

/** Parses dimensions like "24x36 in" or "36x60 in" into numeric inches for proportional room scale. */
function parseSizeInches(sizeLabel?: string, orientation?: string): { widthIn: number; heightIn: number } {
  if (sizeLabel) {
    const match = sizeLabel.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
    if (match) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
        if (orientation === 'landscape' || orientation === 'panoramic') {
          return { widthIn: Math.max(a, b), heightIn: Math.min(a, b) };
        }
        return { widthIn: Math.min(a, b), heightIn: Math.max(a, b) };
      }
    }
  }
  if (orientation === 'square') return { widthIn: 24, heightIn: 24 };
  if (orientation === 'landscape') return { widthIn: 36, heightIn: 24 };
  if (orientation === 'panoramic') return { widthIn: 48, heightIn: 24 };
  return { widthIn: 24, heightIn: 36 };
}

/** Displays a proportional wall mockup above an 84-inch sofa so buyers can judge canvas scale cleanly. */
export function RoomScaleVisualizer({
  title,
  imageUrl,
  sizeLabel,
  orientation = 'portrait',
  isRollerBlind = false,
}: Props) {
  const [wallKey, setWallKey] = useState<(typeof WALL_PRESETS)[number]['key']>('ivory');

  const wallStyle = WALL_PRESETS.find((w) => w.key === wallKey) || WALL_PRESETS[0];

  const dims = useMemo(() => {
    const { widthIn, heightIn } = parseSizeInches(sizeLabel, orientation);
    // An 84-inch 3-seat sofa occupies ~68% of scene width on our visual room stage
    const sofaRefInches = 84;
    const widthPct = Math.min(64, Math.max(14, (widthIn / sofaRefInches) * 62));
    const aspectRatio = `${widthIn} / ${heightIn}`;
    return { widthIn, heightIn, widthPct, aspectRatio };
  }, [sizeLabel, orientation]);

  return (
    <div className="mt-4 overflow-hidden rounded-[4px] border border-border bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-brown">
          <Maximize2 className="h-3.5 w-3.5 text-terracotta" />
          {isRollerBlind ? 'Window Scale Preview' : 'Room Scale Preview'} ({sizeLabel || `${dims.widthIn}×${dims.heightIn} in`})
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-brown-muted">Wall:</span>
          {WALL_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => setWallKey(preset.key)}
              title={preset.label}
              aria-label={`Preview on ${preset.label} wall`}
              className={cn(
                'h-5 w-5 rounded-full border transition-transform',
                preset.bg,
                wallKey === preset.key ? 'scale-110 border-brown ring-1 ring-brown' : 'border-border'
              )}
            />
          ))}
        </div>
      </div>

      {/* Proportional Sunlit Room Wall Stage */}
      <div
        className={cn(
          'relative flex flex-col items-center justify-end px-6 pb-4 pt-6 transition-colors duration-300',
          wallStyle.bg
        )}
      >
        {/* Artwork / Canvas Mockup Scaled Relative to 84-inch Sofa */}
        <div
          style={{ width: `${dims.widthPct}%`, aspectRatio: dims.aspectRatio }}
          className="relative mb-4 max-h-[168px] min-h-[54px] overflow-hidden border border-[#DED4C4] bg-white shadow-[0_14px_26px_-8px_rgba(61,44,32,0.34)] transition-all duration-300"
        >
          <SafeImage
            src={imageUrl}
            fallbackSeed={title}
            alt={`${title} proportional wall scale preview — Story Art Studio`}
            width={600}
            height={750}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>

        {/* 84-inch Modern Sofa Reference Silhouette */}
        <div className="flex w-[68%] flex-col items-center">
          <div className="grid w-full grid-cols-3 gap-1 px-2">
            <div className="h-5 rounded-t-[4px] border border-[#D4C7B4] bg-[#FDFBF7]" />
            <div className="h-5 rounded-t-[4px] border border-[#D4C7B4] bg-[#FDFBF7]" />
            <div className="h-5 rounded-t-[4px] border border-[#D4C7B4] bg-[#FDFBF7]" />
          </div>
          <div className="h-5 w-full rounded-[3px] border border-[#CFC0AA] bg-[#FAF6EE] shadow-xs" />
          <div className="flex w-[86%] justify-between">
            <span className="h-1.5 w-2 rounded-b-[2px] bg-[#675548]" />
            <span className="h-1.5 w-2 rounded-b-[2px] bg-[#675548]" />
          </div>
        </div>

        <p className="mt-2.5 text-center text-[10px] tracking-wide text-brown-muted">
          Scaled proportionally above an 84&Prime; (7 ft) modern gallery sofa
        </p>
      </div>
    </div>
  );
}
