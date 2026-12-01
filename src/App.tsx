import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import {
  commitManualPaymentAddInFirestore,
  commitManualPaymentRemoveInFirestore,
  deleteStudentInFirestore,
  deleteTransactionInFirestore,
  resetAllDataInFirestore,
  saveSettingsInFirestore,
  saveStudentInFirestore,
  saveTransactionInFirestore,
  subscribeKasData,
} from './data/firebaseRepository';
import { localKasRepository } from './data/storage';
import {
  KasData,
  KasSettings,
  Student,
  Transaction,
  TransactionType,
} from './types/kas';
import { formatFriendlyFirestoreError } from './utils/firestoreErrors';
import { useLenisScroll } from './utils/useLenisScroll';
import {
  addManualStudentPayment,
  calculateDashboardSummary,
  generateStudentCsv,
  generateTransactionsCsv,
  removeStudentPayment,
} from './utils/kasLogic';
import { WatermarkBackground } from './components/WatermarkBackground';
import { Navbar } from './components/Navbar';
import { HeroHeader } from './components/HeroHeader';
import { FinancialOverviewSection } from './components/FinancialOverviewSection';
import { StudentRosterSection } from './components/StudentRosterSection';
import { TransactionHistorySection } from './components/TransactionHistorySection';
import { PrintReportFooter, PrintReportHeader } from './components/PrintReportHeader';
import { Footer } from './components/Footer';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminDashboard } from './components/admin/AdminDashboard';

const ADMIN_AUTH_SESSION_KEY = 'kaskelas_admin_authenticated_v1';

function isAdminPath(): boolean {
  return window.location.pathname.replace(/\/+$/, '') === '/admin';
}

