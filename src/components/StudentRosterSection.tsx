import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Search,
  X,
} from 'lucide-react';
import { WordRevealTitle } from './WordRevealTitle';
import {
  KasSettings,
  PaymentStatus,
  Student,
  StudentFilterStatus,
  StudentSortOption,
} from '../types/kas';
import {
  WeekRange,
  calculateStudentMetrics,
  filterAndSortStudents,
  formatDateId,
  formatRupiah,
  getWeekContextBadge,
  isDateInWeekRange,
  resolveTargetKasAmount,
  resolveWeeklyTargetKasAmount,
} from '../utils/kasLogic';

interface StudentRosterSectionProps {
  students: Student[];
  settings: KasSettings;
  weekRange: WeekRange;
  weekOffset: number;
  onChangeWeekOffset: (nextOffset: number) => void;
  hasWatermark?: boolean;
}

function StatusBadge({ status, label }: { status: PaymentStatus; label: string }) {
  if (status === 'lunas') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'sebagian') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600 whitespace-nowrap">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function StudentRosterSection({
  students,
  settings,
  weekRange,
  weekOffset,
  onChangeWeekOffset,
  hasWatermark = false,
}: StudentRosterSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentFilterStatus>('all');
  const [sortBy, setSortBy] = useState<StudentSortOption>('absen');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const weeklyTarget = resolveWeeklyTargetKasAmount(settings);
  const overallTarget = resolveTargetKasAmount(settings);
  const weekBadge = getWeekContextBadge(weekOffset);

  const filteredStudents = useMemo(
    () =>
      filterAndSortStudents(students, settings, searchQuery, statusFilter, sortBy, weekRange),
    [students, settings, searchQuery, statusFilter, sortBy, weekRange]
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setSortBy('absen');
  };

  const headingSurfaceClass = hasWatermark
    ? 'inline-block rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : '';

  const panelSurfaceClass = hasWatermark
    ? 'border-slate-200/90 bg-white/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : 'border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]';

  const theadClass = 'border-slate-100 bg-slate-50/90 text-slate-500';

  return (
    <section id="daftar-siswa" aria-labelledby="heading-siswa" className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className={headingSurfaceClass}>
          <WordRevealTitle
            as="h2"
            id="heading-siswa"
            text="Daftar Pembayaran & Riwayat Setoran Siswa"
            className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          />
          <p className="mt-0.5 text-xs text-slate-500">
            Menampilkan {filteredStudents.length} dari {students.length} siswa · Wajib mingguan:{' '}
            <span className="font-mono-tabular font-semibold text-slate-900">
              {formatRupiah(weeklyTarget)}
            </span>{' '}
            · Target total:{' '}
            <span className="font-mono-tabular font-semibold text-emerald-700">
              {formatRupiah(overallTarget)}
            </span>
          </p>
        </div>

        {/* Week Navigator (auto-resets every Monday to new week; lets user inspect past/next weeks) */}
        <div
          data-testid="week-filter-controls"
          className={`no-print inline-flex flex-wrap items-center gap-1.5 rounded-2xl border p-1.5 ${panelSurfaceClass}`}
        >
          <button
            type="button"
            data-testid="week-prev-btn"
            onClick={() => onChangeWeekOffset(weekOffset - 1)}
            aria-label="Lihat minggu sebelumnya"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="px-2.5 text-center">
            <p className="text-[11px] font-bold text-emerald-700 leading-tight">{weekBadge}</p>
            <p
              data-testid="week-range-label"
              className="text-xs font-mono-tabular font-semibold text-slate-800 whitespace-nowrap"
            >
              {weekRange.label}
            </p>
          </div>

          <button
            type="button"
            data-testid="week-next-btn"
            onClick={() => onChangeWeekOffset(weekOffset + 1)}
            aria-label="Lihat minggu berikutnya"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          {weekOffset !== 0 && (
            <button
              type="button"
              data-testid="week-reset-btn"
              onClick={() => onChangeWeekOffset(0)}
              className="ml-0.5 rounded-xl bg-emerald-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              Minggu Ini
            </button>
          )}
        </div>
      </div>

      {/* Filter, Search, & Sort Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className={`no-print flex flex-col gap-3 rounded-2xl border p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between ${panelSurfaceClass}`}
      >
        <div className="relative flex-1 lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, absen, atau catatan..."
            aria-label="Cari nama atau nomor absen siswa"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian siswa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
          <div
            role="group"
            aria-label="Filter status pembayaran mingguan siswa"
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
          >
            {(
              [
                { value: 'all', label: 'Semua' },
                { value: 'paid', label: 'Sudah Bayar' },
                { value: 'unpaid', label: 'Belum Bayar' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                data-testid={`student-filter-${opt.value}`}
                onClick={() => setStatusFilter(opt.value)}
                aria-pressed={statusFilter === opt.value}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                  statusFilter === opt.value
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="student-sort"
              className="text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              Urutkan:
            </label>
            <select
              id="student-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as StudentSortOption)}
              className="h-11 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="absen">No. Absen</option>
              <option value="name">Nama A–Z</option>
              <option value="status">Status Mingguan</option>
            </select>
          </div>
        </div>
      </motion.div>

      {/* Empty State */}
      {filteredStudents.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-2xl border px-6 py-12 text-center ${panelSurfaceClass}`}
        >
          <p className="text-sm font-semibold text-slate-800">
            Tidak ada siswa yang sesuai dengan filter atau pencarian pada {weekBadge.toLowerCase()}.
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Coba ubah kata kunci pencarian, pilih minggu lain, atau pilih filter status lainnya.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[40px]"
          >
            Reset Filter
          </button>
        </motion.div>
      ) : (
        <>
          {/* Desktop Table View */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className={`print-table-wrapper hidden md:block overflow-hidden rounded-2xl border ${panelSurfaceClass}`}
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className={`border-b text-xs font-semibold ${theadClass}`}>
                    <th className="py-3.5 pl-5 pr-3 w-14">No.</th>
                    <th className="py-3.5 px-3 min-w-[170px]">Nama Siswa</th>
                    <th className="py-3.5 px-3 min-w-[230px]">Riwayat Pemberian Kas</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">
                      Setoran {weekBadge}
                    </th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">
                      Progres Target
                    </th>
                    <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => {
                    const metrics = calculateStudentMetrics(student, settings, weekRange);
                    const sortedPayments = [...student.payments].sort((a, b) =>
                      b.date.localeCompare(a.date)
                    );
                    const isExpanded = Boolean(expandedIds[student.id]);
                    const visiblePayments = isExpanded
                      ? sortedPayments
                      : sortedPayments.slice(0, 2);

                    return (
                      <tr
                        key={student.id}
                        className="align-top hover:bg-[#ECFDF5]/60 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 font-mono-tabular text-xs font-semibold text-slate-500">
                          {String(student.absen).padStart(2, '0')}
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-slate-900">
                          {student.name}
                        </td>
                        <td className="py-3.5 px-3">
                          {sortedPayments.length === 0 ? (
                            <span className="text-xs text-slate-400">
                              Belum ada riwayat setoran
                            </span>
                          ) : (
                            <div className="space-y-1">
                              {visiblePayments.map((pay) => {
                                const inActiveWeek = isDateInWeekRange(pay.date, weekRange);
                                return (
                                  <div
                                    key={pay.id}
                                    className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-700"
                                  >
                                    <span
                                      className={`font-mono-tabular ${
                                        inActiveWeek
                                          ? 'font-semibold text-emerald-700'
                                          : 'text-slate-500'
                                      }`}
                                    >
                                      {formatDateId(pay.date)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-tabular font-semibold text-emerald-700">
                                      {formatRupiah(pay.amount)}
                                    </span>
                                    {pay.note && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-slate-500">{pay.note}</span>
                                      </>
                                    )}
                                  </div>
                                );
                              })}
                              {sortedPayments.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(student.id)}
                                  className="no-print inline-flex items-center gap-1 pt-0.5 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900"
                                >
                                  {isExpanded ? (
                                    <>
                                      <ChevronUp className="h-3 w-3" aria-hidden="true" />
                                      <span>Ringkas riwayat</span>
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                      <span>+{sortedPayments.length - 2} riwayat lainnya</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-tabular text-xs whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatRupiah(metrics.weeklyPaid)}
                          </div>
                          {metrics.weeklyTargetAmount > 0 && (
                            <div
                              className={`text-[11px] font-medium ${
                                metrics.weeklyDue > 0 ? 'text-red-600' : 'text-emerald-700'
                              }`}
                            >
                              {metrics.weeklyDue > 0
                                ? `Kurang ${formatRupiah(metrics.weeklyDue)}`
                                : `Lunas / ${formatRupiah(metrics.weeklyTargetAmount)}`}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-tabular text-xs whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatRupiah(metrics.totalPaid)}
                          </div>
                          <div
                            className={`text-[11px] font-medium ${
                              metrics.totalDue > 0 ? 'text-slate-500' : 'text-emerald-700'
                            }`}
                          >
                            {metrics.totalDue > 0
                              ? `Sisa target ${formatRupiah(metrics.totalDue)}`
                              : `Capai target ${formatRupiah(metrics.targetAmount)}`}
                          </div>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          <StatusBadge status={metrics.status} label={metrics.statusLabel} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>

          {/* Mobile Card List View */}
          <div className="print-mobile-cards grid grid-cols-1 gap-3 md:hidden">
            {filteredStudents.map((student, idx) => {
              const metrics = calculateStudentMetrics(student, settings, weekRange);
              const sortedPayments = [...student.payments].sort((a, b) =>
                b.date.localeCompare(a.date)
              );

              return (
                <motion.article
                  key={student.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{
                    duration: 0.3,
                    delay: Math.min(idx * 0.025, 0.2),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -2, transition: { duration: 0.16 } }}
                  className={`rounded-2xl border p-4 transition-shadow hover:shadow-md ${panelSurfaceClass}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono-tabular font-semibold text-slate-500">
                        Absen #{String(student.absen).padStart(2, '0')}
                      </p>
                      <h3 className="mt-0.5 truncate text-base font-bold text-slate-900">
                        {student.name}
                      </h3>
                    </div>
                    <StatusBadge status={metrics.status} label={metrics.statusLabel} />
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                    <div>
                      <span className="block text-[11px] font-medium text-slate-500">
                        {weekBadge}
                      </span>
                      <span className="mt-0.5 block font-mono-tabular text-sm font-bold text-slate-900">
                        {formatRupiah(metrics.weeklyPaid)}
                      </span>
                      {metrics.weeklyTargetAmount > 0 && (
                        <span
                          className={`block text-[11px] font-mono-tabular font-medium ${
                            metrics.weeklyDue > 0 ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {metrics.weeklyDue > 0
                            ? `Kurang ${formatRupiah(metrics.weeklyDue)}`
                            : `Target ${formatRupiah(metrics.weeklyTargetAmount)} lunas`}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] font-medium text-slate-500">
                        Total / Target Kas
                      </span>
                      <span className="mt-0.5 block font-mono-tabular text-sm font-bold text-slate-900">
                        {formatRupiah(metrics.totalPaid)}
                      </span>
                      <span
                        className={`block text-[11px] font-mono-tabular font-medium ${
                          metrics.totalDue > 0 ? 'text-slate-500' : 'text-emerald-700'
                        }`}
                      >
                        {metrics.totalDue > 0
                          ? `Sisa ${formatRupiah(metrics.totalDue)}`
                          : 'Target Tercapai'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Riwayat Setoran:</span>
                    </span>
                    {sortedPayments.length === 0 ? (
                      <p className="text-xs text-slate-400">Belum ada setoran tercatat.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {sortedPayments.map((pay) => (
                          <div
                            key={pay.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 truncate text-slate-700">
                              <span
                                className={`font-mono-tabular ${
                                  isDateInWeekRange(pay.date, weekRange)
                                    ? 'font-semibold text-emerald-700'
                                    : 'text-slate-500'
                                }`}
                              >
                                {formatDateId(pay.date)}
                              </span>
                              {pay.note && <span className="ml-1.5">· {pay.note}</span>}
                            </div>
                            <span className="font-mono-tabular font-semibold text-emerald-700 shrink-0">
                              {formatRupiah(pay.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

