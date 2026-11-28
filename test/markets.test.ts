import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { CLAIMABLE_PAGE_CAP, CLAIMABLE_PAGE_LIMIT, CIRCLE_USDC, loadStellarMarkets, parseClaimablePage, stableCountersFromTrades, sumCounterVolume } from '../src/ledgers/stellar-markets.ts';
import { loadSolanaVolumes, selectPools, sumOhlcvUsd, USDC_MINT, WSOL_MINT } from '../src/ledgers/gecko-volume.ts';
import { CLAIMABLE_EXPLANATION, rollupLedger, separateLedgers, type LedgerMarketActivity, type TokenMarketActivity } from '../src/ledgers/markets.ts';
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
  assert.deepEqual(fromIds, [{ address: 'PoolUsdc', quote: 'USDC' }]);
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
    assert.ok(home.html.indexOf('id="token-escrow"') < home.html.indexOf('class="board"'));
    assert.match(home.html, /Trust line locking \(XLS-85\)/);

    const solana = await get('/ledger/solana');
    const stellar = await get('/ledger/stellar');
    const all = await get('/ledger/all');
    assert.equal(solana.html.includes('id="token-escrow"'), false);
    assert.equal(solana.html.includes('Trust line locking'), false);
    assert.equal(solana.html.includes('Claimable balances'), false);
    assert.match(solana.html, /Market activity · Solana/);
    assert.match(solana.html, /GeckoTerminal daily USD OHLCV/);
    assert.match(solana.html, /7-day volume not measured/);
    assert.equal((solana.html.match(/data-volume-scope="ledger"/g) ?? []).length, 1);
    assert.match(stellar.html, /Horizon SDEX trade aggregations/);
    assert.match(stellar.html, /Claimable balances \(Stellar\)/);
    assert.match(stellar.html, /Claimable balances are Stellar&#39;s built-in way to lock tokens for a named recipient, optionally with time conditions/);
    assert.equal(stellar.html.includes('id="token-escrow"'), false);
    assert.equal(stellar.html.includes('escrow readiness'), false);
    assert.ok(all.html.indexOf('id="token-escrow"') < all.html.indexOf('class="board"'));
    assert.match(all.html, /These figures are not added together/);
    assert.equal((all.html.match(/data-volume-scope="ledger"/g) ?? []).length, 3);
    for (const ledger of ['xrpl', 'solana', 'stellar']) assert.match(all.html, new RegExp(`data-ledger="${ledger}"`));
    assert.equal(all.html.includes('data-ledger="combined"'), false);

    const pax = await get('/token/solana-paxg');
    assert.equal(/Trust line locking \(XLS-85\)/.test(pax.html), false);
    assert.equal(pax.html.includes('Claimable balances'), false);
    assert.match(pax.html, /7-day volume not measured/);
    const vnx = await get('/token/stellar-vnxau');
    assert.match(vnx.html, /id="claimable-balances"/);
    assert.match(vnx.html, /Claimable balances are Stellar&#39;s built-in way/);
    assert.equal(/Trust line locking \(XLS-85\)/.test(vnx.html), false);

    const apiAll = JSON.parse((await get('/api/tokens?ledger=all')).html) as { usdTotal?: unknown; marketActivity: Record<string, { ledger: string; usdTotal: number | null; source: string; method: string; asOf: string | null; measured: boolean }> };
    assert.equal(apiAll.usdTotal, undefined);
    assert.deepEqual(Object.keys(apiAll.marketActivity).sort(), ['solana', 'stellar', 'xrpl']);
    assert.equal((apiAll.marketActivity as { usdTotal?: unknown }).usdTotal, undefined);
    assert.equal(apiAll.marketActivity.solana.ledger, 'solana');
    assert.equal(apiAll.marketActivity.solana.source, 'geckoterminal');
    assert.equal(apiAll.marketActivity.solana.usdTotal, null);
    assert.equal(apiAll.marketActivity.solana.measured, false);
    assert.match(apiAll.marketActivity.solana.method, /GeckoTerminal/);
    assert.equal(apiAll.marketActivity.stellar.source, 'horizon-trade-aggregations');
    assert.match(apiAll.marketActivity.stellar.method, /Aqua/);
    assert.equal(apiAll.marketActivity.xrpl.ledger, 'xrpl');

    const one = JSON.parse((await get('/api/tokens/solana-paxg')).html) as { marketActivity: { volumeUsd: number | null; source: string }; claimableBalances?: unknown };
    assert.equal(one.marketActivity.volumeUsd, null);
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
    assert.equal(reading.result.structuredContent.data.marketActivity.volumeUsd, null);
    assert.equal(reading.result.structuredContent.data.marketActivity.measured, false);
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
