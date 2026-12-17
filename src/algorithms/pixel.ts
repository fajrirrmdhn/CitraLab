/**
 * Modul B — Operasi Piksel.
 * Aritmetika, logika, intensitas, dan thresholding bekerja langsung pada
 * kanal R, G, B di dalam Uint8ClampedArray.
 */
import { grayscaleArray } from './color';
import { clamp255, createImageData, fitOrStretch, luminance } from './utils';

export type ArithmeticOp = 'add' | 'subtract' | 'multiply' | 'divide';

export interface ArithmeticOptions {
  addMode: 'clamp' | 'average' | 'alpha';
  alpha: number;
  subtractMode: 'clamp' | 'absolute';
  multiplyMode: 'image' | 'scalar';
  scalar: number;
  divideScale: 'auto' | 'fixed';
}

export interface ArithmeticResult {
  image: ImageData;
  clipped: number;
  zeroDivisions: number;
  scale: number;
  ratioP99: number;
}

/** Menyiapkan Citra B agar ukurannya sama dengan Citra A. */
export function prepareSecondImage(
  source: ImageData,
  targetWidth: number,
  targetHeight: number,
  mode: 'fit' | 'stretch',
): ImageData {
  if (source.width === targetWidth && source.height === targetHeight) return source;
  return fitOrStretch(source, targetWidth, targetHeight, mode);
}

/**
 * Operasi aritmetika per kanal dengan clamping [0, 255].
 * Pembagian memakai proteksi pembagian nol dan normalisasi visual.
 */
export function arithmeticOperation(
  a: ImageData,
  b: ImageData | null,
  op: ArithmeticOp,
  options: ArithmeticOptions,
): ArithmeticResult {
  const { width, height } = a;
  const total = width * height;
  const out = createImageData(width, height);
  const srcA = a.data;
  const srcB = b?.data ?? null;
  const dst = out.data;
  let clipped = 0;
  let zeroDivisions = 0;

  if (op === 'divide') {
    const ratios = new Float32Array(total * 3);
    let cursor = 0;
    for (let p = 0; p < total; p++) {
      const i = p * 4;
      for (let c = 0; c < 3; c++) {
        const denom = srcB ? srcB[i + c] : 1;
        if (denom === 0) zeroDivisions++;
        ratios[cursor++] = srcA[i + c] / (denom === 0 ? 1 : denom);
      }
    }

    // Estimasi persentil ke-99 dari sampel agar hasil tidak didominasi outlier.
    const step = Math.max(1, Math.floor(ratios.length / 60000));
    const samples: number[] = [];
    for (let i = 0; i < ratios.length; i += step) samples.push(ratios[i]);
    samples.sort((x, y) => x - y);
    const ratioP99 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.99))] || 0;
    const scale = options.divideScale === 'auto' ? 255 / Math.max(ratioP99, 1e-6) : 64;
    const safeScale = Math.max(0.00001, Math.min(10000, scale));

    cursor = 0;
    for (let p = 0; p < total; p++) {
      const i = p * 4;
      for (let c = 0; c < 3; c++) {
        const raw = ratios[cursor++] * safeScale;
        if (raw > 255 || raw < 0) clipped++;
        dst[i + c] = Math.round(clamp255(raw));
      }
      dst[i + 3] = 255;
    }
    return { image: out, clipped, zeroDivisions, scale: safeScale, ratioP99 };
  }

  for (let p = 0; p < total; p++) {
    const i = p * 4;
    for (let c = 0; c < 3; c++) {
      const av = srcA[i + c];
      const bv = srcB ? srcB[i + c] : 0;
      let raw = 0;
      switch (op) {
        case 'add':
          if (options.addMode === 'average') raw = (av + bv) / 2;
          else if (options.addMode === 'alpha') {
            raw = options.alpha * av + (1 - options.alpha) * bv;
          } else raw = av + bv;
          break;
        case 'subtract':
          raw = options.subtractMode === 'absolute' ? Math.abs(av - bv) : av - bv;
          break;
        case 'multiply':
          raw = options.multiplyMode === 'scalar' ? av * options.scalar : (av * bv) / 255;
          break;
      }
      if (raw > 255 || raw < 0) clipped++;
      dst[i + c] = Math.round(clamp255(raw));
    }
    dst[i + 3] = 255;
  }

  return { image: out, clipped, zeroDivisions, scale: 1, ratioP99: 0 };
}

export type LogicOp = 'and' | 'or' | 'xor' | 'not';
export type LogicMode = 'binary' | 'bitwise';

export interface LogicResult {
  image: ImageData;
  whitePercent: number;
  changedPercent: number;
}

/**
 * Operasi logika citra.
 * Mode biner: threshold luminance → operasi AND/OR/XOR/NOT → 0/255.
 * Mode bitwise: operasi 8-bit per kanal R, G, B.
 */
