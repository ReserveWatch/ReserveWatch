#!/usr/bin/env tsx
// Generate a dated monthly "State of tokenized commodity reserves" data file.
//
// Usage (from the repo root):
//   npx tsx scripts/generate-monthly-report.ts 2026-12
//
// Optional flags:
//   --snapshots <path-to-snapshots.ts>   Use a snapshots module that has later weeks
//                                         without changing src/content/snapshots.ts.
//   --out <path>                         Defaults to src/content/reports/YYYY-MM.json
//   --read-ethereum                      When no in-period weekly snapshot has an Ethereum section, this
//                                         reads ERC-20 totalSupply from public Ethereum JSON-RPC now and
//                                         stamps each row with its real read date and block. Without
//                                         the flag, those Ethereum rows stay Not measured.
//
// The script freezes on-chain supply per chain for every tracked chain (XRPL, Solana,
// Stellar, Ethereum). It never adds figures across ledgers or unlike assets. A missing
// reading is stored as null ("Not measured"), never as a stand-in zero. Freshness is not
// frozen; the report page computes it from the live attestation registry at the period end.
// The logic lives in src/content/report-build.ts so tests can run it.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ETH_TOKENS, readEthereumToken } from '../src/ledgers/ethereum.ts';
import { buildMonthlyReport, periodOf, type EthereumReadingInput } from '../src/content/report-build.ts';
import type { WeeklySnapshot } from '../src/content/snapshots.ts';

function arg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function loadSnapshots(modulePath: string): Promise<WeeklySnapshot[]> {
  const href = pathToFileURL(path.resolve(modulePath)).href;
  const mod = await import(href) as { SNAPSHOTS: WeeklySnapshot[] };
  return mod.SNAPSHOTS;
}

async function main() {
  const id = process.argv.find(a => /^\d{4}-\d{2}$/.test(a));
  if (!id) throw new Error('Usage: npx tsx scripts/generate-monthly-report.ts YYYY-MM [--snapshots path] [--out path] [--read-ethereum]');
  periodOf(id);
  const snapshotsPath = arg('--snapshots') ?? path.resolve('src/content/snapshots.ts');
  const outPath = arg('--out') ?? path.resolve(`src/content/reports/${id}.json`);
  const snapshots = await loadSnapshots(snapshotsPath);

  let ethereumReadings: EthereumReadingInput[] | undefined;
  if (process.argv.includes('--read-ethereum')) {
    ethereumReadings = [];
    for (const token of ETH_TOKENS) {
      const reading = await readEthereumToken(token);
      ethereumReadings.push({ id: token.id, supply: reading.supply, blockNumber: reading.blockNumber, readAt: reading.updatedAt });
      if (reading.supply == null) console.warn(`Ethereum ${token.displayCode}: no supply returned (${reading.error ?? 'unknown'}). It stays Not measured.`);
    }
  }

  const { report, xrplWeek, coverage } = buildMonthlyReport({ id, snapshots, ethereumReadings });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
  const measured = report.supplies.filter(row => row.circulating != null).length;
  console.log(`Wrote ${outPath}`);
  console.log(`${report.periodLabel}: ${report.supplies.length} rows, ${measured} measured, ${report.supplies.length - measured} not measured. XRPL snapshot used: ${xrplWeek ?? 'none'}.`);
  for (const row of coverage) console.log(`  ${row.ledger}: ${row.weeks} weekly snapshot(s) in period with a section`);
  for (const ledger of [...new Set(report.supplies.map(r => r.ledger))]) {
    const rows = report.supplies.filter(r => r.ledger === ledger);
    console.log(`  ${ledger}: ${rows.filter(r => r.circulating != null).length}/${rows.length} measured`);
  }
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
