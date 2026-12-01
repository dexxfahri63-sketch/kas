import { useEffect, useState } from 'react';
import { Download, Image as ImageIcon, Maximize2, Megaphone, Printer } from 'lucide-react';
import { motion } from 'motion/react';
import { KasSettings } from '../types/kas';
import {
  formatRupiah,
  resolveTargetKasAmount,
  resolveWeeklyTargetKasAmount,
} from '../utils/kasLogic';
import { isSafeImageDataOrUrl } from '../utils/securityLogLogic';
import { WordRevealTitle } from './WordRevealTitle';

interface HeroHeaderProps {
  settings: KasSettings;
  hasWatermark?: boolean;
  onExportStudentsCsv: () => void;
  onExportTransactionsCsv: () => void;
  onPrintReport: () => void;
  onTogglePhotoFocus: () => void;
}

export function HeroHeader({
  settings,
  hasWatermark = false,
  onExportStudentsCsv,
  onExportTransactionsCsv,
  onPrintReport,
  onTogglePhotoFocus,
}: HeroHeaderProps) {
  const [galleryImgFailed, setGalleryImgFailed] = useState(false);
  const targetTotal = resolveTargetKasAmount(settings);
  const weeklyTarget = resolveWeeklyTargetKasAmount(settings);
  const rawGalleryUrl = settings.galleryPhotoUrl?.trim() || '';
  const galleryPhotoUrl = isSafeImageDataOrUrl(rawGalleryUrl) ? rawGalleryUrl : '';

  useEffect(() => {
    setGalleryImgFailed(false);
  }, [galleryPhotoUrl]);

  const headerWrapperClass = hasWatermark
    ? 'rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6'
    : 'rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6';

  const secondaryBtnClass =
    'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/70 hover:text-emerald-800';

  const announcementClass = hasWatermark
    ? 'border-emerald-200/80 bg-[#ECFDF5]/92'
    : 'border-emerald-200/80 bg-[#ECFDF5]';

  return (
    <section id="top" className="space-y-5">
      {/* Header Summary Card */}
      <div
        className={`flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between ${headerWrapperClass}`}
      >
        <div className="space-y-2">
          {/* Unboxed metadata line */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500">
            <span className="font-semibold text-emerald-700">{settings.schoolName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-800">
              {settings.departmentName} ({settings.className})
            </span>
            <span aria-hidden="true">·</span>
            <span>Tahun Ajaran {settings.academicYear}</span>
            <span aria-hidden="true">·</span>
            <span>Bendahara: {settings.treasurerName}</span>
          </div>

          <WordRevealTitle
            as="h1"
            text="Transparansi Uang Kas Kelas"
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance"
          />

          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
            <span className="whitespace-nowrap">
              Target uang kas per siswa:{' '}
              <strong
                data-testid="hero-target-amount"
                className="font-semibold text-emerald-700 font-mono-tabular"
              >
                {formatRupiah(targetTotal)}
              </strong>
            </span>
            {weeklyTarget > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="whitespace-nowrap">
                  Wajib mingguan:{' '}
                  <strong
                    data-testid="hero-weekly-target-amount"
                    className="font-semibold text-slate-900 font-mono-tabular"
                  >
                    {formatRupiah(weeklyTarget)}/minggu
                  </strong>
                </span>
              </>
            )}
          </p>
        </div>

        {/* Export & Print Toolbar */}
        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportStudentsCsv}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${secondaryBtnClass}`}
          >
            <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>CSV Siswa</span>
          </button>

          <button
            type="button"
            onClick={onExportTransactionsCsv}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${secondaryBtnClass}`}
          >
            <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>CSV Transaksi</span>
          </button>

          <button
            type="button"
            onClick={onPrintReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Top Class Photo Gallery (1 crisp full-class gallery showcase, editable only from Admin) */}
      <motion.div
        data-testid="class-gallery-card"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className={`no-print overflow-hidden rounded-2xl border border-slate-200/90 p-2 shadow-[0_1px_4px_rgba(15,23,42,0.04)] sm:p-2.5 ${
          hasWatermark ? 'bg-white/92' : 'bg-white'
        }`}
      >
        <div className="relative h-[220px] w-full overflow-hidden rounded-xl bg-slate-100 sm:h-[310px] lg:h-[370px]">
          {galleryPhotoUrl && !galleryImgFailed ? (
            <img
              data-testid="class-gallery-image"
              src={galleryPhotoUrl}
              alt={`Galeri Foto Sekelas ${settings.className} ${settings.departmentName}`}
              referrerPolicy="no-referrer"
              onError={() => setGalleryImgFailed(true)}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-emerald-50 via-slate-50 to-slate-100 text-slate-500">
              <ImageIcon className="h-8 w-8 text-emerald-500" aria-hidden="true" />
              <p className="text-xs font-medium">
                Foto galeri kelas {settings.className} dapat diatur dari Panel Admin
              </p>
            </div>
          )}

          {/* Measured bottom scrim for crisp caption & full-view trigger */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3.5 sm:p-5">
            <div className="min-w-0 text-white">
              <p className="text-[11px] font-medium text-emerald-200">
                Galeri Foto Kelas
              </p>
              <p className="truncate text-sm font-semibold sm:text-base">
                {settings.className} · {settings.departmentName} · {settings.schoolName}
              </p>
            </div>

            {galleryPhotoUrl && !galleryImgFailed && (
              <button
                type="button"
                data-testid="toggle-photo-focus"
                onClick={onTogglePhotoFocus}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-slate-900 shadow-xs hover:bg-white transition-colors whitespace-nowrap min-h-[38px]"
              >
                <Maximize2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Lihat Foto Penuh</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Announcement Card */}
      {settings.announcement.trim().length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className={`no-print rounded-2xl border p-4 sm:p-5 ${announcementClass}`}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Megaphone className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xs font-semibold tracking-wide text-emerald-950">
                Pengumuman & Catatan Kas
              </h2>
              <p className="text-sm leading-relaxed text-slate-700">{settings.announcement}</p>
            </div>
          </div>
        </motion.div>
      )}
    </section>
  );
}
