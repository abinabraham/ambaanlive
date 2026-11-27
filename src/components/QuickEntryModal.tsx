import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFinance } from '../contexts/FinanceContext';
import {
  createDebtWithLedger,
  createNote,
  createTransaction,
  createTransferWithLedger,
} from '../services/firestoreService';
import {
  PAYMENT_METHODS,
  type QuickEntryMode,
  SCHEMA_LIMITS,
} from '../types/finance';
import { formatMoney, getTodayISO, toMinorUnits } from '../utils/ledger';

interface QuickEntryModalProps {
  open: boolean;
  initialMode: QuickEntryMode;
  onClose: () => void;
  onNavigateAccounts: () => void;
}

const MODES: { id: QuickEntryMode; label: string }[] = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
  { id: 'receivable', label: 'Give Money' },
  { id: 'payable', label: 'Borrow' },
  { id: 'transfer', label: 'Transfer' },
  { id: 'note', label: 'Note' },
];

function getDefaultReturnDate(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  return dt.toISOString().slice(0, 10);
}

export const QuickEntryModal: React.FC<QuickEntryModalProps> = ({
  open,
  initialMode,
  onClose,
  onNavigateAccounts,
}) => {
  const { user } = useAuth();
  const {
    activeAccounts,
    categories,
    lastUsedAccountId,
    setLastUsedAccountId,
    lastUsedCategoryId,
    setLastUsedCategoryId,
    pushToast,
  } = useFinance();

  const [mode, setMode] = useState<QuickEntryMode>(initialMode);
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [dateStr, setDateStr] = useState(getTodayISO());
  const [promisedDateStr, setPromisedDateStr] = useState(getDefaultReturnDate());
  const [personName, setPersonName] = useState('');
  const [personContact, setPersonContact] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [notes, setNotes] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCategory, setNoteCategory] = useState('Follow-up');
  const [noteReminderDate, setNoteReminderDate] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const amountInputRef = useRef<HTMLInputElement>(null);

  const filteredCategories = useMemo(
    () =>
      categories.filter((c) =>
        mode === 'income' ? c.kind === 'income' : c.kind === 'expense'
      ),
    [categories, mode]
  );

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setAmountStr('');
    setDescription('');
    setNotes('');
    setPersonName('');
    setPersonContact('');
    setNoteTitle('');
    setNoteReminderDate('');
    setDateStr(getTodayISO());
    setPromisedDateStr(getDefaultReturnDate());
    setShowOptional(false);
    setErrorMsg(null);

    const defaultAcc =
      activeAccounts.find((a) => a.id === lastUsedAccountId)?.id ??
      activeAccounts[0]?.id ??
      '';
    setAccountId(defaultAcc);
    const secondAcc = activeAccounts.find((a) => a.id !== defaultAcc)?.id ?? '';
    setToAccountId(secondAcc);

    window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 60);
  }, [open, initialMode, activeAccounts, lastUsedAccountId]);

  useEffect(() => {
    if (mode !== 'expense' && mode !== 'income') return;
    const match = filteredCategories.find((c) => c.id === lastUsedCategoryId);
    setCategoryId(match?.id ?? filteredCategories[0]?.id ?? '');
  }, [mode, filteredCategories, lastUsedCategoryId]);

  if (!open) return null;

  const selectedAccount = activeAccounts.find((a) => a.id === accountId);
  const destinationCandidates = activeAccounts.filter(
    (a) => a.id !== accountId && (!selectedAccount || a.currency === selectedAccount.currency)
  );
  const needsAccount = mode !== 'note';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);

    if (mode === 'note') {
      if (!noteTitle.trim()) {
        setErrorMsg('Please enter a title for your note.');
        return;
      }
      setSubmitting(true);
      try {
        await createNote(user.uid, {
          title: noteTitle,
          content: notes,
          category: noteCategory,
          reminderDate: noteReminderDate,
          isPinned: false,
        });
        pushToast('Note saved', 'success');
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to save note.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!selectedAccount) {
      setErrorMsg('Create an account first so Ambaan can post to its ledger.');
      return;
    }

    const minor = toMinorUnits(amountStr);
    if (!Number.isFinite(minor) || minor <= 0) {
      setErrorMsg('Enter a valid amount greater than zero.');
      return;
    }

    setSubmitting(true);
    try {
      setLastUsedAccountId(selectedAccount.id);

      if (mode === 'expense' || mode === 'income') {
        const cat = filteredCategories.find((c) => c.id === categoryId) ?? filteredCategories[0];
        if (cat) setLastUsedCategoryId(cat.id);

        await createTransaction(user.uid, {
          type: mode,
          amountMinor: minor,
          currency: selectedAccount.currency,
          accountId: selectedAccount.id,
          categoryId: cat?.id ?? '',
          categoryName: cat?.name ?? (mode === 'income' ? 'Income' : 'Expense'),
          description: description.trim() || cat?.name || (mode === 'income' ? 'Income' : 'Expense'),
          transactionDate: dateStr,
          paymentMethod,
          notes,
        });
        pushToast(
          `${mode === 'income' ? 'Income' : 'Expense'} recorded (${formatMoney(minor, selectedAccount.currency)})`,
          'success'
        );
      } else if (mode === 'receivable' || mode === 'payable') {
        if (!personName.trim()) {
          setErrorMsg('Enter the person or counterparty name.');
          setSubmitting(false);
          return;
        }
        if (!SCHEMA_LIMITS.DATE_PATTERN.test(promisedDateStr)) {
          setErrorMsg('Select a valid promised repayment date.');
          setSubmitting(false);
          return;
        }

        await createDebtWithLedger(user.uid, {
          type: mode,
          personName,
          personContact,
          originalAmountMinor: minor,
          currency: selectedAccount.currency,
          borrowDate: dateStr,
          promisedReturnDate: promisedDateStr,
          accountId: selectedAccount.id,
          description,
          notes,
        });
        pushToast(
          `${mode === 'receivable' ? 'Receivable' : 'Payable'} recorded with ${personName.trim()}`,
          'success'
        );
      } else if (mode === 'transfer') {
        const destAcc = activeAccounts.find((a) => a.id === toAccountId);
        if (!destAcc || destAcc.id === selectedAccount.id) {
          setErrorMsg('Select a different destination account in the same currency.');
          setSubmitting(false);
          return;
        }
        if (destAcc.currency !== selectedAccount.currency) {
          setErrorMsg('Transfers require source and destination accounts in the same currency.');
          setSubmitting(false);
          return;
        }

        await createTransferWithLedger(user.uid, {
          fromAccountId: selectedAccount.id,
          fromAccountName: selectedAccount.name,
          toAccountId: destAcc.id,
          toAccountName: destAcc.name,
          amountMinor: minor,
          currency: selectedAccount.currency,
          transferDate: dateStr,
          description,
          notes,
        });
        pushToast(
          `Transferred ${formatMoney(minor, selectedAccount.currency)} to ${destAcc.name}`,
          'success'
        );
      }

      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-entry-heading"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Grab handle on mobile */}
        <div className="sm:hidden flex justify-center pt-2.5">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="quick-entry-heading"
            className="text-lg font-bold font-display text-slate-900 dark:text-white"
          >
            Quick Entry
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick entry"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Segmented Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#061325]">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setErrorMsg(null);
                }}
                className={`px-2 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === m.id
                    ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {needsAccount && activeAccounts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Add at least one bank, cash, or wallet account before recording financial movements.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateAccounts();
                }}
                className="px-4 py-2.5 rounded-lg bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-sm font-semibold"
              >
                Create First Account
              </button>
            </div>
          ) : mode === 'note' ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Note Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.MAX_NOTE_TITLE}
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="e.g. Follow up on car insurance renewal"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                  >
                    <option value="Follow-up">Follow-up</option>
                    <option value="Payment Due">Payment Due</option>
                    <option value="Planning">Planning</option>
                    <option value="Insurance">Insurance</option>
                    <option value="Personal">Personal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Reminder Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={noteReminderDate}
                    onChange={(e) => setNoteReminderDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Details
                </label>
                <textarea
                  rows={4}
                  maxLength={SCHEMA_LIMITS.MAX_NOTE_CONTENT}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write details, amounts, or action steps..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                />
              </div>
            </>
          ) : (
            <>
              {/* Hero Numeric Amount Field */}
              <div>
                <label
                  htmlFor="qe-amount"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Amount ({selectedAccount?.currency ?? 'AED'})
                </label>
                <input
                  ref={amountInputRef}
                  id="qe-amount"
                  type="text"
                  inputMode="decimal"
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-4 py-3.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5C451] focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                />
              </div>

              {/* Person Name for Receivable / Payable */}
              {(mode === 'receivable' || mode === 'payable') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      {mode === 'receivable' ? 'Lent To (Person)' : 'Borrowed From (Person)'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.MAX_PERSON_NAME}
                      value={personName}
                      onChange={(e) => setPersonName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Promised Repayment Date
                    </label>
                    <input
                      type="date"
                      required
                      value={promisedDateStr}
                      onChange={(e) => setPromisedDateStr(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                    />
                  </div>
                </div>
              )}

              {/* Account + Category / Destination Account */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {mode === 'transfer'
                      ? 'From Account'
                      : mode === 'receivable'
                        ? 'Source Account'
                        : mode === 'payable'
                          ? 'Destination Account'
                          : 'Account'}
                  </label>
                  <select
                    value={accountId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setAccountId(nextId);
                      if (nextId === toAccountId) {
                        const alt = activeAccounts.find((a) => a.id !== nextId)?.id ?? '';
                        setToAccountId(alt);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                  >
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatMoney(acc.currentBalanceMinor, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>

                {(mode === 'expense' || mode === 'income') && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Category
                    </label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                    >
                      {filteredCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {mode === 'transfer' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      To Account
                    </label>
                    <select
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                    >
                      {destinationCandidates.length === 0 ? (
                        <option value="">No other {selectedAccount?.currency} account</option>
                      ) : (
                        destinationCandidates.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name} ({formatMoney(acc.currentBalanceMinor, acc.currency)})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}

                {(mode === 'receivable' || mode === 'payable') && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      {mode === 'receivable' ? 'Date Lent' : 'Date Borrowed'}
                    </label>
                    <input
                      type="date"
                      required
                      value={dateStr}
                      onChange={(e) => setDateStr(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                    />
                  </div>
                )}
              </div>

              {/* Description (always visible for fast context, optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_TX_DESC}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    mode === 'expense'
                      ? 'e.g. Groceries at Carrefour'
                      : mode === 'income'
                        ? 'e.g. November Salary'
                        : mode === 'transfer'
                          ? 'e.g. Cash withdrawal'
                          : 'Purpose or short note'
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                />
              </div>

              {/* Collapsed Optional Details (BRD §4) */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowOptional((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  {showOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  <span>{showOptional ? 'Hide optional details' : 'Date, payment method & notes'}</span>
                </button>

                {showOptional && (
                  <div className="mt-3 space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    {(mode === 'expense' || mode === 'income' || mode === 'transfer') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                            Date
                          </label>
                          <input
                            type="date"
                            value={dateStr}
                            onChange={(e) => setDateStr(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-white"
                          />
                        </div>
                        {mode !== 'transfer' && (
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                              Payment Method
                            </label>
                            <select
                              value={paymentMethod}
                              onChange={(e) => setPaymentMethod(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                            >
                              {PAYMENT_METHODS.map((pm) => (
                                <option key={pm} value={pm}>
                                  {pm}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}

                    {(mode === 'receivable' || mode === 'payable') && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                          Contact (Phone / Email)
                        </label>
                        <input
                          type="text"
                          maxLength={SCHEMA_LIMITS.MAX_PERSON_CONTACT}
                          value={personContact}
                          onChange={(e) => setPersonContact(e.target.value)}
                          placeholder="Optional phone or email"
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Notes
                      </label>
                      <textarea
                        rows={2}
                        maxLength={SCHEMA_LIMITS.MAX_NOTES}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Additional notes..."
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {(!needsAccount || activeAccounts.length > 0) && (
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm transition-colors disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Save Entry'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
