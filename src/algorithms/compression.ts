/**
 * Modul F — Pemampatan Citra (Bonus).
 * 1) Lossy  : DCT 2D blok 8×8 + kuantisasi (simulasi JPEG).
 * 2) Lossless: Run-Length Encoding (RLE) 2 byte per run + dekode penuh.
 */
import { luminance, resizeBilinear, createImageData } from './utils';

/** Tabel kuantisasi luminance JPEG standar (row-major). */
export const JPEG_LUMINANCE_QUANT: number[][] = [
  [16, 11, 10, 16, 24, 40, 51, 61],
  [12, 12, 14, 19, 26, 58, 60, 55],
  [14, 13, 16, 24, 40, 57, 69, 56],
  [14, 17, 22, 29, 51, 87, 80, 62],
  [18, 22, 37, 56, 68, 109, 103, 77],
  [24, 35, 55, 64, 81, 104, 113, 92],
  [49, 64, 78, 87, 103, 121, 120, 101],
  [72, 92, 95, 98, 112, 100, 103, 99],
];

/** Urutan zig-zag indeks koefisien 8×8 (row-major). */
export const ZIGZAG_ORDER: number[] = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27,
  20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58,
  59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];

/**
 * Tabel kosinus 1D untuk DCT/IDCT 8 titik:
 * basis[u][x] = C(u) · cos((2x + 1)uπ / 16), dengan C(0)=1/√2.
 * Dengan tabel ini, DCT 2D hanya perlu dua perkalian matriks 8×8.
 */
const DCT_BASIS = (() => {
  const basis = new Float64Array(64);
  for (let u = 0; u < 8; u++) {
    const c = u === 0 ? 1 / Math.SQRT2 : 1;
    for (let x = 0; x < 8; x++) {
      basis[u * 8 + x] = c * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
    }
  }
  return basis;
})();

/** Faktor skala kualitas JPEG: quality kecil → quantizer besar (lebih lossy). */
export function scaleQuantMatrix(quality: number): number[][] {
  const q = Math.max(1, Math.min(100, Math.round(quality)));
  const scale = q < 50 ? 5000 / q : 200 - 2 * q;
  return JPEG_LUMINANCE_QUANT.map((row) =>
    row.map((base) => Math.max(1, Math.min(255, Math.floor((base * scale + 50) / 100)))),
  );
}

/** Forward 2D DCT untuk satu blok 8×8 (ortogonal, energi terkonsentrasi di DC). */
function dct8x8(input: Float64Array, output: Float64Array, temp: Float64Array): void {
  // Transform horizontal: temp[y][u] = 0.5 Σ_x input[y][x] · basis[u][x]
  for (let y = 0; y < 8; y++) {
    const row = y * 8;
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      const bRow = u * 8;
      for (let x = 0; x < 8; x++) sum += input[row + x] * DCT_BASIS[bRow + x];
      temp[row + u] = 0.5 * sum;
    }
  }
  // Transform vertikal: output[v][u] = 0.5 Σ_y temp[y][u] · basis[v][y]
  for (let v = 0; v < 8; v++) {
    const bRow = v * 8;
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      for (let y = 0; y < 8; y++) sum += temp[y * 8 + u] * DCT_BASIS[bRow + y];
      output[v * 8 + u] = 0.5 * sum;
    }
  }
}

/** Inverse 2D DCT untuk satu blok 8×8. */
function idct8x8(input: Float64Array, output: Float64Array, temp: Float64Array): void {
  // Transform vertikal balik: temp[y][u] = 0.5 Σ_v input[v][u] · basis[v][y]
  for (let y = 0; y < 8; y++) {
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      for (let v = 0; v < 8; v++) sum += input[v * 8 + u] * DCT_BASIS[v * 8 + y];
      temp[y * 8 + u] = 0.5 * sum;
    }
  }
  // Transform horizontal balik: output[y][x] = 0.5 Σ_u temp[y][u] · basis[u][x]
  for (let y = 0; y < 8; y++) {
    const row = y * 8;
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let u = 0; u < 8; u++) sum += temp[row + u] * DCT_BASIS[u * 8 + x];
      output[row + x] = 0.5 * sum;
    }
  }
}

export interface PreparedCompression {
  image: ImageData;
  sourceWidth: number;
  sourceHeight: number;
  contentWidth: number;
  contentHeight: number;
  processWidth: number;
  processHeight: number;
  resized: boolean;
  padded: boolean;
}

