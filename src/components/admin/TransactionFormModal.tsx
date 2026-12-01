import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Transaction, TransactionType } from '../../types/kas';
import {
  MAX_SAFE_KAS_AMOUNT,
  getTodayIsoDate,
  isValidIsoDateString,
} from '../../utils/kasLogic';

interface TransactionFormModalProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  onSave: (payload: {
    date: string;
    type: TransactionType;
    category: string;
    description: string;
    amount: number;
  }) => void;
  onClose: () => void;
}

const EXPENSE_CATEGORIES = [
  'Alat Tulis',
  'Kebersihan',
  'Akademik',
  'Perlengkapan',
  'Dekorasi',
  'Kegiatan Kelas',
  'Lainnya',
];

const INCOME_CATEGORIES = [
  'Iuran Kas',
  'Dana Kelas',
  'Sumbangan',
  'Hasil Kegiatan',
  'Lainnya',
];

export function TransactionFormModal({
  isOpen,
  editingTransaction,
  onSave,
  onClose,
}: TransactionFormModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState(getTodayIsoDate());
  const [category, setCategory] = useState('Perlengkapan');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (editingTransaction) {
        setType(editingTransaction.type);
        setDate(editingTransaction.date);
        setCategory(editingTransaction.category);
        setDescription(editingTransaction.description);
        setAmount(String(editingTransaction.amount));
      } else {
        setType('expense');
        setDate(getTodayIsoDate());
        setCategory('Perlengkapan');
        setDescription('');
        setAmount('');
      }
      setError('');
    }
  }, [isOpen, editingTransaction]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextCats = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!nextCats.includes(category)) {
      setCategory(nextCats[0]);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);

    if (!isValidIsoDateString(date)) {
      setError('Tanggal transaksi tidak valid.');
      return;
    }
    if (!description.trim() || description.trim().length < 3 || description.trim().length > 200) {
      setError('Keterangan transaksi harus 3–200 karakter.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > MAX_SAFE_KAS_AMOUNT) {
      setError('Nominal transaksi harus antara Rp 1 hingga Rp 1.000.000.000.');
      return;
    }

    onSave({
      date,
      type,
      category: category.trim() || 'Lainnya',
      description: description.trim(),
      amount: Math.round(numericAmount),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trx-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 id="trx-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
            {editingTransaction ? 'Edit Transaksi Kas' : 'Tambah Transaksi Baru'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form transaksi"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Type Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jenis Transaksi
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                aria-pressed={type === 'expense'}
                className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors min-h-[42px] ${
                  type === 'expense'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-500/80 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Pengeluaran Kas
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                aria-pressed={type === 'income'}
                className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors min-h-[42px] ${
                  type === 'income'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500/80 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Pemasukan Tambahan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="trx-date-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tanggal
              </label>
              <input
                id="trx-date-input"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (error) setError('');
                }}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="trx-category-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kategori
              </label>
              <select
                id="trx-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="trx-amount-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nominal (Rp)
            </label>
            <input
              id="trx-amount-input"
              type="number"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (error) setError('');
              }}
              placeholder="Contoh: 25000"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="trx-desc-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Keterangan Transaksi
            </label>
            <input
              id="trx-desc-input"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError('');
              }}
              placeholder="Contoh: Beli spidol papan tulis & tisu"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[42px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[42px]"
            >
              {editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
