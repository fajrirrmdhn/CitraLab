/**
 * Modul E — Penapisan Spasial (Fitur Pilihan, NPM[9] = 1).
 * Konvolusi 2D manual dengan border replicate/clamp.
 * Gaussian memakai pemisahan kernel (separable) agar cepat, sedangkan
 * high-pass memakai operator Laplacian 4/8-neighbor.
 */
import { createImageData, luminance } from './utils';

export type KernelSize = 3 | 5 | 7;
export type HighPassVariant = '4' | '8';

/** Kernel Gaussian 1D ternormalisasi (jumlah bobot = 1). */
export function gaussianKernel1D(size: KernelSize, sigma: number): Float64Array {
  const radius = Math.floor(size / 2);
  const safeSigma = Math.max(0.1, sigma);
  const kernel = new Float64Array(size);
  let sum = 0;
  for (let i = 0; i < size; i++) {
    const x = i - radius;
    const value = Math.exp(-(x * x) / (2 * safeSigma * safeSigma));
    kernel[i] = value;
    sum += value;
  }
  for (let i = 0; i < size; i++) kernel[i] /= sum;
  return kernel;
}

/** Kernel Gaussian 2D = outer product kernel 1D; total bobot tepat 1. */
export function gaussianKernel2D(size: KernelSize, sigma: number): number[][] {
  const k1 = gaussianKernel1D(size, sigma);
  const matrix: number[][] = [];
  for (let y = 0; y < size; y++) {
    const row: number[] = [];
    for (let x = 0; x < size; x++) row.push(k1[y] * k1[x]);
    matrix.push(row);
  }
  return matrix;
}

export interface GaussianResult {
  image: ImageData;
  kernel: number[][];
  kernel1D: Float64Array;
  timeMs: number;
}

/**
 * Low-pass Gaussian: konvolusi horizontal lalu vertikal dengan kernel 1D.
 * Border memakai replicate (piksel tepi diulang).
 */
export function gaussianBlur(source: ImageData, size: KernelSize, sigma: number): GaussianResult {
  const started = performance.now();
  const { width, height, data } = source;
  const kernel = gaussianKernel1D(size, sigma);
  const radius = Math.floor(size / 2);
  const temp = new Float32Array(width * height * 3);
  const out = createImageData(width, height);
  const dst = out.data;

  // Pass 1: konvolusi horizontal.
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < size; k++) {
        let sx = x + k - radius;
        if (sx < 0) sx = 0;
        else if (sx >= width) sx = width - 1;
        const o = (rowOffset + sx) * 4;
        const w = kernel[k];
        r += data[o] * w;
        g += data[o + 1] * w;
        b += data[o + 2] * w;
      }
      const ti = (rowOffset + x) * 3;
      temp[ti] = r;
      temp[ti + 1] = g;
      temp[ti + 2] = b;
    }
  }

  // Pass 2: konvolusi vertikal.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < size; k++) {
        let sy = y + k - radius;
        if (sy < 0) sy = 0;
        else if (sy >= height) sy = height - 1;
        const ti = (sy * width + x) * 3;
        const w = kernel[k];
        r += temp[ti] * w;
        g += temp[ti + 1] * w;
        b += temp[ti + 2] * w;
      }
      const o = (y * width + x) * 4;
      dst[o] = Math.round(r);
      dst[o + 1] = Math.round(g);
      dst[o + 2] = Math.round(b);
      dst[o + 3] = 255;
    }
  }

  return {
    image: out,
    kernel: gaussianKernel2D(size, sigma),
    kernel1D: kernel,
    timeMs: performance.now() - started,
  };
}

/** Kernel Laplacian murni (pendeteksi tepi / high-pass). */
export function laplacianKernel(variant: HighPassVariant): number[][] {
  return variant === '4'
    ? [
        [0, -1, 0],
        [-1, 4, -1],
        [0, -1, 0],
      ]
    : [
        [-1, -1, -1],
        [-1, 8, -1],
        [-1, -1, -1],
      ];
}

/**
 * Kernel sharpening = identitas + k × Laplacian.
 * Untuk k = 1 menghasilkan [[0,-1,0],[-1,5,-1],[0,-1,0]] (4-neighbor)
 * atau [[-1,-1,-1],[-1,9,-1],[-1,-1,-1]] (8-neighbor).
 */
export function sharpenKernel(variant: HighPassVariant, strength: number): number[][] {
  const lap = laplacianKernel(variant);
  return lap.map((row, y) =>
    row.map((value, x) => (x === 1 && y === 1 ? 1 + strength * value : strength * value)),
  );
}

