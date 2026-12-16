import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { bridgeLockAmount, bridgeLockHtml } from '../src/bridge-lock.ts';
import { TOKENS } from '../src/config/tokens.ts';
import { ethTokenPage } from '../src/ethereum-pages.ts';
import { ethTokenById, readErc20Balance, resetEthereumMemoryForTests, type EthFetch } from '../src/ledgers/ethereum.ts';
import { llmsFullTxt } from '../src/llms-full.ts';
import { classify } from '../src/presentation.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';
import type { Severity } from '../src/monitor.ts';

const ISSUER = 'rfmS3zqrQrka8wVyhXifEeyTwe8AMz2Yhw';
const CURRENCY = '5041584700000000000000000000000000000000';
const LOCK = '0x8dbd24ef49af488060c91c754806faee42922f8e';
const PAXG = '0x45804880De22913dAFE09f4980848ECE6EcbAf78';

test('Axelar PAXG is the tracked XRPL issuer, with a separate Ethereum lock', () => {
  const token = TOKENS.find(item => item.id === 'axelar-paxg');
  assert.ok(token);
  assert.equal(token.issuer, ISSUER);
  assert.equal(token.currency, CURRENCY);
  assert.equal(token.displayCode, 'PAXG');
  assert.equal(token.metal, 'XAU');
  assert.equal(token.bridged, true);
  assert.equal(token.knownStatus, 'active');
  assert.equal(token.label, undefined);
  assert.equal(token.ethereumLock?.holder, LOCK);
  assert.equal(token.ethereumLock?.token, PAXG);
  assert.match(token.notes.join(' '), /not added to the XRPL supply/);
  assert.match(token.notes.join(' '), /not affiliated with Paxos, Axelar, Ripple/);
  assert.equal(/verified seal|safe|unsafe|\bscore\b/i.test(token.notes.join(' ')), false);
  const sameCode = TOKENS.filter(item => item.currency === CURRENCY);
  assert.deepEqual(sameCode.map(item => item.id), ['axelar-paxg']);
});

test('a missing Ethereum lock is Not measured, and a measured zero stays zero', () => {
  assert.equal(bridgeLockAmount(null, 'PAXG'), 'Not measured');
  assert.equal(bridgeLockAmount(Number.NaN, 'PAXG'), 'Not measured');
  assert.equal(bridgeLockAmount(0, 'PAXG'), '0 PAXG');
  const html = bridgeLockHtml({ balance: null, holder: LOCK, token: PAXG, code: 'PAXG', sourceUrl: 'https://docs.axelar.dev/its/how-it-works/concepts' });
  assert.match(html, /Not measured/);
  assert.match(html, /not added to the XRPL supply/);
  assert.match(html, new RegExp(LOCK));
  assert.equal(html.includes('$0'), false);
  assert.equal(html.includes('3.9'), false);
  const shown = bridgeLockHtml({ balance: 3.9, holder: LOCK, token: PAXG, code: 'PAXG', sourceUrl: 'https://docs.axelar.dev/its/how-it-works/concepts' });
  assert.match(shown, /3\.9 PAXG/);
  assert.equal(shown.includes('7.8'), false);
});

test('the bridged label is a note, not a grade', () => {
  const view = classify({
    status: 'ok' as Severity,
    ledgerRead: 'ok',
    domainVerified: true,
    flags: { noFreeze: true },
    peg: { referenceUsd: null, deviationPct: null, reliable: false },
    liquidityUsd: 0,
    quoteAssets: [],
    hasPool: false,
    spotUnsupported: false,
    frozenLines: 0,
    frozenBalance: 0,
    circulating: 1,
    transferFeePct: 0,
    topHolderPct: null,
    bridged: true,
  });
  const bridged = view.categories.controls.items.find(item => item.code === 'bridged');
  assert.ok(bridged);
  assert.equal(bridged.label, 'Bridged');
  assert.equal(bridged.tone, 'feature');
  assert.match(bridged.detail, /not added to a balance on another ledger/);
});

test('an unread ERC-20 balance is null, not zero', async () => {
  resetEthereumMemoryForTests();
  const fetchImpl: EthFetch = async () => { throw new Error('down'); };
  const balance = await readErc20Balance(PAXG, LOCK, { fetchImpl, env: { ETHEREUM_RPC_URL: 'https://example.test' } });
  assert.equal(balance, null);
});

test('sitemap, llms files, gold, and locale pages list the bridged XRPL token', async () => {
  const xml = sitemapXml('2026-12-16', '2026-11-22');
  assert.match(xml, /<loc>https:\/\/thereservewatch\.com\/token\/axelar-paxg<\/loc>/);
  const llms = llmsTxt();
  assert.match(llms, /\/token\/axelar-paxg/);
  assert.match(llms, /not added to the XRPL supply/);
  const full = llmsFullTxt({ updatedAt: '2026-12-16T00:00:00.000Z', xrplTokens: [], chainReadings: [], rlusdLock: null, xrplMarket: null, pages: [] });
  assert.match(full, /axelar-paxg/);
  assert.match(full, new RegExp(ISSUER));
  assert.match(full, /Ethereum lock \(separate reading, not added to the XRPL supply\): Not measured/);
  const eth = ethTokenPage(ethTokenById('ethereum-paxg')!);
  assert.match(eth.body, /Axelar token manager/);
  assert.match(eth.body, /Not measured/);
  assert.match(eth.body, /not added to any other network/);
  assert.match(eth.body, /\/token\/axelar-paxg/);

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, text: await res.text() };
  };
  try {
    const gold = await get('/gold');
    assert.equal(gold.status, 200);
    assert.match(gold.text, /href="\/token\/axelar-paxg"/);
    assert.match(gold.text, /bridged representation/);
    const page = await get('/token/axelar-paxg');
    assert.ok(page.status === 200 || page.status === 503);
    assert.match(page.text, /<title>PAXG gold commodity token on XRPL · ReserveWatch<\/title>/);
    assert.ok(page.text.match(/<title>[^<]*<\/title>/)![0].length <= 60 + '<title></title>'.length);
    assert.match(page.text, /commodity/);
    for (const [path, phrase] of [['/es/token/axelar-paxg', 'materias primas'], ['/ja/token/axelar-paxg', 'コモディティ'], ['/ko/token/axelar-paxg', '원자재']] as const) {
      const locale = await get(path);
      assert.ok(locale.status === 200 || locale.status === 503, path);
      assert.match(locale.text, new RegExp(phrase));
      const title = locale.text.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
      assert.ok(title.length > 0 && title.length <= 60, `${path} ${title.length}: ${title}`);
    }
    const esGold = await get('/es/gold');
    const jaGold = await get('/ja/gold');
    const koGold = await get('/ko/gold');
    assert.match(esGold.text, /representación puente de Axelar/);
    assert.match(jaGold.text, /ブリッジ/);
    assert.match(jaGold.text, /コモディティ|金/);
    assert.match(koGold.text, /브리지/);
    assert.match(koGold.text, /원자재|금/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
