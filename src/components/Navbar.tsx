import { useRef } from 'react';
import { Eye, LogOut } from 'lucide-react';
import { KasSettings } from '../types/kas';
import { registerMultiTap } from '../utils/multiTapTrigger';
import { DepartmentLogo, SchoolLogo } from './BrandLogos';

export type PortalRoute = 'public' | 'admin' | 'develop';

interface NavbarProps {
  activeRoute: PortalRoute;
  isAdminView: boolean;
  panelLabel?: 'Panel Admin' | 'Mode Develop';
  onNavigatePublic: () => void;
  onLogoutAdmin: () => void;
  onSecretAdminTrigger: () => void;
  onAnchorNavigate?: (target: string) => void;
  settings: KasSettings;
  hasWatermark?: boolean;
}

export function Navbar({
  activeRoute,
  isAdminView,
  panelLabel = 'Panel Admin',
  onNavigatePublic,
  onLogoutAdmin,
  onSecretAdminTrigger,
  onAnchorNavigate,
  settings,
  hasWatermark = false,
}: NavbarProps) {
  const tapTimesRef = useRef<number[]>([]);

  const handleClassLogoClick = () => {
    const { triggered, nextTimestamps } = registerMultiTap(tapTimesRef.current, Date.now(), 5, 2500);
    tapTimesRef.current = nextTimestamps;
    if (triggered) {
      onSecretAdminTrigger();
    }
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    if (isAdminView || activeRoute !== 'public') {
      e.preventDefault();
      onNavigatePublic();
      return;
    }
    if (onAnchorNavigate) {
      e.preventDefault();
      onAnchorNavigate(target);
    }
  };

  const headerSurfaceClass = hasWatermark
    ? 'border-slate-200/85 bg-white/95 text-slate-900 backdrop-blur-md'
    : 'border-slate-200/85 bg-white text-slate-900';

  const isPublicPage = activeRoute === 'public' && !isAdminView;

  return (
    <header className={`no-print sticky top-0 z-30 border-b transition-colors ${headerSurfaceClass}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: School Logo + Department Logo (5x tap hidden Admin trigger) + Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <SchoolLogo
              src={settings.schoolLogoUrl}
              alt={`Logo ${settings.schoolName}`}
              className="h-9 w-9"
            />
            <button
              type="button"
              data-testid="secret-admin-logo-trigger"
              onClick={handleClassLogoClick}
              aria-label={`Logo ${settings.departmentName} ${settings.className}`}
              title={`${settings.departmentName} · ${settings.className}`}
              className="inline-flex h-10 w-10 cursor-default items-center justify-center rounded-xl transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              <DepartmentLogo
                src={settings.departmentLogoUrl}
                alt={`Logo ${settings.className}`}
                className="h-9 w-9"
              />
            </button>
          </div>

          <a
            href="#top"
            onClick={(e) => handleNavClick(e, '#top')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            KasKelas
          </a>
        </div>

        {/* Zone 2: Clean public navigation links (never exposes hidden Admin/Develop routes) */}
        {isPublicPage ? (
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#ringkasan"
              onClick={(e) => handleNavClick(e, '#ringkasan')}
              className="hover:text-emerald-700 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Ringkasan
            </a>
            <a
              href="#daftar-siswa"
              onClick={(e) => handleNavClick(e, '#daftar-siswa')}
              className="hover:text-emerald-700 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Daftar Siswa
            </a>
            <a
              href="#riwayat-kas"
              onClick={(e) => handleNavClick(e, '#riwayat-kas')}
              className="hover:text-emerald-700 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Riwayat Kas
            </a>
          </nav>
        ) : (
          <div className="hidden md:flex items-center gap-2 text-sm font-medium text-slate-600 whitespace-nowrap">
            <span>
              {activeRoute === 'develop'
                ? 'Mode Develop (/develop)'
                : isAdminView
                  ? panelLabel
                  : 'Gerbang Admin (/admin)'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-900 font-semibold">{settings.className}</span>
          </div>
        )}

        {/* Zone 3: Admin/Develop session controls or pure Class label on Public */}
        {isAdminView ? (
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onNavigatePublic}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Halaman Publik</span>
              <span className="sm:hidden">Publik</span>
            </button>
            <button
              type="button"
              onClick={onLogoutAdmin}
              data-testid="navbar-logout-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        ) : !isPublicPage ? (
          <button
            type="button"
            onClick={onNavigatePublic}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Halaman Publik</span>
          </button>
        ) : (
          <span className="text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0">
            {settings.className}
          </span>
        )}
      </div>
    </header>
  );
}
