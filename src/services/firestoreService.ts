import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  runTransaction,
  serverTimestamp,
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AUTHORIZED_EMAIL,
  type AccountType,
  type AlertType,
  type CategoryKind,
  type CurrencyCode,
  type DateFormatOption,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  type Debt,
  type DebtType,
  SCHEMA_LIMITS,
  type ThemePreference,
  type Transaction,
} from '../types/finance';
import { clampStr, generateSafeId, getTodayISO } from '../utils/ledger';

function userDocRef(uid: string) {
  return doc(db, 'users', uid);
}

function subDocRef(uid: string, sub: string, id: string) {
  return doc(db, 'users', uid, sub, id);
}

/**
 * Ensures the owner profile exists and seeds BRD default categories once.
 */
export async function initializeUserAndDefaults(
  uid: string,
  displayName: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(userDocRef(uid));
    if (!snap.exists()) {
      await setDoc(userDocRef(uid), {
        ownerId: uid,
        displayName: clampStr(displayName || 'Abin Abraham', SCHEMA_LIMITS.MAX_DISPLAY_NAME),
        email: AUTHORIZED_EMAIL,
        defaultCurrency: 'AED' as CurrencyCode,
        dateFormat: 'DD/MM/YYYY' as DateFormatOption,
        theme: 'dark' as ThemePreference,
        emailAlertsEnabled: true,
        upcomingAlertDays: 7,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Seed default categories if none exist yet
    const catCol = collection(db, 'users', uid, 'categories');
    const existingCats = await getDocs(query(catCol, where('ownerId', '==', uid)));
    if (existingCats.empty) {
      const batch = writeBatch(db);
      for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
        batch.set(subDocRef(uid, 'categories', cat.id), {
          ownerId: uid,
          name: cat.name,
          kind: 'expense' as CategoryKind,
          color: cat.color,
          isSystem: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const cat of DEFAULT_INCOME_CATEGORIES) {
        batch.set(subDocRef(uid, 'categories', cat.id), {
          ownerId: uid,
          name: cat.name,
          kind: 'income' as CategoryKind,
          color: cat.color,
          isSystem: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    defaultCurrency?: CurrencyCode;
    dateFormat?: DateFormatOption;
    theme?: ThemePreference;
    emailAlertsEnabled?: boolean;
    upcomingAlertDays?: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) {
      payload.displayName = clampStr(updates.displayName || 'Abin', SCHEMA_LIMITS.MAX_DISPLAY_NAME);
    }
    if (updates.defaultCurrency !== undefined) payload.defaultCurrency = updates.defaultCurrency;
    if (updates.dateFormat !== undefined) payload.dateFormat = updates.dateFormat;
    if (updates.theme !== undefined) payload.theme = updates.theme;
    if (updates.emailAlertsEnabled !== undefined) {
      payload.emailAlertsEnabled = Boolean(updates.emailAlertsEnabled);
    }
    if (updates.upcomingAlertDays !== undefined) {
      payload.upcomingAlertDays = Math.min(30, Math.max(1, Math.round(updates.upcomingAlertDays)));
    }
    await updateDoc(userDocRef(uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------
export async function createAccount(
  uid: string,
  input: {
    name: string;
    type: AccountType;
    currency: CurrencyCode;
    openingBalanceMinor: number;
    openingDate: string;
    description?: string;
  }
): Promise<string> {
  const id = generateSafeId('acc');
  const path = `users/${uid}/accounts/${id}`;
  try {
    await setDoc(subDocRef(uid, 'accounts', id), {
      ownerId: uid,
      name: clampStr(input.name, SCHEMA_LIMITS.MAX_ACCOUNT_NAME),
      type: input.type,
      currency: input.currency,
      openingBalanceMinor: Math.trunc(input.openingBalanceMinor),
      openingDate: input.openingDate || getTodayISO(),
      description: clampStr(input.description || '', SCHEMA_LIMITS.MAX_ACCOUNT_DESC),
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAccount(
  uid: string,
  accountId: string,
  input: {
    name?: string;
    type?: AccountType;
    currency?: CurrencyCode;
    openingBalanceMinor?: number;
    openingDate?: string;
    description?: string;
    isActive?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.name !== undefined) payload.name = clampStr(input.name, SCHEMA_LIMITS.MAX_ACCOUNT_NAME);
    if (input.type !== undefined) payload.type = input.type;
    if (input.currency !== undefined) payload.currency = input.currency;
    if (input.openingBalanceMinor !== undefined) {
      payload.openingBalanceMinor = Math.trunc(input.openingBalanceMinor);
    }
    if (input.openingDate !== undefined) payload.openingDate = input.openingDate;
    if (input.description !== undefined) {
      payload.description = clampStr(input.description, SCHEMA_LIMITS.MAX_ACCOUNT_DESC);
    }
    if (input.isActive !== undefined) payload.isActive = Boolean(input.isActive);
    await updateDoc(subDocRef(uid, 'accounts', accountId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
export async function createCategory(
  uid: string,
  input: { name: string; kind: CategoryKind; color: string }
): Promise<string> {
  const id = generateSafeId('cat');
  const path = `users/${uid}/categories/${id}`;
  try {
    await setDoc(subDocRef(uid, 'categories', id), {
      ownerId: uid,
      name: clampStr(input.name, SCHEMA_LIMITS.MAX_CATEGORY_NAME),
      kind: input.kind,
      color: clampStr(input.color || '#EAB308', 20),
      isSystem: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCategory(uid: string, categoryId: string): Promise<void> {
  const path = `users/${uid}/categories/${categoryId}`;
  try {
    await deleteDoc(subDocRef(uid, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Income & Expense Transactions + Auditable Reversal
// ---------------------------------------------------------------------------
export async function createTransaction(
  uid: string,
  input: {
    type: 'income' | 'expense';
    amountMinor: number;
    currency: CurrencyCode;
    accountId: string;
    categoryId: string;
    categoryName: string;
    description: string;
    transactionDate: string;
    paymentMethod?: string;
    notes?: string;
  }
): Promise<string> {
  const id = generateSafeId('tx');
  const path = `users/${uid}/transactions/${id}`;
  try {
    await setDoc(subDocRef(uid, 'transactions', id), {
      ownerId: uid,
      type: input.type,
      amountMinor: Math.trunc(input.amountMinor),
      currency: input.currency,
      accountId: input.accountId,
      categoryId: input.categoryId,
      categoryName: clampStr(input.categoryName, 80),
      description: clampStr(input.description, SCHEMA_LIMITS.MAX_TX_DESC),
      transactionDate: input.transactionDate || getTodayISO(),
      paymentMethod: clampStr(input.paymentMethod || 'Bank Transfer', SCHEMA_LIMITS.MAX_PAYMENT_METHOD),
      notes: clampStr(input.notes || '', SCHEMA_LIMITS.MAX_NOTES),
      relatedDebtId: '',
      relatedTransferId: '',
      isReversed: false,
      reversedByTxId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateIncomeExpenseTransaction(
  uid: string,
  transactionId: string,
  input: {
    amountMinor: number;
    currency: CurrencyCode;
    accountId: string;
    categoryId: string;
    categoryName: string;
    description: string;
    transactionDate: string;
    paymentMethod: string;
    notes: string;
  }
): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await updateDoc(subDocRef(uid, 'transactions', transactionId), {
      amountMinor: Math.trunc(input.amountMinor),
      currency: input.currency,
      accountId: input.accountId,
      categoryId: input.categoryId,
      categoryName: clampStr(input.categoryName, 80),
      description: clampStr(input.description, SCHEMA_LIMITS.MAX_TX_DESC),
      transactionDate: input.transactionDate,
      paymentMethod: clampStr(input.paymentMethod, SCHEMA_LIMITS.MAX_PAYMENT_METHOD),
      notes: clampStr(input.notes, SCHEMA_LIMITS.MAX_NOTES),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Auditable Reversal (BRD §3.6):
 * Atomically marks the posted transaction reversed and inserts a linked adjustment audit record.
 */
export async function reverseTransaction(
  uid: string,
  originalTx: Transaction,
  reason = 'Reversed by user'
): Promise<string> {
  const reversalId = generateSafeId('rev');
  const path = `users/${uid}/transactions/${originalTx.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(subDocRef(uid, 'transactions', reversalId), {
      ownerId: uid,
      type: 'adjustment',
      amountMinor: originalTx.amountMinor,
      currency: originalTx.currency,
      accountId: originalTx.accountId,
      categoryId: originalTx.categoryId,
      categoryName: originalTx.categoryName || 'Reversal',
      description: clampStr(`Reversal: ${originalTx.description || originalTx.type}`, SCHEMA_LIMITS.MAX_TX_DESC),
      transactionDate: getTodayISO(),
      paymentMethod: 'Ledger Reversal',
      notes: clampStr(`Reverses ${originalTx.id}. ${reason}`, SCHEMA_LIMITS.MAX_NOTES),
      relatedDebtId: originalTx.relatedDebtId || '',
      relatedTransferId: originalTx.relatedTransferId || '',
      isReversed: false,
      reversedByTxId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(subDocRef(uid, 'transactions', originalTx.id), {
      isReversed: true,
      reversedByTxId: reversalId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return reversalId;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Debts (Receivables & Payables) + Atomic Ledger Posting + Repayments
// ---------------------------------------------------------------------------
export async function createDebtWithLedger(
  uid: string,
  input: {
    type: DebtType;
    personName: string;
    personContact?: string;
    originalAmountMinor: number;
    currency: CurrencyCode;
    borrowDate: string;
    promisedReturnDate: string;
    accountId: string;
    description?: string;
    notes?: string;
  }
): Promise<{ debtId: string; transactionId: string }> {
  const debtId = generateSafeId('debt');
  const txId = generateSafeId('tx');
  const path = `users/${uid}/debts/${debtId}`;
  try {
    const batch = writeBatch(db);
    const amountMinor = Math.trunc(input.originalAmountMinor);
    const personName = clampStr(input.personName, SCHEMA_LIMITS.MAX_PERSON_NAME);
    const description = clampStr(
      input.description || (input.type === 'receivable' ? `Lent to ${personName}` : `Borrowed from ${personName}`),
      SCHEMA_LIMITS.MAX_TX_DESC
    );

    batch.set(subDocRef(uid, 'debts', debtId), {
      ownerId: uid,
      type: input.type,
      personName,
      personContact: clampStr(input.personContact || '', SCHEMA_LIMITS.MAX_PERSON_CONTACT),
      originalAmountMinor: amountMinor,
      outstandingAmountMinor: amountMinor,
      currency: input.currency,
      borrowDate: input.borrowDate || getTodayISO(),
      promisedReturnDate: input.promisedReturnDate,
      accountId: input.accountId,
      description,
      notes: clampStr(input.notes || '', SCHEMA_LIMITS.MAX_NOTES),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(subDocRef(uid, 'transactions', txId), {
      ownerId: uid,
      type: input.type === 'receivable' ? 'lending' : 'borrowing',
      amountMinor,
      currency: input.currency,
      accountId: input.accountId,
      categoryId: '',
      categoryName: input.type === 'receivable' ? 'Money Lent' : 'Money Borrowed',
      description,
      transactionDate: input.borrowDate || getTodayISO(),
      paymentMethod: 'Account Ledger',
      notes: clampStr(input.notes || `Promised return: ${input.promisedReturnDate}`, SCHEMA_LIMITS.MAX_NOTES),
      relatedDebtId: debtId,
      relatedTransferId: '',
      isReversed: false,
      reversedByTxId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { debtId, transactionId: txId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Atomically records a partial or full debt repayment via Firestore runTransaction:
 * 1. Reads current debt outstanding balance safely on server.
 * 2. Updates Debt.outstandingAmountMinor & Debt.status ('partially_paid' | 'paid').
 * 3. Creates DebtRepayment record.
 * 4. Creates linked repayment_received / repayment_made ledger Transaction.
 */
export async function recordDebtRepayment(
  uid: string,
  input: {
    debtId: string;
    amountMinor: number;
    accountId: string;
    repaymentDate: string;
    notes?: string;
  }
): Promise<{ repaymentId: string; transactionId: string }> {
  const repaymentId = generateSafeId('rep');
  const txId = generateSafeId('tx');
  const debtPath = `users/${uid}/debts/${input.debtId}`;

  try {
    await runTransaction(db, async (transaction) => {
      const debtRef = subDocRef(uid, 'debts', input.debtId);
      const debtSnap = await transaction.get(debtRef);
      if (!debtSnap.exists()) {
        throw new Error('Debt record no longer exists.');
      }

      const debtData = debtSnap.data() as Debt;
      const paymentMinor = Math.trunc(input.amountMinor);
      if (paymentMinor <= 0) {
        throw new Error('Repayment amount must be greater than zero.');
      }
      if (paymentMinor > debtData.outstandingAmountMinor) {
        throw new Error('Repayment exceeds remaining outstanding balance.');
      }

      const nextOutstanding = debtData.outstandingAmountMinor - paymentMinor;
      const nextStatus = nextOutstanding === 0 ? 'paid' : 'partially_paid';

      transaction.update(debtRef, {
        outstandingAmountMinor: nextOutstanding,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      transaction.set(subDocRef(uid, 'transactions', txId), {
        ownerId: uid,
        type: debtData.type === 'receivable' ? 'repayment_received' : 'repayment_made',
        amountMinor: paymentMinor,
        currency: debtData.currency,
        accountId: input.accountId,
        categoryId: '',
        categoryName: debtData.type === 'receivable' ? 'Repayment Received' : 'Repayment Made',
        description: clampStr(
          debtData.type === 'receivable'
            ? `Repayment from ${debtData.personName}`
            : `Repayment to ${debtData.personName}`,
          SCHEMA_LIMITS.MAX_TX_DESC
        ),
        transactionDate: input.repaymentDate || getTodayISO(),
        paymentMethod: 'Account Ledger',
        notes: clampStr(input.notes || '', SCHEMA_LIMITS.MAX_NOTES),
        relatedDebtId: input.debtId,
        relatedTransferId: '',
        isReversed: false,
        reversedByTxId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      transaction.set(subDocRef(uid, 'debt_repayments', repaymentId), {
        ownerId: uid,
        debtId: input.debtId,
        debtType: debtData.type,
        personName: debtData.personName,
        amountMinor: paymentMinor,
        currency: debtData.currency,
        accountId: input.accountId,
        repaymentDate: input.repaymentDate || getTodayISO(),
        notes: clampStr(input.notes || '', SCHEMA_LIMITS.MAX_NOTES),
        transactionId: txId,
        createdAt: serverTimestamp(),
      });
    });

    return { repaymentId, transactionId: txId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, debtPath);
  }
}

export async function updateDebtDetails(
  uid: string,
  debtId: string,
  input: {
    personName: string;
    personContact: string;
    promisedReturnDate: string;
    description: string;
    notes: string;
  }
): Promise<void> {
  const path = `users/${uid}/debts/${debtId}`;
  try {
    await updateDoc(subDocRef(uid, 'debts', debtId), {
      personName: clampStr(input.personName, SCHEMA_LIMITS.MAX_PERSON_NAME),
      personContact: clampStr(input.personContact, SCHEMA_LIMITS.MAX_PERSON_CONTACT),
      promisedReturnDate: input.promisedReturnDate,
      description: clampStr(input.description, SCHEMA_LIMITS.MAX_TX_DESC),
      notes: clampStr(input.notes, SCHEMA_LIMITS.MAX_NOTES),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Account Transfers (Paired Ledger Entries — Neutral to Income/Expense)
// ---------------------------------------------------------------------------
export async function createTransferWithLedger(
  uid: string,
  input: {
    fromAccountId: string;
    fromAccountName: string;
    toAccountId: string;
    toAccountName: string;
    amountMinor: number;
    currency: CurrencyCode;
    transferDate: string;
    description?: string;
    notes?: string;
  }
): Promise<string> {
  if (input.fromAccountId === input.toAccountId) {
    throw new Error('Source and destination accounts must be different.');
  }
  const transferId = generateSafeId('trf');
  const outTxId = generateSafeId('txo');
  const inTxId = generateSafeId('txi');
  const path = `users/${uid}/transfers/${transferId}`;

  try {
    const batch = writeBatch(db);
    const amountMinor = Math.trunc(input.amountMinor);
    const desc = clampStr(
      input.description || `Transfer: ${input.fromAccountName} to ${input.toAccountName}`,
      SCHEMA_LIMITS.MAX_TX_DESC
    );

    batch.set(subDocRef(uid, 'transfers', transferId), {
      ownerId: uid,
      fromAccountId: input.fromAccountId,
      toAccountId: input.toAccountId,
      amountMinor,
      currency: input.currency,
      transferDate: input.transferDate || getTodayISO(),
      description: desc,
      notes: clampStr(input.notes || '', SCHEMA_LIMITS.MAX_NOTES),
      createdAt: serverTimestamp(),
    });

    batch.set(subDocRef(uid, 'transactions', outTxId), {
      ownerId: uid,
      type: 'transfer_out',
      amountMinor,
      currency: input.currency,
      accountId: input.fromAccountId,
      categoryId: '',
      categoryName: 'Transfer Out',
      description: clampStr(`To ${input.toAccountName}${input.description ? ` · ${input.description}` : ''}`, SCHEMA_LIMITS.MAX_TX_DESC),
      transactionDate: input.transferDate || getTodayISO(),
      paymentMethod: 'Internal Transfer',
      notes: clampStr(input.notes || '', SCHEMA_LIMITS.MAX_NOTES),
      relatedDebtId: '',
      relatedTransferId: transferId,
      isReversed: false,
      reversedByTxId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(subDocRef(uid, 'transactions', inTxId), {
      ownerId: uid,
      type: 'transfer_in',
      amountMinor,
      currency: input.currency,
      accountId: input.toAccountId,
      categoryId: '',
      categoryName: 'Transfer In',
      description: clampStr(`From ${input.fromAccountName}${input.description ? ` · ${input.description}` : ''}`, SCHEMA_LIMITS.MAX_TX_DESC),
      transactionDate: input.transferDate || getTodayISO(),
      paymentMethod: 'Internal Transfer',
      notes: clampStr(input.notes || '', SCHEMA_LIMITS.MAX_NOTES),
      relatedDebtId: '',
      relatedTransferId: transferId,
      isReversed: false,
      reversedByTxId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return transferId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Notes & Reminders
// ---------------------------------------------------------------------------
export async function createNote(
  uid: string,
  input: {
    title: string;
    content?: string;
    category?: string;
    isPinned?: boolean;
    reminderDate?: string;
    relatedDebtId?: string;
    relatedAccountId?: string;
  }
): Promise<string> {
  const id = generateSafeId('note');
  const path = `users/${uid}/notes/${id}`;
  try {
    await setDoc(subDocRef(uid, 'notes', id), {
      ownerId: uid,
      title: clampStr(input.title, SCHEMA_LIMITS.MAX_NOTE_TITLE),
      content: clampStr(input.content || '', SCHEMA_LIMITS.MAX_NOTE_CONTENT),
      category: clampStr(input.category || 'Follow-up', SCHEMA_LIMITS.MAX_NOTE_CATEGORY),
      isPinned: Boolean(input.isPinned),
      reminderDate: input.reminderDate || '',
      reminderDone: false,
      relatedDebtId: input.relatedDebtId || '',
      relatedAccountId: input.relatedAccountId || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNote(
  uid: string,
  noteId: string,
  input: {
    title?: string;
    content?: string;
    category?: string;
    isPinned?: boolean;
    reminderDate?: string;
    reminderDone?: boolean;
    relatedDebtId?: string;
    relatedAccountId?: string;
  }
): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.title !== undefined) payload.title = clampStr(input.title, SCHEMA_LIMITS.MAX_NOTE_TITLE);
    if (input.content !== undefined) payload.content = clampStr(input.content, SCHEMA_LIMITS.MAX_NOTE_CONTENT);
    if (input.category !== undefined) payload.category = clampStr(input.category, SCHEMA_LIMITS.MAX_NOTE_CATEGORY);
    if (input.isPinned !== undefined) payload.isPinned = Boolean(input.isPinned);
    if (input.reminderDate !== undefined) payload.reminderDate = input.reminderDate;
    if (input.reminderDone !== undefined) payload.reminderDone = Boolean(input.reminderDone);
    if (input.relatedDebtId !== undefined) payload.relatedDebtId = input.relatedDebtId;
    if (input.relatedAccountId !== undefined) payload.relatedAccountId = input.relatedAccountId;
    await updateDoc(subDocRef(uid, 'notes', noteId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNote(uid: string, noteId: string): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(subDocRef(uid, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Alert Audit Logs
// ---------------------------------------------------------------------------
export async function logGmailAlert(
  uid: string,
  input: {
    alertType: AlertType;
    subject: string;
    itemCount: number;
    gmailMessageId: string;
  }
): Promise<string> {
  const id = generateSafeId('alrt');
  const path = `users/${uid}/alert_logs/${id}`;
  try {
    await setDoc(subDocRef(uid, 'alert_logs', id), {
      ownerId: uid,
      recipientEmail: AUTHORIZED_EMAIL,
      alertType: input.alertType,
      subject: clampStr(input.subject, SCHEMA_LIMITS.MAX_ALERT_SUBJECT),
      itemCount: Math.max(1, Math.min(500, Math.trunc(input.itemCount))),
      gmailMessageId: clampStr(input.gmailMessageId || 'sent', 128),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
