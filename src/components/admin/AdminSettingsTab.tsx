import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { DEFAULT_GALLERY_PHOTO_URL, DEFAULT_WATERMARK_PHOTO_URL } from '../../data/seedData';
import { KasSettings } from '../../types/kas';
import { resizeImageToDataUrl } from '../../utils/imageUpload';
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

  const [weeklyFee, setWeeklyFee] = useState(String(settings.weeklyFee));
  const [activeWeeks, setActiveWeeks] = useState(String(settings.activeWeeks));
  const [periodLabel, setPeriodLabel] = useState(settings.periodLabel);
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [autoSyncTransaction, setAutoSyncTransaction] = useState(settings.autoSyncTransaction);

  const [schoolLogoUrl, setSchoolLogoUrl] = useState(settings.schoolLogoUrl);
  const [departmentLogoUrl, setDepartmentLogoUrl] = useState(settings.departmentLogoUrl);
  const [galleryPhotoUrl, setGalleryPhotoUrl] = useState(settings.galleryPhotoUrl);
  const [watermarkPhotoUrl, setWatermarkPhotoUrl] = useState(settings.watermarkPhotoUrl);
  const [watermarkOpacity, setWatermarkOpacity] = useState(settings.watermarkOpacity ?? 55);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);

  useEffect(() => {
    setClassName(settings.className);
    setDepartmentName(settings.departmentName);
    setSchoolName(settings.schoolName);
    setAcademicYear(settings.academicYear);
    setTreasurerName(settings.treasurerName);
    setDeveloperName(settings.developerName);
    setDeveloperInstagram(settings.developerInstagram);
    setWeeklyFee(String(settings.weeklyFee));
    setActiveWeeks(String(settings.activeWeeks));
    setPeriodLabel(settings.periodLabel);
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);

    const parsedFee = Number(weeklyFee);
    const parsedWeeks = Number(activeWeeks);

    if (!className.trim()) {
      setError('Nama kelas wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedFee) || parsedFee <= 0) {
      setError('Nominal kas referensi per periode harus lebih dari Rp 0.');
      return;
    }
    if (!Number.isInteger(parsedWeeks) || parsedWeeks < 1 || parsedWeeks > 52) {
      setError('Jumlah periode aktif harus antara 1 sampai 52.');
      return;
    }

    let finalPin = settings.adminPin;
    if (newPin.trim().length > 0 || confirmPin.trim().length > 0) {
      if (newPin.trim().length < 4) {
        setError('PIN baru minimal 4 karakter.');
        return;
      }
      if (newPin.trim() !== confirmPin.trim()) {
        setError('Konfirmasi PIN baru tidak cocok.');
        return;
      }
      finalPin = newPin.trim();
    }

    onSaveSettings({
      className: className.trim(),
      departmentName: departmentName.trim() || 'Jurusan',
      schoolName: schoolName.trim() || 'Sekolah',
      academicYear: academicYear.trim() || '2026/2027',
      treasurerName: treasurerName.trim() || 'Bendahara Kelas',
      developerName: developerName.trim() || 'Fahri Alzibbran',
      developerInstagram: developerInstagram.trim() || 'fahrialzibbran',
      weeklyFee: Math.round(parsedFee),
      activeWeeks: parsedWeeks,
      periodLabel: periodLabel.trim() || 'Minggu',
      announcement: announcement.trim(),
      autoSyncTransaction,
      adminPin: finalPin,
      schoolLogoUrl: schoolLogoUrl.trim(),
      departmentLogoUrl: departmentLogoUrl.trim(),
      galleryPhotoUrl: galleryPhotoUrl.trim() || DEFAULT_GALLERY_PHOTO_URL,
      watermarkPhotoUrl: watermarkPhotoUrl.trim() || DEFAULT_WATERMARK_PHOTO_URL,
      watermarkOpacity: Math.min(100, Math.max(0, watermarkOpacity)),
      watermarkTextMode: settings.watermarkTextMode || 'auto',
    });

    setNewPin('');
    setConfirmPin('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3500);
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
              htmlFor="setting-period-label"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Label Periode
            </label>
            <select
              id="setting-period-label"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="Minggu">Minggu</option>
              <option value="Bulan">Bulan</option>
              <option value="Pertemuan">Pertemuan</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="setting-fee"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Iuran Referensi per Periode (Rp)
            </label>
            <input
              id="setting-fee"
              type="number"
              min={1}
              step={1}
              value={weeklyFee}
              onChange={(e) => setWeeklyFee(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="setting-weeks"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Jumlah Periode Target (1–52)
            </label>
            <input
              id="setting-weeks"
              type="number"
              min={1}
              max={52}
              value={activeWeeks}
              onChange={(e) => setActiveWeeks(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-mono-tabular text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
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
                    Tekan 3x untuk buka Admin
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
                    onChange={(e) => handleFileUpload(e, 1440, setGalleryPhotoUrl)}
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
                    onChange={(e) => handleFileUpload(e, 1440, setWatermarkPhotoUrl)}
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
            Keamanan & Ganti PIN Admin
          </h4>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Kosongkan jika tidak ingin mengubah PIN saat ini.
          </p>

          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="setting-new-pin"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                PIN / Password Baru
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
                Ulangi PIN Baru
              </label>
              <input
                id="setting-confirm-pin"
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Ketik ulang PIN baru"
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
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors min-h-[42px]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Simpan Pengaturan</span>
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
