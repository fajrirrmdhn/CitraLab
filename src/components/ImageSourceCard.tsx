import { useRef, useState, type DragEvent } from 'react';
import { ImagePlus, Info, Upload, X } from 'lucide-react';
import type { LoadedImage } from '../types';
import { loadImageFile } from '../utils/image';
import {
  SAMPLE_DEFINITIONS,
  getSampleImageData,
  getSampleThumbnail,
  type SampleDefinition,
} from '../utils/sampleImages';
import { cn } from '../utils/format';
import { Badge, Button, Spinner } from './ui';
import { ImageCanvas } from './ImageCanvas';

export interface ImageSourceCardProps {
  label: string;
  image: LoadedImage;
  onChange: (image: LoadedImage) => void;
  description?: string;
  className?: string;
  sampleOptions?: SampleDefinition[];
}

/**
 * Kartu input gambar: drag & drop, pilih file, atau pilih citra contoh
 * prosedural. Menampilkan info downscale bila sisi > 1200 px.
 */
export function ImageSourceCard({
  label,
  image,
  onChange,
  description,
  className,
  sampleOptions = SAMPLE_DEFINITIONS,
}: ImageSourceCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSamples, setShowSamples] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const loaded = await loadImageFile(file);
      onChange(loaded);
      setShowSamples(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gambar gagal dimuat.');
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  };

  const downscaled = image.originalWidth > image.imageData.width || image.originalHeight > image.imageData.height;

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'relative min-w-0 rounded-xl border bg-app-panel2/45 p-3 transition-colors',
        dragging ? 'border-accent/70 bg-accent/5' : 'border-app-border/60',
        className,
      )}
    >
      <div className="flex gap-3">
        <div className="relative h-[64px] w-[88px] shrink-0 overflow-hidden rounded-lg border border-app-border/70 bg-black sm:h-[74px] sm:w-[104px]">
          <ImageCanvas
            image={image.imageData}
            alt={`Pratinjau ${label}`}
            className="h-full w-full object-cover"
          />
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-app-bg/70">
              <Spinner size={18} className="text-accent" />
            </div>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="label">{label}</span>
            <Badge tone="neutral" className="shrink-0">
              {image.imageData.width}×{image.imageData.height}
            </Badge>
          </div>
          <p className="mt-1 truncate text-[12.5px] font-semibold text-app-text" title={image.name}>
            {image.name}
          </p>
          {description ? (
            <p className="mt-0.5 line-clamp-1 text-[10.5px] text-app-muted">{description}</p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="soft" onClick={() => inputRef.current?.click()} disabled={loading}>
              <Upload size={12} />
              Unggah
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowSamples((value) => !value)}
              aria-expanded={showSamples}
            >
              <ImagePlus size={12} />
              Contoh
            </Button>
          </div>
        </div>
      </div>

      {downscaled ? (
        <p className="mt-2 flex items-start gap-1.5 rounded-md border border-amber-400/20 bg-amber-400/5 px-2 py-1.5 text-[10.5px] leading-snug text-app-muted">
          <Info size={11} className="mt-0.5 shrink-0 text-amber-300" />
          <span>
            Asli {image.originalWidth}×{image.originalHeight} px · diproses {image.imageData.width}×
            {image.imageData.height} px (downscale otomatis, batas 1200 px).
          </span>
        </p>
      ) : null}

      {error ? (
        <p className="mt-2 flex items-start gap-1.5 rounded-md border border-rose-400/25 bg-rose-400/10 px-2 py-1.5 text-[10.5px] leading-snug text-rose-300">
          <X size={11} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : null}

      {showSamples ? (
        <div className="mt-3 border-t border-app-border/60 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="label">Citra contoh prosedural</span>
            <button
              type="button"
              onClick={() => setShowSamples(false)}
              className="text-app-muted hover:text-app-text"
              aria-label="Tutup pilihan citra contoh"
            >
              <X size={13} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {sampleOptions.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  const imageData = getSampleImageData(sample.id);
                  onChange({
                    name: sample.name,
                    imageData,
                    originalWidth: imageData.width,
                    originalHeight: imageData.height,
                  });
                  setShowSamples(false);
                  setError(null);
                }}
                className="group overflow-hidden rounded-lg border border-app-border/60 bg-app-panel/60 text-left transition hover:border-accent/50 hover:bg-accent/5"
              >
                <div className="aspect-[16/9] overflow-hidden bg-black">
                  <img
                    src={getSampleThumbnail(sample.id)}
                    alt={sample.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    draggable={false}
                  />
                </div>
                <div className="p-1.5">
                  <p className="line-clamp-1 text-[10.5px] font-semibold text-app-text">{sample.name}</p>
                  <p className="mt-0.5 line-clamp-1 text-[9.5px] text-app-muted">{sample.tags.join(' · ')}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />
    </div>
  );
}
