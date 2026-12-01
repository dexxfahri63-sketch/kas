import { get, onValue, ref, set, update } from 'firebase/database';
import { probeFirebaseConnection, rtdb } from '../firebase';
import {
  AdminLoginAttemptLog,
  KasData,
  KasSettings,
  Student,
  StudentPayment,
  Transaction,
} from '../types/kas';
import {
  buildFirestoreErrorInfo,
  handleFirestoreError,
  OperationType,
} from '../utils/firestoreErrors';
import { DEFAULT_GALLERY_PHOTO_URL, DEFAULT_WATERMARK_PHOTO_URL, SEED_KAS_DATA } from './seedData';
import { localKasRepository } from './storage';
import {
  MAX_SAFE_KAS_AMOUNT,
  resolveTargetKasAmount,
  resolveWeeklyTargetKasAmount,
} from '../utils/kasLogic';
import {
  hashPinSecret,
  isHashedPin,
  isSafeImageDataOrUrl,
  isSafeMapsUrl,
} from '../utils/securityLogLogic';

const ROOT_PATH = 'kaskelas';
const CONFIG_PATH = `${ROOT_PATH}/config`;
const MEDIA_PATH = `${ROOT_PATH}/media`;
const STUDENTS_PATH = `${ROOT_PATH}/students`;
const TRANSACTIONS_PATH = `${ROOT_PATH}/transactions`;
const SECURITY_LOGS_PATH = `${ROOT_PATH}/securityLogs`;

function sanitizePayments(payments: StudentPayment[]): StudentPayment[] {
  return (payments || []).map((p) => {
    const rawAmount = Math.round(Number(p.amount) || 0);
    const boundedAmount = Math.min(MAX_SAFE_KAS_AMOUNT, Math.max(0, rawAmount));
    const clean: StudentPayment = {
      id: String(p.id),
      date: String(p.date),
      amount: boundedAmount,
    };
    if (p.note && p.note.trim().length > 0) {
      clean.note = p.note.trim().slice(0, 140);
    }
    return clean;
  });
}

function sanitizeStudent(student: Student): Record<string, unknown> {
  const absenNum = Number(student.absen);
  return {
    id: String(student.id),
    absen: Number.isInteger(absenNum) && absenNum >= 1 && absenNum <= 999 ? absenNum : 1,
    name: String(student.name || 'Siswa').trim().slice(0, 100),
    payments: sanitizePayments(student.payments),
  };
}

function sanitizeTransaction(trx: Transaction): Record<string, unknown> {
  const rawAmount = Math.round(Number(trx.amount) || 0);
  const boundedAmount = Math.min(MAX_SAFE_KAS_AMOUNT, Math.max(0, rawAmount));
  const clean: Record<string, unknown> = {
    id: String(trx.id),
    date: String(trx.date),
    type: trx.type === 'expense' ? 'expense' : 'income',
    category: String(trx.category || 'Lainnya').trim().slice(0, 60),
    description: String(trx.description || '').trim().slice(0, 200),
    amount: boundedAmount,
  };
  if (trx.linkedStudentId) {
    clean.linkedStudentId = String(trx.linkedStudentId);
  }
  if (trx.linkedPaymentId) {
    clean.linkedPaymentId = String(trx.linkedPaymentId);
  }
  return clean;
}

