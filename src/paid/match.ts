// Turn readings the monitor already produced into subscriber notes. No new measurements.
import type { ChangeEvent } from '../history.js';
import type { AlertType } from './config.js';
import type { AlertSub } from './store.js';

export interface PaidNote {
  type: AlertType;
  target: string;
  text: string;
  /** Stable dedup key. Defaults to the note text. */
  marker?: string;
}

export function notesFromChanges(events: ChangeEvent[]): PaidNote[] {
  const out: PaidNote[] = [];
  for (const ev of events) {
    if (ev.kind === 'supply' || ev.kind === 'zero') out.push({ type: 'supply', target: ev.tokenId, text: ev.text });
    else if (ev.kind === 'control') out.push({ type: 'control', target: ev.tokenId, text: ev.text });
    else if (ev.kind === 'appeared') out.push({ type: 'new-issuer', target: ev.tokenId, text: ev.text });
  }
  return out;
}

/** A published next-report date that is now past. Schedule arithmetic only, not a reserve finding. */
export function attestationPastNotes(rows: { tokenId: string; nextReportExpectedBy: string | null }[], asOf: string): PaidNote[] {
  return rows.flatMap(row => {
    if (!row.nextReportExpectedBy || asOf <= row.nextReportExpectedBy) return [];
    return [{
      type: 'attestation' as const,
      target: row.tokenId,
      marker: `past:${row.nextReportExpectedBy}`,
      text: `The issuer's stated next-report date ${row.nextReportExpectedBy} is now past as of ${asOf}. This is the published schedule, not a finding about the reserve.`,
    }];
  });
}

export function vaultStatusNotes(prev: Record<string, string>, next: { id: string; status: string }[]): { notes: PaidNote[]; seen: Record<string, string> } {
  const seen: Record<string, string> = { ...prev };
  const notes: PaidNote[] = [];
  for (const row of next) {
    const before = prev[row.id];
    seen[row.id] = row.status;
    if (before != null && before !== row.status) {
      notes.push({ type: 'vault-status', target: row.id, text: `Loan status changed from ${before} to ${row.status}. This is the ledger status word, not a prediction.` });
    }
  }
  return { notes, seen };
}

export function matchingSubs(subs: AlertSub[], note: PaidNote): AlertSub[] {
  return subs.filter(sub => sub.types.includes(note.type) && (sub.target === '*' || sub.target === note.target));
}
