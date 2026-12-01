const ALLOWED_RASTER_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export function resizeImageToDataUrl(
  file: File,
  maxWidth: number,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_RASTER_MIME_TYPES.has(file.type.toLowerCase())) {
      reject(
        new Error(
          'Format gambar yang diizinkan hanya PNG, JPG, atau WebP (SVG diblokir demi keamanan).'
        )
      );
      return;
    }

    if (file.size > MAX_IMAGE_FILE_BYTES) {
      reject(new Error('Ukuran file gambar maksimal 10 MB sebelum dikompresi.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses atau file rusak.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar melalui kanvas.'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        // Re-encode via canvas to strip EXIF metadata and preserve PNG transparency for small logos
        const outputType = file.type === 'image/png' && maxWidth <= 320 ? 'image/png' : 'image/jpeg';
        let currentQuality = quality;
        let dataUrl = canvas.toDataURL(outputType, currentQuality);

        // Keep data URL safely compact for RTDB & local rendering
        const MAX_DATA_URL_LENGTH = 850_000;
        if (outputType === 'image/jpeg') {
          while (dataUrl.length > MAX_DATA_URL_LENGTH && currentQuality > 0.35) {
            currentQuality = Number((currentQuality - 0.12).toFixed(2));
            dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
          }
        }

        if (dataUrl.length > MAX_DATA_URL_LENGTH) {
          reject(new Error('Ukuran gambar terlalu besar setelah dikompresi. Pilih gambar yang lebih kecil.'));
          return;
        }

        resolve(dataUrl);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
