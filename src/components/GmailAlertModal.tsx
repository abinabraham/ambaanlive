import React, { useState } from 'react';
import { Mail, Send, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFinance } from '../contexts/FinanceContext';
import { type EmailAlertDraft, sendGmailAlert } from '../services/gmailService';
import { logGmailAlert } from '../services/firestoreService';

interface GmailAlertModalProps {
  draft: EmailAlertDraft | null;
  onClose: () => void;
}

export const GmailAlertModal: React.FC<GmailAlertModalProps> = ({ draft, onClose }) => {
  const { user, ensureGmailToken, hasGmailToken } = useAuth();
  const { pushToast } = useFinance();
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!draft) return null;

  const handleConfirmSend = async () => {
    if (!user) return;
    setSending(true);
    setErrorMsg(null);
    try {
      const accessToken = await ensureGmailToken();
      const { messageId } = await sendGmailAlert(accessToken, draft);
      await logGmailAlert(user.uid, {
        alertType: draft.alertType,
        subject: draft.subject,
        itemCount: draft.itemCount,
        gmailMessageId: messageId || 'sent',
      });
      pushToast(`Email alert sent to ${draft.to}`, 'success');
      onClose();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to send Gmail alert.';
      setErrorMsg(msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-[#B47B0A] dark:text-[#F5C451]" />
            <h2
              id="gmail-confirm-title"
              className="text-base font-bold font-display text-slate-900 dark:text-white"
            >
              Confirm Gmail Alert
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel email alert"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Ambaan is ready to send an email via your Gmail account. Please confirm the recipient
            and included items below before sending.
          </p>

          <div className="space-y-2 text-sm border-y border-slate-200 dark:border-slate-800 py-4">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Recipient</span>
              <span className="font-mono text-slate-900 dark:text-white font-medium">{draft.to}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Subject</span>
              <span className="text-slate-900 dark:text-white font-medium text-right">
                {draft.subject}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Items Included</span>
              <span className="font-mono text-slate-900 dark:text-white">{draft.itemCount}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Email Summary Preview
            </div>
            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-[#061325] rounded-xl p-4 border border-slate-200 dark:border-slate-800">
              {draft.previewLines.map((line, idx) => (
                <li key={idx} className="leading-relaxed">
                  {idx + 1}. {line}
                </li>
              ))}
            </ul>
          </div>

          {!hasGmailToken && (
            <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl p-3">
              Your session will open a quick Google confirmation popup to authorize sending this
              email via Gmail.
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 text-xs text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 rounded-xl p-3.5"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Unable to send email via Gmail</p>
                <p className="leading-relaxed break-words">{errorMsg}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#08162B]">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmSend()}
            disabled={sending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-semibold text-sm transition-colors disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Sending...' : 'Send Email Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
