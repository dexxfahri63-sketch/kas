import { FormEvent, useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { KasSettings, Student } from '../../types/kas';
import {
  MAX_SAFE_KAS_AMOUNT,
  WeekRange,
  calculateStudentMetrics,
  formatDateId,
  formatRupiah,
  getTodayIsoDate,
  getWeekContextBadge,
  getWeekRangeForDate,
  isValidIsoDateString,
} from '../../utils/kasLogic';

interface ManualPaymentModalProps {
  isOpen: boolean;
  student: Student | null;
  settings: KasSettings;
  weekRange?: WeekRange;
  onAddPayment: (
    studentId: string,
    payload: { amount: number; date: string; note?: string }
  ) => void;
  onRemovePayment: (studentId: string, paymentId: string) => void;
  onClose: () => void;
}

export function ManualPaymentModal({
  isOpen,
  student,
  settings,
  weekRange,
  onAddPayment,
  onRemovePayment,
  onClose,
}: ManualPaymentModalProps) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && student) {
      setAmount('');
      setDate(getTodayIsoDate());
      setNote('');
      setError('');
    }
  }, [isOpen, student]);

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

  if (!isOpen || !student) return null;

  const activeWeek = weekRange ?? getWeekRangeForDate();
  const weekBadge = getWeekContextBadge(activeWeek.weekOffset);
  const metrics = calculateStudentMetrics(student, settings, activeWeek);
  const sortedPayments = [...student.payments].sort((a, b) => b.date.localeCompare(a.date));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);

    if (!isValidIsoDateString(date)) {
      setError('Tanggal pemberian kas tidak valid.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > MAX_SAFE_KAS_AMOUNT) {
      setError('Nominal kas harus antara Rp 1 hingga Rp 1.000.000.000.');
      return;
    }

    onAddPayment(student.id, {
      amount: Math.round(numericAmount),
      date,
      note: note.trim().slice(0, 140) || 'Setoran kas manual',
    });

    setAmount('');
    setNote('');
    setError('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-pay-title"
      data-lenis-prevent
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
              Absen #{String(student.absen).padStart(2, '0')} · {metrics.statusLabel}
            </p>
            <h3
              id="manual-pay-title"
              className="mt-0.5 text-base font-bold text-slate-900 dark:text-white"
            >
              Catat Setoran Kas — {student.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {weekBadge} ({activeWeek.label}):{' '}
              <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">
                {formatRupiah(metrics.weeklyPaid)} / {formatRupiah(metrics.weeklyTargetAmount)}
              </strong>
              {' · '}
              <strong
                className={`font-mono-tabular ${
                  metrics.weeklyDue > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {metrics.weeklyDue > 0 ? `Kurang ${formatRupiah(metrics.weeklyDue)}` : 'Lunas Minggu Ini'}
              </strong>
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Total Terbayar:{' '}
              <strong className="font-mono-tabular">{formatRupiah(metrics.totalPaid)}</strong>
              {' · '}
              Sisa Target ({formatRupiah(metrics.targetAmount)}):{' '}
              <strong className="font-mono-tabular text-slate-700 dark:text-slate-300">
                {formatRupiah(metrics.totalDue)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog catat setoran"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Add Manual Nominal Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="manual-pay-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nominal Setoran (Rp)
            </label>
            <input
              id="manual-pay-amount"
              type="number"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (error) setError('');
              }}
              placeholder="Masukkan nominal bebas, misal 10000"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {/* Quick-fill helper chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {metrics.weeklyDue > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(metrics.weeklyDue));
                    if (error) setError('');
                  }}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  Lunasi {weekBadge} ({formatRupiah(metrics.weeklyDue)})
                </button>
              )}
              {[5000, 10000, 20000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setAmount(String(val));
                    if (error) setError('');
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-mono-tabular font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  +{formatRupiah(val)}
                </button>
              ))}
              {metrics.totalDue > 0 && metrics.totalDue !== metrics.weeklyDue && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(metrics.totalDue));
                    if (error) setError('');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  Lunasi Target ({formatRupiah(metrics.totalDue)})
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="manual-pay-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tanggal Pemberian
              </label>
              <input
                id="manual-pay-date"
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
                htmlFor="manual-pay-note"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Catatan (Opsional)
              </label>
              <input
                id="manual-pay-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Pindahan buku kas"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[42px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[42px]"
            >
              Simpan Setoran
            </button>
          </div>
        </form>

        {/* Student Payment History List */}
        <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Riwayat Setoran {student.name} ({sortedPayments.length})
          </h4>
          {sortedPayments.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Belum ada setoran yang tercatat untuk siswa ini.
            </p>
          ) : (
            <ul className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
              {sortedPayments.map((pay) => (
                <li key={pay.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                        {formatDateId(pay.date)}
                      </span>
                      <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                        +{formatRupiah(pay.amount)}
                      </span>
                    </div>
                    {pay.note && (
                      <p className="mt-0.5 truncate text-slate-500 dark:text-slate-400">
                        {pay.note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemovePayment(student.id, pay.id)}
                    aria-label={`Hapus setoran ${formatRupiah(pay.amount)} tanggal ${pay.date}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