function sanitizeSecurityLog(log: AdminLoginAttemptLog): Record<string, unknown> {
  const safeGooglePhoto =
    log.googleAccount?.photoUrl && isSafeImageDataOrUrl(log.googleAccount.photoUrl)
      ? log.googleAccount.photoUrl
      : '';

  const clean: Record<string, unknown> = {
    id: String(log.id),
    timestamp: String(log.timestamp || new Date().toISOString()),
    targetPortal: log.targetPortal === 'develop' ? 'develop' : 'admin',
    status: log.status,
    // Never store verified secret PIN in plaintext inside logs
    pinInput: log.pinMatched
      ? '•••••• (Terverifikasi)'
      : String(log.pinInput ?? '').slice(0, 32),
    pinMatched: Boolean(log.pinMatched),
    googleAccount: {
      status: log.googleAccount?.status === 'verified_google' ? 'verified_google' : 'not_signed_in',
      email: String(log.googleAccount?.email || '').slice(0, 160),
      displayName: String(log.googleAccount?.displayName || '').slice(0, 120),
      ...(log.googleAccount?.uid ? { uid: String(log.googleAccount.uid).slice(0, 128) } : {}),
      ...(safeGooglePhoto ? { photoUrl: safeGooglePhoto } : {}),
    },
    deviceInfo: {
      deviceLabel: String(log.deviceInfo?.deviceLabel || 'Perangkat Web').slice(0, 120),
      os: String(log.deviceInfo?.os || '-').slice(0, 80),
      browser: String(log.deviceInfo?.browser || '-').slice(0, 80),
      screen: String(log.deviceInfo?.screen || '-').slice(0, 40),
      timezone: String(log.deviceInfo?.timezone || '-').slice(0, 64),
      platform: String(log.deviceInfo?.platform || '-').slice(0, 64),
      isMobile: Boolean(log.deviceInfo?.isMobile),
      userAgent: String(log.deviceInfo?.userAgent || '').slice(0, 320),
    },
  };

  if (log.locationInfo) {
    const loc: Record<string, unknown> = {
      status:
        log.locationInfo.status === 'gps_captured'
          ? 'gps_captured'
          : log.locationInfo.status === 'permission_denied'
            ? 'permission_denied'
            : 'unavailable',
      timezone: String(log.locationInfo.timezone || '-').slice(0, 64),
    };
    if (typeof log.locationInfo.latitude === 'number' && Number.isFinite(log.locationInfo.latitude)) {
      loc.latitude = Number(log.locationInfo.latitude.toFixed(6));
    }
    if (typeof log.locationInfo.longitude === 'number' && Number.isFinite(log.locationInfo.longitude)) {
      loc.longitude = Number(log.locationInfo.longitude.toFixed(6));
    }
    if (
      typeof log.locationInfo.accuracyMeters === 'number' &&
      Number.isFinite(log.locationInfo.accuracyMeters)
    ) {
      loc.accuracyMeters = Math.round(log.locationInfo.accuracyMeters);
    }
    if (log.locationInfo.addressLabel && log.locationInfo.addressLabel.trim().length > 0) {
      loc.addressLabel = log.locationInfo.addressLabel.trim().slice(0, 200);
    }
    if (log.locationInfo.mapsUrl && isSafeMapsUrl(log.locationInfo.mapsUrl)) {
      loc.mapsUrl = log.locationInfo.mapsUrl.trim();
    }
    clean.locationInfo = loc;
  }

  if (log.facePhotoDataUrl && isSafeImageDataOrUrl(log.facePhotoDataUrl)) {
    clean.facePhotoDataUrl = log.facePhotoDataUrl;
  }
  if (typeof log.faceConfidence === 'number' && Number.isFinite(log.faceConfidence)) {
    clean.faceConfidence = Math.min(100, Math.max(0, Math.round(log.faceConfidence)));
  }
  if (log.note && log.note.trim().length > 0) {
    clean.note = log.note.trim().slice(0, 200);
  }
  return clean;
}

function safeMediaOrFallback(candidate: string | undefined, fallback: string): string {
  const clean = (candidate || '').trim();
  if (!clean) return fallback;
  return isSafeImageDataOrUrl(clean) ? clean : fallback;
}

