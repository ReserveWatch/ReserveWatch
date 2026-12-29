import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { CLAIMABLE_PAGE_CAP, CLAIMABLE_PAGE_LIMIT, CIRCLE_USDC, loadStellarMarkets, parseClaimablePage, stableCountersFromTrades, sumCounterVolume } from '../src/ledgers/stellar-markets.ts';
import { GECKO_MAX_ATTEMPTS, GeckoLimiter, loadSolanaVolumes, pickOhlcvPools, retryAfterMs, selectPools, sumOhlcvUsd, USDC_MINT, WSOL_MINT } from '../src/ledgers/gecko-volume.ts';
import { CLAIMABLE_EXPLANATION, measuredToken, rollupLedger, separateLedgers, SOLANA_MAX_POOLS_PER_TOKEN, SOLANA_MIN_POOL_RESERVE_USD, SOLANA_MIN_POOL_VOLUME_24H_USD, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, solanaLedgerFrom, unmeasuredToken, type LedgerMarketActivity, type TokenMarketActivity } from '../src/ledgers/markets.ts';
import { emptySolanaCache, FAIL_TTL_MS, mergeSolanaVolume, nextSolanaCache, readSolanaVolumeSnapshot, shouldRefreshSolana, solanaTokensToFetch, SUCCESS_TTL_MS, writeSolanaVolumeSnapshot, type SolanaVolumeSnapshot } from '../src/ledgers/market-cache.ts';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openApiDocument } from '../src/openapi.ts';
import { llmsTxt } from '../src/seo.ts';
import { app } from '../src/server.ts';

const NOW = new Date('2026-11-28T12:00:00.000Z');
const NOW_SEC = Math.floor(NOW.getTime() / 1000);
const PAXG = 'MintPaxg111';
const XAUT = 'MintXaut222';
const USDT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function poolBody(rows: { pool: string; base: string; quote: string; baseSym: string; quoteSym: string }[]) {
  return {
    data: rows.map(row => ({
      id: `solana_${row.pool}`,
      attributes: { address: row.pool },
      relationships: {
        base_token: { data: { id: `solana_${row.base}`, type: 'token' } },
        quote_token: { data: { id: `solana_${row.quote}`, type: 'token' } },
      },
    })),
    included: rows.flatMap(row => [
      { id: `solana_${row.base}`, type: 'token', attributes: { address: row.base, symbol: row.baseSym } },
      { id: `solana_${row.quote}`, type: 'token', attributes: { address: row.quote, symbol: row.quoteSym } },
    ]),
  };
}

function ohlcv(vols: number[]) {
  return { data: { attributes: { ohlcv_list: vols.map((vol, i) => [NOW_SEC - i * 86400, 1, 1, 1, 1, vol]) } } };
}

test('ohlcv sum keeps the last 7 days and rejects a bad body', () => {
  assert.equal(sumOhlcvUsd(ohlcv([10, 5]), NOW_SEC), 15);
  assert.equal(sumOhlcvUsd({ data: { attributes: { ohlcv_list: [[NOW_SEC - 8 * 86400, 1, 1, 1, 1, 99]] } } }, NOW_SEC), 0);
  assert.equal(sumOhlcvUsd({ data: { attributes: { ohlcv_list: [[NOW_SEC - 7 * 86400 - 3600, 1, 1, 1, 1, 50], [NOW_SEC - 6 * 86400, 1, 1, 1, 1, 4]] } } }, NOW_SEC), 4);
  assert.equal(sumOhlcvUsd({ data: { attributes: { ohlcv_list: [] } } }, NOW_SEC), 0);
  assert.equal(sumOhlcvUsd({}, NOW_SEC), null);
  assert.equal(sumOhlcvUsd({ data: { attributes: { ohlcv_list: [[NOW_SEC, 1, 1, 1, 1, -1]] } } }, NOW_SEC), null);
});

test('pool selection counts USDC, USDT, and SOL and skips gold-versus-gold and fake USDC', () => {
  const body = poolBody([
    { pool: 'PoolUsdc', base: PAXG, quote: USDC_MINT, baseSym: 'PAXG', quoteSym: 'USDC' },
    { pool: 'PoolSol', base: WSOL_MINT, quote: PAXG, baseSym: 'SOL', quoteSym: 'PAXG' },
    { pool: 'PoolGold', base: PAXG, quote: XAUT, baseSym: 'PAXG', quoteSym: 'XAUT' },
    { pool: 'PoolFake', base: PAXG, quote: 'FakeUsdc', baseSym: 'PAXG', quoteSym: 'USDC' },
    { pool: 'PoolUsdt', base: PAXG, quote: USDT, baseSym: 'PAXG', quoteSym: 'USDT' },
  ]);
  const selected = selectPools(body, PAXG, new Set([PAXG, XAUT]));
  assert.deepEqual(selected?.map(row => row.address).sort(), ['PoolSol', 'PoolUsdc', 'PoolUsdt']);
  assert.equal(selectPools({ data: [] }, PAXG, new Set([PAXG]))?.length, 0);
  assert.equal(selectPools({ data: [{ attributes: { address: 'x' } }] }, PAXG, new Set()), null);
  const fromIds = selectPools({
    data: [{
      attributes: { address: 'PoolUsdc' },
      relationships: {
        base_token: { data: { id: `solana_${PAXG}` } },
        quote_token: { data: { id: `solana_${USDC_MINT}` } },
      },
    }, {
      attributes: { address: 'PoolGold' },
      relationships: {
        base_token: { data: { id: `solana_${PAXG}` } },
        quote_token: { data: { id: `solana_${XAUT}` } },
      },
    }],
  }, PAXG, new Set([PAXG, XAUT]));
  assert.deepEqual(fromIds, [{ address: 'PoolUsdc', quote: 'USDC', reserveUsd: null, volume24hUsd: null }]);
});

