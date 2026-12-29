// Re-reads EnableAmendment pseudo-transactions on flag ledgers so the majority-history
// check date comes from the ledger. A scan that does not finish does not move the date.
import fs from 'node:fs';
import path from 'node:path';
import { MAINNET_FEATURE_RPC } from './amendments.js';
import { rpc } from './read.js';
import { HISTORY_SCANNED_THROUGH, HISTORY_VERIFIED_ON, VOTE_HISTORY, type VoteEvent } from './votes-history.js';
/** Amendment ids used to match EnableAmendment transactions. */
export const AMENDMENT_IDS: Record<string, string> = {
  SingleAssetVault: '81BD2619B6B3C8625AC5D0BC01DE17F06C3F0AB95C7C87C93715B87A4FD240D8',
  LendingProtocol: '565B90CA1AB2B9D42208ED10884188C64F9E19083DECB9634AAF06EB03299509',
  LendingProtocolV1_1: 'A360E2BFD775A5B0DCE1C36C16DF31B72735A57584FD163655D2F9564F8E7AC8',
  fixCleanup3_5_0: '7300E10109D19BF1E87ACE63D3A79CD4ED6B9851C37D93ED94DE9BD41CF56835',
  LendingProtocolV1_2: '5AE2B8F0B54FFB81E7B27BD7005C8401D9555E4F399369CA22D041F22815C824',
};

export const MAJORITY_SCAN_AMENDMENTS = ['SingleAssetVault', 'LendingProtocol', 'LendingProtocolV1_1'] as const;

const TF_GOT_MAJORITY = 0x00010000;
const TF_LOST_MAJORITY = 0x00020000;
const FLAG_STEP = 256;

export interface MajorityScan {
  checkedOn: string;
  throughLedger: number;
  complete: boolean;
  events: VoteEvent[];
}

const cacheFile = (dir: string) => path.join(dir, 'vaults-majority-scan.json');
let memory: MajorityScan | null = null;
let inflight: Promise<MajorityScan> | null = null;
let scanDir: string | null = null;

export function useMajorityScanDir(dir: string | null) {
  scanDir = dir;
}

function baseline(): MajorityScan {
  return { checkedOn: HISTORY_VERIFIED_ON, throughLedger: HISTORY_SCANNED_THROUGH, complete: true, events: [] };
}

export function cachedMajorityScan(dir: string | null = scanDir): MajorityScan {
  if (memory) return memory;
  if (dir) {
    try {
      const raw = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')) as MajorityScan;
      if (raw && typeof raw.checkedOn === 'string' && Number.isInteger(raw.throughLedger) && Array.isArray(raw.events)) {
        memory = raw;
        return raw;
      }
    } catch { /* no scan on disk yet */ }
  }
  return baseline();
}

function writeDisk(dir: string | null, scan: MajorityScan) {
  if (!dir) return;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = cacheFile(dir) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(scan));
    fs.renameSync(tmp, cacheFile(dir));
  } catch { /* read-only volume */ }
}

function nameOf(id: unknown): string | null {
  if (typeof id !== 'string') return null;
  const upper = id.toUpperCase();
  for (const [name, hash] of Object.entries(AMENDMENT_IDS)) {
    if (hash === upper && (MAJORITY_SCAN_AMENDMENTS as readonly string[]).includes(name)) return name;
  }
  return null;
}

function closeIso(ledger: any): string | null {
  if (typeof ledger?.close_time_iso === 'string') return ledger.close_time_iso;
  if (typeof ledger?.close_time === 'number') return new Date((ledger.close_time + 946684800) * 1000).toISOString();
  return null;
}

async function readFlagLedger(index: number): Promise<VoteEvent[]> {
  const result: any = await rpc(MAINNET_FEATURE_RPC, 'ledger', { ledger_index: index, transactions: true, expand: true }, 30000);
  const ledger = result?.ledger;
  const close = closeIso(ledger);
  if (!ledger || !close) throw new Error('ledger close time missing');
  const events: VoteEvent[] = [];
  for (const item of ledger.transactions ?? []) {
    const tx = item && typeof item === 'object' && item.TransactionType ? item : item?.tx ?? item;
    if (!tx || tx.TransactionType !== 'EnableAmendment') continue;
    const amendment = nameOf(tx.Amendment);
    if (!amendment) continue;
    const flags = typeof tx.Flags === 'number' ? tx.Flags : 0;
    const event = (flags & TF_GOT_MAJORITY) ? 'gained_majority' : (flags & TF_LOST_MAJORITY) ? 'lost_majority' : null;
    if (!event) continue;
    const txHash = typeof tx.hash === 'string' ? tx.hash : typeof item?.hash === 'string' ? item.hash : null;
    events.push({ amendment, event, ledgerIndex: index, closeTimeUtc: close, txHash });
  }
  return events;
}

/** Scan flag ledgers after the last completed check. The checked date moves only when every ledger in the window was read. */
export async function refreshMajorityScan(dir: string | null = null): Promise<MajorityScan> {
  if (inflight) return inflight;
  inflight = (async () => {
    const prior = cachedMajorityScan(dir);
    try {
      const validated: any = await rpc(MAINNET_FEATURE_RPC, 'ledger', { ledger_index: 'validated' });
      const current = Number(validated?.ledger_index ?? validated?.ledger?.ledger_index);
      if (!Number.isInteger(current) || current < 1) throw new Error('validated ledger not read');
      let next = prior.throughLedger + 1;
      while (next % FLAG_STEP !== 1) next += 1;
      const found: VoteEvent[] = [...prior.events];
      const indexes: number[] = [];
      for (let index = next; index <= current; index += FLAG_STEP) indexes.push(index);
      const width = 4;
      for (let i = 0; i < indexes.length; i += width) {
        const batch = await Promise.all(indexes.slice(i, i + width).map(index => readFlagLedger(index)));
        for (const rows of batch) {
          for (const row of rows) {
            if (!found.some(e => e.amendment === row.amendment && e.ledgerIndex === row.ledgerIndex && e.event === row.event)) found.push(row);
          }
        }
      }
      const scan: MajorityScan = {
        checkedOn: new Date().toISOString().slice(0, 10),
        throughLedger: current,
        complete: true,
        events: found.sort((a, b) => a.ledgerIndex - b.ledgerIndex),
      };
      memory = scan;
      writeDisk(dir, scan);
      return scan;
    } catch {
      return prior;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function resetMajorityScan(scan?: MajorityScan | null) {
  memory = scan ?? null;
  inflight = null;
}

/** Committed history plus any majority change read by a completed ledger scan. */
export function historyEvents(dir: string | null = scanDir): VoteEvent[] {
  const scan = cachedMajorityScan(dir);
  const extra = scan.events.filter(e => !VOTE_HISTORY.some(h => h.amendment === e.amendment && h.ledgerIndex === e.ledgerIndex && h.event === e.event));
  return [...VOTE_HISTORY, ...extra].sort((a, b) => a.ledgerIndex - b.ledgerIndex);
}
