import {
  type Account,
  type CurrencyCode,
  type DateFormatOption,
  type Debt,
  SCHEMA_LIMITS,
  type Transaction,
} from '../types/finance';

/**
 * Convert a decimal string (e.g. "125.50") into exact integer minor units (12550)
 * without binary floating-point rounding drift.
 */
export function toMinorUnits(rawInput: string | number): number {
  const str = String(rawInput).trim().replace(/,/g, '');
  if (!str || !/^-?\d+(\.\d{0,2})?$/.test(str)) {
    return NaN;
  }
  const negative = str.startsWith('-');
  const unsigned = negative ? str.slice(1) : str;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const minor = parseInt(wholePart, 10) * 100 + parseInt(paddedFrac, 10);
  if (!Number.isSafeInteger(minor) || Math.abs(minor) > SCHEMA_LIMITS.MAX_AMOUNT_MINOR) {
    return NaN;
  }
  return negative ? -minor : minor;
}

export function minorToDecimalInput(minor: number): string {
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${minor < 0 ? '-' : ''}${whole}.${frac}`;
}

export function formatMoney(
  minor: number,
  currency: CurrencyCode = 'AED',
  options?: { showPlus?: boolean; compact?: boolean }
): string {
  const sign = minor < 0 ? '-' : options?.showPlus && minor > 0 ? '+' : '';
  const absVal = Math.abs(minor) / 100;

  const formattedNum = options?.compact && absVal >= 10000
    ? new Intl.NumberFormat('en-US', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(absVal)
    : new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(absVal);

  const symbolMap: Record<CurrencyCode, string> = {
    AED: 'AED ',
    SAR: 'SAR ',
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
  };
  return `${sign}${symbolMap[currency] ?? `${currency} `}${formattedNum}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthPrefix(dateISO?: string): string {
  return (dateISO ?? getTodayISO()).slice(0, 7);
}

export function formatDateStr(isoDate: string, format: DateFormatOption = 'DD/MM/YYYY'): string {
  if (!isoDate || !SCHEMA_LIMITS.DATE_PATTERN.test(isoDate)) return isoDate || '—';
  const [y, m, d] = isoDate.split('-');
  if (format === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  if (format === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
  return `${d}/${m}/${y}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate || !SCHEMA_LIMITS.DATE_PATTERN.test(isoDate)) return isoDate || '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function daysBetween(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function generateSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

/**
 * Compute exact ledger movement sign for an account.
 * BRD §3.5:
 * Current balance = Opening balance + income - expenses - lending + borrowing
 *   + repayments received - repayments made + transfers received - transfers sent
 */
export function getLedgerDeltaMinor(tx: Transaction): number {
  if (tx.isReversed) return 0;
  switch (tx.type) {
    case 'income':
    case 'borrowing':
    case 'repayment_received':
    case 'transfer_in':
      return tx.amountMinor;
    case 'expense':
    case 'lending':
    case 'repayment_made':
    case 'transfer_out':
      return -tx.amountMinor;
    case 'adjustment':
      return 0; // Reversal audit entries do not double-count since original tx has isReversed: true
    default:
      return 0;
  }
}

export interface ComputedAccount extends Account {
  currentBalanceMinor: number;
  netMovementMinor: number;
  transactionCount: number;
}

export function computeAccountBalances(
  accounts: Account[],
  transactions: Transaction[]
): ComputedAccount[] {
  const movementMap = new Map<string, { delta: number; count: number }>();

  for (const tx of transactions) {
    if (tx.isReversed || tx.type === 'adjustment') continue;
    const prev = movementMap.get(tx.accountId) ?? { delta: 0, count: 0 };
    prev.delta += getLedgerDeltaMinor(tx);
    prev.count += 1;
    movementMap.set(tx.accountId, prev);
  }

  return accounts.map((acc) => {
    const agg = movementMap.get(acc.id) ?? { delta: 0, count: 0 };
    return {
      ...acc,
      netMovementMinor: agg.delta,
      currentBalanceMinor: acc.openingBalanceMinor + agg.delta,
      transactionCount: agg.count,
    };
  });
}

export type DerivedDebtState = 'overdue' | 'upcoming' | 'active' | 'partially_paid' | 'paid';

export interface EnrichedDebt extends Debt {
  repaidAmountMinor: number;
  repaidPercent: number;
  isOverdue: boolean;
  isUpcoming: boolean;
  daysUntilDue: number;
  derivedState: DerivedDebtState;
}

export function enrichDebt(debt: Debt, upcomingWindowDays = 7, todayISO = getTodayISO()): EnrichedDebt {
  const repaidAmountMinor = Math.max(0, debt.originalAmountMinor - debt.outstandingAmountMinor);
  const repaidPercent =
    debt.originalAmountMinor > 0
      ? Math.min(100, Math.round((repaidAmountMinor / debt.originalAmountMinor) * 100))
      : 0;
  const daysUntilDue = daysBetween(todayISO, debt.promisedReturnDate);
  const isSettled = debt.status === 'paid' || debt.outstandingAmountMinor === 0;
  const isOverdue = !isSettled && daysUntilDue < 0;
  const isUpcoming = !isSettled && daysUntilDue >= 0 && daysUntilDue <= upcomingWindowDays;

  let derivedState: DerivedDebtState = debt.status;
  if (isSettled) {
    derivedState = 'paid';
  } else if (isOverdue) {
    derivedState = 'overdue';
  } else if (isUpcoming) {
    derivedState = 'upcoming';
  }

  return {
    ...debt,
    repaidAmountMinor,
    repaidPercent,
    isOverdue,
    isUpcoming,
    daysUntilDue,
    derivedState,
  };
}

export interface CurrencySummary {
  currency: CurrencyCode;
  totalAccountsMinor: number;
  totalReceivablesMinor: number;
  totalPayablesMinor: number;
  monthIncomeMinor: number;
  monthExpenseMinor: number;
  netPositionMinor: number;
}

/**
 * Multi-currency safe aggregation (BRD §3.5 & §3.8):
 * Never blindly sums balances across distinct currencies.
 */
export function computeFinancialSummary(
  accounts: ComputedAccount[],
  debts: Debt[],
  transactions: Transaction[],
  targetCurrency: CurrencyCode,
  monthPrefix = getMonthPrefix()
): CurrencySummary {
  const totalAccountsMinor = accounts
    .filter((a) => a.isActive && a.currency === targetCurrency)
    .reduce((sum, a) => sum + a.currentBalanceMinor, 0);

  const totalReceivablesMinor = debts
    .filter((d) => d.type === 'receivable' && d.status !== 'paid' && d.currency === targetCurrency)
    .reduce((sum, d) => sum + d.outstandingAmountMinor, 0);

  const totalPayablesMinor = debts
    .filter((d) => d.type === 'payable' && d.status !== 'paid' && d.currency === targetCurrency)
    .reduce((sum, d) => sum + d.outstandingAmountMinor, 0);

  let monthIncomeMinor = 0;
  let monthExpenseMinor = 0;

  for (const tx of transactions) {
    if (tx.isReversed || tx.currency !== targetCurrency) continue;
    if (!tx.transactionDate.startsWith(monthPrefix)) continue;
    if (tx.type === 'income') monthIncomeMinor += tx.amountMinor;
    if (tx.type === 'expense') monthExpenseMinor += tx.amountMinor;
  }

  // Net Financial Position = Active Accounts + Outstanding Receivables - Outstanding Payables
  const netPositionMinor = totalAccountsMinor + totalReceivablesMinor - totalPayablesMinor;

  return {
    currency: targetCurrency,
    totalAccountsMinor,
    totalReceivablesMinor,
    totalPayablesMinor,
    monthIncomeMinor,
    monthExpenseMinor,
    netPositionMinor,
  };
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  accountMap: Map<string, Account>
): void {
  const headers = [
    'Date',
    'Type',
    'Account',
    'Category',
    'Description',
    'Amount',
    'Currency',
    'Payment Method',
    'Status',
    'Notes',
  ];

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = transactions.map((tx) => [
    tx.transactionDate,
    tx.type,
    accountMap.get(tx.accountId)?.name ?? tx.accountId,
    tx.categoryName || '',
    tx.description || '',
    minorToDecimalInput(tx.amountMinor),
    tx.currency,
    tx.paymentMethod || '',
    tx.isReversed ? 'Reversed' : 'Posted',
    tx.notes || '',
  ]);

  const csvContent = [
    headers.map(escapeCsv).join(','),
    ...rows.map((r) => r.map(escapeCsv).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ambaan-ledger-${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