test('Solana volume sums counted pools, fails soft, and treats no pools as a measured zero', async () => {
  const tokens = [{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }, { id: 'solana-xaut0', address: XAUT, displayCode: 'XAUT0' }];
  const calls: string[] = [];
  const ok = await loadSolanaVolumes(tokens, {
    now: NOW, minIntervalMs: 0,
    fetchImpl: async (url) => {
      calls.push(url);
      if (url.includes(`/tokens/${PAXG}/pools`)) {
        return json(poolBody([
          { pool: 'PoolUsdc', base: PAXG, quote: USDC_MINT, baseSym: 'PAXG', quoteSym: 'USDC' },
          { pool: 'PoolGold', base: PAXG, quote: XAUT, baseSym: 'PAXG', quoteSym: 'XAUT' },
        ]));
      }
      if (url.includes(`/tokens/${XAUT}/pools`)) return json(poolBody([{ pool: 'PoolSol', base: XAUT, quote: WSOL_MINT, baseSym: 'XAUT0', quoteSym: 'SOL' }]));
      if (url.includes('/pools/PoolUsdc/')) return json(ohlcv([100, 40]));
      if (url.includes('/pools/PoolSol/')) return json(ohlcv([7]));
      if (url.includes('PoolGold')) throw new Error('gold pool was counted');
      throw new Error(url);
    },
  });
  assert.equal(ok.byId['solana-paxg'].volumeUsd, 140);
  assert.equal(ok.byId['solana-paxg'].measured, true);
  assert.equal(ok.byId['solana-paxg'].label, '');
  assert.match(ok.byId['solana-paxg'].method, /GeckoTerminal/);
  assert.equal(ok.byId['solana-xaut0'].volumeUsd, 7);
  assert.equal(ok.ledger.ledger, 'solana');
  assert.equal(ok.ledger.usdTotal, 147);
  assert.equal(calls.some(url => url.includes('PoolGold')), false);

  const empty = await loadSolanaVolumes([tokens[0]], {
    now: NOW, minIntervalMs: 0,
    fetchImpl: async () => json({ data: [], included: [] }),
  });
  assert.equal(empty.byId['solana-paxg'].measured, true);
  assert.equal(empty.byId['solana-paxg'].volumeUsd, 0);
  assert.equal(empty.byId['solana-paxg'].label, 'Measured zero');

  const down = await loadSolanaVolumes([tokens[0]], {
    now: NOW, minIntervalMs: 0,
    fetchImpl: async () => { throw new Error('The operation was aborted'); },
  });
  assert.equal(down.byId['solana-paxg'].measured, false);
  assert.equal(down.byId['solana-paxg'].volumeUsd, null);
  assert.equal(down.byId['solana-paxg'].label, 'Not measured');
  assert.equal(down.sourceReachable, false);
  assert.notEqual(down.byId['solana-paxg'].volumeUsd, 0);

  const limited = await loadSolanaVolumes(tokens, {
    now: NOW, minIntervalMs: 0,
    fetchImpl: async () => json({ errors: [] }, 429),
  });
  assert.equal(limited.sourceReachable, false);
  assert.equal(limited.byId['solana-xaut0'].volumeUsd, null);
});

test('trade aggregation and claimable parsers stay strict', () => {
  assert.equal(sumCounterVolume({ _embedded: { records: [{ counter_volume: '2.5' }, { counter_volume: '1' }] } }), 3.5);
  assert.equal(sumCounterVolume({ _embedded: { records: [] } }), 0);
  assert.equal(sumCounterVolume({}), null);
  const found = stableCountersFromTrades({
    _embedded: { records: [
      { counter_asset_code: 'USDT', counter_asset_issuer: 'GISSUER', counter_asset_type: 'credit_alphanum4', ledger_close_time: '2026-11-27T00:00:00Z' },
      { counter_asset_code: 'XLM', counter_asset_type: 'native', ledger_close_time: '2026-11-27T00:00:00Z' },
      { base_asset_code: 'USDC', base_asset_issuer: CIRCLE_USDC.issuer, base_asset_type: 'credit_alphanum4', ledger_close_time: '2026-11-01T00:00:00Z' },
    ] },
  }, NOW.getTime() - 7 * 86400_000);
  assert.deepEqual(found, [{ code: 'USDT', issuer: 'GISSUER' }]);
  const page = parseClaimablePage({ _embedded: { records: [{ amount: '1.25', paging_token: 'c1' }] } });
  assert.equal(page?.amounts[0], 1.25);
  assert.equal(page?.full, false);
  assert.equal(parseClaimablePage({}), null);
});

