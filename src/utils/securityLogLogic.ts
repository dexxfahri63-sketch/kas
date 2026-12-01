import {
  AdminLoginAttemptLog,
  AdminLoginAttemptStatus,
  AdminPortalTarget,
  KasSettings,
} from '../types/kas';

export type SecurityLogFilter = 'all' | 'failed' | 'success';

export interface SecurityLogSummary {
  totalAttempts: number;
  failedAttempts: number;
  successAttempts: number;
  pendingFaceAttempts: number;
}

export const PIN_HASH_PREFIX = 'sha256$';
export const MAX_PIN_FAILED_BEFORE_LOCKOUT = 5;
export const BASE_LOCKOUT_SECONDS = 30;

export interface PinRateLimitState {
  failedCount: number;
  lockedUntilMs: number;
}

export function isSuspiciousOrFailedStatus(status: AdminLoginAttemptStatus): boolean {
  return (
    status === 'pin_failed' ||
    status === 'face_denied' ||
    status === 'face_not_detected' ||
    status === 'pin_passed_pending_face'
  );
}

export function summarizeSecurityLogs(logs: AdminLoginAttemptLog[]): SecurityLogSummary {
  let failedAttempts = 0;
  let successAttempts = 0;
  let pendingFaceAttempts = 0;

  for (const log of logs) {
    if (log.status === 'login_success') {
      successAttempts += 1;
    } else if (log.status === 'pin_passed_pending_face') {
      pendingFaceAttempts += 1;
    } else {
      failedAttempts += 1;
    }
  }

  return {
    totalAttempts: logs.length,
    failedAttempts,
    successAttempts,
    pendingFaceAttempts,
  };
}

export function filterSecurityLogs(
  logs: AdminLoginAttemptLog[],
  filter: SecurityLogFilter
): AdminLoginAttemptLog[] {
  const sorted = [...logs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  if (filter === 'all') return sorted;
  if (filter === 'success') {
    return sorted.filter((item) => item.status === 'login_success');
  }
  return sorted.filter((item) => isSuspiciousOrFailedStatus(item.status));
}

export function formatSecurityTimestamp(isoString: string): string {
  if (!isoString) return '-';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed);
}

export function getSecurityStatusLabel(status: AdminLoginAttemptStatus): string {
  switch (status) {
    case 'pin_failed':
      return 'PIN Salah / Tes Sandi';
    case 'face_denied':
      return 'Kamera Face ID Ditolak';
    case 'face_not_detected':
      return 'Wajah Tidak Terdeteksi (Ditolak)';
    case 'pin_passed_pending_face':
      return 'PIN Cocok · Belum Face ID';
    case 'login_success':
      return 'Masuk Berhasil (Face ID)';
    default:
      return 'Percobaan Masuk';
  }
}

export function isHashedPin(value?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const parts = value.trim().split('$');
  return (
    parts.length === 3 &&
    parts[0] === 'sha256' &&
    /^[a-f0-9]{16,64}$/i.test(parts[1]) &&
    /^[a-f0-9]{64}$/i.test(parts[2])
  );
}

export function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const codeA = i < a.length ? a.charCodeAt(i) : 0;
    const codeB = i < b.length ? b.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }
  return diff === 0;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateRandomHexSalt(byteLength = 16): string {
  const buffer = new Uint8Array(byteLength);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(buffer);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      buffer[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(buffer);
}

async function computeSha256Hex(payload: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(payload);
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const digest = await subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }
  // Fallback for Node test environments without WebCrypto subtle
  const nodeCrypto = await import('node:crypto');
  return nodeCrypto.createHash('sha256').update(payload).digest('hex');
}

export async function hashPinSecret(pin: string, providedSalt?: string): Promise<string> {
  const cleanPin = pin.trim();
  const salt = providedSalt && /^[a-f0-9]{16,64}$/i.test(providedSalt)
    ? providedSalt
    : generateRandomHexSalt(16);
  const hashHex = await computeSha256Hex(`${salt}:kaskelas-v1:${cleanPin}`);
  return `${PIN_HASH_PREFIX}${salt}$${hashHex}`;
}

export async function verifyPinAgainstCredential(
  enteredPin: string,
  storedCredential: string
): Promise<boolean> {
  const cleanEntered = enteredPin.trim();
  const cleanStored = (storedCredential || '').trim();
  if (!cleanEntered || !cleanStored) return false;

  if (isHashedPin(cleanStored)) {
    const [, salt] = cleanStored.split('$');
    const candidateHash = await hashPinSecret(cleanEntered, salt);
    return constantTimeEqual(candidateHash, cleanStored);
  }

  return constantTimeEqual(cleanEntered, cleanStored);
}

