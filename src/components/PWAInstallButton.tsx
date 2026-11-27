import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'full') {
      return (
        <div className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">
          Installed as a standalone PWA on this device.
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#102442] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] dark:hover:border-[#F5C451] transition-colors whitespace-nowrap shrink-0 ${
          variant === 'full' ? 'px-4 py-2.5 text-sm font-semibold' : 'px-3 py-2 text-xs font-semibold'
        }`}
      >
        <Download className="w-4 h-4 text-[#B47B0A] dark:text-[#F5C451]" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || variant === 'full') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#102442] text-slate-800 dark:text-slate-100 hover:border-[#D4A017] dark:hover:border-[#F5C451] transition-colors whitespace-nowrap shrink-0 ${
            variant === 'full' ? 'px-4 py-2.5 text-sm font-semibold' : 'px-3 py-2 text-xs font-semibold'
          }`}
        >
          <Smartphone className="w-4 h-4 text-[#B47B0A] dark:text-[#F5C451]" />
          <span>{isIOS ? 'Install on iOS' : 'How to Install App'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white">
                  Install Ambaan
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-semibold text-[#B47B0A] dark:text-[#F5C451]">1.</span>
                    <span>
                      Tap the <Share className="inline w-4 h-4 mx-0.5 -mt-0.5" /> <strong>Share</strong>{' '}
                      button in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-semibold text-[#B47B0A] dark:text-[#F5C451]">2.</span>
                    <span>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono font-semibold text-[#B47B0A] dark:text-[#F5C451]">3.</span>
                    <span>
                      Tap <strong>Add</strong> to launch Ambaan full-screen from your home screen.
                    </span>
                  </li>
                </ol>
              ) : (
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Open this site in Chrome, Edge, or Safari and select <strong>Install Ambaan</strong>{' '}
                  from your browser address bar or menu to run Ambaan as a standalone app.
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-lg bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-semibold py-2.5 text-sm transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline mode — Viewing cached data</span>
    </div>
  );
};
