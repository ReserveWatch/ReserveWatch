#!/usr/bin/env tsx
// Generate a dated monthly "State of tokenized commodity reserves" data file.
//
// Usage (from the repo root):
//   npx tsx scripts/generate-monthly-report.ts 2026-11
//
// Optional flags:
//   --snapshots <path-to-snapshots.ts>   Use a snapshots module that has later weeks
//                                         without changing src/content/snapshots.ts.
//   --out <path>                         Defaults to src/content/reports/YYYY-MM.json
//
// The script freezes in-period on-chain supply per chain. It never adds figures
// across ledgers or unlike assets. A missing reading is stored as null
// ("Not measured"), never as a stand-in zero. Freshness is not frozen; the
// report page computes it from the live attestation registry at the period end.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { TOKENS, commodityMeta } from '../src/config/tokens.ts';
import { CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import type { MonthlyReport, ReportSupplyRow } from '../src/content/reports.ts';
import type { WeeklySnapshot } from '../src/content/snapshots.ts';

function arg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function periodOf(id: string): { start: string; end: string; label: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(id);
  if (!match) throw new Error(`Usage: npx tsx scripts/generate-monthly-report.ts YYYY-MM`);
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

function ledgerOf(tokenId: string, fallback?: string): string {
  if (TOKENS.some(token => token.id === tokenId)) return 'XRPL';
  const chain = CHAIN_TOKENS.find(token => token.id === tokenId);
  if (chain) return chain.ledger === 'solana' ? 'Solana' : chain.ledger === 'stellar' ? 'Stellar' : chain.ledger;
  return fallback ?? 'Not measured';
}

function commodityOf(tokenId: string): string {
  const xrpl = TOKENS.find(token => token.id === tokenId);
  if (xrpl) return commodityMeta(xrpl.metal).name;
  const chain = CHAIN_TOKENS.find(token => token.id === tokenId);
  if (chain?.classSlug === 'gold') return 'Gold';
  return chain?.classSlug ?? 'Not measured';
}

async function loadSnapshots(modulePath: string): Promise<WeeklySnapshot[]> {
  const href = pathToFileURL(path.resolve(modulePath)).href;
  const mod = await import(href) as { SNAPSHOTS: WeeklySnapshot[] };
  return mod.SNAPSHOTS;
}

function periodSnaps(snapshots: WeeklySnapshot[], start: string, end: string): WeeklySnapshot[] {
  return snapshots.filter(s => inPeriod(s.week, start, end) || inPeriod(s.capturedAt, start, end))
    .sort((a, b) => b.week.localeCompare(a.week) || b.capturedAt.localeCompare(a.capturedAt));
}

function bestXrplRow(snapshots: WeeklySnapshot[], tokenId: string, start: string, end: string) {
  for (const snap of periodSnaps(snapshots, start, end)) {
    const token = snap.tokens.find(t => t.id === tokenId);
    if (token) return { token, snap };
  }
  return null;
}

function bestChainRow(snapshots: WeeklySnapshot[], tokenId: string, ledger: 'solana' | 'stellar', start: string, end: string) {
  for (const snap of periodSnaps(snapshots, start, end)) {
    const token = snap.ledgers?.[ledger]?.tokens.find(t => t.id === tokenId);
    if (token) return { token, snap };
  }
  return null;
}

async function main() {
  const id = process.argv.find(a => /^\d{4}-\d{2}$/.test(a));
  if (!id) throw new Error('Usage: npx tsx scripts/generate-monthly-report.ts YYYY-MM [--snapshots path] [--out path]');
  const { start, end, label } = periodOf(id);
  const snapshotsPath = arg('--snapshots') ?? path.resolve('src/content/snapshots.ts');
  const outPath = arg('--out') ?? path.resolve(`src/content/reports/${id}.json`);
  const snapshots = await loadSnapshots(snapshotsPath);
  const inPeriodSnaps = periodSnaps(snapshots, start, end);
  const latestXrpl = inPeriodSnaps[0] ?? null;
  const solanaWeeks = inPeriodSnaps.filter(s => s.ledgers?.solana).length;
  const stellarWeeks = inPeriodSnaps.filter(s => s.ledgers?.stellar).length;

  const supplies: ReportSupplyRow[] = [];

  for (const token of TOKENS) {
    const hit = bestXrplRow(snapshots, token.id, start, end);
    if (!hit) {
      supplies.push({
        tokenId: token.id,
        name: token.name,
        displayCode: token.displayCode,
        ledger: 'XRPL',
        commodity: commodityMeta(token.metal).name,
        circulating: null,
        asOf: null,
        source: 'Not measured — no weekly XRPL snapshot in this period is on file.',
      });
      continue;
    }
    const measuredZero = hit.token.circulating === 0;
    supplies.push({
      tokenId: token.id,
      name: hit.token.name,
      displayCode: hit.token.displayCode,
      ledger: 'XRPL',
      commodity: commodityMeta(token.metal).name,
      circulating: hit.token.circulating,
      circulatingIsMeasuredZero: measuredZero || undefined,
      asOf: hit.snap.week,
      source: `Weekly XRPL snapshot ${hit.snap.week} (captured ${hit.snap.capturedAt.slice(0, 10)}).`,
    });
  }

  for (const token of CHAIN_TOKENS) {
    const ledgerName = ledgerOf(token.id);
    const hit = token.ledger === 'solana' || token.ledger === 'stellar'
      ? bestChainRow(snapshots, token.id, token.ledger, start, end)
      : null;
    if (!hit) {
      supplies.push({
        tokenId: token.id,
        name: token.name,
        displayCode: token.displayCode,
        ledger: ledgerName,
        commodity: commodityOf(token.id),
        circulating: null,
        asOf: null,
        source: `Not measured — no weekly snapshot in this period includes a ${ledgerName} section for this token.`,
      });
      continue;
    }
    supplies.push({
      tokenId: token.id,
      name: token.name,
      displayCode: token.displayCode,
      ledger: ledgerName,
      commodity: commodityOf(token.id),
      circulating: hit.token.supply,
      circulatingIsMeasuredZero: hit.token.supply === 0 || undefined,
      asOf: hit.token.supply == null ? null : hit.snap.week,
      source: hit.token.supply == null
        ? `Not measured — the ${ledgerName} section of weekly snapshot ${hit.snap.week} has no supply figure for this token.`
        : `Weekly ${ledgerName} snapshot ${hit.snap.week} (captured ${hit.snap.capturedAt.slice(0, 10)}).${hit.token.supply === 0 ? ' 0 is a measured zero.' : ''}`,
    });
  }

  const chainNote = (name: string, weeks: number) => weeks === 0
    ? `${name} circulating supply is Not measured in this issue because no weekly snapshot in the period includes a ${name} section.`
    : `${name} circulating supply is taken from the ${name} section of the last weekly snapshot in the period that includes that token. It is not added to any other ledger. A null supply in that section stays Not measured. A recorded 0 stays a measured zero.`;

  const notes = [
    latestXrpl
      ? `XRPL circulating supply is taken from the last weekly snapshot in the period (${latestXrpl.week}, captured ${latestXrpl.capturedAt.slice(0, 10)}). Earlier snapshots in the same month were not used for the supply column.`
      : 'No weekly XRPL snapshot in this period was on file, so every XRPL supply cell is Not measured.',
    chainNote('Solana', solanaWeeks),
    chainNote('Stellar', stellarWeeks),
    'Supply figures are never added across ledgers or unlike assets. A blank or missing reading is stored as null and shown as Not measured, not as 0, unless the snapshot itself recorded a measured zero.',
    'Report freshness and coverage are not frozen in this file. The report page computes them from the live attestation registry using the period-end date, so later registry corrections appear.',
  ];

  const report: MonthlyReport = {
    id,
    periodLabel: label,
    periodStart: start,
    periodEnd: end,
    generatedAt: new Date().toISOString(),
    reuse: 'reuse-note',
    notes,
    supplies,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
  const measured = supplies.filter(row => row.circulating != null).length;
  const missing = supplies.length - measured;
  console.log(`Wrote ${outPath}`);
  console.log(`${label}: ${supplies.length} rows, ${measured} measured, ${missing} not measured. XRPL snapshot used: ${latestXrpl?.week ?? 'none'}.`);
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
