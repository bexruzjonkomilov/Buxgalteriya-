import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Plus,
  ReceiptText,
  Settings,
  X,
} from 'lucide-react';
import { AccountsTab } from './components/AccountsTab';
import { InvoicesTab } from './components/InvoicesTab';
import { JournalModal } from './components/JournalModal';
import { JournalTab } from './components/JournalTab';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ReportsTab } from './components/ReportsTab';
import { SettingsTab } from './components/SettingsTab';
import { ThemeModeSwitch, applyThemePreference, getSavedThemePreference } from './components/ThemeModeSwitch';
import type { AccountingBootstrapPayload } from './types';

type NavTab = 'overview' | 'journal' | 'accounts' | 'invoices' | 'reports' | 'settings';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Boshqaruv paneli', icon: LayoutDashboard },
  { id: 'journal', label: 'Operatsiyalar jurnali', icon: BookOpen },
  { id: 'accounts', label: 'Schyotlar rejasi', icon: FileSpreadsheet },
  { id: 'invoices', label: 'Hisob-fakturalar', icon: ReceiptText },
  { id: 'reports', label: 'Moliyaviy hisobotlar', icon: BarChart3 },
  { id: 'settings', label: 'Korxona sozlamalari', icon: Settings },
];

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-[#0B111A] p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Kutilmagan xatolik yuz berdi
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [orgId, setOrgId] = useState<number | undefined>(() => {
    try {
      const saved = localStorage.getItem('hisobpro_org_id');
      return saved ? Number(saved) : undefined;
    } catch {
      return undefined;
    }
  });
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<AccountingBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showJournalModal, setShowJournalModal] = useState(false);

  useEffect(() => {
    applyThemePreference(getSavedThemePreference());
  }, []);

  const fetchAccountingData = useCallback(async () => {
    try {
      setError('');
      const params = new URLSearchParams();
      if (orgId) params.set('orgId', String(orgId));
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`/api/accounting/bootstrap?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Buxgalteriya ma’lumotlarini yuklashda xatolik.');
      }
      setData(json as AccountingBootstrapPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Server bilan ulanishda xatolik.');
    } finally {
      setLoading(false);
    }
  }, [orgId, fromDate, toDate]);

  useEffect(() => {
    fetchAccountingData();
  }, [fetchAccountingData]);

  const handleSwitchOrg = (nextOrgId: number) => {
    setOrgId(nextOrgId);
    try {
      localStorage.setItem('hisobpro_org_id', String(nextOrgId));
    } catch {
      // ignore
    }
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Boshqaruv paneli';

  return (
    <AppErrorBoundary>
      <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#0B111A] text-slate-900 dark:text-slate-100">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-display font-extrabold text-base">
                H
              </div>
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                HisobPro
              </span>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {data && (
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                  {data.activeOrg.name}
                </span>
              </div>
              <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 pl-5">
                STIR: {data.activeOrg.stir || '—'} · {data.activeOrg.currency}
              </div>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="relative w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col">
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  HisobPro
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        active
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline text-slate-400 truncate max-w-[200px]">
                  {data?.activeOrg.name || 'Buxgalteriya'}
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
                <h1 className="font-display font-bold text-slate-900 dark:text-white truncate">
                  {currentNavLabel}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <ThemeModeSwitch compact />
              {data && (
                <button
                  type="button"
                  onClick={() => setShowJournalModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Yangi provodka
                </button>
              )}
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
            {loading ? (
              <div className="space-y-5 animate-pulse">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  ))}
                </div>
                <div className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            ) : error || !data ? (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  {error || 'Ma’lumotlarni yuklab bo‘lmadi.'}
                </p>
                <button
                  type="button"
                  onClick={() => fetchAccountingData()}
                  className="rounded-lg bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
                >
                  Qayta urinish
                </button>
              </div>
            ) : (
              <>
                {activeTab === 'overview' && (
                  <OverviewDashboard
                    data={data}
                    onNewEntry={() => setShowJournalModal(true)}
                    onOpenTab={(t) => setActiveTab(t)}
                  />
                )}
                {activeTab === 'journal' && (
                  <JournalTab
                    entries={data.entries}
                    onNewEntry={() => setShowJournalModal(true)}
                    onRefresh={fetchAccountingData}
                  />
                )}
                {activeTab === 'accounts' && (
                  <AccountsTab
                    orgId={data.activeOrg.id}
                    accounts={data.accounts}
                    entries={data.entries}
                    onRefresh={fetchAccountingData}
                  />
                )}
                {activeTab === 'invoices' && (
                  <InvoicesTab
                    org={data.activeOrg}
                    invoices={data.invoices}
                    counterparties={data.counterparties}
                    onRefresh={fetchAccountingData}
                  />
                )}
                {activeTab === 'reports' && (
                  <ReportsTab
                    data={data}
                    fromDate={fromDate}
                    toDate={toDate}
                    onDateRangeChange={(f, t) => {
                      setFromDate(f);
                      setToDate(t);
                    }}
                  />
                )}
                {activeTab === 'settings' && (
                  <SettingsTab
                    org={data.activeOrg}
                    organizations={data.organizations}
                    onSwitchOrg={handleSwitchOrg}
                    onRefresh={fetchAccountingData}
                  />
                )}
              </>
            )}
          </main>
        </div>

        {/* Global New Journal Entry Modal */}
        {showJournalModal && data && (
          <JournalModal
            orgId={data.activeOrg.id}
            accounts={data.accounts}
            counterparties={data.counterparties}
            onClose={() => setShowJournalModal(false)}
            onSaved={fetchAccountingData}
          />
        )}
      </div>
    </AppErrorBoundary>
  );
}
