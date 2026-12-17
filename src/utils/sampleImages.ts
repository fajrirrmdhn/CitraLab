/**
 * Citra contoh 100% prosedural — digambar dengan Canvas API.
 * Tidak ada fetch URL eksternal, sehingga bebas CORS saat deploy statis.
 */
import { hsvToRgb } from '../algorithms/color';

export type SampleId = 'spectrum' | 'shapes' | 'noisy' | 'lowcontrast';

export interface SampleDefinition {
  id: SampleId;
  name: string;
  description: string;
  tags: string[];
}

export const SAMPLE_DEFINITIONS: SampleDefinition[] = [
  {
    id: 'spectrum',
    name: 'Gradasi Warna & Spektrum',
    description: 'Hue horizontal dan value vertikal — ideal untuk HSV/YCbCr & histogram RGB.',
    tags: ['HSV', 'YCbCr', 'Histogram'],
  },
  {
    id: 'shapes',
    name: 'Bentuk Geometris Biner',
    description: 'Bentuk putih di latar hitam — jelas untuk operasi logika & RLE.',
    tags: ['AND/OR/XOR', 'RLE', 'Threshold'],
  },
  {
    id: 'noisy',
    name: 'Foto Sintetik Bernoise',
    description: 'Pemandangan senja dengan detail halus + noise — uji Gaussian vs high-pass.',
    tags: ['Gaussian', 'Sharpening', 'Noise'],
  },
  {
    id: 'lowcontrast',
    name: 'Pemandangan Kontras Rendah',
    description: 'Rentang intensitas sempit — ideal untuk stretching, matching, & Otsu.',
    tags: ['Stretching', 'Matching', 'Otsu'],
  },
];

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');
  return [canvas, ctx];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Spektrum hue × value, dibuat langsung per piksel. */
function createSpectrum(): ImageData {
  const width = 1000;
  const height = 680;
  const image = new ImageData(width, height);
  const data = image.data;
  for (let y = 0; y < height; y++) {
    const v = 1 - 0.62 * (y / (height - 1));
    const s = 0.98 - 0.18 * (y / (height - 1));
    for (let x = 0; x < width; x++) {
      const hue = (x / (width - 1)) * 360;
      const rgb = hsvToRgb(hue, s, v);
      const i = (y * width + x) * 4;
      data[i] = rgb.r;
      data[i + 1] = rgb.g;
      data[i + 2] = rgb.b;
      data[i + 3] = 255;
    }
  }
  return image;
}

