import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFinance } from '../contexts/FinanceContext';
import {
  reverseTransaction,
  updateIncomeExpenseTransaction,
} from '../services/firestoreService';
import {
  PAYMENT_METHODS,
  type QuickEntryMode,
  SCHEMA_LIMITS,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import {
  exportTransactionsToCSV,
  formatDateStr,
  formatMoney,
  getLedgerDeltaMinor,
  minorToDecimalInput,
  toMinorUnits,
} from '../utils/ledger';

interface TransactionsViewProps {
  onOpenQuickEntry: (mode: QuickEntryMode) => void;
}

const TYPE_LABELS: Record<TransactionType, string> = {
  income: 'Income',
  expense: 'Expense',
  lending: 'Money Lent',
  borrowing: 'Money Borrowed',
  repayment_received: 'Repayment Received',
  repayment_made: 'Repayment Made',
  transfer_in: 'Transfer In',
  transfer_out: 'Transfer Out',
  adjustment: 'Reversal Audit',
};

export const TransactionsView: React.FC<TransactionsViewProps> = ({ onOpenQuickEntry }) => {
  const { user } = useAuth();
  const { profile, accounts, activeAccounts, categories, transactions, pushToast } = useFinance();

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>(
    'date_desc'
  );

  // Edit modal state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editAccountId, setEditAccountId] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPaymentMethod, setEditPaymentMethod] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Reversal confirmation state
  const [reversingTx, setReversingTx] = useState<Transaction | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [reversingBusy, setReversingBusy] = useState(false);

  const dateFmt = profile?.dateFormat ?? 'DD/MM/YYYY';
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const filteredTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (accountFilter !== 'all' && tx.accountId !== accountFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (dateFrom && tx.transactionDate < dateFrom) return false;
      if (dateTo && tx.transactionDate > dateTo) return false;
      if (q) {
        const accName = accountMap.get(tx.accountId)?.name ?? '';
        const hay =
          `${tx.description} ${tx.categoryName} ${tx.notes} ${tx.paymentMethod} ${accName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'date_desc') return b.transactionDate.localeCompare(a.transactionDate);
      if (sortBy === 'date_asc') return a.transactionDate.localeCompare(b.transactionDate);
      if (sortBy === 'amount_desc') return b.amountMinor - a.amountMinor;
      return a.amountMinor - b.amountMinor;
    });
    return sorted;
  }, [
    transactions,
    typeFilter,
    accountFilter,
    categoryFilter,
    dateFrom,
    dateTo,
    searchTerm,
    sortBy,
    accountMap,
  ]);

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setEditAmount(minorToDecimalInput(tx.amountMinor));
    setEditAccountId(tx.accountId);
    setEditCategoryId(tx.categoryId);
    setEditDesc(tx.description);
    setEditDate(tx.transactionDate);
    setEditPaymentMethod(tx.paymentMethod || 'Bank Transfer');
    setEditNotes(tx.notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingTx) return;
    const minor = toMinorUnits(editAmount);
    if (!Number.isFinite(minor) || minor <= 0) {
      pushToast('Enter a valid positive amount.', 'error');
      return;
    }
    const acc = accounts.find((a) => a.id === editAccountId);
    if (!acc) return;
    const cat = categories.find((c) => c.id === editCategoryId);

    setSavingEdit(true);
    try {
      await updateIncomeExpenseTransaction(user.uid, editingTx.id, {
        amountMinor: minor,
        currency: acc.currency,
        accountId: acc.id,
        categoryId: cat?.id ?? '',
        categoryName: cat?.name ?? editingTx.categoryName,
        description: editDesc,
        transactionDate: editDate,
        paymentMethod: editPaymentMethod,
        notes: editNotes,
      });
      pushToast('Transaction updated', 'success');
      setEditingTx(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmReversal = async () => {
    if (!user || !reversingTx) return;
    setReversingBusy(true);
    try {
      await reverseTransaction(user.uid, reversingTx, reversalReason || 'Reversed via ledger');
      pushToast('Auditable reversal posted to ledger', 'success');
      setReversingTx(null);
      setReversalReason('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Reversal failed.', 'error');
    } finally {
      setReversingBusy(false);
    }
  };

  const hasActiveFilters =
    searchTerm !== '' ||
    typeFilter !== 'all' ||
    accountFilter !== 'all' ||
    categoryFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQuickEntry('expense')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickEntry('income')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Income</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickEntry('transfer')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] text-xs font-semibold whitespace-nowrap"
          >
            <span>Transfer</span>
          </button>
        </div>

        <button
          type="button"
          disabled={filteredTransactions.length === 0}
          onClick={() => exportTransactionsToCSV(filteredTransactions, accountMap)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#D4A017] disabled:opacity-40 whitespace-nowrap self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV ({filteredTransactions.length})</span>
        </button>
      </div>

      {/* Filters Panel */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search description, category, notes..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] pl-10 pr-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by transaction type"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
          >
            <option value="all">All Types</option>
            {Object.entries(TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            aria-label="Filter by account"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
          >
            <option value="all">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort ledger"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="amount_desc">Highest Amount</option>
              <option value="amount_asc">Lowest Amount</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Date range:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Start date"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-2.5 py-1 font-mono text-xs text-slate-900 dark:text-white"
            />
            <span>to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="End date"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-2.5 py-1 font-mono text-xs text-slate-900 dark:text-white"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setTypeFilter('all');
                setAccountFilter('all');
                setCategoryFilter('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="text-xs font-semibold text-[#B47B0A] dark:text-[#F5C451] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Ledger Table */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No ledger entries found for the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#08162B] text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 hidden md:table-cell">Account</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Type</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredTransactions.map((tx) => {
                  const delta = getLedgerDeltaMinor(tx);
                  const accName = accountMap.get(tx.accountId)?.name ?? 'Account';
                  const canEdit =
                    !tx.isReversed && (tx.type === 'income' || tx.type === 'expense');
                  const canReverse =
                    !tx.isReversed &&
                    (tx.type === 'income' || tx.type === 'expense');

                  return (
                    <tr
                      key={tx.id}
                      className={`hover:bg-slate-50 dark:hover:bg-[#102442]/50 transition-colors ${
                        tx.isReversed ? 'opacity-50' : ''
                      }`}
                    >
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDateStr(tx.transactionDate, dateFmt)}
                      </td>
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <div
                          className={`font-semibold text-slate-900 dark:text-white ${
                            tx.isReversed ? 'line-through' : ''
                          }`}
                        >
                          {tx.description || tx.categoryName || TYPE_LABELS[tx.type]}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {tx.categoryName || TYPE_LABELS[tx.type]}
                          {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                          {tx.isReversed ? ' · Reversed' : ''}
                          {tx.notes ? ` · ${tx.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 hidden md:table-cell whitespace-nowrap">
                        {accName}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 hidden sm:table-cell whitespace-nowrap">
                        {TYPE_LABELS[tx.type]}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          tx.isReversed || tx.type === 'adjustment'
                            ? 'text-slate-500'
                            : delta > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tx.type === 'adjustment' || tx.isReversed
                          ? formatMoney(tx.amountMinor, tx.currency)
                          : formatMoney(delta, tx.currency, { showPlus: true })}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(tx)}
                              aria-label="Edit transaction"
                              title="Edit"
                              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canReverse && (
                            <button
                              type="button"
                              onClick={() => {
                                setReversingTx(tx);
                                setReversalReason('');
                              }}
                              aria-label="Reverse transaction"
                              title="Post Auditable Reversal"
                              className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Income/Expense Modal */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
                Edit {editingTx.type === 'income' ? 'Income' : 'Expense'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Amount
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-3.5 py-2.5 text-lg font-mono font-bold text-slate-900 dark:text-[#F5C451]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Account
                  </label>
                  <select
                    value={editAccountId}
                    onChange={(e) => setEditAccountId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {categories
                      .filter((c) => c.kind === editingTx.type)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Method
                  </label>
                  <select
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_TX_DESC}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={SCHEMA_LIMITS.MAX_NOTES}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auditable Reversal Confirmation Modal */}
      {reversingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
              Post Auditable Reversal
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              This marks <strong>{reversingTx.description || reversingTx.categoryName}</strong> (
              <span className="font-mono">
                {formatMoney(reversingTx.amountMinor, reversingTx.currency)}
              </span>
              ) as reversed, restores the account balance, and records an immutable audit adjustment
              entry.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Reason (Optional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                placeholder="e.g. Duplicate entry"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReversingTx(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reversingBusy}
                onClick={() => void handleConfirmReversal()}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm"
              >
                {reversingBusy ? 'Posting...' : 'Confirm Reversal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
