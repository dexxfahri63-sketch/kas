export function resizeImageToDataUrl(
  file: File,
  maxWidth: number,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (PNG, JPG, WebP, atau SVG).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      // Keep SVGs directly without rasterizing
      if (file.type === 'image/svg+xml') {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        // Preserve transparency for PNG/WebP logos when small, otherwise JPEG for compact photos
        const outputType = file.type === 'image/png' && maxWidth <= 320 ? 'image/png' : 'image/jpeg';
        let currentQuality = quality;
        let dataUrl = canvas.toDataURL(outputType, currentQuality);

        // Jaga ukuran data URL tetap aman di bawah batas 1MB dokumen Firestore
        const MAX_DATA_URL_LENGTH = 850_000;
        if (outputType === 'image/jpeg') {
          while (dataUrl.length > MAX_DATA_URL_LENGTH && currentQuality > 0.35) {
            currentQuality = Number((currentQuality - 0.12).toFixed(2));
            dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
          }
        }

        resolve(dataUrl);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
