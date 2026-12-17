/**
 * Modul C — Histogram.
 * Menghitung distribusi intensitas, contrast stretching, dan histogram matching
 * (spesifikasi histogram) secara manual.
 */
import { grayscaleArray } from './color';
import { clamp255, cloneImageData, createImageData, luminance } from './utils';

export interface Histograms {
  gray: Uint32Array;
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  total: number;
}

/** Satu kali lintasan untuk histogram grayscale + R/G/B. */
export function computeHistograms(source: ImageData): Histograms {
  const gray = new Uint32Array(256);
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const data = source.data;
  for (let i = 0; i < data.length; i += 4) {
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    r[rv]++;
    g[gv]++;
    b[bv]++;
    gray[Math.round(luminance(rv, gv, bv))]++;
  }
  return { gray, r, g, b, total: source.width * source.height };
}

/** Normalisasi histogram menjadi probabilitas; jumlah seluruh bin = 1. */
export function normalizeHistogram(histogram: ArrayLike<number>): Float64Array {
  let total = 0;
  for (let i = 0; i < histogram.length; i++) total += histogram[i];
  const out = new Float64Array(histogram.length);
  if (total <= 0) return out;
  for (let i = 0; i < histogram.length; i++) out[i] = histogram[i] / total;
  return out;
}

/** CDF ternormalisasi 0–1. */
export function cumulativeDistribution(histogram: ArrayLike<number>): Float64Array {
  const probabilities = normalizeHistogram(histogram);
  const cdf = new Float64Array(probabilities.length);
  let running = 0;
  for (let i = 0; i < probabilities.length; i++) {
    running += probabilities[i];
    cdf[i] = running;
  }
  if (cdf.length > 0) cdf[cdf.length - 1] = 1;
  return cdf;
}

export interface HistogramStats {
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  median: number;
  mode: number;
  entropy: number;
  unique: number;
  total: number;
}

/** Statistik deskriptif histogram grayscale. Aman untuk citra 1 warna. */
export function histogramStats(histogram: ArrayLike<number>): HistogramStats {
  let total = 0;
  let sum = 0;
  let min = 255;
  let max = 0;
  let mode = 0;
  let modeCount = -1;
  let unique = 0;
  let entropy = 0;

  for (let i = 0; i < histogram.length; i++) {
    const count = histogram[i];
    total += count;
    sum += i * count;
    if (count > 0) {
      if (i < min) min = i;
      if (i > max) max = i;
      unique++;
    }
    if (count > modeCount) {
      modeCount = count;
      mode = i;
    }
  }

  if (total === 0) {
    return { mean: 0, stdDev: 0, min: 0, max: 0, median: 0, mode: 0, entropy: 0, unique: 0, total: 0 };
  }

  const mean = sum / total;
  let variance = 0;
  for (let i = 0; i < histogram.length; i++) {
    const count = histogram[i];
    if (count === 0) continue;
    const p = count / total;
    variance += p * (i - mean) ** 2;
    entropy -= p * Math.log2(p);
  }

  let cumulative = 0;
  let median = 0;
  for (let i = 0; i < histogram.length; i++) {
    cumulative += histogram[i];
    if (cumulative >= total / 2) {
      median = i;
      break;
    }
  }

  return {
    mean,
    stdDev: Math.sqrt(Math.max(0, variance)),
    min: unique > 0 ? min : 0,
    max: unique > 0 ? max : 0,
    median,
    mode,
    entropy,
    unique,
    total,
  };
}

/** Nilai intensitas pada persentil tertentu (0–100). */
export function histogramPercentile(histogram: ArrayLike<number>, percentile: number): number {
  let total = 0;
  for (let i = 0; i < histogram.length; i++) total += histogram[i];
  if (total === 0) return 0;
  const target = (Math.max(0, Math.min(100, percentile)) / 100) * total;
  let cumulative = 0;
  for (let i = 0; i < histogram.length; i++) {
    cumulative += histogram[i];
    if (cumulative >= target) return i;
  }
  return histogram.length - 1;
}

export interface StretchOptions {
  usePercentile: boolean;
  lowPercent: number;
  highPercent: number;
}

