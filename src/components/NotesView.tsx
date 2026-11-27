import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Mail,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFinance } from '../contexts/FinanceContext';
import { createNote, deleteNote, updateNote } from '../services/firestoreService';
import { buildReminderAlertDraft, type EmailAlertDraft } from '../services/gmailService';
import { type Note, SCHEMA_LIMITS } from '../types/finance';
import { formatDateStr } from '../utils/ledger';

interface NotesViewProps {
  onRequestGmailAlert: (draft: EmailAlertDraft) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({ onRequestGmailAlert }) => {
  const { user } = useAuth();
  const { profile, notes, debts, accounts, dueNotes, pushToast } = useFinance();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pinned' | 'reminders'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Follow-up');
  const [reminderDate, setReminderDate] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [relatedDebtId, setRelatedDebtId] = useState('');
  const [relatedAccountId, setRelatedAccountId] = useState('');
  const [saving, setSaving] = useState(false);

  const dateFmt = profile?.dateFormat ?? 'DD/MM/YYYY';
  const debtMap = useMemo(() => new Map(debts.map((d) => [d.id, d])), [debts]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const filteredNotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterMode === 'pinned' && !n.isPinned) return false;
      if (filterMode === 'reminders' && !n.reminderDate) return false;
      if (q) {
        const hay = `${n.title} ${n.content} ${n.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, filterMode, searchTerm]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setContent('');
    setCategory('Follow-up');
    setReminderDate('');
    setIsPinned(false);
    setRelatedDebtId('');
    setRelatedAccountId('');
    setModalOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditing(note);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category || 'Follow-up');
    setReminderDate(note.reminderDate || '');
    setIsPinned(note.isPinned);
    setRelatedDebtId(note.relatedDebtId || '');
    setRelatedAccountId(note.relatedAccountId || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateNote(user.uid, editing.id, {
          title,
          content,
          category,
          isPinned,
          reminderDate,
          relatedDebtId,
          relatedAccountId,
        });
        pushToast('Note updated', 'success');
      } else {
        await createNote(user.uid, {
          title,
          content,
          category,
          isPinned,
          reminderDate,
          relatedDebtId,
          relatedAccountId,
        });
        pushToast('Note created', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save note.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note: Note) => {
    if (!user) return;
    await updateNote(user.uid, note.id, { isPinned: !note.isPinned });
  };

  const handleToggleDone = async (note: Note) => {
    if (!user) return;
    await updateNote(user.uid, note.id, { reminderDone: !note.reminderDone });
  };

  const handleDelete = async (note: Note) => {
    if (!user) return;
    await deleteNote(user.uid, note.id);
    pushToast('Note deleted', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] text-xs font-bold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Note / Reminder</span>
          </button>

          {dueNotes.length > 0 && (
            <button
              type="button"
              onClick={() => onRequestGmailAlert(buildReminderAlertDraft(dueNotes))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email {dueNotes.length} Due Reminder(s)</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pinned', label: 'Pinned' },
                { id: 'reminders', label: 'Reminders' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  filterMode === f.id
                    ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search notes..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            No financial notes yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Capture repayment follow-ups, insurance due dates, and monthly plans, and link them to
            accounts or debts.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredNotes.map((note) => {
            const linkedDebt = note.relatedDebtId ? debtMap.get(note.relatedDebtId) : null;
            const linkedAcc = note.relatedAccountId ? accountMap.get(note.relatedAccountId) : null;
            return (
              <article
                key={note.id}
                className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`text-base font-bold text-slate-900 dark:text-white leading-snug ${
                        note.reminderDone ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {note.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(note)}
                      aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
                      className={`p-1.5 rounded-lg transition-colors ${
                        note.isPinned
                          ? 'text-[#B47B0A] dark:text-[#F5C451]'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-1.5">
                    <span>{note.category || 'General'}</span>
                    {note.reminderDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-amber-700 dark:text-amber-400">
                          Due {formatDateStr(note.reminderDate, dateFmt)}
                        </span>
                      </>
                    )}
                    {linkedDebt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Debt: {linkedDebt.personName}</span>
                      </>
                    )}
                    {linkedAcc && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Account: {linkedAcc.name}</span>
                      </>
                    )}
                  </div>

                  {note.content && (
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {note.content}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  {note.reminderDate ? (
                    <button
                      type="button"
                      onClick={() => void handleToggleDone(note)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    >
                      {note.reminderDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400" />
                      )}
                      <span>{note.reminderDone ? 'Done' : 'Mark Done'}</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onRequestGmailAlert(buildReminderAlertDraft([note]))}
                      title="Email this note via Gmail"
                      aria-label="Email reminder"
                      className="p-2 rounded-lg text-slate-500 hover:text-[#B47B0A] dark:hover:text-[#F5C451] hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Mail className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      title="Edit note"
                      aria-label="Edit note"
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(note)}
                      title="Delete note"
                      aria-label="Delete note"
                      className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Note Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">
                {editing ? 'Edit Note' : 'New Financial Note'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.MAX_NOTE_TITLE}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="Follow-up">Follow-up</option>
                    <option value="Payment Due">Payment Due</option>
                    <option value="Planning">Planning</option>
                    <option value="Insurance">Insurance</option>
                    <option value="Personal">Personal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Reminder Date
                  </label>
                  <input
                    type="date"
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Link to Debt (Optional)
                  </label>
                  <select
                    value={relatedDebtId}
                    onChange={(e) => setRelatedDebtId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">None</option>
                    {debts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.personName} ({d.type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Link to Account (Optional)
                  </label>
                  <select
                    value={relatedAccountId}
                    onChange={(e) => setRelatedAccountId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">None</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={4}
                  maxLength={SCHEMA_LIMITS.MAX_NOTE_CONTENT}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#061325] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded accent-[#D4A017]"
                />
                <span>Pin to top of Notes</span>
              </label>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#B47B0A] text-[#061325] font-bold text-sm"
                >
                  {saving ? 'Saving...' : 'Save Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
