import type { Timestamp } from 'firebase/firestore';

export const AUTHORIZED_EMAIL = 'abinabrahamcs@gmail.com';
export const AMBAAN_LOGO_PATH = '/assets/aistudio/WhatsApp_Image_2026-11-27_at_18.40.55_5624f83b.jpeg';

export type CurrencyCode = 'AED' | 'INR' | 'USD' | 'EUR' | 'GBP' | 'SAR';
export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type ThemePreference = 'dark' | 'light' | 'system';

export const SUPPORTED_CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'AED', label: 'UAE Dirham (AED)', symbol: 'AED' },
  { code: 'INR', label: 'Indian Rupee (INR)', symbol: '₹' },
  { code: 'USD', label: 'US Dollar (USD)', symbol: '$' },
  { code: 'EUR', label: 'Euro (EUR)', symbol: '€' },
  { code: 'GBP', label: 'British Pound (GBP)', symbol: '£' },
  { code: 'SAR', label: 'Saudi Riyal (SAR)', symbol: 'SAR' },
];

export type AccountType = 'bank' | 'cash' | 'wallet' | 'credit' | 'other';
export type CategoryKind = 'expense' | 'income';

export type TransactionType =
  | 'income'
  | 'expense'
  | 'lending'
  | 'borrowing'
  | 'repayment_received'
  | 'repayment_made'
  | 'transfer_in'
  | 'transfer_out'
  | 'adjustment';

export type DebtType = 'receivable' | 'payable';
export type DebtStatus = 'active' | 'partially_paid' | 'paid';
export type AlertType = 'overdue_debt' | 'upcoming_repayment' | 'reminder' | 'digest';

/**
 * Verbatim schema limits synchronized with firebase-blueprint.json & firestore.rules.
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  MAX_ID_LEN: 128,
  MAX_DISPLAY_NAME: 100,
  MAX_ACCOUNT_NAME: 80,
  MAX_ACCOUNT_DESC: 300,
  MAX_CATEGORY_NAME: 60,
  MAX_TX_DESC: 200,
  MAX_PAYMENT_METHOD: 40,
  MAX_NOTES: 500,
  MAX_PERSON_NAME: 100,
  MAX_PERSON_CONTACT: 120,
  MAX_NOTE_TITLE: 120,
  MAX_NOTE_CONTENT: 2000,
  MAX_NOTE_CATEGORY: 50,
  MAX_ALERT_SUBJECT: 200,
  MAX_AMOUNT_MINOR: 100_000_000_000,
} as const;

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  defaultCurrency: CurrencyCode;
  dateFormat: DateFormatOption;
  theme: ThemePreference;
  emailAlertsEnabled: boolean;
  upcomingAlertDays: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Account {
  id: string;
  ownerId: string;
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  openingBalanceMinor: number;
  openingDate: string;
  description: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  kind: CategoryKind;
  color: string;
  isSystem: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  amountMinor: number;
  currency: CurrencyCode;
  accountId: string;
  categoryId: string;
  categoryName: string;
  description: string;
  transactionDate: string;
  paymentMethod: string;
  notes: string;
  relatedDebtId: string;
  relatedTransferId: string;
  isReversed: boolean;
  reversedByTxId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Debt {
  id: string;
  ownerId: string;
  type: DebtType;
  personName: string;
  personContact: string;
  originalAmountMinor: number;
  outstandingAmountMinor: number;
  currency: CurrencyCode;
  borrowDate: string;
  promisedReturnDate: string;
  accountId: string;
  description: string;
  notes: string;
  status: DebtStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DebtRepayment {
  id: string;
  ownerId: string;
  debtId: string;
  debtType: DebtType;
  personName: string;
  amountMinor: number;
  currency: CurrencyCode;
  accountId: string;
  repaymentDate: string;
  notes: string;
  transactionId: string;
  createdAt?: Timestamp;
}

export interface Transfer {
  id: string;
  ownerId: string;
  fromAccountId: string;
  toAccountId: string;
  amountMinor: number;
  currency: CurrencyCode;
  transferDate: string;
  description: string;
  notes: string;
  createdAt?: Timestamp;
}

export interface Note {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: string;
  isPinned: boolean;
  reminderDate: string;
  reminderDone: boolean;
  relatedDebtId: string;
  relatedAccountId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AlertLog {
  id: string;
  ownerId: string;
  recipientEmail: string;
  alertType: AlertType;
  subject: string;
  itemCount: number;
  gmailMessageId: string;
  createdAt?: Timestamp;
}

export const DEFAULT_EXPENSE_CATEGORIES: { id: string; name: string; color: string }[] = [
  { id: 'exp_food', name: 'Food & Groceries', color: '#EAB308' },
  { id: 'exp_shopping', name: 'Shopping', color: '#3B82F6' },
  { id: 'exp_transport', name: 'Transportation', color: '#0EA5E9' },
  { id: 'exp_fuel', name: 'Fuel', color: '#F97316' },
  { id: 'exp_utilities', name: 'Utilities', color: '#14B8A6' },
  { id: 'exp_rent', name: 'Rent', color: '#6366F1' },
  { id: 'exp_medical', name: 'Medical', color: '#EF4444' },
  { id: 'exp_education', name: 'Education', color: '#8B5CF6' },
  { id: 'exp_entertainment', name: 'Entertainment', color: '#EC4899' },
  { id: 'exp_travel', name: 'Travel', color: '#06B6D4' },
  { id: 'exp_family', name: 'Family', color: '#10B981' },
  { id: 'exp_personal', name: 'Personal', color: '#A855F7' },
  { id: 'exp_other', name: 'Other', color: '#64748B' },
];

export const DEFAULT_INCOME_CATEGORIES: { id: string; name: string; color: string }[] = [
  { id: 'inc_salary', name: 'Salary', color: '#10B981' },
  { id: 'inc_freelance', name: 'Freelance', color: '#0EA5E9' },
  { id: 'inc_business', name: 'Business Income', color: '#EAB308' },
  { id: 'inc_interest', name: 'Interest', color: '#14B8A6' },
  { id: 'inc_refund', name: 'Refund', color: '#6366F1' },
  { id: 'inc_other', name: 'Other Income', color: '#64748B' },
];

export const PAYMENT_METHODS = [
  'Bank Transfer',
  'Debit Card',
  'Credit Card',
  'Cash',
  'Apple Pay / Wallet',
  'UPI / Instant Pay',
  'Cheque',
  'Other',
];

export type NavTab =
  | 'dashboard'
  | 'debts'
  | 'transactions'
  | 'accounts'
  | 'reports'
  | 'notes'
  | 'settings';

export type QuickEntryMode =
  | 'expense'
  | 'income'
  | 'receivable'
  | 'payable'
  | 'transfer'
  | 'note';
