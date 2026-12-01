import { auth } from '../firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyFirestoreError(error: unknown): string {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('permission denied on the service') ||
    lower.includes('access_denied') ||
    lower.includes('api has not been used') ||
    lower.includes('disabled')
  ) {
    return 'Layanan database pada proyek kass-84071 belum aktif di Firebase Console. Data sementara berjalan dengan cache lokal.';
  }
  if (
    lower.includes('permission_denied') ||
    (lower.includes('permission denied') && !lower.includes('on the service'))
  ) {
    return 'Akses Firebase Realtime Database (kass-84071-default-rtdb) masih terkunci (Permission denied). Buka Firebase Console → Build → Realtime Database → tab Rules, ubah ".read": true dan ".write": true lalu klik Publish.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Akses database pada proyek kass-84071 ditolak oleh Security Rules. Buka Firebase Console → Rules lalu izinkan baca/tulis aplikasi.';
  }
  if (lower.includes('not-found') || (lower.includes('database') && lower.includes('does not exist'))) {
    return 'Database pada proyek kass-84071 belum dibuat di Firebase Console.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Koneksi ke server Firebase kass-84071 sedang tidak tersedia. Perubahan disimpan sementara di cache lokal.';
  }
  if (lower.includes('quota exceeded')) {
    return 'Kuota baca/tulis harian Firebase telah tercapai dan akan direset esok hari.';
  }
  return 'Gagal menyinkronkan data dengan Firebase Realtime Database (kass-84071). Periksa status Realtime Database dan tab Rules di Firebase Console.';
}
