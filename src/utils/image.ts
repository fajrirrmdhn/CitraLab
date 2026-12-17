import type { LoadedImage } from '../types';
import { getSampleImageData, getSampleName, type SampleId } from './sampleImages';

/** Batas sisi pemrosesan agar browser tetap responsif. */
export const MAX_PROCESS_SIDE = 1200;
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function loadedFromImageData(
  imageData: ImageData,
  name: string,
  originalWidth = imageData.width,
  originalHeight = imageData.height,
): LoadedImage {
  return { name, imageData, originalWidth, originalHeight };
}

export function loadedFromSample(id: SampleId): LoadedImage {
  const image = getSampleImageData(id);
  return loadedFromImageData(image, getSampleName(id));
}

export function imageDataToCanvas(image: ImageData): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Membaca file gambar lokal, mengomposit latar putih (untuk PNG transparan),
 * lalu downscale ke MAX_PROCESS_SIDE agar aman untuk pemrosesan di browser.
 */
export async function loadImageFile(file: File): Promise<LoadedImage> {
  if (!ACCEPTED_TYPES.has(file.type) && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
    throw new Error('Format tidak didukung. Gunakan PNG, JPG, atau WebP.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Ukuran file melebihi 30 MB. Gunakan gambar yang lebih kecil.');
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Gambar gagal dibaca. Coba file lain.'));
      image.src = url;
    });

    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    if (!naturalWidth || !naturalHeight) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const scale = Math.min(1, MAX_PROCESS_SIDE / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    return {
      name: file.name,
      imageData,
      originalWidth: naturalWidth,
      originalHeight: naturalHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Unduh hasil sebagai PNG tanpa backend. */
export function downloadImageData(image: ImageData, filename: string): void {
  const canvas = imageDataToCanvas(image);
  const safeName = filename.replace(/[\\/:*?"<>|]+/g, '-').replace(/\.png$/i, '');
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${safeName}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, 'image/png');
}
