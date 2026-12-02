import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Terminal,
  UserCheck,
  X,
} from 'lucide-react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth } from '../firebase';
import {
  AdminLoginAttemptLog,
  AdminPortalTarget,
  AdminSecurityDeviceInfo,
  AdminSecurityGoogleInfo,
  AdminSecurityLocationInfo,
} from '../types/kas';
import { collectClientDeviceInfo } from '../utils/deviceDetector';
import {
  detectHumanFaceInVideo,
  ensureFaceModelsLoaded,
  renderVideoToVerificationCanvas,
  verifyHumanFaceInCanvas,
} from '../utils/faceVerification';
import { collectClientLocationInfo, formatLocationSummary } from '../utils/locationDetector';
import {
  PinRateLimitState,
  getRateLimitStorageKey,
  getRemainingLockoutSeconds,
  recordFailedPinAttempt,
  verifyPinAgainstCredential,
} from '../utils/securityLogLogic';

interface AdminLoginModalProps {
  isOpen: boolean;
  targetPortal: AdminPortalTarget;
  expectedPin: string;
  variant?: 'modal' | 'page';
  onRecordAttempt: (log: AdminLoginAttemptLog) => void;
  onSuccess: () => void;
  onClose: () => void;
}

type LoginStep = 'pin' | 'face';

function loadRateLimitState(portal: AdminPortalTarget): PinRateLimitState {
  try {
    const raw = window.sessionStorage.getItem(getRateLimitStorageKey(portal));
    if (!raw) return { failedCount: 0, lockedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<PinRateLimitState>;
    return {
      failedCount: typeof parsed.failedCount === 'number' ? Math.max(0, parsed.failedCount) : 0,
      lockedUntilMs: typeof parsed.lockedUntilMs === 'number' ? Math.max(0, parsed.lockedUntilMs) : 0,
    };
  } catch {
    return { failedCount: 0, lockedUntilMs: 0 };
  }
}

function saveRateLimitState(portal: AdminPortalTarget, state: PinRateLimitState): void {
  try {
    if (state.failedCount === 0 && state.lockedUntilMs === 0) {
      window.sessionStorage.removeItem(getRateLimitStorageKey(portal));
    } else {
      window.sessionStorage.setItem(getRateLimitStorageKey(portal), JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

function extractGoogleAccountInfo(user: User | null): AdminSecurityGoogleInfo {
  if (!user) {
    return {
      status: 'not_signed_in',
      email: '',
      displayName: '',
    };
  }
  return {
    status: 'verified_google',
    email: user.email || '',
    displayName: user.displayName || user.email || 'Pengguna Google',
    uid: user.uid,
    ...(user.photoURL ? { photoUrl: user.photoURL } : {}),
  };
}

function formatGoogleSignInError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Jendela masuk Google ditutup sebelum selesai.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup Google diblokir browser. Izinkan popup atau lanjutkan masukkan PIN.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Login Google belum diaktifkan di Firebase Console (Authentication > Sign-in method).';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Domain pratinjau ini belum ditambahkan ke Authorized Domains di Firebase Auth.';
  }
  return 'Gagal menghubungkan akun Google saat ini. Anda tetap bisa lanjut dengan PIN & Face ID.';
}

function formatCameraErrorMessage(err: unknown): string {
  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name?: unknown }).name)
      : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Izin kamera ditolak. Foto wajah Face ID wajib diambil untuk masuk.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Kamera tidak ditemukan pada perangkat ini. Perangkat berkamera wajib digunakan untuk Face ID.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.';
  }
  return 'Tidak dapat mengakses kamera. Pastikan izin kamera aktif untuk melanjutkan Face ID.';
}

async function waitForVideoFirstFrame(video: HTMLVideoElement, maxWaitMs = 1200): Promise<boolean> {
  if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
    return true;
  }
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    await new Promise((resolve) => setTimeout(resolve, 90));
    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      return true;
    }
  }
  return video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
}

