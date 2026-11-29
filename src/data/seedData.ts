import { KasData } from '../types/kas';

export const DEFAULT_GALLERY_PHOTO_URL = '/assets/images/class_gallery_default.jpg';
export const DEFAULT_WATERMARK_PHOTO_URL = '/assets/images/classroom_watermark_bg.jpg';
export const DEFAULT_CLASS_PHOTO_URL = DEFAULT_GALLERY_PHOTO_URL;

export const SEED_KAS_DATA: KasData = {
  settings: {
    className: 'XI RPL 2',
    departmentName: 'Rekayasa Perangkat Lunak',
    schoolName: 'SMK Negeri 1 Nusantara',
    academicYear: '2026/2027',
    treasurerName: 'Nadia Azzahra',
    developerName: 'Fahri Alzibbran',
    developerInstagram: 'fahrialzibbran',
    weeklyFee: 5000,
    activeWeeks: 8,
    periodLabel: 'Minggu',
    announcement:
      'Data kas sudah dipindahkan dari buku kas fisik ke sistem digital. Pembayaran kas dapat dicicil atau dibayar langsung sesuai kemampuan, dan setiap setoran tercatat otomatis beserta tanggalnya.',
    autoSyncTransaction: true,
    adminPin: '123456',
    schoolLogoUrl: '',
    departmentLogoUrl: '',
    galleryPhotoUrl: DEFAULT_GALLERY_PHOTO_URL,
    watermarkPhotoUrl: DEFAULT_WATERMARK_PHOTO_URL,
    watermarkOpacity: 55,
    watermarkTextMode: 'auto',
  },
  students: [
    {
      id: 'stu-01',
      absen: 1,
      name: 'Aditya Pratama',
      payments: [
        { id: 'pay-01a', date: '2026-10-05', amount: 20000, note: 'Pindahan buku kas (M1–M4)' },
        { id: 'pay-01b', date: '2026-11-02', amount: 20000, note: 'Pelunasan M5–M8' },
      ],
    },
    {
      id: 'stu-02',
      absen: 2,
      name: 'Alya Putri Ramadhani',
      payments: [
        { id: 'pay-02a', date: '2026-10-05', amount: 15000, note: 'Pindahan buku kas' },
        { id: 'pay-02b', date: '2026-10-26', amount: 10000, note: 'Setoran tunai' },
        { id: 'pay-02c', date: '2026-11-16', amount: 10000, note: 'Setoran tunai' },
      ],
    },
    {
      id: 'stu-03',
      absen: 3,
      name: 'Bagas Dwi Saputra',
      payments: [
        { id: 'pay-03a', date: '2026-10-12', amount: 25000, note: 'Pindahan buku kas' },
        { id: 'pay-03b', date: '2026-11-23', amount: 15000, note: 'Pelunasan kas' },
      ],
    },
    {
      id: 'stu-04',
      absen: 4,
      name: 'Citra Ayu Lestari',
      payments: [
        { id: 'pay-04a', date: '2026-10-05', amount: 20000, note: 'Pindahan buku kas' },
        { id: 'pay-04b', date: '2026-11-09', amount: 10000, note: 'Setoran tunai' },
      ],
    },
    {
      id: 'stu-05',
      absen: 5,
      name: 'Dimas Fajar Nugroho',
      payments: [
        { id: 'pay-05a', date: '2026-10-05', amount: 40000, note: 'Bayar lunas 8 minggu' },
      ],
    },
    {
      id: 'stu-06',
      absen: 6,
      name: 'Eka Wulandari',
      payments: [
        { id: 'pay-06a', date: '2026-10-12', amount: 15000, note: 'Pindahan buku kas' },
        { id: 'pay-06b', date: '2026-11-02', amount: 10000, note: 'Cicilan kas' },
      ],
    },
    {
      id: 'stu-07',
      absen: 7,
      name: 'Farhan Hakim',
      payments: [
        { id: 'pay-07a', date: '2026-10-19', amount: 20000, note: 'Pindahan buku kas' },
        { id: 'pay-07b', date: '2026-11-16', amount: 20000, note: 'Pelunasan kas' },
      ],
    },
    {
      id: 'stu-08',
      absen: 8,
      name: 'Gita Maharani',
      payments: [
        { id: 'pay-08a', date: '2026-10-12', amount: 20000, note: 'Pindahan buku kas' },
        { id: 'pay-08b', date: '2026-11-16', amount: 15000, note: 'Setoran tunai' },
      ],
    },
    {
      id: 'stu-09',
      absen: 9,
      name: 'Hendra Wijaya',
      payments: [
        { id: 'pay-09a', date: '2026-10-26', amount: 20000, note: 'Pindahan buku kas' },
      ],
    },
    {
      id: 'stu-10',
      absen: 10,
      name: 'Indah Permata Sari',
      payments: [
        { id: 'pay-10a', date: '2026-10-05', amount: 20000, note: 'Pindahan buku kas' },
        { id: 'pay-10b', date: '2026-11-09', amount: 20000, note: 'Pelunasan kas' },
      ],
    },
    {
      id: 'stu-11',
      absen: 11,
      name: 'Joko Susilo',
      payments: [],
    },
    {
      id: 'stu-12',
      absen: 12,
      name: 'Kartika Dewi',
      payments: [
        { id: 'pay-12a', date: '2026-10-19', amount: 25000, note: 'Pindahan buku kas' },
        { id: 'pay-12b', date: '2026-11-23', amount: 15000, note: 'Pelunasan kas' },
      ],
    },
    {
      id: 'stu-13',
      absen: 13,
      name: 'Muhammad Rizki',
      payments: [
        { id: 'pay-13a', date: '2026-10-19', amount: 20000, note: 'Pindahan buku kas' },
        { id: 'pay-13b', date: '2026-11-09', amount: 10000, note: 'Setoran tunai' },
      ],
    },
    {
      id: 'stu-14',
      absen: 14,
      name: 'Nadia Azzahra',
      payments: [
        { id: 'pay-14a', date: '2026-10-05', amount: 20000, note: 'Pindahan buku kas' },
        { id: 'pay-14b', date: '2026-11-02', amount: 20000, note: 'Pelunasan kas' },
      ],
    },
    {
      id: 'stu-15',
      absen: 15,
      name: 'Omar Fadhilah',
      payments: [
        { id: 'pay-15a', date: '2026-10-19', amount: 15000, note: 'Pindahan buku kas' },
      ],
    },
    {
      id: 'stu-16',
      absen: 16,
      name: 'Putri Melati',
      payments: [
        { id: 'pay-16a', date: '2026-10-12', amount: 20000, note: 'Pindahan buku kas' },
        { id: 'pay-16b', date: '2026-11-16', amount: 20000, note: 'Pelunasan kas' },
      ],
    },
    {
      id: 'stu-17',
      absen: 17,
      name: 'Raka Mahendra',
      payments: [
        { id: 'pay-17a', date: '2026-10-26', amount: 25000, note: 'Pindahan buku kas' },
        { id: 'pay-17b', date: '2026-11-23', amount: 10000, note: 'Setoran tunai' },
      ],
    },
    {
      id: 'stu-18',
      absen: 18,
      name: 'Sinta Kusuma',
      payments: [
        { id: 'pay-18a', date: '2026-10-12', amount: 15000, note: 'Pindahan buku kas' },
        { id: 'pay-18b', date: '2026-11-09', amount: 15000, note: 'Setoran tunai' },
      ],
    },
  ],
  transactions: [
    {
      id: 'trx-seed-1',
      date: '2026-10-05',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Rekap Pindahan Buku Kas Tahap 1 (Aditya, Alya, Citra, Dimas, Indah, Nadia)',
      amount: 135000,
    },
    {
      id: 'trx-e1',
      date: '2026-10-08',
      type: 'expense',
      category: 'Alat Tulis',
      description: 'Beli Spidol Snowman (4 pcs) & Penghapus Papan',
      amount: 35000,
    },
    {
      id: 'trx-seed-2',
      date: '2026-10-12',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Rekap Pindahan Buku Kas Tahap 2 (Bagas, Eka, Gita, Putri, Sinta)',
      amount: 95000,
    },
    {
      id: 'trx-seed-3',
      date: '2026-10-19',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Rekap Pindahan Buku Kas Tahap 3 (Farhan, Kartika, Rizki, Omar)',
      amount: 80000,
    },
    {
      id: 'trx-e2',
      date: '2026-10-22',
      type: 'expense',
      category: 'Akademik',
      description: 'Fotokopi Modul Praktikum Basis Data (18 Eksemplar)',
      amount: 68000,
    },
    {
      id: 'trx-seed-4',
      date: '2026-10-26',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Setoran Kas Siswa (Alya, Hendra, Raka)',
      amount: 55000,
    },
    {
      id: 'trx-e3',
      date: '2026-10-29',
      type: 'expense',
      category: 'Kebersihan',
      description: 'Beli Sapu Ijuk, Pel Lantai & Cairan Pembersih',
      amount: 55000,
    },
    {
      id: 'trx-seed-5',
      date: '2026-11-02',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Setoran Kas Siswa (Aditya, Eka, Nadia)',
      amount: 50000,
    },
    {
      id: 'trx-i1',
      date: '2026-11-05',
      type: 'income',
      category: 'Dana Kelas',
      description: 'Hadiah Juara 2 Lomba Kebersihan Kelas',
      amount: 100000,
    },
    {
      id: 'trx-seed-6',
      date: '2026-11-09',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Setoran Kas Siswa (Citra, Indah, Rizki, Sinta)',
      amount: 55000,
    },
    {
      id: 'trx-e4',
      date: '2026-11-12',
      type: 'expense',
      category: 'Perlengkapan',
      description: 'Kertas HVS A4 1 Rim & Tinta Printer Tugas Kelompok',
      amount: 82000,
    },
    {
      id: 'trx-seed-7',
      date: '2026-11-16',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Setoran Kas Siswa (Alya, Farhan, Gita, Putri)',
      amount: 65000,
    },
    {
      id: 'trx-e5',
      date: '2026-11-20',
      type: 'expense',
      category: 'Dekorasi',
      description: 'Karton, Lem & Spanduk Jadwal Piket Mading Kelas',
      amount: 45000,
    },
    {
      id: 'trx-seed-8',
      date: '2026-11-23',
      type: 'income',
      category: 'Iuran Kas',
      description: 'Setoran Kas Siswa (Bagas, Kartika, Raka)',
      amount: 40000,
    },
  ],
  updatedAt: '2026-11-29T08:00:00.000Z',
};
