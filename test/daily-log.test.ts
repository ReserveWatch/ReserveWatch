import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  classDailyTrendSection, dailyFromChain, dailyFromEth, dailyFromXrpl, dailyHistory, dailyHistoryPayload,
  dailyTrendSection, deltaLabel, deltasFor, loadDailyLog, recordDailyLog, seriesKey, shiftUtcDay,
  type DailyReading,
} from '../src/daily-log.ts';

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rw-daily-'));
}

function row(over: Partial<DailyReading> = {}): DailyReading {
  return {
    day: '2026-11-01',
    at: '2026-11-01T12:00:00.000Z',
    ledger: 'xrpl',
    tokenId: 'meld-gld',
    supply: 100,
    supplyOz: 100,
    holders: 4,
    liquidityUsd: 20_000,
    flags: { freeze: false, clawback: true },
    attestation: { reserveDate: '2026-10-30', reportSignedDate: '2026-11-02', independentFirm: 'Example firm', registryCheckedDate: '2026-12-08' },
    ...over,
  };
}

test('daily history persists one reading per UTC date and stays idempotent', () => {
  const dir = tmp();
  const first = recordDailyLog([row({ supply: 100, holders: 4 })], { dir, now: '2026-11-01T12:00:00.000Z' });
  const second = recordDailyLog([row({ at: '2026-11-01T18:00:00.000Z', supply: 101, holders: 5 })], { dir, now: '2026-11-01T18:00:00.000Z' });
  assert.equal(first.recorded, 1);
  assert.equal(second.recorded, 1);
  const stored = loadDailyLog(dir);
  const series = stored.tokens[seriesKey('xrpl', 'meld-gld')];
  assert.equal(series.length, 1);
  assert.equal(series[0].supply, 101);
  assert.equal(series[0].holders, 5);
  assert.equal(series[0].day, '2026-11-01');
  assert.equal(fs.existsSync(path.join(dir, 'daily-history.json')), true);
});

test('the same token on two ledgers is stored and differenced separately', () => {
  const dir = tmp();
  recordDailyLog([
    row({ ledger: 'ethereum', tokenId: 'ethereum-paxg', supply: 200, at: '2026-11-01T12:00:00.000Z' }),
    row({ ledger: 'solana', tokenId: 'solana-paxg', supply: 50, at: '2026-11-01T12:00:00.000Z' }),
  ], { dir, now: '2026-11-01T12:00:00.000Z' });
  recordDailyLog([
    row({ ledger: 'ethereum', tokenId: 'ethereum-paxg', supply: 210, at: '2026-11-02T12:00:00.000Z' }),
    row({ ledger: 'solana', tokenId: 'solana-paxg', supply: 40, at: '2026-11-02T12:00:00.000Z' }),
  ], { dir, now: '2026-11-02T12:00:00.000Z' });
  const eth = dailyHistory('ethereum-paxg', 'ethereum', dir)!;
  const sol = dailyHistory('solana-paxg', 'solana', dir)!;
  assert.equal(eth.deltas.h24.change, 10);
  assert.equal(sol.deltas.h24.change, -10);
  assert.equal(eth.days.at(-1)?.supply, 210);
  assert.equal(sol.days.at(-1)?.supply, 40);
  const payload = dailyHistoryPayload(dir);
  assert.equal(payload.tokens.length, 2);
  assert.equal(payload.tokens.some(item => item.days.some(day => day.supply === 250)), false);
  const html = classDailyTrendSection([
    { id: 'ethereum-paxg', name: 'PAX Gold (PAXG)', ledger: 'ethereum' },
    { id: 'solana-paxg', name: 'PAX Gold (PAXG)', ledger: 'solana' },
  ], 'en', dir);
  assert.match(html, /\+10/);
  assert.match(html, /-10/);
  assert.equal(html.includes('250'), false);
  assert.match(html, /Ethereum/);
  assert.match(html, /Solana/);
});

