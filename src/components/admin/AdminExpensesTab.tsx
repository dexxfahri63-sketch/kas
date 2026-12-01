import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Transaction, TransactionType } from '../../types/kas';
import {
  MAX_SAFE_KAS_AMOUNT,
  filterTransactions,
  formatDateId,
  formatRupiah,
  getTodayIsoDate,
  isValidIsoDateString,
} from '../../utils/kasLogic';
import { ConfirmDialog } from '../ConfirmDialog';
import { TransactionFormModal } from './TransactionFormModal';

interface AdminExpensesTabProps {
  transactions: Transaction[];
  currentBalance: number;
  totalExpense: number;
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

const EXPENSE_CATEGORIES = [
  'Perlengkapan',
  'Alat Tulis',
  'Kebersihan',
  'Konsumsi',
  'Akademik',
  'Dekorasi',
  'Kegiatan Kelas',
  'Lainnya',
];

const QUICK_AMOUNTS = [5000, 10000, 20000, 50000];

export function AdminExpensesTab({
  transactions,
  currentBalance,
  totalExpense,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: AdminExpensesTabProps) {
  const [date, setDate] = useState(getTodayIsoDate());
  const [category, setCategory] = useState('Perlengkapan');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [editingExpense, setEditingExpense] = useState<Transaction | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<Transaction | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const expenses = useMemo(
    () => filterTransactions(transactions, 'expense'),
    [transactions]
  );

  const parsedAmount = Number(amount);
  const validDraftAmount =
    Number.isFinite(parsedAmount) && parsedAmount > 0 && parsedAmount <= MAX_SAFE_KAS_AMOUNT
      ? Math.round(parsedAmount)
      : 0;
  const projectedBalance = currentBalance - validDraftAmount;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(null);

    if (!isValidIsoDateString(date)) {
      setError('Tanggal pengeluaran tidak valid.');
      return;
    }
    if (!description.trim() || description.trim().length < 3 || description.trim().length > 200) {
      setError('Keterangan pembelian harus 3–200 karakter (misal: Beli spidol & tisu).');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > MAX_SAFE_KAS_AMOUNT) {
      setError('Nominal pengeluaran harus antara Rp 1 hingga Rp 1.000.000.000.');
      return;
    }

    const cleanAmount = Math.round(parsedAmount);
    const cleanDesc = description.trim();

    onAddTransaction({
      date,
      type: 'expense',
      category: category.trim() || 'Perlengkapan',
      description: cleanDesc,
      amount: cleanAmount,
    });

    setDescription('');
    setAmount('');
    setSavedNotice(
      `Pengeluaran "${cleanDesc}" sebesar ${formatRupiah(cleanAmount)} dicatat. Saldo kas berkurang otomatis.`
    );
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSavedNotice(null), 4000);
  };

