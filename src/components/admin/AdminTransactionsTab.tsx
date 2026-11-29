import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Transaction, TransactionFilterType, TransactionType } from '../../types/kas';
import { filterTransactions, formatDateId, formatRupiah } from '../../utils/kasLogic';
import { TransactionFormModal } from './TransactionFormModal';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminTransactionsTabProps {
  transactions: Transaction[];
  onAddTransaction: (payload: {
    date: string;
    type: TransactionType;
    category: string;
    description: string;
    amount: number;
  }) => void;
  onEditTransaction: (
    id: string,
    payload: {
      date: string;
      type: TransactionType;
      category: string;
      description: string;
      amount: number;
    }
  ) => void;
  onDeleteTransaction: (id: string) => void;
}

export function AdminTransactionsTab({
  transactions,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: AdminTransactionsTabProps) {
  const [typeFilter, setTypeFilter] = useState<TransactionFilterType>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTrx, setEditingTrx] = useState<Transaction | null>(null);
  const [deletingTrx, setDeletingTrx] = useState<Transaction | null>(null);

  const filtered = useMemo(
    () => filterTransactions(transactions, typeFilter),
    [transactions, typeFilter]
  );

  const handleSave = (payload: {
    date: string;
    type: TransactionType;
    category: string;
    description: string;
    amount: number;
  }) => {
    if (editingTrx) {
      onEditTransaction(editingTrx.id, payload);
    } else {
      onAddTransaction(payload);
    }
    setIsFormOpen(false);
    setEditingTrx(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div
          role="group"
          aria-label="Filter transaksi admin"
          className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto dark:bg-slate-800"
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
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                typeFilter === opt.value
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTrx(null);
            setIsFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Transaksi</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada catatan transaksi pada filter ini.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                  <th className="py-3.5 pl-5 pr-3">Tanggal</th>
                  <th className="py-3.5 px-3">Jenis</th>
                  <th className="py-3.5 px-3">Kategori</th>
                  <th className="py-3.5 px-3">Keterangan</th>
                  <th className="py-3.5 px-3 text-right">Nominal</th>
                  <th className="py-3.5 pl-3 pr-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((trx) => {
                  const isIncome = trx.type === 'income';
                  return (
                    <tr
                      key={trx.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3.5 pl-5 pr-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                        {formatDateId(trx.date)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isIncome
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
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
                      <td className="py-3.5 px-3 text-xs font-medium text-slate-600 whitespace-nowrap dark:text-slate-300">
                        {trx.category}
                      </td>
                      <td className="py-3.5 px-3 text-slate-900 dark:text-slate-100">
                        {trx.description}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono-tabular text-sm font-semibold whitespace-nowrap ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(trx.amount)}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTrx(trx);
                              setIsFormOpen(true);
                            }}
                            aria-label={`Edit transaksi ${trx.description}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTrx(trx)}
                            aria-label={`Hapus transaksi ${trx.description}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((trx) => {
              const isIncome = trx.type === 'income';
              return (
                <article
                  key={trx.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono-tabular">{formatDateId(trx.date)}</span> ·{' '}
                        <span>{trx.category}</span>
                      </p>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {trx.description}
                      </h3>
                      <p
                        className={`font-mono-tabular text-sm font-bold ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(trx.amount)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTrx(trx);
                          setIsFormOpen(true);
                        }}
                        aria-label={`Edit transaksi ${trx.description}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTrx(trx)}
                        aria-label={`Hapus transaksi ${trx.description}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 text-rose-600 dark:border-rose-900/60 dark:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <TransactionFormModal
        isOpen={isFormOpen}
        editingTransaction={editingTrx}
        onSave={handleSave}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTrx(null);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTrx)}
        title="Hapus Transaksi?"
        message={
          deletingTrx
            ? `Transaksi "${deletingTrx.description}" senilai ${formatRupiah(
                deletingTrx.amount
              )} akan dihapus dan saldo kas akan disesuaikan otomatis.`
            : ''
        }
        confirmLabel="Ya, Hapus Transaksi"
        onConfirm={() => {
          if (deletingTrx) {
            onDeleteTransaction(deletingTrx.id);
          }
          setDeletingTrx(null);
        }}
        onCancel={() => setDeletingTrx(null)}
      />
    </div>
  );
}
