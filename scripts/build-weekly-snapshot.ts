#!/usr/bin/env tsx
// Build one weekly commodity-token snapshot from the live readings the site already uses.
//
// XRPL comes from runSnapshot() (the same pass as the token pages). Solana and Stellar come
// from readChainLedgers() (the same pass as /ledger/solana and /ledger/stellar). Ethereum
// comes from readEthereumLedger() (the same pass as /ledger/ethereum). The Solana
// slot is getSlot on SOLANA_RPC_URL. The Stellar ledger sequence is Horizon's latest ledger.
// The Ethereum block is eth_blockNumber from the same public JSON-RPC read.
// When a cursor call does not return a number, the section keeps the reading timestamp and
// the page shows Not measured for that cursor. Supplies and dollar figures are not added
// across ledgers.
//
// From the repo root, next Thursday's snapshot (do not commit the live snapshots file):
//   npx tsx scripts/build-weekly-snapshot.ts --date 2026-12-10 --out src/content/snapshots.ts
//
// A Thursday job that should capture that UTC day can omit --date:
//   npx tsx scripts/build-weekly-snapshot.ts --out src/content/snapshots.ts
//
// Without --out, the new entry is printed as JSON and no file is changed.
// A week that is already in the file is refused. Published weeks are not rewritten.
// Optional repeatable --note "factual sentence" is stored with the measurement note.

import fs from 'node:fs';
import path from 'node:path';
import { readEthereumLedger } from '../src/ledgers/ethereum.ts';
import { readKinesisLedger } from '../src/ledgers/kinesis.ts';
import { readChainLedgers } from '../src/ledgers/read.ts';
import { runSnapshot } from '../src/monitor.ts';
import { buildWeeklySnapshot, ethereumSnapshotSection, insertSnapshotEntry } from '../src/snapshot-build.ts';
import { closeClient } from '../src/xrplClient.ts';

function arg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function notes(): string[] {
  const out: string[] = [];
  for (let i = 0; i < process.argv.length; i++) {
    if (process.argv[i] === '--note' && process.argv[i + 1]) out.push(process.argv[i + 1]);
  }
  return out;
}

function utcDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

async function readSolanaSlot(env: NodeJS.ProcessEnv): Promise<number | null> {
  const url = env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSlot' }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const body = await res.json() as { result?: unknown };
    const n = Number(body.result);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

async function readStellarLedger(env: NodeJS.ProcessEnv): Promise<number | null> {
  const horizon = (env.STELLAR_HORIZON_URL || 'https://horizon.stellar.org').replace(/\/$/, '');
  try {
    const res = await fetch(horizon, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const body = await res.json() as { history_latest_ledger?: unknown; core_latest_ledger?: unknown };
    const n = Number(body.history_latest_ledger ?? body.core_latest_ledger);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

async function main() {
  const week = arg('--date') ?? utcDay();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) throw new Error('--date must be YYYY-MM-DD');
  const outPath = arg('--out');
  const day = new Date(`${week}T12:00:00Z`);
  if (day.getUTCDay() !== 4) console.warn(`Warning: ${week} is not a Thursday. The weekly snapshot is published on Thursday.`);

  const [xrpl, chain, ethereum, kinesis, solanaSlot, stellarLedger] = await Promise.all([
    runSnapshot(),
    readChainLedgers(),
    readEthereumLedger(),
    readKinesisLedger(),
    readSolanaSlot(process.env),
    readStellarLedger(process.env),
  ]);
  const entry = buildWeeklySnapshot({ week, xrpl, chain, ethereum, kinesis, solanaSlot, stellarLedger, notes: notes() });
  const solana = entry.ledgers?.solana;
  const stellar = entry.ledgers?.stellar;
  const ethSection = ethereumSnapshotSection(entry);
  const kinesisSection = entry.ledgers?.kinesis;
  const summary = `${entry.week} (${entry.isoWeek}): XRPL ${entry.tokens.length} tokens, ledger ${entry.ledgerIndex}; Solana ${solana?.tokens.length ?? 0} tokens, slot ${solana?.cursor ?? 'Not measured'}; Stellar ${stellar?.tokens.length ?? 0} tokens, ledger ${stellar?.cursor ?? 'Not measured'}; Ethereum ${ethSection?.tokens.length ?? 0} tokens, block ${ethSection?.cursor ?? 'Not measured'}; Kinesis ${kinesisSection?.tokens.length ?? 0} tokens.`;

  if (!outPath) {
    process.stdout.write(JSON.stringify(entry, null, 1) + '\n');
    console.error(summary);
    return;
  }
  const file = path.resolve(outPath);
  const source = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, insertSnapshotEntry(source, entry));
  console.log(`Wrote ${file}`);
  console.log(summary);
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}).finally(async () => {
  await Promise.race([
    closeClient().catch(() => undefined),
    new Promise(resolve => setTimeout(resolve, 1500)),
  ]);
  process.exit(process.exitCode ?? 0);
});
