import { cn, formatNumber } from '../utils/format';

export interface KernelMatrixProps {
  matrix: number[][];
  title?: string;
  caption?: string;
  digits?: number;
  showSum?: boolean;
  className?: string;
}

/**
 * Matriks kernel numerik sekaligus heatmap: sel diberi warna berdasarkan
 * nilai relatif (biru = negatif, cyan/emerald = positif).
 */
export function KernelMatrix({
  matrix,
  title,
  caption,
  digits = 4,
  showSum = true,
  className,
}: KernelMatrixProps) {
  const size = matrix.length;
  let maxAbs = 0;
  let sum = 0;
  for (const row of matrix) {
    for (const value of row) {
      maxAbs = Math.max(maxAbs, Math.abs(value));
      sum += value;
    }
  }
  const safeMax = maxAbs || 1;

  return (
    <div className={cn('space-y-2', className)}>
      {title ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11.5px] font-semibold text-app-text">{title}</p>
          {showSum ? (
            <span className="mono rounded-md border border-app-border/60 bg-app-panel2 px-1.5 py-0.5 text-[10px] text-app-muted">
              ∑ = {formatNumber(sum, 4)}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="overflow-x-auto pb-1">
        <div
          className="inline-grid gap-1"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {matrix.flatMap((row, y) =>
            row.map((value, x) => {
              const ratio = Math.abs(value) / safeMax;
              const alpha = value === 0 ? 0.04 : 0.1 + ratio * 0.46;
              const background =
                value < 0
                  ? `rgba(96, 165, 250, ${alpha.toFixed(3)})`
                  : value > 0
                    ? `rgba(52, 211, 153, ${alpha.toFixed(3)})`
                    : 'rgba(148, 163, 184, 0.2)';
              const center = size % 2 === 1 && x === Math.floor(size / 2) && y === Math.floor(size / 2);
              return (
                <div
                  key={`${x}-${y}`}
                  className={cn(
                    'flex items-center justify-center rounded-md border text-center',
                    size >= 7 ? 'h-9 min-w-[38px] px-1 text-[9.5px]' : size === 5 ? 'h-10 min-w-[48px] px-1.5 text-[10.5px]' : 'h-11 min-w-[62px] px-2 text-[11px]',
                    center ? 'border-accent/70 ring-1 ring-accent/30' : 'border-app-border/50',
                    Math.abs(value) < 1e-9 ? 'text-app-faint' : 'text-app-text',
                  )}
                  style={{ backgroundColor: background }}
                  title={`${value}`}
                >
                  <span className="mono font-semibold">
                    {Math.abs(value) < 1e-9
                      ? '0'
                      : value.toFixed(digits).replace(/\.?0+$/, '') || '0'}
                  </span>
                </div>
              );
            }),
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-app-muted">
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-400/60" /> negatif
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-400/30" /> nol
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400/60" /> positif
          </span>
        </span>
        {caption ? <span className="text-right">{caption}</span> : null}
      </div>
    </div>
  );
}
