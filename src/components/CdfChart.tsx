import { useEffect, useRef } from 'react';
import { useTheme } from '../theme';
import { cn } from '../utils/format';

export interface CdfChartProps {
  source: ArrayLike<number>;
  target: ArrayLike<number>;
  result: ArrayLike<number>;
  height?: number;
  className?: string;
}

/** Grafik overlay CDF Sumber vs Target vs Hasil (0–1) di Canvas DPR-aware. */
export function CdfChart({ source, target, result, height = 260, className }: CdfChartProps) {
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

      const dark = theme === 'dark';
      const colors = {
        source: dark ? '#22d3ee' : '#0891b2',
        target: dark ? '#fbbf24' : '#d97706',
        result: dark ? '#34d399' : '#059669',
      };

      ctx.clearRect(0, 0, width, height);
      const pad = { left: 42, right: 12, top: 14, bottom: 24 };
      const plotW = Math.max(10, width - pad.left - pad.right);
      const plotH = Math.max(10, height - pad.top - pad.bottom);
      const baseY = pad.top + plotH;
      const xOf = (i: number) => pad.left + (i / 255) * plotW;
      const yOf = (value: number) => baseY - Math.max(0, Math.min(1, value)) * plotH;

      ctx.font = '10px "JetBrains Mono", Consolas, monospace';

      // Grid horizontal & label probabilitas kumulatif.
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let t = 0; t <= 4; t++) {
        const ratio = t / 4;
        const y = baseY - ratio * plotH;
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y + 0.5);
        ctx.lineTo(pad.left + plotW, y + 0.5);
        ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.fillText(ratio.toFixed(2), pad.left - 6, y);
      }

      // Grid vertikal & label intensitas.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const tick of [0, 64, 128, 192, 255]) {
        const x = xOf(tick);
        ctx.strokeStyle = gridColor;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, pad.top);
        ctx.lineTo(x + 0.5, baseY);
        ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.fillText(String(tick), x, baseY + 7);
      }

      ctx.strokeStyle = axisColor;
      ctx.beginPath();
      ctx.moveTo(pad.left, baseY + 0.5);
      ctx.lineTo(pad.left + plotW, baseY + 0.5);
      ctx.stroke();

      // Area lembut di bawah kurva hasil.
      const drawArea = (values: ArrayLike<number>, color: string) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(xOf(0), baseY);
        for (let i = 0; i < Math.min(256, values.length); i++) {
          ctx.lineTo(xOf(i), yOf(values[i]));
        }
        ctx.lineTo(xOf(255), baseY);
        ctx.closePath();
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
      };

      const drawLine = (values: ArrayLike<number>, color: string, dashed = false) => {
        ctx.save();
        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = color;
        ctx.lineJoin = 'round';
        if (dashed) ctx.setLineDash([6, 4]);
        const count = Math.min(256, values.length);
        for (let i = 0; i < count; i++) {
          const x = xOf(i);
          const y = yOf(values[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawArea(result, colors.result);
      drawLine(target, colors.target, true);
      drawLine(source, colors.source);
      drawLine(result, colors.result);

      // Titik akhir sebagai aksen.
      for (const [values, color] of [
        [source, colors.source],
        [target, colors.target],
        [result, colors.result],
      ] as const) {
        if (values.length === 0) continue;
        const last = Math.min(255, values.length - 1);
        ctx.beginPath();
        ctx.arc(xOf(last), yOf(values[last]), 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [source, target, result, height, theme]);

  const dark = theme === 'dark';
  const legend = [
    { label: 'CDF Sumber', color: dark ? '#22d3ee' : '#0891b2', dashed: false },
    { label: 'CDF Target', color: dark ? '#fbbf24' : '#d97706', dashed: true },
    { label: 'CDF Hasil', color: dark ? '#34d399' : '#059669', dashed: false },
  ];

  return (
    <div className={cn('min-w-0', className)}>
      <div ref={wrapperRef} className="relative w-full" style={{ height }} role="img" aria-label="Grafik CDF sumber, target, dan hasil">
        <canvas ref={canvasRef} className="absolute inset-0" />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        {legend.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5 text-[10.5px] text-app-muted">
            <span
              className="inline-block h-0.5 w-4 rounded-full"
              style={{
                backgroundColor: item.color,
                backgroundImage: item.dashed
                  ? `repeating-linear-gradient(90deg, ${item.color} 0 4px, transparent 4px 7px)`
                  : undefined,
              }}
            />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}
