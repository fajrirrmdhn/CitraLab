import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react';
import { cn } from '../utils/format';

export interface HoverPosition {
  nx: number;
  ny: number;
}

export interface ImageCanvasProps {
  image: ImageData;
  className?: string;
  style?: CSSProperties;
  pixelated?: boolean;
  alt?: string;
  onHover?: (position: HoverPosition | null) => void;
}

/** Menampilkan ImageData di canvas dengan rasio asli dan hover ter-normalisasi. */
export function ImageCanvas({
  image,
  className,
  style,
  pixelated = false,
  alt = 'Citra',
  onHover,
}: ImageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (context) context.putImageData(image, 0, 0);
  }, [image]);

  const handleMove = (event: MouseEvent<HTMLCanvasElement>) => {
    if (!onHover) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    onHover({
      nx: Math.max(0, Math.min(0.999999, (event.clientX - rect.left) / rect.width)),
      ny: Math.max(0, Math.min(0.999999, (event.clientY - rect.top) / rect.height)),
    });
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={alt}
      draggable={false}
      onMouseMove={handleMove}
      onMouseLeave={() => onHover?.(null)}
      className={cn('block', className)}
      style={{ imageRendering: pixelated ? 'pixelated' : 'auto', ...style }}
    />
  );
}
