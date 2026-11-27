import React, { useState } from 'react';
import { Archive, ArrowLeftRight, Pencil, Plus, RotateCcw, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFinance } from '../contexts/FinanceContext';
import { createAccount, updateAccount } from '../services/firestoreService';
import {
  type AccountType,
  type CurrencyCode,
  type QuickEntryMode,
  SCHEMA_LIMITS,
  SUPPORTED_CURRENCIES,
} from '../types/finance';
import {
  type ComputedAccount,
  formatDateStr,
  formatMoney,
  getTodayISO,
  minorToDecimalInput,
  toMinorUnits,
} from '../utils/ledger';

interface AccountsViewProps {
  onOpenQuickEntry: (mode: QuickEntryMode) => void;
}

const ACCOUNT_TYPES: { id: AccountType; label: string }[] = [
  { id: 'bank', label: 'Bank Account' },
  { id: 'cash', label: 'Cash' },
  { id: 'wallet', label: 'Digital Wallet' },
  { id: 'credit', label: 'Credit Card' },
  { id: 'other', label: 'Other' },
];

export const AccountsView: React.FC<AccountsViewProps> = ({ onOpenQuickEntry }) => {
  const { user } = useAuth();
  const { profile, accounts, pushToast } = useFinance();

  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ComputedAccount | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [currency, setCurrency] = useState<CurrencyCode>(profile?.defaultCurrency ?? 'AED');
  const [openingBalanceStr, setOpeningBalanceStr] = useState('0.00');
  const [openingDate, setOpeningDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dateFmt = profile?.dateFormat ?? 'DD/MM/YYYY';
  const visibleAccounts = accounts.filter((a) => (showArchived ? true : a.isActive));

  // Group totals strictly per currency (BRD §3.5)
  const currencyTotals = new Map<CurrencyCode, number>();
  accounts
    .filter((a) => a.isActive)
    .forEach((a) => {
      currencyTotals.set(a.currency, (currencyTotals.get(a.currency) ?? 0) + a.currentBalanceMinor);
    });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setType('bank');
    setCurrency(profile?.defaultCurrency ?? 'AED');
    setOpeningBalanceStr('0.00');
    setOpeningDate(getTodayISO());
    setDescription('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (acc: ComputedAccount) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setCurrency(acc.currency);
    setOpeningBalanceStr(minorToDecimalInput(acc.openingBalanceMinor));
    setOpeningDate(acc.openingDate);
    setDescription(acc.description);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Account name is required.');
      return;
    }
    const minor = toMinorUnits(openingBalanceStr);
    if (!Number.isFinite(minor)) {
      setErrorMsg('Enter a valid numeric opening balance.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateAccount(user.uid, editing.id, {
          name,
          type,
          currency,
          openingBalanceMinor: minor,
          openingDate,
          description,
        });
        pushToast(`Updated ${name.trim()}`, 'success');
      } else {
        await createAccount(user.uid, {
          name,
          type,
          currency,
          openingBalanceMinor: minor,
          openingDate,
          description,
        });
        pushToast(`Created account ${name.trim()}`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (acc: ComputedAccount) => {
    if (!user) return;
    try {
      await updateAccount(user.uid, acc.id, { isActive: !acc.isActive });
      pushToast(acc.isActive ? `Archived ${acc.name}` : `Restored ${acc.name}`, 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Account</span>
          </button>
          <button
            type="button"
            disabled={accounts.filter((a) => a.isActive).length < 2}
            onClick={() => onOpenQuickEntry('transfer')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Transfer Between Accounts</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-700 accent-[#D4A017]"
          />
          <span>Show archived accounts</span>
        </label>
      </div>

      {/* Per-Currency Active Totals */}
      {currencyTotals.size > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from(currencyTotals.entries()).map(([cur, totalMinor]) => (
            <div key={cur} className="p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Total Active Balance ({cur})
              </div>
              <div className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatMoney(totalMinor, cur)}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Accounts List */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 overflow-hidden">
        {visibleAccounts.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No accounts created yet.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Add your bank accounts (e.g. Emirates NBD), cash wallet, or cards with their opening
              balances to track live balances automatically.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Account</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {visibleAccounts.map((acc) => (
              <div
                key={acc.id}
                className={`p-5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  !acc.isActive ? 'opacity-60' : ''
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {acc.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {acc.type} · {acc.currency}
                      {!acc.isActive ? ' · Archived' : ''}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2 gap-y-1">
                    <span>
                      Opening:{' '}
                      <span className="font-mono">
                        {formatMoney(acc.openingBalanceMinor, acc.currency)}
                      </span>{' '}
                      ({formatDateStr(acc.openingDate, dateFmt)})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Net movement:{' '}
                      <span
                        className={`font-mono ${
                          acc.netMovementMinor >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {formatMoney(acc.netMovementMinor, acc.currency, { showPlus: true })}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{acc.transactionCount} entries</span>
                  </div>
                  {acc.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{acc.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Current Balance</div>
                    <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-[#F5C451]">
                      {formatMoney(acc.currentBalanceMinor, acc.currency)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(acc)}
                      aria-label={`Edit ${acc.name}`}
                      title="Edit account"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(acc)}
                      aria-label={acc.isActive ? `Archive ${acc.name}` : `Restore ${acc.name}`}
                      title={acc.isActive ? 'Archive account' : 'Restore account'}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {acc.isActive ? (
                        <Archive className="w-4 h-4" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Account Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
                {editing ? 'Edit Account' : 'New Account'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.MAX_ACCOUNT_NAME}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Emirates NBD, Cash Wallet"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Account Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as AccountType)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    {ACCOUNT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Opening Balance
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={openingBalanceStr}
                    onChange={(e) => setOpeningBalanceStr(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-[#F5C451]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Opening Date
                  </label>
                  <input
                    type="date"
                    required
                    value={openingDate}
                    onChange={(e) => setOpeningDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_ACCOUNT_DESC}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Salary account, emergency reserve..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