export function logicalOperation(
  a: ImageData,
  b: ImageData | null,
  op: LogicOp,
  mode: LogicMode,
  threshold: number,
): LogicResult {
  const { width, height } = a;
  const total = width * height;
  const out = createImageData(width, height);
  const srcA = a.data;
  const srcB = b?.data ?? null;
  const dst = out.data;
  let whitePixels = 0;
  let changedPixels = 0;

  if (mode === 'binary') {
    const grayA = grayscaleArray(a);
    const grayB = b ? grayscaleArray(b) : null;
    for (let p = 0; p < total; p++) {
      const binA = grayA[p] > threshold ? 255 : 0;
      const binB = grayB ? (grayB[p] > threshold ? 255 : 0) : 0;
      let value = 0;
      switch (op) {
        case 'and': value = binA & binB; break;
        case 'or': value = binA | binB; break;
        case 'xor': value = binA ^ binB; break;
        case 'not': value = 255 - binA; break;
      }
      const i = p * 4;
      dst[i] = value;
      dst[i + 1] = value;
      dst[i + 2] = value;
      dst[i + 3] = 255;
      if (value === 255) whitePixels++;
      if (Math.round(luminance(srcA[i], srcA[i + 1], srcA[i + 2])) !== value) changedPixels++;
    }
  } else {
    for (let p = 0; p < total; p++) {
      const i = p * 4;
      for (let c = 0; c < 3; c++) {
        const av = srcA[i + c];
        const bv = srcB ? srcB[i + c] : 0;
        let value = 0;
        switch (op) {
          case 'and': value = av & bv; break;
          case 'or': value = av | bv; break;
          case 'xor': value = av ^ bv; break;
          case 'not': value = 255 - av; break;
        }
        dst[i + c] = value;
      }
      dst[i + 3] = 255;
      const grayOut = Math.round(luminance(dst[i], dst[i + 1], dst[i + 2]));
      if (grayOut > 127) whitePixels++;
      if (dst[i] !== srcA[i] || dst[i + 1] !== srcA[i + 1] || dst[i + 2] !== srcA[i + 2]) changedPixels++;
    }
  }

  return {
    image: out,
    whitePercent: (whitePixels / total) * 100,
    changedPercent: (changedPixels / total) * 100,
  };
}

export type IntensityOp = 'brightness' | 'contrast' | 'negative';

export interface IntensityResult {
  image: ImageData;
  clipped: number;
}

/** Brightness, contrast factor, dan image negative. */
export function intensityOperation(
  source: ImageData,
  op: IntensityOp,
  value: number,
): IntensityResult {
  const out = createImageData(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  let clipped = 0;

  for (let i = 0; i < src.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const input = src[i + c];
      let raw = input;
      if (op === 'brightness') raw = input + value;
      else if (op === 'contrast') raw = value * (input - 128) + 128;
      else if (op === 'negative') raw = 255 - input;
      if (raw > 255 || raw < 0) clipped++;
      dst[i + c] = Math.round(clamp255(raw));
    }
    dst[i + 3] = 255;
  }
  return { image: out, clipped };
}

export interface OtsuResult {
  threshold: number;
  valid: boolean;
  betweenClassVariance: number;
}

/**
 * Otsu otomatis: memilih T yang memaksimalkan variansi antar-kelas.
 * Jika citra seragam (variansi 0), threshold dikembalikan 127 dan valid=false.
 */
export function otsuThreshold(source: ImageData): OtsuResult {
  const gray = grayscaleArray(source);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) histogram[gray[i]]++;

  const total = gray.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * histogram[i];

  let sumBackground = 0;
  let weightBackground = 0;
  let bestVariance = -1;
  let bestThreshold = 127;

  for (let t = 0; t < 256; t++) {
    weightBackground += histogram[t];
    if (weightBackground === 0) continue;
    const weightForeground = total - weightBackground;
    if (weightForeground === 0) break;

    sumBackground += t * histogram[t];
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sumAll - sumBackground) / weightForeground;
    const variance =
      weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;

    if (variance > bestVariance) {
      bestVariance = variance;
      bestThreshold = t;
    }
  }

  return {
    threshold: bestVariance > 0 ? bestThreshold : 127,
    valid: bestVariance > 0,
    betweenClassVariance: Math.max(0, bestVariance),
  };
}

/** Threshold global: luminance > T → 255, selain itu → 0. */
export function globalThreshold(source: ImageData, threshold: number): ImageData {
  const out = createImageData(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    const gray = Math.round(luminance(src[i], src[i + 1], src[i + 2]));
    const value = gray > threshold ? 255 : 0;
    dst[i] = value;
    dst[i + 1] = value;
    dst[i + 2] = value;
    dst[i + 3] = 255;
  }
  return out;
}

/**
 * Adaptive threshold dengan integral image.
 * Rata-rata lokal jendela k×k dihitung O(1) per piksel, sehingga tetap cepat
 * untuk blockSize besar. Aturan: p > mean − C → putih.
 */
export function adaptiveThreshold(source: ImageData, blockSize: number, constant: number): ImageData {
  const { width, height } = source;
  const gray = grayscaleArray(source);
  const stride = width + 1;
  const integral = new Float64Array((width + 1) * (height + 1));

  // Integral image: I(x,y) = jumlah semua piksel di kiri-atas (x,y).
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += gray[y * width + x];
      integral[(y + 1) * stride + (x + 1)] =
        integral[y * stride + (x + 1)] + rowSum;
    }
  }

  const size = Math.max(3, blockSize % 2 === 0 ? blockSize + 1 : blockSize);
  const radius = Math.floor(size / 2);
  const out = createImageData(width, height);
  const dst = out.data;

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * stride + (x1 + 1)] -
        integral[y0 * stride + (x1 + 1)] -
        integral[(y1 + 1) * stride + x0] +
        integral[y0 * stride + x0];
      const mean = sum / count;
      const value = gray[y * width + x] > mean - constant ? 255 : 0;
      const i = (y * width + x) * 4;
      dst[i] = value;
      dst[i + 1] = value;
      dst[i + 2] = value;
      dst[i + 3] = 255;
    }
  }
  return out;
}

export interface BinaryStats {
  whitePercent: number;
  blackPercent: number;
}

export function binaryStats(image: ImageData): BinaryStats {
  let white = 0;
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 127) white++;
  }
  const total = image.width * image.height;
  return {
    whitePercent: (white / total) * 100,
    blackPercent: ((total - white) / total) * 100,
  };
}
