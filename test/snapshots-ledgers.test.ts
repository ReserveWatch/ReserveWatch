import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { SNAPSHOTS, type WeeklySnapshot } from '../src/content/snapshots.ts';
import type { ChainReading } from '../src/ledgers/read.ts';
import { llmsFullTxt, type LlmsFullInput } from '../src/llms-full.ts';
import type { Snapshot, TokenReport } from '../src/monitor.ts';
import {
  buildWeeklySnapshot, builtSnapshotProblems, chainBlocksHtml, countText,
  ethereumSnapshotSection, insertSnapshotEntry, moneyText, supplyText,
} from '../src/snapshot-build.ts';
import type { EthReading } from '../src/ledgers/ethereum.ts';
import { snapshotsDatasetLd } from '../src/seo.ts';
import { app } from '../src/server.ts';
import { weeklySnapshotText } from '../src/weekly-snapshots.ts';

const missingLedger = (ledger: 'Solana' | 'Stellar') => new RegExp(`${ledger} was not part of this week(?:'|&#39;)s snapshot`);

function chain(over: Partial<ChainReading> = {}): ChainReading {
  return {
    id: 'solana-paxg', ledger: 'solana', name: 'PAX Gold (PAXG)', project: 'Paxos', displayCode: 'PAXG',
    metal: 'gold', gramsPerToken: 31.1034768, bridged: false, address: 'MintAddress111', kind: 'mint',
    explorerUrl: 'https://example.test/mint', website: 'https://example.test',
    supply: 111111.11, holders: null, holdersNote: 'Holder count is not available on this ledger yet.',
    mintAuthority: null, freezeAuthority: null, authRequired: null, revocable: null, clawback: null, controls: null,
    spotUsd: null, spotSource: '', priceUsd: null, pricePerOz: null, liquidityUsd: null,
    pegNote: 'Price vs spot is not available.', checks: [], updatedAt: '2026-12-10T15:00:00.000Z',
    notes: ['ReserveWatch has not checked the gold.'], countInTotal: true,
    ...over,
  };
}

function xrplToken(): TokenReport {
  return {
    id: 'meld-gld', name: 'Meld Gold GLD', project: 'Meld', issuer: 'rTest', currency: 'GLD', displayCode: 'GLD',
    ledger: 'xrpl', metal: 'XAU', gramsPerToken: 1, notes: [], commodityClass: 'gold', ledgerIndex: 108500000,
    issuerExists: true, domainVerified: null, flags: {}, transferFeePct: 0,
    supply: { rawObligations: 100, treasury: 0, circulating: 100 },
    holders: { trustlines: 2, nonZero: 1, frozenLines: 0, frozenBalance: 0, deepFrozenLines: 0, topHolders: [] },
    pools: [], books: [],
    spot: { usdPerOz: null, usdPerToken: null, source: '', unsupported: true },
    peg: { referenceUsd: null, source: null, deviationPct: null, liquidityUsd: null, reliable: false },
    liquidity: { totalUsd: 0, quoteAssets: [], pools: 0 },
    checks: [{ key: 'liquidity', severity: 'warn', message: 'No AMM pool.' }],
    status: 'warn', updatedAt: '2026-12-10T15:00:00.000Z', errors: [],
  } as TokenReport;
}

function xrplSnap(): Snapshot {
  return { updatedAt: '2026-12-10T15:00:00.000Z', xrpUsd: 2.5, xrpUsdSource: 'test', tokens: [xrplToken()], durationMs: 1 };
}

function sample() {
  const solana = chain({ updatedAt: '2026-12-10T15:02:00.000Z' });
  const stellar = chain({
    id: 'stellar-vnxau', ledger: 'stellar', name: 'VNX Gold (VNXAU)', project: 'VNX', displayCode: 'VNXAU',
    kind: 'classic', address: 'VNXAU', issuer: 'GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3',
    supply: 0, countInTotal: false, pegNote: 'Price vs spot is not available.',
    updatedAt: '2026-12-10T15:04:00.000Z',
  });
  return buildWeeklySnapshot({
    week: '2026-12-10',
    xrpl: xrplSnap(),
    chain: [solana, stellar],
    solanaSlot: null,
    stellarLedger: 55001234,
  });
}