export function resolveAdminPinCredential(
  settings?: Pick<KasSettings, 'adminPin' | 'adminPinHash'> | null
): string {
  const hash = settings?.adminPinHash?.trim();
  if (hash && isHashedPin(hash)) return hash;
  return settings?.adminPin?.trim() || '123456';
}

export function resolveDevelopPinCredential(
  settings?: Pick<KasSettings, 'adminPin' | 'adminPinHash' | 'developPin' | 'developPinHash'> | null
): string {
  const devHash = settings?.developPinHash?.trim();
  if (devHash && isHashedPin(devHash)) return devHash;
  const devPin = settings?.developPin?.trim();
  if (devPin && devPin.length > 0) return devPin;
  return resolveAdminPinCredential(settings);
}

// Keep legacy name as an alias for compatibility
export function resolveDevelopPin(
  settings?: Pick<KasSettings, 'adminPin' | 'adminPinHash' | 'developPin' | 'developPinHash'> | null
): string {
  return resolveDevelopPinCredential(settings);
}

export function buildCredentialFingerprint(credential: string): string {
  const clean = (credential || '').trim();
  if (!clean) return 'none';
  if (isHashedPin(clean)) {
    const parts = clean.split('$');
    return `h:${parts[2].slice(0, 12)}`;
  }
  let acc = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    acc ^= clean.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return `p:${(acc >>> 0).toString(16)}`;
}

export function getRateLimitStorageKey(portal: AdminPortalTarget): string {
  return `kaskelas_pin_ratelimit_${portal}_v1`;
}

export function getRemainingLockoutSeconds(
  state: PinRateLimitState,
  nowMs = Date.now()
): number {
  if (!state.lockedUntilMs || state.lockedUntilMs <= nowMs) return 0;
  return Math.ceil((state.lockedUntilMs - nowMs) / 1000);
}

export function recordFailedPinAttempt(
  prev: PinRateLimitState,
  nowMs = Date.now()
): PinRateLimitState {
  const nextCount = prev.failedCount + 1;
  if (nextCount >= MAX_PIN_FAILED_BEFORE_LOCKOUT && nextCount % MAX_PIN_FAILED_BEFORE_LOCKOUT === 0) {
    const tier = Math.min(4, Math.floor(nextCount / MAX_PIN_FAILED_BEFORE_LOCKOUT));
    const lockoutSeconds = BASE_LOCKOUT_SECONDS * tier;
    return {
      failedCount: nextCount,
      lockedUntilMs: nowMs + lockoutSeconds * 1000,
    };
  }
  return {
    failedCount: nextCount,
    lockedUntilMs: prev.lockedUntilMs > nowMs ? prev.lockedUntilMs : 0,
  };
}

export function isSafeImageDataOrUrl(src?: string | null): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed || /[\s\u0000-\u001F]/.test(trimmed)) return false;

  // Reject protocol-relative //evil.com and allow only single-slash local asset paths
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }

  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
    } catch {
      return false;
    }
  }

  // Allow strictly raster base64 data URIs (never SVG or HTML data URIs)
  return /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
}

export function isSafeMapsUrl(url?: string | null): boolean {
  if (!url) return false;
  return /^https:\/\/(?:www\.)?google\.com\/maps\?q=-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/i.test(
    url.trim()
  );
}

export function analyzeFrameLumaAndVariance(rgbaData: Uint8ClampedArray | number[]): {
  meanLuminance: number;
  stdDev: number;
} {
  const totalPixels = Math.floor(rgbaData.length / 4);
  if (totalPixels <= 0) {
    return { meanLuminance: 0, stdDev: 0 };
  }

  let sum = 0;
  let sumSq = 0;
  let count = 0;
  // Sample every 4th pixel for speed while preserving frame distribution
  for (let i = 0; i < rgbaData.length; i += 16) {
    const r = rgbaData[i] ?? 0;
    const g = rgbaData[i + 1] ?? 0;
    const b = rgbaData[i + 2] ?? 0;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += luma;
    sumSq += luma * luma;
    count += 1;
  }

  if (count === 0) return { meanLuminance: 0, stdDev: 0 };
  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  return {
    meanLuminance: Math.round(mean * 100) / 100,
    stdDev: Math.round(Math.sqrt(variance) * 100) / 100,
  };
}

export function captureVideoFrameAsDataUrl(
  video: HTMLVideoElement,
  maxWidth = 360,
  quality = 0.72
): string {
  const sourceWidth = video.videoWidth || 640;
  const sourceHeight = video.videoHeight || 480;
  const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;

  const targetWidth = Math.max(120, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(90, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal menyiapkan kamera untuk mengambil foto Face ID.');
  }

  ctx.translate(targetWidth, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  if (!isSafeImageDataOrUrl(dataUrl)) {
    throw new Error('Hasil foto kamera tidak valid.');
  }
  return dataUrl;
}
