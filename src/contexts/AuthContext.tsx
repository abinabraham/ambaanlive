import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  clearCachedGmailToken,
  getCachedGmailToken,
  refreshGmailTokenPopup,
  signInWithGooglePopup,
  signOutUser,
} from '../lib/firebase';
import { AUTHORIZED_EMAIL } from '../types/finance';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAuthorized: boolean;
  authError: string | null;
  isSigningIn: boolean;
  hasGmailToken: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  ensureGmailToken: () => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [hasGmailToken, setHasGmailToken] = useState(false);

  const isAuthorized = Boolean(
    user &&
      user.email?.toLowerCase() === AUTHORIZED_EMAIL.toLowerCase() &&
      user.emailVerified
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        clearCachedGmailToken();
        setHasGmailToken(false);
        setUser(null);
        setAuthReady(true);
        return;
      }

      const emailMatch =
        firebaseUser.email?.toLowerCase() === AUTHORIZED_EMAIL.toLowerCase() &&
        firebaseUser.emailVerified;

      if (!emailMatch) {
        const attemptedEmail = firebaseUser.email ?? 'Unknown account';
        clearCachedGmailToken();
        setHasGmailToken(false);
        await signOutUser();
        setUser(null);
        setAuthError(
          `Access restricted. Signed-in account (${attemptedEmail}) is not authorized. This private Ambaan ledger is locked strictly to ${AUTHORIZED_EMAIL}.`
        );
        setAuthReady(true);
        return;
      }

      setAuthError(null);
      setUser(firebaseUser);
      setHasGmailToken(Boolean(getCachedGmailToken()));
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const signIn = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const { user: signedInUser, accessToken } = await signInWithGooglePopup();
      const emailMatch =
        signedInUser.email?.toLowerCase() === AUTHORIZED_EMAIL.toLowerCase() &&
        signedInUser.emailVerified;

      if (!emailMatch) {
        await signOutUser();
        setHasGmailToken(false);
        setAuthError(
          `Access restricted. Signed-in account (${signedInUser.email ?? 'Unknown'}) is not authorized. Only ${AUTHORIZED_EMAIL} can access Ambaan.`
        );
        return;
      }

      setHasGmailToken(Boolean(accessToken));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in failed. Please try again.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setHasGmailToken(false);
    setUser(null);
  }, []);

  const ensureGmailToken = useCallback(async (): Promise<string> => {
    const existing = getCachedGmailToken();
    if (existing) {
      setHasGmailToken(true);
      return existing;
    }
    const freshToken = await refreshGmailTokenPopup();
    setHasGmailToken(true);
    return freshToken;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAuthorized,
        authError,
        isSigningIn,
        hasGmailToken,
        signIn,
        signOut,
        ensureGmailToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