test('Stellar volume is SDEX-only, 0 issued is labeled, and claimable balances paginate or fail soft', async () => {
  const classic = { id: 'stellar-vnxau', displayCode: 'VNXAU', kind: 'classic' as const, code: 'VNXAU', issuer: 'GISSUER', supply: 12, clawback: true };
  const priced = await loadStellarMarkets([classic], {
    now: NOW, minIntervalMs: 0, horizon: 'https://horizon.test',
    fetchImpl: async (url) => {
      if (url.includes('/trades?')) {
        return json({ _embedded: { records: [{ counter_asset_code: 'USDT', counter_asset_issuer: 'GUSDT', counter_asset_type: 'credit_alphanum4', ledger_close_time: '2026-11-27T00:00:00Z' }] } });
      }
      if (url.includes('counter_asset_code=USDC')) return json({ _embedded: { records: [{ counter_volume: '10' }] } });
      if (url.includes('counter_asset_code=USDT')) return json({ _embedded: { records: [{ counter_volume: '5' }] } });
      if (url.includes('claimable_balances')) return json({ _embedded: { records: [{ amount: '2', paging_token: 'a' }, { amount: '0.5', paging_token: 'b' }] } });
      throw new Error(url);
    },
  });
  assert.equal(priced.byId['stellar-vnxau'].volumeUsd, 15);
  assert.equal(priced.byId['stellar-vnxau'].measured, true);
  assert.match(priced.byId['stellar-vnxau'].method, /Aqua/);
  assert.equal(priced.ledger.usdTotal, 15);
  assert.equal(priced.claimable['stellar-vnxau'].count, 2);
  assert.equal(priced.claimable['stellar-vnxau'].amount, 2.5);
  assert.equal(priced.claimable['stellar-vnxau'].authClawbackEnabled, true);
  assert.match(priced.claimable['stellar-vnxau'].note, /auth_clawback_enabled was enabled/);
  assert.equal(priced.claimable['stellar-vnxau'].explanation, CLAIMABLE_EXPLANATION);

  const calls: string[] = [];
  const zeroIssued = await loadStellarMarkets([{ ...classic, supply: 0, clawback: null }], {
    now: NOW, minIntervalMs: 0, horizon: 'https://horizon.test',
    fetchImpl: async (url) => {
      calls.push(url);
      if (url.includes('trade_aggregations') || url.includes('/trades')) throw new Error('priced a 0 issued asset');
      if (url.includes('claimable_balances')) return json({ _embedded: { records: [] } });
      throw new Error(url);
    },
  });
  assert.equal(zeroIssued.byId['stellar-vnxau'].label, 'No market / 0 issued');
  assert.equal(zeroIssued.byId['stellar-vnxau'].volumeUsd, 0);
  assert.equal(zeroIssued.byId['stellar-vnxau'].measured, true);
  assert.equal(zeroIssued.claimable['stellar-vnxau'].label, 'Measured zero');
  assert.equal('authClawbackEnabled' in zeroIssued.claimable['stellar-vnxau'], false);

  const contract = await loadStellarMarkets([{ id: 'stellar-xaum', displayCode: 'XAUm', kind: 'sep41', supply: 10, clawback: null }], {
    now: NOW, minIntervalMs: 0,
    fetchImpl: async () => { throw new Error('SEP-41 was queried'); },
  });
  assert.equal(contract.byId['stellar-xaum'].measured, false);
  assert.equal(contract.byId['stellar-xaum'].volumeUsd, null);
  assert.match(contract.byId['stellar-xaum'].method, /Aqua AMM volume is not measured/);
  assert.match(contract.claimable['stellar-xaum'].note, /SEP-41/);

  const down = await loadStellarMarkets([classic], {
    now: NOW, minIntervalMs: 0,
    fetchImpl: async () => { throw new Error('timeout'); },
  });
  assert.equal(down.byId['stellar-vnxau'].measured, false);
  assert.equal(down.byId['stellar-vnxau'].volumeUsd, null);
  assert.equal(down.byId['stellar-vnxau'].label, 'Not measured');
  assert.equal(down.claimable['stellar-vnxau'].measured, false);
  assert.equal(down.claimable['stellar-vnxau'].amount, null);
  assert.equal(down.volumeReachable, false);

  const full = { _embedded: { records: Array.from({ length: CLAIMABLE_PAGE_LIMIT }, (_, i) => ({ amount: '1', paging_token: `p${i}` })) } };
  let pages = 0;
  const capped = await loadStellarMarkets([{ ...classic, clawback: false }], {
    now: NOW, minIntervalMs: 0, horizon: 'https://horizon.test',
    fetchImpl: async (url) => {
      if (url.includes('/trades')) return json({ _embedded: { records: [] } });
      if (url.includes('trade_aggregations')) return json({ _embedded: { records: [] } });
      if (url.includes('claimable_balances')) { pages += 1; return json(full); }
      throw new Error(url);
    },
  });
  assert.equal(pages, CLAIMABLE_PAGE_CAP);
  assert.equal(capped.claimable['stellar-vnxau'].measured, false);
  assert.equal(capped.claimable['stellar-vnxau'].amount, null);
  assert.match(capped.claimable['stellar-vnxau'].note, /page cap/);
  assert.equal(capped.claimable['stellar-vnxau'].authClawbackEnabled, false);
});