/** Dua komposisi bentuk geometris; varian 1 dipakai sebagai Citra B bawaan. */
export function createGeometricSample(variant: 0 | 1 = 0): ImageData {
  const width = 900;
  const height = 620;
  const [, ctx] = makeCanvas(width, height);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';

  if (variant === 0) {
    ctx.fillRect(110, 140, 330, 280);
    ctx.beginPath();
    ctx.arc(620, 300, 158, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(300, 500);
    ctx.lineTo(470, 500);
    ctx.lineTo(385, 360);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(690, 90, 90, 90);
    ctx.beginPath();
    ctx.arc(170, 510, 54, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(245, 215, 330, 280);
    ctx.beginPath();
    ctx.arc(485, 300, 172, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(560, 500);
    ctx.lineTo(760, 500);
    ctx.lineTo(660, 330);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(110, 120, 80, 80);
    ctx.beginPath();
    ctx.arc(755, 160, 60, 0, Math.PI * 2);
    ctx.fill();
  }

  return ctx.getImageData(0, 0, width, height);
}

/** Foto sintetik bertema senja dengan noise deterministik. */
function createNoisyPhoto(): ImageData {
  const width = 1100;
  const height = 700;
  const [, ctx] = makeCanvas(width, height);

  const sky = ctx.createLinearGradient(0, 0, 0, 470);
  sky.addColorStop(0, '#0b1b33');
  sky.addColorStop(0.38, '#284a67');
  sky.addColorStop(0.66, '#b86f58');
  sky.addColorStop(1, '#e7a76b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, 500);

  const glow = ctx.createRadialGradient(835, 195, 8, 835, 195, 210);
  glow.addColorStop(0, 'rgba(255, 241, 190, 0.95)');
  glow.addColorStop(0.16, 'rgba(255, 213, 128, 0.65)');
  glow.addColorStop(1, 'rgba(255, 180, 100, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(600, 0, 500, 430);

  ctx.fillStyle = '#ffe8a8';
  ctx.beginPath();
  ctx.arc(835, 195, 48, 0, Math.PI * 2);
  ctx.fill();

  // Lapisan gunung belakang.
  ctx.fillStyle = '#3c4d63';
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.lineTo(120, 300);
  ctx.lineTo(240, 390);
  ctx.lineTo(390, 245);
  ctx.lineTo(520, 380);
  ctx.lineTo(680, 270);
  ctx.lineTo(820, 400);
  ctx.lineTo(960, 300);
  ctx.lineTo(1100, 420);
  ctx.lineTo(1100, 500);
  ctx.lineTo(0, 500);
  ctx.closePath();
  ctx.fill();

  // Lapisan gunung depan.
  ctx.fillStyle = '#25364a';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(160, 350);
  ctx.lineTo(300, 450);
  ctx.lineTo(470, 320);
  ctx.lineTo(640, 455);
  ctx.lineTo(800, 365);
  ctx.lineTo(980, 470);
  ctx.lineTo(1100, 410);
  ctx.lineTo(1100, 520);
  ctx.lineTo(0, 520);
  ctx.closePath();
  ctx.fill();

  // Danau / refleksi.
  const lake = ctx.createLinearGradient(0, 480, 0, height);
  lake.addColorStop(0, '#22384b');
  lake.addColorStop(0.45, '#172737');
  lake.addColorStop(1, '#0b1622');
  ctx.fillStyle = lake;
  ctx.fillRect(0, 480, width, height - 480);

  const reflection = ctx.createLinearGradient(0, 480, 0, 660);
  reflection.addColorStop(0, 'rgba(240, 170, 110, 0.55)');
  reflection.addColorStop(1, 'rgba(240, 170, 110, 0)');
  ctx.fillStyle = reflection;
  ctx.fillRect(760, 480, 150, 190);

  ctx.strokeStyle = 'rgba(255, 210, 160, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 28; i++) {
    const y = 500 + i * 7;
    ctx.beginPath();
    ctx.moveTo(760 - i * 2, y);
    ctx.lineTo(910 + i * 3, y + (i % 3));
    ctx.stroke();
  }

  // Silhouette gedung dan jendela.
  ctx.fillStyle = '#101c28';
  ctx.fillRect(60, 310, 115, 250);
  ctx.fillRect(180, 370, 90, 190);
  ctx.fillRect(275, 340, 130, 220);
  ctx.fillRect(410, 405, 75, 155);

  const random = mulberry32(20251214);
  for (let bx = 0; bx < 4; bx++) {
    const baseX = [75, 195, 292, 422][bx];
    const baseY = [330, 388, 358, 420][bx];
    const cols = [4, 3, 4, 2][bx];
    const rows = [7, 5, 6, 4][bx];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (random() < 0.28) continue;
        ctx.fillStyle = random() > 0.5 ? 'rgba(255, 213, 128, 0.85)' : 'rgba(120, 190, 210, 0.55)';
        ctx.fillRect(baseX + c * 22, baseY + r * 28, 10, 13);
      }
    }
  }

  // Detail garis halus (frekuensi tinggi) untuk uji sharpening.
  ctx.strokeStyle = 'rgba(180, 210, 225, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 70; i++) {
    const x = 30 + random() * 1040;
    const y = 540 + random() * 145;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + random() * 24, y - 2 - random() * 9);
    ctx.stroke();
  }

  // Burung.
  ctx.strokeStyle = 'rgba(20, 28, 38, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const x = 500 + random() * 320;
    const y = 90 + random() * 150;
    const s = 5 + random() * 6;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x, y - s * 0.8, x + s, y);
    ctx.stroke();
  }

  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const noiseRandom = mulberry32(998877);
  for (let i = 0; i < data.length; i += 4) {
    // Noise luminance + sedikit variasi kanal.
    const n = (noiseRandom() + noiseRandom() + noiseRandom() - 1.5) * 26;
    const nr = n + (noiseRandom() - 0.5) * 8;
    const ng = n + (noiseRandom() - 0.5) * 8;
    const nb = n + (noiseRandom() - 0.5) * 8;
    data[i] = Math.max(0, Math.min(255, data[i] + nr));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + ng));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + nb));
  }
  return image;
}

