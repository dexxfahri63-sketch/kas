import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_KAS_DATA } from '../data/seedData';
import { KasData } from '../types/kas';
import {
  addManualStudentPayment,
  buildBalanceHistorySeries,
  calculateDashboardSummary,
  calculateStudentMetrics,
  filterAndSortStudents,
  filterTransactions,
  formatInstagramHandle,
  formatRupiah,
  generateStudentCsv,
  generateTransactionsCsv,
  normalizeInstagramUrl,
  removeStudentPayment,
  resolveTargetKasAmount,
} from './kasLogic';
import { classifyLuminance, computeAverageLuminance } from './imageLuminance';
import { formatFriendlyFirestoreError } from './firestoreErrors';

const FIXTURE_KAS_DATA: KasData = {
  settings: {
    ...SEED_KAS_DATA.settings,
    targetAmount: 40000,
  },
  students: [
    {
      id: 'stu-01',
      absen: 1,
      name: 'Ainiyah Faidah Azmi',
      payments: [
        { id: 'pay-01a', date: '2026-10-05', amount: 20000, note: 'Tahap 1' },
        { id: 'pay-01b', date: '2026-11-02', amount: 20000, note: 'Pelunasan' },
      ],
    },
    {
      id: 'stu-02',
      absen: 2,
      name: 'Ajeng Shalsya Febrianti',
      payments: [{ id: 'pay-02a', date: '2026-10-12', amount: 25000, note: 'Cicilan' }],
    },
    {
      id: 'stu-03',
      absen: 3,
      name: 'Anhar Prastyo',
      payments: [],
    },
  ],
  transactions: [
    {
      id: 'trx-i1',
      date: '2026-10-05',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Setoran Tahap 1',
      amount: 100000,
    },
    {
      id: 'trx-e1',
      date: '2026-10-08',
      type: 'expense',
      category: 'Alat Tulis',
      description: 'Beli Spidol & Penghapus',
      amount: 35000,
    },
    {
      id: 'trx-i2',
      date: '2026-11-02',
      type: 'income',
      category: 'Dana Kelas',
      description: 'Hadiah Lomba',
      amount: 50000,
    },
  ],
  updatedAt: '2026-12-01T00:00:00.000Z',
};

test('formatRupiah formats positive and negative IDR values cleanly', () => {
  assert.equal(formatRupiah(5000), 'Rp 5.000');
  assert.equal(formatRupiah(390000), 'Rp 390.000');
  assert.equal(formatRupiah(-15000), '-Rp 15.000');
  assert.equal(formatRupiah(0), 'Rp 0');
});

test('SEED_KAS_DATA contains 33 unique real class members with sequential absen', () => {
  assert.equal(SEED_KAS_DATA.students.length, 33);
  assert.equal(SEED_KAS_DATA.students[0].name, 'Ainiyah Faidah Azmi');
  assert.equal(SEED_KAS_DATA.students[32].name, 'Wardatul Zanna Lubis');

  const names = SEED_KAS_DATA.students.map((s) => s.name.toLowerCase());
  assert.equal(new Set(names).size, 33);
  assert.equal(
    names.filter((n) => n === 'muhammad arif raja damanik').length,
    1
  );
  SEED_KAS_DATA.students.forEach((student, idx) => {
    assert.equal(student.absen, idx + 1);
  });
});

test('resolveTargetKasAmount prefers manual targetAmount and falls back to legacy fields', () => {
  assert.equal(resolveTargetKasAmount({ targetAmount: 75000 }), 75000);
  assert.equal(resolveTargetKasAmount({ targetAmount: 0 }), 0);
  assert.equal(resolveTargetKasAmount({ weeklyFee: 3000, activeWeeks: 52 }), 156000);
  assert.equal(resolveTargetKasAmount({}), 40000);
});

