import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { initializeUserAndDefaults, updateUserProfile } from '../services/firestoreService';
import {
  type Account,
  type AlertLog,
  type Category,
  type CurrencyCode,
  type Debt,
  type DebtRepayment,
  type Note,
  type ThemePreference,
  type Transaction,
  type Transfer,
  type UserProfile,
} from '../types/finance';
import {
  type ComputedAccount,
  computeAccountBalances,
  computeFinancialSummary,
  type CurrencySummary,
  type EnrichedDebt,
  enrichDebt,
  getTodayISO,
} from '../utils/ledger';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface FinanceContextValue {
  loading: boolean;
  profile: UserProfile | null;
  accounts: ComputedAccount[];
  activeAccounts: ComputedAccount[];
  categories: Category[];
  transactions: Transaction[];
  debts: EnrichedDebt[];
  repayments: DebtRepayment[];
  transfers: Transfer[];
  notes: Note[];
  alertLogs: AlertLog[];
  selectedCurrency: CurrencyCode;
  setSelectedCurrency: (currency: CurrencyCode) => void;
  availableCurrencies: CurrencyCode[];
  summary: CurrencySummary;
  overdueDebts: EnrichedDebt[];
  upcomingDebts: EnrichedDebt[];
  dueNotes: Note[];
  theme: 'dark' | 'light';
  toggleTheme: () => Promise<void>;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  lastUsedAccountId: string;
  setLastUsedAccountId: (id: string) => void;
  lastUsedCategoryId: string;
  setLastUsedCategoryId: (id: string) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

function applyHtmlTheme(resolved: 'dark' | 'light') {
  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', resolved === 'dark' ? '#061325' : '#F8FAFC');
  }
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, isAuthorized } = useAuth();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rawAccounts, setRawAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [rawDebts, setRawDebts] = useState<Debt[]>([]);
  const [repayments, setRepayments] = useState<DebtRepayment[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [alertLogs, setAlertLogs] = useState<AlertLog[]>([]);

  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>('AED');
  const [lastUsedAccountId, setLastUsedAccountId] = useState('');
  const [lastUsedCategoryId, setLastUsedCategoryId] = useState('exp_food');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [localTheme, setLocalTheme] = useState<'dark' | 'light'>('dark');

  const pushToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Resolve theme preference
  const resolvedTheme: 'dark' | 'light' = useMemo(() => {
    const pref = profile?.theme;
    if (!pref) return localTheme;
    if (pref === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return pref;
  }, [profile?.theme, localTheme]);

  useEffect(() => {
    applyHtmlTheme(resolvedTheme);
  }, [resolvedTheme]);

  const setThemePreference = useCallback(
    async (pref: ThemePreference) => {
      if (pref !== 'system') setLocalTheme(pref);
      if (user && isAuthorized) {
        await updateUserProfile(user.uid, { theme: pref });
      }
    },
    [user, isAuthorized]
  );

  const toggleTheme = useCallback(async () => {
    const next: 'dark' | 'light' = resolvedTheme === 'dark' ? 'light' : 'dark';
    await setThemePreference(next);
  }, [resolvedTheme, setThemePreference]);

  // Attach real-time Firestore listeners only once authenticated & strictly authorized
  useEffect(() => {
    if (!authReady) return;
    if (!user || !isAuthorized) {
      setProfile(null);
      setRawAccounts([]);
      setCategories([]);
      setTransactions([]);
      setRawDebts([]);
      setRepayments([]);
      setTransfers([]);
      setNotes([]);
      setAlertLogs([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const unsubs: (() => void)[] = [];

    const setup = async () => {
      setLoading(true);
      await initializeUserAndDefaults(user.uid, user.displayName || 'Abin Abraham');
      if (cancelled) return;

      const uid = user.uid;

      // 1. Profile
      const profilePath = `users/${uid}`;
      unsubs.push(
        onSnapshot(
          doc(db, 'users', uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as UserProfile;
              setProfile(data);
              setSelectedCurrency((prev) => prev || data.defaultCurrency || 'AED');
            }
            setLoading(false);
          },
          (err) => handleFirestoreError(err, OperationType.GET, profilePath)
        )
      );

      // Helper for owner-scoped collection listeners (Pillar 8 compliant)
      const listenCol = <T extends { id: string }>(
        subName: string,
        setter: React.Dispatch<React.SetStateAction<T[]>>,
        sorter?: (a: T, b: T) => number
      ) => {
        const colPath = `users/${uid}/${subName}`;
        const q = query(collection(db, 'users', uid, subName), where('ownerId', '==', uid));
        unsubs.push(
          onSnapshot(
            q,
            (snapshot) => {
              const items = snapshot.docs.map((d) => ({
                ...(d.data() as Omit<T, 'id'>),
                id: d.id,
              })) as T[];
              if (sorter) items.sort(sorter);
              setter(items);
            },
            (err) => handleFirestoreError(err, OperationType.LIST, colPath)
          )
        );
      };

      listenCol<Account>('accounts', setRawAccounts, (a, b) => a.name.localeCompare(b.name));
      listenCol<Category>('categories', setCategories, (a, b) => a.name.localeCompare(b.name));
      listenCol<Transaction>('transactions', setTransactions, (a, b) => {
        const dateCmp = b.transactionDate.localeCompare(a.transactionDate);
        if (dateCmp !== 0) return dateCmp;
        const aSec = a.createdAt?.seconds ?? 0;
        const bSec = b.createdAt?.seconds ?? 0;
        return bSec - aSec;
      });
      listenCol<Debt>('debts', setRawDebts, (a, b) =>
        a.promisedReturnDate.localeCompare(b.promisedReturnDate)
      );
      listenCol<DebtRepayment>('debt_repayments', setRepayments, (a, b) =>
        b.repaymentDate.localeCompare(a.repaymentDate)
      );
      listenCol<Transfer>('transfers', setTransfers, (a, b) =>
        b.transferDate.localeCompare(a.transferDate)
      );
      listenCol<Note>('notes', setNotes, (a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        const aSec = a.updatedAt?.seconds ?? 0;
        const bSec = b.updatedAt?.seconds ?? 0;
        return bSec - aSec;
      });
      listenCol<AlertLog>('alert_logs', setAlertLogs, (a, b) => {
        const aSec = a.createdAt?.seconds ?? 0;
        const bSec = b.createdAt?.seconds ?? 0;
        return bSec - aSec;
      });
    };

    void setup();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAuthorized]);

  // Keep default currency synced on initial load
  useEffect(() => {
    if (profile?.defaultCurrency) {
      setSelectedCurrency(profile.defaultCurrency);
    }
  }, [profile?.defaultCurrency]);

  const accounts = useMemo(
    () => computeAccountBalances(rawAccounts, transactions),
    [rawAccounts, transactions]
  );

  const activeAccounts = useMemo(() => accounts.filter((a) => a.isActive), [accounts]);

  useEffect(() => {
    if (!lastUsedAccountId && activeAccounts.length > 0) {
      setLastUsedAccountId(activeAccounts[0].id);
    }
  }, [activeAccounts, lastUsedAccountId]);

  const upcomingWindow = profile?.upcomingAlertDays ?? 7;

  const debts = useMemo(
    () => rawDebts.map((d) => enrichDebt(d, upcomingWindow)),
    [rawDebts, upcomingWindow]
  );

  const overdueDebts = useMemo(
    () => debts.filter((d) => d.isOverdue),
    [debts]
  );

  const upcomingDebts = useMemo(
    () => debts.filter((d) => d.isUpcoming),
    [debts]
  );

  const dueNotes = useMemo(() => {
    const today = getTodayISO();
    const limitDate = new Date();
    limitDate.setDate(limitDate.getDate() + upcomingWindow);
    const limitISO = limitDate.toISOString().slice(0, 10);
    return notes.filter(
      (n) => !n.reminderDone && n.reminderDate && n.reminderDate <= limitISO && n.reminderDate <= limitISO && (n.reminderDate <= today || n.reminderDate <= limitISO)
    );
  }, [notes, upcomingWindow]);

  const availableCurrencies = useMemo(() => {
    const set = new Set<CurrencyCode>();
    if (profile?.defaultCurrency) set.add(profile.defaultCurrency);
    accounts.forEach((a) => set.add(a.currency));
    debts.forEach((d) => set.add(d.currency));
    if (set.size === 0) set.add('AED');
    return Array.from(set);
  }, [profile?.defaultCurrency, accounts, debts]);

  const summary = useMemo(
    () => computeFinancialSummary(accounts, rawDebts, transactions, selectedCurrency),
    [accounts, rawDebts, transactions, selectedCurrency]
  );

  return (
    <FinanceContext.Provider
      value={{
        loading,
        profile,
        accounts,
        activeAccounts,
        categories,
        transactions,
        debts,
        repayments,
        transfers,
        notes,
        alertLogs,
        selectedCurrency,
        setSelectedCurrency,
        availableCurrencies,
        summary,
        overdueDebts,
        upcomingDebts,
        dueNotes,
        theme: resolvedTheme,
        toggleTheme,
        setThemePreference,
        lastUsedAccountId,
        setLastUsedAccountId,
        lastUsedCategoryId,
        setLastUsedCategoryId,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
