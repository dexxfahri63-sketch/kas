import {
  BalanceHistoryPoint,
  DashboardSummary,
  KasData,
  KasSettings,
  PaymentStatus,
  Student,
  StudentFilterStatus,
  StudentMetrics,
  StudentPayment,
  StudentSortOption,
  Transaction,
  TransactionFilterType,
} from '../types/kas';

export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('id-ID').format(Math.abs(safeAmount));
  return safeAmount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatShortDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  }).format(parsed);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export type TargetKasSettingsInput = Partial<
  Pick<KasSettings, 'targetAmount' | 'weeklyFee' | 'activeWeeks'>
>;

export function resolveTargetKasAmount(settings?: TargetKasSettingsInput | null): number {
  if (!settings) return 40000;
  if (
    typeof settings.targetAmount === 'number' &&
    Number.isFinite(settings.targetAmount) &&
    settings.targetAmount >= 0
  ) {
    return Math.round(settings.targetAmount);
  }
  if (
    typeof settings.weeklyFee === 'number' &&
    typeof settings.activeWeeks === 'number' &&
    Number.isFinite(settings.weeklyFee) &&
    Number.isFinite(settings.activeWeeks)
  ) {
    return Math.max(0, Math.round(settings.weeklyFee * settings.activeWeeks));
  }
  return 40000;
}

export function calculateStudentMetrics(
  student: Student,
  settings: TargetKasSettingsInput
): StudentMetrics {
  const targetAmount = resolveTargetKasAmount(settings);
  const sortedPayments = [...(student.payments || [])].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const totalPaid = sortedPayments.reduce(
    (sum, p) => sum + (Number.isFinite(p.amount) && p.amount > 0 ? p.amount : 0),
    0
  );
  const totalDue = Math.max(0, targetAmount - totalPaid);
  const lastPaymentDate = sortedPayments.length > 0 ? sortedPayments[0].date : null;

  let status: PaymentStatus = 'belum';
  let statusLabel = 'Belum Bayar';

  if (targetAmount > 0 && totalPaid >= targetAmount) {
    status = 'lunas';
    statusLabel = 'Lunas';
  } else if (totalPaid > 0) {
    status = 'sebagian';
    statusLabel = 'Sebagian';
  }

  return {
    totalPaid,
    targetAmount,
    totalDue,
    paymentCount: sortedPayments.length,
    lastPaymentDate,
    status,
    statusLabel,
  };
}

export function calculateDashboardSummary(
  students: Student[],
  transactions: Transaction[],
  settings: TargetKasSettingsInput
): DashboardSummary {
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + (Number.isFinite(t.amount) ? t.amount : 0), 0);

  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + (Number.isFinite(t.amount) ? t.amount : 0), 0);

  const totalBalance = totalIncome - totalExpense;

  let paidStudentsCount = 0;
  let partialStudentsCount = 0;
  let unpaidStudentsCount = 0;
  let totalReceivables = 0;

  for (const student of students) {
    const metrics = calculateStudentMetrics(student, settings);
    totalReceivables += metrics.totalDue;
    if (metrics.status === 'lunas') {
      paidStudentsCount += 1;
    } else if (metrics.status === 'sebagian') {
      partialStudentsCount += 1;
    } else {
      unpaidStudentsCount += 1;
    }
  }

  const totalStudentsCount = students.length;
  const paidPercentage =
    totalStudentsCount > 0 ? Math.round((paidStudentsCount / totalStudentsCount) * 100) : 0;

  return {
    totalBalance,
    totalIncome,
    totalExpense,
    paidStudentsCount,
    partialStudentsCount,
    unpaidStudentsCount,
    totalStudentsCount,
    paidPercentage,
    totalReceivables,
  };
}

export function buildBalanceHistorySeries(transactions: Transaction[]): BalanceHistoryPoint[] {
  const chronological = [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.id.localeCompare(b.id);
  });

  let runningBalance = 0;
  return chronological.map((trx) => {
    const delta = trx.type === 'income' ? trx.amount : -trx.amount;
    runningBalance += delta;
    return {
      id: trx.id,
      date: trx.date,
      label: formatShortDateId(trx.date),
      description: trx.description,
      delta,
      balance: runningBalance,
    };
  });
}

export function filterAndSortStudents(
  students: Student[],
  settings: TargetKasSettingsInput,
  searchQuery: string,
  statusFilter: StudentFilterStatus,
  sortBy: StudentSortOption
): Student[] {
  const query = searchQuery.trim().toLowerCase();

  const filtered = students.filter((student) => {
    const metrics = calculateStudentMetrics(student, settings);

    if (statusFilter === 'paid' && metrics.status !== 'lunas') {
      return false;
    }
    if (statusFilter === 'unpaid' && metrics.status === 'lunas') {
      return false;
    }

    if (query.length > 0) {
      const matchesName = student.name.toLowerCase().includes(query);
      const matchesAbsen = String(student.absen).includes(query);
      const matchesNote = student.payments.some((p) =>
        (p.note || '').toLowerCase().includes(query)
      );
      if (!matchesName && !matchesAbsen && !matchesNote) {
        return false;
      }
    }

    return true;
  });

  const statusRank: Record<PaymentStatus, number> = {
    belum: 0,
    sebagian: 1,
    lunas: 2,
  };

  return [...filtered].sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name, 'id');
    }
    if (sortBy === 'status') {
      const ma = calculateStudentMetrics(a, settings);
      const mb = calculateStudentMetrics(b, settings);
      if (statusRank[ma.status] !== statusRank[mb.status]) {
        return statusRank[ma.status] - statusRank[mb.status];
      }
      if (ma.totalPaid !== mb.totalPaid) {
        return ma.totalPaid - mb.totalPaid;
      }
      return a.absen - b.absen;
    }
    return a.absen - b.absen;
  });
}

