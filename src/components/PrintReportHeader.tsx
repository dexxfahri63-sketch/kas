import { KasSettings } from '../types/kas';
import {
  formatDateId,
  formatRupiah,
  getTodayIsoDate,
  resolveTargetKasAmount,
  resolveWeeklyTargetKasAmount,
} from '../utils/kasLogic';

interface PrintReportHeaderProps {
  settings: KasSettings;
}

export function PrintReportHeader({ settings }: PrintReportHeaderProps) {
  const targetTotal = resolveTargetKasAmount(settings);
  const weeklyTarget = resolveWeeklyTargetKasAmount(settings);

  return (
    <div className="hidden print-only mb-6 border-b-2 border-slate-900 pb-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold uppercase tracking-tight text-slate-900">
            Laporan Rekapitulasi Uang Kas Kelas
          </h1>
          <p className="mt-0.5 text-xs font-semibold text-slate-700">
            {settings.schoolName} · {settings.departmentName}
          </p>
          <p className="mt-1 text-xs text-slate-700">
            Kelas: <strong>{settings.className}</strong> · Tahun Ajaran:{' '}
            <strong>{settings.academicYear}</strong> · Bendahara:{' '}
            <strong>{settings.treasurerName}</strong>
          </p>
        </div>
        <div className="text-right text-xs text-slate-600">
          <p>Dicetak: {formatDateId(getTodayIsoDate())}</p>
          <p>
            Target Total: {formatRupiah(targetTotal)} / siswa
          </p>
          {weeklyTarget > 0 && (
            <p>Wajib Mingguan: {formatRupiah(weeklyTarget)} / minggu</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrintReportFooter({ treasurerName }: { treasurerName: string }) {
  return (
    <div className="hidden print-only print-break-inside-avoid mt-10 grid grid-cols-2 gap-12 pt-6 text-xs text-slate-800">
      <div className="text-center">
        <p>Mengetahui,</p>
        <p className="font-semibold">Wali Kelas</p>
        <div className="mt-16 border-b border-slate-400 w-48 mx-auto" />
        <p className="mt-1 text-slate-500">NIP. ........................................</p>
      </div>
      <div className="text-center">
        <p>Dibuat oleh,</p>
        <p className="font-semibold">Bendahara Kelas</p>
        <div className="mt-16 border-b border-slate-400 w-48 mx-auto" />
        <p className="mt-1 font-semibold">{treasurerName}</p>
      </div>
    </div>
  );
}