test('a new snapshot has per-ledger sections and does not invent a cross-chain total', () => {
  const entry = sample();
  assert.deepEqual(builtSnapshotProblems(entry), []);
  assert.equal(entry.ledgers?.xrpl.tokens[0]?.id, entry.tokens[0]?.id);
  assert.equal(entry.ledgers?.xrpl.ledgerIndex, 108500000);
  assert.equal(entry.ledgers?.solana?.cursor, null);
  assert.equal(entry.ledgers?.solana?.cursorKind, 'slot');
  assert.equal(entry.ledgers?.stellar?.cursor, 55001234);
  assert.equal(entry.ledgers?.stellar?.cursorKind, 'ledgerSequence');
  assert.equal(entry.ledgers?.solana?.tokens[0]?.supply, 111111.11);
  assert.equal(entry.ledgers?.solana?.tokens[0]?.liquidityUsd, null);
  assert.equal(entry.ledgers?.solana?.tokens[0]?.priceUsd, null);
  assert.equal(entry.ledgers?.stellar?.tokens[0]?.supply, 0);
  assert.match(entry.ledgers?.stellar?.tokens[0]?.label ?? '', /0 issued on Stellar/);
  assert.deepEqual(entry.ledgers?.stellar?.quoteAssets, ['USDC']);
  assert.ok(entry.quoteAssets?.includes('XRP'));
  assert.equal(entry.ledgers?.solana?.quoteAssets.includes('RLUSD'), false);
  const packed = JSON.parse(weeklySnapshotText(entry)) as Record<string, unknown>;
  for (const key of ['crossChainTotal', 'combinedUsd', 'totalSupply', 'totalUsd']) assert.equal(key in packed, false, key);
  assert.equal(JSON.stringify(packed).includes('111211'), false);
  assert.equal((packed.ledgers as { stellar: { tokens: { supply: number }[] } }).stellar.tokens[0].supply, 0);
});

test('missing dollars render as Not measured and a Stellar zero stays measured', () => {
  assert.equal(moneyText(null), 'Not measured');
  assert.equal(moneyText(0), '$0. Measured zero.');
  assert.equal(countText(null), 'Not measured');
  assert.equal(supplyText(sample().ledgers!.stellar!.tokens[0], 'stellar'), '0 issued on Stellar');
  const html = chainBlocksHtml(sample());
  const solana = html.split('<h2>Solana</h2>')[1]?.split('<h2>Stellar</h2>')[0] ?? '';
  const stellar = (html.split('<h2>Stellar</h2>')[1] ?? '').split('<h2>Ethereum</h2>')[0] ?? '';
  assert.match(solana, /Not measured/);
  assert.match(solana, /Solana slot: Not measured/);
  assert.match(solana, /readings captured 2026-12-10T15:02:00\.000Z/);
  assert.match(solana, /ET/);
  assert.match(solana, /commodity-token/);
  assert.equal(solana.includes('$0'), false);
  assert.equal(solana.includes('RLUSD'), false);
  assert.equal(solana.includes('333333'), false);
  assert.match(stellar, /0 issued on Stellar/);
  assert.match(stellar, /USDC/);
  assert.match(stellar, /Stellar ledger sequence ~55001234/);
  assert.match(stellar, /readings captured 2026-12-10T15:04:00\.000Z/);
  assert.match(stellar, /not added to any other ledger/);
  const es = chainBlocksHtml(sample(), undefined, 'es');
  assert.match(es, /lecturas capturadas/);
  assert.match(es, /ranura de Solana: No medido/);
  assert.match(es, /secuencia del libro de Stellar ~55001234/);
  const ja = chainBlocksHtml(sample(), undefined, 'ja');
  assert.match(ja, /取得した読取り/);
  assert.match(ja, /Solanaスロット: 測定されていない/);
  assert.match(ja, /Stellar台帳番号 ~55001234/);
  const ko = chainBlocksHtml(sample(), undefined, 'ko');
  assert.match(ko, /가져온 판독/);
  assert.match(ko, /Solana 슬롯: 측정되지 않음/);
  assert.match(ko, /Stellar 원장 시퀀스 ~55001234/);
  assert.equal(html.includes('111,211'), false);
  assert.equal(/Verified|safe to buy|Peak Academic|OnchainAccord/i.test(html), false);
  const priced = buildWeeklySnapshot({
    week: '2026-12-10',
    xrpl: xrplSnap(),
    chain: [chain({ liquidityUsd: 0, priceUsd: 0, supply: 4 })],
    solanaSlot: 42,
    stellarLedger: null,
  });
  assert.equal(priced.ledgers?.solana?.tokens[0]?.liquidityUsd, 0);
  assert.equal(priced.ledgers?.solana?.cursor, 42);
  const pricedHtml = chainBlocksHtml(priced);
  assert.match(pricedHtml, /\$0\. Measured zero\./);
  assert.match(pricedHtml, /Solana slot ~42/);
  assert.match(pricedHtml, /Stellar ledger sequence: Not measured/);
  const omitted = { ...priced, ledgers: { xrpl: priced.ledgers!.xrpl, solana: priced.ledgers!.solana } };
  assert.match(chainBlocksHtml(omitted), missingLedger('Stellar'));
});

