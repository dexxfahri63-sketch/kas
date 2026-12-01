import { KasData } from '../types/kas';

export const DEFAULT_GALLERY_PHOTO_URL = '/assets/images/class_gallery_default.jpg';
export const DEFAULT_WATERMARK_PHOTO_URL = '/assets/images/classroom_watermark_bg.jpg';
export const DEFAULT_CLASS_PHOTO_URL = DEFAULT_GALLERY_PHOTO_URL;

const REAL_CLASS_MEMBER_NAMES = [
  'Ainiyah Faidah Azmi',
  'Ajeng Shalsya Febrianti',
  'Amim Lukman Abdul Chakim Sidik',
  'Anhar Prastyo',
  'Deri Hilmy Novandra',
  'Imam Nurhasbi Lubis',
  'Indi Sahputri',
  'Irza Dewangsa Putra',
  'Keisya Arjuna Queenzha Saragih',
  'Levina Ghesya',
  'Luthfia Nurul Hafizah Harahap',
  'M. Syafiq Al Fatih',
  'Miftahul Khairi Hasibuan',
  'Mita Humairah Nst',
  'Montaro Ravi Osaze Gulo',
  'Muhammad Arif Raja Damanik',
  'Muhamad Fajar H.M',
  'Muhammad Zaidan Padang',
  'Nesya Aulia Putri',
  'Rahmad Kuat Divanta',
  'Rameyzha Bogie Pratama',
  'Rifqi Ananda Guci',
  'Nadharatul Wardah Nst',
  'Rizqila Anindi',
  'Rizu Arsandi',
  'Sabih Jovan Yuka Bait',
  'Safira Adelia',
  'Shafina Bilqis',
  'Siti Nur Aqila Sipahutar',
  'Yasmin Aflah Shobiha Fitri',
  'Yasmine Humairah',
  'Zahwa Irdina',
  'Wardatul Zanna Lubis',
];

export const SEED_KAS_DATA: KasData = {
  settings: {
    className: 'XI RPL 2',
    departmentName: 'Rekayasa Perangkat Lunak',
    schoolName: 'SMK Negeri 3 Medan',
    academicYear: '2026/2027',
    treasurerName: 'Zahwa Irdina',
    developerName: 'Fahri Alzibbran',
    developerInstagram: 'fahrialzibbran',
    targetAmount: 50000,
    weeklyTargetAmount: 5000,
    announcement:
      'Pembayaran kas rutin dikumpulkan setiap hari Senin dan Kamis. Setiap setoran maupun pengeluaran kelas dicatat langsung dan tersinkron otomatis ke database.',
    autoSyncTransaction: true,
    adminPin: '123456',
    schoolLogoUrl: '',
    departmentLogoUrl: '',
    galleryPhotoUrl: DEFAULT_GALLERY_PHOTO_URL,
    watermarkPhotoUrl: DEFAULT_WATERMARK_PHOTO_URL,
    watermarkOpacity: 55,
    watermarkTextMode: 'auto',
  },
  students: REAL_CLASS_MEMBER_NAMES.map((name, idx) => ({
    id: `stu-${String(idx + 1).padStart(2, '0')}`,
    absen: idx + 1,
    name,
    payments: [],
  })),
  transactions: [],
  securityLogs: [],
  updatedAt: '2026-12-01T14:30:00.000Z',
};
