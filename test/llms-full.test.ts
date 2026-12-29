import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { TOKENS } from '../src/config/tokens.ts';
import type { LedgerMarketActivity } from '../src/ledgers/markets.ts';
import { CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import { dollarReading, llmsFullTxt, type LlmsFullInput } from '../src/llms-full.ts';
import { llmsTxt, robotsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';
import type { IndustryActivity } from '../src/volume.ts';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function baseInput(over: Partial<LlmsFullInput> = {}): LlmsFullInput {
  return {
    updatedAt: '2026-11-30T00:00:00.000Z',
    xrplTokens: [],
    chainReadings: [],
    rlusdLock: null,
    xrplMarket: null,
    pages: [],
    ...over,
  };
}

test('a missing dollar reading is Not measured and never $0', () => {
  assert.equal(dollarReading(false, null), 'Not measured');
  assert.equal(dollarReading(false, 0), 'Not measured');
  assert.equal(dollarReading(true, null), 'Not measured');
  assert.equal(dollarReading(true, 0), 'Measured zero');
  const text = llmsFullTxt(baseInput());
  assert.equal(text.includes('$0'), false);
  assert.match(text, /Not measured/);
  assert.match(text, /Claimable balances \(Stellar\)/);
  assert.match(text, /XLS-85/);
  assert.match(text, /not added together/);
  assert.equal(/combined cross-chain total\s*[:=]\s*\$/i.test(text), false);
  for (const ledger of ['XRPL', 'Solana', 'Stellar']) assert.match(text, new RegExp(ledger));
  for (const token of [...TOKENS, ...CHAIN_TOKENS]) assert.match(text, new RegExp(`Id: ${token.id}`));
});

test('per-ledger 7-day volume is not summed into a cross-chain total', () => {
  const xrpl: IndustryActivity = {
    windowDays: 7, asOf: '2026-11-30T00:00:00Z', source: 'xrplmeta-exchanges', method: 'xrpl method',
    usdTotal: 10, priorUsdTotal: null, changePct: null, direction: 'unknown',
    tokensPriced: 1, tokensUnpriced: 0, tokensUnknown: 0, changeCovered: 0, changeExcluded: 0,
    complete: true, trend: [], historyNote: '',
  };
  const solana: LedgerMarketActivity = {
    ledger: 'solana', windowDays: 7, usdTotal: 20, measured: true, method: 'solana method',
    source: 'geckoterminal', asOf: '2026-11-30T00:00:00Z', label: '', tokensMeasured: 5, tokensUnknown: 0,
  };
  const stellar: LedgerMarketActivity = {
    ledger: 'stellar', windowDays: 7, usdTotal: 30, measured: true, method: 'stellar method',
    source: 'horizon-trade-aggregations', asOf: '2026-11-30T00:00:00Z', label: '', tokensMeasured: 2, tokensUnknown: 0,
  };
  const text = llmsFullTxt(baseInput({ xrplMarket: xrpl, solanaLedger: solana, stellarLedger: stellar }));
  const volume = text.split('## 7-day volume by ledger')[1]?.split('## XLS-85')[0] ?? '';
  assert.match(volume, /\$10\.00/);
  assert.match(volume, /\$20\.00/);
  assert.match(volume, /\$30\.00/);
  assert.equal(volume.includes('$60'), false);
  assert.match(volume, /not added together/);
  assert.equal(/combined cross-chain total\s*[:=]\s*\$/i.test(text), false);
});

test('GET /llms-full.txt is text/plain and names every ledger and token', async () => {
  assert.match(llmsTxt(), /\/llms-full\.txt/);
  assert.match(robotsTxt(), /llms-full\.txt/);
  assert.match(sitemapXml('2026-11-30', '2026-11-22'), /<loc>https:\/\/thereservewatch\.com\/llms-full\.txt<\/loc>/);

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/llms-full.txt`);
    assert.equal(res.status, 200);
    const type = res.headers.get('content-type') ?? '';
    assert.match(type, /text\/plain/);
    assert.match(type, /charset=utf-8/i);
    assert.match(res.headers.get('cache-control') ?? '', /public, max-age=3600/);
    const text = await res.text();
    for (const ledger of ['XRPL', 'Solana', 'Stellar']) assert.match(text, new RegExp(ledger));
    for (const token of TOKENS) {
      assert.match(text, new RegExp(`Id: ${token.id}`));
      assert.match(text, new RegExp(escapeRe(token.name)));
      assert.match(text, new RegExp(escapeRe(token.issuer)));
    }
    for (const token of CHAIN_TOKENS) {
      assert.match(text, new RegExp(`Id: ${token.id}\\nLedger: ${token.ledger === 'solana' ? 'Solana' : 'Stellar'}`));
      assert.match(text, new RegExp(escapeRe(token.address)));
    }
    assert.match(text, /Claimable balances \(Stellar\)/);
    assert.match(text, /XLS-85/);
    assert.match(text, /\/openapi\.json/);
    assert.match(text, /\/mcp/);
    assert.match(text, /What is ReserveWatch\?/);
    assert.match(text, /How readings are labeled/);
    assert.match(text, /not added together/);
    assert.equal(/combined cross-chain total\s*[:=]\s*\$/i.test(text), false);
    assert.equal(/\$0(?!\.\d)/.test(text), false);
    assert.equal(text.toLowerCase().includes('peak academic coaching'), false);
    assert.equal(text.toLowerCase().includes('onchainaccord'), false);
    assert.equal(/vault was verified|reserves were verified|audit was verified/i.test(text), false);

    const summary = await (await fetch(`http://127.0.0.1:${port}/llms.txt`)).text();
    assert.match(summary, /\/llms-full\.txt/);
    const robots = await (await fetch(`http://127.0.0.1:${port}/robots.txt`)).text();
    assert.match(robots, /llms-full\.txt/);
    const xml = await (await fetch(`http://127.0.0.1:${port}/sitemap.xml`)).text();
    assert.match(xml, /\/llms-full\.txt/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
