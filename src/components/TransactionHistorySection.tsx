import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, Search, X } from 'lucide-react';
import { Transaction, TransactionFilterType } from '../types/kas';
import { filterTransactions, formatDateId, formatRupiah } from '../utils/kasLogic';
import { WordRevealTitle } from './WordRevealTitle';

interface TransactionHistorySectionProps {
  transactions: Transaction[];
  hasWatermark?: boolean;
}

export function TransactionHistorySection({
  transactions,
  hasWatermark = false,
}: TransactionHistorySectionProps) {
  const [typeFilter, setTypeFilter] = useState<TransactionFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, typeFilter, searchQuery),
    [transactions, typeFilter, searchQuery]
  );

  const filteredNet = useMemo(
    () =>
      filteredTransactions.reduce(
        (acc, t) => (t.type === 'income' ? acc + t.amount : acc - t.amount),
        0
      ),
    [filteredTransactions]
  );

  const headingSurfaceClass = hasWatermark
    ? 'inline-block rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : '';

  const panelSurfaceClass = hasWatermark
    ? 'border-slate-200/90 bg-white/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : 'border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]';

  const theadClass = 'border-slate-100 bg-slate-50/90 text-slate-500';

  return (
    <section id="riwayat-kas" aria-labelledby="heading-transaksi" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className={headingSurfaceClass}>
          <WordRevealTitle
            as="h2"
            id="heading-transaksi"
            text="Riwayat Transaksi Kas"
            className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          />
          <p className="mt-0.5 text-xs text-slate-500">
            Menampilkan {filteredTransactions.length} catatan ·{' '}
            <span className="font-mono-tabular font-semibold text-slate-900">
              Total bersih: {formatRupiah(filteredNet)}
            </span>
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className={`no-print flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4 ${panelSurfaceClass}`}
      >
        <div
          role="group"
          aria-label="Filter jenis transaksi"
          className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto"
        >
          {(
            [
              { value: 'all', label: 'Semua' },
              { value: 'income', label: 'Pemasukan' },
              { value: 'expense', label: 'Pengeluaran' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTypeFilter(opt.value)}
              aria-pressed={typeFilter === opt.value}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                typeFilter === opt.value
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari keterangan transaksi..."
            aria-label="Cari keterangan atau kategori transaksi"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian transaksi"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </motion.div>

      {filteredTransactions.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-2xl border px-6 py-12 text-center ${panelSurfaceClass}`}
        >
          <p className="text-sm font-semibold text-slate-800">
            Belum ada catatan transaksi yang cocok.
          </p>
          <button
            type="button"
            onClick={() => {
              setTypeFilter('all');
              setSearchQuery('');
            }}
            className="mt-4 inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[40px]"
          >
            Tampilkan Semua Transaksi
          </button>
        </motion.div>
      ) : (
        <>
          {/* Desktop Table */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className={`print-table-wrapper hidden md:block overflow-hidden rounded-2xl border ${panelSurfaceClass}`}
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={`border-b text-xs font-semibold ${theadClass}`}>
                  <th className="py-3.5 pl-5 pr-3 whitespace-nowrap">Tanggal</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Jenis</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Kategori</th>
                  <th className="py-3.5 px-3">Keterangan</th>
                  <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((trx) => {
                  const isIncome = trx.type === 'income';
                  return (
                    <tr key={trx.id} className="hover:bg-[#ECFDF5]/60 transition-colors">
                      <td className="py-3.5 pl-5 pr-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                        {formatDateId(trx.date)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isIncome ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {isIncome ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{isIncome ? 'Pemasukan' : 'Pengeluaran'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                        {trx.category}
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-900">{trx.description}</td>
                      <td
                        className={`py-3.5 pl-3 pr-5 text-right font-mono-tabular text-sm font-semibold whitespace-nowrap ${
                          isIncome ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(trx.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </motion.div>

          {/* Mobile Cards */}
          <div className="print-mobile-cards grid grid-cols-1 gap-3 md:hidden">
            {filteredTransactions.map((trx, idx) => {
              const isIncome = trx.type === 'income';
              return (
                <motion.article
                  key={trx.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(idx * 0.03, 0.18),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -2 }}
                  className={`rounded-2xl border p-4 transition-shadow hover:shadow-md ${panelSurfaceClass}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                        <span className="font-mono-tabular">{formatDateId(trx.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-600">{trx.category}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">{trx.description}</h3>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`block font-mono-tabular text-sm font-bold whitespace-nowrap ${
                          isIncome ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(trx.amount)}
                      </span>
                      <span
                        className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold ${
                          isIncome ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {isIncome ? 'Pemasukan' : 'Pengeluaran'}
                      </span>
                    </div>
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
