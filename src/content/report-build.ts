// Builds one monthly "State of tokenized commodity reserves" report from weekly snapshots.
// Every tracked chain gets its own rows: XRPL (src/config/tokens.ts), Solana and Stellar
// (src/ledgers/registry.ts), and Ethereum (src/ledgers/ethereum.ts). Supply is frozen per
// chain and never added across ledgers or unlike assets. A missing reading is null
// ("Not measured"), never a stand-in zero. A recorded 0 is kept as a measured zero.
// scripts/generate-monthly-report.ts is the command-line wrapper around buildMonthlyReport.

import { TOKENS, commodityMeta } from '../config/tokens.js';
import { CHAIN_TOKENS } from '../ledgers/registry.js';
import { ETH_TOKENS } from '../ledgers/ethereum.js';
import type { MonthlyReport, ReportSupplyRow } from './reports.js';
import type { WeeklySnapshot } from './snapshots.js';
import { ethereumSnapshotSection, kinesisSnapshotSection } from '../snapshot-build.js';

/** A frozen Ethereum supply reading. Supplied by a weekly snapshot section or by a read taken when the report is generated. */
export interface EthereumReadingInput {
  id: string;
  /** null means the read did not return a supply. Not measured. */
  supply: number | null;
  blockNumber?: number | null;
  /** ISO timestamp of the read. */
  readAt: string;
}

export interface BuildReportInput {
  id: string;
  snapshots: WeeklySnapshot[];
  /** Ethereum readings taken at generation time. Used only when no in-period weekly snapshot has an Ethereum section. */
  ethereumReadings?: EthereumReadingInput[];
  /** Overrides the generation timestamp (tests). */
  now?: Date;
}