function extractCoreConfig(settings: KasSettings, updatedAt: string): Record<string, unknown> {
  const hasAdminHash = isHashedPin(settings.adminPinHash);
  const hasDevelopHash = isHashedPin(settings.developPinHash);

  const core: Record<string, unknown> = {
    className: String(settings.className || 'XI RPL 2').trim().slice(0, 60),
    departmentName: String(settings.departmentName || 'Jurusan').trim().slice(0, 80),
    schoolName: String(settings.schoolName || 'Sekolah').trim().slice(0, 100),
    academicYear: String(settings.academicYear || '2026/2027').trim().slice(0, 30),
    treasurerName: String(settings.treasurerName || 'Bendahara Kelas').trim().slice(0, 80),
    developerName: String(settings.developerName || 'Fahri Alzibbran').trim().slice(0, 80),
    developerInstagram: String(settings.developerInstagram || 'fahrialzibbran').trim().slice(0, 80),
    targetAmount: Math.min(MAX_SAFE_KAS_AMOUNT, resolveTargetKasAmount(settings)),
    weeklyTargetAmount: Math.min(MAX_SAFE_KAS_AMOUNT, resolveWeeklyTargetKasAmount(settings)),
    announcement: String(settings.announcement || '').trim().slice(0, 600),
    autoSyncTransaction: Boolean(settings.autoSyncTransaction),
    watermarkOpacity:
      typeof settings.watermarkOpacity === 'number'
        ? Math.min(100, Math.max(0, settings.watermarkOpacity))
        : 55,
    watermarkTextMode: settings.watermarkTextMode || 'auto',
    updatedAt,
  };

  if (hasAdminHash && settings.adminPinHash) {
    core.adminPinHash = settings.adminPinHash.trim();
    // Wipe legacy plaintext adminPin from RTDB config
    core.adminPin = null;
  } else if (settings.adminPin?.trim()) {
    core.adminPin = settings.adminPin.trim();
  }

  if (hasDevelopHash && settings.developPinHash) {
    core.developPinHash = settings.developPinHash.trim();
    core.developPin = null;
  } else if (settings.developPin?.trim()) {
    core.developPin = settings.developPin.trim();
  }

  return core;
}

function extractMediaPayload(settings: KasSettings): Record<string, string> {
  return {
    galleryPhotoUrl: safeMediaOrFallback(settings.galleryPhotoUrl, DEFAULT_GALLERY_PHOTO_URL),
    watermarkPhotoUrl: safeMediaOrFallback(settings.watermarkPhotoUrl, DEFAULT_WATERMARK_PHOTO_URL),
    schoolLogoUrl: safeMediaOrFallback(settings.schoolLogoUrl, ''),
    departmentLogoUrl: safeMediaOrFallback(settings.departmentLogoUrl, ''),
  };
}

async function prepareSettingsWithHashedPins(settings: KasSettings): Promise<KasSettings> {
  const next: KasSettings = { ...settings };
  if (!isHashedPin(next.adminPinHash)) {
    next.adminPinHash = await hashPinSecret(next.adminPin || '123456');
  }
  next.adminPin = '';

  if (next.developPin?.trim() && !isHashedPin(next.developPinHash)) {
    next.developPinHash = await hashPinSecret(next.developPin.trim());
  }
  if (isHashedPin(next.developPinHash)) {
    next.developPin = undefined;
  }
  return next;
}

function buildRtdbSeedTree(initialData: KasData): Record<string, unknown> {
  const studentsMap: Record<string, Record<string, unknown>> = {};
  for (const student of initialData.students) {
    studentsMap[student.id] = sanitizeStudent(student);
  }

  const transactionsMap: Record<string, Record<string, unknown>> = {};
  for (const trx of initialData.transactions) {
    transactionsMap[trx.id] = sanitizeTransaction(trx);
  }

  const securityLogsMap: Record<string, Record<string, unknown>> = {};
  for (const log of initialData.securityLogs || []) {
    securityLogsMap[log.id] = sanitizeSecurityLog(log);
  }

  return {
    config: extractCoreConfig(initialData.settings, initialData.updatedAt),
    media: extractMediaPayload(initialData.settings),
    students: studentsMap,
    transactions: transactionsMap,
    securityLogs: securityLogsMap,
  };
}

function normalizeCollection<T>(raw: unknown): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((item): item is T => Boolean(item && typeof item === 'object'));
  }
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>)
      .filter(([, value]) => Boolean(value && typeof value === 'object'))
      .map(([key, value]) => ({ id: key, ...(value as Record<string, unknown>) }) as T);
  }
  return [];
}