test('ledger totals are not added across chains', () => {
  const row = (ledger: TokenMarketActivity['ledger'], volumeUsd: number): TokenMarketActivity => ({
    tokenId: ledger, ledger, windowDays: 7, volumeUsd, measured: true, method: 'm', source: 's', asOf: NOW.toISOString(), label: '', note: '',
  });
  assert.throws(() => rollupLedger('solana', [row('stellar', 5)], 'm', 's', null), /mix ledgers/);
  const ledgers: LedgerMarketActivity[] = [
    { ledger: 'xrpl', windowDays: 7, usdTotal: 10, measured: true, method: 'xrpl', source: 'xrplmeta-exchanges', asOf: NOW.toISOString(), label: '', tokensMeasured: 1, tokensUnknown: 0 },
    rollupLedger('solana', [row('solana', 3)], 'sol', 'geckoterminal', NOW.toISOString()),
    rollupLedger('stellar', [row('stellar', 4)], 'st', 'horizon-trade-aggregations', NOW.toISOString()),
  ];
  const separate = separateLedgers(ledgers);
  assert.deepEqual(separate.map(item => item.ledger), ['xrpl', 'solana', 'stellar']);
  assert.equal(separate.length, 3);
  assert.equal(JSON.stringify(separate).includes('"ledger":"all"'), false);
  assert.equal(separate.some(item => item.usdTotal === 17), false);
});

