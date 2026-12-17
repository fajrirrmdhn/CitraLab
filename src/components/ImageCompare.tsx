import { useState, type CSSProperties, type PointerEvent } from 'react';
import {
  ChevronsLeftRight,
  Columns2,
  Crosshair,
  Download,
  Link2,
  RotateCcw,
  ScanSearch,
  ZoomIn,
} from 'lucide-react';
import { downloadImageData } from '../utils/image';
import { cn } from '../utils/format';
import { Badge, Button, Spinner, Tabs } from './ui';
import { ImageCanvas, type HoverPosition } from './ImageCanvas';
import { PixelInspector } from './PixelInspector';

type CompareMode = 'side' | 'slider' | 'zoom';

export interface ImageCompareProps {
  original: ImageData;
  result: ImageData;
  originalLabel?: string;
  resultLabel?: string;
  downloadName?: string;
  onChain?: () => void;
  onReset?: () => void;
  pending?: boolean;
  className?: string;
  showInspectorDefault?: boolean;
}

/**
 * Pratinjau hasil dengan tiga mode: side-by-side, slider before/after, dan zoom.
 * Tombol unduh, chaining, dan reset disediakan di toolbar.
 */
export function ImageCompare({
  original,
  result,
  originalLabel = 'Citra Asli',
  resultLabel = 'Hasil',
  downloadName = 'citralab-hasil',
  onChain,
  onReset,
  pending,
  className,
  showInspectorDefault = true,
}: ImageCompareProps) {
  const [mode, setMode] = useState<CompareMode>('side');
  const [slider, setSlider] = useState(50);
  const [zoom, setZoom] = useState(1.5);
  const [hover, setHover] = useState<HoverPosition | null>(null);
  const [showInspector, setShowInspector] = useState(showInspectorDefault);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    setHover({
      nx: Math.max(0, Math.min(0.999999, (event.clientX - rect.left) / rect.width)),
      ny: Math.max(0, Math.min(0.999999, (event.clientY - rect.top) / rect.height)),
    });
  };

  const zoomProgress = ((zoom - 1) / 3) * 100;

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs<CompareMode>
          size="sm"
          ariaLabel="Mode pratinjau"
          value={mode}
          onChange={setMode}
          options={[
            { id: 'side', label: 'Side-by-Side', icon: <Columns2 size={12} /> },
            { id: 'slider', label: 'Slider', icon: <ChevronsLeftRight size={12} /> },
            { id: 'zoom', label: 'Zoom', icon: <ZoomIn size={12} /> },
          ]}
        />
        <div className="flex items-center gap-1.5">
          <Button
            size="icon-sm"
            variant={showInspector ? 'soft' : 'ghost'}
            title="Tampilkan/sembunyikan inspeksi piksel"
            aria-label="Tampilkan inspeksi piksel"
            onClick={() => setShowInspector((value) => !value)}
          >
            <Crosshair size={14} />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => downloadImageData(result, downloadName)}
            title="Unduh hasil sebagai PNG"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Unduh PNG</span>
          </Button>
          {onChain ? (
            <Button size="sm" variant="soft" onClick={onChain} title="Jadikan hasil sebagai Citra A">
              <Link2 size={13} />
              <span className="hidden sm:inline">Jadikan Input</span>
            </Button>
          ) : null}
          {onReset ? (
            <Button size="icon-sm" variant="ghost" onClick={onReset} title="Reset parameter" aria-label="Reset parameter">
              <RotateCcw size={14} />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-app-border/70 bg-app-panel2/40">
        {pending ? (
          <div className="absolute right-2.5 top-2.5 z-30 flex items-center gap-1.5 rounded-full border border-accent/25 bg-app-bg/85 px-2.5 py-1 text-[10.5px] font-medium text-accent shadow-lg backdrop-blur">
            <Spinner size={11} />
            Memproses…
          </div>
        ) : null}

        {mode === 'side' ? (
          <div className="grid gap-px bg-app-border/60 sm:grid-cols-2">
            <div className="bg-app-panel/80 p-2.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <Badge tone="neutral">{originalLabel}</Badge>
                <span className="mono text-[10px] text-app-faint">
                  {original.width}×{original.height}
                </span>
              </div>
              <div className="overflow-hidden rounded-lg border border-app-border/50 bg-black">
                <ImageCanvas
                  image={original}
                  alt={originalLabel}
                  className="h-auto w-full"
                  onHover={setHover}
                />
              </div>
            </div>
            <div className="bg-app-panel/80 p-2.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <Badge tone="accent">{resultLabel}</Badge>
                <span className="mono text-[10px] text-app-faint">
                  {result.width}×{result.height}
                </span>
              </div>
              <div className="overflow-hidden rounded-lg border border-accent/20 bg-black">
                <ImageCanvas
                  image={result}
                  alt={resultLabel}
                  className="h-auto w-full"
                  onHover={setHover}
                />
              </div>
            </div>
          </div>
        ) : null}

        {mode === 'slider' ? (
          <div
            className="relative w-full select-none overflow-hidden bg-black"
            style={{ aspectRatio: `${result.width} / ${result.height}` }}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHover(null)}
          >
            <ImageCanvas
              image={original}
              alt={originalLabel}
              className="absolute inset-0 h-full w-full object-contain"
            />
            <div
              className="absolute inset-0"
              style={{ clipPath: `inset(0 0 0 ${slider}%)` }}
            >
              <ImageCanvas
                image={result}
                alt={resultLabel}
                className="absolute inset-0 h-full w-full object-contain"
              />
            </div>

            <div className="pointer-events-none absolute inset-y-0 z-10" style={{ left: `${slider}%` }}>
              <div className="absolute inset-y-0 -left-px w-0.5 bg-accent shadow-[0_0_14px_rgb(var(--c-accent)/0.75)]" />
              <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-accent/60 bg-app-bg/90 text-accent shadow-xl">
                <ChevronsLeftRight size={15} />
              </div>
            </div>

            <span className="absolute left-2 top-2 z-10 rounded-md bg-app-bg/75 px-2 py-0.5 text-[10px] font-semibold text-app-text backdrop-blur">
              {originalLabel}
            </span>
            <span className="absolute right-2 top-2 z-10 rounded-md bg-accent/85 px-2 py-0.5 text-[10px] font-semibold text-app-bg backdrop-blur">
              {resultLabel}
            </span>

            <input
              type="range"
              min={0}
              max={100}
              step={0.1}
              value={slider}
              onChange={(event) => setSlider(Number(event.target.value))}
              className="compare-range absolute inset-0 z-20 h-full w-full opacity-0"
              aria-label="Geser pembanding sebelum dan sesudah"
            />
          </div>
        ) : null}

        {mode === 'zoom' ? (
          <div className="bg-app-panel/80 p-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Badge tone="accent">{resultLabel} · Zoom</Badge>
              <div className="flex items-center gap-2">
                <ZoomIn size={13} className="text-app-muted" />
                <input
                  type="range"
                  className="range w-32"
                  min={1}
                  max={4}
                  step={0.25}
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.target.value))}
                  style={{ '--range-progress': `${zoomProgress}%` } as CSSProperties}
                  aria-label="Tingkat zoom"
                />
                <span className="mono w-10 text-right text-[11px] text-accent">{zoom.toFixed(2)}×</span>
              </div>
            </div>
            <div className="max-h-[620px] overflow-auto rounded-lg border border-accent/20 bg-black/60">
              <div style={{ width: `${zoom * 100}%` }}>
                <ImageCanvas
                  image={result}
                  alt={resultLabel}
                  pixelated={zoom >= 2}
                  className="h-auto w-full"
                  onHover={setHover}
                />
              </div>
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-app-muted">
              <ScanSearch size={11} />
              Gulir untuk menjelajah; zoom ≥ 2× memakai rendering piksel tajam.
            </p>
          </div>
        ) : null}
      </div>

      {showInspector ? (
        <PixelInspector original={original} result={result} position={hover} />
      ) : null}
    </div>
  );
}