async function seedDatabaseToRtdb(initialData: KasData): Promise<void> {
  try {
    const securedSettings = await prepareSettingsWithHashedPins(initialData.settings);
    const payload: KasData = {
      ...initialData,
      settings: securedSettings,
    };
    await set(ref(rtdb, ROOT_PATH), buildRtdbSeedTree(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ROOT_PATH);
  }
}

export interface FirebaseSubscriptionCallbacks {
  onData: (data: KasData) => void;
  onReady: () => void;
  onError: (error: unknown) => void;
}

export function subscribeKasData(callbacks: FirebaseSubscriptionCallbacks): () => void {
  let isDisposed = false;
  let isSeeding = false;

  probeFirebaseConnection().then((probe) => {
    if (isDisposed) return;
    if (!probe.ok && probe.error) {
      const info = buildFirestoreErrorInfo(probe.error, OperationType.GET, CONFIG_PATH);
      console.warn('Firebase RTDB Probe Info: ', JSON.stringify(info));
      callbacks.onError(probe.error);
      callbacks.onReady();
    }
  });

  const handleListenerError = (path: string, error: unknown) => {
    if (isDisposed) return;
    const info = buildFirestoreErrorInfo(error, OperationType.GET, path);
    console.warn('Firebase RTDB Listener Info: ', JSON.stringify(info));
    callbacks.onError(error);
    callbacks.onReady();
  };

  const unsubscribe = onValue(
    ref(rtdb, ROOT_PATH),
    (snapshot) => {
      if (isDisposed) return;

      if (!snapshot.exists() || !snapshot.child('config').exists()) {
        if (!isSeeding) {
          isSeeding = true;
          const seedPayload = localKasRepository.load();
          seedDatabaseToRtdb(seedPayload)
            .catch((err) => handleListenerError(ROOT_PATH, err))
            .finally(() => {
              isSeeding = false;
            });
        }
        return;
      }

      const rawRoot = (snapshot.val() || {}) as {
        config?: Partial<KasSettings> & { updatedAt?: string };
        media?: Partial<Record<'galleryPhotoUrl' | 'watermarkPhotoUrl' | 'schoolLogoUrl' | 'departmentLogoUrl', string>>;
        students?: unknown;
        transactions?: unknown;
        securityLogs?: unknown;
      };

      const rawConfig = rawRoot.config || {};
      const rawMedia = rawRoot.media || {};

      const resolvedTargetAmount = resolveTargetKasAmount(rawConfig);
      const resolvedWeeklyTargetAmount = resolveWeeklyTargetKasAmount(rawConfig);

      const mergedSettings: KasSettings = {
        ...SEED_KAS_DATA.settings,
        ...rawConfig,
        adminPin: rawConfig.adminPin || '',
        ...(rawConfig.adminPinHash ? { adminPinHash: rawConfig.adminPinHash } : {}),
        ...(rawConfig.developPin ? { developPin: rawConfig.developPin } : {}),
        ...(rawConfig.developPinHash ? { developPinHash: rawConfig.developPinHash } : {}),
        targetAmount: resolvedTargetAmount,
        weeklyTargetAmount: resolvedWeeklyTargetAmount,
        galleryPhotoUrl: safeMediaOrFallback(
          rawMedia.galleryPhotoUrl?.trim() || rawConfig.galleryPhotoUrl?.trim(),
          DEFAULT_GALLERY_PHOTO_URL
        ),
        watermarkPhotoUrl: safeMediaOrFallback(
          rawMedia.watermarkPhotoUrl?.trim() || rawConfig.watermarkPhotoUrl?.trim(),
          DEFAULT_WATERMARK_PHOTO_URL
        ),
        schoolLogoUrl: safeMediaOrFallback(
          rawMedia.schoolLogoUrl !== undefined
            ? rawMedia.schoolLogoUrl
            : rawConfig.schoolLogoUrl,
          ''
        ),
        departmentLogoUrl: safeMediaOrFallback(
          rawMedia.departmentLogoUrl !== undefined
            ? rawMedia.departmentLogoUrl
            : rawConfig.departmentLogoUrl,
          ''
        ),
      };

      const rawStudents = normalizeCollection<Partial<Student>>(rawRoot.students);
      const students: Student[] = rawStudents
        .map((raw) => ({
          id: String(raw.id || ''),
          absen: Number(raw.absen) || 1,
          name: String(raw.name || 'Siswa'),
          payments: normalizeCollection<StudentPayment>(raw.payments).map((p) => ({
            id: String(p.id),
            date: String(p.date || ''),
            amount: Number(p.amount) || 0,
            ...(p.note ? { note: String(p.note) } : {}),
          })),
        }))
        .sort((a, b) => a.absen - b.absen);

      const rawTransactions = normalizeCollection<Partial<Transaction>>(rawRoot.transactions);
      const transactions: Transaction[] = rawTransactions
        .map((raw) => ({
          id: String(raw.id || ''),
          date: String(raw.date || ''),
          type: raw.type === 'expense' ? ('expense' as const) : ('income' as const),
          category: String(raw.category || 'Lainnya'),
          description: String(raw.description || ''),
          amount: Number(raw.amount) || 0,
          ...(raw.linkedStudentId ? { linkedStudentId: String(raw.linkedStudentId) } : {}),
          ...(raw.linkedPaymentId ? { linkedPaymentId: String(raw.linkedPaymentId) } : {}),
        }))
        .sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.id.localeCompare(a.id);
        });

      const rawSecurityLogs = normalizeCollection<Partial<AdminLoginAttemptLog>>(
        rawRoot.securityLogs
      );
      const securityLogs: AdminLoginAttemptLog[] = rawSecurityLogs
        .map((raw) => {
          const validStatus =
            raw.status === 'pin_failed' ||
            raw.status === 'pin_passed_pending_face' ||
            raw.status === 'face_denied' ||
            raw.status === 'face_not_detected' ||
            raw.status === 'login_success'
              ? raw.status
              : 'pin_failed';
          return {
            id: String(raw.id || ''),
            timestamp: String(raw.timestamp || ''),
            targetPortal: raw.targetPortal === 'develop' ? ('develop' as const) : ('admin' as const),
            status: validStatus,
            pinInput: String(raw.pinInput ?? ''),
            pinMatched: Boolean(raw.pinMatched),
            googleAccount: {
              status:
                raw.googleAccount?.status === 'verified_google'
                  ? ('verified_google' as const)
                  : ('not_signed_in' as const),
              email: String(raw.googleAccount?.email || ''),
              displayName: String(raw.googleAccount?.displayName || ''),
              ...(raw.googleAccount?.uid ? { uid: String(raw.googleAccount.uid) } : {}),
              ...(raw.googleAccount?.photoUrl && isSafeImageDataOrUrl(raw.googleAccount.photoUrl)
                ? { photoUrl: String(raw.googleAccount.photoUrl) }
                : {}),
            },
            deviceInfo: {
              deviceLabel: String(raw.deviceInfo?.deviceLabel || 'Perangkat Web'),
              os: String(raw.deviceInfo?.os || '-'),
              browser: String(raw.deviceInfo?.browser || '-'),
              screen: String(raw.deviceInfo?.screen || '-'),
              timezone: String(raw.deviceInfo?.timezone || '-'),
              platform: String(raw.deviceInfo?.platform || '-'),
              isMobile: Boolean(raw.deviceInfo?.isMobile),
              userAgent: String(raw.deviceInfo?.userAgent || ''),
            },
            ...(raw.locationInfo
              ? {
                  locationInfo: {
                    status:
                      raw.locationInfo.status === 'gps_captured'
                        ? ('gps_captured' as const)
                        : raw.locationInfo.status === 'permission_denied'
                          ? ('permission_denied' as const)
                          : ('unavailable' as const),
                    timezone: String(raw.locationInfo.timezone || '-'),
                    ...(typeof raw.locationInfo.latitude === 'number'
                      ? { latitude: raw.locationInfo.latitude }
                      : {}),
                    ...(typeof raw.locationInfo.longitude === 'number'
                      ? { longitude: raw.locationInfo.longitude }
                      : {}),
                    ...(typeof raw.locationInfo.accuracyMeters === 'number'
                      ? { accuracyMeters: raw.locationInfo.accuracyMeters }
                      : {}),
                    ...(raw.locationInfo.addressLabel
                      ? { addressLabel: String(raw.locationInfo.addressLabel) }
                      : {}),
                    ...(raw.locationInfo.mapsUrl && isSafeMapsUrl(raw.locationInfo.mapsUrl)
                      ? { mapsUrl: String(raw.locationInfo.mapsUrl) }
                      : {}),
                  },
                }
              : {}),
            ...(raw.facePhotoDataUrl && isSafeImageDataOrUrl(raw.facePhotoDataUrl)
              ? { facePhotoDataUrl: String(raw.facePhotoDataUrl) }
              : {}),
            ...(typeof raw.faceConfidence === 'number'
              ? { faceConfidence: raw.faceConfidence }
              : {}),
            ...(raw.note ? { note: String(raw.note) } : {}),
          };
        })
        .filter((item) => item.id.length > 0)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

      const nextData: KasData = {
        settings: mergedSettings,
        students,
        transactions,
        securityLogs,
        updatedAt: rawConfig.updatedAt || new Date().toISOString(),
      };

      localKasRepository.save(nextData);
      callbacks.onData(nextData);
      callbacks.onReady();
    },
    (error) => handleListenerError(ROOT_PATH, error)
  );

  return () => {
    isDisposed = true;
    unsubscribe();
  };
}

