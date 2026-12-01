import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { get, getDatabase, ref } from 'firebase/database';

// Konfigurasi proyek Firebase pengguna (kass-84071 + Realtime Database)
const firebaseConfig = {
  apiKey: 'AIzaSyA6VWD1hKOjXDATM4qMaK9WdoBX6tO-Hnk',
  authDomain: 'kass-84071.firebaseapp.com',
  databaseURL: 'https://kass-84071-default-rtdb.firebaseio.com',
  projectId: 'kass-84071',
  storageBucket: 'kass-84071.firebasestorage.app',
  messagingSenderId: '688791713596',
  appId: '1:688791713596:web:744ab50b16f67771fd1039',
  measurementId: 'G-90KMQ66ERS',
};

export const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);
export const auth = getAuth(app);

// Inisialisasi Analytics secara aman hanya jika didukung oleh lingkungan browser
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {
      // Abaikan jika browser memblokir analytics / cookies
    });
}

export interface FirebaseProbeResult {
  ok: boolean;
  error?: unknown;
}

async function diagnoseRtdbRestEndpoint(): Promise<FirebaseProbeResult | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${firebaseConfig.databaseURL}/kaskelas/config.json`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      return { ok: true };
    }

    const payload = (await res.json().catch(() => null)) as { error?: string } | null;
    const msg = payload?.error || `HTTP ${res.status}`;
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      return {
        ok: false,
        error: new Error(msg),
      };
    }

    return null;
  } catch {
    return null;
  }
}

// Validasi konektivitas & izin akses ke Firebase Realtime Database (kass-84071)
export async function probeFirebaseConnection(): Promise<FirebaseProbeResult> {
  let settled = false;
  const sdkProbe = get(ref(rtdb, 'kaskelas/config'))
    .then((): FirebaseProbeResult => {
      settled = true;
      return { ok: true };
    })
    .catch((error): FirebaseProbeResult => {
      settled = true;
      return { ok: false, error };
    });

  const restFallback = new Promise<FirebaseProbeResult>((resolve) => {
    setTimeout(async () => {
      if (settled) return;
      const diag = await diagnoseRtdbRestEndpoint();
      if (!settled && diag) {
        resolve(diag);
      }
    }, 3000);
  });

  const hardTimeout = new Promise<FirebaseProbeResult>((resolve) => {
    setTimeout(() => {
      if (!settled) {
        resolve({
          ok: false,
          error: new Error('Koneksi ke Firebase Realtime Database timeout (offline).'),
        });
      }
    }, 6000);
  });

  return Promise.race([sdkProbe, restFallback, hardTimeout]);
}

export const probeFirestoreConnection = probeFirebaseConnection;

export async function testFirestoreConnection(): Promise<boolean> {
  const result = await probeFirebaseConnection();
  return result.ok;
}
