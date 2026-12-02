import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { renderCardShell, renderHomeCard, type FaceFacts } from '../src/face.ts';
import type { TokenReport } from '../src/monitor.ts';
import { PRESENTATION_MODEL, type Presentation } from '../src/presentation.ts';
import { LOCALES } from '../src/i18n/locales.ts';
import { metalOunce, UI, ui } from '../src/i18n/ui.ts';
import { cardEvidenceHtml } from '../src/evidence.ts';
import { app } from '../src/server.ts';

const facts: FaceFacts = {
  liquidityUsd: 0, hasPool: false, deviationPct: null, pegReliable: false,
  topHolderPct: null, quoteAssets: [], lowLiqUsd: 10000, pegCritPct: 10,
};

function presentation(): Presentation {
  const item = { code: 'liquidity-none', tone: 'gap' as const, label: 'No pool', detail: 'No AMM pool against XRP, RLUSD, or USDV. Missing depth is not a broken peg.' };
  const cat = (id: 'market' | 'controls' | 'identity', items: typeof item[]) => ({ id, title: id, tone: 'gap' as const, items });
  return {
    model: PRESENTATION_MODEL,
    legacyOverall: 'warn',
    legacyNote: 'not on this ledger',
    marketFigures: 'TVL not measured.',
    categories: { market: cat('market', [item]), controls: cat('controls', []), identity: cat('identity', []) },
  };
}

test('locale dictionaries have the same keys and non-empty copy', () => {
  const keys = Object.keys(UI.en).sort();
  assert.ok(keys.length > 40);
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(UI[locale]).sort(), keys, locale);
    for (const key of keys) {
      const value = UI[locale][key as keyof typeof UI.en];
      assert.equal(typeof value, 'string', `${locale}.${key}`);
      assert.ok(value.trim().length > 0, `${locale}.${key}`);
    }
  }
  for (const locale of ['es', 'ja', 'ko'] as const) {
    assert.notEqual(ui(locale).market, ui('en').market);
    assert.notEqual(ui(locale).notMeasured, '0');
    assert.notEqual(ui(locale).notMeasured.toLowerCase(), '0');
    assert.equal(/\b(safe|unsafe|score|verified)\b/i.test(ui(locale).market + ui(locale).notMeasured + ui(locale).readings), false);
  }
});

test('a non-English token card uses dictionary headings, not the English ones', () => {
  const html = renderCardShell({
    tokenHref: '/token/meld-gld',
    name: 'Meld Gold',
    project: 'Meld',
    subHref: '/gold',
    subName: ui('es').gold,
    supplyPrimary: '1000',
    supplyUnit: 'GLD',
    search: 'Meld Gold GLD',
    presentation: presentation(),
    facts,
    locale: 'es',
  });
  assert.match(html, new RegExp(`<h3>${ui('es').market}</h3>`));
  assert.match(html, new RegExp(`<h3>${ui('es').controls}</h3>`));
  assert.match(html, new RegExp(ui('es').chipNoPool));
  assert.match(html, new RegExp(ui('es').readings));
  assert.equal(html.includes('<h3>Market</h3>'), false);
  assert.equal(html.includes('<h3>Controls</h3>'), false);
  assert.equal(html.includes('<h3>Identity</h3>'), false);
  assert.equal(html.includes('>Readings<'), false);
  assert.match(html, /Meld Gold/);
  assert.match(html, /GLD/);
  assert.match(html, new RegExp(ui('es').statusWarn));
  assert.equal(html.includes('Legacy WARN'), false);
  assert.equal(html.includes("has not audited any vault"), false);
});