export interface StretchResult {
  image: ImageData;
  sourceMin: number;
  sourceMax: number;
  low: number;
  high: number;
  resultMin: number;
  resultMax: number;
  flat: boolean;
  clippedLow: number;
  clippedHigh: number;
}

/**
 * Contrast stretching: s = (r − rmin) / (rmax − rmin) × 255.
 * Bila memakai percentile clipping, rmin/rmax diganti persentil 1% dan 99%
 * agar outlier tidak mendominasi rentang.
 */
export function stretchHistogram(source: ImageData, options: StretchOptions): StretchResult {
  const histograms = computeHistograms(source);
  const stats = histogramStats(histograms.gray);
  let low = stats.min;
  let high = stats.max;

  if (options.usePercentile) {
    const pLow = histogramPercentile(histograms.gray, options.lowPercent);
    const pHigh = histogramPercentile(histograms.gray, options.highPercent);
    if (pHigh > pLow) {
      low = pLow;
      high = pHigh;
    }
  }

  if (high <= low) {
    return {
      image: cloneImageData(source),
      sourceMin: stats.min,
      sourceMax: stats.max,
      low: stats.min,
      high: stats.max,
      resultMin: stats.min,
      resultMax: stats.max,
      flat: true,
      clippedLow: 0,
      clippedHigh: 0,
    };
  }

  const scale = 255 / (high - low);
  const out = createImageData(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    dst[i] = Math.round(clamp255((src[i] - low) * scale));
    dst[i + 1] = Math.round(clamp255((src[i + 1] - low) * scale));
    dst[i + 2] = Math.round(clamp255((src[i + 2] - low) * scale));
    dst[i + 3] = 255;
  }

  let clippedLow = 0;
  let clippedHigh = 0;
  for (let i = 0; i < low; i++) clippedLow += histograms.gray[i];
  for (let i = high + 1; i < 256; i++) clippedHigh += histograms.gray[i];

  const resultStats = histogramStats(computeHistograms(out).gray);
  return {
    image: out,
    sourceMin: stats.min,
    sourceMax: stats.max,
    low,
    high,
    resultMin: resultStats.min,
    resultMax: resultStats.max,
    flat: false,
    clippedLow,
    clippedHigh,
  };
}

export type BuiltInTargetId = 'bright' | 'dark' | 'bimodal' | 'flat';

export interface BuiltInTarget {
  id: BuiltInTargetId;
  name: string;
  description: string;
  weights: Float64Array;
}

function gaussianWeights(center: number, sigma: number, amplitude = 1): Float64Array {
  const weights = new Float64Array(256);
  for (let i = 0; i < 256; i++) {
    weights[i] = amplitude * Math.exp(-((i - center) ** 2) / (2 * sigma * sigma));
  }
  return weights;
}

function normalizeWeights(weights: Float64Array): Float64Array {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += weights[i];
  if (sum <= 0) {
    weights.fill(1);
    return weights;
  }
  for (let i = 0; i < weights.length; i++) weights[i] /= sum;
  return weights;
}

export const BUILT_IN_TARGETS: BuiltInTarget[] = [
  {
    id: 'bright',
    name: 'Terang',
    description: 'Distribusi condong ke intensitas tinggi, cocok untuk efek high-key.',
    weights: normalizeWeights(gaussianWeights(200, 38)),
  },
  {
    id: 'dark',
    name: 'Gelap',
    description: 'Distribusi condong ke intensitas rendah, memberi suasana low-key.',
    weights: normalizeWeights(gaussianWeights(55, 36)),
  },
  {
    id: 'bimodal',
    name: 'Kontras Tinggi (Bimodal)',
    description: 'Dua puncak gelap–terang untuk meningkatkan kontras global.',
    weights: normalizeWeights(
      (() => {
        const a = gaussianWeights(52, 26, 1);
        const b = gaussianWeights(202, 30, 1);
        for (let i = 0; i < 256; i++) a[i] += b[i];
        return a;
      })(),
    ),
  },
  {
    id: 'flat',
    name: 'Flat / Seragam',
    description: 'Semua intensitas berpeluang sama; mirip histogram equalization.',
    weights: normalizeWeights(new Float64Array(256).fill(1)),
  },
];

