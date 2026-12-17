/**
 * Utilitas dasar pemrosesan citra.
 * Semua data piksel disimpan sebagai RGBA 8-bit di dalam ImageData.
 */

export function clamp255(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

export function createImageData(width: number, height: number): ImageData {
  return new ImageData(Math.max(1, width), Math.max(1, height));
}

export function cloneImageData(source: ImageData): ImageData {
  return new ImageData(new Uint8ClampedArray(source.data), source.width, source.height);
}

/** Luminance BT.601 — dipakai sebagai "grayscale" standar pada aplikasi ini. */
export function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Nilai grayscale 0–255 yang dibulatkan. */
export function grayByte(r: number, g: number, b: number): number {
  return Math.round(luminance(r, g, b));
}

/** Mengambil satu piksel (x, y) dengan koordinat integer yang aman. */
export function getPixel(
  image: ImageData,
  x: number,
  y: number,
): [number, number, number, number] {
  const px = Math.max(0, Math.min(image.width - 1, x));
  const py = Math.max(0, Math.min(image.height - 1, y));
  const i = (py * image.width + px) * 4;
  return [image.data[i], image.data[i + 1], image.data[i + 2], image.data[i + 3]];
}

/**
 * Resize bilinear murni (tanpa canvas) — dipakai untuk menyiapkan Citra B
 * dan citra internal kompresi.
 */
export function resizeBilinear(
  source: ImageData,
  newWidth: number,
  newHeight: number,
): ImageData {
  const width = Math.max(1, Math.round(newWidth));
  const height = Math.max(1, Math.round(newHeight));
  const out = createImageData(width, height);
  const src = source.data;
  const dst = out.data;
  const sw = source.width;
  const sh = source.height;

  for (let y = 0; y < height; y++) {
    const sy = ((y + 0.5) * sh) / height - 0.5;
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = Math.max(0, sy - y0);
    for (let x = 0; x < width; x++) {
      const sx = ((x + 0.5) * sw) / width - 0.5;
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = Math.max(0, sx - x0);

      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      const o = (y * width + x) * 4;

      for (let c = 0; c < 4; c++) {
        const top = src[i00 + c] * (1 - fx) + src[i10 + c] * fx;
        const bottom = src[i01 + c] * (1 - fx) + src[i11 + c] * fx;
        dst[o + c] = top * (1 - fy) + bottom * fy;
      }
    }
  }
  return out;
}

/**
 * Fit (contain + letterbox) atau stretch Citra B ke ukuran Citra A.
 * Mode fit mempertahankan rasio aspek; area kosong berwarna hitam.
 */
export function fitOrStretch(
  source: ImageData,
  targetWidth: number,
  targetHeight: number,
  mode: 'fit' | 'stretch',
): ImageData {
  if (mode === 'stretch') {
    return resizeBilinear(source, targetWidth, targetHeight);
  }

  const scale = Math.min(targetWidth / source.width, targetHeight / source.height);
  const drawWidth = Math.max(1, Math.round(source.width * scale));
  const drawHeight = Math.max(1, Math.round(source.height * scale));
  const resized = resizeBilinear(source, drawWidth, drawHeight);
  const out = createImageData(targetWidth, targetHeight);
  const ox = Math.floor((targetWidth - drawWidth) / 2);
  const oy = Math.floor((targetHeight - drawHeight) / 2);
  const dst = out.data;
  const src = resized.data;

  for (let y = 0; y < drawHeight; y++) {
    const ty = oy + y;
    if (ty < 0 || ty >= targetHeight) continue;
    for (let x = 0; x < drawWidth; x++) {
      const tx = ox + x;
      if (tx < 0 || tx >= targetWidth) continue;
      const si = (y * drawWidth + x) * 4;
      const di = (ty * targetWidth + tx) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = 255;
    }
  }
  return out;
}