test('24h, 7d, and 30d deltas need the matching prior UTC day and never invent a figure', () => {
  const days: DailyReading[] = [];
  for (let i = 0; i <= 30; i++) {
    const day = shiftUtcDay('2026-11-01', i);
    days.push(row({ day, at: `${day}T12:00:00.000Z`, supply: 100 + i }));
  }
  const full = deltasFor(days);
  assert.equal(full.h24.status, 'measured');
  assert.equal(full.h24.change, 1);
  assert.equal(full.d7.status, 'measured');
  assert.equal(full.d7.change, 7);
  assert.equal(full.d30.status, 'measured');
  assert.equal(full.d30.change, 30);

  const one = deltasFor([row()]);
  assert.equal(one.h24.status, 'collecting');
  assert.equal(one.h24.change, null);
  assert.equal(deltaLabel(one.h24), 'Collecting history');
  assert.equal(one.d7.status, 'collecting');
  assert.equal(one.d30.status, 'collecting');

  const two = deltasFor([
    row({ day: '2026-11-01', at: '2026-11-01T12:00:00.000Z', supply: 100 }),
    row({ day: '2026-11-02', at: '2026-11-02T12:00:00.000Z', supply: 104 }),
  ]);
  assert.equal(two.h24.status, 'measured');
  assert.equal(two.h24.change, 4);
  assert.equal(two.d7.status, 'collecting');
  assert.equal(deltaLabel(two.d7), 'Collecting history');
  assert.equal(two.d30.status, 'collecting');

  const gap = deltasFor([
    row({ day: '2026-11-01', at: '2026-11-01T12:00:00.000Z', supply: 100 }),
    row({ day: '2026-11-03', at: '2026-11-03T12:00:00.000Z', supply: 108 }),
  ]);
  assert.equal(gap.h24.status, 'not-measured');
  assert.equal(gap.h24.change, null);
  assert.equal(deltaLabel(gap.h24), 'Not measured');

  const missingSupply = deltasFor([
    row({ day: '2026-11-01', at: '2026-11-01T12:00:00.000Z', supply: 100 }),
    row({ day: '2026-11-02', at: '2026-11-02T12:00:00.000Z', supply: null }),
  ]);
  assert.equal(missingSupply.h24.status, 'not-measured');
  assert.equal(missingSupply.h24.change, null);
  assert.equal(deltaLabel(missingSupply.h24).includes('$0'), false);
});

test('a missing or corrupt daily file does not throw and a later write still records', () => {
  const dir = tmp();
  assert.deepEqual(loadDailyLog(dir).tokens, {});
  fs.writeFileSync(path.join(dir, 'daily-history.json'), '{');
  assert.deepEqual(loadDailyLog(dir).tokens, {});
  const html = dailyTrendSection('meld-gld', 'xrpl', 'en', dir);
  assert.match(html, /Collecting history/);
  assert.equal(html.includes('$0'), false);
  const blocked = path.join(dir, 'blocked');
  fs.writeFileSync(blocked, 'not a directory');
  assert.equal(recordDailyLog([row()], { dir: blocked }).recorded, 0);
  assert.equal(recordDailyLog([row({ supply: 9 })], { dir }).recorded, 1);
  assert.equal(dailyHistory('meld-gld', 'xrpl', dir)?.days[0].supply, 9);
});

test('converters keep measured nulls and issuer flags without inventing zeros', () => {
  const xrpl = dailyFromXrpl({
    id: 'meld-gld', updatedAt: '2026-11-01T00:00:00.000Z', gramsPerToken: 1,
    flags: { globalFreeze: false, noFreeze: true, allowTrustLineClawback: true },
    supply: { circulating: null }, holders: { nonZero: 3 },
    liquidity: { totalUsd: 12_000 },
  });
  assert.equal(xrpl.ledger, 'xrpl');
  assert.equal(xrpl.supply, null);
  assert.equal(xrpl.liquidityUsd, 12_000);
  assert.equal(xrpl.flags.clawback, true);
  const chain = dailyFromChain({
    id: 'solana-paxg', ledger: 'solana', updatedAt: '2026-11-01T00:00:00.000Z', gramsPerToken: 31.1034768,
    supply: 10, holders: null, liquidityUsd: null,
    mintAuthority: 'mint', freezeAuthority: null, revocable: null, clawback: null,
    controls: { permanentDelegate: true, pausable: false, paused: false },
  });
  assert.equal(chain.holders, null);
  assert.equal(chain.liquidityUsd, null);
  assert.equal(chain.flags.mintAuthority, true);
  const eth = dailyFromEth({ id: 'ethereum-paxg', updatedAt: '2026-11-01T00:00:00.000Z', supply: 8, controls: { paused: null } });
  assert.equal(eth.holders, null);
  assert.equal(eth.liquidityUsd, null);
  assert.equal(eth.flags.paused, null);
});