test('pages, API, OpenAPI, MCP, and llms keep volume and claimable balances per ledger', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string, init?: RequestInit) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, init);
    return { status: res.status, html: await res.text() };
  };
  try {
    const home = await get('/');
    const title = home.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.equal(title, 'ReserveWatch · Tokenized commodity reserve health');
    assert.ok(title.length <= 60);
    assert.match(title, /commodity/);
    assert.match(home.html, /property="og:title" content="ReserveWatch · Tokenized commodity reserve health"/);
    assert.match(home.html, /name="twitter:title" content="ReserveWatch · Tokenized commodity reserve health"/);
    const homeBoard = home.html.indexOf('class="board"');
    const homeEscrow = home.html.indexOf('id="token-escrow"');
    const homeClaim = home.html.indexOf('id="claimable-balances"');
    const homeNews = home.html.indexOf('aria-label="Latest news"');
    assert.ok(homeBoard > home.html.indexOf('class="lede"'));
    const homeAbove = home.html.slice(0, homeBoard);
    assert.equal(homeAbove.includes('class="asof"'), false);
    assert.equal(homeAbove.includes('Loading first snapshot'), false);
    const homeAsof = home.html.indexOf('class="asof"');
    if (homeAsof !== -1) assert.ok(homeAsof > homeBoard);
    assert.equal(homeAbove.includes('id="token-escrow"'), false);
    assert.equal(homeAbove.includes('Claimable balances'), false);
    assert.ok(homeNews > homeBoard && homeEscrow > homeNews && homeClaim > homeEscrow);
    assert.ok(home.html.lastIndexOf('Other classes are explained under Commodities') < homeEscrow);
    assert.ok(home.html.indexOf('</main>') > homeClaim);
    assert.match(home.html, /Trust line locking \(XLS-85\)/);
    assert.match(home.html, /Claimable balances \(Stellar\)/);
    assert.match(home.html, /Claimable balances are Stellar&#39;s built-in way to lock tokens for a named recipient, optionally with time conditions/);

    const solana = await get('/ledger/solana');
    const stellar = await get('/ledger/stellar');
    const all = await get('/ledger/all');
    assert.equal(solana.html.includes('id="token-escrow"'), false);
    assert.equal(solana.html.includes('Trust line locking'), false);
    assert.equal(solana.html.includes('Claimable balances'), false);
    assert.match(solana.html, /Market activity · Solana/);
    assert.match(solana.html, /GeckoTerminal daily USD OHLCV/);
    assert.match(solana.html, /top 3 pools per token/);
    assert.match(solana.html, /\$1,000/);
    assert.match(solana.html, /\$100/);
    assert.match(solana.html, /gold-versus-gold/);
    assert.match(solana.html, /7-day volume not measured|Rolling 7-day volume/);
    assert.equal((solana.html.match(/data-volume-scope="ledger"/g) ?? []).length, 1);
    assert.match(stellar.html, /Horizon SDEX trade aggregations/);
    assert.match(stellar.html, /Claimable balances \(Stellar\)/);
    assert.match(stellar.html, /Claimable balances are Stellar&#39;s built-in way to lock tokens for a named recipient, optionally with time conditions/);
    assert.equal(stellar.html.includes('id="token-escrow"'), false);
    assert.equal(stellar.html.includes('escrow readiness'), false);
    assert.ok(stellar.html.indexOf('id="claimable-balances"') > stellar.html.indexOf('aria-label="Latest news"'));
    assert.ok(stellar.html.lastIndexOf('Other classes are explained under Commodities') < stellar.html.indexOf('id="claimable-balances"'));
    assert.ok(stellar.html.indexOf('</main>') > stellar.html.indexOf('id="claimable-balances"'));
    const allBoard = all.html.indexOf('class="board"');
    assert.equal(all.html.slice(0, allBoard).includes('id="token-escrow"'), false);
    assert.ok(all.html.indexOf('id="token-escrow"') > all.html.indexOf('aria-label="Latest news"'));
    assert.ok(all.html.indexOf('id="claimable-balances"') > all.html.indexOf('id="token-escrow"'));
    assert.ok(all.html.lastIndexOf('Other classes are explained under Commodities') < all.html.indexOf('id="token-escrow"'));
    assert.ok(all.html.indexOf('</main>') > all.html.indexOf('id="claimable-balances"'));
    assert.match(all.html, /These figures are not added together/);
    assert.equal((all.html.match(/data-volume-scope="ledger"/g) ?? []).length, 4);
    for (const ledger of ['xrpl', 'solana', 'stellar', 'ethereum']) assert.match(all.html, new RegExp(`data-ledger="${ledger}"`));
    assert.match(all.html, /href="\/token\/ethereum-paxg"/);
    assert.match(all.html, /href="\/token\/ethereum-xaut"/);
    assert.match(all.html, /7-day volume: Not measured/);
    assert.equal(all.html.includes('data-ledger="combined"'), false);

    const pax = await get('/token/solana-paxg');
    assert.equal(/Trust line locking \(XLS-85\)/.test(pax.html), false);
    assert.equal(pax.html.includes('Claimable balances'), false);
    assert.match(pax.html, /7-day volume not measured|7-day volume/);
    const vnx = await get('/token/stellar-vnxau');
    assert.match(vnx.html, /id="claimable-balances"/);
    assert.match(vnx.html, /Claimable balances are Stellar&#39;s built-in way/);
    assert.equal(/Trust line locking \(XLS-85\)/.test(vnx.html), false);

    const apiAll = JSON.parse((await get('/api/tokens?ledger=all')).html) as { usdTotal?: unknown; marketActivity: Record<string, { ledger: string; usdTotal: number | null; source: string; method: string; asOf: string | null; measured: boolean }> };
    assert.equal(apiAll.usdTotal, undefined);
    assert.deepEqual(Object.keys(apiAll.marketActivity).sort(), ['ethereum', 'solana', 'stellar', 'xrpl']);
    assert.equal(apiAll.marketActivity.ethereum.measured, false);
    assert.equal(apiAll.marketActivity.ethereum.usdTotal, null);
    assert.equal(apiAll.marketActivity.ethereum.label, 'Not measured');
    assert.equal((apiAll.marketActivity as { usdTotal?: unknown }).usdTotal, undefined);
    assert.equal(apiAll.marketActivity.solana.ledger, 'solana');
    assert.equal(apiAll.marketActivity.solana.source, 'geckoterminal');
    assert.ok(apiAll.marketActivity.solana.usdTotal === null || Number.isFinite(apiAll.marketActivity.solana.usdTotal));
    assert.equal(apiAll.marketActivity.solana.measured, apiAll.marketActivity.solana.usdTotal !== null);
    assert.match(apiAll.marketActivity.solana.method, /GeckoTerminal/);
    assert.equal(apiAll.marketActivity.stellar.source, 'horizon-trade-aggregations');
    assert.match(apiAll.marketActivity.stellar.method, /Aqua/);
    assert.equal(apiAll.marketActivity.xrpl.ledger, 'xrpl');

    const one = JSON.parse((await get('/api/tokens/solana-paxg')).html) as { marketActivity: { volumeUsd: number | null; source: string }; claimableBalances?: unknown };
    assert.ok(one.marketActivity.volumeUsd === null || Number.isFinite(one.marketActivity.volumeUsd));
    assert.equal(one.marketActivity.source, 'geckoterminal');
    assert.equal(one.claimableBalances, undefined);
    const stellarToken = JSON.parse((await get('/api/tokens/stellar-vnxau')).html) as { marketActivity: { label: string }; claimableBalances: { explanation: string; measured: boolean; authClawbackEnabled?: boolean } };
    assert.equal(stellarToken.marketActivity.label, 'Not measured');
    assert.equal(stellarToken.claimableBalances.explanation, CLAIMABLE_EXPLANATION);
    assert.equal(stellarToken.claimableBalances.measured, false);
    assert.equal(stellarToken.claimableBalances.authClawbackEnabled, undefined);

    const spec = JSON.stringify(openApiDocument());
    assert.match(spec, /marketActivity/);
    assert.match(spec, /claimableBalances/);
    assert.match(spec, /not added together/);

    const llms = llmsTxt();
    assert.match(llms, /GeckoTerminal/);
    assert.match(llms, /No market \/ 0 issued/);
    assert.match(llms, /get_stellar_claimable_balances/);
    assert.match(llms, /not added into one cross-chain total/);
    assert.match(llms, /Claimable balances are Stellar's built-in way/);

    const rpc = await get('/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_token_reading', arguments: { tokenId: 'solana-paxg' } } }),
    });
    const reading = JSON.parse(rpc.html) as { result: { structuredContent: { data: { marketActivity: { source: string; volumeUsd: number | null; measured: boolean } } } } };
    assert.equal(reading.result.structuredContent.data.marketActivity.source, 'geckoterminal');
    const mcpVolume = reading.result.structuredContent.data.marketActivity.volumeUsd;
    assert.ok(mcpVolume === null || Number.isFinite(mcpVolume));
    assert.equal(reading.result.structuredContent.data.marketActivity.measured, mcpVolume !== null);
    const claims = await get('/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'get_stellar_claimable_balances', arguments: {} } }),
    });
    const claimBody = JSON.parse(claims.html) as { result: { structuredContent: { canonicalUrl: string; data: { explanation: string; entries: { tokenId: string }[] } } } };
    assert.match(claimBody.result.structuredContent.canonicalUrl, /\/ledger\/stellar$/);
    assert.equal(claimBody.result.structuredContent.data.explanation, CLAIMABLE_EXPLANATION);
    assert.ok(claimBody.result.structuredContent.data.entries.some(entry => entry.tokenId === 'stellar-vnxau'));
    assert.ok(claimBody.result.structuredContent.data.entries.some(entry => entry.tokenId === 'stellar-xaum'));
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('Retry-After accepts seconds and an HTTP date', () => {
  const now = Date.parse('2026-11-28T12:00:00.000Z');
  assert.equal(retryAfterMs('7', now), 7000);
  assert.equal(retryAfterMs('  1.5 ', now), 1500);
  assert.equal(retryAfterMs('0', now), 0);
  assert.equal(retryAfterMs(null, now), null);
  assert.equal(retryAfterMs('nope', now), null);
  assert.equal(retryAfterMs(new Date(now + 12_000).toUTCString(), now), 12_000);
  assert.equal(retryAfterMs(new Date(now - 5_000).toUTCString(), now), 0);
});