export function getBuiltInTarget(id: BuiltInTargetId): BuiltInTarget {
  return BUILT_IN_TARGETS.find((target) => target.id === id) ?? BUILT_IN_TARGETS[0];
}

/** LUT monoton: memetakan kuantil sumber ke kuantil target terdekat. */
function buildMatchingLut(sourceHistogram: ArrayLike<number>, targetCdf: Float64Array): Uint8Array {
  const sourceCdf = cumulativeDistribution(sourceHistogram);
  const lut = new Uint8Array(256);
  let j = 0;
  for (let i = 0; i < 256; i++) {
    const q = sourceCdf[i];
    while (j < 255 && targetCdf[j] < q) j++;
    lut[i] = j;
  }
  return lut;
}

export interface MatchingResult {
  image: ImageData;
  lutR: Uint8Array;
  lutG: Uint8Array;
  lutB: Uint8Array;
  sourceCdfGray: Float64Array;
  targetCdfGray: Float64Array;
  resultCdfGray: Float64Array;
  targetHistogramGray: Float64Array;
  targetName: string;
  sourceHistograms: Histograms;
  resultHistograms: Histograms;
}

/**
 * Histogram matching (spesifikasi).
 * Citra referensi / distribusi target dihitung CDF-nya, lalu tiap kanal
 * sumber dipetakan ke kuantil target melalui LUT.
 */
export function matchHistogram(
  source: ImageData,
  reference: ImageData | null,
  targetId: BuiltInTargetId,
): MatchingResult {
  const sourceHistograms = computeHistograms(source);
  const builtIn = getBuiltInTarget(targetId);
  const targetName = reference ? 'Citra Referensi' : builtIn.name;

  let targetR: ArrayLike<number>;
  let targetG: ArrayLike<number>;
  let targetB: ArrayLike<number>;
  let targetGray: ArrayLike<number>;

  if (reference) {
    const refHistograms = computeHistograms(reference);
    targetR = refHistograms.r;
    targetG = refHistograms.g;
    targetB = refHistograms.b;
    targetGray = refHistograms.gray;
  } else {
    const scale = sourceHistograms.total;
    const weights = new Float64Array(256);
    for (let i = 0; i < 256; i++) weights[i] = builtIn.weights[i] * scale;
    targetR = weights;
    targetG = weights;
    targetB = weights;
    targetGray = weights;
  }

  const targetCdfR = cumulativeDistribution(targetR);
  const targetCdfG = cumulativeDistribution(targetG);
  const targetCdfB = cumulativeDistribution(targetB);
  const targetCdfGray = cumulativeDistribution(targetGray);

  const lutR = buildMatchingLut(sourceHistograms.r, targetCdfR);
  const lutG = buildMatchingLut(sourceHistograms.g, targetCdfG);
  const lutB = buildMatchingLut(sourceHistograms.b, targetCdfB);

  const out = createImageData(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    dst[i] = lutR[src[i]];
    dst[i + 1] = lutG[src[i + 1]];
    dst[i + 2] = lutB[src[i + 2]];
    dst[i + 3] = 255;
  }

  const resultHistograms = computeHistograms(out);
  const targetHistogramGray = new Float64Array(256);
  const scale = sourceHistograms.total;
  for (let i = 0; i < 256; i++) {
    targetHistogramGray[i] = (targetGray[i] / (reference ? reference.width * reference.height : 1)) * scale;
  }

  return {
    image: out,
    lutR,
    lutG,
    lutB,
    sourceCdfGray: cumulativeDistribution(sourceHistograms.gray),
    targetCdfGray,
    resultCdfGray: cumulativeDistribution(resultHistograms.gray),
    targetHistogramGray,
    targetName,
    sourceHistograms,
    resultHistograms,
  };
}

/** Uji cepat keseragaman citra; berguna untuk pesan analisis. */
export function isFlatImage(source: ImageData): boolean {
  const gray = grayscaleArray(source);
  if (gray.length === 0) return true;
  const first = gray[0];
  for (let i = 1; i < gray.length; i++) {
    if (gray[i] !== first) return false;
  }
  return true;
}