test('calculateStudentMetrics computes manual payments, due, and status accurately', () => {
  const settings = { targetAmount: 40000 };

  const fullPaid = calculateStudentMetrics(FIXTURE_KAS_DATA.students[0], settings);
  assert.equal(fullPaid.totalPaid, 40000);
  assert.equal(fullPaid.targetAmount, 40000);
  assert.equal(fullPaid.totalDue, 0);
  assert.equal(fullPaid.status, 'lunas');
  assert.equal(fullPaid.lastPaymentDate, '2026-11-02');

  const partial = calculateStudentMetrics(FIXTURE_KAS_DATA.students[1], settings);
  assert.equal(partial.totalPaid, 25000);
  assert.equal(partial.totalDue, 15000);
  assert.equal(partial.status, 'sebagian');
  assert.equal(partial.statusLabel, 'Sebagian');

  const unpaid = calculateStudentMetrics(FIXTURE_KAS_DATA.students[2], settings);
  assert.equal(unpaid.status, 'belum');
  assert.equal(unpaid.totalDue, 40000);
  assert.equal(unpaid.lastPaymentDate, null);
});

test('dashboard summary reconciles income, expenses, and balance', () => {
  const summary = calculateDashboardSummary(
    FIXTURE_KAS_DATA.students,
    FIXTURE_KAS_DATA.transactions,
    FIXTURE_KAS_DATA.settings
  );

  assert.equal(summary.totalStudentsCount, 3);
  assert.equal(summary.paidStudentsCount, 1);
  assert.equal(summary.totalIncome, 150000);
  assert.equal(summary.totalExpense, 35000);
  assert.equal(summary.totalBalance, 115000);
  assert.equal(summary.paidPercentage, 33);

  const afterPurchase = calculateDashboardSummary(
    FIXTURE_KAS_DATA.students,
    [
      ...FIXTURE_KAS_DATA.transactions,
      {
        id: 'trx-exp-test',
        date: '2026-12-01',
        type: 'expense',
        category: 'Alat Tulis',
        description: 'Beli spidol dan penghapus',
        amount: 25000,
      },
    ],
    FIXTURE_KAS_DATA.settings
  );
  assert.equal(afterPurchase.totalExpense, 60000);
  assert.equal(afterPurchase.totalBalance, 90000);
});

test('buildBalanceHistorySeries produces accurate cumulative balance points', () => {
  const series = buildBalanceHistorySeries(FIXTURE_KAS_DATA.transactions);
  assert.equal(series.length, 3);
  assert.equal(series[0].balance, 100000);
  assert.equal(series[1].delta, -35000);
  assert.equal(series[1].balance, 65000);
  assert.equal(series[2].balance, 115000);
});

test('filterAndSortStudents supports search, status filter, and sort order', () => {
  const unpaidOnly = filterAndSortStudents(
    FIXTURE_KAS_DATA.students,
    FIXTURE_KAS_DATA.settings,
    '',
    'unpaid',
    'name'
  );
  assert.equal(unpaidOnly.length, 2);
  assert.equal(unpaidOnly[0].name, 'Ajeng Shalsya Febrianti');

  const searchResult = filterAndSortStudents(
    FIXTURE_KAS_DATA.students,
    FIXTURE_KAS_DATA.settings,
    'anhar',
    'all',
    'absen'
  );
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].absen, 3);

  const sortedByStatus = filterAndSortStudents(
    FIXTURE_KAS_DATA.students,
    FIXTURE_KAS_DATA.settings,
    '',
    'all',
    'status'
  );
  assert.equal(sortedByStatus[0].name, 'Anhar Prastyo');
});

