import { useMemo, useState } from 'react';
import { Banknote, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { KasSettings, Student } from '../../types/kas';
import {
  calculateStudentMetrics,
  filterAndSortStudents,
  formatDateId,
  formatRupiah,
} from '../../utils/kasLogic';
import { StudentFormModal } from './StudentFormModal';
import { ManualPaymentModal } from './ManualPaymentModal';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminStudentsTabProps {
  students: Student[];
  settings: KasSettings;
  onAddStudentPayment: (
    studentId: string,
    payload: { amount: number; date: string; note?: string }
  ) => void;
  onRemoveStudentPayment: (studentId: string, paymentId: string) => void;
  onAddStudent: (payload: { absen: number; name: string }) => void;
  onEditStudent: (studentId: string, payload: { absen: number; name: string }) => void;
  onDeleteStudent: (studentId: string) => void;
}

export function AdminStudentsTab({
  students,
  settings,
  onAddStudentPayment,
  onRemoveStudentPayment,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
}: AdminStudentsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [payingStudentId, setPayingStudentId] = useState<string | null>(null);

  const filteredStudents = useMemo(
    () => filterAndSortStudents(students, settings, searchQuery, 'all', 'absen'),
    [students, settings, searchQuery]
  );

  const payingStudent = useMemo(
    () => students.find((s) => s.id === payingStudentId) ?? null,
    [students, payingStudentId]
  );

  const suggestedNextAbsen = useMemo(() => {
    if (students.length === 0) return 1;
    return Math.max(...students.map((s) => s.absen)) + 1;
  }, [students]);

  const handleOpenAdd = () => {
    setEditingStudent(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (student: Student) => {
    setEditingStudent(student);
    setIsFormOpen(true);
  };

  const handleSaveStudent = (payload: { absen: number; name: string }) => {
    if (editingStudent) {
      onEditStudent(editingStudent.id, payload);
    } else {
      onAddStudent(payload);
    }
    setIsFormOpen(false);
    setEditingStudent(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/95">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari siswa untuk catat kas..."
            aria-label="Cari siswa di panel admin"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Input nominal manual & pindahan buku kas
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      {filteredStudents.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white/95 p-10 text-center backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Tidak ada siswa ditemukan.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                    <th className="py-3.5 pl-5 pr-3 w-14">No.</th>
                    <th className="py-3.5 px-3 min-w-[170px]">Nama Siswa</th>
                    <th className="py-3.5 px-3">Riwayat Setoran Terakhir</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">Terbayar</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">Tunggakan</th>
                    <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredStudents.map((student) => {
                    const metrics = calculateStudentMetrics(student, settings);
                    const sortedPayments = [...student.payments].sort((a, b) =>
                      b.date.localeCompare(a.date)
                    );
                    const latest = sortedPayments[0];

                    return (
                      <tr
                        key={student.id}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-3.5 pl-5 pr-3 font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {String(student.absen).padStart(2, '0')}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {student.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {metrics.paymentCount}x setor · {metrics.statusLabel}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-slate-300">
                          {latest ? (
                            <div>
                              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                                {formatDateId(latest.date)}
                              </span>
                              {' · '}
                              <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                                {formatRupiah(latest.amount)}
                              </span>
                              {latest.note && (
                                <span className="ml-1.5 text-slate-400 dark:text-slate-500">
                                  ({latest.note})
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">
                              Belum ada setoran
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-tabular text-xs font-semibold text-emerald-700 whitespace-nowrap dark:text-emerald-400">
                          {formatRupiah(metrics.totalPaid)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-tabular text-xs font-semibold whitespace-nowrap">
                          {metrics.totalDue > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">
                              {formatRupiah(metrics.totalDue)}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">Rp 0</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPayingStudentId(student.id)}
                              aria-label={`Catat kas untuk ${student.name}`}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                            >
                              <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Catat Kas</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(student)}
                              aria-label={`Edit siswa ${student.name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingStudent(student)}
                              aria-label={`Hapus siswa ${student.name}`}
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
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredStudents.map((student) => {
              const metrics = calculateStudentMetrics(student, settings);
              return (
                <article
                  key={student.id}
                  className="rounded-2xl border border-slate-200 bg-white/95 p-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono-tabular font-semibold text-slate-500 dark:text-slate-400">
                        Absen #{String(student.absen).padStart(2, '0')} · {metrics.statusLabel}
                      </p>
                      <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-white">
                        {student.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                        Terbayar: {formatRupiah(metrics.totalPaid)} · Tunggakan:{' '}
                        {formatRupiah(metrics.totalDue)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(student)}
                        aria-label={`Edit siswa ${student.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingStudent(student)}
                        aria-label={`Hapus siswa ${student.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPayingStudentId(student.id)}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <Banknote className="h-4 w-4" aria-hidden="true" />
                      <span>Catat Setoran / Lihat Riwayat ({metrics.paymentCount})</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <ManualPaymentModal
        isOpen={Boolean(payingStudent)}
        student={payingStudent}
        settings={settings}
        onAddPayment={onAddStudentPayment}
        onRemovePayment={onRemoveStudentPayment}
        onClose={() => setPayingStudentId(null)}
      />

      <StudentFormModal
        isOpen={isFormOpen}
        editingStudent={editingStudent}
        existingAbsens={students.map((s) => s.absen)}
        suggestedNextAbsen={suggestedNextAbsen}
        onSave={handleSaveStudent}
        onClose={() => {
          setIsFormOpen(false);
          setEditingStudent(null);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingStudent)}
        title="Hapus Data Siswa?"
        message={
          deletingStudent
            ? `Data siswa "${deletingStudent.name}" (Absen #${deletingStudent.absen}) akan dihapus dari daftar kelas.`
            : ''
        }
        confirmLabel="Ya, Hapus Siswa"
        onConfirm={() => {
          if (deletingStudent) {
            onDeleteStudent(deletingStudent.id);
          }
          setDeletingStudent(null);
        }}
        onCancel={() => setDeletingStudent(null)}
      />
    </div>
  );
}