/**
 * Menyiapkan citra grayscale untuk perbandingan apple-to-apple:
 * - konversi luminance BT.601,
 * - downscale bila sisi terpanjang > maxSide (default 512),
 * - padding tepi (replikasi) agar ukuran kelipatan 8.
 */
export function prepareCompressionImage(source: ImageData, maxSide = 512): PreparedCompression {
  const gray = createImageData(source.width, source.height);
  const src = source.data;
  const dst = gray.data;
  for (let i = 0; i < src.length; i += 4) {
    const g = Math.round(luminance(src[i], src[i + 1], src[i + 2]));
    dst[i] = g;
    dst[i + 1] = g;
    dst[i + 2] = g;
    dst[i + 3] = 255;
  }

  const longest = Math.max(source.width, source.height);
  const resized = longest > maxSide;
  const scale = resized ? maxSide / longest : 1;
  const contentWidth = Math.max(1, Math.round(source.width * scale));
  const contentHeight = Math.max(1, Math.round(source.height * scale));
  const resizedGray =
    resized || contentWidth !== source.width || contentHeight !== source.height
      ? resizeBilinear(gray, contentWidth, contentHeight)
      : gray;

  const processWidth = Math.ceil(contentWidth / 8) * 8;
  const processHeight = Math.ceil(contentHeight / 8) * 8;
  const padded = processWidth !== contentWidth || processHeight !== contentHeight;
  const image = padded ? createImageData(processWidth, processHeight) : createImageData(contentWidth, contentHeight);
  const paddedDst = image.data;
  const srcData = resizedGray.data;

  for (let y = 0; y < processHeight; y++) {
    const sy = Math.min(contentHeight - 1, y);
    for (let x = 0; x < processWidth; x++) {
      const sx = Math.min(contentWidth - 1, x);
      const si = (sy * contentWidth + sx) * 4;
      const di = (y * processWidth + x) * 4;
      const g = srcData[si];
      paddedDst[di] = g;
      paddedDst[di + 1] = g;
      paddedDst[di + 2] = g;
      paddedDst[di + 3] = 255;
    }
  }

  return {
    image,
    sourceWidth: source.width,
    sourceHeight: source.height,
    contentWidth,
    contentHeight,
    processWidth,
    processHeight,
    resized,
    padded,
  };
}

export interface DctResult {
  image: ImageData;
  quality: number;
  quantMatrix: number[][];
  zeroPercent: number;
  nonzeroCoefficients: number;
  totalCoefficients: number;
  blocks: number;
  estimatedBytes: number;
  originalBytes: number;
  compressionRatio: number;
  mse: number;
  psnr: number;
  timeMs: number;
}

/**
 * DCT + kuantisasi + IDCT.
 * Setiap blok 8×8: geser −128 → DCT 2D → bagi matriks kuantisasi → bulatkan
 * → dekuantisasi → IDCT 2D → +128 → clamp 0–255.
 */
