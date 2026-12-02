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
  getWeekContextBadge,
  getWeekRangeForDate,
  isDateInWeekRange,
  normalizeInstagramUrl,
  removeStudentPayment,
  resolveTargetKasAmount,
  resolveWeeklyTargetKasAmount,
} from './kasLogic';
import { classifyLuminance, computeAverageLuminance } from './imageLuminance';
import { formatFriendlyFirestoreError } from './firestoreErrors';
import { DEFAULT_FAVICON_PATH, resolveFaviconHref } from './faviconSync';
import { registerMultiTap } from './multiTapTrigger';
import { parseUserAgentDetails } from './deviceDetector';
import {
  buildGoogleMapsUrl,
  formatLocationSummary,
} from './locationDetector';
import {
  analyzeFrameLumaAndVariance,
  constantTimeEqual,
  filterSecurityLogs,
  getRemainingLockoutSeconds,
  getSecurityStatusLabel,
  hashPinSecret,
  isHashedPin,
  isSafeImageDataOrUrl,
  isSafeMapsUrl,
  recordFailedPinAttempt,
  resolveAdminPinCredential,
  resolveDevelopPin,
  summarizeSecurityLogs,
  verifyPinAgainstCredential,
} from './securityLogLogic';

const FIXTURE_KAS_DATA: KasData = {
  settings: {
    ...SEED_KAS_DATA.settings,
    targetAmount: 40000,
    weeklyTargetAmount: 0,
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
  securityLogs: [],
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
  const settings = { targetAmount: 40000, weeklyTargetAmount: 0 };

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

test('parseUserAgentDetails identifies Android phones, iPhones, desktops, and in-app browsers', () => {
  const samsung = parseUserAgentDetails({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    screen: '384x854',
    timezone: 'Asia/Jakarta',
    maxTouchPoints: 5,
  });
  assert.equal(samsung.deviceLabel, 'Samsung Galaxy (SM-A546E)');
  assert.equal(samsung.os, 'Android 14');
  assert.equal(samsung.browser, 'Chrome Mobile 131');
  assert.equal(samsung.isMobile, true);

  const clientHintsPhone = parseUserAgentDetails({
    userAgent:
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    uaModel: '23021RAA2Y',
    uaPlatform: 'Android',
    uaPlatformVersion: '14.0.0',
    maxTouchPoints: 5,
  });
  assert.equal(clientHintsPhone.deviceLabel, 'Xiaomi / Redmi (23021RAA2Y)');
  assert.equal(clientHintsPhone.isMobile, true);

  const iphoneWa = parseUserAgentDetails({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.10',
    maxTouchPoints: 5,
  });
  assert.equal(iphoneWa.deviceLabel, 'Apple iPhone');
  assert.equal(iphoneWa.os, 'iOS 17.5');
  assert.equal(iphoneWa.browser, 'WhatsApp In-App Browser');
  assert.equal(iphoneWa.isMobile, true);
});

test('securityLogLogic summarizes, filters, and validates Face ID images accurately', () => {
  const logs = [
    {
      id: 'sec-1',
      timestamp: '2026-12-01T08:00:00.000Z',
      status: 'pin_failed' as const,
      pinInput: '999999',
      pinMatched: false,
      googleAccount: { status: 'not_signed_in' as const, email: '', displayName: '' },
      deviceInfo: parseUserAgentDetails({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' }),
    },
    {
      id: 'sec-2',
      timestamp: '2026-12-01T08:05:00.000Z',
      status: 'login_success' as const,
      pinInput: '123456',
      pinMatched: true,
      googleAccount: { status: 'verified_google' as const, email: 'bendahara@gmail.com', displayName: 'Zahwa' },
      deviceInfo: parseUserAgentDetails({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A546E)' }),
      facePhotoDataUrl: 'data:image/jpeg;base64,AAAA',
    },
  ];

  const stats = summarizeSecurityLogs(logs);
  assert.equal(stats.totalAttempts, 2);
  assert.equal(stats.failedAttempts, 1);
  assert.equal(stats.successAttempts, 1);

  assert.equal(filterSecurityLogs(logs, 'failed').length, 1);
  assert.equal(filterSecurityLogs(logs, 'failed')[0].pinInput, '999999');
  assert.equal(filterSecurityLogs(logs, 'success')[0].id, 'sec-2');
  assert.equal(getSecurityStatusLabel('pin_failed'), 'PIN Salah / Tes Sandi');

  assert.equal(isSafeImageDataOrUrl('data:image/jpeg;base64,ABCD1234=='), true);
  assert.equal(isSafeImageDataOrUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageDataOrUrl('data:text/html;base64,PHNjcmlwdD4='), false);
});

test('frame luma/variance, location helpers, and develop PIN resolution work accurately', () => {
  // Covered pitch-black camera frame
  const blackFrame = new Uint8ClampedArray(64).fill(4);
  const blackStats = analyzeFrameLumaAndVariance(blackFrame);
  assert.equal(blackStats.meanLuminance < 14, true);

  // Uniform solid grey wall
  const flatWall = new Uint8ClampedArray(64);
  for (let i = 0; i < flatWall.length; i += 4) {
    flatWall[i] = 160;
    flatWall[i + 1] = 160;
    flatWall[i + 2] = 160;
    flatWall[i + 3] = 255;
  }
  const wallStats = analyzeFrameLumaAndVariance(flatWall);
  assert.equal(wallStats.stdDev < 6, true);

  // Location & Google Maps link validation
  const mapsUrl = buildGoogleMapsUrl(3.595196, 98.672223);
  assert.equal(mapsUrl, 'https://www.google.com/maps?q=3.595196,98.672223');
  assert.equal(isSafeMapsUrl(mapsUrl), true);
  assert.equal(isSafeMapsUrl('javascript:alert(1)'), false);

  assert.equal(
    formatLocationSummary({
      status: 'gps_captured',
      latitude: 3.595196,
      longitude: 98.672223,
      addressLabel: 'Medan Timur, Kota Medan',
      timezone: 'Asia/Jakarta',
      mapsUrl,
    }),
    'Medan Timur, Kota Medan'
  );

  // Develop PIN resolution & face_not_detected status
  assert.equal(resolveDevelopPin({ adminPin: '123456' }), '123456');
  assert.equal(resolveDevelopPin({ adminPin: '123456', developPin: 'dev999' }), 'dev999');
  assert.equal(getSecurityStatusLabel('face_not_detected'), 'Wajah Tidak Terdeteksi (Ditolak)');
});

test('security hardening: CSV export neutralizes spreadsheet formula injection', () => {
  const maliciousData: KasData = {
    ...FIXTURE_KAS_DATA,
    students: [
      {
        id: 'stu-sec',
        absen: 99,
        name: '=HYPERLINK("https://evil.example","Klik")',
        payments: [{ id: 'p-sec', date: '2026-12-01', amount: 10000, note: '+SUM(1,1)' }],
      },
    ],
    transactions: [
      {
        id: 'trx-sec',
        date: '2026-12-01',
        type: 'expense',
        category: '@ADMIN',
        description: '=cmd|"/C calc"!A0',
        amount: 5000,
      },
    ],
  };

  const studentCsv = generateStudentCsv(maliciousData.students, maliciousData.settings);
  assert.equal(studentCsv.includes("'=HYPERLINK"), true);
  assert.equal(studentCsv.includes('"=HYPERLINK'), false);

  const trxCsv = generateTransactionsCsv(maliciousData.transactions);
  assert.equal(trxCsv.includes("'@ADMIN"), true);
  assert.equal(trxCsv.includes("'=cmd"), true);
});

test('security hardening: Instagram URL & image URL validators block unsafe schemes and SVG XSS', () => {
  assert.equal(normalizeInstagramUrl('http://evil.com/phish'), 'https://instagram.com/fahrialzibbran');
  assert.equal(normalizeInstagramUrl('https://evil.com/@fake'), 'https://instagram.com/fahrialzibbran');
  assert.equal(
    normalizeInstagramUrl('https://www.instagram.com/fahrialzibbran/?next=https://evil.com'),
    'https://instagram.com/fahrialzibbran'
  );
  assert.equal(formatInstagramHandle('javascript:alert(1)'), '@javascriptalert1');

  assert.equal(isSafeImageDataOrUrl('https://example.com/logo.png'), true);
  assert.equal(isSafeImageDataOrUrl('/assets/images/class_gallery_default.jpg'), true);
  assert.equal(isSafeImageDataOrUrl('//evil.com/payload.png'), false);
  assert.equal(isSafeImageDataOrUrl('http://insecure.example/logo.png'), false);
  assert.equal(isSafeImageDataOrUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageDataOrUrl('https://user:pass@evil.com/x.png'), false);
});

test('security hardening: salted SHA-256 PIN hashing, constant-time verify, and brute-force lockout', async () => {
  const hashed = await hashPinSecret('246810');
  assert.equal(isHashedPin(hashed), true);
  assert.equal(hashed.includes('246810'), false);

  assert.equal(await verifyPinAgainstCredential('246810', hashed), true);
  assert.equal(await verifyPinAgainstCredential('123456', hashed), false);
  // Legacy plaintext compatibility
  assert.equal(await verifyPinAgainstCredential('123456', '123456'), true);
  assert.equal(constantTimeEqual('abc', 'abc'), true);
  assert.equal(constantTimeEqual('abc', 'abd'), false);
  assert.equal(
    resolveAdminPinCredential({ adminPin: '', adminPinHash: hashed }),
    hashed
  );

  // Brute-force progressive lockout after 5 wrong PIN tries
  let limit = { failedCount: 0, lockedUntilMs: 0 };
  const baseTime = 1_700_000_000_000;
  for (let i = 0; i < 4; i += 1) {
    limit = recordFailedPinAttempt(limit, baseTime);
    assert.equal(getRemainingLockoutSeconds(limit, baseTime), 0);
  }
  limit = recordFailedPinAttempt(limit, baseTime);
  assert.equal(getRemainingLockoutSeconds(limit, baseTime), 30);
  assert.equal(getRemainingLockoutSeconds(limit, baseTime + 31_000), 0);
});

test('weekly kas target filters paid/unpaid by active week and resets next week while preserving total target', () => {
  assert.equal(resolveWeeklyTargetKasAmount({ weeklyTargetAmount: 5000 }), 5000);
  assert.equal(resolveWeeklyTargetKasAmount({ weeklyTargetAmount: 0 }), 0);
  assert.equal(resolveWeeklyTargetKasAmount({ weeklyFee: 3000 }), 3000);
  assert.equal(resolveWeeklyTargetKasAmount({}), 5000);

  // Tuesday 2026-12-01 belongs to Monday 2026-11-30 .. Sunday 2026-12-06
  const week0 = getWeekRangeForDate('2026-12-01', 0);
  assert.equal(week0.startDate, '2026-11-30');
  assert.equal(week0.endDate, '2026-12-06');
  assert.equal(getWeekContextBadge(week0.weekOffset), 'Minggu Ini');

  // Next week (+1): Monday 2026-12-07 .. Sunday 2026-12-13
  const week1 = getWeekRangeForDate('2026-12-01', 1);
  assert.equal(week1.startDate, '2026-12-07');
  assert.equal(week1.endDate, '2026-12-13');
  assert.equal(getWeekContextBadge(week1.weekOffset), 'Minggu Depan');
  assert.equal(isDateInWeekRange('2026-12-02', week0), true);
  assert.equal(isDateInWeekRange('2026-12-02', week1), false);

  const weeklySettings = {
    ...SEED_KAS_DATA.settings,
    targetAmount: 156000,
    weeklyTargetAmount: 5000,
  };

  const students = [
    {
      id: 'stu-a',
      absen: 1,
      name: 'Siswa Lunas Minggu Ini',
      payments: [{ id: 'p1', date: '2026-12-02', amount: 5000, note: 'Minggu 1' }],
    },
    {
      id: 'stu-b',
      absen: 2,
      name: 'Siswa Sebagian Minggu Ini',
      payments: [{ id: 'p2', date: '2026-12-02', amount: 3000, note: 'Cicil' }],
    },
    {
      id: 'stu-c',
      absen: 3,
      name: 'Siswa Belum Minggu Ini',
      payments: [{ id: 'p3', date: '2026-11-25', amount: 10000, note: 'Minggu lalu' }],
    },
  ];

  // In week0 (30 Nov - 6 Des): stu-a is Lunas, stu-b is Sebagian, stu-c is Belum Bayar
  const mA0 = calculateStudentMetrics(students[0], weeklySettings, week0);
  assert.equal(mA0.weeklyPaid, 5000);
  assert.equal(mA0.weeklyDue, 0);
  assert.equal(mA0.status, 'lunas');
  assert.equal(mA0.totalPaid, 5000);
  assert.equal(mA0.totalDue, 151000);

  const mC0 = calculateStudentMetrics(students[2], weeklySettings, week0);
  assert.equal(mC0.weeklyPaid, 0);
  assert.equal(mC0.weeklyDue, 5000);
  assert.equal(mC0.status, 'belum');
  assert.equal(mC0.totalPaid, 10000); // Overall progress from previous week is preserved
  assert.equal(mC0.totalDue, 146000);

  const paidWeek0 = filterAndSortStudents(students, weeklySettings, '', 'paid', 'absen', week0);
  assert.equal(paidWeek0.length, 1);
  assert.equal(paidWeek0[0].id, 'stu-a');

  const unpaidWeek0 = filterAndSortStudents(students, weeklySettings, '', 'unpaid', 'absen', week0);
  assert.equal(unpaidWeek0.length, 2);

  // Next week (week1: 7 - 13 Des): everyone resets to unpaid (0 paid this week) while keeping totalPaid!
  const paidWeek1 = filterAndSortStudents(students, weeklySettings, '', 'paid', 'absen', week1);
  assert.equal(paidWeek1.length, 0);

  const unpaidWeek1 = filterAndSortStudents(students, weeklySettings, '', 'unpaid', 'absen', week1);
  assert.equal(unpaidWeek1.length, 3);

  const summary0 = calculateDashboardSummary(students, [], weeklySettings, week0);
  assert.equal(summary0.paidStudentsCount, 1);
  assert.equal(summary0.weeklyReceivables, 7000); // 0 + 2000 + 5000
});

test('resolveFaviconHref prioritizes safe departmentLogoUrl and falls back to default favicon', () => {
  assert.equal(resolveFaviconHref(undefined), DEFAULT_FAVICON_PATH);
  assert.equal(resolveFaviconHref('   '), DEFAULT_FAVICON_PATH);
  assert.equal(resolveFaviconHref('javascript:alert(1)'), DEFAULT_FAVICON_PATH);
  assert.equal(
    resolveFaviconHref('data:image/png;base64,iVBORw0KGgo='),
    'data:image/png;base64,iVBORw0KGgo='
  );
  assert.equal(
    resolveFaviconHref('https://example.com/logo-jurusan.png'),
    'https://example.com/logo-jurusan.png'
  );
});

test('registerMultiTap requires 5 rapid taps within window and resets after triggering', () => {
  let taps: number[] = [];
  for (let i = 1; i <= 4; i += 1) {
    const res = registerMultiTap(taps, i * 200, 5, 2500);
    assert.equal(res.triggered, false);
    taps = res.nextTimestamps;
  }
  assert.equal(taps.length, 4);

  const fifth = registerMultiTap(taps, 1000, 5, 2500);
  assert.equal(fifth.triggered, true);
  assert.equal(fifth.nextTimestamps.length, 0);

  // Expired taps outside 2500ms window do not trigger on 5th tap
  const expired = registerMultiTap([100, 200, 300, 400], 5000, 5, 2500);
  assert.equal(expired.triggered, false);
  assert.deepEqual(expired.nextTimestamps, [5000]);
});