test('the Solana method sentence names the top-3 pool cap and the liquidity threshold', () => {
  assert.match(SOLANA_VOLUME_METHOD, new RegExp(`top ${SOLANA_MAX_POOLS_PER_TOKEN} pools`));
  assert.match(SOLANA_VOLUME_METHOD, new RegExp(`\\$${SOLANA_MIN_POOL_RESERVE_USD.toLocaleString('en-US')}`));
  assert.match(SOLANA_VOLUME_METHOD, new RegExp(`\\$${SOLANA_MIN_POOL_VOLUME_24H_USD.toLocaleString('en-US')}`));
  assert.match(SOLANA_VOLUME_METHOD, /GeckoTerminal daily USD OHLCV/);
  assert.equal(SOLANA_VOLUME_METHOD.split('.').length, 2);
});

function sizedPool(pool: string, base: string, quote: string, reserve: number | null, h24: number | null) {
  return {
    id: `solana_${pool}`,
    attributes: {
      address: pool,
      ...(reserve == null ? {} : { reserve_in_usd: String(reserve) }),
      ...(h24 == null ? {} : { volume_usd: { h24: String(h24) } }),
    },
    relationships: {
      base_token: { data: { id: `solana_${base}`, type: 'token' } },
      quote_token: { data: { id: `solana_${quote}`, type: 'token' } },
    },
  };
}

test('pools under the liquidity threshold are a measured zero and do not request OHLCV', async () => {
  const calls: string[] = [];
  const result = await loadSolanaVolumes([{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }], {
    now: NOW, minIntervalMs: 0, sleep: async () => {},
    fetchImpl: async (url) => {
      calls.push(url);
      if (url.includes('/pools?')) return json({ data: [sizedPool('Dust', PAXG, USDC_MINT, 10, 1)] });
      throw new Error(url);
    },
  });
  assert.equal(calls.length, 1);
  assert.equal(result.byId['solana-paxg'].measured, true);
  assert.equal(result.byId['solana-paxg'].volumeUsd, 0);
  assert.equal(result.byId['solana-paxg'].label, 'Measured zero');
  assert.match(result.byId['solana-paxg'].note, /liquidity threshold/);
  assert.equal(result.ledger.usdTotal, 0);
});