export function dctCompress(source: ImageData, quality: number): DctResult {
  const started = performance.now();
  const { width, height, data } = source;
  const quant = scaleQuantMatrix(quality);
  const out = createImageData(width, height);
  const dst = out.data;

  const block = new Float64Array(64);
  const coeff = new Float64Array(64);
  const temp = new Float64Array(64);
  const quantized = new Int16Array(64);
  const dequantized = new Float64Array(64);
  const reconstructed = new Float64Array(64);

  let totalCoefficients = 0;
  let nonzeroCoefficients = 0;
  let estimatedBytes = 64; // header simulasi
  let blocks = 0;
  let squaredError = 0;

  for (let by = 0; by < height; by += 8) {
    for (let bx = 0; bx < width; bx += 8) {
      blocks++;
      // Ambil blok 8×8 dan geser level −128.
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const i = ((by + y) * width + (bx + x)) * 4;
          block[y * 8 + x] = data[i] - 128;
        }
      }

      dct8x8(block, coeff, temp);

      // Kuantisasi + hitung koefisien nol/run.
      let blockNonZeroAc = 0;
      let zeroRuns = 0;
      let pendingZeros = 0;
      let trailingZeros = false;

      for (let k = 0; k < 64; k++) {
        const zig = ZIGZAG_ORDER[k];
        const qValue = Math.round(coeff[zig] / quant[Math.floor(zig / 8)][zig % 8]);
        quantized[zig] = qValue;
        if (qValue === 0) {
          totalCoefficients++;
          if (k > 0) pendingZeros++;
        } else {
          nonzeroCoefficients++;
          if (k > 0) {
            blockNonZeroAc++;
            if (pendingZeros > 0) {
              zeroRuns++;
              pendingZeros = 0;
            }
          }
        }
        if (k === 63) trailingZeros = qValue === 0;
      }

      // Estimasi byte terkompresi (transparan, bukan file JPEG nyata):
      // 1 byte DC per blok + 1 byte per AC non-nol + 1 byte per run nol
      // + 1 byte EOB bila blok diakhiri koefisien nol.
      estimatedBytes += 1 + blockNonZeroAc + zeroRuns + (trailingZeros ? 1 : 0);

      // Dekuantisasi + IDCT + kembalikan level +128.
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const idx = y * 8 + x;
          dequantized[idx] = quantized[idx] * quant[y][x];
        }
      }
      idct8x8(dequantized, reconstructed, temp);

      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const oi = ((by + y) * width + (bx + x)) * 4;
          const value = Math.round(Math.max(0, Math.min(255, reconstructed[y * 8 + x] + 128)));
          dst[oi] = value;
          dst[oi + 1] = value;
          dst[oi + 2] = value;
          dst[oi + 3] = 255;
          const diff = value - data[oi];
          squaredError += diff * diff;
        }
      }
    }
  }

  const totalPixels = width * height;
  const mse = squaredError / totalPixels;
  const originalBytes = totalPixels;
  const psnr = mse === 0 ? Number.POSITIVE_INFINITY : 10 * Math.log10((255 * 255) / mse);

  return {
    image: out,
    quality: Math.max(1, Math.min(100, Math.round(quality))),
    quantMatrix: quant,
    zeroPercent: totalCoefficients > 0 ? (1 - nonzeroCoefficients / totalCoefficients) * 100 : 0,
    nonzeroCoefficients,
    totalCoefficients,
    blocks,
    estimatedBytes,
    originalBytes,
    compressionRatio: originalBytes / Math.max(1, estimatedBytes),
    mse,
    psnr,
    timeMs: performance.now() - started,
  };
}

export interface RleToken {
  value: number;
  count: number;
}

export interface RleResult {
  decoded: ImageData;
  tokenCount: number;
  rleBytes: number;
  originalBytes: number;
  compressionRatio: number;
  sampleTokens: RleToken[];
  mse: number;
  psnr: number;
  timeMs: number;
}

/**
 * Run-Length Encoding lossless.
 * Aliran piksel grayscale diubah menjadi pasangan [nilai, jumlah_run].
 * Jumlah run dibatasi 255 agar setiap token tepat 2 byte.
 */
export function rleCompress(source: ImageData): RleResult {
  const started = performance.now();
  const { width, height, data } = source;
  const total = width * height;
  const values = new Uint8Array(total);
  for (let p = 0, i = 0; p < total; p++, i += 4) values[p] = data[i];

  // Encode: alokasikan ruang maksimum 2 byte per piksel.
  const encoded = new Uint8Array(total * 2);
  const sampleTokens: RleToken[] = [];
  let tokenCount = 0;
  let cursor = 0;

  while (cursor < total) {
    const value = values[cursor];
    let run = 0;
    // Maksimal 255 agar muat dalam 1 byte.
    while (cursor < total && run < 255 && values[cursor] === value) {
      cursor++;
      run++;
    }
    encoded[tokenCount * 2] = value;
    encoded[tokenCount * 2 + 1] = run;
    if (sampleTokens.length < 10) sampleTokens.push({ value, count: run });
    tokenCount++;
  }

  // Decode penuh untuk membuktikan sifat lossless.
  const decoded = createImageData(width, height);
  const dst = decoded.data;
  let pixel = 0;
  for (let t = 0; t < tokenCount; t++) {
    const value = encoded[t * 2];
    const run = encoded[t * 2 + 1];
    for (let k = 0; k < run && pixel < total; k++) {
      const o = pixel * 4;
      dst[o] = value;
      dst[o + 1] = value;
      dst[o + 2] = value;
      dst[o + 3] = 255;
      pixel++;
    }
  }

  // Verifikasi MSE terhadap citra asli.
  let squaredError = 0;
  for (let p = 0, i = 0; p < total; p++, i += 4) {
    const diff = dst[i] - data[i];
    squaredError += diff * diff;
  }
  const mse = squaredError / total;
  const psnr = mse === 0 ? Number.POSITIVE_INFINITY : 10 * Math.log10((255 * 255) / mse);
  const rleBytes = tokenCount * 2;
  const originalBytes = total;

  return {
    decoded,
    tokenCount,
    rleBytes,
    originalBytes,
    compressionRatio: originalBytes / Math.max(1, rleBytes),
    sampleTokens,
    mse,
    psnr,
    timeMs: performance.now() - started,
  };
}