export function AdminLoginModal({
  isOpen,
  targetPortal,
  expectedPin,
  variant = 'modal',
  onRecordAttempt,
  onSuccess,
  onClose,
}: AdminLoginModalProps) {
  const [step, setStep] = useState<LoginStep>('pin');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [isSubmittingPin, setIsSubmittingPin] = useState(false);
  const [rateLimit, setRateLimit] = useState<PinRateLimitState>(() =>
    loadRateLimitState(targetPortal)
  );
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(() =>
    getRemainingLockoutSeconds(loadRateLimitState(targetPortal))
  );

  const [googleUser, setGoogleUser] = useState<User | null>(() => auth.currentUser);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const [googleNotice, setGoogleNotice] = useState('');

  const [activeAttemptId, setActiveAttemptId] = useState<string>('');
  const [detectedDevice, setDetectedDevice] = useState<AdminSecurityDeviceInfo | null>(null);
  const [detectedLocation, setDetectedLocation] = useState<AdminSecurityLocationInfo | null>(null);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);

  const [cameraStatus, setCameraStatus] = useState<'idle' | 'starting' | 'ready' | 'error'>('idle');
  const [cameraError, setCameraError] = useState('');
  const [faceRejectionError, setFaceRejectionError] = useState('');
  const [liveFaceDetected, setLiveFaceDetected] = useState<{
    detected: boolean;
    confidence: number;
  }>({ detected: false, confidence: 0 });
  const [modelsReady, setModelsReady] = useState(false);
  const [isCapturingFace, setIsCapturingFace] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const cameraSessionTokenRef = useRef(0);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locationRef = useRef<AdminSecurityLocationInfo | null>(null);
  const locationPromiseRef = useRef<Promise<AdminSecurityLocationInfo> | null>(null);
  const activeAttemptRef = useRef<{
    id: string;
    deviceInfo: AdminSecurityDeviceInfo;
    googleAccount: AdminSecurityGoogleInfo;
  } | null>(null);

  const isDevelopPortal = targetPortal === 'develop';

  const stopCameraStream = useCallback(() => {
    cameraSessionTokenRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const refreshLocation = useCallback(async (force = false) => {
    if (!force && locationPromiseRef.current) {
      return locationPromiseRef.current;
    }
    setIsFetchingLocation(true);
    const promise = collectClientLocationInfo()
      .then((loc) => {
        locationRef.current = loc;
        setDetectedLocation(loc);
        return loc;
      })
      .finally(() => {
        locationPromiseRef.current = null;
        setIsFetchingLocation(false);
      });
    locationPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setGoogleUser(user);
    });
    return () => unsub();
  }, []);

  // Countdown tick while rate-limited
  useEffect(() => {
    const remaining = getRemainingLockoutSeconds(rateLimit);
    setLockoutSeconds(remaining);
    if (remaining <= 0) return;

    const interval = setInterval(() => {
      const nextRemaining = getRemainingLockoutSeconds(rateLimit);
      setLockoutSeconds(nextRemaining);
      if (nextRemaining <= 0) {
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimit]);

  useEffect(() => {
    if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }

    if (isOpen) {
      const loadedRate = loadRateLimitState(targetPortal);
      setRateLimit(loadedRate);
      setLockoutSeconds(getRemainingLockoutSeconds(loadedRate));
      setStep('pin');
      setPin('');
      setShowPin(false);
      setError('');
      setGoogleNotice('');
      setCameraStatus('idle');
      setCameraError('');
      setFaceRejectionError('');
      setLiveFaceDetected({ detected: false, confidence: 0 });
      setActiveAttemptId('');
      activeAttemptRef.current = null;
      locationRef.current = null;
      locationPromiseRef.current = null;
      setDetectedLocation(null);
      collectClientDeviceInfo().then(setDetectedDevice).catch(() => {});
      // Preload Face ID AI models and GPS location immediately on Step 1
      ensureFaceModelsLoaded()
        .then(() => setModelsReady(true))
        .catch(() => {});
      refreshLocation().catch(() => {});
      focusTimerRef.current = setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      stopCameraStream();
    }

    return () => {
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, [isOpen, targetPortal, stopCameraStream, refreshLocation]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // Allow Escape key to dismiss login modal cleanly unless actively verifying face
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isCapturingFace) {
        stopCameraStream();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isCapturingFace, stopCameraStream, onClose]);

  const startFaceCamera = useCallback(async () => {
    stopCameraStream();
    const mySessionToken = ++cameraSessionTokenRef.current;

    setCameraError('');
    setFaceRejectionError('');
    setLiveFaceDetected({ detected: false, confidence: 0 });
    setCameraStatus('starting');

    ensureFaceModelsLoaded()
      .then(() => setModelsReady(true))
      .catch(() => setModelsReady(false));

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg = 'Browser ini tidak mendukung akses kamera untuk verifikasi Face ID.';
      setCameraStatus('error');
      setCameraError(msg);
      if (activeAttemptRef.current) {
        onRecordAttempt({
          id: activeAttemptRef.current.id,
          timestamp: new Date().toISOString(),
          targetPortal,
          status: 'face_denied',
          pinInput: '•••••• (Terverifikasi)',
          pinMatched: true,
          googleAccount: activeAttemptRef.current.googleAccount,
          deviceInfo: activeAttemptRef.current.deviceInfo,
          ...(locationRef.current ? { locationInfo: locationRef.current } : {}),
          note: msg,
        });
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      // Prevent orphaned camera LED if modal closed or step changed before permission resolved
      if (!isOpenRef.current || cameraSessionTokenRef.current !== mySessionToken) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await Promise.race([
          videoRef.current.play().catch(() => {}),
          new Promise<void>((resolve) => setTimeout(resolve, 450)),
        ]);
      }

      if (!isOpenRef.current || cameraSessionTokenRef.current !== mySessionToken) {
        stopCameraStream();
        return;
      }

      setCameraStatus('ready');
    } catch (err) {
      if (!isOpenRef.current || cameraSessionTokenRef.current !== mySessionToken) {
        return;
      }
      const msg = formatCameraErrorMessage(err);
      setCameraStatus('error');
      setCameraError(msg);
      if (activeAttemptRef.current) {
        onRecordAttempt({
          id: activeAttemptRef.current.id,
          timestamp: new Date().toISOString(),
          targetPortal,
          status: 'face_denied',
          pinInput: '•••••• (Terverifikasi)',
          pinMatched: true,
          googleAccount: activeAttemptRef.current.googleAccount,
          deviceInfo: activeAttemptRef.current.deviceInfo,
          ...(locationRef.current ? { locationInfo: locationRef.current } : {}),
          note: msg,
        });
      }
    }
  }, [onRecordAttempt, stopCameraStream, targetPortal]);

  // Trigger camera + ensure GPS location is captured upon entering Face ID step
  useEffect(() => {
    if (isOpen && step === 'face') {
      startFaceCamera();
      if (!locationRef.current) {
        refreshLocation().catch(() => {});
      }
    } else {
      stopCameraStream();
    }
  }, [isOpen, step, startFaceCamera, refreshLocation, stopCameraStream]);

  // Sequential live face preview check without queuing CPU work
  useEffect(() => {
    if (!isOpen || step !== 'face' || cameraStatus !== 'ready') return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const runLoop = async () => {
      if (cancelled) return;
      if (videoRef.current) {
        try {
          const res = await detectHumanFaceInVideo(videoRef.current);
          if (!cancelled) {
            setLiveFaceDetected({ detected: res.detected, confidence: res.confidence });
          }
        } catch {
          // Ignore transient frame errors
        }
      }
      if (!cancelled) {
        timer = setTimeout(runLoop, 650);
      }
    };

    timer = setTimeout(runLoop, 150);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isOpen, step, cameraStatus]);

  if (!isOpen) return null;

  const handleConnectGoogle = async () => {
    setGoogleNotice('');
    setIsGoogleBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      setGoogleUser(result.user);
    } catch (err) {
      setGoogleNotice(formatGoogleSignInError(err));
    } finally {
      setIsGoogleBusy(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    setGoogleNotice('');
    setIsGoogleBusy(true);
    try {
      await signOut(auth);
      setGoogleUser(null);
    } catch {
      // ignore
    } finally {
      setIsGoogleBusy(false);
    }
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const remainingNow = getRemainingLockoutSeconds(rateLimit);
    if (remainingNow > 0) {
      setLockoutSeconds(remainingNow);
      setError(`Terlalu banyak percobaan PIN salah. Tunggu ${remainingNow} detik sebelum mencoba lagi.`);
      return;
    }

    const enteredPin = pin.trim();
    if (!enteredPin) {
      setError(`Masukkan PIN ${isDevelopPortal ? 'developer' : 'admin'} terlebih dahulu.`);
      return;
    }

    setIsSubmittingPin(true);
    setError('');

    try {
      const deviceInfo = await collectClientDeviceInfo();
      setDetectedDevice(deviceInfo);
      const googleAccount = extractGoogleAccountInfo(auth.currentUser || googleUser);
      const attemptId = `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isPinMatch = await verifyPinAgainstCredential(enteredPin, expectedPin);

      if (!isPinMatch) {
        const nextLimit = recordFailedPinAttempt(rateLimit);
        setRateLimit(nextLimit);
        saveRateLimitState(targetPortal, nextLimit);
        const newLockSeconds = getRemainingLockoutSeconds(nextLimit);
        setLockoutSeconds(newLockSeconds);

        onRecordAttempt({
          id: attemptId,
          timestamp: new Date().toISOString(),
          targetPortal,
          status: 'pin_failed',
          pinInput: enteredPin.slice(0, 32),
          pinMatched: false,
          googleAccount,
          deviceInfo,
          ...(locationRef.current ? { locationInfo: locationRef.current } : {}),
          note:
            newLockSeconds > 0
              ? `Percobaan PIN ${isDevelopPortal ? '/develop' : '/admin'} gagal berulang (dikunci ${newLockSeconds}d)`
              : `Percobaan PIN ${isDevelopPortal ? '/develop' : '/admin'} tidak sesuai`,
        });

        setError(
          newLockSeconds > 0
            ? `Terlalu banyak percobaan PIN salah! Akses dikunci sementara selama ${newLockSeconds} detik dan tercatat di log keamanan.`
            : 'PIN tidak sesuai. Percobaan masuk ini telah tercatat di log keamanan.'
        );
        return;
      }

      // Reset brute-force lockout upon valid PIN
      const clearedLimit: PinRateLimitState = { failedCount: 0, lockedUntilMs: 0 };
      setRateLimit(clearedLimit);
      setLockoutSeconds(0);
      saveRateLimitState(targetPortal, clearedLimit);

      const pendingLog: AdminLoginAttemptLog = {
        id: attemptId,
        timestamp: new Date().toISOString(),
        targetPortal,
        status: 'pin_passed_pending_face',
        pinInput: '•••••• (Terverifikasi)',
        pinMatched: true,
        googleAccount,
        deviceInfo,
        ...(locationRef.current ? { locationInfo: locationRef.current } : {}),
        note: 'PIN cocok, menunggu verifikasi wajah asli (Face ID)',
      };

      activeAttemptRef.current = {
        id: attemptId,
        deviceInfo,
        googleAccount,
      };
      setActiveAttemptId(attemptId);
      onRecordAttempt(pendingLog);
      setStep('face');
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleCaptureFaceAndLogin = async () => {
    if (!videoRef.current || cameraStatus !== 'ready') {
      setFaceRejectionError('Kamera belum siap. Aktifkan kamera terlebih dahulu.');
      return;
    }

    setIsCapturingFace(true);
    setFaceRejectionError('');
    try {
      const hasFirstFrame = await waitForVideoFirstFrame(videoRef.current, 1200);
      if (!hasFirstFrame) {
        setFaceRejectionError(
          'Kamera sedang menyiapkan frame video pertama. Tunggu 1 detik lalu tekan Ambil Foto lagi.'
        );
        return;
      }

      const verificationCanvas = renderVideoToVerificationCanvas(videoRef.current, 360);
      const facePhotoDataUrl = verificationCanvas.toDataURL('image/jpeg', 0.72);
      const faceResult = await verifyHumanFaceInCanvas(verificationCanvas);

      const deviceInfo =
        activeAttemptRef.current?.deviceInfo ||
        detectedDevice ||
        (await collectClientDeviceInfo());
      const googleAccount = extractGoogleAccountInfo(auth.currentUser || googleUser);
      let latestLocation = locationRef.current;
      if (!latestLocation && faceResult.detected) {
        latestLocation = await Promise.race([
          refreshLocation().catch(() => null),
          new Promise<AdminSecurityLocationInfo | null>((resolve) =>
            setTimeout(() => resolve(locationRef.current), 900)
          ),
        ]);
      }
      const logId =
        activeAttemptId ||
        activeAttemptRef.current?.id ||
        `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (!faceResult.detected) {
        const rejectReason =
          faceResult.reason ||
          'Wajah tidak terdeteksi oleh kamera. Akses ditolak — arahkan wajah asli Anda ke kamera.';

        onRecordAttempt({
          id: logId,
          timestamp: new Date().toISOString(),
          targetPortal,
          status: 'face_not_detected',
          pinInput: '•••••• (Terverifikasi)',
          pinMatched: true,
          googleAccount,
          deviceInfo,
          ...(latestLocation ? { locationInfo: latestLocation } : {}),
          facePhotoDataUrl,
          faceConfidence: faceResult.confidence,
          note: rejectReason,
        });

        setFaceRejectionError(rejectReason);
        return;
      }

      onRecordAttempt({
        id: logId,
        timestamp: new Date().toISOString(),
        targetPortal,
        status: 'login_success',
        pinInput: '•••••• (Terverifikasi)',
        pinMatched: true,
        googleAccount,
        deviceInfo,
        ...(latestLocation ? { locationInfo: latestLocation } : {}),
        facePhotoDataUrl,
        faceConfidence: faceResult.confidence,
        note: `Terverifikasi PIN + Wajah Asli (${faceResult.confidence}%)`,
      });

      stopCameraStream();
      onSuccess();
    } catch (err) {
      setFaceRejectionError(
        err instanceof Error
          ? err.message
          : 'Gagal memverifikasi wajah di kamera. Pastikan wajah terlihat jelas lalu coba lagi.'
      );
    } finally {
      setIsCapturingFace(false);
    }
  };

  const handleBackToPin = () => {
    stopCameraStream();
    setStep('pin');
    setCameraStatus('idle');
    setCameraError('');
    setFaceRejectionError('');
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => inputRef.current?.focus(), 40);
  };

  const handleCloseModal = () => {
    if (isCapturingFace) return;
    stopCameraStream();
    onClose();
  };

  const portalTitle = isDevelopPortal ? 'Dashboard Develop' : 'Panel Pengelola Kas';
  const isPageVariant = variant === 'page';

  const cardElement = (
    <div
      data-lenis-prevent={!isPageVariant ? true : undefined}
      className={
        isPageVariant
          ? 'w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-lg backdrop-blur-xs'
          : 'my-auto w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-2xl'
      }
    >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              {step === 'pin' ? (
                isDevelopPortal ? (
                  <Terminal className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5" aria-hidden="true" />
                )
              ) : (
                <ScanFace className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="admin-login-title" className="text-base font-bold text-slate-900">
                {step === 'pin' ? portalTitle : 'Verifikasi Wajah (Face ID)'}
              </h2>
              <p className="text-xs text-slate-500">
                {step === 'pin'
                  ? `Langkah 1/2 · Masukkan PIN rahasia ${isDevelopPortal ? 'developer' : 'bendahara'}`
                  : 'Langkah 2/2 · Wajib deteksi wajah manusia asli untuk masuk'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Tutup dialog login"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold">
          <div
            className={`flex items-center justify-center gap-1.5 py-2 border-r border-slate-100 ${
              step === 'pin' ? 'text-emerald-700 bg-emerald-50/70' : 'text-emerald-700'
            }`}
          >
            {step === 'face' ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] text-white">
                1
              </span>
            )}
            <span>{isDevelopPortal ? 'PIN Develop' : 'PIN Admin'}</span>
          </div>
          <div
            className={`flex items-center justify-center gap-1.5 py-2 ${
              step === 'face' ? 'text-emerald-700 bg-emerald-50/70' : 'text-slate-400'
            }`}
          >
            <span
              className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                step === 'face' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              2
            </span>
            <span>Deteksi Wajah & Lokasi</span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {step === 'pin' ? (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              {/* Google Account Detection */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {googleUser?.photoURL ? (
                      <img
                        src={googleUser.photoURL}
                        alt={googleUser.displayName || 'Akun Google'}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 shrink-0 rounded-full border border-emerald-200 object-cover"
                      />
                    ) : (
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600">
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Status Akun Google
                      </p>
                      <p className="truncate text-xs font-bold text-slate-800">
                        {googleUser?.email || 'Belum ditautkan (Tamu)'}
                      </p>
                    </div>
                  </div>

                  {googleUser ? (
                    <button
                      type="button"
                      onClick={handleDisconnectGoogle}
                      disabled={isGoogleBusy}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      Lepas
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGoogle}
                      disabled={isGoogleBusy}
                      className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                    >
                      {isGoogleBusy ? 'Memuat...' : 'Tautkan Google'}
                    </button>
                  )}
                </div>
                {googleNotice && (
                  <p className="mt-2 text-[11px] leading-relaxed text-amber-700">{googleNotice}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admin-pin-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {isDevelopPortal ? 'PIN / Password Developer' : 'PIN / Password Admin'}
                </label>
                <div className="relative mt-1.5">
                  <input
                    ref={inputRef}
                    id="admin-pin-input"
                    data-testid="admin-pin-input"
                    type={showPin ? 'text' : 'password'}
                    value={pin}
                    disabled={lockoutSeconds > 0}
                    onChange={(e) => {
                      setPin(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={`Masukkan PIN ${isDevelopPortal ? 'developer' : 'admin'}...`}
                    autoComplete="current-password"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-12 text-sm font-mono-tabular text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:text-slate-600"
                  >
                    {showPin ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {(error || lockoutSeconds > 0) && (
                  <p
                    role="alert"
                    data-testid="admin-pin-error"
                    className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-red-600"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {lockoutSeconds > 0
                        ? `Terlalu banyak percobaan PIN salah. Tunggu ${lockoutSeconds} detik sebelum mencoba lagi.`
                        : error}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  Setelah PIN benar, sistem mendeteksi wajah asli & lokasi Anda. Kamera yang tidak menampilkan wajah akan ditolak otomatis.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors min-h-[42px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  data-testid="admin-pin-submit"
                  disabled={isSubmittingPin || lockoutSeconds > 0}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors min-h-[42px]"
                >
                  {lockoutSeconds > 0
                    ? `Terkunci (${lockoutSeconds}d)`
                    : isSubmittingPin
                      ? 'Memeriksa...'
                      : 'Lanjut ke Face ID'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3" data-testid="admin-face-id-step">
              {/* Live Biometric Camera Viewport */}
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 aspect-[16/10] max-h-[250px] w-full">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  data-testid="face-id-video"
                  className={`h-full w-full -scale-x-100 object-cover ${
                    cameraStatus === 'ready' ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                {/* Live Face Detection Guide Ring */}
                {cameraStatus === 'ready' && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4">
                    <div
                      className={`h-40 w-32 rounded-full border-2 border-dashed shadow-[0_0_0_999px_rgba(2,6,23,0.35)] transition-colors sm:h-44 sm:w-36 ${
                        liveFaceDetected.detected
                          ? 'border-emerald-400'
                          : 'border-amber-400/90'
                      }`}
                    />
                    <span
                      data-testid="live-face-status"
                      className={`mt-3 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        liveFaceDetected.detected
                          ? 'bg-emerald-950/85 text-emerald-300'
                          : 'bg-slate-950/80 text-amber-300'
                      }`}
                    >
                      {!modelsReady
                        ? 'Menyiapkan detektor wajah...'
                        : liveFaceDetected.detected
                          ? `Wajah Terdeteksi (${liveFaceDetected.confidence}%)`
                          : 'Wajah belum terdeteksi · Arahkan muka'}
                    </span>
                  </div>
                )}

                {cameraStatus === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-200 p-4 text-center">
                    <Camera className="h-8 w-8 animate-pulse text-emerald-400" aria-hidden="true" />
                    <p className="text-xs font-semibold">Mengaktifkan kamera & detektor wajah...</p>
                  </div>
                )}

                {cameraStatus === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/95 p-5 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-500/20 text-red-400">
                      <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p
                      role="alert"
                      data-testid="face-id-camera-error"
                      className="text-xs font-medium leading-relaxed text-red-200"
                    >
                      {cameraError}
                    </p>
                    <button
                      type="button"
                      onClick={startFaceCamera}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Aktifkan Kamera Lagi</span>
                    </button>
                  </div>
                )}
              </div>

              {faceRejectionError && (
                <div
                  role="alert"
                  data-testid="face-id-rejection-error"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{faceRejectionError}</span>
                </div>
              )}

              {/* Device, Location & Google Account Metadata Strip */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 space-y-1.5">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span className="truncate font-semibold text-slate-800">
                    {detectedDevice
                      ? [
                          detectedDevice.deviceLabel,
                          detectedDevice.deviceLabel
                            .toLowerCase()
                            .includes(detectedDevice.os.toLowerCase())
                            ? ''
                            : detectedDevice.os,
                          detectedDevice.browser,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : 'Mendeteksi perangkat...'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span className="truncate">
                      {isFetchingLocation
                        ? 'Mendeteksi lokasi GPS...'
                        : formatLocationSummary(detectedLocation)}
                    </span>
                  </div>
                  {detectedLocation && detectedLocation.status !== 'gps_captured' && (
                    <button
                      type="button"
                      onClick={() => refreshLocation(true)}
                      className="shrink-0 font-semibold text-emerald-700 hover:underline"
                    >
                      Coba GPS
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  <span className="truncate">
                    Akun Google: {googleUser?.email || 'Tidak ditautkan'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleBackToPin}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors min-h-[42px]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  data-testid="face-id-capture-submit"
                  disabled={cameraStatus !== 'ready' || isCapturingFace}
                  onClick={handleCaptureFaceAndLogin}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors min-h-[42px]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isCapturingFace
                      ? 'Mendeteksi Wajah...'
                      : `Ambil Foto & Masuk ${isDevelopPortal ? 'Develop' : 'Admin'}`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
  );

  if (isPageVariant) {
    return (
      <section
        aria-labelledby="admin-login-title"
        data-testid="admin-login-modal"
        className="flex min-h-[calc(100dvh-10rem)] w-full flex-col items-center justify-center py-2 sm:py-6"
      >
        {cardElement}
      </section>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      data-testid="admin-login-modal"
      data-lenis-prevent
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-slate-950/70 p-3 backdrop-blur-xs sm:items-center sm:p-4"
    >
      {cardElement}
    </div>
  );
}
