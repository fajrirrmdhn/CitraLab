import { Crosshair } from 'lucide-react';
import { rgbToHsv, rgbToYCbCr } from '../algorithms/color';
import { luminance } from '../algorithms/utils';
import type { HoverPosition } from './ImageCanvas';
import { cn } from '../utils/format';

interface PixelSnapshot {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  gray: number;
  h: number;
  s: number;
  v: number;
  yCbCr: { y: number; cb: number; cr: number };
  hex: string;
}

function snapshot(image: ImageData, nx: number, ny: number): PixelSnapshot {
  const x = Math.max(0, Math.min(image.width - 1, Math.floor(nx * image.width)));
  const y = Math.max(0, Math.min(image.height - 1, Math.floor(ny * image.height)));
  const i = (y * image.width + x) * 4;
  const r = image.data[i];
  const g = image.data[i + 1];
  const b = image.data[i + 2];
  const hsv = rgbToHsv(r, g, b);
  const hex = `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  return {
    x,
    y,
    r,
    g,
    b,
    gray: Math.round(luminance(r, g, b)),
    h: hsv.h,
    s: hsv.s,
    v: hsv.v,
    yCbCr: rgbToYCbCr(r, g, b),
    hex,
  };
}

function ValueCard({
  title,
  data,
  highlight,
}: {
  title: string;
  data: PixelSnapshot;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border px-2.5 py-2',
        highlight ? 'border-accent/30 bg-accent/5' : 'border-app-border/60 bg-app-panel2/60',
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-app-muted">{title}</span>
        <span className="mono text-[10.5px] text-app-muted">
          (x {data.x}, y {data.y})
        </span>
      </div>
      <div className="flex items-start gap-2.5">
        <span
          className="mt-0.5 h-8 w-8 shrink-0 rounded-md border border-white/15 shadow-inner"
          style={{ backgroundColor: `rgb(${data.r}, ${data.g}, ${data.b})` }}
        />
        <div className="min-w-0 flex-1 space-y-0.5 text-[10.5px] leading-snug">
          <p className="mono text-app-text">
            RGB <span className="text-accent">{data.r}</span>,{' '}
            <span className="text-mint">{data.g}</span>, <span className="text-amber-300">{data.b}</span>
            <span className="ml-1 text-app-faint">{data.hex}</span>
          </p>
          <p className="mono text-app-muted">
            Gray <span className="text-app-text">{data.gray}</span> · HSV{' '}
            <span className="text-app-text">
              {data.h.toFixed(0)}°, {data.s.toFixed(2)}, {data.v.toFixed(2)}
            </span>
          </p>
          <p className="mono text-app-muted">
            YCbCr{' '}
            <span className="text-app-text">
              {data.yCbCr.y.toFixed(0)}, {data.yCbCr.cb.toFixed(0)}, {data.yCbCr.cr.toFixed(0)}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

export interface PixelInspectorProps {
  original: ImageData;
  result: ImageData;
  position: HoverPosition | null;
  className?: string;
}

/** Inspeksi piksel real-time: asli vs hasil pada posisi kursor yang sama. */
export function PixelInspector({ original, result, position, className }: PixelInspectorProps) {
  const nx = position?.nx ?? 0.5;
  const ny = position?.ny ?? 0.5;
  const originalPixel = snapshot(original, nx, ny);
  const resultPixel = snapshot(result, nx, ny);

  return (
    <div className={cn('rounded-xl border border-app-border/60 bg-app-panel/60 p-2.5', className)}>
      <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-app-text">
          <Crosshair size={13} className="text-accent" />
          Inspeksi Piksel
        </div>
        <span className="text-[10px] text-app-muted">
          {position ? 'Posisi kursor' : 'Piksel tengah — arahkan kursor ke citra'}
        </span>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <ValueCard title="Citra Asli" data={originalPixel} />
        <ValueCard title="Citra Hasil" data={resultPixel} highlight />
      </div>
    </div>
  );
}