async function runRtdbWrite<T>(
  writePromise: Promise<T>,
  operationType: OperationType,
  path: string
): Promise<T> {
  let settled = false;
  const guardedWrite = writePromise
    .then((res) => {
      settled = true;
      return res;
    })
    .catch((error) => {
      settled = true;
      handleFirestoreError(error, operationType, path);
    });

  const probeTimeout = new Promise<never>((_, reject) => {
    setTimeout(async () => {
      if (settled) return;
      const probe = await probeFirebaseConnection();
      if (!settled && !probe.ok && probe.error) {
        try {
          handleFirestoreError(probe.error, operationType, path);
        } catch (wrapped) {
          reject(wrapped);
        }
      }
    }, 3500);
  });

  return Promise.race([guardedWrite, probeTimeout]);
}

export async function saveStudentInFirestore(student: Student): Promise<void> {
  const path = `${STUDENTS_PATH}/${student.id}`;
  await runRtdbWrite(
    update(ref(rtdb), {
      [path]: sanitizeStudent(student),
      [`${CONFIG_PATH}/updatedAt`]: new Date().toISOString(),
    }),
    OperationType.WRITE,
    path
  );
}

export async function deleteStudentInFirestore(studentId: string): Promise<void> {
  const path = `${STUDENTS_PATH}/${studentId}`;
  await runRtdbWrite(
    update(ref(rtdb), {
      [path]: null,
      [`${CONFIG_PATH}/updatedAt`]: new Date().toISOString(),
    }),
    OperationType.DELETE,
    path
  );
}

