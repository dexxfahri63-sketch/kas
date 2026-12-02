import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { DEFAULT_GALLERY_PHOTO_URL, DEFAULT_WATERMARK_PHOTO_URL } from '../../data/seedData';
import { KasSettings } from '../../types/kas';
import { resizeImageToDataUrl } from '../../utils/imageUpload';
import {
  MAX_SAFE_KAS_AMOUNT,
  formatRupiah,
  resolveTargetKasAmount,
  resolveWeeklyTargetKasAmount,
} from '../../utils/kasLogic';
import { hashPinSecret, isHashedPin, isSafeImageDataOrUrl } from '../../utils/securityLogLogic';
import { DepartmentLogo, SchoolLogo } from '../BrandLogos';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdminSettingsTabProps {
  settings: KasSettings;
  onSaveSettings: (nextSettings: KasSettings) => void;
  onResetAllData: () => void;
}

export function AdminSettingsTab({
  settings,
  onSaveSettings,
  onResetAllData,
}: AdminSettingsTabProps) {
  const [className, setClassName] = useState(settings.className);
  const [departmentName, setDepartmentName] = useState(settings.departmentName);
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [treasurerName, setTreasurerName] = useState(settings.treasurerName);
  const [developerName, setDeveloperName] = useState(settings.developerName);
  const [developerInstagram, setDeveloperInstagram] = useState(settings.developerInstagram);

  const [targetAmount, setTargetAmount] = useState(
    String(resolveTargetKasAmount(settings))
  );
  const [weeklyTargetAmount, setWeeklyTargetAmount] = useState(
    String(resolveWeeklyTargetKasAmount(settings))
  );
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [autoSyncTransaction, setAutoSyncTransaction] = useState(settings.autoSyncTransaction);

  const [schoolLogoUrl, setSchoolLogoUrl] = useState(settings.schoolLogoUrl);
  const [departmentLogoUrl, setDepartmentLogoUrl] = useState(settings.departmentLogoUrl);
  const [galleryPhotoUrl, setGalleryPhotoUrl] = useState(settings.galleryPhotoUrl);
  const [watermarkPhotoUrl, setWatermarkPhotoUrl] = useState(settings.watermarkPhotoUrl);
  const [watermarkOpacity, setWatermarkOpacity] = useState(settings.watermarkOpacity ?? 55);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [newDevelopPin, setNewDevelopPin] = useState('');
  const [confirmDevelopPin, setConfirmDevelopPin] = useState('');
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setClassName(settings.className);
    setDepartmentName(settings.departmentName);
    setSchoolName(settings.schoolName);
    setAcademicYear(settings.academicYear);
    setTreasurerName(settings.treasurerName);
    setDeveloperName(settings.developerName);
    setDeveloperInstagram(settings.developerInstagram);
    setTargetAmount(String(resolveTargetKasAmount(settings)));
    setWeeklyTargetAmount(String(resolveWeeklyTargetKasAmount(settings)));
    setAnnouncement(settings.announcement);
    setAutoSyncTransaction(settings.autoSyncTransaction);
    setSchoolLogoUrl(settings.schoolLogoUrl);
    setDepartmentLogoUrl(settings.departmentLogoUrl);
    setGalleryPhotoUrl(settings.galleryPhotoUrl);
    setWatermarkPhotoUrl(settings.watermarkPhotoUrl);
    setWatermarkOpacity(settings.watermarkOpacity ?? 55);
  }, [settings]);

  const handleFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    maxWidth: number,
    setter: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await resizeImageToDataUrl(file, maxWidth, 0.82);
      setter(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);

    const parsedTarget = Number(targetAmount);
    const parsedWeeklyTarget = Number(weeklyTargetAmount);

    if (!className.trim()) {
      setError('Nama kelas wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0 || parsedTarget > MAX_SAFE_KAS_AMOUNT) {
      setError('Target uang kas per siswa harus antara Rp 1 hingga Rp 1.000.000.000.');
      return;
    }
    if (
      !Number.isFinite(parsedWeeklyTarget) ||
      parsedWeeklyTarget < 0 ||
      parsedWeeklyTarget > MAX_SAFE_KAS_AMOUNT
    ) {
      setError('Target setoran mingguan harus antara Rp 0 hingga Rp 1.000.000.000.');
      return;
    }

    const cleanSchoolLogo = schoolLogoUrl.trim();
    const cleanDeptLogo = departmentLogoUrl.trim();
    const cleanGalleryPhoto = galleryPhotoUrl.trim();
    const cleanWatermarkPhoto = watermarkPhotoUrl.trim();

    if (cleanSchoolLogo && !isSafeImageDataOrUrl(cleanSchoolLogo)) {
      setError('URL Logo Sekolah tidak valid. Gunakan https://... atau unggah PNG/JPG/WebP.');
      return;
    }
    if (cleanDeptLogo && !isSafeImageDataOrUrl(cleanDeptLogo)) {
      setError('URL Logo Jurusan tidak valid. Gunakan https://... atau unggah PNG/JPG/WebP.');
      return;
    }
    if (cleanGalleryPhoto && !isSafeImageDataOrUrl(cleanGalleryPhoto)) {
      setError('URL Foto Galeri tidak valid. Gunakan https://... atau unggah PNG/JPG/WebP.');
      return;
    }
    if (cleanWatermarkPhoto && !isSafeImageDataOrUrl(cleanWatermarkPhoto)) {
      setError('URL Foto Watermark tidak valid. Gunakan https://... atau unggah PNG/JPG/WebP.');
      return;
    }

    let nextAdminPinHash = isHashedPin(settings.adminPinHash) ? settings.adminPinHash : undefined;
    if (newPin.trim().length > 0 || confirmPin.trim().length > 0) {
      if (newPin.trim().length < 4 || newPin.trim().length > 64) {
        setError('PIN Admin baru harus 4–64 karakter.');
        return;
      }
      if (newPin.trim() !== confirmPin.trim()) {
        setError('Konfirmasi PIN Admin baru tidak cocok.');
        return;
      }
      nextAdminPinHash = await hashPinSecret(newPin.trim());
    } else if (!nextAdminPinHash) {
      nextAdminPinHash = await hashPinSecret(settings.adminPin || '123456');
    }

    let nextDevelopPinHash = isHashedPin(settings.developPinHash)
      ? settings.developPinHash
      : undefined;
    if (newDevelopPin.trim().length > 0 || confirmDevelopPin.trim().length > 0) {
      if (newDevelopPin.trim().length < 4 || newDevelopPin.trim().length > 64) {
        setError('PIN Developer baru harus 4–64 karakter.');
        return;
      }
      if (newDevelopPin.trim() !== confirmDevelopPin.trim()) {
        setError('Konfirmasi PIN Developer baru tidak cocok.');
        return;
      }
      nextDevelopPinHash = await hashPinSecret(newDevelopPin.trim());
    } else if (!nextDevelopPinHash && settings.developPin?.trim()) {
      nextDevelopPinHash = await hashPinSecret(settings.developPin.trim());
    }

    setIsSaving(true);
    try {
      onSaveSettings({
        className: className.trim(),
        departmentName: departmentName.trim() || 'Jurusan',
        schoolName: schoolName.trim() || 'Sekolah',
        academicYear: academicYear.trim() || '2026/2027',
        treasurerName: treasurerName.trim() || 'Bendahara Kelas',
        developerName: developerName.trim() || 'Fahri Alzibbran',
        developerInstagram: developerInstagram.trim() || 'fahrialzibbran',
        targetAmount: Math.round(parsedTarget),
        weeklyTargetAmount: Math.round(parsedWeeklyTarget),
        announcement: announcement.trim(),
        autoSyncTransaction,
        adminPin: '',
        ...(nextAdminPinHash ? { adminPinHash: nextAdminPinHash } : {}),
        ...(nextDevelopPinHash ? { developPinHash: nextDevelopPinHash } : {}),
        schoolLogoUrl: cleanSchoolLogo,
        departmentLogoUrl: cleanDeptLogo,
        galleryPhotoUrl: cleanGalleryPhoto || DEFAULT_GALLERY_PHOTO_URL,
        watermarkPhotoUrl: cleanWatermarkPhoto || DEFAULT_WATERMARK_PHOTO_URL,
        watermarkOpacity: Math.min(100, Math.max(0, watermarkOpacity)),
        watermarkTextMode: settings.watermarkTextMode || 'auto',
      });

      setNewPin('');
      setConfirmPin('');
      setNewDevelopPin('');
      setConfirmDevelopPin('');
      setSavedNotice(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setSavedNotice(false), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900/95"
      >
        {/* Identitas Kelas & Sekolah */}
        <div className="space-y-1 border-b border-slate-100 pb-4 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Identitas Sekolah, Kelas & Aturan Kas
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Seluruh pengaturan langsung tampil pada halaman publik dan laporan cetak.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="setting-schoolname"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nama Sekolah
            </label>
            <input
              id="setting-schoolname"
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-department"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nama Jurusan
            </label>
            <input
              id="setting-department"
              type="text"
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-classname"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nama Kelas
            </label>
            <input
              id="setting-classname"
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-year"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tahun Ajaran
            </label>
            <input
              id="setting-year"
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-treasurer"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nama Bendahara
            </label>
            <input
              id="setting-treasurer"
              type="text"
              value={treasurerName}
              onChange={(e) => setTreasurerName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-target-amount"
              className="block text-xs font-semibold text-slate-700"
            >
              Target Total Kas per Siswa (Rp)
            </label>
            <input
              id="setting-target-amount"
              type="number"
              min={1}
              step={1}
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="Contoh: 156000"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Target akhir yang ingin dicapai tiap siswa (Preview:{' '}
              <strong className="font-mono-tabular text-emerald-700">
                {formatRupiah(Number(targetAmount) || 0)}
              </strong>
              )
            </p>
          </div>

          <div>
            <label
              htmlFor="setting-weekly-target-amount"
              className="block text-xs font-semibold text-slate-700"
            >
              Target Wajib per Minggu (Rp)
            </label>
            <input
              id="setting-weekly-target-amount"
              type="number"
              min={0}
              step={1}
              value={weeklyTargetAmount}
              onChange={(e) => setWeeklyTargetAmount(e.target.value)}
              placeholder="Contoh: 5000"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Patokan lunas mingguan & filter Sudah Bayar per minggu (Preview:{' '}
              <strong className="font-mono-tabular text-slate-900">
                {formatRupiah(Number(weeklyTargetAmount) || 0)}/minggu
              </strong>
              )
            </p>
          </div>
        </div>

        {/* Logos, Top Gallery Photo & Background Watermark Photo Section */}
        <div className="mt-7 border-t border-slate-100 pt-5 dark:border-slate-800">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Logo Sekolah, Logo Jurusan, Foto Galeri Kelas & Watermark Latar
          </h4>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Penggantian foto hanya dapat dilakukan di Panel Admin. Foto Galeri Kelas dan Foto
            Watermark Latar Belakang terpisah sehingga keduanya dapat diatur masing-masing.
          </p>

          {uploadError && (
            <p role="alert" className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
              {uploadError}
            </p>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* School Logo */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                <SchoolLogo src={schoolLogoUrl} alt="Preview Logo Sekolah" className="h-12 w-12" />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Logo Sekolah</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tampil di navbar atas
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unggah Logo Sekolah</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleFileUpload(e, 256, setSchoolLogoUrl)}
                  />
                </label>
                <input
                  type="url"
                  value={schoolLogoUrl.startsWith('data:') ? '' : schoolLogoUrl}
                  onChange={(e) => setSchoolLogoUrl(e.target.value)}
                  placeholder="Atau tempel URL gambar logo..."
                  aria-label="URL Logo Sekolah"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                {schoolLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setSchoolLogoUrl('')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Gunakan logo bawaan</span>
                  </button>
                )}
              </div>
            </div>

            {/* Department/Class Logo */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                <DepartmentLogo
                  src={departmentLogoUrl}
                  alt="Preview Logo Jurusan"
                  className="h-12 w-12"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Logo Jurusan / Kelas
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tampil di navbar & ikon tab browser · Tekan 5x untuk buka Admin
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unggah Logo Jurusan</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleFileUpload(e, 256, setDepartmentLogoUrl)}
                  />
                </label>
                <input
                  type="url"
                  value={departmentLogoUrl.startsWith('data:') ? '' : departmentLogoUrl}
                  onChange={(e) => setDepartmentLogoUrl(e.target.value)}
                  placeholder="Atau tempel URL logo jurusan..."
                  aria-label="URL Logo Jurusan"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                {departmentLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setDepartmentLogoUrl('')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Gunakan logo bawaan</span>
                  </button>
                )}
              </div>
            </div>

            {/* 1. Top Gallery Photo */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                {galleryPhotoUrl ? (
                  <img
                    src={galleryPhotoUrl}
                    alt="Preview Foto Galeri Kelas"
                    referrerPolicy="no-referrer"
                    className="h-12 w-16 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                  />
                ) : (
                  <span className="inline-flex h-12 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                    <ImageIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                )}
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Foto Galeri Kelas (Atas)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tampil pada bingkai galeri utama
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unggah Foto Galeri Kelas</span>
                  <input
                    data-testid="admin-upload-gallery-photo"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleFileUpload(e, 1200, setGalleryPhotoUrl)}
                  />
                </label>
                <input
                  type="url"
                  value={
                    galleryPhotoUrl.startsWith('data:') ||
                    galleryPhotoUrl === DEFAULT_GALLERY_PHOTO_URL
                      ? ''
                      : galleryPhotoUrl
                  }
                  onChange={(e) => setGalleryPhotoUrl(e.target.value)}
                  placeholder="Atau tempel URL foto galeri..."
                  aria-label="URL Foto Galeri Kelas"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                {galleryPhotoUrl && galleryPhotoUrl !== DEFAULT_GALLERY_PHOTO_URL && (
                  <button
                    type="button"
                    onClick={() => setGalleryPhotoUrl(DEFAULT_GALLERY_PHOTO_URL)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Gunakan foto galeri bawaan</span>
                  </button>
                )}
              </div>
            </div>

            {/* 2. Background Watermark Photo */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                {watermarkPhotoUrl ? (
                  <img
                    src={watermarkPhotoUrl}
                    alt="Preview Watermark Latar"
                    referrerPolicy="no-referrer"
                    className="h-12 w-16 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                  />
                ) : (
                  <span className="inline-flex h-12 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                    <ImageIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                )}
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Foto Watermark Latar Belakang
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {watermarkOpacity === 0
                      ? 'Watermark Nonaktif (Polos)'
                      : `Transparansi Watermark: ${watermarkOpacity}%`}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-2.5">
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unggah Foto Watermark</span>
                  <input
                    data-testid="admin-upload-watermark-photo"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleFileUpload(e, 1200, setWatermarkPhotoUrl)}
                  />
                </label>
                <input
                  type="url"
                  value={
                    watermarkPhotoUrl.startsWith('data:') ||
                    watermarkPhotoUrl === DEFAULT_WATERMARK_PHOTO_URL
                      ? ''
                      : watermarkPhotoUrl
                  }
                  onChange={(e) => setWatermarkPhotoUrl(e.target.value)}
                  placeholder="Atau tempel URL foto watermark..."
                  aria-label="URL Foto Watermark Latar"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <div className="flex items-center justify-between gap-2 pt-1">
                  <label
                    htmlFor="watermark-opacity"
                    className="text-[11px] text-slate-500 dark:text-slate-400"
                  >
                    Kejelasan Watermark:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="watermark-opacity"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                      className="w-24 accent-emerald-600"
                    />
                    <span className="w-8 text-right text-[11px] font-semibold text-emerald-700">
                      {watermarkOpacity}%
                    </span>
                  </div>
                </div>
                {watermarkPhotoUrl && watermarkPhotoUrl !== DEFAULT_WATERMARK_PHOTO_URL && (
                  <button
                    type="button"
                    onClick={() => setWatermarkPhotoUrl(DEFAULT_WATERMARK_PHOTO_URL)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Gunakan watermark bawaan</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Announcement */}
        <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
          <label
            htmlFor="setting-announcement"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Teks Pengumuman Halaman Publik
          </label>
          <textarea
            id="setting-announcement"
            rows={3}
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            placeholder="Tulis pengumuman jadwal penarikan kas atau catatan penting untuk siswa..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {/* Developer & Contact */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="setting-dev-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nama Developer
            </label>
            <input
              id="setting-dev-name"
              type="text"
              value={developerName}
              onChange={(e) => setDeveloperName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-dev-ig"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Instagram Developer (Username atau URL)
            </label>
            <input
              id="setting-dev-ig"
              type="text"
              value={developerInstagram}
              onChange={(e) => setDeveloperInstagram(e.target.value)}
              placeholder="Contoh: fahrialzibbran"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        {/* Auto-sync toggle */}
        <div className="mt-5 flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div>
            <label
              htmlFor="setting-autosync"
              className="block text-sm font-semibold text-slate-900 dark:text-white"
            >
              Sinkronisasi Otomatis Setoran ke Riwayat Kas
            </label>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Jika aktif, setiap setoran nominal manual siswa otomatis menambah pemasukan ke saldo
              kas dan daftar riwayat transaksi.
            </p>
          </div>
          <input
            id="setting-autosync"
            type="checkbox"
            checked={autoSyncTransaction}
            onChange={(e) => setAutoSyncTransaction(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
        </div>

        {/* Change PIN Section */}
        <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Keamanan PIN Admin & PIN Developer (/develop)
          </h4>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Baik pintu masuk Admin maupun /develop wajib verifikasi PIN dan deteksi wajah kamera (Face ID). Kosongkan kolom jika tidak ingin mengubah PIN.
          </p>

          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="setting-new-pin"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                PIN Baru Admin (Panel Bendahara)
              </label>
              <input
                id="setting-new-pin"
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 placeholder:font-sans focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="setting-confirm-pin"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Ulangi PIN Baru Admin
              </label>
              <input
                id="setting-confirm-pin"
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Ketik ulang PIN baru admin"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 placeholder:font-sans focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="setting-new-develop-pin"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                PIN Khusus Developer (/develop) — Opsional
              </label>
              <input
                id="setting-new-develop-pin"
                type="password"
                value={newDevelopPin}
                onChange={(e) => setNewDevelopPin(e.target.value)}
                placeholder={
                  settings.developPinHash || settings.developPin
                    ? 'Sudah diatur · Isi untuk mengganti'
                    : 'Bawaan sama dengan PIN Admin'
                }
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 placeholder:font-sans focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="setting-confirm-develop-pin"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Ulangi PIN Khusus Developer
              </label>
              <input
                id="setting-confirm-develop-pin"
                type="password"
                value={confirmDevelopPin}
                onChange={(e) => setConfirmDevelopPin(e.target.value)}
                placeholder="Ketik ulang PIN developer"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 placeholder:font-sans focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-xs font-semibold text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        {savedNotice && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Pengaturan berhasil disimpan dan langsung diperbarui ke halaman publik.</span>
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <button
            type="button"
            onClick={() => setIsResetDialogOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-rose-600 transition-colors min-h-[42px] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-rose-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Data Contoh</span>
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors min-h-[42px]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={isResetDialogOpen}
        title="Reset Data ke Contoh Awal?"
        message="Seluruh perubahan siswa, transaksi, logo, watermark, dan pengaturan akan dikembalikan ke data awal demo (termasuk PIN kembali ke 123456)."
        confirmLabel="Ya, Reset Data"
        onConfirm={() => {
          onResetAllData();
          setIsResetDialogOpen(false);
        }}
        onCancel={() => setIsResetDialogOpen(false)}
      />
    </div>
  );
}