export function periodOf(id: string): { start: string; end: string; label: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(id);
  if (!match) throw new Error('Usage: npx tsx scripts/generate-monthly-report.ts YYYY-MM');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${match[1]}-${match[2]}-${String(last).padStart(2, '0')}`;
  const start = `${match[1]}-${match[2]}-01`;
  const label = new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return { start, end, label };
}

function inPeriod(iso: string, start: string, end: string): boolean {
  const day = iso.slice(0, 10);
  return day >= start && day <= end;
}

function ledgerNameOf(ledger: 'solana' | 'stellar'): string {
  return ledger === 'solana' ? 'Solana' : 'Stellar';
}

function commodityOfChain(classSlug: string): string {
  return classSlug === 'gold' ? 'Gold' : classSlug;
}

export function periodSnaps(snapshots: WeeklySnapshot[], start: string, end: string): WeeklySnapshot[] {
  return snapshots.filter(s => inPeriod(s.week, start, end) || inPeriod(s.capturedAt, start, end))
    .sort((a, b) => b.week.localeCompare(a.week) || b.capturedAt.localeCompare(a.capturedAt));
}

function bestXrplRow(snaps: WeeklySnapshot[], tokenId: string) {
  for (const snap of snaps) {
    const token = snap.tokens.find(t => t.id === tokenId);
    if (token) return { token, snap };
  }
  return null;
}

function bestChainRow(snaps: WeeklySnapshot[], tokenId: string, ledger: 'solana' | 'stellar') {
  for (const snap of snaps) {
    const token = snap.ledgers?.[ledger]?.tokens.find(t => t.id === tokenId);
    if (token) return { token, snap };
  }
  return null;
}

function ethereumSection(snap: WeeklySnapshot) {
  return ethereumSnapshotSection(snap);
}

function bestEthereumRow(snaps: WeeklySnapshot[], tokenId: string) {
  for (const snap of snaps) {
    const token = ethereumSection(snap)?.tokens?.find(t => t.id === tokenId);
    if (token) return { token, snap };
  }
  return null;
}

function bestKinesisRow(snaps: WeeklySnapshot[], tokenId: string) {
  for (const snap of snaps) {
    const token = kinesisSnapshotSection(snap)?.tokens.find(t => t.id === tokenId);
    if (token) return { token, snap };
  }
  return null;
}

export interface TrackedChainCoverage { ledger: string; weeks: number; }

export function buildMonthlyReport(input: BuildReportInput): { report: MonthlyReport; xrplWeek: string | null; coverage: TrackedChainCoverage[] } {
  const { start, end, label } = periodOf(input.id);
  const snaps = periodSnaps(input.snapshots, start, end);
  const latestXrpl = snaps[0] ?? null;
  const weeksWith = (ledger: 'solana' | 'stellar') => snaps.filter(s => s.ledgers?.[ledger]).length;
  const solanaWeeks = weeksWith('solana');
  const stellarWeeks = weeksWith('stellar');
  const ethereumSnapWeeks = snaps.filter(s => ethereumSection(s)).length;
  const kinesisSnapWeeks = snaps.filter(s => kinesisSnapshotSection(s)).length;

  const supplies: ReportSupplyRow[] = [];

  for (const token of TOKENS) {
    const hit = bestXrplRow(snaps, token.id);
    if (!hit) {
      supplies.push({
        tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: 'XRPL',
        commodity: commodityMeta(token.metal).name, circulating: null, asOf: null,
        source: 'Not measured — no weekly XRPL snapshot in this period is on file.',
      });
      continue;
    }
    const measuredZero = hit.token.circulating === 0;
    supplies.push({
      tokenId: token.id, name: hit.token.name, displayCode: hit.token.displayCode, ledger: 'XRPL',
      commodity: commodityMeta(token.metal).name,
      circulating: hit.token.circulating,
      circulatingIsMeasuredZero: measuredZero || undefined,
      asOf: hit.snap.week,
      source: `Weekly XRPL snapshot ${hit.snap.week} (captured ${hit.snap.capturedAt.slice(0, 10)}).`,
    });
  }

  for (const token of CHAIN_TOKENS) {
    const ledgerName = ledgerNameOf(token.ledger);
    const commodity = commodityOfChain(token.classSlug);
    const hit = bestChainRow(snaps, token.id, token.ledger);
    if (!hit) {
      supplies.push({
        tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: ledgerName, commodity,
        circulating: null, asOf: null,
        source: `Not measured — no weekly snapshot in this period includes a ${ledgerName} section for this token.`,
      });
      continue;
    }
    supplies.push({
      tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: ledgerName, commodity,
      circulating: hit.token.supply,
      circulatingIsMeasuredZero: hit.token.supply === 0 || undefined,
      asOf: hit.token.supply == null ? null : hit.snap.week,
      source: hit.token.supply == null
        ? `Not measured — the ${ledgerName} section of weekly snapshot ${hit.snap.week} has no supply figure for this token.`
        : `Weekly ${ledgerName} snapshot ${hit.snap.week} (captured ${hit.snap.capturedAt.slice(0, 10)}).${hit.token.supply === 0 ? ' 0 is a measured zero.' : ''}`,
    });
  }

  let ethereumFromRead = false;
  for (const token of ETH_TOKENS) {
    const commodity = commodityOfChain(token.classSlug);
    const snapHit = bestEthereumRow(snaps, token.id);
    if (snapHit) {
      const supply = snapHit.token.supply;
      supplies.push({
        tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: 'Ethereum', commodity,
        circulating: supply,
        circulatingIsMeasuredZero: supply === 0 || undefined,
        asOf: supply == null ? null : snapHit.snap.week,
        source: supply == null
          ? `Not measured — the Ethereum section of weekly snapshot ${snapHit.snap.week} has no supply figure for this token.`
          : `Weekly Ethereum snapshot ${snapHit.snap.week} (captured ${snapHit.snap.capturedAt.slice(0, 10)}). ERC-20 totalSupply.${supply === 0 ? ' 0 is a measured zero.' : ''}`,
      });
      continue;
    }
    const read = input.ethereumReadings?.find(r => r.id === token.id);
    if (read && read.supply != null) {
      ethereumFromRead = true;
      const day = read.readAt.slice(0, 10);
      supplies.push({
        tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: 'Ethereum', commodity,
        circulating: read.supply,
        circulatingIsMeasuredZero: read.supply === 0 || undefined,
        asOf: day,
        source: `Ethereum ERC-20 totalSupply read from public Ethereum JSON-RPC on ${day}${read.blockNumber != null ? ` at block ${read.blockNumber}` : ''}, when this report was generated. No weekly snapshot in the period has an Ethereum section.${read.supply === 0 ? ' 0 is a measured zero.' : ''}`,
      });
      continue;
    }
    supplies.push({
      tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: 'Ethereum', commodity,
      circulating: null, asOf: null,
      source: 'Not measured — no weekly snapshot in this period includes an Ethereum section for this token, and no Ethereum read was taken when this report was generated.',
    });
  }

  for (const token of [
    { id: 'kinesis-kau', name: 'Kinesis Gold (KAU)', displayCode: 'KAU', commodity: 'Gold' },
    { id: 'kinesis-kag', name: 'Kinesis Silver (KAG)', displayCode: 'KAG', commodity: 'Silver' },
  ]) {
    const hit = bestKinesisRow(snaps, token.id);
    if (!hit) {
      supplies.push({
        tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: 'Kinesis', commodity: token.commodity,
        circulating: null, asOf: null,
        source: 'Not measured — no weekly snapshot in this period includes a Kinesis section for this token.',
      });
      continue;
    }
    const supply = hit.token.supply;
    supplies.push({
      tokenId: token.id, name: token.name, displayCode: token.displayCode, ledger: 'Kinesis', commodity: token.commodity,
      circulating: supply,
      circulatingIsMeasuredZero: supply === 0 || undefined,
      asOf: supply == null ? null : hit.snap.week,
      source: supply == null
        ? `Not measured — the Kinesis section of weekly snapshot ${hit.snap.week} has no supply figure for this token.`
        : `Weekly Kinesis snapshot ${hit.snap.week} (captured ${hit.snap.capturedAt.slice(0, 10)}). Circulation from the endpoint Kinesis operates.${supply === 0 ? ' 0 is a measured zero.' : ''}`,
    });
  }

  const chainNote = (name: string, weeks: number) => weeks === 0
    ? `${name} circulating supply is Not measured in this issue because no weekly snapshot in the period includes a ${name} section.`
    : `${name} circulating supply is taken from the ${name} section of the last weekly snapshot in the period that includes that token. It is not added to any other ledger. A null supply in that section stays Not measured. A recorded 0 stays a measured zero.`;

  const ethereumNote = ethereumSnapWeeks > 0
    ? 'Ethereum circulating supply is the ERC-20 totalSupply taken from the Ethereum section of the last weekly snapshot in the period that includes that token. It is not added to any other ledger. A null supply stays Not measured. A recorded 0 stays a measured zero.'
    : ethereumFromRead
      ? 'Ethereum circulating supply is the ERC-20 totalSupply read from public Ethereum JSON-RPC when this report was generated, because no weekly snapshot in the period has an Ethereum section. Each row states its read date and block, which can fall after the period end. It is not added to any other ledger. A token without a read stays Not measured.'
      : 'Ethereum circulating supply is Not measured in this issue because no weekly snapshot in the period includes an Ethereum section and no Ethereum read was taken when the report was generated.';

  const kinesisNote = kinesisSnapWeeks > 0
    ? 'Kinesis circulating supply is the circulation figure taken from the Kinesis section of the last weekly snapshot in the period that includes that token. It is not added to any other ledger. A null supply stays Not measured. A recorded 0 stays a measured zero.'
    : 'Kinesis circulating supply is Not measured in this issue because no weekly snapshot in the period includes a Kinesis section.';

  const notes = [
    latestXrpl
      ? `XRPL circulating supply is taken from the last weekly snapshot in the period (${latestXrpl.week}, captured ${latestXrpl.capturedAt.slice(0, 10)}). Earlier snapshots in the same month were not used for the supply column.`
      : 'No weekly XRPL snapshot in this period was on file, so every XRPL supply cell is Not measured.',
    chainNote('Solana', solanaWeeks),
    chainNote('Stellar', stellarWeeks),
    ethereumNote,
    kinesisNote,
    'This issue lists each tracked chain in its own table: XRPL, Solana, Stellar, Ethereum, and Kinesis. A token that exists on more than one chain, such as PAXG or XAUT, is one row per chain. The rows are separate readings of separate ledgers and are not added together.',
    'Supply figures are never added across ledgers or unlike assets. A blank or missing reading is stored as null and shown as Not measured, not as 0, unless the snapshot itself recorded a measured zero.',
    'Report freshness and coverage are not frozen in this file. The report page computes them from the live attestation registry using the period-end date, so later registry corrections appear.',
  ];

  const report: MonthlyReport = {
    id: input.id,
    periodLabel: label,
    periodStart: start,
    periodEnd: end,
    generatedAt: (input.now ?? new Date()).toISOString(),
    reuse: 'reuse-note',
    notes,
    supplies,
  };

  return {
    report,
    xrplWeek: latestXrpl?.week ?? null,
    coverage: [
      { ledger: 'XRPL', weeks: snaps.length },
      { ledger: 'Solana', weeks: solanaWeeks },
      { ledger: 'Stellar', weeks: stellarWeeks },
      { ledger: 'Ethereum', weeks: ethereumSnapWeeks },
      { ledger: 'Kinesis', weeks: kinesisSnapWeeks },
    ],
  };
}
