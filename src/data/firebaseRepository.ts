import { get, onValue, ref, set, update } from 'firebase/database';
import { probeFirebaseConnection, rtdb } from '../firebase';
import { KasData, KasSettings, Student, StudentPayment, Transaction } from '../types/kas';
import {
  buildFirestoreErrorInfo,
  handleFirestoreError,
  OperationType,
} from '../utils/firestoreErrors';
import { SEED_KAS_DATA } from './seedData';
import { localKasRepository } from './storage';
import { resolveTargetKasAmount } from '../utils/kasLogic';

const ROOT_PATH = 'kaskelas';
const CONFIG_PATH = `${ROOT_PATH}/config`;
const MEDIA_PATH = `${ROOT_PATH}/media`;
const STUDENTS_PATH = `${ROOT_PATH}/students`;
const TRANSACTIONS_PATH = `${ROOT_PATH}/transactions`;

function sanitizePayments(payments: StudentPayment[]): StudentPayment[] {
  return (payments || []).map((p) => {
    const clean: StudentPayment = {
      id: String(p.id),
      date: String(p.date),
      amount: Math.round(Number(p.amount) || 0),
    };
    if (p.note && p.note.trim().length > 0) {
      clean.note = p.note.trim();
    }
    return clean;
  });
}

function sanitizeStudent(student: Student): Record<string, unknown> {
  return {
    id: String(student.id),
    absen: Number(student.absen) || 1,
    name: String(student.name || 'Siswa'),
    payments: sanitizePayments(student.payments),
  };
}

function sanitizeTransaction(trx: Transaction): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    id: String(trx.id),
    date: String(trx.date),
    type: trx.type === 'expense' ? 'expense' : 'income',
    category: String(trx.category || 'Lainnya'),
    description: String(trx.description || ''),
    amount: Math.round(Number(trx.amount) || 0),
  };
  if (trx.linkedStudentId) {
    clean.linkedStudentId = String(trx.linkedStudentId);
  }
  if (trx.linkedPaymentId) {
    clean.linkedPaymentId = String(trx.linkedPaymentId);
  }
  return clean;
}

function extractCoreConfig(settings: KasSettings, updatedAt: string): Record<string, unknown> {
  return {
    className: settings.className,
    departmentName: settings.departmentName,
    schoolName: settings.schoolName,
    academicYear: settings.academicYear,
    treasurerName: settings.treasurerName,
    developerName: settings.developerName,
    developerInstagram: settings.developerInstagram,
    targetAmount: resolveTargetKasAmount(settings),
    announcement: settings.announcement || '',
    autoSyncTransaction: Boolean(settings.autoSyncTransaction),
    adminPin: settings.adminPin || '123456',
    watermarkOpacity:
      typeof settings.watermarkOpacity === 'number' ? settings.watermarkOpacity : 55,
    watermarkTextMode: settings.watermarkTextMode || 'auto',
    updatedAt,
  };
}

function extractMediaPayload(settings: KasSettings): Record<string, string> {
  return {
    galleryPhotoUrl: settings.galleryPhotoUrl || '',
    watermarkPhotoUrl: settings.watermarkPhotoUrl || '',
    schoolLogoUrl: settings.schoolLogoUrl || '',
    departmentLogoUrl: settings.departmentLogoUrl || '',
  };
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

  return {
    config: extractCoreConfig(initialData.settings, initialData.updatedAt),
    media: extractMediaPayload(initialData.settings),
    students: studentsMap,
    transactions: transactionsMap,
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
    await set(ref(rtdb, ROOT_PATH), buildRtdbSeedTree(initialData));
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
      };

      const rawConfig = rawRoot.config || {};
      const rawMedia = rawRoot.media || {};

      const resolvedTargetAmount = resolveTargetKasAmount(rawConfig);

      const mergedSettings: KasSettings = {
        ...SEED_KAS_DATA.settings,
        ...rawConfig,
        targetAmount: resolvedTargetAmount,
        galleryPhotoUrl:
          rawMedia.galleryPhotoUrl?.trim() ||
          rawConfig.galleryPhotoUrl?.trim() ||
          SEED_KAS_DATA.settings.galleryPhotoUrl,
        watermarkPhotoUrl:
          rawMedia.watermarkPhotoUrl?.trim() ||
          rawConfig.watermarkPhotoUrl?.trim() ||
          SEED_KAS_DATA.settings.watermarkPhotoUrl,
        schoolLogoUrl:
          rawMedia.schoolLogoUrl !== undefined
            ? rawMedia.schoolLogoUrl
            : rawConfig.schoolLogoUrl || '',
        departmentLogoUrl:
          rawMedia.departmentLogoUrl !== undefined
            ? rawMedia.departmentLogoUrl
            : rawConfig.departmentLogoUrl || '',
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

      const nextData: KasData = {
        settings: mergedSettings,
        students,
        transactions,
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
  const updates: Record<string, unknown> = {
    [CONFIG_PATH]: extractCoreConfig(settings, updatedAt),
    [MEDIA_PATH]: extractMediaPayload(settings),
  };
  await runRtdbWrite(update(ref(rtdb), updates), OperationType.WRITE, CONFIG_PATH);
}

export async function resetAllDataInFirestore(): Promise<KasData> {
  const fresh = structuredClone(SEED_KAS_DATA);
  fresh.updatedAt = new Date().toISOString();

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
