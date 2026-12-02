import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { renderCardShell, type FaceFacts } from '../src/face.ts';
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
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
