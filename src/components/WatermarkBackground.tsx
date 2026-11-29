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
  if (!photoUrl || opacityPercent <= 0) return null;

  const baseOpacity = Math.min(100, Math.max(5, opacityPercent)) / 100;

  return (
    <div
      aria-hidden="true"
      data-testid="class-watermark-layer"
      className="no-print pointer-events-none fixed inset-x-0 top-16 bottom-0 z-0 overflow-hidden select-none bg-[#F5F7F6]"
    >
      <img
        data-testid="class-watermark-image"
        src={photoUrl}
        alt=""
        referrerPolicy="no-referrer"
        style={{ opacity: baseOpacity }}
        className="h-full w-full object-cover object-center transition-opacity duration-300"
      />
      <span className="sr-only">Latar belakang foto kelas {classNameLabel}</span>
    </div>
  );
}
