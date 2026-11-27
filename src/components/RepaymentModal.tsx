import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFinance } from '../contexts/FinanceContext';
import { recordDebtRepayment, updateDebtDetails } from '../services/firestoreService';
import { SCHEMA_LIMITS } from '../types/finance';
import {
  type EnrichedDebt,
  formatMoney,
  formatShortDate,
  getTodayISO,
  minorToDecimalInput,
  toMinorUnits,
} from '../utils/ledger';

interface RepaymentModalProps {
  debt: EnrichedDebt | null;
  onClose: () => void;
}

export const RepaymentModal: React.FC<RepaymentModalProps> = ({ debt, onClose }) => {
  const { user } = useAuth();
  const { activeAccounts, repayments, pushToast } = useFinance();

  const [tab, setTab] = useState<'repay' | 'edit' | 'history'>('repay');
  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');

  // Reschedule / edit state
  const [editPerson, setEditPerson] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editPromisedDate, setEditPromisedDate] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!debt) return;
    setTab(debt.status === 'paid' ? 'history' : 'repay');
    setAmountStr(minorToDecimalInput(debt.outstandingAmountMinor));
    const matchingCurrencyAcc =
      activeAccounts.find((a) => a.id === debt.accountId && a.currency === debt.currency)?.id ??
      activeAccounts.find((a) => a.currency === debt.currency)?.id ??
      activeAccounts[0]?.id ??
      '';
    setAccountId(matchingCurrencyAcc);
    setRepaymentDate(getTodayISO());
    setNotes('');
    setEditPerson(debt.personName);
    setEditContact(debt.personContact);
    setEditPromisedDate(debt.promisedReturnDate);
    setEditDesc(debt.description);
    setEditNotes(debt.notes);
    setErrorMsg(null);
  }, [debt, activeAccounts]);

  if (!debt) return null;

  const debtRepayments = repayments.filter((r) => r.debtId === debt.id);
  const currencyAccounts = activeAccounts.filter((a) => a.currency === debt.currency);
  const parsedAmount = toMinorUnits(amountStr);
  const remainingPreview =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? Math.max(0, debt.outstandingAmountMinor - parsedAmount)
      : debt.outstandingAmountMinor;

  const handleRecordRepayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Enter a valid repayment amount.');
      return;
    }
    if (parsedAmount > debt.outstandingAmountMinor) {
      setErrorMsg(
        `Amount cannot exceed outstanding balance (${formatMoney(debt.outstandingAmountMinor, debt.currency)}).`
      );
      return;
    }
    if (!accountId) {
      setErrorMsg(`Create an active ${debt.currency} account to post this repayment.`);
      return;
    }

    setSaving(true);
    try {
      await recordDebtRepayment(user.uid, {
        debtId: debt.id,
        amountMinor: parsedAmount,
        accountId,
        repaymentDate,
        notes,
      });
      const isFull = parsedAmount === debt.outstandingAmountMinor;
      pushToast(
        isFull
          ? `Debt with ${debt.personName} marked fully settled`
          : `Recorded ${formatMoney(parsedAmount, debt.currency)} repayment`,
        'success'
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to record repayment.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    if (!editPerson.trim()) {
      setErrorMsg('Person name is required.');
      return;
    }
    setSaving(true);
    try {
      await updateDebtDetails(user.uid, debt.id, {
        personName: editPerson,
        personContact: editContact,
        promisedReturnDate: editPromisedDate,
        description: editDesc,
        notes: editNotes,
      });
      pushToast('Debt details updated', 'success');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update debt details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="repay-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="repay-modal-title"
              className="text-lg font-bold font-display text-slate-900 dark:text-white"
            >
              {debt.personName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {debt.type === 'receivable' ? 'Owed to me' : 'I owe'} · Original{' '}
              <span className="font-mono">{formatMoney(debt.originalAmountMinor, debt.currency)}</span>{' '}
              · Due {formatShortDate(debt.promisedReturnDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close debt panel"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Outstanding Progress Strip */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#061325] border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Remaining Outstanding
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5C451]">
              {formatMoney(debt.outstandingAmountMinor, debt.currency)}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${debt.repaidPercent}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Repaid: <span className="font-mono">{formatMoney(debt.repaidAmountMinor, debt.currency)}</span> ({debt.repaidPercent}%)
            </span>
            <span>{debtRepayments.length} payment(s)</span>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#061325]">
            <button
              type="button"
              disabled={debt.status === 'paid'}
              onClick={() => setTab('repay')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                tab === 'repay'
                  ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Record Payment
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'history'
                  ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              History ({debtRepayments.length})
            </button>
            <button
              type="button"
              disabled={debt.status === 'paid'}
              onClick={() => setTab('edit')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                tab === 'edit'
                  ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Reschedule / Edit
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto">
          {tab === 'repay' && debt.status !== 'paid' && (
            <form onSubmit={handleRecordRepayment} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Repayment Amount ({debt.currency})
                  </label>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setAmountStr(minorToDecimalInput(Math.round(debt.outstandingAmountMinor / 2)))
                      }
                      className="text-slate-500 hover:text-slate-900 dark:hover:text-white underline"
                    >
                      Half
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmountStr(minorToDecimalInput(debt.outstandingAmountMinor))}
                      className="text-[#B47B0A] dark:text-[#F5C451] font-semibold underline"
                    >
                      Full Settlement
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#061325] px-4 py-3 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5C451] focus:outline-none focus:ring-2 focus:ring-[#D4A017]"
                />
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  After this payment, remaining balance:{' '}
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {formatMoney(remainingPreview, debt.currency)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {debt.type === 'receivable' ? 'Deposit To Account' : 'Pay From Account'}
                  </label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    {currencyAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatMoney(acc.currentBalanceMinor, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Repayment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={repaymentDate}
                    onChange={(e) => setRepaymentDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Repayment Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_NOTES}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Partial bank transfer"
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
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm transition-colors disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? 'Recording...' : 'Confirm Repayment'}</span>
                </button>
              </div>
            </form>
          )}

          {tab === 'history' && (
            <div className="space-y-3">
              {debt.status === 'paid' && (
                <div className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl p-3">
                  This debt is fully settled and locked for ledger integrity.
                </div>
              )}
              {debtRepayments.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No repayments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {debtRepayments.map((rep) => {
                    const accName =
                      activeAccounts.find((a) => a.id === rep.accountId)?.name ?? 'Account';
                    return (
                      <div key={rep.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {formatShortDate(rep.repaymentDate)}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {accName}
                            {rep.notes ? ` · ${rep.notes}` : ''}
                          </div>
                        </div>
                        <div className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatMoney(rep.amountMinor, rep.currency)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'edit' && debt.status !== 'paid' && (
            <form onSubmit={handleSaveDetails} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Person Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.MAX_PERSON_NAME}
                    value={editPerson}
                    onChange={(e) => setEditPerson(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Promised Repayment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editPromisedDate}
                    onChange={(e) => setEditPromisedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Contact Info
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_PERSON_CONTACT}
                  value={editContact}
                  onChange={(e) => setEditContact(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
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
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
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
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm transition-colors disabled:opacity-60"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{saving ? 'Updating...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
