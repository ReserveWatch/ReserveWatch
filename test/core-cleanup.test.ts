// Core cleanup: homepage summary, dynamic hub dates, attestations order, comparison columns.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { CLASS_PAGES } from '../src/content/commodities.ts';
import { homeSummaryHtml, homeSummaryRows, impliedMarketCap } from '../src/content/home-summary.ts';
import { ISSUER_TERMS, ISSUER_TERMS_CHECKED, issuerTermsTableHtml } from '../src/content/issuer-terms.ts';
import { compareTableHtml, COMPARE_BANNED } from '../src/content/compare-paxg-xaut.ts';
import { presentAttestation, presentAttestations } from '../src/content/attestations.ts';
import { attestationsOverviewHtml, COVERAGE_DATE_GAP_NOTE } from '../src/evidence.ts';
import { TRANSLATED_PATHS, hasLocaleRoute } from '../src/i18n/locales.ts';
import { TOKENS } from '../src/config/tokens.ts';
import { CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import { ETH_TOKENS } from '../src/ledgers/ethereum.ts';
import { app } from '../src/server.ts';

const BANNED = /\b(best|cheapest|lowest|grade [a-f]|score|verified seal|safe|unsafe)\b/i;

async function withServer(fn: (get: (path: string) => Promise<{ status: number; html: string }>) => Promise<void>) {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    const get = async (path: string) => {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      return { status: res.status, html: await res.text() };
    };
    await fn(get);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

test('homepage summary is one row per token and ledger, never a cross-ledger sum, and missing metrics are Not measured', () => {
  const html = homeSummaryHtml({ snap: null, chainReadings: [], ethReadings: [], goldSpotUsd: null, silverSpotUsd: null });
  const rows = homeSummaryRows({ snap: null, chainReadings: [], ethReadings: [], goldSpotUsd: null, silverSpotUsd: null });
  const keys = rows.map(row => row.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(rows.some(row => row.key === 'ethereum-paxg' && row.ledger === 'Ethereum'));
  assert.ok(rows.some(row => row.key === 'solana-paxg' && row.ledger === 'Solana'));
  assert.ok(rows.some(row => row.key === 'ethereum-xaut' && row.ledger === 'Ethereum'));
  assert.ok(rows.some(row => row.key === 'solana-xaut0' && row.ledger === 'Solana'));
  assert.ok(rows.some(row => row.key === 'kinesis-kau'));
  assert.ok(rows.some(row => row.key === 'kinesis-kag'));
  assert.ok(rows.some(row => row.key === 'solana-xaum'));
  assert.ok(rows.some(row => row.key === 'stellar-xaum'));
  for (const token of TOKENS) assert.ok(rows.some(row => row.key === token.id && row.ledger === 'XRPL'), token.id);
  for (const token of CHAIN_TOKENS.filter(item => item.ledger === 'stellar')) {
    assert.ok(rows.some(row => row.key === token.id && row.ledger === 'Stellar'), token.id);
  }
  assert.match(html, /Bureau Veritas/);
  assert.match(html, /Not measured/);
  assert.equal(html.includes('$0'), false);
  assert.equal(impliedMarketCap(0, 1, 4000), 'Measured zero');
  assert.equal(/combined|cross-ledger total|sum of supplies/i.test(html), false);
  assert.equal(impliedMarketCap(null, 31.1, 4000), 'Not measured');
  assert.equal(impliedMarketCap(10, 31.1034768, null), 'Not measured');
  const paxEth = rows.findIndex(row => row.key === 'ethereum-paxg');
  const xrpl = rows.findIndex(row => row.ledger === 'XRPL');
  assert.ok(paxEth >= 0 && xrpl > paxEth);
});

test('homepage leads with the cross-ledger summary and keeps Commodity in the title', async () => {
  await withServer(async get => {
    const home = await get('/');
    assert.ok(home.status === 200 || home.status === 503);
    const title = home.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.match(title, /commodity/i);
    assert.ok(title.length <= 60, title);
    const summaryAt = home.html.indexOf('Cross-ledger commodity summary');
    const boardAt = home.html.indexOf('id="xrpl-readings"');
    const diamondAt = home.html.indexOf('href="/token/ctrl-alt-dia-ad-col1"');
    assert.ok(summaryAt >= 0, 'summary missing');
    assert.ok(boardAt > summaryAt, 'XRPL board should sit below the summary');
    if (diamondAt >= 0) assert.ok(diamondAt > summaryAt, 'diamond cards should sit below the summary');
    assert.match(home.html, /PAXG/);
    assert.match(home.html, /XAUT/);
    assert.match(home.html, /Kinesis Gold \(KAU\)/);
    assert.match(home.html, /Kinesis Silver \(KAG\)/);
    assert.match(home.html, /XAUm/);
    assert.match(home.html, /never added across ledgers/);
    for (const path of ['/es', '/ja', '/ko', '/es/gold', '/ja/silver', '/ko/diamonds', '/es/attestations']) {
      const page = await get(path);
      assert.ok(page.status === 200 || page.status === 503, `${path} ${page.status}`);
    }
    assert.equal((await get('/genius-act')).status, 404);
    assert.equal((await get('/es/genius-act')).status, 404);
  });
});

test('gold, silver, and diamond hubs use cross-ledger H1s, a dynamic date, and honest Kinesis labels', async () => {
  assert.equal(CLASS_PAGES.find(page => page.slug === 'gold')!.h1, 'Tokenized gold');
  assert.equal(CLASS_PAGES.find(page => page.slug === 'silver')!.h1, 'Tokenized silver');
  assert.equal(CLASS_PAGES.find(page => page.slug === 'diamonds')!.h1, 'Tokenized diamonds');
  await withServer(async get => {
    for (const path of ['/gold', '/silver', '/diamonds']) {
      const page = await get(path);
      const h1 = page.html.match(/<h1>([^<]*)<\/h1>/)?.[1] ?? '';
      assert.equal(h1.includes('on the XRP Ledger'), false, path);
      assert.match(page.html, /XRP Ledger/);
      assert.equal(page.html.includes('Last updated November 22, 2026'), false, path);
      assert.match(page.html, /Last updated [A-Z][a-z]+ \d{1,2}, 2026/);
      const title = page.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
      assert.match(title, /commodity/i, path);
      assert.ok(title.length <= 60, `${path} ${title}`);
    }
    const gold = await get('/gold');
    assert.match(gold.html, /<h1>Tokenized gold<\/h1>/);
    assert.match(gold.html, /Kinesis KAU/);
    assert.match(gold.html, /Bureau Veritas/);
    assert.match(gold.html, /does not read the Kinesis ledger/);
    assert.match(gold.html, /Redemption minimum/);
    assert.match(gold.html, /Redemption fee/);
    assert.match(gold.html, /Custody \/ vault location/);
    const silver = await get('/silver');
    assert.match(silver.html, /<h1>Tokenized silver<\/h1>/);
    assert.match(silver.html, /Kinesis KAG/);
    assert.match(silver.html, /Bureau Veritas/);
    const diamonds = await get('/diamonds');
    assert.match(diamonds.html, /<h1>Tokenized diamonds<\/h1>/);
  });
});

test('attestations put published reports first, fold unpublished rows, and date-stamp coverage ratios', () => {
  const asOf = '2026-12-26';
  const views = presentAttestations(asOf, id => id === 'solana-dgld'
    ? { supply: 812.3, asOf: '2026-12-26T12:00:00.000Z' }
    : id === 'solana-vnxau'
      ? { supply: 8982.4, asOf: '2026-12-26T12:00:00.000Z' }
      : null);
  const html = attestationsOverviewHtml(views, 'en');
  const publishedAt = html.search(/Within issuer|Dated report on file|Overdue per issuer/);
  const unpublishedFold = html.indexOf('id="unpublished-reports"');
  const firstUnpublished = html.indexOf('Not published / none found');
  assert.ok(publishedAt >= 0);
  assert.ok(unpublishedFold > publishedAt);
  assert.ok(firstUnpublished > unpublishedFold);
  assert.match(html, /<details class="fold" id="unpublished-reports">/);
  const dgld = presentAttestation('solana-dgld', asOf, () => ({ supply: 812.3, asOf: '2026-12-26T12:00:00.000Z' }));
  if (dgld.coverage.status === 'MEASURED' && dgld.coverage.reportCoversPct != null) {
    assert.match(html, new RegExp(`${dgld.coverage.reportCoversPct.toFixed(2)}%`));
    assert.match(html, /Report as of 2026-09-28/);
    assert.match(html, /Live supply read 2026-12-26/);
    assert.match(html, /not a solvency finding/);
    assert.match(html, /Supply read 2026-12-26 vs\. report as of 2026-09-28/);
  }
  assert.match(COVERAGE_DATE_GAP_NOTE, /not a solvency finding/);
});

test('gold comparison columns quote issuer-stated terms with source and checked date, and stay ungraded', async () => {
  const table = issuerTermsTableHtml('gold');
  for (const id of ['paxg', 'xaut', 'kau', 'xaum', 'dgld', 'vnxau']) {
    const row = ISSUER_TERMS.find(item => item.id === id)!;
    assert.ok(row.redemptionMinimum);
    assert.ok(row.custody);
    assert.equal(row.checkedDate, ISSUER_TERMS_CHECKED);
    assert.match(row.sourceUrl, /^https:\/\//);
    assert.match(table, new RegExp(row.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(table, /Not published/);
  assert.match(issuerTermsTableHtml('silver'), /KAG/);
  assert.equal(BANNED.test(table), false, table);
  const compare = compareTableHtml('2026-12-26');
  assert.match(compare, /Redemption minimum/);
  assert.match(compare, /Redemption fee/);
  assert.match(compare, /Custody \/ vault location/);
  assert.match(compare, /430 PAXG/);
  assert.match(compare, /430 XAU/);
  assert.equal(COMPARE_BANNED.test(compare), false);
  await withServer(async get => {
    const gold = await get('/gold');
    const vs = await get('/compare/paxg-vs-xaut');
    const attest = await get('/attestations');
    assert.match(gold.html, /Checked 2026-12-26/);
    assert.match(vs.html, /Redemption minimum/);
    assert.match(vs.html, /https:\/\/www\.paxos\.com\/terms-and-conditions\/pax-gold-terms-conditions/);
    assert.match(vs.html, /https:\/\/gold\.tether\.to\/faq/);
    assert.match(attest.html, /id="unpublished-reports"/);
    const publishedAt = attest.html.search(/Within issuer|Dated report on file|Overdue per issuer/);
    const foldAt = attest.html.indexOf('id="unpublished-reports"');
    assert.ok(publishedAt >= 0 && foldAt > publishedAt);
  });
});

test('existing locale routes stay live and no new translated genius-act route is added', () => {
  assert.deepEqual([...TRANSLATED_PATHS], ['/', '/attestations', '/compare/paxg-vs-xaut', '/learn/attestation-vs-audit-vs-proof-of-reserves']);
  assert.equal(hasLocaleRoute('/genius-act'), false);
  for (const path of ['/', '/gold', '/silver', '/diamonds', '/attestations', '/compare/paxg-vs-xaut']) {
    assert.equal(hasLocaleRoute(path), true, path);
  }
  for (const token of ETH_TOKENS) assert.ok(token.id);
});
