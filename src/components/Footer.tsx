import { useRef } from 'react';
import { Instagram } from 'lucide-react';
import { KasSettings } from '../types/kas';
import { formatInstagramHandle, normalizeInstagramUrl } from '../utils/kasLogic';
import { registerMultiTap } from '../utils/multiTapTrigger';

interface FooterProps {
  settings: KasSettings;
  hasWatermark?: boolean;
  onSecretDevelopTrigger?: () => void;
}

export function Footer({
  settings,
  hasWatermark = false,
  onSecretDevelopTrigger,
}: FooterProps) {
  const tapTimesRef = useRef<number[]>([]);
  const igUrl = normalizeInstagramUrl(settings.developerInstagram);
  const igHandle = formatInstagramHandle(settings.developerInstagram);

  const handleSchoolNameClick = () => {
    if (!onSecretDevelopTrigger) return;
    const { triggered, nextTimestamps } = registerMultiTap(tapTimesRef.current, Date.now(), 5, 2500);
    tapTimesRef.current = nextTimestamps;
    if (triggered) {
      onSecretDevelopTrigger();
    }
  };

  const footerSurfaceClass = hasWatermark
    ? 'border-slate-200/85 bg-white/90 text-slate-600'
    : 'border-slate-200/85 bg-white text-slate-600';

  return (
    <footer className={`no-print relative z-10 mt-16 border-t py-6 ${footerSurfaceClass}`}>
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <button
            type="button"
            data-testid="secret-develop-school-trigger"
            onClick={handleSchoolNameClick}
            className="cursor-default select-none border-0 bg-transparent p-0 text-left font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            {settings.schoolName}
          </button>
          <span aria-hidden="true">·</span>
          <span>
            {settings.departmentName} ({settings.className})
          </span>
          <span aria-hidden="true">·</span>
          <span>Bendahara: {settings.treasurerName}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          <span>
            Developer:{' '}
            <strong className="font-semibold text-slate-900">
              {settings.developerName || 'Fahri Alzibbran'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <a
            href={igUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Instagram Developer ${settings.developerName || 'Fahri Alzibbran'} (${igHandle})`}
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800 hover:underline transition-colors min-h-[36px]"
          >
            <Instagram className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{igHandle}</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
