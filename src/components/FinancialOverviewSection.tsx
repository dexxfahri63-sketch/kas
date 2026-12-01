import { motion } from 'motion/react';
import { DashboardSummary, Transaction } from '../types/kas';
import { WeekRange, formatRupiah, getWeekContextBadge } from '../utils/kasLogic';
import { BalanceGrowthChart } from './BalanceGrowthChart';
import { WordRevealTitle } from './WordRevealTitle';

interface FinancialOverviewSectionProps {
  summary: DashboardSummary;
  transactions: Transaction[];
  weekRange?: WeekRange;
  hasWatermark?: boolean;
}

export function FinancialOverviewSection({
  summary,
  transactions,
  weekRange,
  hasWatermark = false,
}: FinancialOverviewSectionProps) {
  const unpaidCount = summary.totalStudentsCount - summary.paidStudentsCount;
  const weekBadge = weekRange ? getWeekContextBadge(weekRange.weekOffset) : 'Minggu Ini';

  const cardSurfaceClass = hasWatermark
    ? 'border-slate-200/90 bg-white/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : 'border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]';

  const theadClass = 'border-slate-100 bg-slate-50/90 text-slate-500';

  const footerClass = 'border-slate-100 bg-slate-50/70';

  return (
    <section
      id="ringkasan"
      aria-label="Ringkasan Tabel Kas dan Grafik Pertumbuhan Saldo"
      className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch"
    >
      {/* Left: Summary Table (Total Kas Masuk, Saldo Keluar, Saldo Saat Ini) */}
      <motion.div
        data-testid="motion-summary-card"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        whileHover={{ y: -2, transition: { duration: 0.18 } }}
        className={`print-card flex flex-col justify-between overflow-hidden rounded-2xl border text-slate-900 lg:col-span-5 ${cardSurfaceClass}`}
      >
        <div className="border-b border-slate-100 px-5 py-4">
          <WordRevealTitle as="h2" text="Tabel Ringkasan Kas Kelas" className="text-sm font-bold text-slate-900" />
          <p className="mt-0.5 text-xs text-slate-500">
            Rekapitulasi total kas masuk, keluar, dan saldo akhir
          </p>
        </div>

        <div className="flex-1">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className={`border-b text-[11px] font-semibold tracking-wide ${theadClass}`}>
                <th className="py-2.5 pl-5 pr-3">Komponen Kas</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3.5 pl-5 pr-3">
                  <div className="font-semibold text-slate-900">Total Kas Masuk</div>
                  <div className="text-[11px] text-slate-500">
                    Setoran siswa & dana tambahan
                  </div>
                </td>
                <td
                  data-testid="kpi-income"
                  className="py-3.5 pl-3 pr-5 text-right font-mono-tabular text-sm font-semibold whitespace-nowrap text-emerald-700"
                >
                  +{formatRupiah(summary.totalIncome)}
                </td>
              </tr>

              <tr>
                <td className="py-3.5 pl-5 pr-3">
                  <div className="font-semibold text-slate-900">Total Kas Keluar</div>
                  <div className="text-[11px] text-slate-500">
                    Pengeluaran operasional kelas
                  </div>
                </td>
                <td
                  data-testid="kpi-expense"
                  className="py-3.5 pl-3 pr-5 text-right font-mono-tabular text-sm font-semibold whitespace-nowrap text-red-600"
                >
                  -{formatRupiah(summary.totalExpense)}
                </td>
              </tr>

              <tr className="bg-[#ECFDF5]/90">
                <td className="py-4 pl-5 pr-3">
                  <div className="font-bold text-slate-900">Saldo Kas Saat Ini</div>
                  <div className="text-[11px] text-slate-600">
                    Kas masuk dikurangi kas keluar
                  </div>
                </td>
                <td
                  data-testid="kpi-balance"
                  className={`py-4 pl-3 pr-5 text-right font-mono-tabular text-lg font-bold whitespace-nowrap ${
                    summary.totalBalance >= 0 ? 'text-emerald-800' : 'text-red-600'
                  }`}
                >
                  {formatRupiah(summary.totalBalance)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Payment Completion Summary Footer */}
        <div className={`border-t px-5 py-3.5 ${footerClass}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Pelunasan {weekBadge}:{' '}
              <strong data-testid="kpi-paid-ratio" className="font-mono-tabular font-bold text-slate-900">
                {summary.paidStudentsCount}/{summary.totalStudentsCount} Lunas
              </strong>
            </span>
            <span className="font-mono-tabular font-bold text-emerald-700">
              {summary.paidPercentage}%
            </span>
          </div>
          {weekRange && (
            <p className="mt-0.5 text-[11px] font-mono-tabular text-slate-400">
              Periode: {weekRange.label}
            </p>
          )}
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${summary.paidPercentage}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] font-medium text-slate-500">
            {unpaidCount === 0
              ? `Semua siswa sudah lunas untuk ${weekBadge.toLowerCase()}`
              : `${unpaidCount} siswa belum lunas ${weekBadge.toLowerCase()} (Tagihan minggu: ${formatRupiah(
                  summary.weeklyReceivables
                )})`}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            Target Keseluruhan:{' '}
            <strong className="font-mono-tabular text-slate-700">
              {summary.targetReachedStudentsCount}/{summary.totalStudentsCount}
            </strong>{' '}
            capai target · Sisa piutang target:{' '}
            <strong className="font-mono-tabular text-slate-700">
              {formatRupiah(summary.totalReceivables)}
            </strong>
          </p>
        </div>
      </motion.div>

      {/* Right: Recharts Line Chart */}
      <motion.div
        data-testid="motion-chart-card"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.35, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
        whileHover={{ y: -3, transition: { duration: 0.18 } }}
        className="lg:col-span-7 min-w-0"
      >
        <BalanceGrowthChart transactions={transactions} hasWatermark={hasWatermark} />
      </motion.div>
    </section>
  );
}
