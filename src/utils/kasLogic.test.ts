import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_KAS_DATA } from '../data/seedData';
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
} from './kasLogic';
import { classifyLuminance, computeAverageLuminance } from './imageLuminance';

test('formatRupiah formats positive and negative IDR values cleanly', () => {
  assert.equal(formatRupiah(5000), 'Rp 5.000');
  assert.equal(formatRupiah(390000), 'Rp 390.000');
  assert.equal(formatRupiah(-15000), '-Rp 15.000');
  assert.equal(formatRupiah(0), 'Rp 0');
});

test('calculateStudentMetrics computes manual payments, due, and status accurately', () => {
  const settings = { activeWeeks: 8, weeklyFee: 5000 }; // target = 40.000

  const fullPaid = calculateStudentMetrics(
    {
      id: '1',
      absen: 1,
      name: 'A',
      payments: [
        { id: 'p1', date: '2026-10-05', amount: 25000 },
        { id: 'p2', date: '2026-11-02', amount: 15000 },
      ],
    },
    settings
  );
  assert.equal(fullPaid.totalPaid, 40000);
  assert.equal(fullPaid.totalDue, 0);
  assert.equal(fullPaid.status, 'lunas');
  assert.equal(fullPaid.lastPaymentDate, '2026-11-02');

  const partial = calculateStudentMetrics(
    {
      id: '2',
      absen: 2,
      name: 'B',
      payments: [{ id: 'p3', date: '2026-10-12', amount: 17500 }],
    },
    settings
  );
  assert.equal(partial.totalPaid, 17500);
  assert.equal(partial.totalDue, 22500);
  assert.equal(partial.status, 'sebagian');
  assert.equal(partial.statusLabel, 'Sebagian');

  const unpaid = calculateStudentMetrics(
    { id: '3', absen: 3, name: 'C', payments: [] },
    settings
  );
  assert.equal(unpaid.status, 'belum');
  assert.equal(unpaid.totalDue, 40000);
  assert.equal(unpaid.lastPaymentDate, null);
});

test('seed data reconciles income, expenses, and balance', () => {
  const summary = calculateDashboardSummary(
    SEED_KAS_DATA.students,
    SEED_KAS_DATA.transactions,
    SEED_KAS_DATA.settings
  );

  assert.equal(summary.totalStudentsCount, 18);
  assert.equal(summary.paidStudentsCount, 8);
  assert.equal(summary.totalIncome, 675000);
  assert.equal(summary.totalExpense, 285000);
  assert.equal(summary.totalBalance, 390000);
  assert.equal(summary.paidPercentage, 44);
});

test('buildBalanceHistorySeries produces accurate cumulative balance points', () => {
  const series = buildBalanceHistorySeries(SEED_KAS_DATA.transactions);
  assert.equal(series.length, SEED_KAS_DATA.transactions.length);
  assert.equal(series[0].balance, 135000);
  assert.equal(series[1].delta, -35000);
  assert.equal(series[1].balance, 100000);
  assert.equal(series[series.length - 1].balance, 390000);
});

test('filterAndSortStudents supports search, status filter, and sort order', () => {
  const unpaidOnly = filterAndSortStudents(
    SEED_KAS_DATA.students,
    SEED_KAS_DATA.settings,
    '',
    'unpaid',
    'name'
  );
  assert.equal(unpaidOnly.length, 10);
  assert.equal(unpaidOnly[0].name, 'Alya Putri Ramadhani');

  const searchResult = filterAndSortStudents(
    SEED_KAS_DATA.students,
    SEED_KAS_DATA.settings,
    'joko',
    'all',
    'absen'
  );
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].absen, 11);

  const sortedByStatus = filterAndSortStudents(
    SEED_KAS_DATA.students,
    SEED_KAS_DATA.settings,
    '',
    'all',
    'status'
  );
  assert.equal(sortedByStatus[0].name, 'Joko Susilo');
});

test('addManualStudentPayment and removeStudentPayment sync balances and transactions', () => {
  const initialSummary = calculateDashboardSummary(
    SEED_KAS_DATA.students,
    SEED_KAS_DATA.transactions,
    SEED_KAS_DATA.settings
  );

  const afterAdd = addManualStudentPayment(SEED_KAS_DATA, 'stu-11', {
    amount: 12000,
    date: '2026-11-29',
    note: 'Pindahan buku kas',
  });

  const jokoAfterAdd = afterAdd.students.find((s) => s.id === 'stu-11')!;
  assert.equal(jokoAfterAdd.payments.length, 1);
  assert.equal(jokoAfterAdd.payments[0].amount, 12000);

  const afterAddSummary = calculateDashboardSummary(
    afterAdd.students,
    afterAdd.transactions,
    afterAdd.settings
  );
  assert.equal(afterAddSummary.totalIncome, initialSummary.totalIncome + 12000);
  assert.equal(afterAddSummary.totalBalance, initialSummary.totalBalance + 12000);

  // Remove the newly added payment -> returns cleanly to initial balance
  const afterRemove = removeStudentPayment(afterAdd, 'stu-11', jokoAfterAdd.payments[0].id);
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
  const expenses = filterTransactions(SEED_KAS_DATA.transactions, 'expense');
  assert.equal(expenses.length, 5);

  const studentCsv = generateStudentCsv(SEED_KAS_DATA.students, SEED_KAS_DATA.settings);
  assert.equal(studentCsv.includes('Rincian Riwayat Setoran'), true);
  assert.equal(studentCsv.includes('Aditya Pratama'), true);

  const trxCsv = generateTransactionsCsv(SEED_KAS_DATA.transactions);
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
