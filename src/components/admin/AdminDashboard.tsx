import { useState } from 'react';
import { Receipt, ShoppingBag, Users } from 'lucide-react';
import { DashboardSummary, KasData, TransactionType } from '../../types/kas';
import { WeekRange } from '../../utils/kasLogic';
import { FinancialOverviewSection } from '../FinancialOverviewSection';
import { WordRevealTitle } from '../WordRevealTitle';
import { AdminStudentsTab } from './AdminStudentsTab';
import { AdminExpensesTab } from './AdminExpensesTab';
import { AdminTransactionsTab } from './AdminTransactionsTab';

type AdminTab = 'students' | 'expenses' | 'transactions';

interface AdminDashboardProps {
  data: KasData;
  summary: DashboardSummary;
  weekRange: WeekRange;
  weekOffset: number;
  onChangeWeekOffset: (nextOffset: number) => void;
  onAddStudentPayment: (
    studentId: string,
    payload: { amount: number; date: string; note?: string }
  ) => void;
  onRemoveStudentPayment: (studentId: string, paymentId: string) => void;
  onAddStudent: (payload: { absen: number; name: string }) => void;
  onEditStudent: (studentId: string, payload: { absen: number; name: string }) => void;
  onDeleteStudent: (studentId: string) => void;
  onAddTransaction: (payload: {
    date: string;
    type: TransactionType;
    category: string;
    description: string;
    amount: number;
  }) => void;
  onEditTransaction: (
    id: string,
    payload: {
      date: string;
      type: TransactionType;
      category: string;
      description: string;
      amount: number;
    }
  ) => void;
  onDeleteTransaction: (id: string) => void;
}

export function AdminDashboard({
  data,
  summary,
  weekRange,
  weekOffset,
  onChangeWeekOffset,
  onAddStudentPayment,
  onRemoveStudentPayment,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('students');

  return (
    <div className="space-y-6" data-testid="admin-dashboard">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Dashboard Pengelola · {data.settings.schoolName} · {data.settings.className}
          </p>
          <WordRevealTitle
            as="h1"
            text="Manajemen Uang Kas"
            className="mt-1 text-2xl font-bold tracking-tight text-slate-900"
          />
        </div>
      </div>

      {/* Real-time Financial Table & Growth Chart */}
      <FinancialOverviewSection
        summary={summary}
        transactions={data.transactions}
        weekRange={weekRange}
      />

      {/* Admin Navigation Tabs (Treasurer Operations Only) */}
      <div
        role="tablist"
        aria-label="Menu panel admin"
        className="grid grid-cols-1 gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-1.5 backdrop-blur-xs sm:inline-flex"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'students'}
          onClick={() => setActiveTab('students')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap min-h-[42px] ${
            activeTab === 'students'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Pembayaran Siswa</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'expenses'}
          onClick={() => setActiveTab('expenses')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap min-h-[42px] ${
            activeTab === 'expenses'
              ? 'bg-red-600 text-white'
              : 'text-slate-600 hover:bg-red-50 hover:text-red-700'
          }`}
        >
          <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Pengeluaran</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'transactions'}
          onClick={() => setActiveTab('transactions')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap min-h-[42px] ${
            activeTab === 'transactions'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Transaksi Kas</span>
        </button>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'students' && (
        <AdminStudentsTab
          students={data.students}
          settings={data.settings}
          weekRange={weekRange}
          weekOffset={weekOffset}
          onChangeWeekOffset={onChangeWeekOffset}
          onAddStudentPayment={onAddStudentPayment}
          onRemoveStudentPayment={onRemoveStudentPayment}
          onAddStudent={onAddStudent}
          onEditStudent={onEditStudent}
          onDeleteStudent={onDeleteStudent}
        />
      )}

      {activeTab === 'expenses' && (
        <AdminExpensesTab
          transactions={data.transactions}
          currentBalance={summary.totalBalance}
          totalExpense={summary.totalExpense}
          onAddTransaction={onAddTransaction}
          onEditTransaction={onEditTransaction}
          onDeleteTransaction={onDeleteTransaction}
        />
      )}

      {activeTab === 'transactions' && (
        <AdminTransactionsTab
          transactions={data.transactions}
          onAddTransaction={onAddTransaction}
          onEditTransaction={onEditTransaction}
          onDeleteTransaction={onDeleteTransaction}
        />
      )}
    </div>
  );
}
