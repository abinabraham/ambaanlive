import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  HandCoins,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  StickyNote,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { FinanceProvider, useFinance } from './contexts/FinanceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { DebtsView } from './components/DebtsView';
import { TransactionsView } from './components/TransactionsView';
import { AccountsView } from './components/AccountsView';
import { ReportsView } from './components/ReportsView';
import { NotesView } from './components/NotesView';
import { SettingsView } from './components/SettingsView';
import { QuickEntryModal } from './components/QuickEntryModal';
import { RepaymentModal } from './components/RepaymentModal';
import { GmailAlertModal } from './components/GmailAlertModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { type EmailAlertDraft } from './services/gmailService';
import {
  AMBAAN_LOGO_PATH,
  type NavTab,
  type QuickEntryMode,
} from './types/finance';
import { type EnrichedDebt } from './utils/ledger';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'debts', label: 'Debts', icon: HandCoins },
  { id: 'transactions', label: 'Ledger', icon: BookOpen },
  { id: 'accounts', label: 'Accounts', icon: Wallet },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'notes', label: 'Notes', icon: StickyNote },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const AmbaanShell: React.FC = () => {
  const { authReady, isAuthorized } = useAuth();
  const { loading, overdueDebts, theme, toggleTheme, toasts, dismissToast } = useFinance();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [quickEntryMode, setQuickEntryMode] = useState<QuickEntryMode>('expense');
  const [selectedDebt, setSelectedDebt] = useState<EnrichedDebt | null>(null);
  const [gmailDraft, setGmailDraft] = useState<EmailAlertDraft | null>(null);

  const openQuickEntry = (mode: QuickEntryMode = 'expense') => {
    setQuickEntryMode(mode);
    setQuickEntryOpen(true);
  };

  // Keyboard shortcut: press 'n' outside inputs to launch sub-5-second Quick Entry
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'n' && !quickEntryOpen && !selectedDebt && !gmailDraft) {
        e.preventDefault();
        openQuickEntry('expense');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickEntryOpen, selectedDebt, gmailDraft]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#061325] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <img
            src={AMBAAN_LOGO_PATH}
            alt="Ambaan"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-[#D4A017]/50"
          />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Loading Ambaan...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return <AuthGate />;
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#061325] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#08162B] transition-all duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[248px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/90">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-3 min-w-0"
          >
            <img
              src={AMBAAN_LOGO_PATH}
              alt="Ambaan"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover border border-[#D4A017]/50 shrink-0"
            />
            {!sidebarCollapsed && (
              <span className="text-lg font-extrabold font-display tracking-tight text-slate-900 dark:text-white truncate">
                Ambaan
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 dark:bg-[#122647] text-slate-900 dark:text-[#F5C451]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-[#0D1E38]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}
                {!sidebarCollapsed && item.id === 'debts' && overdueDebts.length > 0 && (
                  <span className="font-mono text-xs font-bold text-red-600 dark:text-red-400">
                    {overdueDebts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800/90 space-y-2">
          <button
            type="button"
            onClick={() => void toggleTheme()}
            className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#0D1E38] whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 shrink-0 text-[#F5C451]" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-white/90 dark:bg-[#061325]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={AMBAAN_LOGO_PATH}
              alt="Ambaan"
              referrerPolicy="no-referrer"
              className="lg:hidden w-8 h-8 rounded-lg object-cover border border-[#D4A017]/50 shrink-0"
            />
            <h1 className="text-base lg:text-lg font-bold font-display text-slate-900 dark:text-white truncate">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => openQuickEntry('expense')}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Quick Entry</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {loading ? (
            <div className="space-y-4">
              <div className="h-44 rounded-2xl bg-slate-200/70 dark:bg-[#0B1B32] animate-pulse" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-[#0B1B32] animate-pulse" />
                <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-[#0B1B32] animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  onOpenQuickEntry={openQuickEntry}
                  onSelectDebt={setSelectedDebt}
                  onNavigate={setActiveTab}
                  onRequestGmailAlert={setGmailDraft}
                />
              )}
              {activeTab === 'debts' && (
                <DebtsView
                  onOpenQuickEntry={openQuickEntry}
                  onSelectDebt={setSelectedDebt}
                  onRequestGmailAlert={setGmailDraft}
                />
              )}
              {activeTab === 'transactions' && (
                <TransactionsView onOpenQuickEntry={openQuickEntry} />
              )}
              {activeTab === 'accounts' && (
                <AccountsView onOpenQuickEntry={openQuickEntry} />
              )}
              {activeTab === 'reports' && <ReportsView />}
              {activeTab === 'notes' && (
                <NotesView onRequestGmailAlert={setGmailDraft} />
              )}
              {activeTab === 'settings' && (
                <SettingsView onRequestGmailAlert={setGmailDraft} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 destinations, compact ergonomic thumb zone) */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#08162B]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-14">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center justify-center h-full ${
              activeTab === 'dashboard'
                ? 'text-[#B47B0A] dark:text-[#F5C451]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('debts')}
            className={`flex flex-col items-center justify-center h-full ${
              activeTab === 'debts'
                ? 'text-[#B47B0A] dark:text-[#F5C451]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <HandCoins className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Debts</span>
          </button>

          <button
            type="button"
            onClick={() => openQuickEntry('expense')}
            aria-label="Quick Entry"
            className="flex flex-col items-center justify-center h-full"
          >
            <span className="w-10 h-10 rounded-xl bg-[#D4A017] text-[#061325] flex items-center justify-center shadow-sm">
              <Plus className="w-5 h-5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('transactions')}
            className={`flex flex-col items-center justify-center h-full ${
              activeTab === 'transactions'
                ? 'text-[#B47B0A] dark:text-[#F5C451]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <BookOpen className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">Ledger</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            className={`flex flex-col items-center justify-center h-full ${
              ['accounts', 'reports', 'notes', 'settings'].includes(activeTab)
                ? 'text-[#B47B0A] dark:text-[#F5C451]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-0.5">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Sheet */}
      {mobileMoreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm">
          <div className="w-full rounded-t-3xl bg-white dark:bg-[#0B1B32] border-t border-slate-200 dark:border-slate-800 p-6 pb-8 space-y-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-base font-bold font-display text-slate-900 dark:text-white">
                More Sections
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {(
              [
                { id: 'accounts', label: 'Accounts', icon: Wallet },
                { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
                { id: 'notes', label: 'Notes & Reminders', icon: StickyNote },
                { id: 'settings', label: 'Settings & Gmail Alerts', icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMoreOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-[#061325] border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                >
                  <Icon className="w-5 h-5 text-[#B47B0A] dark:text-[#F5C451]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                void toggleTheme();
                setMobileMoreOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode</span>
            </button>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <QuickEntryModal
        open={quickEntryOpen}
        initialMode={quickEntryMode}
        onClose={() => setQuickEntryOpen(false)}
        onNavigateAccounts={() => setActiveTab('accounts')}
      />

      <RepaymentModal
        debt={selectedDebt}
        onClose={() => setSelectedDebt(null)}
      />

      <GmailAlertModal
        draft={gmailDraft}
        onClose={() => setGmailDraft(null)}
      />

      <OfflineIndicator />

      {/* Toast Feedback Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-18 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border ${
                t.tone === 'error'
                  ? 'bg-red-600 text-white border-red-500'
                  : t.tone === 'info'
                    ? 'bg-slate-900 text-white border-slate-700'
                    : 'bg-[#0B1B32] text-[#F5C451] border-[#D4A017]/50'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss message"
                className="opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <FinanceProvider>
          <AmbaanShell />
        </FinanceProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