export function kernelSum(matrix: number[][]): number {
  let sum = 0;
  for (const row of matrix) for (const value of row) sum += value;
  return sum;
}

/**
 * Indeks ketajaman berbasis energi gradien (RMS):
 *   S = sqrt( rata-rata (Δx² + Δy²) ) pada luminance.
 * Berbeda dari rata-rata |Δx| + |Δy| biasa — yang jumlahnya nyaris tetap
 * ketika tepi biner dihaluskan karena gradien hanya "menyebar" ke piksel
 * tetangga — ukuran kuadratik ini benar-benar menurun saat Gaussian
 * menyebarkan tepi/noise ke beberapa piksel.
 */
export function gradientSharpnessIndex(image: ImageData): number {
  const { width, height, data } = image;
  if (width < 2 || height < 2) return 0;
  let sumSquared = 0;
  let count = 0;
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      const right = i + 4;
      const down = i + width * 4;
      const g = luminance(data[i], data[i + 1], data[i + 2]);
      const gr = luminance(data[right], data[right + 1], data[right + 2]);
      const gd = luminance(data[down], data[down + 1], data[down + 2]);
      const dx = gr - g;
      const dy = gd - g;
      sumSquared += dx * dx + dy * dy;
      count++;
    }
  }
  return count > 0 ? Math.sqrt(sumSquared / count) : 0;
}

export interface SharpenResult {
  /** Hasil sharpening: f + k × Laplacian(f). */
  sharpened: ImageData;
  /** Peta tepi/high-pass mentah: |Laplacian(f)|. */
  edgeMap: ImageData;
  edgeMeanAbs: number;
  edgeMaxAbs: number;
  kernel: number[][];
  timeMs: number;
}

/**
 * High-pass sharpening.
 * Laplacian dihitung pada luminance agar warna tidak bergeser, lalu nilai tepi
 * ditambahkan ke ketiga kanal RGB sesuai kekuatan k. Peta tepi ditampilkan
 * sebagai nilai absolut Laplacian.
 */
export function sharpenImage(
  source: ImageData,
  variant: HighPassVariant,
  strength: number,
): SharpenResult {
  const started = performance.now();
  const { width, height, data } = source;
  const total = width * height;
  const gray = new Float32Array(total);
  for (let p = 0, i = 0; p < total; p++, i += 4) {
    gray[p] = luminance(data[i], data[i + 1], data[i + 2]);
  }

  const edge = new Float32Array(total);
  let sumAbs = 0;
  let maxAbs = 0;

  // Konvolusi 3×3 manual dengan border replicate.
  for (let y = 0; y < height; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < height - 1 ? y + 1 : height - 1;
    for (let x = 0; x < width; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < width - 1 ? x + 1 : width - 1;
      const c = gray[y * width + x];
      let value: number;
      if (variant === '4') {
        value =
          gray[y * width + xm] +
          gray[y * width + xp] +
          gray[ym * width + x] +
          gray[yp * width + x] -
          4 * c;
      } else {
        value =
          gray[ym * width + xm] +
          gray[ym * width + x] +
          gray[ym * width + xp] +
          gray[y * width + xm] +
          gray[y * width + xp] +
          gray[yp * width + xm] +
          gray[yp * width + x] +
          gray[yp * width + xp] -
          8 * c;
      }
      edge[y * width + x] = value;
      const abs = Math.abs(value);
      sumAbs += abs;
      if (abs > maxAbs) maxAbs = abs;
    }
  }

  const sharpened = createImageData(width, height);
  const edgeMap = createImageData(width, height);
  const dst = sharpened.data;
  const dstEdge = edgeMap.data;

  for (let p = 0, i = 0; p < total; p++, i += 4) {
    const e = edge[p];
    dst[i] = Math.round(Math.max(0, Math.min(255, data[i] + strength * e)));
    dst[i + 1] = Math.round(Math.max(0, Math.min(255, data[i + 1] + strength * e)));
    dst[i + 2] = Math.round(Math.max(0, Math.min(255, data[i + 2] + strength * e)));
    dst[i + 3] = 255;

    const edgeByte = Math.round(Math.max(0, Math.min(255, Math.abs(e))));
    dstEdge[i] = edgeByte;
    dstEdge[i + 1] = edgeByte;
    dstEdge[i + 2] = edgeByte;
    dstEdge[i + 3] = 255;
  }

  return {
    sharpened,
    edgeMap,
    edgeMeanAbs: sumAbs / total,
    edgeMaxAbs: maxAbs,
    kernel: sharpenKernel(variant, strength),
    timeMs: performance.now() - started,
  };
}
