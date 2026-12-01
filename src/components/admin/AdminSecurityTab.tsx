import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CameraOff,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Laptop,
  Mail,
  MapPin,
  ScanFace,
  ShieldAlert,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { AdminLoginAttemptLog } from '../../types/kas';
import {
  formatCoordinatesLabel,
  formatLocationSummary,
} from '../../utils/locationDetector';
import {
  SecurityLogFilter,
  filterSecurityLogs,
  formatSecurityTimestamp,
  getSecurityStatusLabel,
  isSafeImageDataOrUrl,
  isSafeMapsUrl,
  summarizeSecurityLogs,
} from '../../utils/securityLogLogic';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminSecurityTabProps {
  logs: AdminLoginAttemptLog[];
  onDeleteLog: (logId: string) => void;
  onClearLogs: () => void;
}

export function AdminSecurityTab({
  logs,
  onDeleteLog,
  onClearLogs,
}: AdminSecurityTabProps) {
  const [filter, setFilter] = useState<SecurityLogFilter>('all');
  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>({});
  const [expandedUaIds, setExpandedUaIds] = useState<Record<string, boolean>>({});
  const [previewPhotoLog, setPreviewPhotoLog] = useState<AdminLoginAttemptLog | null>(null);
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);

  useEffect(() => {
    if (!previewPhotoLog) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewPhotoLog(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewPhotoLog]);

  const summary = useMemo(() => summarizeSecurityLogs(logs), [logs]);
  const filteredLogs = useMemo(() => filterSecurityLogs(logs, filter), [logs, filter]);

  const suspiciousTotal = summary.failedAttempts + summary.pendingFaceAttempts;

  const toggleRevealPin = (logId: string) => {
    setRevealedPinIds((prev) => ({ ...prev, [logId]: !prev[logId] }));
  };

  const toggleExpandUa = (logId: string) => {
    setExpandedUaIds((prev) => ({ ...prev, [logId]: !prev[logId] }));
  };

  return (
    <div className="space-y-5" data-testid="admin-security-tab">
      {/* KPI Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 backdrop-blur-xs">
          <p className="text-xs font-semibold text-slate-500">Total Percobaan Masuk</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-slate-900">
            {summary.totalAttempts}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Aktivitas pada portal tersembunyi Admin & Develop
          </p>
        </div>

        <div className="rounded-2xl border border-red-200/80 bg-red-50/70 p-4 backdrop-blur-xs">
          <p className="text-xs font-semibold text-red-700">Ditolak / Tes Sandi / Non-Wajah</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-red-700">
            {suspiciousTotal}
          </p>
          <p className="mt-1 text-[11px] text-red-600">
            PIN salah, kamera ditolak, atau wajah tidak terdeteksi
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 backdrop-blur-xs">
          <p className="text-xs font-semibold text-emerald-700">Terverifikasi Wajah & Lokasi</p>
          <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-emerald-700">
            {summary.successAttempts}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700">
            Berhasil masuk dengan PIN benar & deteksi wajah asli
          </p>
        </div>
      </div>

      {/* Filter & Clear Header */}
      <div className="rounded-2xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldAlert className="h-4.5 w-4.5 text-emerald-600" aria-hidden="true" />
              <span>Audit Keamanan, Deteksi Wajah & Lokasi Masuk</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Memantau input sandi, akun Google, tipe HP/perangkat, lokasi GPS saat masuk, serta foto verifikasi wajah.
            </p>
          </div>

          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setIsClearDialogOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors min-h-[38px]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bersihkan Semua Log</span>
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              filter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua ({summary.totalAttempts})
          </button>
          <button
            type="button"
            onClick={() => setFilter('failed')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              filter === 'failed'
                ? 'bg-red-600 text-white'
                : 'bg-red-50 text-red-700 hover:bg-red-100'
            }`}
          >
            Ditolak / Tes Sandi ({suspiciousTotal})
          </button>
          <button
            type="button"
            onClick={() => setFilter('success')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              filter === 'success'
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            Berhasil Face ID ({summary.successAttempts})
          </button>
        </div>

        {/* Log List */}
        {filteredLogs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
            <ScanFace className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-semibold text-slate-700">
              Belum ada catatan percobaan pada filter ini
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Setiap orang yang mencoba masuk ke Admin atau Develop akan tercatat lengkap dengan foto wajah, perangkat, dan lokasinya.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3.5" data-testid="security-logs-list">
            {filteredLogs.map((log) => {
              const isSuccess = log.status === 'login_success';
              const isCriticalFail =
                log.status === 'pin_failed' ||
                log.status === 'face_denied' ||
                log.status === 'face_not_detected';
              const hasSafePhoto = isSafeImageDataOrUrl(log.facePhotoDataUrl);
              const isPinVisible = !log.pinMatched || Boolean(revealedPinIds[log.id]);
              const isUaExpanded = Boolean(expandedUaIds[log.id]);
              const hasGps =
                log.locationInfo?.status === 'gps_captured' &&
                typeof log.locationInfo.latitude === 'number' &&
                typeof log.locationInfo.longitude === 'number';
              const safeMapsHref =
                log.locationInfo?.mapsUrl && isSafeMapsUrl(log.locationInfo.mapsUrl)
                  ? log.locationInfo.mapsUrl
                  : undefined;

              return (
                <article
                  key={log.id}
                  data-testid="security-log-item"
                  className={`rounded-2xl border p-4 transition-colors ${
                    isSuccess
                      ? 'border-emerald-200/80 bg-emerald-50/35'
                      : isCriticalFail
                        ? 'border-red-200/85 bg-red-50/35'
                        : 'border-amber-200/85 bg-amber-50/35'
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    {/* Face ID Photo Column */}
                    <div className="shrink-0">
                      {hasSafePhoto && log.facePhotoDataUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewPhotoLog(log)}
                          aria-label={`Perbesar foto Face ID ${formatSecurityTimestamp(log.timestamp)}`}
                          className={`group relative block h-24 w-28 overflow-hidden rounded-xl border bg-slate-900 shadow-xs ${
                            isSuccess ? 'border-emerald-200' : 'border-red-300'
                          }`}
                        >
                          <img
                            src={log.facePhotoDataUrl}
                            alt={`Foto tangkapan Face ID pada ${formatSecurityTimestamp(log.timestamp)}`}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-slate-950/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {typeof log.faceConfidence === 'number' && isSuccess
                              ? `Wajah ${log.faceConfidence}%`
                              : 'Lihat Foto'}
                          </span>
                        </button>
                      ) : (
                        <div className="flex h-24 w-28 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/80 px-2 text-center text-slate-400">
                          <CameraOff className="h-5 w-5" aria-hidden="true" />
                          <span className="mt-1 text-[10px] font-semibold leading-tight">
                            {log.status === 'pin_failed'
                              ? 'Gagal di PIN'
                              : log.status === 'face_denied'
                                ? 'Kamera Ditolak'
                                : 'Menunggu Foto'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Details Column */}
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              isSuccess
                                ? 'bg-emerald-100 text-emerald-800'
                                : isCriticalFail
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isSuccess ? (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{getSecurityStatusLabel(log.status)}</span>
                          </span>

                          <span className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {log.targetPortal === 'develop' ? '/develop' : '/admin'}
                          </span>

                          <span className="text-xs font-semibold text-slate-500 font-mono-tabular">
                            {formatSecurityTimestamp(log.timestamp)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteLog(log.id)}
                          aria-label={`Hapus log keamanan ${formatSecurityTimestamp(log.timestamp)}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      {/* 4-Card Evidence Grid: PIN Input, Google Account, Phone/Device, Location */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        {/* 1. Data Sandi/PIN yang Diinput */}
                        <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Data Sandi Diinput
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span
                              data-testid="security-log-pin-input"
                              className={`truncate font-mono-tabular text-xs font-bold ${
                                log.pinMatched ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {isPinVisible ? log.pinInput || '(kosong)' : '•••••• (Cocok)'}
                            </span>
                            {log.pinMatched && (
                              <button
                                type="button"
                                onClick={() => toggleRevealPin(log.id)}
                                aria-label={
                                  isPinVisible ? 'Sembunyikan PIN cocok' : 'Lihat PIN yang dimasukkan'
                                }
                                className="rounded p-0.5 text-slate-400 hover:text-slate-700"
                              >
                                {isPinVisible ? (
                                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* 2. Akun Google */}
                        <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Akun Google
                          </p>
                          <div className="mt-1 flex items-center gap-1.5 min-w-0">
                            <Mail
                              className={`h-3.5 w-3.5 shrink-0 ${
                                log.googleAccount.status === 'verified_google'
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate text-xs font-semibold text-slate-800">
                              {log.googleAccount.status === 'verified_google'
                                ? log.googleAccount.email || log.googleAccount.displayName
                                : 'Belum ditautkan'}
                            </span>
                          </div>
                        </div>

                        {/* 3. HP / Perangkat */}
                        <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            HP / Perangkat
                          </p>
                          <div className="mt-1 flex items-center gap-1.5 min-w-0">
                            {log.deviceInfo.isMobile ? (
                              <Smartphone
                                className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                            ) : (
                              <Laptop
                                className="h-3.5 w-3.5 shrink-0 text-slate-500"
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate text-xs font-bold text-slate-800">
                              {log.deviceInfo.deviceLabel}
                            </span>
                          </div>
                        </div>

                        {/* 4. Lokasi Saat Masuk */}
                        <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Lokasi Saat Ini
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-1.5 min-w-0">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <MapPin
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  hasGps ? 'text-emerald-600' : 'text-slate-400'
                                }`}
                                aria-hidden="true"
                              />
                              <span
                                data-testid="security-log-location"
                                className="truncate text-xs font-semibold text-slate-800"
                                title={formatLocationSummary(log.locationInfo)}
                              >
                                {log.locationInfo
                                  ? formatLocationSummary(log.locationInfo)
                                  : `Zona ${log.deviceInfo.timezone || '-'}`}
                              </span>
                            </div>
                            {safeMapsHref && (
                              <a
                                href={safeMapsHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Buka titik lokasi di Google Maps"
                                className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                              >
                                <span>Peta</span>
                                <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Secondary Hardware, GPS Coordinates & Note Details */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                        <p className="leading-relaxed">
                          <span className="font-semibold">{log.deviceInfo.os}</span> ·{' '}
                          <span>{log.deviceInfo.browser}</span> ·{' '}
                          <span className="font-mono-tabular">Layar {log.deviceInfo.screen}</span>
                          {hasGps &&
                            typeof log.locationInfo?.latitude === 'number' &&
                            typeof log.locationInfo?.longitude === 'number' && (
                              <>
                                {' '}
                                ·{' '}
                                <span className="font-mono-tabular text-emerald-700">
                                  GPS {formatCoordinatesLabel(log.locationInfo.latitude, log.locationInfo.longitude)}
                                  {typeof log.locationInfo.accuracyMeters === 'number'
                                    ? ` (±${log.locationInfo.accuracyMeters}m)`
                                    : ''}
                                </span>
                              </>
                            )}
                          {log.note ? ` · ${log.note}` : ''}
                        </p>

                        {log.deviceInfo.userAgent && (
                          <button
                            type="button"
                            onClick={() => toggleExpandUa(log.id)}
                            className="font-semibold text-emerald-700 hover:underline"
                          >
                            {isUaExpanded ? 'Tutup Detail Perangkat' : 'Detail User-Agent'}
                          </button>
                        )}
                      </div>

                      {isUaExpanded && log.deviceInfo.userAgent && (
                        <p className="break-all rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono-tabular text-[11px] text-slate-600">
                          {log.deviceInfo.userAgent}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Preview for Captured Face ID Photo */}
      {previewPhotoLog && isSafeImageDataOrUrl(previewPhotoLog.facePhotoDataUrl) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detail Foto Face ID"
          onClick={() => setPreviewPhotoLog(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white p-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-700">
                  Foto Tangkapan Face ID ({previewPhotoLog.targetPortal === 'develop' ? '/develop' : '/admin'})
                </p>
                <p className="truncate text-sm font-bold text-slate-900">
                  {previewPhotoLog.deviceInfo.deviceLabel} · {previewPhotoLog.deviceInfo.os}
                </p>
                <p className="text-[11px] text-slate-500">
                  {formatSecurityTimestamp(previewPhotoLog.timestamp)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhotoLog(null)}
                aria-label="Tutup pratinjau foto Face ID"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl bg-slate-900">
              <img
                src={previewPhotoLog.facePhotoDataUrl}
                alt="Foto Wajah Verifikasi"
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
            <div className="mt-3 space-y-1 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-slate-600">
              <p>
                Akun Google:{' '}
                <strong className="text-slate-800">
                  {previewPhotoLog.googleAccount.status === 'verified_google'
                    ? previewPhotoLog.googleAccount.email
                    : 'Belum ditautkan'}
                </strong>
              </p>
              <p>
                Lokasi:{' '}
                <strong className="text-slate-800">
                  {formatLocationSummary(previewPhotoLog.locationInfo)}
                </strong>
              </p>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isClearDialogOpen}
        title="Bersihkan Semua Log Keamanan?"
        message="Seluruh catatan percobaan sandi, info perangkat/HP, titik lokasi, dan foto Face ID akan dihapus permanen dari database."
        confirmLabel="Ya, Bersihkan"
        onConfirm={() => {
          onClearLogs();
          setIsClearDialogOpen(false);
        }}
        onCancel={() => setIsClearDialogOpen(false)}
      />
    </div>
  );
}