  return (
    <div className="space-y-5">
      {/* Top Quick Expense Summary + Direct Entry Form */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Live Balance & Total Expense Preview */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Kas & Pengeluaran</h2>
                <p className="text-[11px] text-slate-500">
                  Pembelian barang otomatis memotong saldo kas
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-xl border border-emerald-200/80 bg-[#ECFDF5] px-4 py-3">
                <p className="text-[11px] font-medium text-slate-600">Saldo Kas Saat Ini</p>
                <p
                  data-testid="expense-current-balance"
                  className={`mt-0.5 font-mono-tabular text-lg font-bold ${
                    currentBalance >= 0 ? 'text-emerald-800' : 'text-red-600'
                  }`}
                >
                  {formatRupiah(currentBalance)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
                <p className="text-[11px] font-medium text-slate-500">
                  Total Pengeluaran ({expenses.length} catatan)
                </p>
                <p
                  data-testid="expense-total-out"
                  className="mt-0.5 font-mono-tabular text-base font-bold text-red-600"
                >
                  -{formatRupiah(totalExpense)}
                </p>
              </div>
            </div>
          </div>

          {validDraftAmount > 0 && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                projectedBalance < 0
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">Estimasi saldo akhir:</span>
                <strong className="font-mono-tabular font-bold">
                  {formatRupiah(projectedBalance)}
                </strong>
              </div>
              {projectedBalance < 0 && (
                <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-red-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Nominal melebihi saldo kas saat ini.</span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right: Catat Pengeluaran Form */}
        <form
          onSubmit={handleSubmit}
          data-testid="admin-expense-form"
          className="rounded-2xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs lg:col-span-8"
        >
          <div className="border-b border-slate-100 pb-3.5">
            <h3 className="text-base font-bold text-slate-900">Catat Pengeluaran Kas Baru</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Catat pembelian perlengkapan, spidol, konsumsi, atau keperluan kelas lainnya.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="expense-date" className="block text-xs font-semibold text-slate-700">
                Tanggal Pengeluaran
              </label>
              <input
                id="expense-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (error) setError('');
                }}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="expense-category"
                className="block text-xs font-semibold text-slate-700"
              >
                Kategori Keperluan
              </label>
              <select
                id="expense-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="expense-description"
                className="block text-xs font-semibold text-slate-700"
              >
                Keterangan Pembelian
              </label>
              <input
                id="expense-description"
                type="text"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Contoh: Beli 2 spidol papan tulis & penghapus"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="expense-amount"
                className="block text-xs font-semibold text-slate-700"
              >
                Nominal Pengeluaran (Rp)
              </label>
              <input
                id="expense-amount"
                type="number"
                min={1}
                step={1}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Contoh: 25000"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setAmount(String(val));
                      if (error) setError('');
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-mono-tabular font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {formatRupiah(val)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs font-semibold text-red-600">
              {error}
            </p>
          )}

          {savedNotice && (
            <div
              role="status"
              className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              data-testid="submit-expense-button"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors min-h-[42px]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Pengeluaran</span>
            </button>
          </div>
        </form>
      </div>

      {/* Expense List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Daftar Pengeluaran Kas ({expenses.length})
          </h3>
          <span className="text-xs text-slate-500">
            Tersinkron langsung dengan Riwayat Transaksi & Saldo Kas
          </span>
        </div>

        {expenses.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white/95 p-10 text-center">
            <p className="text-sm font-semibold text-slate-700">
              Belum ada pengeluaran kas yang tercatat.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Gunakan formulir di atas untuk mencatat pembelian perlengkapan atau keperluan kelas.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-xs">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 pl-5 pr-3">Tanggal</th>
                    <th className="py-3.5 px-3">Kategori</th>
                    <th className="py-3.5 px-3">Keterangan Pembelian</th>
                    <th className="py-3.5 px-3 text-right">Pengeluaran</th>
                    <th className="py-3.5 pl-3 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map((trx) => (
                    <tr key={trx.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-5 pr-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                        {formatDateId(trx.date)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{trx.category}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-900">{trx.description}</td>
                      <td className="py-3.5 px-3 text-right font-mono-tabular text-sm font-semibold text-red-600 whitespace-nowrap">
                        -{formatRupiah(trx.amount)}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingExpense(trx)}
                            aria-label={`Edit pengeluaran ${trx.description}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingExpense(trx)}
                            aria-label={`Hapus pengeluaran ${trx.description}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {expenses.map((trx) => (
                <article
                  key={trx.id}
                  className="rounded-2xl border border-slate-200 bg-white/95 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] text-slate-500">
                        <span className="font-mono-tabular">{formatDateId(trx.date)}</span> ·{' '}
                        <span className="font-semibold text-red-600">{trx.category}</span>
                      </p>
                      <h4 className="text-sm font-semibold text-slate-900">{trx.description}</h4>
                      <p className="font-mono-tabular text-sm font-bold text-red-600">
                        -{formatRupiah(trx.amount)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingExpense(trx)}
                        aria-label={`Edit pengeluaran ${trx.description}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingExpense(trx)}
                        aria-label={`Hapus pengeluaran ${trx.description}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      <TransactionFormModal
        isOpen={Boolean(editingExpense)}
        editingTransaction={editingExpense}
        onSave={(payload) => {
          if (editingExpense) {
            onEditTransaction(editingExpense.id, payload);
          }
          setEditingExpense(null);
        }}
        onClose={() => setEditingExpense(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingExpense)}
        title="Hapus Pengeluaran?"
        message={
          deletingExpense
            ? `Catatan pengeluaran "${deletingExpense.description}" senilai ${formatRupiah(
                deletingExpense.amount
              )} akan dihapus dan saldo kas akan dikembalikan otomatis.`
            : ''
        }
        confirmLabel="Ya, Hapus Pengeluaran"
        onConfirm={() => {
          if (deletingExpense) {
            onDeleteTransaction(deletingExpense.id);
          }
          setDeletingExpense(null);
        }}
        onCancel={() => setDeletingExpense(null)}
      />
    </div>
  );
}
