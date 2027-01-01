import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { app } from '../src/server.ts';
import { archivedIssuerReports, archivedReportBySlug } from '../src/content/issuer-report-archive.ts';
import { reportArchivePage } from '../src/issuer-report-pages.ts';
import { TOKENS } from '../src/config/tokens.ts';
import { ETH_TOKENS } from '../src/ledgers/ethereum.ts';
import { KINESIS_TOKENS } from '../src/ledgers/kinesis.ts';
import { CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import { ISSUER_REPORTS, REGISTRY_ONLY_TOKENS } from '../src/content/attestations.ts';
import { buildMonthlyReport } from '../src/content/report-build.ts';
import { ensureSnapshotFileTypes, insertSnapshotEntry } from '../src/snapshot-build.ts';
import type { WeeklySnapshot } from '../src/content/snapshots.ts';
import { parseKinesisCirculation } from '../src/ledgers/kinesis.ts';

test('every current registry report has an archive page, and older reports stay listed', () => {
  const rows = archivedIssuerReports();
  for (const report of ISSUER_REPORTS) {
    assert.ok(rows.some(row => row.current && row.report.sourcePdfSha256 === report.sourcePdfSha256 && row.report.reserveDate === report.reserveDate), report.issuer);
  }
  assert.ok(archivedReportBySlug('paxos-paxg-2026-10'));
  assert.ok(archivedReportBySlug('kinesis-kau-2026-04'));
  assert.equal(archivedReportBySlug('paxos-paxg-2026-09')?.firstSeenDate, '2026-11-27');
  assert.equal(archivedReportBySlug('paxos-paxg-2026-09')?.report.networkCounts, null);
  const slugs = rows.map(row => row.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test('Kinesis parser uses circulation on the newest record and ignores a missing field', () => {
  const parsed = parseKinesisCirculation({
    history_latest_ledger: 10,
    records: [
      { circulation: '1.5', date: '2026-12-01T00:00:00Z', ledger: 1, mint: '9' },
      { circulation: '2.5', date: '2026-12-09T00:00:00Z', ledger: 2, total_coins: '99' },
    ],
  });
  assert.equal(parsed.supply, 2.5);
  assert.equal(parsed.recordDate, '2026-12-09T00:00:00Z');
  assert.equal(parseKinesisCirculation({ records: [{ total_coins: '4', date: '2026-12-09T00:00:00Z' }] }).supply, null);
});

test('new token pages have no es, ja, or ko route', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    for (const id of ['ethereum-xagm', 'stellar-mintx-copr', 'stellar-unitedcoin-ucr']) {
      for (const lang of ['es', 'ja', 'ko']) {
        const res = await fetch(`http://127.0.0.1:${port}/${lang}/token/${id}`);
        const html = await res.text();
        assert.equal(res.status, 404, `/${lang}/token/${id}`);
        assert.match(html, /noindex/);
        assert.equal(/gold commodity/i.test(html), false);
      }
      const english = await fetch(`http://127.0.0.1:${port}/token/${id}`);
      assert.equal(english.status, 200, id);
    }
    const existing = await fetch(`http://127.0.0.1:${port}/es/token/ethereum-paxg`);
    assert.equal(existing.status, 200);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('archive pages link only token ids that have a token page', () => {
  const pageIds = new Set([
    ...TOKENS.map(token => token.id),
    ...CHAIN_TOKENS.map(token => token.id),
    ...ETH_TOKENS.map(token => token.id),
    ...KINESIS_TOKENS.map(token => token.id),
  ]);
  const registryOnly = new Set(REGISTRY_ONLY_TOKENS.map(row => row.tokenId));
  for (const row of archivedIssuerReports()) {
    const html = reportArchivePage(row.slug)!.body;
    for (const id of row.tokenIds) {
      assert.equal(registryOnly.has(id), false, `${row.slug} lists registry-only id ${id}`);
      assert.equal(pageIds.has(id), true, `${row.slug} lists ${id} with no token page`);
      assert.match(html, new RegExp(`href="/token/${id}"`));
    }
    for (const id of registryOnly) {
      assert.equal(html.includes(`/token/${id}`), false, `${row.slug} links /token/${id}`);
    }
  }
  const xagm = reportArchivePage('matrixdock-xagm-2026-06')!.body;
  assert.match(xagm, /href="\/token\/ethereum-xagm"/);
  assert.equal(xagm.includes('/token/matrixdock-xagm'), false);
});

test('report titles use the token name, including DGLD', () => {
  assert.equal(reportArchivePage('gold-token-sa-dgld-2026-09')!.title, 'DGLD 2026-09 commodity report · ReserveWatch');
  assert.equal(reportArchivePage('matrixdock-xaum-2026-06')!.title, 'XAUm 2026-06 commodity report · ReserveWatch');
  assert.equal(reportArchivePage('matrixdock-xagm-2026-06')!.title, 'XAGm 2026-06 commodity report · ReserveWatch');
  for (const row of archivedIssuerReports()) {
    const title = reportArchivePage(row.slug)!.title;
    assert.ok(title.length <= 60, title);
    assert.match(title, /commodity report/);
    assert.equal(title.includes('TOKEN SA'), false, title);
  }
});

test('monthly report reads Kinesis circulation from the last in-period snapshot that has it', () => {
  const snap = {
    week: '2026-12-24', isoWeek: '2026-W52', capturedAt: '2026-12-24T16:00:00.000Z', ledgerIndex: 1, xrpUsd: 1,
    tokens: [],
    ledgers: { kinesis: { ledger: 'kinesis', capturedAt: '2026-12-24T16:00:00.000Z', tokens: [
      { id: 'kinesis-kau', name: 'Kinesis Gold (KAU)', displayCode: 'KAU', unit: 'gram', supply: 12.5, recordDate: '2026-12-09T00:00:00Z', endpoint: 'https://example.test/kau' },
      { id: 'kinesis-kag', name: 'Kinesis Silver (KAG)', displayCode: 'KAG', unit: 'troy ounce', supply: 0, recordDate: '2026-12-28T00:00:00Z', endpoint: 'https://example.test/kag' },
    ] } },
  } as unknown as WeeklySnapshot;
  const { report, coverage } = buildMonthlyReport({ id: '2026-12', snapshots: [snap], now: new Date('2027-01-01T12:00:00Z') });
  const kau = report.supplies.find(row => row.tokenId === 'kinesis-kau')!;
  const kag = report.supplies.find(row => row.tokenId === 'kinesis-kag')!;
  assert.equal(kau.circulating, 12.5);
  assert.equal(kau.asOf, '2026-12-24');
  assert.match(kau.source, /Weekly Kinesis snapshot 2026-12-24/);
  assert.equal(kag.circulating, 0);
  assert.equal(kag.circulatingIsMeasuredZero, true);
  assert.equal(coverage.find(row => row.ledger === 'Kinesis')!.weeks, 1);
  assert.ok(report.notes.some(note => /Kinesis circulating supply is the circulation figure/.test(note)));
});

test('snapshot writer adds Ethereum and Kinesis types to a live-style header', () => {
  const header = `export interface WeeklyLedgers {\n  xrpl: SnapXrplSection;\n  /** Omitted when that ledger was not part of the week's snapshot. */\n  solana?: SnapChainSection;\n  stellar?: SnapChainSection;\n}\n\nexport const SNAPSHOTS: WeeklySnapshot[] = [\n];\n`;
  const updated = ensureSnapshotFileTypes(header);
  assert.match(updated, /ethereum\?: SnapEthSection/);
  assert.match(updated, /kinesis\?: SnapKinesisSection/);
  assert.match(updated, /export interface SnapEthSection/);
  const again = ensureSnapshotFileTypes(updated);
  assert.equal(again, updated);
  const inserted = insertSnapshotEntry(header, {
    week: '2026-12-31', isoWeek: '2027-W01', capturedAt: '2026-12-31T16:00:00.000Z', ledgerIndex: 1, xrpUsd: 1, tokens: [],
    ledgers: { xrpl: { ledger: 'xrpl', capturedAt: '2026-12-31T16:00:00.000Z', ledgerIndex: 1, xrpUsd: 1, quoteAssets: [], tokens: [] }, ethereum: { ledger: 'ethereum', capturedAt: '2026-12-31T16:00:00.000Z', cursor: 1, cursorKind: 'blockNumber', tokens: [] }, kinesis: { ledger: 'kinesis', capturedAt: '2026-12-31T16:00:00.000Z', tokens: [] } },
  });
  assert.match(inserted, /"week": "2026-12-31"/);
  assert.match(inserted, /ethereum\?: SnapEthSection/);
});