function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [data, setData] = useState<KasData>(() => localKasRepository.load());
  const dataRef = useRef<KasData>(data);
  dataRef.current = data;

  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(ADMIN_AUTH_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [routeIsAdmin, setRouteIsAdmin] = useState<boolean>(() => isAdminPath());
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(() => isAdminPath());
  const [isPhotoFocusMode, setIsPhotoFocusMode] = useState<boolean>(false);

  const showAdminDashboard = routeIsAdmin && isAdminAuthenticated;
  const hasWatermark =
    Boolean(data.settings.watermarkPhotoUrl?.trim()) && (data.settings.watermarkOpacity ?? 0) > 0;

  const { scrollToTarget } = useLenisScroll(`${showAdminDashboard}-${hasWatermark}`);

  // Never turn tables/cards dark — keep light frosted glass so full-color watermark shines through
  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  // Exit Photo Focus Mode with Escape key
  useEffect(() => {
    if (!isPhotoFocusMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPhotoFocusMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPhotoFocusMode]);

  // Real-time synchronization with Firebase Firestore (kass-84071)
  useEffect(() => {
    const unsubscribe = subscribeKasData({
      onData: (cloudData) => {
        setData(cloudData);
        setFirestoreError(null);
      },
      onReady: () => {
        // Subscription ready
      },
      onError: (err) => {
        setFirestoreError(formatFriendlyFirestoreError(err));
      },
    });
    return () => unsubscribe();
  }, []);

  // Listen for browser back/forward navigation on /admin vs /
  useEffect(() => {
    const handlePopState = () => {
      const onAdminRoute = isAdminPath();
      setRouteIsAdmin(onAdminRoute);
      if (onAdminRoute) {
        setIsPhotoFocusMode(false);
      }
      if (onAdminRoute && !isAdminAuthenticated) {
        setIsLoginModalOpen(true);
      } else if (!onAdminRoute) {
        setIsLoginModalOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAdminAuthenticated]);

  const summary = useMemo(
    () => calculateDashboardSummary(data.students, data.transactions, data.settings),
    [data.students, data.transactions, data.settings]
  );

  const navigateTo = useCallback((path: '/' | '/admin') => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRouteIsAdmin(path === '/admin');
  }, []);

  const handleSecretAdminTrigger = () => {
    setIsPhotoFocusMode(false);
    if (isAdminAuthenticated) {
      navigateTo('/admin');
    } else {
      setIsLoginModalOpen(true);
    }
  };

  const handleAdminLoginSuccess = () => {
    try {
      window.sessionStorage.setItem(ADMIN_AUTH_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setIsAdminAuthenticated(true);
    setIsLoginModalOpen(false);
    navigateTo('/admin');
  };

  const handleCloseLoginModal = () => {
    setIsLoginModalOpen(false);
    if (routeIsAdmin && !isAdminAuthenticated) {
      navigateTo('/');
    }
  };

  const handleLogoutAdmin = () => {
    try {
      window.sessionStorage.removeItem(ADMIN_AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
    setIsAdminAuthenticated(false);
    setIsLoginModalOpen(false);
    navigateTo('/');
  };

  const handleFirestoreMutationError = useCallback((err: unknown) => {
    setFirestoreError(formatFriendlyFirestoreError(err));
  }, []);

  // Admin Mutations (optimistic state + real-time Firebase Firestore sync)
  const handleAddStudentPayment = (
    studentId: string,
    payload: { amount: number; date: string; note?: string }
  ) => {
    const prev = dataRef.current;
    const next = addManualStudentPayment(prev, studentId, payload);
    if (next === prev) return;

    setData(next);
    localKasRepository.save(next);

    const updatedStudent = next.students.find((s) => s.id === studentId);
    if (!updatedStudent) return;

    const prevTrxIds = new Set(prev.transactions.map((t) => t.id));
    const linkedTrx = next.transactions.find((t) => !prevTrxIds.has(t.id)) || null;

    commitManualPaymentAddInFirestore(updatedStudent, linkedTrx)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleRemoveStudentPayment = (studentId: string, paymentId: string) => {
    const prev = dataRef.current;
    const next = removeStudentPayment(prev, studentId, paymentId);
    if (next === prev) return;

    setData(next);
    localKasRepository.save(next);

    const updatedStudent = next.students.find((s) => s.id === studentId);
    if (!updatedStudent) return;

    const prevTrxIds = new Set(prev.transactions.map((t) => t.id));
    const nextTrxIds = new Set(next.transactions.map((t) => t.id));
    const removedTrx = prev.transactions.find((t) => !nextTrxIds.has(t.id)) || null;
    const adjustmentTrx = next.transactions.find((t) => !prevTrxIds.has(t.id)) || null;

    commitManualPaymentRemoveInFirestore(
      updatedStudent,
      removedTrx ? removedTrx.id : null,
      adjustmentTrx
    )
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleAddStudent = (payload: { absen: number; name: string }) => {
    const newStudent: Student = {
      id: `stu-${Date.now()}`,
      absen: payload.absen,
      name: payload.name,
      payments: [],
    };
    const next: KasData = {
      ...dataRef.current,
      students: [...dataRef.current.students, newStudent].sort((a, b) => a.absen - b.absen),
      updatedAt: new Date().toISOString(),
    };
    setData(next);
    localKasRepository.save(next);

    saveStudentInFirestore(newStudent)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleEditStudent = (studentId: string, payload: { absen: number; name: string }) => {
    const existing = dataRef.current.students.find((s) => s.id === studentId);
    if (!existing) return;
    const updatedStudent: Student = {
      ...existing,
      absen: payload.absen,
      name: payload.name,
    };
    const next: KasData = {
      ...dataRef.current,
      students: dataRef.current.students
        .map((s) => (s.id === studentId ? updatedStudent : s))
        .sort((a, b) => a.absen - b.absen),
      updatedAt: new Date().toISOString(),
    };
    setData(next);
    localKasRepository.save(next);

    saveStudentInFirestore(updatedStudent)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleDeleteStudent = (studentId: string) => {
    const next: KasData = {
      ...dataRef.current,
      students: dataRef.current.students.filter((s) => s.id !== studentId),
      updatedAt: new Date().toISOString(),
    };
    setData(next);
    localKasRepository.save(next);

    deleteStudentInFirestore(studentId)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleAddTransaction = (payload: {
    date: string;
    type: TransactionType;
    category: string;
    description: string;
    amount: number;
  }) => {
    const newTrx: Transaction = {
      id: `trx-${Date.now()}`,
      ...payload,
    };
    const next: KasData = {
      ...dataRef.current,
      transactions: [newTrx, ...dataRef.current.transactions],
      updatedAt: new Date().toISOString(),
    };
    setData(next);
    localKasRepository.save(next);

    saveTransactionInFirestore(newTrx)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleEditTransaction = (
    id: string,
    payload: {
      date: string;
      type: TransactionType;
      category: string;
      description: string;
      amount: number;
    }
  ) => {
    const existing = dataRef.current.transactions.find((t) => t.id === id);
    if (!existing) return;
    const updatedTrx: Transaction = { ...existing, ...payload };
    const next: KasData = {
      ...dataRef.current,
      transactions: dataRef.current.transactions.map((t) => (t.id === id ? updatedTrx : t)),
      updatedAt: new Date().toISOString(),
    };
    setData(next);
    localKasRepository.save(next);

    saveTransactionInFirestore(updatedTrx)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleDeleteTransaction = (id: string) => {
    const next: KasData = {
      ...dataRef.current,
      transactions: dataRef.current.transactions.filter((t) => t.id !== id),
      updatedAt: new Date().toISOString(),
    };
    setData(next);
    localKasRepository.save(next);

    deleteTransactionInFirestore(id)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleSaveSettings = (nextSettings: KasSettings) => {
    const updatedAt = new Date().toISOString();
    const next: KasData = {
      ...dataRef.current,
      settings: nextSettings,
      updatedAt,
    };
    setData(next);
    localKasRepository.save(next);

    saveSettingsInFirestore(nextSettings, updatedAt)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleResetAllData = () => {
    const freshLocal = localKasRepository.reset();
    setData(freshLocal);

    resetAllDataInFirestore()
      .then((cloudFresh) => {
        setData(cloudFresh);
        setFirestoreError(null);
      })
      .catch(handleFirestoreMutationError);
  };

  // Exports
  const handleExportStudentsCsv = () => {
    const csv = generateStudentCsv(data.students, data.settings);
    const slug = data.settings.className.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadCsvFile(`rekap-siswa-${slug}.csv`, csv);
  };

  const handleExportTransactionsCsv = () => {
    const csv = generateTransactionsCsv(data.transactions);
    const slug = data.settings.className.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadCsvFile(`riwayat-kas-${slug}.csv`, csv);
  };

  const handlePrintReport = () => {
    window.print();
  };

  const handleAnchorNavigate = (target: string) => {
    setIsPhotoFocusMode(false);
    setTimeout(() => scrollToTarget(target), 20);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative min-h-screen flex flex-col text-slate-900 ${
          hasWatermark ? 'bg-transparent' : 'bg-[#F5F7F6]'
        }`}
      >
        <WatermarkBackground
          photoUrl={data.settings.watermarkPhotoUrl}
          opacityPercent={data.settings.watermarkOpacity ?? 0}
          classNameLabel={data.settings.className}
        />

        <Navbar
          isAdminView={showAdminDashboard}
          onNavigatePublic={() => {
            setIsPhotoFocusMode(false);
            navigateTo('/');
          }}
          onLogoutAdmin={handleLogoutAdmin}
          onSecretAdminTrigger={handleSecretAdminTrigger}
          onAnchorNavigate={handleAnchorNavigate}
          settings={data.settings}
          hasWatermark={hasWatermark}
        />

        <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {firestoreError && (
            <div
              role="alert"
              data-testid="firestore-error-banner"
              className="no-print mb-5 flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-white/95 px-4 py-3 text-xs text-red-700 shadow-xs backdrop-blur-md"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <p className="font-medium leading-relaxed">{firestoreError}</p>
              </div>
              <button
                type="button"
                onClick={() => setFirestoreError(null)}
                aria-label="Tutup peringatan sinkronisasi"
                className="shrink-0 rounded-lg p-1 text-red-500 hover:bg-red-50 hover:text-red-700 transition-colors"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {showAdminDashboard ? (
            <AdminDashboard
              data={data}
              summary={summary}
              onAddStudentPayment={handleAddStudentPayment}
              onRemoveStudentPayment={handleRemoveStudentPayment}
              onAddStudent={handleAddStudent}
              onEditStudent={handleEditStudent}
              onDeleteStudent={handleDeleteStudent}
              onAddTransaction={handleAddTransaction}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onSaveSettings={handleSaveSettings}
              onResetAllData={handleResetAllData}
            />
          ) : (
            <div data-testid="public-content-wrapper" className="space-y-8 sm:space-y-10">
              <PrintReportHeader settings={data.settings} />

              <HeroHeader
                settings={data.settings}
                hasWatermark={hasWatermark}
                onExportStudentsCsv={handleExportStudentsCsv}
                onExportTransactionsCsv={handleExportTransactionsCsv}
                onPrintReport={handlePrintReport}
                onTogglePhotoFocus={() => setIsPhotoFocusMode(true)}
              />

              <FinancialOverviewSection
                summary={summary}
                transactions={data.transactions}
                hasWatermark={hasWatermark}
              />

              <StudentRosterSection
                students={data.students}
                settings={data.settings}
                hasWatermark={hasWatermark}
              />

              <TransactionHistorySection
                transactions={data.transactions}
                hasWatermark={hasWatermark}
              />

              <PrintReportFooter treasurerName={data.settings.treasurerName} />
            </div>
          )}
        </main>

        {!showAdminDashboard && (
          <Footer settings={data.settings} hasWatermark={hasWatermark} />
        )}

        {/* Crisp Full-Class Gallery Lightbox (View-Only on Public Page) */}
        {!showAdminDashboard && isPhotoFocusMode && data.settings.galleryPhotoUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Galeri Foto Sekelas ${data.settings.className}`}
            data-testid="photo-focus-modal"
            onClick={() => setIsPhotoFocusMode(false)}
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white p-2 shadow-2xl sm:p-3"
            >
              <div className="flex items-center justify-between gap-3 px-2 pb-2.5 pt-1">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-emerald-700">Galeri Foto Kelas</p>
                  <p className="truncate text-sm font-bold text-slate-900">
                    {data.settings.className} · {data.settings.departmentName} · {data.settings.schoolName}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="exit-photo-focus"
                  onClick={() => setIsPhotoFocusMode(false)}
                  aria-label="Tutup galeri foto penuh"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors min-h-[38px]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tutup</span>
                </button>
              </div>
              <div className="overflow-hidden rounded-xl bg-slate-100">
                <img
                  src={data.settings.galleryPhotoUrl}
                  alt={`Foto Sekelas ${data.settings.className}`}
                  referrerPolicy="no-referrer"
                  className="max-h-[78vh] w-full object-contain"
                />
              </div>
            </div>
          </div>
        )}

        <AdminLoginModal
          isOpen={isLoginModalOpen && !isAdminAuthenticated}
          expectedPin={data.settings.adminPin}
          onSuccess={handleAdminLoginSuccess}
          onClose={handleCloseLoginModal}
        />
      </div>
    </MotionConfig>
  );
}
