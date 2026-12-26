import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { TOKENS } from '../src/config/tokens.ts';
import { ETH_TOKENS } from '../src/ledgers/ethereum.ts';
import { CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import { readingFactText, type ReadingFact } from '../src/token-facts.ts';
import { app } from '../src/server.ts';

const BANNED = /\$0|\bVerified\b|\bsafe\b|\bunsafe\b|\bscore\b|investment advice|\baudit\b/i;

function fact(over: Partial<ReadingFact> = {}): ReadingFact {
  return {
    locale: 'en',
    name: 'Ctrl Alt Diamonds: AD Collection 1',
    code: 'DIA-AD-COL1',
    ledger: 'XRPL',
    metal: 'DIAMOND',
    supply: null,
    holders: null,
    asOf: null,
    changedOn: null,
    historyDays: 0,
    volume: 'not-measured',
    ...over,
  };
}

test('token reading sentences use measured figures and stay unique', () => {
  const seen = new Map<string, string>();
  for (const token of TOKENS) {
    const text = readingFactText(fact({ name: token.name, code: token.displayCode, metal: token.metal }));
    assert.equal(seen.has(text), false, text);
    seen.set(text, token.id);
    assert.ok(text.includes(token.displayCode), token.id);
    assert.match(text, /Not measured/);
    assert.match(text, /not added to any other ledger/);
    assert.equal(BANNED.test(text), false, text);
  }
  const zero = readingFactText(fact({ supply: 0, holders: 0, volume: 'measured-zero', asOf: '2026-12-04', changedOn: '2026-12-01', historyDays: 3 }));
  assert.match(zero, /Circulating supply is 0/);
  assert.match(zero, /Holders are 0/);
  assert.match(zero, /Measured zero/);
  assert.match(zero, /2026-12-01/);
  assert.equal(zero.includes('$0'), false);
  assert.equal(zero.includes('Not measured'), false);
  const spanish = readingFactText(fact({ locale: 'es', supply: 12, volume: { usd: 25 } }));
  const japanese = readingFactText(fact({ locale: 'ja', supply: 12, volume: { usd: 25 } }));
  const korean = readingFactText(fact({ locale: 'ko', supply: 12, volume: { usd: 25 } }));
  assert.notEqual(spanish, japanese);
  assert.notEqual(spanish, korean);
  assert.notEqual(japanese, korean);
  assert.match(spanish, /No se suma|no se suma/);
  assert.equal(spanish.includes('$0'), false);
  assert.equal(japanese.includes('$0'), false);
  assert.equal(korean.includes('$0'), false);
});

test('token pages carry a unique reading and strong pages link to tokens and ledgers', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, html: await res.text() };
  };
  const rows = [
    ...TOKENS.map(token => ({ id: token.id, code: token.displayCode })),
    ...CHAIN_TOKENS.map(token => ({ id: token.id, code: token.displayCode })),
    ...ETH_TOKENS.map(token => ({ id: token.id, code: token.displayCode })),
  ];
  try {
    const seen = new Map<string, string>();
    for (const row of rows) {
      const page = await get(`/token/${row.id}`);
      assert.ok(page.status === 200 || page.status === 503, `${row.id} ${page.status}`);
      const factText = page.html.match(/<p class="reading-fact">([^<]*)<\/p>/)?.[1] ?? '';
      assert.ok(factText.includes(row.code), `${row.id} missing reading: ${factText}`);
      assert.equal(factText.includes('$0'), false, factText);
      assert.equal(BANNED.test(factText), false, factText);
      const prev = seen.get(factText);
      assert.equal(prev, undefined, `same reading on ${row.id} and ${prev}`);
      seen.set(factText, row.id);
    }
    const diamonds = (await get('/diamonds')).html;
    for (const token of TOKENS.filter(token => token.metal === 'DIAMOND')) {
      assert.match(diamonds, new RegExp(`href="/token/${token.id}"`), token.id);
    }
    const gold = (await get('/gold')).html;
    for (const token of TOKENS.filter(token => token.metal === 'XAU')) {
      assert.match(gold, new RegExp(`href="/token/${token.id}"`), token.id);
    }
    for (const token of CHAIN_TOKENS.filter(token => token.classSlug === 'gold')) {
      assert.match(gold, new RegExp(`href="/token/${token.id}"`), token.id);
    }
    for (const token of ETH_TOKENS) {
      assert.match(gold, new RegExp(`href="/token/${token.id}"`), token.id);
    }
    const silver = (await get('/silver')).html;
    for (const token of TOKENS.filter(token => token.metal === 'XAG')) {
      assert.match(silver, new RegExp(`href="/token/${token.id}"`), token.id);
    }
    const attestations = (await get('/attestations')).html;
    assert.match(attestations, /href="\/token\/ethereum-paxg"/);
    assert.match(attestations, /href="\/token\/meld-gld"/);
    const esGold = (await get('/es/gold')).html;
    assert.match(esGold, /href="\/es\/token\/solana-paxg"/);
    assert.match(esGold, /href="\/es\/token\/ethereum-paxg"/);
    const esAttestations = (await get('/es/attestations')).html;
    assert.match(esAttestations, /href="\/es\/token\/ethereum-paxg"/);
    assert.match(diamonds, /href="\/ledger\/solana"/);
    assert.match(diamonds, /href="\/ledger\/ethereum"/);
    assert.match(diamonds, /href="\/ledger\/all"/);
    const commodities = (await get('/commodities')).html;
    assert.match(commodities, /href="\/token\/meld-gld"/);
    assert.match(commodities, /href="\/ledger\/stellar"/);
    assert.match(commodities, /class="ledger-directory"/);
    const news = (await get('/news')).html;
    assert.match(news, /href="\/ledger\/solana"/);
    assert.match(news, /href="\/token\/assetiko-xaua"/);
    assert.match(news, /class="token-directory"/);
    for (const ledger of ['solana', 'stellar', 'ethereum', 'all']) {
      const page = (await get(`/ledger/${ledger}`)).html;
      assert.match(page, /class="token-directory"/, ledger);
      assert.match(page, /href="\/ledger\//, ledger);
    }
    const solana = (await get('/ledger/solana')).html;
    assert.match(solana, /href="\/token\/solana-paxg"/);
    const es = (await get('/es/diamonds')).html;
    assert.match(es, /href="\/es\/token\/ctrl-alt-dia-kps-col1"/);
    assert.match(es, /href="\/es\/ledger\/solana"/);
    const esToken = (await get('/es/token/solana-paxg')).html;
    const esFact = esToken.match(/<p class="reading-fact">([^<]*)<\/p>/)?.[1] ?? '';
    assert.match(esFact, /PAXG/);
    assert.match(esFact, /no se suma/i);
    const jaToken = (await get('/ja/token/solana-paxg')).html;
    const jaFact = jaToken.match(/<p class="reading-fact">([^<]*)<\/p>/)?.[1] ?? '';
    assert.notEqual(esFact, jaFact);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
