/**
 * Modul A — Konversi Warna.
 * Semua konversi dihitung manual per piksel, bukan memakai library black-box.
 */
import { createImageData, luminance } from './utils';

export type GrayMode = 'luminance' | 'average';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HsvColor {
  h: number; // 0–360 derajat
  s: number; // 0–1
  v: number; // 0–1
}

export interface YCbCrColor {
  y: number;
  cb: number;
  cr: number;
}

/** Konversi RGB → Grayscale dengan rumus BT.601 atau rata-rata sederhana. */
export function rgbToGrayscale(source: ImageData, mode: GrayMode = 'luminance'): ImageData {
  const out = createImageData(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    const r = src[i];
    const g = src[i + 1];
    const b = src[i + 2];
    const value = mode === 'average' ? (r + g + b) / 3 : luminance(r, g, b);
    const gray = Math.round(value);
    dst[i] = gray;
    dst[i + 1] = gray;
    dst[i + 2] = gray;
    dst[i + 3] = 255;
  }
  return out;
}

/** Array nilai grayscale per piksel (0–255). */
export function grayscaleArray(source: ImageData, mode: GrayMode = 'luminance'): Uint8ClampedArray {
  const pixels = source.width * source.height;
  const out = new Uint8ClampedArray(pixels);
  const src = source.data;
  for (let p = 0, i = 0; p < pixels; p++, i += 4) {
    out[p] = Math.round(
      mode === 'average' ? (src[i] + src[i + 1] + src[i + 2]) / 3 : luminance(src[i], src[i + 1], src[i + 2]),
    );
  }
  return out;
}

/** RGB → Biner: luminance dibandingkan dengan threshold T. */
export function rgbToBinary(source: ImageData, threshold: number): ImageData {
  const out = createImageData(source.width, source.height);
  const src = source.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    const value = Math.round(luminance(src[i], src[i + 1], src[i + 2])) > threshold ? 255 : 0;
    dst[i] = value;
    dst[i + 1] = value;
    dst[i + 2] = value;
    dst[i + 3] = 255;
  }
  return out;
}

/** Konversi satu piksel RGB → HSV. H dalam derajat, S dan V ternormalisasi. */
export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : delta / max;
  return { h, s, v: max };
}