function withoutLedgers(s: WeeklySnapshot): WeeklySnapshot {
  const copy: WeeklySnapshot = { ...s, tokens: s.tokens.slice() };
  delete copy.ledgers;
  return copy;
}

test('weeks without ledgers stay XRPL-only and a three-ledger week is allowed', () => {
  assert.ok(SNAPSHOTS.length >= 1);
  const three = sample();
  const older = withoutLedgers(SNAPSHOTS[SNAPSHOTS.length - 1]);
  assert.ok(three.week > older.week);
  assert.ok(three.ledgers?.xrpl && three.ledgers.solana && three.ledgers.stellar);
  assert.equal(older.ledgers, undefined);

  const oldHtml = chainBlocksHtml(older);
  assert.match(oldHtml, missingLedger('Solana'));
  assert.match(oldHtml, missingLedger('Stellar'));
  assert.match(oldHtml, /Ethereum was not part of this week(?:'|&#39;)s snapshot/);
  assert.equal(oldHtml.includes('solana-paxg'), false);
  assert.equal(oldHtml.includes('$0'), false);

  const newHtml = chainBlocksHtml(three, older);
  assert.equal(missingLedger('Solana').test(newHtml), false);
  assert.equal(missingLedger('Stellar').test(newHtml), false);
  assert.match(newHtml, /readings captured 2026-12-10T15:02:00\.000Z \(Dec 10, 2026, 10:02 AM ET\) · Solana slot: Not measured/);
  assert.match(newHtml, /readings captured 2026-12-10T15:04:00\.000Z \(Dec 10, 2026, 10:04 AM ET\) · Stellar ledger sequence ~55001234/);
  assert.match(newHtml, /Stellar ledger sequence ~55001234/);
  const solana = newHtml.split('<h2>Solana</h2>')[1]?.split('<h2>Stellar</h2>')[0] ?? '';
  assert.match(solana, /Not measured/);
  assert.equal(solana.includes('$0'), false);
  assert.equal(newHtml.includes('111,211'), false);
  const packed = JSON.parse(weeklySnapshotText(three)) as Record<string, unknown>;
  for (const key of ['crossChainTotal', 'combinedUsd', 'totalSupply', 'totalUsd']) assert.equal(key in packed, false, key);

  for (const snap of SNAPSHOTS) {
    assert.equal(typeof snap.ledgerIndex, 'number');
    assert.ok(snap.tokens.length > 0);
    const html = chainBlocksHtml(snap);
    const file = JSON.parse(weeklySnapshotText(snap)) as Record<string, unknown>;
    for (const key of ['crossChainTotal', 'combinedUsd', 'totalSupply', 'totalUsd']) assert.equal(key in file, false, `${snap.week} ${key}`);
    if (!snap.ledgers) {
      assert.match(html, missingLedger('Solana'));
      assert.match(html, missingLedger('Stellar'));
      assert.match(html, /Ethereum was not part of this week(?:'|&#39;)s snapshot/);
      assert.equal(html.includes('solana-paxg'), false);
      assert.equal(html.includes('$0'), false);
      continue;
    }
    assert.ok(snap.ledgers.xrpl, snap.week);
    for (const token of [...(snap.ledgers.solana?.tokens ?? []), ...(snap.ledgers.stellar?.tokens ?? [])]) {
      if (token.liquidityUsd == null) assert.equal(moneyText(token.liquidityUsd), 'Not measured');
      if (token.priceUsd == null) assert.equal(moneyText(token.priceUsd), 'Not measured');
      if (token.liquidityUsd === 0) assert.match(moneyText(token.liquidityUsd), /\$0\. Measured zero\./);
    }
    if (snap.ledgers.solana) assert.match(html, new RegExp(snap.ledgers.solana.cursor == null ? 'Solana slot: Not measured' : `Solana slot ~${snap.ledgers.solana.cursor}`));
    if (snap.ledgers.stellar) assert.match(html, new RegExp(snap.ledgers.stellar.cursor == null ? 'Stellar ledger sequence: Not measured' : `Stellar ledger sequence ~${snap.ledgers.stellar.cursor}`));
    if (!snap.ledgers.solana) assert.match(html, missingLedger('Solana'));
    if (!snap.ledgers.stellar) assert.match(html, missingLedger('Stellar'));
  }
});

test('the archive text, dataset, and llms file keep ledgers separate', () => {
  const dataset = snapshotsDatasetLd();
  assert.match(dataset.name, /commodity/);
  assert.match(dataset.description, /Solana/);
  assert.match(dataset.description, /Stellar/);
  assert.match(dataset.description, /not added across ledgers/i);
  const formats = dataset.distribution.map(item => item.encodingFormat);
  assert.ok(formats.includes('text/html'));
  assert.ok(formats.includes('application/json'));
  const text = llmsFullTxt({ updatedAt: null, xrplTokens: [], chainReadings: [], rlusdLock: null, xrplMarket: null, pages: [] } as LlmsFullInput);
  const snaps = text.split('## Weekly snapshots')[1]?.split('## Briefs')[0] ?? '';
  assert.match(snaps, /Solana was not part of this week's snapshot/);
  assert.match(snaps, /Stellar was not part of this week's snapshot/);
  assert.match(snaps, /Ethereum was not part of this week's snapshot/);
  assert.match(snaps, /not added across ledgers/i);
  assert.equal(snaps.includes('111211'), false);
});

test('insertSnapshotEntry prepends a week and refuses to rewrite one', () => {
  const entry = sample();
  const source = `export const SNAPSHOTS: WeeklySnapshot[] = [\n{ "week": "2026-11-05", "keep": "untouched" },\n];\n`;
  const next = insertSnapshotEntry(source, entry);
  assert.ok(next.indexOf('"week": "2026-12-10"') < next.indexOf('"week": "2026-11-05"'));
  assert.match(next, /"keep": "untouched"/);
  assert.throws(() => insertSnapshotEntry(next, entry), /refusing to rewrite/);
});

test('a new snapshot writes an Ethereum section into a live file whose type header omits ethereum', () => {
  const ethereum: EthReading[] = [{
    id: 'eth-paxg', ledger: 'ethereum', name: 'PAX Gold (PAXG)', displayCode: 'PAXG',
    address: '0x45804880De22913dAFE09f4980848ECE6EcbAf78', decimals: 18, supply: 120.5,
    blockNumber: 23456789, controls: { paused: false, owner: null, supplyControl: null, proxyAdmin: null, implementation: null, restrictionReadable: null, lockBalance: null },
    rpcHost: 'example.test', updatedAt: '2026-12-10T15:05:00.000Z',
  }];
  const entry = buildWeeklySnapshot({
    week: '2026-12-10',
    xrpl: xrplSnap(),
    chain: [
      chain({ updatedAt: '2026-12-10T15:02:00.000Z' }),
      chain({
        id: 'stellar-vnxau', ledger: 'stellar', name: 'VNX Gold (VNXAU)', project: 'VNX', displayCode: 'VNXAU',
        kind: 'classic', address: 'VNXAU', issuer: 'GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3',
        supply: 0, countInTotal: false, pegNote: 'Price vs spot is not available.',
        updatedAt: '2026-12-10T15:04:00.000Z',
      }),
    ],
    ethereum,
    solanaSlot: null,
    stellarLedger: 55001234,
  });
  const section = ethereumSnapshotSection(entry);
  assert.equal(section?.tokens[0]?.supply, 120.5);
  assert.equal(section?.cursor, 23456789);
  const source = `export interface WeeklyLedgers {\n  xrpl: SnapXrplSection;\n  solana?: SnapChainSection;\n  stellar?: SnapChainSection;\n}\nexport const SNAPSHOTS: WeeklySnapshot[] = [\n{ "week": "2026-11-05" },\n];\n`;
  const next = insertSnapshotEntry(source, entry);
  assert.match(next, /"ethereum":/);
  assert.match(next, /"id": "eth-paxg"/);
  assert.equal(source.includes('ethereum'), false);
  assert.equal(ethereumSnapshotSection(JSON.parse(JSON.stringify(entry)) as WeeklySnapshot)?.tokens[0]?.id, 'eth-paxg');
});

test('old snapshot pages and JSON keep the XRPL copy and say Solana and Stellar were not included', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => fetch(`http://127.0.0.1:${port}${path}`);
  try {
    const page = await get('/snapshots/2026-11-05');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /<title>Commodity snapshot 2026-11-05 · ReserveWatch<\/title>/);
    assert.match(html, missingLedger('Solana'));
    assert.match(html, missingLedger('Stellar'));
    assert.match(html, /not added/);
    assert.match(html, /Not measured/);
    const solana = html.split('<h2>Solana</h2>')[1]?.split('<h2>Stellar</h2>')[0] ?? '';
    assert.equal(solana.includes('solana-paxg'), false);
    assert.equal(solana.includes('$0'), false);
    const index = await (await get('/snapshots')).text();
    assert.match(index, /Weekly commodity snapshots/);
    assert.match(index, missingLedger('Solana'));
    assert.match(index, /"@type":"Dataset"/);
    assert.match(index, /application\/json/);
    const file = await get('/snapshots/2026-11-05.json');
    assert.equal(file.status, 200);
    const body = await file.json() as { week: string; ledgers?: unknown; tokens: unknown[] };
    assert.equal(body.week, '2026-11-05');
    assert.equal(body.ledgers, undefined);
    assert.ok(body.tokens.length > 0);
    const xrplLine = 'readings captured 2026-11-05T15:01:59.753Z (Nov 5, 2026, 10:01 AM ET) · XRPL ledger ~108133814';
    assert.equal(html.split(xrplLine).length - 1, 2);
    const glance = html.split('<h2>XRPL at a glance</h2>')[1]?.split('<h2>')[0] ?? '';
    assert.match(glance, /readings captured 2026-11-05T15:01:59\.753Z \(Nov 5, 2026, 10:01 AM ET\) · XRPL ledger ~108133814/);
    const es = await (await get('/es/snapshots/2026-11-05')).text();
    assert.match(es, missingLedger('Solana'));
    assert.match(es, /commodity/);
    const esXrpl = es.split('<h2>XRPL</h2>')[1]?.split('<h2>')[0] ?? '';
    assert.match(esXrpl, /lecturas capturadas 2026-11-05T15:01:59\.753Z/);
    assert.match(esXrpl, /libro XRPL ~108133814/);
    const ja = await (await get('/ja/snapshots/2026-11-05')).text();
    assert.match(ja.split('<h2>XRPL</h2>')[1]?.split('<h2>')[0] ?? '', /取得した読取り/);
    assert.match(ja, /XRPL台帳 ~108133814/);
    const ko = await (await get('/ko/snapshots/2026-11-05')).text();
    assert.match(ko.split('<h2>XRPL</h2>')[1]?.split('<h2>')[0] ?? '', /가져온 판독/);
    assert.match(ko, /XRPL 원장 ~108133814/);
    const withLedgers = SNAPSHOTS.find(s => s.ledgers?.solana && s.ledgers?.stellar);
    if (withLedgers) {
      const live = await (await get(`/snapshots/${withLedgers.week}`)).text();
      const solana = live.split('<h2>Solana</h2>')[1]?.split('<h2>Stellar</h2>')[0] ?? '';
      const stellar = live.split('<h2>Stellar</h2>')[1] ?? '';
      const sol = withLedgers.ledgers!.solana!;
      const stel = withLedgers.ledgers!.stellar!;
      assert.match(solana, new RegExp(sol.cursor == null ? 'Solana slot: Not measured' : `Solana slot ~${sol.cursor}`));
      assert.match(solana, new RegExp(`readings captured ${sol.capturedAt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
      assert.match(stellar, new RegExp(stel.cursor == null ? 'Stellar ledger sequence: Not measured' : `Stellar ledger sequence ~${stel.cursor}`));
      assert.match(stellar, new RegExp(`readings captured ${stel.capturedAt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
      assert.equal(solana.includes('111,211'), false);
      const esLive = await (await get(`/es/snapshots/${withLedgers.week}`)).text();
      assert.match(esLive, /ranura de Solana/);
      assert.match(esLive, /secuencia del libro de Stellar/);
      const jaLive = await (await get(`/ja/snapshots/${withLedgers.week}`)).text();
      assert.match(jaLive, /Solanaスロット/);
      assert.match(jaLive, /Stellar台帳番号/);
      const koLive = await (await get(`/ko/snapshots/${withLedgers.week}`)).text();
      assert.match(koLive, /Solana 슬롯/);
      assert.match(koLive, /Stellar 원장 시퀀스/);
    }
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('the monthly report reads a Solana or Stellar section without adding it to XRPL', () => {
  const entry = sample();
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-snap-'));
  const snapshots = path.join(dir, 'snapshots.ts');
  const out = path.join(dir, 'report.json');
  fs.writeFileSync(snapshots, `export const SNAPSHOTS = ${JSON.stringify([entry])};\n`);
  execFileSync(path.join(root, 'node_modules/.bin/tsx'), ['scripts/generate-monthly-report.ts', '2026-12', '--snapshots', snapshots, '--out', out], {
    cwd: root,
    encoding: 'utf8',
  });
  const report = JSON.parse(fs.readFileSync(out, 'utf8')) as { supplies: { tokenId: string; circulating: number | null; ledger: string }[]; notes: string[] };
  const byId = new Map(report.supplies.map(row => [row.tokenId, row]));
  assert.equal(byId.get('meld-gld')?.circulating, 100);
  assert.equal(byId.get('solana-paxg')?.circulating, 111111.11);
  assert.equal(byId.get('stellar-vnxau')?.circulating, 0);
  assert.equal(byId.get('stellar-vnxau')?.ledger, 'Stellar');
  assert.equal(JSON.stringify(report).includes('111211'), false);
  assert.match(report.notes.join(' '), /not added to any other ledger/i);
});
