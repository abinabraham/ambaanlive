/**
 * Ambaan Firestore Security Rules Verification Matrix ("Dirty Dozen" TDD Spec).
 * Designed for execution against the Firebase Firestore Emulator via
 * @firebase/rules-unit-testing when running local rule test suites.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: {
    uid: string;
    email: string;
    email_verified: boolean;
  } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

const OWNER_UID = 'owner_abin_uid';
const OWNER_AUTH = {
  uid: OWNER_UID,
  email: 'abinabrahamcs@gmail.com',
  email_verified: true,
};

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthorized Email Access',
    operation: 'create',
    path: `users/${OWNER_UID}/accounts/acc_1`,
    auth: { uid: OWNER_UID, email: 'attacker@gmail.com', email_verified: true },
    payload: { ownerId: OWNER_UID, name: 'Rogue Bank', type: 'bank', currency: 'AED', openingBalanceMinor: 0, openingDate: '2026-11-27', description: '', isActive: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Email Spoofing with email_verified: false',
    operation: 'get',
    path: `users/${OWNER_UID}`,
    auth: { uid: OWNER_UID, email: 'abinabrahamcs@gmail.com', email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-UID Ownership Spoof',
    operation: 'create',
    path: `users/other_uid/accounts/acc_1`,
    auth: OWNER_AUTH,
    payload: { ownerId: 'other_uid', name: 'Bank', type: 'bank', currency: 'AED', openingBalanceMinor: 1000, openingDate: '2026-11-27', description: '', isActive: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: `users/${OWNER_UID}/accounts/acc_shadow`,
    auth: OWNER_AUTH,
    payload: { ownerId: OWNER_UID, name: 'Bank', type: 'bank', currency: 'AED', openingBalanceMinor: 1000, openingDate: '2026-11-27', description: '', isActive: true, isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Floating-Point Money Poisoning',
    operation: 'create',
    path: `users/${OWNER_UID}/transactions/tx_float`,
    auth: OWNER_AUTH,
    payload: { ownerId: OWNER_UID, type: 'expense', amountMinor: 150.55, currency: 'AED', accountId: 'acc_1', categoryId: 'food', categoryName: 'Food', description: 'Dinner', transactionDate: '2026-11-27', paymentMethod: 'Card', notes: '', relatedDebtId: '', relatedTransferId: '', isReversed: false, reversedByTxId: '' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Negative Amount & Outstanding Overflow Debt Fraud',
    operation: 'create',
    path: `users/${OWNER_UID}/debts/debt_bad`,
    auth: OWNER_AUTH,
    payload: { ownerId: OWNER_UID, type: 'receivable', personName: 'John', personContact: '', originalAmountMinor: -5000, outstandingAmountMinor: 9000, currency: 'AED', borrowDate: '2026-11-01', promisedReturnDate: '2026-12-01', accountId: 'acc_1', description: 'Loan', notes: '', status: 'active' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID Poisoning (Oversized / Invalid Characters)',
    operation: 'create',
    path: `users/${OWNER_UID}/notes/${'a'.repeat(150)}`,
    auth: OWNER_AUTH,
    payload: { ownerId: OWNER_UID, title: 'Note', content: 'Body', category: 'General', isPinned: false, reminderDate: '', reminderDone: false, relatedDebtId: '', relatedAccountId: '' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Transaction Referencing Non-Existent Account',
    operation: 'create',
    path: `users/${OWNER_UID}/transactions/tx_orphan`,
    auth: OWNER_AUTH,
    payload: { ownerId: OWNER_UID, type: 'expense', amountMinor: 5000, currency: 'AED', accountId: 'non_existent_acc', categoryId: 'food', categoryName: 'Food', description: 'Orphan', transactionDate: '2026-11-27', paymentMethod: 'Cash', notes: '', relatedDebtId: '', relatedTransferId: '', isReversed: false, reversedByTxId: '' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Self-Transfer Loop (fromAccountId == toAccountId)',
    operation: 'create',
    path: `users/${OWNER_UID}/transfers/tr_self`,
    auth: OWNER_AUTH,
    payload: { ownerId: OWNER_UID, fromAccountId: 'acc_1', toAccountId: 'acc_1', amountMinor: 10000, currency: 'AED', transferDate: '2026-11-27', description: 'Self loop', notes: '' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery (Backdated createdAt)',
    operation: 'create',
    path: `users/${OWNER_UID}/notes/note_backdated`,
    auth: OWNER_AUTH,
    payload: { ownerId: OWNER_UID, title: 'Note', content: 'Body', category: 'General', isPinned: false, reminderDate: '', reminderDone: false, relatedDebtId: '', relatedAccountId: '', createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Bypass on Settled (Paid) Debt',
    operation: 'update',
    path: `users/${OWNER_UID}/debts/debt_paid`,
    auth: OWNER_AUTH,
    payload: { outstandingAmountMinor: 50000, status: 'active' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable Audit Log Tampering (AlertLog Delete/Update)',
    operation: 'delete',
    path: `users/${OWNER_UID}/alert_logs/log_1`,
    auth: OWNER_AUTH,
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