/** Konversi HSV → RGB, dipakai untuk membuat citra contoh spektrum. */
export function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hh < 60) [rp, gp, bp] = [c, x, 0];
  else if (hh < 120) [rp, gp, bp] = [x, c, 0];
  else if (hh < 180) [rp, gp, bp] = [0, c, x];
  else if (hh < 240) [rp, gp, bp] = [0, x, c];
  else if (hh < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

/** Konversi satu piksel RGB → YCbCr standar BT.601. */
export function rgbToYCbCr(r: number, g: number, b: number): YCbCrColor {
  return {
    y: 0.299 * r + 0.587 * g + 0.114 * b,
    cb: 128 - 0.168736 * r - 0.331264 * g + 0.5 * b,
    cr: 128 + 0.5 * r - 0.418688 * g - 0.081312 * b,
  };
}

export interface ColorChannel {
  key: string;
  label: string;
  image: ImageData;
}

export interface ColorConversionResult {
  combined: ImageData;
  channels: ColorChannel[];
  stats: {
    meanR: number;
    meanG: number;
    meanB: number;
    meanHue: number;
    meanSaturation: number;
    meanValue: number;
    meanY: number;
    meanCb: number;
    meanCr: number;
  };
}

/**
 * RGB → HSV + channel terpisah.
 * "Pseudo-RGB" menyandikan H→R, S→G, V→B agar ketiga komponen terlihat sekaligus.
 */
export function convertToHsv(source: ImageData): ColorConversionResult {
  const { width, height, data } = source;
  const combined = createImageData(width, height);
  const hueImage = createImageData(width, height);
  const satImage = createImageData(width, height);
  const valImage = createImageData(width, height);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumS = 0;
  let sumV = 0;
  let hueCos = 0;
  let hueSin = 0;
  let hueWeight = 0;

  for (let p = 0, i = 0; p < width * height; p++, i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const hsv = rgbToHsv(r, g, b);
    const hByte = Math.round((hsv.h / 360) * 255);
    const sByte = Math.round(hsv.s * 255);
    const vByte = Math.round(hsv.v * 255);

    combined.data[i] = hByte;
    combined.data[i + 1] = sByte;
    combined.data[i + 2] = vByte;
    combined.data[i + 3] = 255;

    hueImage.data[i] = hByte;
    hueImage.data[i + 1] = hByte;
    hueImage.data[i + 2] = hByte;
    hueImage.data[i + 3] = 255;

    satImage.data[i] = sByte;
    satImage.data[i + 1] = sByte;
    satImage.data[i + 2] = sByte;
    satImage.data[i + 3] = 255;

    valImage.data[i] = vByte;
    valImage.data[i + 1] = vByte;
    valImage.data[i + 2] = vByte;
    valImage.data[i + 3] = 255;

    sumR += r;
    sumG += g;
    sumB += b;
    sumS += hsv.s;
    sumV += hsv.v;
    const weight = hsv.s;
    if (weight > 0.001) {
      const rad = (hsv.h * Math.PI) / 180;
      hueCos += Math.cos(rad) * weight;
      hueSin += Math.sin(rad) * weight;
      hueWeight += weight;
    }
  }

  const total = width * height;
  let meanHue = 0;
  if (hueWeight > 0) {
    meanHue = (Math.atan2(hueSin / hueWeight, hueCos / hueWeight) * 180) / Math.PI;
    if (meanHue < 0) meanHue += 360;
  }

  return {
    combined,
    channels: [
      { key: 'h', label: 'Channel H (Hue)', image: hueImage },
      { key: 's', label: 'Channel S (Saturation)', image: satImage },
      { key: 'v', label: 'Channel V (Value)', image: valImage },
    ],
    stats: {
      meanR: sumR / total,
      meanG: sumG / total,
      meanB: sumB / total,
      meanHue,
      meanSaturation: sumS / total,
      meanValue: sumV / total,
      meanY: 0,
      meanCb: 0,
      meanCr: 0,
    },
  };
}

/**
 * RGB → YCbCr + channel terpisah.
 * Channel chroma ditampilkan sebagai level 0–255 dengan titik netral 128.
 */
export function convertToYCbCr(source: ImageData): ColorConversionResult {
  const { width, height, data } = source;
  const combined = createImageData(width, height);
  const yImage = createImageData(width, height);
  const cbImage = createImageData(width, height);
  const crImage = createImageData(width, height);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumY = 0;
  let sumCb = 0;
  let sumCr = 0;

  for (let p = 0, i = 0; p < width * height; p++, i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const { y, cb, cr } = rgbToYCbCr(r, g, b);
    const yByte = Math.round(y);
    const cbByte = Math.round(cb);
    const crByte = Math.round(cr);

    combined.data[i] = yByte;
    combined.data[i + 1] = cbByte;
    combined.data[i + 2] = crByte;
    combined.data[i + 3] = 255;

    for (const [target, value] of [
      [yImage, yByte],
      [cbImage, cbByte],
      [crImage, crByte],
    ] as const) {
      target.data[i] = value;
      target.data[i + 1] = value;
      target.data[i + 2] = value;
      target.data[i + 3] = 255;
    }

    sumR += r;
    sumG += g;
    sumB += b;
    sumY += y;
    sumCb += cb;
    sumCr += cr;
  }

  const total = width * height;
  return {
    combined,
    channels: [
      { key: 'y', label: 'Channel Y (Luma)', image: yImage },
      { key: 'cb', label: 'Channel Cb', image: cbImage },
      { key: 'cr', label: 'Channel Cr', image: crImage },
    ],
    stats: {
      meanR: sumR / total,
      meanG: sumG / total,
      meanB: sumB / total,
      meanHue: 0,
      meanSaturation: 0,
      meanValue: 0,
      meanY: sumY / total,
      meanCb: sumCb / total,
      meanCr: sumCr / total,
    },
  };
}
