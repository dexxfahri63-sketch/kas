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
  Pick<KasSettings, 'targetAmount' | 'weeklyTargetAmount' | 'weeklyFee' | 'activeWeeks'>
>;

export const DEFAULT_WEEKLY_TARGET_KAS = 5000;

export interface WeekRange {
  startDate: string; // YYYY-MM-DD (Senin)
  endDate: string; // YYYY-MM-DD (Minggu)
  label: string;
  weekOffset: number;
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekContextBadge(weekOffset: number): string {
  if (weekOffset === 0) return 'Minggu Ini';
  if (weekOffset === -1) return 'Minggu Lalu';
  if (weekOffset === 1) return 'Minggu Depan';
  if (weekOffset < -1) return `${Math.abs(weekOffset)} Minggu Lalu`;
  return `${weekOffset} Minggu Ke Depan`;
}

function formatWeekRangeLabel(start: Date, end: Date): string {
  const monthFmt = new Intl.DateTimeFormat('id-ID', { month: 'short' });
  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = monthFmt.format(start);
  const endMonth = monthFmt.format(end);
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();

  if (startYear === endYear && start.getMonth() === end.getMonth()) {
    return `${startDay}–${endDay} ${endMonth} ${endYear}`;
  }
  if (startYear === endYear) {
    return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${endYear}`;
  }
  return `${startDay} ${startMonth} ${startYear} – ${endDay} ${endMonth} ${endYear}`;
}

export function getWeekRangeForDate(referenceIsoDate?: string, weekOffset = 0): WeekRange {
  const cleanRef = referenceIsoDate && isValidIsoDateString(referenceIsoDate)
    ? referenceIsoDate
    : getTodayIsoDate();

  const [y, m, d] = cleanRef.split('-').map(Number);
  const baseDate = new Date(y, m - 1, d);
  const dayOfWeek = baseDate.getDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const safeOffset = Number.isFinite(weekOffset) ? Math.trunc(weekOffset) : 0;
  const monday = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + diffToMonday + safeOffset * 7
  );
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

  return {
    startDate: toLocalIsoDate(monday),
    endDate: toLocalIsoDate(sunday),
    label: formatWeekRangeLabel(monday, sunday),
    weekOffset: safeOffset,
  };
}

export function isDateInWeekRange(isoDate: string, weekRange: WeekRange): boolean {
  if (!isoDate || !isValidIsoDateString(isoDate)) return false;
  return isoDate >= weekRange.startDate && isoDate <= weekRange.endDate;
}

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

export function resolveWeeklyTargetKasAmount(settings?: TargetKasSettingsInput | null): number {
  if (!settings) return DEFAULT_WEEKLY_TARGET_KAS;
  if (
    typeof settings.weeklyTargetAmount === 'number' &&
    Number.isFinite(settings.weeklyTargetAmount) &&
    settings.weeklyTargetAmount >= 0
  ) {
    return Math.round(settings.weeklyTargetAmount);
  }
  if (
    typeof settings.weeklyFee === 'number' &&
    Number.isFinite(settings.weeklyFee) &&
    settings.weeklyFee >= 0
  ) {
    return Math.round(settings.weeklyFee);
  }
  return DEFAULT_WEEKLY_TARGET_KAS;
}

export function calculateStudentMetrics(
  student: Student,
  settings: TargetKasSettingsInput,
  weekRange?: WeekRange
): StudentMetrics {
  const activeWeek = weekRange ?? getWeekRangeForDate();
  const targetAmount = resolveTargetKasAmount(settings);
  const weeklyTargetAmount = resolveWeeklyTargetKasAmount(settings);

  const sortedPayments = [...(student.payments || [])].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const totalPaid = sortedPayments.reduce(
    (sum, p) => sum + (Number.isFinite(p.amount) && p.amount > 0 ? p.amount : 0),
    0
  );
  const totalDue = Math.max(0, targetAmount - totalPaid);
  const lastPaymentDate = sortedPayments.length > 0 ? sortedPayments[0].date : null;

  let overallStatus: PaymentStatus = 'belum';
  let overallStatusLabel = 'Belum Bayar';
  if (targetAmount > 0 && totalPaid >= targetAmount) {
    overallStatus = 'lunas';
    overallStatusLabel = 'Target Tercapai';
  } else if (totalPaid > 0) {
    overallStatus = 'sebagian';
    overallStatusLabel = 'Sebagian';
  }

  const weeklyPayments = sortedPayments.filter((p) => isDateInWeekRange(p.date, activeWeek));
  const weeklyPaid = weeklyPayments.reduce(
    (sum, p) => sum + (Number.isFinite(p.amount) && p.amount > 0 ? p.amount : 0),
    0
  );
  const weeklyDue = Math.max(0, weeklyTargetAmount - weeklyPaid);

  // Primary status filters on the weekly requirement so each week resets cleanly,
  // unless weekly target is explicitly set to 0 (falls back to overall target status).
  let status: PaymentStatus = overallStatus;
  let statusLabel = overallStatus === 'lunas' ? 'Lunas' : overallStatusLabel;

  if (weeklyTargetAmount > 0) {
    if (weeklyPaid >= weeklyTargetAmount) {
      status = 'lunas';
      statusLabel = 'Lunas';
    } else if (weeklyPaid > 0) {
      status = 'sebagian';
      statusLabel = 'Sebagian';
    } else {
      status = 'belum';
      statusLabel = 'Belum Bayar';
    }
  }

  return {
    totalPaid,
    targetAmount,
    totalDue,
    paymentCount: sortedPayments.length,
    lastPaymentDate,
    overallStatus,
    overallStatusLabel,
    weeklyPaid,
    weeklyTargetAmount,
    weeklyDue,
    weeklyPaymentCount: weeklyPayments.length,
    status,
    statusLabel,
  };
}

export function calculateDashboardSummary(
  students: Student[],
  transactions: Transaction[],
  settings: TargetKasSettingsInput,
  weekRange?: WeekRange
): DashboardSummary {
  const activeWeek = weekRange ?? getWeekRangeForDate();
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
  let weeklyReceivables = 0;
  let targetReachedStudentsCount = 0;

  for (const student of students) {
    const metrics = calculateStudentMetrics(student, settings, activeWeek);
    totalReceivables += metrics.totalDue;
    weeklyReceivables += metrics.weeklyDue;
    if (metrics.overallStatus === 'lunas') {
      targetReachedStudentsCount += 1;
    }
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
    weeklyReceivables,
    targetReachedStudentsCount,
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
  sortBy: StudentSortOption,
  weekRange?: WeekRange
): Student[] {
  const activeWeek = weekRange ?? getWeekRangeForDate();
  const query = searchQuery.trim().toLowerCase();

  const filtered = students.filter((student) => {
    const metrics = calculateStudentMetrics(student, settings, activeWeek);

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
      const ma = calculateStudentMetrics(a, settings, activeWeek);
      const mb = calculateStudentMetrics(b, settings, activeWeek);
      if (statusRank[ma.status] !== statusRank[mb.status]) {
        return statusRank[ma.status] - statusRank[mb.status];
      }
      if (ma.weeklyPaid !== mb.weeklyPaid) {
        return ma.weeklyPaid - mb.weeklyPaid;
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

export const MAX_SAFE_KAS_AMOUNT = 1_000_000_000;

export function isValidIsoDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime());
}

export function addManualStudentPayment(
  data: KasData,
  studentId: string,
  payload: { amount: number; date: string; note?: string }
): KasData {
  const student = data.students.find((s) => s.id === studentId);
  if (!student) return data;

  if (!Number.isFinite(payload.amount)) return data;
  const cleanAmount = Math.max(0, Math.round(payload.amount));
  if (cleanAmount <= 0 || cleanAmount > MAX_SAFE_KAS_AMOUNT) return data;

  const paymentId = `pay-${studentId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanNote = payload.note?.trim().slice(0, 140) || 'Setoran kas manual';
  const rawDate = (payload.date || '').trim();
  const cleanDate = isValidIsoDateString(rawDate) ? rawDate : getTodayIsoDate();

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

const DEFAULT_INSTAGRAM_HANDLE = 'fahrialzibbran';

function extractSafeInstagramHandle(handleOrUrl: string): string {
  const raw = (handleOrUrl || '').trim();
  if (!raw) return DEFAULT_INSTAGRAM_HANDLE;

  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.toLowerCase();
      if (
        parsed.protocol === 'https:' &&
        (host === 'instagram.com' || host === 'www.instagram.com')
      ) {
        const segment = parsed.pathname.split('/').filter(Boolean)[0] || '';
        const sanitized = segment.replace(/[^a-zA-Z0-9._]/g, '').slice(0, 30);
        if (sanitized) return sanitized;
      }
      return DEFAULT_INSTAGRAM_HANDLE;
    } catch {
      return DEFAULT_INSTAGRAM_HANDLE;
    }
  }

  const stripped = raw
    .replace(/^@+/, '')
    .replace(/^(?:www\.)?instagram\.com\//i, '')
    .split(/[/?#]/)[0]
    .replace(/[^a-zA-Z0-9._]/g, '')
    .slice(0, 30);

  return stripped || DEFAULT_INSTAGRAM_HANDLE;
}

export function normalizeInstagramUrl(handleOrUrl: string): string {
  const safeHandle = extractSafeInstagramHandle(handleOrUrl);
  return `https://instagram.com/${safeHandle}`;
}

export function formatInstagramHandle(handleOrUrl: string): string {
  const safeHandle = extractSafeInstagramHandle(handleOrUrl);
  return `@${safeHandle}`;
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, carriage return)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (
    neutralized.includes(',') ||
    neutralized.includes('"') ||
    neutralized.includes('\n') ||
    neutralized.includes('\r')
  ) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function generateStudentCsv(
  students: Student[],
  settings: KasSettings,
  weekRange?: WeekRange
): string {
  const activeWeek = weekRange ?? getWeekRangeForDate();
  const header = [
    'No Absen',
    'Nama Siswa',
    'Periode Minggu',
    'Setoran Minggu Ini (Rp)',
    'Target Mingguan (Rp)',
    'Kurang Minggu Ini (Rp)',
    'Status Minggu Ini',
    'Jumlah Setoran Total',
    'Setoran Terakhir',
    'Total Terbayar (Rp)',
    'Target Total Kas (Rp)',
    'Sisa Target Total (Rp)',
    'Rincian Riwayat Setoran',
  ];

  const rows = [...students]
    .sort((a, b) => a.absen - b.absen)
    .map((student) => {
      const metrics = calculateStudentMetrics(student, settings, activeWeek);
      const historySummary = [...student.payments]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((p) => `${p.date}: ${formatRupiah(p.amount)}${p.note ? ` (${p.note})` : ''}`)
        .join(' | ');

      return [
        student.absen,
        student.name,
        activeWeek.label,
        metrics.weeklyPaid,
        metrics.weeklyTargetAmount,
        metrics.weeklyDue,
        metrics.statusLabel,
        metrics.paymentCount,
        metrics.lastPaymentDate || '-',
        metrics.totalPaid,
        metrics.targetAmount,
        metrics.totalDue,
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