export function filterTransactions(
  transactions: Transaction[],
  typeFilter: TransactionFilterType,
  searchQuery = ''
): Transaction[] {
  const query = searchQuery.trim().toLowerCase();

  return [...transactions]
    .filter((trx) => {
      if (typeFilter !== 'all' && trx.type !== typeFilter) {
        return false;
      }
      if (query.length > 0) {
        const matchDesc = trx.description.toLowerCase().includes(query);
        const matchCat = trx.category.toLowerCase().includes(query);
        if (!matchDesc && !matchCat) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      return b.id.localeCompare(a.id);
    });
}

export function addManualStudentPayment(
  data: KasData,
  studentId: string,
  payload: { amount: number; date: string; note?: string }
): KasData {
  const student = data.students.find((s) => s.id === studentId);
  if (!student) return data;

  const cleanAmount = Math.max(0, Math.round(payload.amount));
  if (cleanAmount <= 0) return data;

  const paymentId = `pay-${studentId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanNote = payload.note?.trim() || 'Setoran kas manual';
  const cleanDate = payload.date || getTodayIsoDate();

  const newPayment: StudentPayment = {
    id: paymentId,
    date: cleanDate,
    amount: cleanAmount,
    note: cleanNote,
  };

  const updatedStudents = data.students.map((s) =>
    s.id === studentId
      ? {
          ...s,
          payments: [newPayment, ...s.payments].sort((a, b) => b.date.localeCompare(a.date)),
        }
      : s
  );

  let updatedTransactions = [...data.transactions];
  if (data.settings.autoSyncTransaction) {
    const newTrx: Transaction = {
      id: `trx-pay-${paymentId}`,
      date: cleanDate,
      type: 'income',
      category: 'Iuran Kas',
      description: `Setoran Kas — ${student.name}${cleanNote ? ` (${cleanNote})` : ''}`,
      amount: cleanAmount,
      linkedStudentId: studentId,
      linkedPaymentId: paymentId,
    };
    updatedTransactions = [newTrx, ...updatedTransactions];
  }

  return {
    ...data,
    students: updatedStudents,
    transactions: updatedTransactions,
    updatedAt: new Date().toISOString(),
  };
}

export function removeStudentPayment(
  data: KasData,
  studentId: string,
  paymentId: string
): KasData {
  const student = data.students.find((s) => s.id === studentId);
  if (!student) return data;

  const targetPayment = student.payments.find((p) => p.id === paymentId);
  if (!targetPayment) return data;

  const updatedStudents = data.students.map((s) =>
    s.id === studentId
      ? { ...s, payments: s.payments.filter((p) => p.id !== paymentId) }
      : s
  );

  let updatedTransactions = [...data.transactions];
  if (data.settings.autoSyncTransaction) {
    const hasLinkedTrx = updatedTransactions.some((t) => t.linkedPaymentId === paymentId);
    if (hasLinkedTrx) {
      updatedTransactions = updatedTransactions.filter((t) => t.linkedPaymentId !== paymentId);
    } else {
      // For migrated seed records without linkedPaymentId, record an adjustment or reduce matching batch
      const adjTrx: Transaction = {
        id: `trx-adj-${paymentId}`,
        date: getTodayIsoDate(),
        type: 'expense',
        category: 'Koreksi Kas',
        description: `Pembatalan setoran ${student.name} (${formatDateId(targetPayment.date)})`,
        amount: targetPayment.amount,
      };
      updatedTransactions = [adjTrx, ...updatedTransactions];
    }
  }

  return {
    ...data,
    students: updatedStudents,
    transactions: updatedTransactions,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeInstagramUrl(handleOrUrl: string): string {
  const raw = (handleOrUrl || '').trim();
  if (!raw) return 'https://instagram.com/fahrialzibbran';
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw;
  }
  const cleanHandle = raw.replace(/^@+/, '').replace(/^instagram\.com\//i, '');
  return `https://instagram.com/${cleanHandle}`;
}

export function formatInstagramHandle(handleOrUrl: string): string {
  const raw = (handleOrUrl || '').trim();
  if (!raw) return '@fahrialzibbran';
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    const match = raw.match(/instagram\.com\/([^/?#]+)/i);
    return match ? `@${match[1]}` : raw;
  }
  return raw.startsWith('@') ? raw : `@${raw}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateStudentCsv(students: Student[], settings: KasSettings): string {
  const header = [
    'No Absen',
    'Nama Siswa',
    'Jumlah Setoran',
    'Setoran Terakhir',
    'Total Terbayar (Rp)',
    'Target Uang Kas (Rp)',
    'Tunggakan (Rp)',
    'Status',
    'Rincian Riwayat Setoran',
  ];

  const rows = [...students]
    .sort((a, b) => a.absen - b.absen)
    .map((student) => {
      const metrics = calculateStudentMetrics(student, settings);
      const historySummary = [...student.payments]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((p) => `${p.date}: ${formatRupiah(p.amount)}${p.note ? ` (${p.note})` : ''}`)
        .join(' | ');

      return [
        student.absen,
        student.name,
        metrics.paymentCount,
        metrics.lastPaymentDate || '-',
        metrics.totalPaid,
        metrics.targetAmount,
        metrics.totalDue,
        metrics.statusLabel,
        historySummary || '-',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

  return '\uFEFF' + [header.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function generateTransactionsCsv(transactions: Transaction[]): string {
  const header = ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal (Rp)'];
  const sorted = filterTransactions(transactions, 'all');

  const rows = sorted.map((t) =>
    [
      t.date,
      t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      t.category,
      t.description,
      t.amount,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return '\uFEFF' + [header.map(escapeCsvCell).join(','), ...rows].join('\n');
}
