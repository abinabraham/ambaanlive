import React, { useEffect, useState } from 'react';
import { Download, LogOut, Mail, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFinance } from '../contexts/FinanceContext';
import {
  createCategory,
  deleteCategory,
  updateUserProfile,
} from '../services/firestoreService';
import { buildDigestAlertDraft, type EmailAlertDraft } from '../services/gmailService';
import {
  AUTHORIZED_EMAIL,
  type CategoryKind,
  type CurrencyCode,
  type DateFormatOption,
  SCHEMA_LIMITS,
  SUPPORTED_CURRENCIES,
  type ThemePreference,
} from '../types/finance';
import { getTodayISO } from '../utils/ledger';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  onRequestGmailAlert: (draft: EmailAlertDraft) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onRequestGmailAlert }) => {
  const { user, signOut, hasGmailToken, ensureGmailToken } = useAuth();
  const {
    profile,
    accounts,
    categories,
    transactions,
    debts,
    repayments,
    notes,
    alertLogs,
    overdueDebts,
    upcomingDebts,
    dueNotes,
    setThemePreference,
    pushToast,
  } = useFinance();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? 'Abin Abraham');
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(
    profile?.defaultCurrency ?? 'AED'
  );
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(
    profile?.dateFormat ?? 'DD/MM/YYYY'
  );
  const [themePref, setThemePref] = useState<ThemePreference>(profile?.theme ?? 'dark');
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(
    profile?.emailAlertsEnabled ?? true
  );
  const [upcomingAlertDays, setUpcomingAlertDays] = useState(profile?.upcomingAlertDays ?? 7);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Custom Category state
  const [newCatName, setNewCatName] = useState('');
  const [newCatKind, setNewCatKind] = useState<CategoryKind>('expense');
  const [newCatColor, setNewCatColor] = useState('#EAB308');
  const [addingCat, setAddingCat] = useState(false);
  const [connectingGmail, setConnectingGmail] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setDefaultCurrency(profile.defaultCurrency);
    setDateFormat(profile.dateFormat);
    setThemePref(profile.theme);
    setEmailAlertsEnabled(profile.emailAlertsEnabled);
    setUpcomingAlertDays(profile.upcomingAlertDays);
  }, [profile]);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingPrefs(true);
    try {
      await updateUserProfile(user.uid, {
        displayName,
        defaultCurrency,
        dateFormat,
        theme: themePref,
        emailAlertsEnabled,
        upcomingAlertDays,
      });
      await setThemePreference(themePref);
      pushToast('Settings saved', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newCatName.trim()) return;
    setAddingCat(true);
    try {
      await createCategory(user.uid, {
        name: newCatName,
        kind: newCatKind,
        color: newCatColor,
      });
      setNewCatName('');
      pushToast('Category added', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to add category.', 'error');
    } finally {
      setAddingCat(false);
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!user) return;
    await deleteCategory(user.uid, id);
    pushToast(`Deleted category ${name}`, 'info');
  };

  const handleReconnectGmail = async () => {
    setConnectingGmail(true);
    try {
      await ensureGmailToken();
      pushToast('Gmail alert permission active for this session', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gmail authorization cancelled.', 'error');
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleExportJSON = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      app: 'Ambaan',
      profile,
      accounts,
      categories,
      transactions,
      debts,
      repayments,
      notes,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ambaan-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast('Full JSON backup downloaded', 'success');
  };

  const digestCount = overdueDebts.length + upcomingDebts.length + dueNotes.length;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Profile & Display Preferences */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
          Profile &amp; Preferences
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Single-user owner: <span className="font-mono">{AUTHORIZED_EMAIL}</span>
        </p>

        <form onSubmit={handleSavePreferences} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.MAX_DISPLAY_NAME}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Default Currency
              </label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Date Format
              </label>
              <select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Theme Appearance
              </label>
              <select
                value={themePref}
                onChange={(e) => setThemePref(e.target.value as ThemePreference)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="dark">Dark (Midnight Navy &amp; Gold)</option>
                <option value="light">Light (Crisp Executive)</option>
                <option value="system">Match System</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Upcoming Repayment Alert Window (Days)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={upcomingAlertDays}
                onChange={(e) => setUpcomingAlertDays(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailAlertsEnabled}
                  onChange={(e) => setEmailAlertsEnabled(e.target.checked)}
                  className="rounded accent-[#D4A017]"
                />
                <span>Enable Gmail overdue &amp; reminder alert prompts</span>
              </label>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingPrefs}
              className="px-5 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm transition-colors"
            >
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </section>

      {/* Gmail Alerts Center */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
              Gmail Debt &amp; Reminder Alerts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Delivers confirmed alerts to <span className="font-mono">{AUTHORIZED_EMAIL}</span> ·{' '}
              {hasGmailToken ? 'Gmail session ready' : 'Reconnect required before sending'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={connectingGmail}
              onClick={() => void handleReconnectGmail()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#D4A017]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{hasGmailToken ? 'Refresh Gmail Access' : 'Connect Gmail'}</span>
            </button>
            <button
              type="button"
              disabled={digestCount === 0}
              onClick={() =>
                onRequestGmailAlert(buildDigestAlertDraft(overdueDebts, upcomingDebts, dueNotes))
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold disabled:opacity-40"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Send Action Digest ({digestCount})</span>
            </button>
          </div>
        </div>

        {alertLogs.length > 0 && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Recent Sent Alerts
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {alertLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {log.subject}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      To {log.recipientEmail} · {log.itemCount} item(s)
                    </div>
                  </div>
                  <span className="font-mono text-slate-500 shrink-0">
                    {log.createdAt?.toDate
                      ? log.createdAt.toDate().toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })
                      : 'Sent'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Categories Management */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
            Categories
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Add custom expense or income categories alongside the built-in defaults.
          </p>
        </div>

        <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            required
            maxLength={SCHEMA_LIMITS.MAX_CATEGORY_NAME}
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name"
            className="flex-1 min-w-[180px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
          />
          <select
            value={newCatKind}
            onChange={(e) => setNewCatKind(e.target.value as CategoryKind)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2 text-sm text-slate-900 dark:text-white"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <input
            type="color"
            value={newCatColor}
            onChange={(e) => setNewCatColor(e.target.value)}
            aria-label="Category color"
            className="h-9 w-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
          />
          <button
            type="submit"
            disabled={addingCat}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
          {(['expense', 'income'] as const).map((kind) => (
            <div key={kind}>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 capitalize mb-2">
                {kind} Categories
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {categories
                  .filter((c) => c.kind === kind)
                  .map((cat) => (
                    <div
                      key={cat.id}
                      className="py-2 flex items-center justify-between gap-2 text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="truncate text-slate-800 dark:text-slate-200">
                          {cat.name}
                        </span>
                      </div>
                      {!cat.isSystem && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCategory(cat.id, cat.name)}
                          aria-label={`Delete ${cat.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Installable Mobile PWA, Data Export & Session */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
            App Installation, Backup &amp; Session
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Install Ambaan on mobile or desktop, export a full JSON snapshot, or sign out.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton variant="full" />
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#D4A017]"
          >
            <Download className="w-4 h-4" />
            <span>Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-300 dark:border-red-900/70 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    </div>
  );
};
