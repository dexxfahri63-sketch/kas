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
  weeklyFee?: number;
  activeWeeks?: number;
  periodLabel?: string;
  announcement: string;
  autoSyncTransaction: boolean;
  adminPin: string;
  schoolLogoUrl: string;
  departmentLogoUrl: string;
  galleryPhotoUrl: string;
  watermarkPhotoUrl: string;
  watermarkOpacity: number; // 0 to 100 (%)
  watermarkTextMode: WatermarkTextMode;
}

export interface KasData {
  settings: KasSettings;
  students: Student[];
  transactions: Transaction[];
  updatedAt: string;
}

export interface StudentMetrics {
  totalPaid: number;
  targetAmount: number;
  totalDue: number;
  paymentCount: number;
  lastPaymentDate: string | null;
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
}

export interface BalanceHistoryPoint {
  id: string;
  date: string;
  label: string;
  description: string;
  delta: number;
  balance: number;
}