export async function saveTransactionInFirestore(trx: Transaction): Promise<void> {
  const path = `${TRANSACTIONS_PATH}/${trx.id}`;
  await runRtdbWrite(
    update(ref(rtdb), {
      [path]: sanitizeTransaction(trx),
      [`${CONFIG_PATH}/updatedAt`]: new Date().toISOString(),
    }),
    OperationType.WRITE,
    path
  );
}

export async function deleteTransactionInFirestore(trxId: string): Promise<void> {
  const path = `${TRANSACTIONS_PATH}/${trxId}`;
  await runRtdbWrite(
    update(ref(rtdb), {
      [path]: null,
      [`${CONFIG_PATH}/updatedAt`]: new Date().toISOString(),
    }),
    OperationType.DELETE,
    path
  );
}

export async function commitManualPaymentAddInFirestore(
  updatedStudent: Student,
  linkedTransaction: Transaction | null
): Promise<void> {
  const path = `${STUDENTS_PATH}/${updatedStudent.id}`;
  const updates: Record<string, unknown> = {
    [`${STUDENTS_PATH}/${updatedStudent.id}`]: sanitizeStudent(updatedStudent),
    [`${CONFIG_PATH}/updatedAt`]: new Date().toISOString(),
  };
  if (linkedTransaction) {
    updates[`${TRANSACTIONS_PATH}/${linkedTransaction.id}`] =
      sanitizeTransaction(linkedTransaction);
  }
  await runRtdbWrite(update(ref(rtdb), updates), OperationType.WRITE, path);
}

