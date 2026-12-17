import { useEffect, useRef } from 'react';
import { useTheme } from '../theme';
import { cn } from '../utils/format';

export interface HistogramSeries {
  values: ArrayLike<number>;
  color: string;
  label?: string;
}

export interface HistogramChartProps {
  series: HistogramSeries[];
  normalized?: boolean;
  height?: number;
  marker?: number;
  markerLabel?: string;
  className?: string;
  ariaLabel?: string;
}

function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / 10 ** exponent;
  let nice: number;
  if (fraction <= 1) nice = 1;
  else if (fraction <= 2) nice = 2;
  else if (fraction <= 5) nice = 5;
  else nice = 10;
  return nice * 10 ** exponent;
}

function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}jt`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(0)}rb`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}rb`;
  return `${Math.round(value)}`;
}

/**
 * Grafik histogram digambar manual di Canvas beresolusi tinggi (DPR-aware).
 * Mendukung satu seri (grayscale) atau overlay beberapa seri (RGB).
 */
export function HistogramChart({
  series,
  normalized = false,
  height = 190,
  marker,
  markerLabel,
  className,
  ariaLabel = 'Grafik histogram',
}: HistogramChartProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const draw = () => {
      const width = wrapper.clientWidth;
      if (width <= 0) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const styles = getComputedStyle(document.documentElement);
      const gridColor = styles.getPropertyValue('--chart-grid').trim() || 'rgba(148,163,184,0.16)';
      const textColor = styles.getPropertyValue('--chart-text').trim() || 'rgba(148,163,184,0.92)';
      const axisColor = styles.getPropertyValue('--chart-axis').trim() || 'rgba(148,163,184,0.45)';

      ctx.clearRect(0, 0, width, height);
      const pad = { left: 42, right: 10, top: 12, bottom: 22 };
      const plotW = Math.max(10, width - pad.left - pad.right);
      const plotH = Math.max(10, height - pad.top - pad.bottom);
      const baseY = pad.top + plotH;

      let maxValue = 0;
      for (const item of series) {
        for (let i = 0; i < item.values.length; i++) {
          const value = item.values[i];
          if (Number.isFinite(value) && value > maxValue) maxValue = value;
        }
      }
      const yMax = niceMax(maxValue);

      // Grid horizontal + label sumbu Y.
      ctx.font = '10px "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      const ticks = 4;
      for (let t = 0; t <= ticks; t++) {
        const ratio = t / ticks;
        const y = baseY - ratio * plotH;
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y + 0.5);
        ctx.lineTo(pad.left + plotW, y + 0.5);
        ctx.stroke();

        const value = ratio * yMax;
        ctx.fillStyle = textColor;
        const label = normalized
          ? value.toLocaleString('id-ID', { maximumFractionDigits: value < 0.1 ? 3 : 2 })
          : formatCompact(value);
        ctx.fillText(label, pad.left - 6, y);
      }

      // Sumbu X (0–255).
      ctx.strokeStyle = axisColor;
      ctx.beginPath();
      ctx.moveTo(pad.left, baseY + 0.5);
      ctx.lineTo(pad.left + plotW, baseY + 0.5);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const tick of [0, 64, 128, 192, 255]) {
        const x = pad.left + (tick / 255) * plotW;
        ctx.fillStyle = textColor;
        ctx.fillText(String(tick), x, baseY + 6);
        ctx.strokeStyle = axisColor;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, baseY);
        ctx.lineTo(x + 0.5, baseY + 4);
        ctx.stroke();
      }

      // Batang histogram.
      const binWidth = plotW / 256;
      for (const item of series) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(pad.left, pad.top, plotW, plotH);
        ctx.clip();
        ctx.fillStyle = item.color;
        ctx.globalAlpha = series.length > 1 ? 0.55 : 0.9;
        for (let i = 0; i < 256; i++) {
          const value = item.values[i];
          if (!Number.isFinite(value) || value <= 0) continue;
          const barHeight = Math.max(0.5, (value / yMax) * plotH);
          const x = pad.left + i * binWidth;
          const w = Math.max(1, binWidth - (binWidth > 3 ? 0.6 : 0));
          ctx.fillRect(x, baseY - barHeight, w, barHeight);
        }
        ctx.restore();
      }

      // Garis marker threshold (opsional).
      if (typeof marker === 'number' && Number.isFinite(marker)) {
        const x = pad.left + (Math.max(0, Math.min(255, marker)) / 255) * plotW;
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x, pad.top);
        ctx.lineTo(x, baseY);
        ctx.stroke();
        ctx.setLineDash([]);
        if (markerLabel) {
          ctx.font = '600 10px "JetBrains Mono", Consolas, monospace';
          ctx.fillStyle = '#fbbf24';
          ctx.textAlign = x > pad.left + plotW * 0.72 ? 'right' : 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(markerLabel, x + (ctx.textAlign === 'right' ? -5 : 5), pad.top + 2);
        }
        ctx.restore();
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [series, normalized, height, marker, markerLabel, theme]);

  return (
    <div className={cn('min-w-0', className)}>
      <div ref={wrapperRef} className="relative w-full" style={{ height }} role="img" aria-label={ariaLabel}>
        <canvas ref={canvasRef} className="absolute inset-0" />
      </div>
      {series.some((item) => item.label) ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {series.map((item, index) =>
            item.label ? (
              <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5 text-[10.5px] text-app-muted">
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: item.color }} />
                {item.label}
              </span>
            ) : null,
          )}
        </div>
      ) : null}
    </div>
  );
}
