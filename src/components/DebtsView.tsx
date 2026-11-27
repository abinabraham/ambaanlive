import React, { useMemo, useState } from 'react';
import { Mail, Plus, Search } from 'lucide-react';
import { useFinance } from '../contexts/FinanceContext';
import { buildDebtAlertDraft, type EmailAlertDraft } from '../services/gmailService';
import { type QuickEntryMode } from '../types/finance';
import { type EnrichedDebt, formatDateStr, formatMoney } from '../utils/ledger';

interface DebtsViewProps {
  onOpenQuickEntry: (mode: QuickEntryMode) => void;
  onSelectDebt: (debt: EnrichedDebt) => void;
  onRequestGmailAlert: (draft: EmailAlertDraft) => void;
}

type DebtFilterTab = 'active' | 'receivable' | 'payable' | 'overdue' | 'paid';

export const DebtsView: React.FC<DebtsViewProps> = ({
  onOpenQuickEntry,
  onSelectDebt,
  onRequestGmailAlert,
}) => {
  const { profile, accounts, debts, overdueDebts, upcomingDebts } = useFinance();
  const [filter, setFilter] = useState<DebtFilterTab>('active');
  const [searchTerm, setSearchTerm] = useState('');

  const dateFmt = profile?.dateFormat ?? 'DD/MM/YYYY';
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const filteredDebts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return debts.filter((d) => {
      if (filter === 'active' && d.status === 'paid') return false;
      if (filter === 'receivable' && (d.type !== 'receivable' || d.status === 'paid')) return false;
      if (filter === 'payable' && (d.type !== 'payable' || d.status === 'paid')) return false;
      if (filter === 'overdue' && !d.isOverdue) return false;
      if (filter === 'paid' && d.status !== 'paid') return false;
      if (q) {
        const hay = `${d.personName} ${d.description} ${d.notes} ${d.personContact}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [debts, filter, searchTerm]);

  const tabs: { id: DebtFilterTab; label: string; count: number }[] = [
    { id: 'active', label: 'All Open', count: debts.filter((d) => d.status !== 'paid').length },
    {
      id: 'receivable',
      label: 'Owed to Me',
      count: debts.filter((d) => d.type === 'receivable' && d.status !== 'paid').length,
    },
    {
      id: 'payable',
      label: 'I Owe',
      count: debts.filter((d) => d.type === 'payable' && d.status !== 'paid').length,
    },
    { id: 'overdue', label: 'Overdue', count: overdueDebts.length },
    { id: 'paid', label: 'Settled', count: debts.filter((d) => d.status === 'paid').length },
  ];

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQuickEntry('receivable')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Give Money (Receivable)</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickEntry('payable')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Borrow Money (Payable)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overdueDebts.length > 0 && (
            <button
              type="button"
              onClick={() => onRequestGmailAlert(buildDebtAlertDraft(overdueDebts, 'overdue_debt'))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-xs font-semibold whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email {overdueDebts.length} Overdue</span>
            </button>
          )}
          {upcomingDebts.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onRequestGmailAlert(buildDebtAlertDraft(upcomingDebts, 'upcoming_repayment'))
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email {upcomingDebts.length} Upcoming</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Segmented Bar + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === t.id
                  ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search person or purpose..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
          />
        </div>
      </div>

      {/* Debts List / Table */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredDebts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No debt records match this view.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record money lent to others or money borrowed to track promised repayment dates and
              partial settlements.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredDebts.map((debt) => {
              const accName = accountMap.get(debt.accountId)?.name ?? 'Account';
              return (
                <div
                  key={debt.id}
                  className="p-5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-[#102442]/50 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5">
                      <span className="text-base font-bold text-slate-900 dark:text-white">
                        {debt.personName}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          debt.type === 'receivable'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {debt.type === 'receivable' ? 'Owed to me' : 'I owe'}
                      </span>
                      <span className="text-xs text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          debt.status === 'paid'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : debt.isOverdue
                              ? 'text-red-600 dark:text-red-400'
                              : debt.isUpcoming
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {debt.status === 'paid'
                          ? 'Settled'
                          : debt.isOverdue
                            ? `Overdue by ${Math.abs(debt.daysUntilDue)} day(s)`
                            : debt.isUpcoming
                              ? debt.daysUntilDue === 0
                                ? 'Due today'
                                : `Due in ${debt.daysUntilDue} day(s)`
                              : debt.status === 'partially_paid'
                                ? 'Partially paid'
                                : 'Active'}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{debt.description || 'No description'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Account: {accName}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {debt.type === 'receivable' ? 'Lent' : 'Borrowed'}{' '}
                        {formatDateStr(debt.borrowDate, dateFmt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Promised {formatDateStr(debt.promisedReturnDate, dateFmt)}</span>
                    </div>

                    {debt.repaidAmountMinor > 0 && debt.status !== 'paid' && (
                      <div className="pt-1 max-w-xs">
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${debt.repaidPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
                    <div className="text-left md:text-right">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {debt.status === 'paid' ? 'Original' : 'Outstanding'}
                      </div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatMoney(
                          debt.status === 'paid'
                            ? debt.originalAmountMinor
                            : debt.outstandingAmountMinor,
                          debt.currency
                        )}
                      </div>
                      {debt.status !== 'paid' && debt.repaidAmountMinor > 0 && (
                        <div className="text-xs font-mono text-slate-500">
                          of {formatMoney(debt.originalAmountMinor, debt.currency)}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {debt.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() =>
                            onRequestGmailAlert(
                              buildDebtAlertDraft(
                                [debt],
                                debt.isOverdue ? 'overdue_debt' : 'upcoming_repayment'
                              )
                            )
                          }
                          aria-label={`Email reminder for ${debt.personName}`}
                          title="Send Gmail Alert"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#D4A017]"
                        >
                          <Mail className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectDebt(debt)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                          debt.status === 'paid'
                            ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325]'
                        }`}
                      >
                        {debt.status === 'paid' ? 'History' : 'Manage / Repay'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
