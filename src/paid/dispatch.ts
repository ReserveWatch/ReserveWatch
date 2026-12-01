// Deliver notes to subscribers with an active Alerts plan. That one plan covers tokens and vault loans.
import { presentAttestations } from '../content/attestations.js';
import type { ChangeEvent } from '../history.js';
import { hasActivePlan } from './access.js';
import { paidStorePath, paidTierEnabled } from './config.js';
import { sendMail } from './mail.js';
import { attestationPastNotes, matchingSubs, notesFromChanges, vaultStatusNotes, type PaidNote } from './match.js';
import { openStore, type PaidStore } from './store.js';

export async function deliverNotes(store: PaidStore, notes: PaidNote[], fetchImpl: typeof fetch = fetch): Promise<number> {
  if (!notes.length) return 0;
  const db = store.load();
  let sent = 0;
  for (const note of notes) {
    for (const sub of matchingSubs(db.alerts, note)) {
      const user = db.users.find(u => u.id === sub.userId);
      if (!user || !hasActivePlan(db, sub.userId, 'alerts')) continue;
      const marker = `${sub.userId}|${note.type}|${note.target}|${note.marker ?? note.text}`;
      if (db.sent.includes(marker)) continue;
      const text = `${note.text}\n\nThis is a public reading, not investment advice, and not a vault check.\nhttps://thereservewatch.com/disclaimer`;
      await sendMail({ to: user.email, subject: `ReserveWatch: ${note.type} ${note.target}`, text });
      if (sub.webhookUrl) {
        await fetchImpl(sub.webhookUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: note.type, target: note.target, text: note.text }) }).catch(e => {
          console.warn('[paid] webhook', (e as Error).message);
        });
      }
      db.sent.push(marker);
      sent++;
    }
  }
  if (db.sent.length > 5000) db.sent = db.sent.slice(-4000);
  store.save(db);
  return sent;
}

export function storeForDir(dir: string): PaidStore {
  return openStore(paidStorePath(process.env, dir));
}

export async function deliverChangeAlerts(events: ChangeEvent[], dir: string): Promise<number> {
  if (!paidTierEnabled()) return 0;
  const store = storeForDir(dir);
  const asOf = new Date().toISOString().slice(0, 10);
  const past = attestationPastNotes(presentAttestations(asOf).map(row => ({ tokenId: row.tokenId, nextReportExpectedBy: row.nextReportExpectedBy })), asOf);
  return deliverNotes(store, [...notesFromChanges(events), ...past]);
}

export function deliverVaultStatuses(rows: { id: string; status: string }[], dir: string): Promise<number> {
  if (!paidTierEnabled()) return Promise.resolve(0);
  const store = storeForDir(dir);
  const db = store.load();
  const { notes, seen } = vaultStatusNotes(db.vaultStatus, rows);
  db.vaultStatus = seen;
  store.save(db);
  return deliverNotes(store, notes);
}
