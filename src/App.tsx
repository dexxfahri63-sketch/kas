import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import {
  clearSecurityLogsInFirestore,
  commitManualPaymentAddInFirestore,
  commitManualPaymentRemoveInFirestore,
  deleteSecurityLogInFirestore,
  deleteStudentInFirestore,
  deleteTransactionInFirestore,
  resetAllDataInFirestore,
  saveSecurityLogInFirestore,
  saveSettingsInFirestore,
  saveStudentInFirestore,
  saveTransactionInFirestore,
  subscribeKasData,
} from './data/firebaseRepository';
import { localKasRepository } from './data/storage';
import {
  AdminLoginAttemptLog,
  AdminPortalTarget,
  KasData,
  KasSettings,
  Student,
  Transaction,
  TransactionType,
} from './types/kas';
import { formatFriendlyFirestoreError } from './utils/firestoreErrors';
import { syncDocumentFavicon } from './utils/faviconSync';
import {
  buildCredentialFingerprint,
  isSafeImageDataOrUrl,
  resolveAdminPinCredential,
  resolveDevelopPinCredential,
} from './utils/securityLogLogic';
import { useLenisScroll } from './utils/useLenisScroll';
import {
  addManualStudentPayment,
  calculateDashboardSummary,
  generateStudentCsv,
  generateTransactionsCsv,
  getWeekRangeForDate,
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
import { DevelopDashboard } from './components/develop/DevelopDashboard';

const ADMIN_AUTH_SESSION_KEY = 'kaskelas_admin_authenticated_v1';
const DEVELOP_AUTH_SESSION_KEY = 'kaskelas_develop_authenticated_v1';
const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 jam

interface PortalSessionToken {
  exp: number;
  fp: string;
}

function readPortalSession(key: string): PortalSessionToken | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    if (raw === '1') {
      return { exp: Date.now() + SESSION_TTL_MS, fp: 'legacy' };
    }
    const parsed = JSON.parse(raw) as Partial<PortalSessionToken>;
    if (typeof parsed.exp === 'number' && parsed.exp > Date.now() && typeof parsed.fp === 'string') {
      return { exp: parsed.exp, fp: parsed.fp };
    }
    window.sessionStorage.removeItem(key);
    return null;
  } catch {
    return null;
  }
}

function writePortalSession(key: string, credential: string): void {
  try {
    const token: PortalSessionToken = {
      exp: Date.now() + SESSION_TTL_MS,
      fp: buildCredentialFingerprint(credential),
    };
    window.sessionStorage.setItem(key, JSON.stringify(token));
  } catch {
    // ignore
  }
}

type AppRoute = 'public' | 'admin' | 'develop';

