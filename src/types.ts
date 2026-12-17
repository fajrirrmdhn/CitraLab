/** Tipe data gambar yang dipakai di seluruh aplikasi. */
export interface LoadedImage {
  name: string;
  imageData: ImageData;
  /** Ukuran file asli sebelum downscale performa (jika ada). */
  originalWidth: number;
  originalHeight: number;
}

export type ModuleId =
  | 'color'
  | 'pixel'
  | 'histogram'
  | 'geometry'
  | 'filter'
  | 'compression';

export type InterpolationMode = 'nearest' | 'bilinear';