test('trend HTML uses a sparkline only after two measured days and stays locale-aware', () => {
  const dir = tmp();
  recordDailyLog([row({ supply: 100 })], { dir, now: '2026-11-01T12:00:00.000Z' });
  const one = dailyTrendSection('meld-gld', 'xrpl', 'en', dir);
  assert.match(one, /Collecting history/);
  assert.equal(one.includes('<polyline'), false);
  recordDailyLog([row({ day: '2026-11-02', at: '2026-11-02T12:00:00.000Z', supply: 110 })], { dir, now: '2026-11-02T12:00:00.000Z' });
  const two = dailyTrendSection('meld-gld', 'xrpl', 'en', dir);
  assert.match(two, /\+10/);
  assert.match(two, /<polyline /);
  assert.equal(two.includes('<script'), false);
  assert.match(dailyTrendSection('meld-gld', 'xrpl', 'es', dir), /Historial diario/);
  assert.match(dailyTrendSection('meld-gld', 'xrpl', 'ja', dir), /日次の供給履歴/);
  assert.match(dailyTrendSection('meld-gld', 'xrpl', 'ko', dir), /일별 공급 이력/);
});

test('daily history API is noindex and commodity pages render per-ledger deltas', async () => {
  const dir = tmp();
  const previous = process.env.DATA_DIR;
  process.env.DATA_DIR = dir;
  recordDailyLog([
    row({ tokenId: 'meld-gld', ledger: 'xrpl', supply: 100, at: '2026-11-01T12:00:00.000Z' }),
    row({ tokenId: 'solana-paxg', ledger: 'solana', supply: 50, at: '2026-11-01T12:00:00.000Z' }),
  ], { dir, now: '2026-11-01T12:00:00.000Z' });
  recordDailyLog([
    row({ tokenId: 'meld-gld', ledger: 'xrpl', supply: 110, at: '2026-11-02T12:00:00.000Z' }),
    row({ tokenId: 'solana-paxg', ledger: 'solana', supply: 40, at: '2026-11-02T12:00:00.000Z' }),
  ], { dir, now: '2026-11-02T12:00:00.000Z' });
  const { app } = await import('../src/server.ts');
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = (p: string) => fetch(`http://127.0.0.1:${port}${p}`);
  try {
    const api = await get('/api/daily-history/meld-gld');
    assert.equal(api.status, 200);
    assert.equal(api.headers.get('x-robots-tag'), 'noindex');
    const body = await api.json() as { ledger: string; deltas: { h24: { change: number | null; status: string } }; days: { supply: number }[] };
    assert.equal(body.ledger, 'xrpl');
    assert.equal(body.days.length, 2);
    assert.equal(body.deltas.h24.change, 10);
    const all = await get('/api/daily-history');
    assert.equal(all.headers.get('x-robots-tag'), 'noindex');
    const listed = await all.json() as { tokens: { tokenId: string; ledger: string }[] };
    assert.equal(listed.tokens.some(item => item.tokenId === 'meld-gld' && item.ledger === 'xrpl'), true);
    assert.equal(listed.tokens.some(item => item.tokenId === 'solana-paxg' && item.ledger === 'solana'), true);
    const missing = await get('/api/daily-history/no-such-token');
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('x-robots-tag'), 'noindex');

    const gold = await (await get('/gold')).text();
    assert.match(gold, /Daily supply change, per ledger/);
    assert.match(gold, /\+10/);
    assert.match(gold, /-10/);
    assert.equal(gold.includes('$0'), false);
    const silver = await (await get('/silver')).text();
    assert.match(silver, /Daily supply change, per ledger/);
    const diamonds = await (await get('/diamonds')).text();
    assert.match(diamonds, /Daily supply change, per ledger/);
    const token = await get('/token/meld-gld');
    assert.ok(token.status === 200 || token.status === 503);
    if (token.status === 200) {
      const html = await token.text();
      assert.match(html, /Daily supply history/);
      assert.match(html, /\+10/);
    }
    for (const locale of ['es', 'ja', 'ko'] as const) {
      const page = await (await get(`/${locale}/gold`)).text();
      assert.match(page, locale === 'es' ? /Cambio diario de suministro/ : locale === 'ja' ? /台帳ごとの日次供給変化/ : /원장별 일별 공급 변화/);
      const tokenPage = await get(`/${locale}/token/solana-paxg`);
      assert.equal(tokenPage.status, 200);
      const tokenHtml = await tokenPage.text();
      assert.match(tokenHtml, locale === 'es' ? /Historial diario/ : locale === 'ja' ? /日次の供給履歴/ : /일별 공급 이력/);
    }
    const log = await fetch(`http://127.0.0.1:${port}/api/daily-log`, { method: 'POST' });
    assert.equal(log.status, 200);
    assert.equal(log.headers.get('x-robots-tag'), 'noindex');
  } finally {
    if (previous == null) delete process.env.DATA_DIR; else process.env.DATA_DIR = previous;
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