test('addManualStudentPayment and removeStudentPayment sync balances and transactions', () => {
  const initialSummary = calculateDashboardSummary(
    FIXTURE_KAS_DATA.students,
    FIXTURE_KAS_DATA.transactions,
    FIXTURE_KAS_DATA.settings
  );

  const afterAdd = addManualStudentPayment(FIXTURE_KAS_DATA, 'stu-03', {
    amount: 12000,
    date: '2026-11-29',
    note: 'Setoran tunai',
  });

  const anharAfterAdd = afterAdd.students.find((s) => s.id === 'stu-03')!;
  assert.equal(anharAfterAdd.payments.length, 1);
  assert.equal(anharAfterAdd.payments[0].amount, 12000);

  const afterAddSummary = calculateDashboardSummary(
    afterAdd.students,
    afterAdd.transactions,
    afterAdd.settings
  );
  assert.equal(afterAddSummary.totalIncome, initialSummary.totalIncome + 12000);
  assert.equal(afterAddSummary.totalBalance, initialSummary.totalBalance + 12000);

  const afterRemove = removeStudentPayment(afterAdd, 'stu-03', anharAfterAdd.payments[0].id);
  const afterRemoveSummary = calculateDashboardSummary(
    afterRemove.students,
    afterRemove.transactions,
    afterRemove.settings
  );
  assert.equal(afterRemoveSummary.totalIncome, initialSummary.totalIncome);
  assert.equal(afterRemoveSummary.totalBalance, initialSummary.totalBalance);
});

test('Instagram URL and handle helpers normalize inputs', () => {
  assert.equal(normalizeInstagramUrl('@fahrialzibbran'), 'https://instagram.com/fahrialzibbran');
  assert.equal(normalizeInstagramUrl('fahrialzibbran'), 'https://instagram.com/fahrialzibbran');
  assert.equal(
    normalizeInstagramUrl('https://instagram.com/fahrialzibbran'),
    'https://instagram.com/fahrialzibbran'
  );
  assert.equal(formatInstagramHandle('https://instagram.com/fahrialzibbran'), '@fahrialzibbran');
});

test('CSV and transaction filters work cleanly', () => {
  const expenses = filterTransactions(FIXTURE_KAS_DATA.transactions, 'expense');
  assert.equal(expenses.length, 1);

  const studentCsv = generateStudentCsv(FIXTURE_KAS_DATA.students, FIXTURE_KAS_DATA.settings);
  assert.equal(studentCsv.includes('Rincian Riwayat Setoran'), true);
  assert.equal(studentCsv.includes('Ainiyah Faidah Azmi'), true);

  const trxCsv = generateTransactionsCsv(FIXTURE_KAS_DATA.transactions);
  assert.equal(trxCsv.includes('Tanggal,Jenis,Kategori,Keterangan,Nominal (Rp)'), true);
});

test('image luminance classifier picks dark text for bright photos and light text for dark photos', () => {
  const whitePixels = [250, 250, 250, 255, 240, 245, 255, 255];
  const darkPixels = [18, 24, 38, 255, 12, 16, 28, 255];

  const brightLuma = computeAverageLuminance(whitePixels);
  const darkLuma = computeAverageLuminance(darkPixels);

  assert.equal(classifyLuminance(brightLuma), 'on-light-photo');
  assert.equal(classifyLuminance(darkLuma), 'on-dark-photo');
});

test('formatFriendlyFirestoreError returns accurate Indonesian guidance for service/rule/offline states', () => {
  const serviceMsg = formatFriendlyFirestoreError(new Error('Permission denied on the service.'));
  assert.equal(serviceMsg.includes('belum aktif'), true);
  assert.equal(serviceMsg.includes('kass-84071'), true);

  const rtdbPermissionMsg = formatFriendlyFirestoreError(new Error('Permission denied'));
  assert.equal(rtdbPermissionMsg.includes('Realtime Database'), true);
  assert.equal(rtdbPermissionMsg.includes('Rules'), true);

  const rulesMsg = formatFriendlyFirestoreError(new Error('Missing or insufficient permissions.'));
  assert.equal(rulesMsg.includes('Security Rules'), true);

  const missingDbMsg = formatFriendlyFirestoreError(
    new Error('The database (default) does not exist for project kass-84071')
  );
  assert.equal(missingDbMsg.includes('belum dibuat'), true);

  const offlineMsg = formatFriendlyFirestoreError(
    new Error('Failed to get document because the client is offline.')
  );
  assert.equal(offlineMsg.includes('tidak tersedia'), true);
});
