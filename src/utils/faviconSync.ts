import { isSafeImageDataOrUrl } from './securityLogLogic';

export const DEFAULT_FAVICON_PATH = '/favicon.svg';

/**
 * Resolves the safe browser tab icon URL for the department logo.
 * Prioritizes `departmentLogoUrl` when configured in settings, and falls back to `/favicon.svg`.
 */
export function resolveFaviconHref(departmentLogoUrl?: string): string {
  const clean = (departmentLogoUrl || '').trim();
  if (clean && isSafeImageDataOrUrl(clean)) {
    return clean;
  }
  return DEFAULT_FAVICON_PATH;
}

function setHeadIconHref(href: string): void {
  if (typeof document === 'undefined') return;
  const ids = ['app-favicon', 'app-shortcut-icon', 'app-apple-icon'];
  ids.forEach((id, index) => {
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = id;
      link.rel = index === 2 ? 'apple-touch-icon' : index === 1 ? 'shortcut icon' : 'icon';
      document.head.appendChild(link);
    }
    if (link.href !== href) {
      link.href = href;
    }
    if (href.endsWith('.svg')) {
      link.type = 'image/svg+xml';
    } else if (href.startsWith('data:image/png')) {
      link.type = 'image/png';
    } else {
      link.removeAttribute('type');
    }
  });
}

/**
 * Synchronizes browser tab favicon with the department logo image (`departmentLogoUrl`).
 * Renders uploaded or same-origin images onto a crisp 64x64 rounded badge when possible,
 * and falls back cleanly to direct href or `/favicon.svg` on external URLs or load errors.
 */
export function syncDocumentFavicon(departmentLogoUrl?: string): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  let cancelled = false;
  const resolved = resolveFaviconHref(departmentLogoUrl);

  if (resolved === DEFAULT_FAVICON_PATH || resolved.endsWith('.svg')) {
    setHeadIconHref(resolved);
    return () => {
      cancelled = true;
    };
  }

  // Apply immediately so there is no delay, then attempt crisp 64x64 rounded badge conversion
  setHeadIconHref(resolved);

  const canAttemptCanvas =
    resolved.startsWith('data:image/') || resolved.startsWith('/');

  if (canAttemptCanvas && typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Rounded square background so transparent/rectangular logos read clearly in browser tabs
        const radius = 14;
        ctx.clearRect(0, 0, size, size);
        ctx.beginPath();
        ctx.moveTo(radius, 0);
        ctx.lineTo(size - radius, 0);
        ctx.quadraticCurveTo(size, 0, size, radius);
        ctx.lineTo(size, size - radius);
        ctx.quadraticCurveTo(size, size, size - radius, size);
        ctx.lineTo(radius, size);
        ctx.quadraticCurveTo(0, size, 0, size - radius);
        ctx.lineTo(0, radius);
        ctx.quadraticCurveTo(0, 0, radius, 0);
        ctx.closePath();
        ctx.clip();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);

        const pad = 4;
        const avail = size - pad * 2;
        const scale = Math.min(avail / img.width, avail / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const drawX = (size - drawW) / 2;
        const drawY = (size - drawH) / 2;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);

        const pngDataUrl = canvas.toDataURL('image/png');
        if (!cancelled && pngDataUrl) {
          setHeadIconHref(pngDataUrl);
        }
      } catch {
        // Keep direct href if canvas conversion fails
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setHeadIconHref(DEFAULT_FAVICON_PATH);
      }
    };
    img.src = resolved;
  }

  return () => {
    cancelled = true;
  };
}
