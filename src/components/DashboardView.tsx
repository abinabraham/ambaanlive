import React from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  HandCoins,
  Mail,
  Plus,
  StickyNote,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../contexts/FinanceContext';
import { buildDigestAlertDraft, type EmailAlertDraft } from '../services/gmailService';
import { type NavTab, type QuickEntryMode } from '../types/finance';
import {
  type EnrichedDebt,
  formatDateStr,
  formatMoney,
  getLedgerDeltaMinor,
} from '../utils/ledger';

interface DashboardViewProps {
  onOpenQuickEntry: (mode: QuickEntryMode) => void;
  onSelectDebt: (debt: EnrichedDebt) => void;
  onNavigate: (tab: NavTab) => void;
  onRequestGmailAlert: (draft: EmailAlertDraft) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenQuickEntry,
  onSelectDebt,
  onNavigate,
  onRequestGmailAlert,
}) => {
  const {
    profile,
    accounts,
    activeAccounts,
    transactions,
    debts,
    summary,
    selectedCurrency,
    setSelectedCurrency,
    availableCurrencies,
    overdueDebts,
    upcomingDebts,
    dueNotes,
  } = useFinance();

  const dateFmt = profile?.dateFormat ?? 'DD/MM/YYYY';
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const activeReceivables = debts.filter(
    (d) => d.type === 'receivable' && d.status !== 'paid'
  );
  const activePayables = debts.filter(
    (d) => d.type === 'payable' && d.status !== 'paid'
  );
  const recentTx = transactions.slice(0, 8);

  const alertCount = overdueDebts.length + upcomingDebts.length + dueNotes.length;

  const handleSendDigest = () => {
    if (alertCount === 0) return;
    onRequestGmailAlert(buildDigestAlertDraft(overdueDebts, upcomingDebts, dueNotes));
  };

  return (
    <div className="space-y-8">
      {/* First-Time Account Onboarding Banner (only when 0 accounts exist) */}
      {activeAccounts.length === 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-[#D4A017]/50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold font-display text-slate-900 dark:text-white">
              Set up your accounts to start tracking
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Add your bank accounts, cash wallet, or cards with opening balances. Every expense,
              income, loan, and repayment will update them automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('accounts')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm px-5 py-3 whitespace-nowrap shrink-0 transition-colors"
          >
            <Wallet className="w-4 h-4" />
            <span>Add First Account</span>
          </button>
        </section>
      )}

      {/* Actionable Overdue / Upcoming Alert Bar */}
      {alertCount > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-red-300/70 dark:border-red-900/60 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {overdueDebts.length > 0
                  ? `${overdueDebts.length} overdue ${overdueDebts.length === 1 ? 'debt' : 'debts'} require attention`
                  : 'Upcoming repayments and reminders'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {overdueDebts.length} overdue · {upcomingDebts.length} upcoming within{' '}
                {profile?.upcomingAlertDays ?? 7} days · {dueNotes.length} due reminder(s)
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('debts')}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Review Debts
            </button>
            <button
              type="button"
              onClick={handleSendDigest}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email Alert</span>
            </button>
          </div>
        </section>
      )}

      {/* Focal Anchor: Net Financial Position + 5-KPI Summary Strip */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Net Financial Position
              </span>
              {availableCurrencies.length > 1 && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#061325]">
                  {availableCurrencies.map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setSelectedCurrency(cur)}
                      className={`px-2 py-0.5 rounded-md text-xs font-mono font-semibold transition-colors ${
                        selectedCurrency === cur
                          ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {cur}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-2 text-3xl sm:text-4xl lg:text-5xl font-extrabold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white">
              {formatMoney(summary.netPositionMinor, selectedCurrency)}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Active accounts + outstanding receivables − outstanding payables ({selectedCurrency})
            </p>
          </div>

          {/* Quick Actions Bar (BRD §3.2) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenQuickEntry('expense')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Expense</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickEntry('income')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#102442] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Income</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickEntry('receivable')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#102442] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <HandCoins className="w-3.5 h-3.5 text-[#B47B0A] dark:text-[#F5C451]" />
              <span>Give Money</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickEntry('payable')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#102442] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <ArrowUpRight className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
              <span>Borrow</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickEntry('transfer')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#102442] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Transfer</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickEntry('note')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#102442] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <StickyNote className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Note</span>
            </button>
          </div>
        </div>

        {/* 5 Financial Summary Metrics separated by subtle hairlines (zero nested cards) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-t border-slate-200 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Account Balances</div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatMoney(summary.totalAccountsMinor, selectedCurrency)}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              {activeAccounts.filter((a) => a.currency === selectedCurrency).length} active accounts
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Owed to Me</div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatMoney(summary.totalReceivablesMinor, selectedCurrency)}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              {activeReceivables.filter((d) => d.currency === selectedCurrency).length} open receivables
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">I Owe Others</div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
              {formatMoney(summary.totalPayablesMinor, selectedCurrency)}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              {activePayables.filter((d) => d.currency === selectedCurrency).length} open payables
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Month Income</div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatMoney(summary.monthIncomeMinor, selectedCurrency, { showPlus: true })}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-500">Current month</div>
          </div>

          <div className="p-5 col-span-2 sm:col-span-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">Month Expenses</div>
            <div className="mt-1.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(summary.monthExpenseMinor, selectedCurrency)}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              Net flow{' '}
              <span className="font-mono">
                {formatMoney(summary.monthIncomeMinor - summary.monthExpenseMinor, selectedCurrency, {
                  showPlus: true,
                })}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Split Debt Overview: Money Owed to Me vs Money I Owe Others (BRD §3.2) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Receivables */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
                Money Owed to Me
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Receivables · {activeReceivables.length} active
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenQuickEntry('receivable')}
              className="text-xs font-semibold text-[#B47B0A] dark:text-[#F5C451] hover:underline whitespace-nowrap"
            >
              + Give Money
            </button>
          </div>

          {activeReceivables.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400 my-auto">
              No active receivables recorded.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeReceivables.slice(0, 5).map((debt) => (
                <div
                  key={debt.id}
                  className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-[#102442]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {debt.personName}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{accountMap.get(debt.accountId)?.name ?? 'Account'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Due {formatDateStr(debt.promisedReturnDate, dateFmt)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          debt.isOverdue
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : debt.isUpcoming
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }
                      >
                        {debt.isOverdue
                          ? `Overdue ${Math.abs(debt.daysUntilDue)}d`
                          : debt.isUpcoming
                            ? debt.daysUntilDue === 0
                              ? 'Due today'
                              : `In ${debt.daysUntilDue}d`
                            : debt.status === 'partially_paid'
                              ? 'Partially paid'
                              : 'Active'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatMoney(debt.outstandingAmountMinor, debt.currency)}
                      </div>
                      {debt.repaidAmountMinor > 0 && (
                        <div className="text-[11px] font-mono text-slate-500">
                          of {formatMoney(debt.originalAmountMinor, debt.currency)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectDebt(debt)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#D4A017] whitespace-nowrap"
                    >
                      Repay
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeReceivables.length > 5 && (
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 mt-auto">
              <button
                type="button"
                onClick={() => onNavigate('debts')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <span>View all {activeReceivables.length} receivables</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Payables */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
                Money I Owe Others
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Payables · {activePayables.length} active
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenQuickEntry('payable')}
              className="text-xs font-semibold text-[#B47B0A] dark:text-[#F5C451] hover:underline whitespace-nowrap"
            >
              + Borrow Money
            </button>
          </div>

          {activePayables.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400 my-auto">
              No active payables recorded.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {activePayables.slice(0, 5).map((debt) => (
                <div
                  key={debt.id}
                  className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-[#102442]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {debt.personName}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{accountMap.get(debt.accountId)?.name ?? 'Account'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Due {formatDateStr(debt.promisedReturnDate, dateFmt)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          debt.isOverdue
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : debt.isUpcoming
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-slate-600 dark:text-slate-300'
                        }
                      >
                        {debt.isOverdue
                          ? `Overdue ${Math.abs(debt.daysUntilDue)}d`
                          : debt.isUpcoming
                            ? debt.daysUntilDue === 0
                              ? 'Due today'
                              : `In ${debt.daysUntilDue}d`
                            : debt.status === 'partially_paid'
                              ? 'Partially paid'
                              : 'Active'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
                        {formatMoney(debt.outstandingAmountMinor, debt.currency)}
                      </div>
                      {debt.repaidAmountMinor > 0 && (
                        <div className="text-[11px] font-mono text-slate-500">
                          of {formatMoney(debt.originalAmountMinor, debt.currency)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectDebt(debt)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#D4A017] whitespace-nowrap"
                    >
                      Pay
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activePayables.length > 5 && (
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 mt-auto">
              <button
                type="button"
                onClick={() => onNavigate('debts')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <span>View all {activePayables.length} payables</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Recent Activity & Account Balances */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B47B0A] dark:text-[#F5C451] hover:underline"
            >
              <span>Full Ledger</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTx.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No transactions recorded yet. Use Quick Entry to log your first expense or income.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {recentTx.map((tx) => {
                const delta = getLedgerDeltaMinor(tx);
                const accName = accountMap.get(tx.accountId)?.name ?? 'Account';
                return (
                  <div
                    key={tx.id}
                    className={`px-6 py-3.5 flex items-center justify-between gap-4 ${
                      tx.isReversed ? 'opacity-50 line-through' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {tx.description || tx.categoryName || tx.type}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {tx.categoryName || tx.type.replace('_', ' ')} · {accName} ·{' '}
                        {formatDateStr(tx.transactionDate, dateFmt)}
                      </div>
                    </div>
                    <div
                      className={`font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                        tx.type === 'adjustment'
                          ? 'text-slate-500'
                          : delta > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'adjustment'
                        ? formatMoney(tx.amountMinor, tx.currency)
                        : formatMoney(delta, tx.currency, { showPlus: true })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active Accounts Summary */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
              Accounts
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="text-xs font-semibold text-[#B47B0A] dark:text-[#F5C451] hover:underline"
            >
              Manage
            </button>
          </div>
          {activeAccounts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No active accounts yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeAccounts.map((acc) => (
                <div key={acc.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {acc.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {acc.type} · {acc.currency}
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                    {formatMoney(acc.currentBalanceMinor, acc.currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
