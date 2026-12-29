// Validator vote counts for the XRPL lending amendments, the rule for how many are needed,
// and a dated history of gaining and losing a majority. Counts come from the public XRPScan
// amendments API (which relays rippled's own tally); the majority state comes from rippled
// `feature` (see amendments.ts). Public rippled nodes hide per-amendment counts, so the count
// source is XRPScan. Nothing is invented: a failed read is "Not measured".
import fs from 'node:fs';
import path from 'node:path';
import { LENDING_AMENDMENTS } from './read.js';
import { VOTE_HISTORY, type VoteEvent } from './votes-history.js';
import { historyEvents } from './majority-scan.js';
import type { AmendmentReading } from './amendments.js';

export const VOTES_API_URL = 'https://api.xrpscan.com/api/v1/amendments';
export const VOTES_SOURCE_PAGE = 'https://xrpscan.com/amendments';
export const RIPPLED_RULE_URL = 'https://github.com/XRPLF/rippled/blob/develop/src/xrpld/app/misc/detail/AmendmentTable.cpp';
export const XRPL_AMENDMENTS_DOC_URL = 'https://github.com/XRPLF/xrpl-dev-portal/blob/master/docs/concepts/networks-and-servers/amendments.md';

/**
 * Votes needed for a majority. rippled takes 80% of the trusted validators it heard, rounds
 * down (integer division), and requires strictly more than that. For 35 validators:
 * 35 x 80 / 100 = 28, so 29 are needed. Exception in the source: with one validator, one vote is enough.
 */
export function votesNeeded(validators: number): number {
  if (!Number.isInteger(validators) || validators < 1) return 0;
  if (validators === 1) return 1;
  return Math.floor((validators * 80) / 100) + 1;
}

export const VOTE_RULE_PLAIN = 'rippled counts the trusted validators it heard, takes 80% of that number, rounds down, and requires strictly more votes than that. With 35 validators, 80% is 28, so 29 yes votes are needed. XRPScan\'s page says 29; its API field named threshold says 28, which is the number a count must beat, not the number needed.';

export interface VoteCount {
  name: string;
  yes: number | null;
  validators: number | null;
  needed: number | null;
  /** XRPScan's raw `threshold` field. rippled's value a count must exceed. Shown for transparency. */
  xrpscanThresholdField: number | null;
  short: number | null;
  hasMajority: boolean | null;
  enabled: boolean | null;
}

export interface VotesReading {
  asOf: string;
  origin: 'live' | 'cache' | 'none';
  source: string | null;
  counts: VoteCount[];
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const cacheFile = (dir: string) => path.join(dir, 'vaults-votes-mainnet.json');
let memory: { reading: VotesReading; fetchedAt: number } | null = null;
let inflight: Promise<VotesReading> | null = null;

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

function notMeasured(): VoteCount[] {
  return LENDING_AMENDMENTS.map(name => ({ name, yes: null, validators: null, needed: null, xrpscanThresholdField: null, short: null, hasMajority: null, enabled: null }));
}

export function noReading(): VotesReading {
  return { asOf: new Date(0).toISOString(), origin: 'none', source: null, counts: notMeasured() };
}

const emptyCount = (name: string): VoteCount => ({ name, yes: null, validators: null, needed: null, xrpscanThresholdField: null, short: null, hasMajority: null, enabled: null });

/** Parse the XRPScan amendments list into counts for the named amendments. A missing row stays Not measured. */
export function parseVotesFor(list: unknown, names: readonly string[]): VoteCount[] {
  const rows = Array.isArray(list) ? list : [];
  return names.map(name => {
    const a: any = rows.find((r: any) => r && r.name === name);
    if (!a) return emptyCount(name);
    const enabled = typeof a.enabled === 'boolean' ? a.enabled : null;
    const yes = isCount(a.count) ? a.count : null;
    const validators = isCount(a.validations) && a.validations > 0 ? a.validations : null;
    const ok = yes !== null && validators !== null && yes <= validators;
    const needed = ok ? votesNeeded(validators!) : null;
    return {
      name,
      yes: ok ? yes : null,
      validators: ok ? validators : null,
      needed,
      xrpscanThresholdField: isCount(a.threshold) ? a.threshold : null,
      short: ok && needed !== null ? Math.max(0, needed - yes!) : null,
      hasMajority: ok && needed !== null ? yes! >= needed : null,
      enabled,
    };
  });
}

/** Parse the XRPScan amendments list into counts for the three lending amendments. */
export function parseVotes(list: unknown): VoteCount[] {
  return parseVotesFor(list, LENDING_AMENDMENTS);
}

function readDisk(dir: string | null): VotesReading | null {
  if (!dir) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')) as VotesReading;
    if (!Array.isArray(raw?.counts) || raw.counts.length !== 3 || typeof raw.asOf !== 'string') return null;
    return { ...raw, origin: 'cache' };
  } catch {
    return null;
  }
}

