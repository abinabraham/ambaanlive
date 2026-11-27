import { AUTHORIZED_EMAIL, type AlertType, type Note } from '../types/finance';
import { type EnrichedDebt, formatMoney, formatShortDate } from '../utils/ledger';

export interface EmailAlertDraft {
  to: string;
  subject: string;
  alertType: AlertType;
  itemCount: number;
  previewLines: string[];
  plainBody: string;
  htmlBody: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function buildDebtAlertDraft(
  debts: EnrichedDebt[],
  mode: 'overdue_debt' | 'upcoming_repayment'
): EmailAlertDraft {
  const isOverdue = mode === 'overdue_debt';
  const title = isOverdue ? 'Overdue Debt Alert' : 'Upcoming Repayment Reminder';
  const subject = `[Ambaan] ${title} (${debts.length} ${debts.length === 1 ? 'item' : 'items'})`;

  const previewLines = debts.map((d) => {
    const direction = d.type === 'receivable' ? 'Owed to you by' : 'You owe';
    const timing =
      d.daysUntilDue < 0
        ? `${Math.abs(d.daysUntilDue)} day(s) overdue`
        : d.daysUntilDue === 0
          ? 'Due today'
          : `Due in ${d.daysUntilDue} day(s)`;
    return `${direction} ${d.personName}: ${formatMoney(d.outstandingAmountMinor, d.currency)} · ${timing} (${formatShortDate(d.promisedReturnDate)})`;
  });

  const plainBody = [
    `Ambaan Personal Finance — ${title}`,
    '',
    ...previewLines.map((line, i) => `${i + 1}. ${line}`),
    '',
    'Open Ambaan to record a partial or full repayment.',
  ].join('\n');

  const rowsHtml = debts
    .map((d) => {
      const direction = d.type === 'receivable' ? 'Receivable (Owed to you)' : 'Payable (You owe)';
      const timing =
        d.daysUntilDue < 0
          ? `Overdue by ${Math.abs(d.daysUntilDue)} day(s)`
          : d.daysUntilDue === 0
            ? 'Due today'
            : `Due in ${d.daysUntilDue} day(s)`;
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #1e293b;color:#f8fafc;font-weight:600;">${escapeHtml(d.personName)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #1e293b;color:#cbd5e1;">${escapeHtml(direction)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #1e293b;color:#f5c451;font-family:monospace;text-align:right;font-weight:700;">${escapeHtml(formatMoney(d.outstandingAmountMinor, d.currency))}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #1e293b;color:${d.daysUntilDue < 0 ? '#f87171' : '#fbbf24'};">${escapeHtml(formatShortDate(d.promisedReturnDate))} · ${escapeHtml(timing)}</td>
        </tr>
      `;
    })
    .join('');

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061325;color:#e2e8f0;padding:28px;border-radius:12px;">
      <h2 style="margin:0 0 6px;color:#f5c451;font-size:20px;">Ambaan · ${escapeHtml(title)}</h2>
      <p style="margin:0 0 20px;color:#94a3b8;font-size:14px;">Summary of ${debts.length} debt ${debts.length === 1 ? 'record' : 'records'} requiring attention.</p>
      <table style="width:100%;border-collapse:collapse;background:#0b1b32;border:1px solid #1e293b;border-radius:8px;overflow:hidden;font-size:13px;">
        <thead>
          <tr style="background:#102442;text-align:left;color:#94a3b8;">
            <th style="padding:10px 12px;">Person</th>
            <th style="padding:10px 12px;">Type</th>
            <th style="padding:10px 12px;text-align:right;">Outstanding</th>
            <th style="padding:10px 12px;">Promised Date</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <p style="margin:20px 0 0;font-size:12px;color:#64748b;">Sent from your private Ambaan workspace with your explicit confirmation.</p>
    </div>
  `;

  return {
    to: AUTHORIZED_EMAIL,
    subject,
    alertType: mode,
    itemCount: debts.length,
    previewLines,
    plainBody,
    htmlBody,
  };
}

export function buildReminderAlertDraft(notes: Note[]): EmailAlertDraft {
  const subject = `[Ambaan] Financial Reminder (${notes.length} ${notes.length === 1 ? 'note' : 'notes'})`;
  const previewLines = notes.map(
    (n) =>
      `${n.title}${n.reminderDate ? ` · Due ${formatShortDate(n.reminderDate)}` : ''}${n.content ? ` — ${n.content.slice(0, 80)}` : ''}`
  );

  const plainBody = [
    'Ambaan Personal Finance — Financial Reminder',
    '',
    ...notes.map(
      (n, i) =>
        `${i + 1}. ${n.title}${n.reminderDate ? ` (Due: ${formatShortDate(n.reminderDate)})` : ''}\n   ${n.content || 'No additional notes.'}`
    ),
  ].join('\n');

  const itemsHtml = notes
    .map(
      (n) => `
      <div style="padding:14px;border:1px solid #1e293b;background:#0b1b32;border-radius:8px;margin-bottom:10px;">
        <div style="color:#f5c451;font-weight:700;font-size:15px;">${escapeHtml(n.title)}</div>
        ${n.reminderDate ? `<div style="color:#94a3b8;font-size:12px;margin-top:4px;">Reminder date: ${escapeHtml(formatShortDate(n.reminderDate))} · ${escapeHtml(n.category || 'General')}</div>` : ''}
        ${n.content ? `<div style="color:#e2e8f0;font-size:13px;margin-top:8px;white-space:pre-wrap;">${escapeHtml(n.content)}</div>` : ''}
      </div>
    `
    )
    .join('');

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061325;color:#e2e8f0;padding:28px;border-radius:12px;">
      <h2 style="margin:0 0 16px;color:#f5c451;font-size:20px;">Ambaan · Financial Reminders</h2>
      ${itemsHtml}
      <p style="margin:18px 0 0;font-size:12px;color:#64748b;">Sent from your private Ambaan workspace with your explicit confirmation.</p>
    </div>
  `;

  return {
    to: AUTHORIZED_EMAIL,
    subject,
    alertType: 'reminder',
    itemCount: notes.length,
    previewLines,
    plainBody,
    htmlBody,
  };
}

export function buildDigestAlertDraft(
  overdueDebts: EnrichedDebt[],
  upcomingDebts: EnrichedDebt[],
  dueNotes: Note[]
): EmailAlertDraft {
  const totalCount = overdueDebts.length + upcomingDebts.length + dueNotes.length;
  const subject = `[Ambaan] Financial Action Digest (${overdueDebts.length} overdue, ${upcomingDebts.length} upcoming, ${dueNotes.length} reminders)`;

  const previewLines: string[] = [];
  overdueDebts.forEach((d) =>
    previewLines.push(
      `OVERDUE: ${d.personName} (${d.type === 'receivable' ? 'owes you' : 'you owe'} ${formatMoney(d.outstandingAmountMinor, d.currency)} · ${Math.abs(d.daysUntilDue)}d late)`
    )
  );
  upcomingDebts.forEach((d) =>
    previewLines.push(
      `UPCOMING: ${d.personName} (${d.type === 'receivable' ? 'owes you' : 'you owe'} ${formatMoney(d.outstandingAmountMinor, d.currency)} · ${d.daysUntilDue === 0 ? 'due today' : `in ${d.daysUntilDue}d`})`
    )
  );
  dueNotes.forEach((n) =>
    previewLines.push(`REMINDER: ${n.title} (${formatShortDate(n.reminderDate)})`)
  );

  const plainBody = [
    'Ambaan Personal Finance — Action Digest',
    '',
    ...previewLines.map((l, i) => `${i + 1}. ${l}`),
  ].join('\n');

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#061325;color:#e2e8f0;padding:28px;border-radius:12px;">
      <h2 style="margin:0 0 8px;color:#f5c451;font-size:20px;">Ambaan · Action Digest</h2>
      <p style="margin:0 0 18px;color:#94a3b8;font-size:14px;">${overdueDebts.length} overdue · ${upcomingDebts.length} upcoming repayments · ${dueNotes.length} reminders</p>
      <ul style="padding-left:18px;margin:0;line-height:1.8;font-size:14px;color:#f1f5f9;">
        ${previewLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
      </ul>
      <p style="margin:20px 0 0;font-size:12px;color:#64748b;">Sent from your private Ambaan workspace with your explicit confirmation.</p>
    </div>
  `;

  return {
    to: AUTHORIZED_EMAIL,
    subject,
    alertType: 'digest',
    itemCount: Math.max(1, totalCount),
    previewLines,
    plainBody,
    htmlBody,
  };
}

export async function sendGmailAlert(
  accessToken: string,
  draft: EmailAlertDraft
): Promise<{ messageId: string }> {
  if (draft.to !== AUTHORIZED_EMAIL) {
    throw new Error(`Alerts can only be delivered to ${AUTHORIZED_EMAIL}.`);
  }

  const boundary = `ambaan_${Date.now().toString(36)}`;
  const rawMessage = [
    `To: ${draft.to}`,
    `Subject: ${draft.subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    draft.plainBody,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    '',
    draft.htmlBody,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const encoded = encodeBase64Url(rawMessage);

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encoded }),
  });

  if (!response.ok) {
    let errorDetail = `Gmail API responded with status ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson.error?.message) {
        errorDetail = errJson.error.message;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(errorDetail);
  }

  const data = (await response.json()) as { id?: string };
  return { messageId: data.id ?? '' };
}
