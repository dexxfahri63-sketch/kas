export type PaymentStatus = 'lunas' | 'sebagian' | 'belum';

export type StudentFilterStatus = 'all' | 'paid' | 'unpaid';

export type StudentSortOption = 'absen' | 'name' | 'status';

export type TransactionType = 'income' | 'expense';

export type TransactionFilterType = 'all' | TransactionType;

export interface StudentPayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  note?: string;
}

export interface Student {
  id: string;
  absen: number;
  name: string;
  payments: StudentPayment[];
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  linkedStudentId?: string;
  linkedPaymentId?: string;
}

export type WatermarkTextMode = 'auto' | 'dark-text' | 'light-text';

export type AdaptiveTextContrast = 'default' | 'on-light-photo' | 'on-dark-photo';

export interface KasSettings {
  className: string;
  departmentName: string;
  schoolName: string;
  academicYear: string;
  treasurerName: string;
  developerName: string;
  developerInstagram: string;
  targetAmount: number;
  weeklyTargetAmount?: number;
  weeklyFee?: number;
  activeWeeks?: number;
  periodLabel?: string;
  announcement: string;
  autoSyncTransaction: boolean;
  adminPin: string;
  adminPinHash?: string;
  developPin?: string;
  developPinHash?: string;
  schoolLogoUrl: string;
  departmentLogoUrl: string;
  galleryPhotoUrl: string;
  watermarkPhotoUrl: string;
  watermarkOpacity: number; // 0 to 100 (%)
  watermarkTextMode: WatermarkTextMode;
}

export type AdminPortalTarget = 'admin' | 'develop';

export type AdminLoginAttemptStatus =
  | 'pin_failed'
  | 'pin_passed_pending_face'
  | 'face_denied'
  | 'face_not_detected'
  | 'login_success';

export interface AdminSecurityLocationInfo {
  status: 'gps_captured' | 'permission_denied' | 'unavailable';
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  addressLabel?: string;
  timezone: string;
  mapsUrl?: string;
}

export interface AdminSecurityDeviceInfo {
  deviceLabel: string;
  os: string;
  browser: string;
  screen: string;
  timezone: string;
  platform: string;
  isMobile: boolean;
  userAgent: string;
}

export interface AdminSecurityGoogleInfo {
  status: 'verified_google' | 'not_signed_in';
  email: string;
  displayName: string;
  uid?: string;
  photoUrl?: string;
}

export interface AdminLoginAttemptLog {
  id: string;
  timestamp: string; // ISO string
  targetPortal?: AdminPortalTarget;
  status: AdminLoginAttemptStatus;
  pinInput: string;
  pinMatched: boolean;
  googleAccount: AdminSecurityGoogleInfo;
  deviceInfo: AdminSecurityDeviceInfo;
  locationInfo?: AdminSecurityLocationInfo;
  facePhotoDataUrl?: string;
  faceConfidence?: number;
  note?: string;
}

export interface KasData {
  settings: KasSettings;
  students: Student[];
  transactions: Transaction[];
  securityLogs: AdminLoginAttemptLog[];
  updatedAt: string;
}

export interface StudentMetrics {
  totalPaid: number;
  targetAmount: number;
  totalDue: number;
  paymentCount: number;
  lastPaymentDate: string | null;
  overallStatus: PaymentStatus;
  overallStatusLabel: string;
  weeklyPaid: number;
  weeklyTargetAmount: number;
  weeklyDue: number;
  weeklyPaymentCount: number;
  status: PaymentStatus;
  statusLabel: string;
}

export interface DashboardSummary {
  totalBalance: number;
  totalIncome: number;
  totalExpense: number;
  paidStudentsCount: number;
  partialStudentsCount: number;
  unpaidStudentsCount: number;
  totalStudentsCount: number;
  paidPercentage: number;
  totalReceivables: number;
  weeklyReceivables: number;
  targetReachedStudentsCount: number;
}

export interface BalanceHistoryPoint {
  id: string;
  date: string;
  label: string;
  description: string;
  delta: number;
  balance: number;
}
