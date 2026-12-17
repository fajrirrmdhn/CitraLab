import type { LoadedImage } from '../types';
import { loadedFromImageData } from '../utils/image';

export interface ModuleProps {
  imageA: LoadedImage;
  imageB: LoadedImage;
  reference: LoadedImage;
  onImageAChange: (image: LoadedImage) => void;
  onImageBChange: (image: LoadedImage) => void;
  onReferenceChange: (image: LoadedImage) => void;
}

/** Menjadikan hasil pemrosesan sebagai Citra A baru (chaining). */
export function chainResult(
  source: LoadedImage,
  result: ImageData,
  label: string,
  onImageAChange: (image: LoadedImage) => void,
): void {
  onImageAChange(loadedFromImageData(result, `${source.name} → ${label}`));
}