export async function commitManualPaymentRemoveInFirestore(
  updatedStudent: Student,
  removedLinkedTrxId: string | null,
  adjustmentTrx: Transaction | null
): Promise<void> {
  const path = `${STUDENTS_PATH}/${updatedStudent.id}`;
  const updates: Record<string, unknown> = {
    [`${STUDENTS_PATH}/${updatedStudent.id}`]: sanitizeStudent(updatedStudent),
    [`${CONFIG_PATH}/updatedAt`]: new Date().toISOString(),
  };
  if (removedLinkedTrxId) {
    updates[`${TRANSACTIONS_PATH}/${removedLinkedTrxId}`] = null;
  }
  if (adjustmentTrx) {
    updates[`${TRANSACTIONS_PATH}/${adjustmentTrx.id}`] = sanitizeTransaction(adjustmentTrx);
  }
  await runRtdbWrite(update(ref(rtdb), updates), OperationType.WRITE, path);
}

export async function saveSettingsInFirestore(
  settings: KasSettings,
  updatedAt = new Date().toISOString()
): Promise<void> {
  const securedSettings = await prepareSettingsWithHashedPins(settings);
  const updates: Record<string, unknown> = {
    [CONFIG_PATH]: extractCoreConfig(securedSettings, updatedAt),
    [MEDIA_PATH]: extractMediaPayload(securedSettings),
  };
  await runRtdbWrite(update(ref(rtdb), updates), OperationType.WRITE, CONFIG_PATH);
}

export async function resetAllDataInFirestore(): Promise<KasData> {
  const fresh = structuredClone(SEED_KAS_DATA);
  fresh.updatedAt = new Date().toISOString();
  fresh.settings = await prepareSettingsWithHashedPins(fresh.settings);

  await runRtdbWrite(
    set(ref(rtdb, ROOT_PATH), buildRtdbSeedTree(fresh)),
    OperationType.WRITE,
    ROOT_PATH
  );
  localKasRepository.save(fresh);
  return fresh;
}

export async function ensureRtdbSeeded(): Promise<boolean> {
  const snap = await get(ref(rtdb, CONFIG_PATH));
  if (!snap.exists()) {
    await seedDatabaseToRtdb(localKasRepository.load());
    return true;
  }
  return false;
}

export async function saveSecurityLogInFirestore(log: AdminLoginAttemptLog): Promise<void> {
  const path = `${SECURITY_LOGS_PATH}/${log.id}`;
  await runRtdbWrite(
    set(ref(rtdb, path), sanitizeSecurityLog(log)),
    OperationType.WRITE,
    path
  );
}

export async function deleteSecurityLogInFirestore(logId: string): Promise<void> {
  const path = `${SECURITY_LOGS_PATH}/${logId}`;
  await runRtdbWrite(
    set(ref(rtdb, path), null),
    OperationType.DELETE,
    path
  );
}

export async function clearSecurityLogsInFirestore(): Promise<void> {
  await runRtdbWrite(
    set(ref(rtdb, SECURITY_LOGS_PATH), null),
    OperationType.DELETE,
    SECURITY_LOGS_PATH
  );
}
