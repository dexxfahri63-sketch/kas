import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Student } from '../../types/kas';

interface StudentFormModalProps {
  isOpen: boolean;
  editingStudent: Student | null;
  existingAbsens: number[];
  suggestedNextAbsen: number;
  onSave: (payload: { absen: number; name: string }) => void;
  onClose: () => void;
}

export function StudentFormModal({
  isOpen,
  editingStudent,
  existingAbsens,
  suggestedNextAbsen,
  onSave,
  onClose,
}: StudentFormModalProps) {
  const [absen, setAbsen] = useState(String(suggestedNextAbsen));
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (editingStudent) {
        setAbsen(String(editingStudent.absen));
        setName(editingStudent.name);
      } else {
        setAbsen(String(suggestedNextAbsen));
        setName('');
      }
      setError('');
    }
  }, [isOpen, editingStudent, suggestedNextAbsen]);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsedAbsen = Number(absen);
    const trimmedName = name.trim();

    if (!Number.isInteger(parsedAbsen) || parsedAbsen < 1 || parsedAbsen > 999) {
      setError('Nomor absen harus berupa angka bulat positif (1–999).');
      return;
    }
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError('Nama siswa harus 2–100 karakter.');
      return;
    }

    const absenTaken = existingAbsens.some(
      (num) => num === parsedAbsen && (!editingStudent || editingStudent.absen !== num)
    );
    if (absenTaken) {
      setError(`Nomor absen ${parsedAbsen} sudah digunakan siswa lain.`);
      return;
    }

    onSave({ absen: parsedAbsen, name: trimmedName });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-3">
          <h3
            id="student-modal-title"
            className="text-base font-bold text-slate-900 dark:text-white"
          >
            {editingStudent ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form siswa"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="student-absen-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              No. Absen
            </label>
            <input
              id="student-absen-input"
              type="number"
              min={1}
              max={999}
              value={absen}
              onChange={(e) => {
                setAbsen(e.target.value);
                if (error) setError('');
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="student-name-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nama Lengkap Siswa
            </label>
            <input
              id="student-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Contoh: Bintang Pratama"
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
              {editingStudent ? 'Simpan Perubahan' : 'Tambah Siswa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