test('OHLCV uses one pool list and only the top 3 pools above the threshold', async () => {
  const rows = [
    sizedPool('Big', PAXG, USDC_MINT, 50_000, 10_000),
    sizedPool('Gold', XAUT, PAXG, 80_000, 90_000),
    sizedPool('Dust', PAXG, USDC_MINT, 10, 1),
    sizedPool('Mid', PAXG, USDT, 4_000, 50),
    sizedPool('Vol', PAXG, WSOL_MINT, 100, 5_000),
    sizedPool('Low', PAXG, USDC_MINT, 1_500, 0),
    sizedPool('TinyVol', PAXG, USDT, 0, 99),
    ...Array.from({ length: 14 }, (_, i) => sizedPool(`Pad${i}`, PAXG, USDC_MINT, 1, 1)),
  ];
  const selected = selectPools({ data: rows }, PAXG, new Set([PAXG, XAUT]));
  assert.ok(selected);
  assert.equal(selected.some(pool => pool.address === 'Gold'), false);
  assert.equal(selected.find(pool => pool.address === 'Big')?.reserveUsd, 50_000);
  const picked = pickOhlcvPools(selected);
  assert.deepEqual(picked.map(pool => pool.address), ['Big', 'Vol', 'Mid']);
  const calls: string[] = [];
  const result = await loadSolanaVolumes([{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }], {
    now: NOW, minIntervalMs: 0, sleep: async () => {},
    fetchImpl: async (url) => {
      calls.push(url);
      if (url.includes('/pools?')) return json({ data: rows });
      if (url.includes('/ohlcv/')) return json(ohlcv([10]));
      throw new Error(url);
    },
  });
  assert.equal(calls.filter(url => url.includes('/pools?')).length, 1);
  assert.equal(calls.some(url => url.includes('page=2')), false);
  const ohlcvCalls = calls.filter(url => url.includes('/ohlcv/'));
  assert.deepEqual(ohlcvCalls.map(url => url.match(/pools\/([^/]+)\//)?.[1]), ['Big', 'Vol', 'Mid']);
  assert.equal(result.byId['solana-paxg'].volumeUsd, 30);
  assert.equal(result.ledger.usdTotal, 30);
});

test('GeckoTerminal calls are serialized and wait at least 2.5s', async () => {
  let nowMs = 1_000_000;
  const waits: number[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const tokens = [{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }, { id: 'solana-xaut0', address: XAUT, displayCode: 'XAUT0' }];
  const result = await loadSolanaVolumes(tokens, {
    now: NOW, minIntervalMs: 2500, clock: () => nowMs,
    sleep: async (ms) => { waits.push(ms); nowMs += ms; },
    fetchImpl: async (url) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      inFlight -= 1;
      if (url.includes(`/tokens/${PAXG}/pools`)) return json(poolBody([{ pool: 'PoolUsdc', base: PAXG, quote: USDC_MINT, baseSym: 'PAXG', quoteSym: 'USDC' }]));
      if (url.includes(`/tokens/${XAUT}/pools`)) return json(poolBody([{ pool: 'PoolSol', base: XAUT, quote: WSOL_MINT, baseSym: 'XAUT0', quoteSym: 'SOL' }]));
      if (url.includes('/pools/PoolUsdc/')) return json(ohlcv([100]));
      if (url.includes('/pools/PoolSol/')) return json(ohlcv([7]));
      throw new Error(url);
    },
  });
  assert.equal(maxInFlight, 1);
  assert.deepEqual(waits, [2500, 2500, 2500]);
  assert.equal(result.ledger.usdTotal, 107);
});

test('a shared limiter serializes overlapping Solana reads', async () => {
  let nowMs = 0;
  let inFlight = 0;
  let maxInFlight = 0;
  const waits: number[] = [];
  const limiter = new GeckoLimiter(2500, async (ms) => { waits.push(ms); nowMs += ms; }, () => nowMs);
  const fetchImpl = async (url: string) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await Promise.resolve();
    inFlight -= 1;
    if (url.includes('/pools?')) return json({ data: [], included: [] });
    throw new Error(url);
  };
  await Promise.all([
    loadSolanaVolumes([{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }], { now: NOW, limiter, fetchImpl }),
    loadSolanaVolumes([{ id: 'solana-xaut0', address: XAUT, displayCode: 'XAUT0' }], { now: NOW, limiter, fetchImpl }),
  ]);
  assert.equal(maxInFlight, 1);
  assert.deepEqual(waits, [2500]);
});

test('Retry-After 0 backs off instead of retrying immediately', async () => {
  let nowMs = 0;
  const waits: number[] = [];
  let tries = 0;
  const result = await loadSolanaVolumes([{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }], {
    now: NOW, minIntervalMs: 2500, maxAttempts: 3, clock: () => nowMs,
    sleep: async (ms) => { waits.push(ms); nowMs += ms; },
    fetchImpl: async () => {
      tries += 1;
      if (tries < 3) return new Response('', { status: 429, headers: { 'retry-after': '0' } });
      return json({ data: [], included: [] });
    },
  });
  assert.deepEqual(waits, [5000, 10000]);
  assert.equal(tries, 3);
  assert.equal(result.byId['solana-paxg'].measured, true);
  assert.equal(result.byId['solana-paxg'].volumeUsd, 0);
});

test('a 429 waits for Retry-After, then finishes the token', async () => {
  let nowMs = 5_000_000;
  const waits: number[] = [];
  let pools = 0;
  const result = await loadSolanaVolumes([{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }], {
    now: NOW, minIntervalMs: 2500, clock: () => nowMs,
    sleep: async (ms) => { waits.push(ms); nowMs += ms; },
    fetchImpl: async (url) => {
      if (url.includes('/pools?')) {
        pools += 1;
        if (pools === 1) return new Response('', { status: 429, headers: { 'retry-after': '7' } });
        return json(poolBody([{ pool: 'PoolUsdc', base: PAXG, quote: USDC_MINT, baseSym: 'PAXG', quoteSym: 'USDC' }]));
      }
      if (url.includes('/ohlcv/')) return json(ohlcv([40, 10]));
      throw new Error(url);
    },
  });
  assert.equal(pools, 2);
  assert.ok(waits.includes(7000));
  assert.equal(result.byId['solana-paxg'].volumeUsd, 50);
  assert.equal(result.ledger.usdTotal, 50);
});

test('a 429 that persists keeps tokens already measured and does not sum them into the ledger total', async () => {
  let nowMs = 0;
  const waits: number[] = [];
  let xautTries = 0;
  const tokens = [{ id: 'solana-paxg', address: PAXG, displayCode: 'PAXG' }, { id: 'solana-xaut0', address: XAUT, displayCode: 'XAUT0' }];
  const result = await loadSolanaVolumes(tokens, {
    now: NOW, minIntervalMs: 2500, clock: () => nowMs,
    sleep: async (ms) => { waits.push(ms); nowMs += ms; },
    fetchImpl: async (url) => {
      if (url.includes(`/tokens/${XAUT}/`)) {
        xautTries += 1;
        return new Response('', { status: 429 });
      }
      if (url.includes(`/tokens/${PAXG}/pools`)) return json(poolBody([{ pool: 'PoolUsdc', base: PAXG, quote: USDC_MINT, baseSym: 'PAXG', quoteSym: 'USDC' }]));
      if (url.includes('/pools/PoolUsdc/')) return json(ohlcv([80]));
      throw new Error(url);
    },
  });
  assert.equal(xautTries, GECKO_MAX_ATTEMPTS);
  assert.equal(result.byId['solana-paxg'].volumeUsd, 80);
  assert.equal(result.byId['solana-paxg'].measured, true);
  assert.equal(result.byId['solana-xaut0'].measured, false);
  assert.equal(result.byId['solana-xaut0'].volumeUsd, null);
  assert.equal(result.ledger.usdTotal, null);
  assert.equal(result.ledger.measured, false);
  assert.equal(result.ledger.label, 'Partial: 1 of 2 tokens measured');
  assert.equal(result.sourceReachable, false);
  assert.ok(waits.includes(5000));
  assert.ok(waits.includes(10000));
});

test('partial Solana progress keeps the last good token and withholds the ledger total', () => {
  const tokens = [{ id: 'solana-paxg' }, { id: 'solana-xaut0' }];
  const pax = measuredToken('solana-paxg', 'solana', 140, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, NOW.toISOString(), '', 'counted');
  const xaut = measuredToken('solana-xaut0', 'solana', 7, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, new Date(NOW.getTime() + 1000).toISOString(), '', 'counted');
  const missed = unmeasuredToken('solana-xaut0', 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'rate limit');
  const blank = solanaLedgerFrom([], null);
  const first = nextSolanaCache(emptySolanaCache(), tokens, {
    sourceReachable: false, byId: { 'solana-paxg': pax, 'solana-xaut0': missed }, ledger: blank,
  }, NOW.getTime());
  assert.equal(first.value?.byId['solana-paxg'].volumeUsd, 140);
  assert.equal(first.value?.byId['solana-xaut0'].measured, false);
  assert.equal(first.value?.ledger.usdTotal, null);
  assert.equal(first.value?.ledger.label, 'Partial: 1 of 2 tokens measured');
  assert.equal(first.failAt, NOW.getTime());
  assert.equal(shouldRefreshSolana(first, tokens, NOW.getTime() + 1000, false), false);
  assert.equal(shouldRefreshSolana(first, tokens, NOW.getTime() + FAIL_TTL_MS + 1, false), true);
  assert.deepEqual(solanaTokensToFetch(tokens, first, NOW.getTime() + FAIL_TTL_MS + 1, false).map(token => token.id), ['solana-xaut0']);

  const doneAt = NOW.getTime() + FAIL_TTL_MS + 1;
  const second = nextSolanaCache(first, tokens, {
    sourceReachable: false, byId: { 'solana-xaut0': xaut }, ledger: blank,
  }, doneAt);
  assert.equal(second.value?.byId['solana-paxg'].volumeUsd, 140);
  assert.equal(second.value?.ledger.usdTotal, 147);
  assert.equal(second.value?.ledger.label, '');
  assert.equal(second.failAt, 0);
  assert.equal(second.at, doneAt);
  assert.equal(shouldRefreshSolana(second, tokens, doneAt + 1000, false), false);
  assert.equal(shouldRefreshSolana(second, tokens, doneAt + SUCCESS_TTL_MS, false), true);

  const kept = nextSolanaCache(second, tokens, {
    sourceReachable: false,
    byId: { 'solana-paxg': unmeasuredToken('solana-paxg', 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'rate limit') },
    ledger: blank,
  }, doneAt + 5_000);
  assert.equal(kept.value?.byId['solana-paxg'].volumeUsd, 140);
  assert.equal(kept.value?.byId['solana-paxg'].asOf, pax.asOf);
  assert.equal(kept.value?.ledger.usdTotal, 147);
  assert.equal(kept.at, second.at);
  assert.equal(kept.failAt, doneAt + 5_000);
});

test('a partial Solana snapshot round-trips without turning it into a total', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-solana-'));
  try {
    const tokens = [{ id: 'solana-paxg' }, { id: 'solana-xaut0' }];
    const merged = mergeSolanaVolume(tokens, null, {
      sourceReachable: false,
      byId: {
        'solana-paxg': measuredToken('solana-paxg', 'solana', 140, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, NOW.toISOString(), '', 'counted'),
      },
      ledger: solanaLedgerFrom([], null),
    }, NOW.toISOString());
    const snapshot: SolanaVolumeSnapshot = { at: 0, failAt: NOW.getTime(), value: merged };
    writeSolanaVolumeSnapshot(dir, snapshot);
    const read = readSolanaVolumeSnapshot(dir);
    assert.equal(read?.value.byId['solana-paxg'].volumeUsd, 140);
    assert.equal(read?.value.byId['solana-xaut0'].measured, false);
    assert.equal(read?.value.ledger.usdTotal, null);
    assert.equal(read?.value.ledger.label, 'Partial: 1 of 2 tokens measured');
    assert.equal(read?.failAt, NOW.getTime());
    assert.equal(readSolanaVolumeSnapshot(path.join(dir, 'missing')), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