function getCurrentRoute(): AppRoute {
  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  if (cleanPath === '/develop') return 'develop';
  if (cleanPath === '/admin') return 'admin';
  return 'public';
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
  const anchorScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() =>
    Boolean(readPortalSession(ADMIN_AUTH_SESSION_KEY))
  );

  const [isDevelopAuthenticated, setIsDevelopAuthenticated] = useState<boolean>(() =>
    Boolean(readPortalSession(DEVELOP_AUTH_SESSION_KEY))
  );

  const [activeRoute, setActiveRoute] = useState<AppRoute>(() => getCurrentRoute());
  const [loginTargetPortal, setLoginTargetPortal] = useState<AdminPortalTarget>(() =>
    getCurrentRoute() === 'develop' ? 'develop' : 'admin'
  );
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(() => {
    const initial = getCurrentRoute();
    return initial === 'admin' || initial === 'develop';
  });
  const [isPhotoFocusMode, setIsPhotoFocusMode] = useState<boolean>(false);
  const [weekOffset, setWeekOffset] = useState<number>(0);

  const selectedWeekRange = useMemo(() => getWeekRangeForDate(undefined, weekOffset), [weekOffset]);

  const showDevelopDashboard = activeRoute === 'develop' && isDevelopAuthenticated;
  const showAdminDashboard = activeRoute === 'admin' && isAdminAuthenticated;
  const isProtectedDashboardVisible = showAdminDashboard || showDevelopDashboard;
  const isPortalAuthGateVisible =
    (activeRoute === 'admin' && !isAdminAuthenticated) ||
    (activeRoute === 'develop' && !isDevelopAuthenticated);

  const hasWatermark =
    Boolean(data.settings.watermarkPhotoUrl?.trim()) && (data.settings.watermarkOpacity ?? 0) > 0;

  const isLoginModalVisible =
    isPortalAuthGateVisible ||
    (isLoginModalOpen &&
      !(loginTargetPortal === 'develop' ? isDevelopAuthenticated : isAdminAuthenticated));

  const isOverlayModalLocked =
    (!isProtectedDashboardVisible && !isPortalAuthGateVisible && isPhotoFocusMode) ||
    (isLoginModalVisible && activeRoute === 'public');

  const { scrollToTarget, scrollToTopImmediate } = useLenisScroll({
    refreshKey: `${activeRoute}-${isProtectedDashboardVisible}-${isPortalAuthGateVisible}-${hasWatermark}`,
    resetKey: `${activeRoute}-${isProtectedDashboardVisible}-${isPortalAuthGateVisible}`,
    locked: isOverlayModalLocked,
  });

  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  useEffect(() => {
    return syncDocumentFavicon(data.settings.departmentLogoUrl);
  }, [data.settings.departmentLogoUrl]);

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

  useEffect(() => {
    return () => {
      if (anchorScrollTimerRef.current) {
        clearTimeout(anchorScrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeKasData({
      onData: (cloudData) => {
        setData(cloudData);
        setFirestoreError(null);

        // Auto-expire or invalidate cached sessions if PIN credential rotated on server
        const adminSession = readPortalSession(ADMIN_AUTH_SESSION_KEY);
        if (adminSession) {
          const expectedAdminFp = buildCredentialFingerprint(
            resolveAdminPinCredential(cloudData.settings)
          );
          if (adminSession.fp !== 'legacy' && adminSession.fp !== expectedAdminFp) {
            try {
              window.sessionStorage.removeItem(ADMIN_AUTH_SESSION_KEY);
            } catch {
              // ignore
            }
            setIsAdminAuthenticated(false);
          }
        }

        const developSession = readPortalSession(DEVELOP_AUTH_SESSION_KEY);
        if (developSession) {
          const expectedDevFp = buildCredentialFingerprint(
            resolveDevelopPinCredential(cloudData.settings)
          );
          if (developSession.fp !== 'legacy' && developSession.fp !== expectedDevFp) {
            try {
              window.sessionStorage.removeItem(DEVELOP_AUTH_SESSION_KEY);
            } catch {
              // ignore
            }
            setIsDevelopAuthenticated(false);
          }
        }
      },
      onReady: () => {},
      onError: (err) => {
        setFirestoreError(formatFriendlyFirestoreError(err));
      },
    });
    return () => unsubscribe();
  }, []);

  // Open login gate automatically when entering /admin or /develop unauthenticated
  useEffect(() => {
    if (activeRoute === 'develop' && !isDevelopAuthenticated) {
      setLoginTargetPortal('develop');
      setIsLoginModalOpen(true);
    } else if (activeRoute === 'admin' && !isAdminAuthenticated) {
      setLoginTargetPortal('admin');
      setIsLoginModalOpen(true);
    }
  }, [activeRoute, isAdminAuthenticated, isDevelopAuthenticated]);

  // Listen for browser back/forward navigation on /, /admin, /develop
  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = getCurrentRoute();
      setActiveRoute(nextRoute);
      if (nextRoute !== 'public') {
        setIsPhotoFocusMode(false);
      }
      if (nextRoute === 'develop' && !isDevelopAuthenticated) {
        setLoginTargetPortal('develop');
        setIsLoginModalOpen(true);
      } else if (nextRoute === 'admin' && !isAdminAuthenticated) {
        setLoginTargetPortal('admin');
        setIsLoginModalOpen(true);
      } else if (nextRoute === 'public') {
        setIsLoginModalOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAdminAuthenticated, isDevelopAuthenticated]);

  const summary = useMemo(
    () =>
      calculateDashboardSummary(data.students, data.transactions, data.settings, selectedWeekRange),
    [data.students, data.transactions, data.settings, selectedWeekRange]
  );

  const navigateTo = useCallback(
    (path: '/' | '/admin' | '/develop') => {
      const nextRoute: AppRoute =
        path === '/develop' ? 'develop' : path === '/admin' ? 'admin' : 'public';
      setIsPhotoFocusMode(false);
      if (window.location.pathname !== path) {
        window.history.pushState({}, '', path);
      }
      if (nextRoute === 'public') {
        setIsLoginModalOpen(false);
      } else {
        setLoginTargetPortal(nextRoute);
        if (
          (nextRoute === 'admin' && !isAdminAuthenticated) ||
          (nextRoute === 'develop' && !isDevelopAuthenticated)
        ) {
          setIsLoginModalOpen(true);
        }
      }
      setActiveRoute(nextRoute);
      scrollToTopImmediate();
    },
    [isAdminAuthenticated, isDevelopAuthenticated, scrollToTopImmediate]
  );

  const handleSecretAdminTrigger = () => {
    navigateTo('/admin');
  };

  const handleLoginSuccess = () => {
    if (loginTargetPortal === 'develop') {
      const devCredential = resolveDevelopPinCredential(dataRef.current.settings);
      writePortalSession(DEVELOP_AUTH_SESSION_KEY, devCredential);
      setIsDevelopAuthenticated(true);
      setIsLoginModalOpen(false);
      navigateTo('/develop');
      return;
    }

    const adminCredential = resolveAdminPinCredential(dataRef.current.settings);
    writePortalSession(ADMIN_AUTH_SESSION_KEY, adminCredential);
    setIsAdminAuthenticated(true);
    setIsLoginModalOpen(false);
    navigateTo('/admin');
  };

  const handleCloseLoginModal = () => {
    setIsLoginModalOpen(false);
    if (
      (activeRoute === 'admin' && !isAdminAuthenticated) ||
      (activeRoute === 'develop' && !isDevelopAuthenticated)
    ) {
      navigateTo('/');
    }
  };

  const handleLogoutProtectedSession = () => {
    if (activeRoute === 'develop') {
      try {
        window.sessionStorage.removeItem(DEVELOP_AUTH_SESSION_KEY);
      } catch {
        // ignore
      }
      setIsDevelopAuthenticated(false);
    } else {
      try {
        window.sessionStorage.removeItem(ADMIN_AUTH_SESSION_KEY);
      } catch {
        // ignore
      }
      setIsAdminAuthenticated(false);
    }
    setIsLoginModalOpen(false);
    navigateTo('/');
  };

  const handleNavigateAdminFromDevelop = () => {
    if (isAdminAuthenticated) {
      navigateTo('/admin');
    } else {
      setLoginTargetPortal('admin');
      setIsLoginModalOpen(true);
    }
  };

  const handleFirestoreMutationError = useCallback((err: unknown) => {
    setFirestoreError(formatFriendlyFirestoreError(err));
  }, []);

  // Admin Mutations (optimistic state + real-time Firebase RTDB sync)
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

  const handleRecordSecurityAttempt = useCallback((log: AdminLoginAttemptLog) => {
    const existingLogs = dataRef.current.securityLogs || [];
    const exists = existingLogs.some((item) => item.id === log.id);
    const updatedLogs = exists
      ? existingLogs.map((item) => (item.id === log.id ? log : item))
      : [log, ...existingLogs];
    const next: KasData = {
      ...dataRef.current,
      securityLogs: updatedLogs.slice(0, 120),
    };
    setData(next);
    localKasRepository.save(next);

    saveSecurityLogInFirestore(log).catch((err) => {
      console.warn('Security log sync warning:', err);
    });
  }, []);

  const handleDeleteSecurityLog = (logId: string) => {
    const next: KasData = {
      ...dataRef.current,
      securityLogs: (dataRef.current.securityLogs || []).filter((item) => item.id !== logId),
    };
    setData(next);
    localKasRepository.save(next);

    deleteSecurityLogInFirestore(logId)
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  const handleClearSecurityLogs = () => {
    const next: KasData = {
      ...dataRef.current,
      securityLogs: [],
    };
    setData(next);
    localKasRepository.save(next);

    clearSecurityLogsInFirestore()
      .then(() => setFirestoreError(null))
      .catch(handleFirestoreMutationError);
  };

  // Exports
  const handleExportStudentsCsv = () => {
    const csv = generateStudentCsv(data.students, data.settings, selectedWeekRange);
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
    if (anchorScrollTimerRef.current) {
      clearTimeout(anchorScrollTimerRef.current);
    }
    anchorScrollTimerRef.current = setTimeout(() => scrollToTarget(target), 20);
  };

  const activeExpectedPin =
    loginTargetPortal === 'develop'
      ? resolveDevelopPinCredential(data.settings)
      : resolveAdminPinCredential(data.settings);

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
          activeRoute={activeRoute}
          isAdminView={isProtectedDashboardVisible}
          panelLabel={showDevelopDashboard ? 'Mode Develop' : 'Panel Admin'}
          onNavigatePublic={() => navigateTo('/')}
          onLogoutAdmin={handleLogoutProtectedSession}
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

          {showDevelopDashboard ? (
            <DevelopDashboard
              data={data}
              onSaveSettings={handleSaveSettings}
              onResetAllData={handleResetAllData}
              onDeleteSecurityLog={handleDeleteSecurityLog}
              onClearSecurityLogs={handleClearSecurityLogs}
              onNavigateAdmin={handleNavigateAdminFromDevelop}
            />
          ) : showAdminDashboard ? (
            <AdminDashboard
              data={data}
              summary={summary}
              weekRange={selectedWeekRange}
              weekOffset={weekOffset}
              onChangeWeekOffset={setWeekOffset}
              onAddStudentPayment={handleAddStudentPayment}
              onRemoveStudentPayment={handleRemoveStudentPayment}
              onAddStudent={handleAddStudent}
              onEditStudent={handleEditStudent}
              onDeleteStudent={handleDeleteStudent}
              onAddTransaction={handleAddTransaction}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          ) : isPortalAuthGateVisible ? (
            <AdminLoginModal
              variant="page"
              isOpen={true}
              targetPortal={activeRoute === 'develop' ? 'develop' : 'admin'}
              expectedPin={
                activeRoute === 'develop'
                  ? resolveDevelopPinCredential(data.settings)
                  : resolveAdminPinCredential(data.settings)
              }
              onRecordAttempt={handleRecordSecurityAttempt}
              onSuccess={handleLoginSuccess}
              onClose={handleCloseLoginModal}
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
                weekRange={selectedWeekRange}
                hasWatermark={hasWatermark}
              />

              <StudentRosterSection
                students={data.students}
                settings={data.settings}
                weekRange={selectedWeekRange}
                weekOffset={weekOffset}
                onChangeWeekOffset={setWeekOffset}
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

        {!isProtectedDashboardVisible && !isPortalAuthGateVisible && (
          <Footer
            settings={data.settings}
            hasWatermark={hasWatermark}
            onSecretDevelopTrigger={() => navigateTo('/develop')}
          />
        )}

        {/* Crisp Full-Class Gallery Lightbox (View-Only on Public Page) */}
        {!isProtectedDashboardVisible &&
          !isPortalAuthGateVisible &&
          isPhotoFocusMode &&
          isSafeImageDataOrUrl(data.settings.galleryPhotoUrl) && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Galeri Foto Sekelas ${data.settings.className}`}
              data-testid="photo-focus-modal"
              data-lenis-prevent
              onClick={() => setIsPhotoFocusMode(false)}
              className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/90 p-4 sm:p-8"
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

        {!isPortalAuthGateVisible && (
          <AdminLoginModal
            isOpen={isLoginModalVisible}
            targetPortal={loginTargetPortal}
            expectedPin={activeExpectedPin}
            onRecordAttempt={handleRecordSecurityAttempt}
            onSuccess={handleLoginSuccess}
            onClose={handleCloseLoginModal}
          />
        )}
      </div>
    </MotionConfig>
  );
}