test('card disclaimer, ounce line, and status word stay out of English on es, ja, and ko', async () => {
  const evidence = cardEvidenceHtml('meld-gld', '2026-12-01', 'es');
  assert.match(evidence, /Informe publicado por el emisor/);
  assert.equal(evidence.includes("has not audited any vault"), false);
  const ounces = metalOunce('es', 'gold', 1663.08);
  assert.match(ounces, /Oro/);
  assert.equal(ounces.includes('Gold'), false);
  assert.notEqual(ounces, metalOunce('en', 'gold', 1663.08));
  assert.match(metalOunce('ja', 'silver', 55032.14), /銀/);
  assert.match(metalOunce('ko', 'platinum', 1923), /백금/);
  assert.match(ounces, /onzas/);
  assert.match(metalOunce('ja', 'gold', 1), /オンス/);
  assert.match(metalOunce('ko', 'gold', 1), /온스/);
  assert.equal(metalOunce('en', 'gold', 1).endsWith(' oz'), true);

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const english = [
    "Issuer's published report; ReserveWatch has not audited any vault.",
    '>All</a>',
    'Claimable balances (Stellar)',
    'Issuer account',
    'Open claimable balances',
    'XRPL TokenEscrow (allowTrustLineLocking)',
    'Solana y Stellar son las otras',
    'SolanaとStellarは他のタブ',
    'Solana와 Stellar는 다른 탭',
    'No AMM pool. No on-ledger price, so the peg was not read.',
    'Unverified issuer — not on Meld Gold\'s published token list',
    'Unverified GOLD',
    'Peg not measurable; raw reading',
    'is not graded.',
    'rolling 7-day volume',
    'Weekly snapshots saved before this volume reading',
    '7-day volume counts XRPL DEX fills',
    'This token is a SEP-41 contract',
    'Measured zero. Horizon returned no open claimable balances.',
    'Endpoints:',
    'El resto del sitio está en inglés',
    'サイトの他の部分は英語です',
    '사이트의 나머지 부분은 영어입니다',
  ];
  try {
    for (const locale of ['es', 'ja', 'ko'] as const) {
      const html = await (await fetch(`http://127.0.0.1:${port}/${locale}`)).text();
      assert.match(html, new RegExp(`lang="${locale}"`));
      assert.match(html, new RegExp(ui(locale).tabAll));
      assert.match(html, new RegExp(ui(locale).claimableHeading.replace(/[()]/g, m => '\\' + m)));
      assert.match(html, /allowTrustLineLocking/);
      assert.match(html, /TokenEscrow/);
      assert.match(html, /Ethereum/);
      assert.equal(/\bMeasured\b/.test(html), false, `${locale} still has Measured`);
      assert.match(html, new RegExp(`${ui(locale).endpoints}:`));
      for (const phrase of english) assert.equal(html.includes(phrase), false, `${locale} still has ${phrase}`);
    }
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('the Spanish home page renders board chrome from the dictionary', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    const html = await (await fetch(`http://127.0.0.1:${port}/es`)).text();
    assert.match(html, /lang="es"/);
    assert.match(html, /Buscar tokens/);
    assert.match(html, /Qué significan las etiquetas/);
    assert.match(html, /Materias primas/);
    assert.equal(html.includes('Search tokens'), false);
    assert.equal(html.includes('What the labels mean'), false);
    assert.equal(html.includes('>Commodities<'), false);
    assert.equal(html.includes('>Latest news<'), false);
    assert.equal(html.includes('<h3>Market</h3>'), false);
    const banned = [
      'No AMM pool. No on-ledger price, so the peg was not read.',
      'Unverified issuer — not on Meld Gold\'s published token list',
      'Unverified GOLD',
      'Peg not measurable; raw reading',
      'is not graded.',
      'rolling 7-day volume',
      'Weekly snapshots saved before this volume reading',
      '7-day volume counts XRPL DEX fills',
      'This token is a SEP-41 contract',
      'Measured zero. Horizon returned no open claimable balances.',
      'Endpoints:',
      'El resto del sitio está en inglés',
      '«Measured»',
    ];
    for (const phrase of banned) assert.equal(html.includes(phrase), false, `es still has ${phrase}`);
    assert.equal(/\bMeasured\b/.test(html), false);
    assert.match(html, /Ethereum/);
    assert.match(html, /Servidores:/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('locale home cards translate the unverified GOLD label and keep the names', () => {
  const token = {
    id: 'unlisted-gold-rmeld',
    name: 'Unverified "GOLD" (issuer rMELD…)',
    project: 'Unverified issuer — not on Meld Gold\'s published token list',
    displayCode: 'GOLD',
    metal: 'XAU',
    label: 'Unverified listing',
    status: 'critical',
    knownStatus: 'unverified',
    domainVerified: false,
    flags: {},
    peg: { referenceUsd: null, deviationPct: null, reliable: false },
    liquidity: { totalUsd: 0, quoteAssets: [], pools: 0 },
    pools: [],
    spot: { unsupported: false },
    holders: { frozenLines: 0, frozenBalance: 0, trustlines: 1, nonZero: 1, deepFrozenLines: 0, topHolders: [] },
    supply: { circulating: 1, rawObligations: 1, treasury: 0 },
    transferFeePct: 0,
    checks: [],
  } as unknown as TokenReport;
  for (const locale of ['es', 'ja', 'ko'] as const) {
    const html = renderHomeCard(token, { href: '/gold', name: 'Gold' }, undefined, undefined, locale);
    assert.equal(html.includes('Unverified "GOLD"'), false, locale);
    assert.equal(html.includes('Unverified issuer — not on Meld Gold\'s published token list'), false, locale);
    assert.match(html, /GOLD/);
    assert.match(html, /Meld Gold/);
    assert.match(html, /rMELD/);
    assert.match(html, new RegExp(ui(locale).unverifiedGoldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});
