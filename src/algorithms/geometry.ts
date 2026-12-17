/**
 * Modul D — Transformasi Geometri.
 * Semua transformasi memakai inverse mapping (backward warping): untuk setiap
 * piksel tujuan, kita hitung koordinat asal. Dengan cara ini tidak ada lubang
 * (holes) seperti pada forward mapping.
 */
import type { InterpolationMode } from '../types';
import { createImageData } from './utils';

export interface GeometryResult {
  image: ImageData;
  filledPercent: number;
  outputWidth: number;
  outputHeight: number;
}

/**
 * Sampling satu piksel dari koordinat kontinu (pusat piksel di integer).
 * Mengembalikan false bila koordinat berada di luar citra.
 */
function sampleInto(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  sx: number,
  sy: number,
  interpolation: InterpolationMode,
  dst: Uint8ClampedArray,
  dstIndex: number,
): boolean {
  if (sx < -0.5 || sy < -0.5 || sx > width - 0.5 || sy > height - 0.5) return false;

  if (interpolation === 'nearest') {
    const x = Math.max(0, Math.min(width - 1, Math.round(sx)));
    const y = Math.max(0, Math.min(height - 1, Math.round(sy)));
    const si = (y * width + x) * 4;
    dst[dstIndex] = src[si];
    dst[dstIndex + 1] = src[si + 1];
    dst[dstIndex + 2] = src[si + 2];
    dst[dstIndex + 3] = 255;
    return true;
  }

  const x0raw = Math.floor(sx);
  const y0raw = Math.floor(sy);
  const x1raw = x0raw + 1;
  const y1raw = y0raw + 1;
  const fx = sx - x0raw;
  const fy = sy - y0raw;
  const x0 = Math.max(0, Math.min(width - 1, x0raw));
  const x1 = Math.max(0, Math.min(width - 1, x1raw));
  const y0 = Math.max(0, Math.min(height - 1, y0raw));
  const y1 = Math.max(0, Math.min(height - 1, y1raw));

  const i00 = (y0 * width + x0) * 4;
  const i10 = (y0 * width + x1) * 4;
  const i01 = (y1 * width + x0) * 4;
  const i11 = (y1 * width + x1) * 4;

  for (let c = 0; c < 3; c++) {
    const top = src[i00 + c] * (1 - fx) + src[i10 + c] * fx;
    const bottom = src[i01 + c] * (1 - fx) + src[i11 + c] * fx;
    dst[dstIndex + c] = Math.round(top * (1 - fy) + bottom * fy);
  }
  dst[dstIndex + 3] = 255;
  return true;
}

function finalize(image: ImageData, missing: number): GeometryResult {
  const total = image.width * image.height;
  return {
    image,
    filledPercent: total > 0 ? ((total - missing) / total) * 100 : 0,
    outputWidth: image.width,
    outputHeight: image.height,
  };
}

/** Translasi: piksel tujuan (x, y) mengambil sumber (x − tx, y − ty). */
export function translateImage(
  source: ImageData,
  tx: number,
  ty: number,
  interpolation: InterpolationMode,
): GeometryResult {
  const { width, height, data: src } = source;
  const out = createImageData(width, height);
  const dst = out.data;
  let missing = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const di = (y * width + x) * 4;
      const ok = sampleInto(src, width, height, x - tx, y - ty, interpolation, dst, di);
      if (!ok) {
        missing++;
        dst[di + 3] = 255;
      }
    }
  }
  return finalize(out, missing);
}

export interface RotateOptions {
  angle: number;
  expand: boolean;
  center: 'image' | 'origin';
  interpolation: InterpolationMode;
}

/**
 * Rotasi dengan inverse mapping.
 * Sudut positif = searah jarum jam pada koordinat layar (sumbu y ke bawah).
 */
export function rotateImage(source: ImageData, options: RotateOptions): GeometryResult {
  const { width, height, data: src } = source;
  const angle = (options.angle * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const centerX = options.center === 'image' ? width / 2 : 0;
  const centerY = options.center === 'image' ? height / 2 : 0;

  let outWidth = width;
  let outHeight = height;
  let minX = 0;
  let minY = 0;

  if (options.expand) {
    const corners: Array<[number, number]> = [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height],
    ];
    const rotated = corners.map(([x, y]) => {
      const dx = x - centerX;
      const dy = y - centerY;
      return [cos * dx - sin * dy + centerX, sin * dx + cos * dy + centerY] as const;
    });
    minX = Math.min(...rotated.map(([x]) => x));
    minY = Math.min(...rotated.map(([, y]) => y));
    const maxX = Math.max(...rotated.map(([x]) => x));
    const maxY = Math.max(...rotated.map(([, y]) => y));
    outWidth = Math.max(1, Math.ceil(maxX - minX));
    outHeight = Math.max(1, Math.ceil(maxY - minY));
  }

  const out = createImageData(outWidth, outHeight);
  const dst = out.data;
  let missing = 0;

  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      // Koordinat edge-space piksel tujuan.
      const dx = x + 0.5 + (options.expand ? minX : 0);
      const dy = y + 0.5 + (options.expand ? minY : 0);
      const ox = dx - centerX;
      const oy = dy - centerY;
      // Rotasi balik (inverse) terhadap pusat.
      const srcEdgeX = cos * ox + sin * oy + centerX;
      const srcEdgeY = -sin * ox + cos * oy + centerY;
      const di = (y * outWidth + x) * 4;
      const ok = sampleInto(
        src,
        width,
        height,
        srcEdgeX - 0.5,
        srcEdgeY - 0.5,
        options.interpolation,
        dst,
        di,
      );
      if (!ok) {
        missing++;
        dst[di + 3] = 255;
      }
    }
  }
  return finalize(out, missing);
}

/** Scaling dengan inverse mapping: sumber = tujuan / skala. */
export function scaleImage(
  source: ImageData,
  scaleX: number,
  scaleY: number,
  interpolation: InterpolationMode,
): GeometryResult {
  const safeX = Math.max(0.01, scaleX);
  const safeY = Math.max(0.01, scaleY);
  const outWidth = Math.max(1, Math.min(4096, Math.round(source.width * safeX)));
  const outHeight = Math.max(1, Math.min(4096, Math.round(source.height * safeY)));
  const out = createImageData(outWidth, outHeight);
  const dst = out.data;
  const src = source.data;
  let missing = 0;

  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      const sx = (x + 0.5) / safeX - 0.5;
      const sy = (y + 0.5) / safeY - 0.5;
      const di = (y * outWidth + x) * 4;
      const ok = sampleInto(src, source.width, source.height, sx, sy, interpolation, dst, di);
      if (!ok) {
        missing++;
        dst[di + 3] = 255;
      }
    }
  }
  return finalize(out, missing);
}

export type FlipMode = 'horizontal' | 'vertical' | 'both';

/** Flip memakai pemetaan indeks langsung; hasil selalu penuh. */
export function flipImage(source: ImageData, mode: FlipMode): GeometryResult {
  const { width, height, data: src } = source;
  const out = createImageData(width, height);
  const dst = out.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = mode === 'horizontal' || mode === 'both' ? width - 1 - x : x;
      const sy = mode === 'vertical' || mode === 'both' ? height - 1 - y : y;
      const si = (sy * width + sx) * 4;
      const di = (y * width + x) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = 255;
    }
  }
  return finalize(out, 0);
}
