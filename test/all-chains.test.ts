import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { TOKENS } from '../src/config/tokens.ts';
import { buildMonthlyReport } from '../src/content/report-build.ts';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { supplyTablesHtml } from '../src/content/reports.ts';
import type { WeeklySnapshot } from '../src/content/snapshots.ts';
import { ETH_TOKENS } from '../src/ledgers/ethereum.ts';
import { CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const CTX = { lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' };
const NEW = ['solana-commodity-token-supply', 'ethereum-commodity-token-supply'] as const;
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;

function snap(week: string, extra: Partial<WeeklySnapshot> = {}): WeeklySnapshot {
  const first = TOKENS[0];
  return {
    week, isoWeek: '2026-W50', capturedAt: `${week}T16:00:00.000Z`, ledgerIndex: 1, xrpUsd: 1,
    tokens: [{ id: first.id, name: first.name, displayCode: first.displayCode, circulating: 5 }] as unknown as WeeklySnapshot['tokens'],
    ...extra,
  };
}

test('monthly report generator lists every tracked chain, with Ethereum Not measured by default', () => {
  const { report, coverage } = buildMonthlyReport({ id: '2026-12', snapshots: [snap('2026-12-03')], now: new Date('2027-01-01T12:00:00Z') });
  assert.equal(report.supplies.length, TOKENS.length + CHAIN_TOKENS.length + ETH_TOKENS.length + 2);
  const ledgers = [...new Set(report.supplies.map(r => r.ledger))];
  assert.deepEqual(ledgers, ['XRPL', 'Solana', 'Stellar', 'Ethereum', 'Kinesis']);
  for (const token of ETH_TOKENS) {
    const row = report.supplies.find(r => r.tokenId === token.id)!;
    assert.equal(row.ledger, 'Ethereum');
    assert.equal(row.circulating, null);
    assert.equal(row.asOf, null);
    assert.match(row.source, /^Not measured/);
  }
  assert.equal(coverage.find(c => c.ledger === 'Ethereum')!.weeks, 0);
  assert.ok(report.notes.some(n => /Ethereum circulating supply is Not measured/.test(n)));
  assert.equal(report.periodEnd, '2026-12-31');
  assert.equal(report.generatedAt, '2027-01-01T12:00:00.000Z');
  assert.equal(JSON.stringify(report).includes('"circulating":0,'), false);
});

test('Ethereum rows use a snapshot section or a dated read, never a sum, and keep a measured zero', () => {
  const [paxg, xaut] = ETH_TOKENS;
  const withSection = snap('2026-12-24', { ledgers: { xrpl: {} as never, ethereum: { capturedAt: '2026-12-24T16:00:00Z', tokens: [{ id: paxg.id, supply: 120.5 }, { id: xaut.id, supply: 0 }] } } as never });
  const fromSnap = buildMonthlyReport({ id: '2026-12', snapshots: [withSection] }).report;
  const p = fromSnap.supplies.find(r => r.tokenId === paxg.id)!;
  const x = fromSnap.supplies.find(r => r.tokenId === xaut.id)!;
  assert.equal(p.circulating, 120.5);
  assert.equal(p.asOf, '2026-12-24');
  assert.equal(x.circulating, 0);
  assert.equal(x.circulatingIsMeasuredZero, true);

  const read = buildMonthlyReport({
    id: '2026-12', snapshots: [snap('2026-12-03')],
    ethereumReadings: [{ id: paxg.id, supply: 99, blockNumber: 12345, readAt: '2027-01-01T12:00:00Z' }, { id: xaut.id, supply: null, readAt: '2027-01-01T12:00:00Z' }],
  }).report;
  const rp = read.supplies.find(r => r.tokenId === paxg.id)!;
  assert.equal(rp.circulating, 99);
  assert.equal(rp.asOf, '2027-01-01');
  assert.match(rp.source, /block 12345/);
  assert.match(rp.source, /when this report was generated/);
  assert.equal(read.supplies.find(r => r.tokenId === xaut.id)!.circulating, null);
  assert.ok(read.notes.some(n => /read from public Ethereum JSON-RPC when this report was generated/.test(n)));
  assert.equal(read.supplies.some(r => /total|sum/i.test(r.name)), false);
});

test('report tables keep one table per chain and never add across chains', () => {
  const { report } = buildMonthlyReport({ id: '2026-12', snapshots: [snap('2026-12-03')] });
  const html = supplyTablesHtml(report);
  for (const ledger of ['XRPL', 'Solana', 'Stellar', 'Ethereum', 'Kinesis']) assert.match(html, new RegExp(`<h3>${ledger}</h3>`));
  assert.match(html, /They are not added to other ledgers/);
});

test('new Solana and Ethereum guides are dated, titled, sourced, and free of grades and advice', () => {
  for (const slug of NEW) {
    const g = LEARN_GUIDES.find(x => x.slug === slug);
    assert.ok(g, slug);
    assert.match(g!.title, /commodity/i);
    assert.ok(g!.title.length <= 60, `${slug} title ${g!.title.length}`);
    assert.ok(g!.description.length > 0 && g!.description.length <= 155, `${slug} description ${g!.description.length}`);
    const html = g!.body(CTX);
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.equal(GRADE_WORDS.test(text), false, slug);
    assert.equal(/Peak Academic|OnchainAccord/i.test(text), false, slug);
    assert.equal(/vault was verified|reserves were verified|audit was verified|collateralized/i.test(text), false, slug);
    assert.match(text, /not investment advice/i);
    assert.match(text, /not added to/i);
    const faq = g!.faq?.(CTX) ?? [];
    assert.ok(faq.length >= 4 && faq.length <= 6, `${slug} faq ${faq.length}`);
  }
  const sol = LEARN_GUIDES.find(g => g.slug === NEW[0])!.body(CTX);
  for (const href of ['https://solana.com/docs/tokens/basics/create-mint', 'https://solana.com/docs/rpc/http/gettokensupply', 'https://solana.com/docs/tokens/extensions/permanent-delegate', 'https://solana.com/docs/tokens/extensions/pausable', '/ledger/solana', '/token/solana-paxg', '/learn/ethereum-commodity-token-supply']) assert.ok(sol.includes(href), href);
  const eth = LEARN_GUIDES.find(g => g.slug === NEW[1])!.body(CTX);
  for (const href of ['https://eips.ethereum.org/EIPS/eip-20', 'https://eips.ethereum.org/EIPS/eip-1967', '/ledger/ethereum', '/token/ethereum-paxg', '/token/ethereum-xaut', '/learn/solana-commodity-token-supply']) assert.ok(eth.includes(href), href);
});

test('peg vs spot and the glossary are chain-neutral, and XRPL guides stay XRPL', () => {
  const peg = LEARN_GUIDES.find(g => g.slug === 'peg-vs-spot')!;
  assert.match(peg.title, /commodity/i);
  assert.equal(/XRPL/.test(peg.title), false);
  const pegHtml = peg.body(CTX);
  for (const word of ['Solana', 'Stellar', 'Ethereum', 'Not measured']) assert.ok(pegHtml.includes(word), word);
  const glossary = LEARN_GUIDES.find(g => g.slug === 'glossary')!;
  const glossHtml = glossary.body(CTX);
  for (const id of ['mint-authority', 'freeze-authority', 'token-2022', 'stellar-issuer-flags', 'erc20-total-supply']) assert.ok(glossHtml.includes(`id="${id}"`), id);
  assert.equal(glossary.faq!(CTX).length, (glossHtml.match(/<dt id=/g) ?? []).length);
  for (const slug of ['xrpl-lending-loans-collateral', 'xrpl-freeze-clawback-escrow', 'xrpl-lending-vault-glossary']) {
    assert.ok(LEARN_GUIDES.find(g => g.slug === slug)!.title.includes('XRPL'), slug);
  }
  assert.equal(/collateralized/i.test(pegHtml + glossHtml), false);
});

test('sitemap, llms.txt, learn index, and locale pages include the new guides', async () => {
  const xml = sitemapXml('2026-12-08', '2026-11-22');
  const llms = llmsTxt();
  for (const slug of NEW) {
    const lastmod = slug === 'solana-commodity-token-supply' ? '2026-12-23' : '2026-12-08';
    assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com/learn/${slug}</loc><lastmod>${lastmod}</lastmod>`));
    assert.ok(llms.includes(`/learn/${slug}`), slug);
  }
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, text: await res.text() };
  };
  try {
    const index = await get('/learn');
    for (const slug of NEW) assert.ok(index.text.includes(`/learn/${slug}`), slug);
    for (const slug of NEW) {
      const page = await get(`/learn/${slug}`);
      assert.equal(page.status, 200, slug);
      assert.match(page.text, /application\/ld\+json/);
      for (const locale of ['es', 'ja', 'ko']) {
        const loc = await get(`/${locale}/learn/${slug}`);
        assert.equal(loc.status, 200, `${locale} ${slug}`);
        assert.ok(loc.text.includes(`/learn/${slug}`), `${locale} ${slug}`);
        const idx = await get(`/${locale}/learn`);
        assert.ok(idx.text.includes(`/${locale}/learn/${slug}`), `${locale} index ${slug}`);
      }
    }
    const reports = await get('/reports/2026-11');
    assert.equal(reports.status, 200);
    assert.equal((await get('/reports/2026-12')).status, 200);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
