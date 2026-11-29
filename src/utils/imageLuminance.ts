import { AdaptiveTextContrast } from '../types/kas';

/**
 * Computes perceived brightness (0-255) from RGBA pixel buffer.
 */
export function computeAverageLuminance(rgba: Uint8ClampedArray | number[]): number {
  if (!rgba || rgba.length < 4) return 200;

  let weightedSum = 0;
  let totalAlpha = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3] / 255;
    if (a <= 0.05) continue;

    // ITU-R BT.601 luma
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    weightedSum += luma * a;
    totalAlpha += a;
  }

  if (totalAlpha === 0) return 200;
  return Math.round(weightedSum / totalAlpha);
}

/**
 * Maps perceived luminance (0-255) to adaptive text contrast mode.
 */
export function classifyLuminance(averageLuminance: number): Exclude<AdaptiveTextContrast, 'default'> {
  return averageLuminance >= 138 ? 'on-light-photo' : 'on-dark-photo';
}

/**
 * Analyzes an image URL (DataURL or CORS-enabled URL) via offscreen canvas
 * and determines whether light or dark adaptive text gives higher contrast.
 */
export function detectWatermarkContrast(
  imageUrl: string
): Promise<Exclude<AdaptiveTextContrast, 'default'> | null> {
  if (!imageUrl || typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (!imageUrl.startsWith('data:') && !imageUrl.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        const avg = computeAverageLuminance(imageData.data);
        resolve(classifyLuminance(avg));
      } catch {
        // Cross-origin image tainted canvas
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}
