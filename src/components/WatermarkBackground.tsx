import { useEffect, useState } from 'react';
import { isSafeImageDataOrUrl } from '../utils/securityLogLogic';

interface WatermarkBackgroundProps {
  photoUrl: string;
  opacityPercent: number;
  classNameLabel: string;
}

export function WatermarkBackground({
  photoUrl,
  opacityPercent,
  classNameLabel,
}: WatermarkBackgroundProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safePhotoUrl = isSafeImageDataOrUrl(photoUrl) ? photoUrl.trim() : '';

  useEffect(() => {
    setImgFailed(false);
  }, [safePhotoUrl]);

  if (!safePhotoUrl || opacityPercent <= 0 || imgFailed) return null;

  const baseOpacity = Math.min(100, Math.max(5, opacityPercent)) / 100;

  return (
    <div
      aria-hidden="true"
      data-testid="class-watermark-layer"
      className="no-print pointer-events-none fixed inset-x-0 top-16 bottom-0 z-0 overflow-hidden select-none bg-[#F5F7F6]"
    >
      <img
        data-testid="class-watermark-image"
        src={safePhotoUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ opacity: baseOpacity }}
        className="h-full w-full object-cover object-center transition-opacity duration-300"
      />
      <span className="sr-only">Latar belakang foto kelas {classNameLabel}</span>
    </div>
  );
}
