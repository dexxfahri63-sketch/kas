import { useMemo, useState } from 'react';
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { KasSettings, Student, StudentFilterStatus } from '../../types/kas';
import {
  WeekRange,
  calculateStudentMetrics,
  filterAndSortStudents,
  formatDateId,
  formatRupiah,
  getWeekContextBadge,
} from '../../utils/kasLogic';
import { StudentFormModal } from './StudentFormModal';
import { ManualPaymentModal } from './ManualPaymentModal';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminStudentsTabProps {
  students: Student[];
  settings: KasSettings;
  weekRange: WeekRange;
  weekOffset: number;
  onChangeWeekOffset: (nextOffset: number) => void;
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
  weekRange,
  weekOffset,
  onChangeWeekOffset,
  onAddStudentPayment,
  onRemoveStudentPayment,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
}: AdminStudentsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentFilterStatus>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [payingStudentId, setPayingStudentId] = useState<string | null>(null);

  const weekBadge = getWeekContextBadge(weekOffset);

  const filteredStudents = useMemo(
    () => filterAndSortStudents(students, settings, searchQuery, statusFilter, 'absen', weekRange),
    [students, settings, searchQuery, statusFilter, weekRange]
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
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 backdrop-blur-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-xs">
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
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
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

          {/* Week Navigator */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => onChangeWeekOffset(weekOffset - 1)}
                aria-label="Minggu sebelumnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 hover:bg-slate-100"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="px-2 text-center">
                <p className="text-[10px] font-bold text-emerald-700 leading-tight">{weekBadge}</p>
                <p className="text-[11px] font-mono-tabular font-semibold text-slate-800 whitespace-nowrap">
                  {weekRange.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChangeWeekOffset(weekOffset + 1)}
                aria-label="Minggu berikutnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 hover:bg-slate-100"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              {weekOffset !== 0 && (
                <button
                  type="button"
                  onClick={() => onChangeWeekOffset(0)}
                  className="ml-0.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                >
                  Minggu Ini
                </button>
              )}
            </div>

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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div
            role="group"
            aria-label="Filter status mingguan admin"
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
                onClick={() => setStatusFilter(opt.value)}
                aria-pressed={statusFilter === opt.value}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === opt.value
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            Menampilkan {filteredStudents.length} dari {students.length} siswa · Status mengikuti wajib mingguan
          </p>
        </div>
      </div>

      {filteredStudents.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white/95 p-10 text-center backdrop-blur-xs">
          <p className="text-sm font-semibold text-slate-700">
            Tidak ada siswa ditemukan untuk filter ini.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 pl-5 pr-3 w-14">No.</th>
                    <th className="py-3.5 px-3 min-w-[170px]">Nama Siswa</th>
                    <th className="py-3.5 px-3">Setoran Terakhir</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">
                      {weekBadge}
                    </th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">Total / Target</th>
                    <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => {
                    const metrics = calculateStudentMetrics(student, settings, weekRange);
                    const sortedPayments = [...student.payments].sort((a, b) =>
                      b.date.localeCompare(a.date)
                    );
                    const latest = sortedPayments[0];

                    return (
                      <tr key={student.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 pl-5 pr-3 font-mono-tabular text-xs font-semibold text-slate-500">
                          {String(student.absen).padStart(2, '0')}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-medium text-slate-900">{student.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {metrics.paymentCount}x setor ·{' '}
                            <span
                              className={
                                metrics.status === 'lunas'
                                  ? 'font-semibold text-emerald-700'
                                  : metrics.status === 'sebagian'
                                    ? 'font-semibold text-slate-700'
                                    : 'font-semibold text-rose-600'
                              }
                            >
                              {metrics.statusLabel}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-600">
                          {latest ? (
                            <div>
                              <span className="font-mono-tabular text-slate-500">
                                {formatDateId(latest.date)}
                              </span>
                              {' · '}
                              <span className="font-mono-tabular font-semibold text-emerald-700">
                                {formatRupiah(latest.amount)}
                              </span>
                              {latest.note && (
                                <span className="ml-1.5 text-slate-400">({latest.note})</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum ada setoran</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-tabular text-xs whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatRupiah(metrics.weeklyPaid)}
                          </div>
                          {metrics.weeklyTargetAmount > 0 && (
                            <div
                              className={`text-[11px] font-medium ${
                                metrics.weeklyDue > 0 ? 'text-rose-600' : 'text-emerald-700'
                              }`}
                            >
                              {metrics.weeklyDue > 0
                                ? `Kurang ${formatRupiah(metrics.weeklyDue)}`
                                : `Lunas / ${formatRupiah(metrics.weeklyTargetAmount)}`}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono-tabular text-xs whitespace-nowrap">
                          <div className="font-semibold text-emerald-700">
                            {formatRupiah(metrics.totalPaid)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {metrics.totalDue > 0
                              ? `Sisa ${formatRupiah(metrics.totalDue)}`
                              : 'Target tercapai'}
                          </div>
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
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingStudent(student)}
                              aria-label={`Hapus siswa ${student.name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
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
              const metrics = calculateStudentMetrics(student, settings, weekRange);
              return (
                <article
                  key={student.id}
                  className="rounded-2xl border border-slate-200 bg-white/95 p-4 backdrop-blur-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono-tabular font-semibold text-slate-500">
                        Absen #{String(student.absen).padStart(2, '0')} · {metrics.statusLabel}
                      </p>
                      <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                        {student.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-mono-tabular font-semibold text-slate-800">
                        {weekBadge}: {formatRupiah(metrics.weeklyPaid)} /{' '}
                        {formatRupiah(metrics.weeklyTargetAmount)}
                      </p>
                      <p className="mt-0.5 text-xs font-mono-tabular text-emerald-700">
                        Total: {formatRupiah(metrics.totalPaid)} · Sisa Target:{' '}
                        {formatRupiah(metrics.totalDue)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(student)}
                        aria-label={`Edit siswa ${student.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingStudent(student)}
                        aria-label={`Hapus siswa ${student.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3">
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
        weekRange={weekRange}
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

