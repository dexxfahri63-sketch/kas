import { useMemo, useState } from 'react';
import { Settings, ShieldAlert, Terminal } from 'lucide-react';
import { KasData, KasSettings } from '../../types/kas';
import { summarizeSecurityLogs } from '../../utils/securityLogLogic';
import { WordRevealTitle } from '../WordRevealTitle';
import { AdminSecurityTab } from '../admin/AdminSecurityTab';
import { AdminSettingsTab } from '../admin/AdminSettingsTab';

type DevelopTab = 'security' | 'settings';

interface DevelopDashboardProps {
  data: KasData;
  onSaveSettings: (nextSettings: KasSettings) => void;
  onResetAllData: () => void;
  onDeleteSecurityLog: (logId: string) => void;
  onClearSecurityLogs: () => void;
  onNavigateAdmin: () => void;
}

export function DevelopDashboard({
  data,
  onSaveSettings,
  onResetAllData,
  onDeleteSecurityLog,
  onClearSecurityLogs,
  onNavigateAdmin,
}: DevelopDashboardProps) {
  const [activeTab, setActiveTab] = useState<DevelopTab>('security');

  const securityAlertCount = useMemo(() => {
    const stats = summarizeSecurityLogs(data.securityLogs || []);
    return stats.failedAttempts + stats.pendingFaceAttempts;
  }, [data.securityLogs]);

  return (
    <div className="space-y-6" data-testid="develop-dashboard">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Mode Developer (/develop) · {data.settings.schoolName} · {data.settings.className}
            </span>
          </p>
          <WordRevealTitle
            as="h1"
            text="Dashboard Develop & Keamanan"
            className="mt-1 text-2xl font-bold tracking-tight text-slate-900"
          />
        </div>

        <button
          type="button"
          onClick={onNavigateAdmin}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors min-h-[40px]"
        >
          <span>Buka Dashboard Admin</span>
        </button>
      </div>

      {/* Develop Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Menu panel developer"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-1.5 backdrop-blur-xs sm:inline-flex"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'security'}
          data-testid="develop-tab-security"
          onClick={() => setActiveTab('security')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap min-h-[42px] ${
            activeTab === 'security'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Log Keamanan</span>
          {securityAlertCount > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold font-mono-tabular ${
                activeTab === 'security'
                  ? 'bg-red-500 text-white'
                  : 'bg-red-100 text-red-700'
              }`}
            >
              {securityAlertCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          data-testid="develop-tab-settings"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap min-h-[42px] ${
            activeTab === 'settings'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Pengaturan</span>
        </button>
      </div>

      {/* Active Develop Tab */}
      {activeTab === 'security' && (
        <AdminSecurityTab
          logs={data.securityLogs || []}
          onDeleteLog={onDeleteSecurityLog}
          onClearLogs={onClearSecurityLogs}
        />
      )}

      {activeTab === 'settings' && (
        <AdminSettingsTab
          settings={data.settings}
          onSaveSettings={onSaveSettings}
          onResetAllData={onResetAllData}
        />
      )}
    </div>
  );
}