function writeDisk(dir: string | null, reading: VotesReading) {
  if (!dir) return;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = cacheFile(dir) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(reading));
    fs.renameSync(tmp, cacheFile(dir));
  } catch { /* read-only volume in some tests */ }
}

async function fetchLive(url: string): Promise<VotesReading> {
  const res = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'ReserveWatch (+https://thereservewatch.com)' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const counts = parseVotes(await res.json());
  if (!counts.some(c => c.yes !== null)) throw new Error('votes not measured');
  return { asOf: new Date().toISOString(), origin: 'live', source: VOTES_API_URL, counts };
}

/** Refresh from XRPScan. On failure keep the last reading (memory, then disk), else Not measured. */
export async function refreshVotes(dir: string | null = null, url: string = VOTES_API_URL, now = Date.now()): Promise<VotesReading> {
  if (memory && now - memory.fetchedAt < CACHE_TTL_MS && memory.reading.origin === 'live') return memory.reading;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const live = await fetchLive(url);
      memory = { reading: live, fetchedAt: Date.now() };
      writeDisk(dir, live);
      return live;
    } catch {
      const keep = memory?.reading ?? readDisk(dir) ?? noReading();
      const shown = keep.origin === 'live' ? { ...keep, origin: 'cache' as const } : keep;
      memory = { reading: shown, fetchedAt: Date.now() };
      return shown;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Immediate reading for a page render: memory, then disk, then Not measured. */
export function cachedVotes(dir: string | null = null): VotesReading {
  if (memory) return memory.reading;
  return readDisk(dir) ?? noReading();
}

export function resetVotesCache(reading?: VotesReading | null) {
  memory = reading ? { reading, fetchedAt: Date.now() } : null;
  inflight = null;
}

// ---------- history ----------

export interface HistoryRow extends VoteEvent {
  /** true when this row was added from the live feature reading and has no ledger number yet. */
  unrecorded: boolean;
}

/**
 * Verified history plus, if the live `feature` reading disagrees with the last recorded event,
 * one clearly labeled row with no ledger number. Never invents a ledger, hash or time.
 */
export function historyWithLive(reading: AmendmentReading | null): HistoryRow[] {
  const recorded = historyEvents();
  const rows: HistoryRow[] = recorded.map(e => ({ ...e, unrecorded: false }));
  if (!reading || reading.origin !== 'live') return rows;
  for (const a of reading.amendments) {
    const last = [...recorded].filter(e => e.amendment === a.name).sort((x, y) => x.ledgerIndex - y.ledgerIndex).at(-1);
    const state = last?.event ?? null;
    if (a.enabled === false && a.majorityAt && state !== 'gained_majority') {
      rows.push({ amendment: a.name, event: 'gained_majority', ledgerIndex: 0, closeTimeUtc: a.majorityAt, txHash: null, note: 'Read from the live feature method. Ledger number not recorded yet.', unrecorded: true });
    } else if (a.enabled === false && !a.majorityAt && state === 'gained_majority') {
      rows.push({ amendment: a.name, event: 'lost_majority', ledgerIndex: 0, closeTimeUtc: reading.asOf, txHash: null, note: 'Live feature method shows no majority now. Exact time and ledger not recorded yet.', unrecorded: true });
    }
  }
  return rows.sort((a, b) => (a.closeTimeUtc < b.closeTimeUtc ? -1 : a.closeTimeUtc > b.closeTimeUtc ? 1 : 0));
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const HISTORY_CSV_COLUMNS = ['amendment', 'event', 'ledger_index', 'ledger_close_time_utc', 'enable_amendment_tx_hash', 'ledger_url', 'recorded_from_live_feature', 'note'] as const;

export const ledgerUrl = (n: number) => (n > 0 ? `https://livenet.xrpl.org/ledgers/${n}` : '');

export function historyCsv(rows: HistoryRow[]): string {
  const lines = [HISTORY_CSV_COLUMNS.join(',')];
  for (const r of rows) {
    lines.push([r.amendment, r.event, r.ledgerIndex > 0 ? r.ledgerIndex : '', r.closeTimeUtc, r.txHash ?? '', ledgerUrl(r.ledgerIndex), r.unrecorded ? 'true' : 'false', r.note ?? ''].map(csvCell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

// ---------- shared payload (HTTP JSON and MCP) ----------

export const VOTES_DISCLAIMER = 'Public ledger and validator-vote readings, not investment advice, not a forecast, and not an audit. XRPL lending loans carry no on-ledger collateral.';

/** Disclaimer that follows the live enabled and majority state of the three lending amendments. */
export function amendmentStateDisclaimer(amendments: AmendmentReading | null): string {
  const rows = amendments?.amendments ?? [];
  const measured = rows.length === 3 && rows.every(a => a.enabled !== null);
  if (!measured) {
    return `${VOTES_DISCLAIMER} Whether SingleAssetVault, LendingProtocol, and LendingProtocolV1_1 are enabled was not measured.`;
  }
  const enabled = rows.filter(a => a.enabled === true).map(a => a.name);
  const majority = rows.filter(a => a.enabled === false && a.majorityAt).map(a => a.name);
  if (enabled.length === rows.length) {
    return `${VOTES_DISCLAIMER} SingleAssetVault, LendingProtocol, and LendingProtocolV1_1 are enabled on mainnet.`;
  }
  if (enabled.length) {
    const rest = rows.filter(a => a.enabled !== true).map(a => a.name);
    return `${VOTES_DISCLAIMER} Enabled on mainnet: ${enabled.join(', ')}. Not enabled: ${rest.join(', ')}.`;
  }
  if (majority.length) {
    return `${VOTES_DISCLAIMER} A majority is held for ${majority.join(', ')}. Those amendments are not enabled. An amendment activates no earlier than 14 days after it reaches majority, and only if that majority holds.`;
  }
  return `${VOTES_DISCLAIMER} The XRPL lending amendments are not enabled and no activation date exists.`;
}

export const SOURCE_LINKS = {
  xrplOperationsPost: { label: 'XRP Ledger Operations on X, Dec 1, 2026, 11:57 AM ET', url: 'https://x.com/XRPLOperations/status/2127809412936925343' },
  xrpld350: { label: 'xrpld 3.5.0 release, Dec 4, 2026', url: 'https://github.com/XRPLF/rippled/releases/tag/3.5.0' },
  rippledPr8852: { label: 'rippled PR #8852, fixLendingProtocolV1_2', url: 'https://github.com/XRPLF/rippled/pull/8852' },
  voteRuleSource: { label: 'rippled AmendmentTable.cpp, vote threshold', url: RIPPLED_RULE_URL },
  votesApi: { label: 'XRPScan public amendments API', url: VOTES_API_URL },
} as const;

export function amendmentStatusPayload(votes: VotesReading, amendments: AmendmentReading | null) {
  const status = LENDING_AMENDMENTS.map(name => {
    const c = votes.counts.find(v => v.name === name)!;
    const a = amendments?.amendments.find(x => x.name === name) ?? null;
    return {
      amendment: name,
      yesVotes: c.yes,
      validatorsHeard: c.validators,
      votesNeeded: c.needed,
      votesShort: c.short,
      hasMajorityByCount: c.hasMajority,
      majorityOnLedger: a && a.enabled === false ? a.majorityAt !== null : null,
      majorityOnLedgerSince: a?.majorityAt ?? null,
      enabled: a?.enabled ?? c.enabled,
      xrpscanThresholdField: c.xrpscanThresholdField,
    };
  });
  const enabledNow = status.filter(x => x.enabled === true).map(x => x.amendment);
  return {
    asOf: votes.origin === 'none' ? null : votes.asOf,
    countsOrigin: votes.origin,
    countsSource: votes.source,
    stateAsOf: amendments?.asOf ?? null,
    stateOrigin: amendments?.origin ?? null,
    summary: enabledNow.length === 0
      ? 'The XRPL lending amendments SingleAssetVault, LendingProtocol and LendingProtocolV1_1 are not enabled on mainnet. There is no activation date. An amendment must hold a majority for 14 days in a row before it can be enabled.'
      : `Enabled on mainnet now: ${enabledNow.join(', ')}. The others are not enabled.`,
    rule: VOTE_RULE_PLAIN,
    ruleSource: RIPPLED_RULE_URL,
    status,
    history: historyWithLive(amendments).map(h => ({ amendment: h.amendment, event: h.event, ledgerIndex: h.ledgerIndex > 0 ? h.ledgerIndex : null, closeTimeUtc: h.closeTimeUtc, enableAmendmentTxHash: h.txHash, ledgerUrl: ledgerUrl(h.ledgerIndex) || null, recordedFromLiveFeature: h.unrecorded, note: h.note ?? null })),
    sources: SOURCE_LINKS,
    disclaimer: amendmentStateDisclaimer(amendments),
  };
}
