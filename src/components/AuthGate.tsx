import React from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AMBAAN_LOGO_PATH, AUTHORIZED_EMAIL } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthGate: React.FC = () => {
  const { signIn, isSigningIn, authError } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#061325] text-slate-900 dark:text-slate-100 flex flex-col justify-between p-6">
      <div className="w-full max-w-6xl mx-auto flex items-center justify-end">
        <PWAInstallButton variant="compact" />
      </div>

      <main className="w-full max-w-md mx-auto my-auto py-8">
        <div className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-8 sm:p-10 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <div className="w-24 h-24 rounded-2xl overflow-hidden border border-[#D4A017]/50 shadow-md bg-[#061325]">
              <img
                src={AMBAAN_LOGO_PATH}
                alt="Ambaan Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <h1 className="mt-6 text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-slate-900 dark:text-white text-balance">
              Ambaan
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs">
              Personal finance, accounts, receivables, payables, and ledger command center.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-800 dark:text-red-200 leading-relaxed"
            >
              {authError}
            </div>
          )}

          <div className="mt-8">
            <button
              type="button"
              onClick={() => void signIn()}
              disabled={isSigningIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0 text-[#B47B0A] dark:text-[#F5C451]" />
              <span>Private single-user access locked to {AUTHORIZED_EMAIL}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#B47B0A] dark:text-[#F5C451]" />
              <span>Firestore rules &amp; Gmail alerts protected by verified Google identity</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-slate-500 dark:text-slate-500">
        Ambaan Personal Finance Ledger
      </footer>
    </div>
  );
};