/** Pemandangan berkontras rendah (rentang intensitas sempit). */
function createLowContrastLandscape(): ImageData {
  const width = 1000;
  const height = 650;
  const [, ctx] = makeCanvas(width, height);

  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#c4ccd2');
  sky.addColorStop(0.55, '#d9d6cf');
  sky.addColorStop(1, '#e2ddd4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#e9e4da';
  ctx.beginPath();
  ctx.arc(760, 140, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#9aa6ae';
  ctx.beginPath();
  ctx.moveTo(0, 380);
  ctx.lineTo(150, 235);
  ctx.lineTo(300, 350);
  ctx.lineTo(460, 210);
  ctx.lineTo(640, 365);
  ctx.lineTo(820, 255);
  ctx.lineTo(1000, 370);
  ctx.lineTo(1000, 460);
  ctx.lineTo(0, 460);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#7f8d97';
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.lineTo(180, 320);
  ctx.lineTo(360, 430);
  ctx.lineTo(540, 310);
  ctx.lineTo(720, 440);
  ctx.lineTo(880, 350);
  ctx.lineTo(1000, 430);
  ctx.lineTo(1000, 500);
  ctx.lineTo(0, 500);
  ctx.closePath();
  ctx.fill();

  const lake = ctx.createLinearGradient(0, 450, 0, height);
  lake.addColorStop(0, '#a8b2b8');
  lake.addColorStop(1, '#c3c5c0');
  ctx.fillStyle = lake;
  ctx.fillRect(0, 450, width, height - 450);

  ctx.strokeStyle = 'rgba(235, 232, 224, 0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 20; i++) {
    const y = 470 + i * 8;
    ctx.beginPath();
    ctx.moveTo(120 + i * 4, y);
    ctx.lineTo(520 + i * 8, y + 1);
    ctx.stroke();
  }

  ctx.fillStyle = '#6f7c85';
  ctx.fillRect(70, 330, 60, 150);
  ctx.fillRect(140, 380, 45, 100);
  ctx.beginPath();
  ctx.arc(800, 470, 46, 0, Math.PI * 2);
  ctx.fill();

  // Pohon gelap sebagai anchor kontras.
  ctx.fillStyle = '#65737d';
  ctx.fillRect(820, 300, 12, 200);
  ctx.beginPath();
  ctx.arc(826, 285, 58, 0, Math.PI * 2);
  ctx.fill();

  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  // Kompres rentang ke sekitar 80–180 agar tampak "washed out".
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.round(128 + (data[i] - 128) * 0.34 + 4);
    data[i + 1] = Math.round(128 + (data[i + 1] - 128) * 0.34 + 4);
    data[i + 2] = Math.round(128 + (data[i + 2] - 128) * 0.34 + 4);
  }
  return image;
}

const imageCache = new Map<SampleId, ImageData>();
const thumbnailCache = new Map<SampleId, string>();

export function getSampleImageData(id: SampleId): ImageData {
  const cached = imageCache.get(id);
  if (cached) return cached;
  let image: ImageData;
  switch (id) {
    case 'spectrum':
      image = createSpectrum();
      break;
    case 'shapes':
      image = createGeometricSample(0);
      break;
    case 'noisy':
      image = createNoisyPhoto();
      break;
    case 'lowcontrast':
      image = createLowContrastLandscape();
      break;
    default:
      image = createSpectrum();
  }
  imageCache.set(id, image);
  return image;
}

/** Thumbnail kecil untuk pemilih citra contoh. */
export function getSampleThumbnail(id: SampleId): string {
  const cached = thumbnailCache.get(id);
  if (cached) return cached;
  const image = getSampleImageData(id);
  const width = 260;
  const height = Math.max(1, Math.round((image.height / image.width) * width));
  const [canvas, ctx] = makeCanvas(width, height);
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = image.width;
  tempCanvas.height = image.height;
  tempCanvas.getContext('2d')?.putImageData(image, 0, 0);
  ctx.drawImage(tempCanvas, 0, 0, width, height);
  const url = canvas.toDataURL('image/jpeg', 0.82);
  thumbnailCache.set(id, url);
  return url;
}

export function getSampleName(id: SampleId): string {
  return SAMPLE_DEFINITIONS.find((sample) => sample.id === id)?.name ?? 'Citra Contoh';
}

/** Citra B bawaan: komposisi bentuk yang berbeda agar AND/OR/XOR bermakna. */
export function getDefaultSecondImage(): ImageData {
  return createGeometricSample(1);
}
