import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { BRIEFS } from '../src/content/briefs.ts';
import { CLASS_PAGES } from '../src/content/commodities.ts';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { NEWS_LEDGERS, NEWS_TAGS, loadNews } from '../src/content/news.ts';
import { SNAPSHOTS } from '../src/content/snapshots.ts';
import { TOKENS, commodityMeta } from '../src/config/tokens.ts';
import { ETH_TOKENS } from '../src/ledgers/ethereum.ts';
import { CHAIN_TOKENS, chainTokenTitle } from '../src/ledgers/registry.ts';
import { localizedHref } from '../src/i18n/locales.ts';
import { localeBriefCopy, localeCommodityCopy, localeLearnCopy, localeLedgerCopy, localeNewsLedgerCopy, localeNewsTagCopy, localeNewsWeekCopy, localeSnapshotCopy } from '../src/i18n/page-titles.ts';
import { fill, ui } from '../src/i18n/ui.ts';
import { classPublicPath } from '../src/seo.ts';
import { app, localeChainTitle } from '../src/server.ts';

const LOCALES = ['es', 'ja', 'ko'] as const;
const LEARN = ['peg-vs-spot', 'unverified-listings', 'glossary', 'clawback-freeze-trust-lines', 'xrpl-lending-loans-collateral', 'how-diamond-tokenization-works', 'commodity-token-redemption', 'what-are-commodity-tokens', 'xrpl-amm-commodity-tokens', 'stellar-gold-supply', 'xrpl-freeze-clawback-escrow', 'xrpl-lending-vault-glossary', 'solana-commodity-token-supply', 'ethereum-commodity-token-supply', 'check-xrpl-gold-token-backing', 'stellar-gold-commodity-tokens', 'xrpl-silver-commodity-tokens', 'verify-paxg-reserves-on-chain', 'xrpl-gold-commodity-tokens'];
const SLUG_TITLE = /^[a-z0-9]+(?:-[a-z0-9]+)* · ReserveWatch$/;
const DATE_TITLE = /^\d{4}-\d{2}-\d{2} · ReserveWatch$/;

function meta(html: string) {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  return { title, description };
}

test('locale headings are translated, within 60 characters, and unique', () => {
  const titles = new Map<string, string>();
  const keep = (label: string, title: string) => {
    assert.ok(title.length > 0 && title.length <= 60, `${label} ${title.length}: ${title}`);
    assert.equal(SLUG_TITLE.test(title), false, label);
    assert.equal(DATE_TITLE.test(title), false, label);
    assert.match(title, / · ReserveWatch$/);
    const prev = titles.get(title);
    assert.equal(prev, undefined, `duplicate title "${title}" on ${label} and ${prev}`);
    titles.set(title, label);
  };
  for (const locale of LOCALES) {
    for (const page of CLASS_PAGES) keep(`${locale} ${page.slug}`, localeCommodityCopy(locale, page.slug).title);
    for (const id of ['solana', 'stellar', 'ethereum']) keep(`${locale} ledger ${id}`, localeLedgerCopy(locale, id).title);
    for (const slug of LEARN) keep(`${locale} learn ${slug}`, localeLearnCopy(locale, slug).title);
    for (const ledger of NEWS_LEDGERS) keep(`${locale} news ledger ${ledger}`, localeNewsLedgerCopy(locale, ledger).title);
    for (const tag of NEWS_TAGS) keep(`${locale} news tag ${tag}`, localeNewsTagCopy(locale, tag).title);
    for (const snap of SNAPSHOTS) keep(`${locale} snap ${snap.week}`, localeSnapshotCopy(locale, snap.week).title);
    for (const brief of BRIEFS) keep(`${locale} brief ${brief.slug}`, localeBriefCopy(locale, brief).title);
    for (const week of loadNews().weeks) keep(`${locale} week ${week.week}`, localeNewsWeekCopy(locale, week.week).title);
    const commodityWord = locale === 'es' ? /commodity|commodities|materias primas/ : locale === 'ja' ? /コモディティ/ : /원자재|커머디티/;
    for (const id of ['solana', 'stellar', 'ethereum']) assert.match(localeLedgerCopy(locale, id).title, commodityWord, id);
    for (const slug of ['gold', 'silver', 'other']) assert.match(localeCommodityCopy(locale, slug).title, commodityWord, slug);
    for (const slug of ['how-diamond-tokenization-works', 'commodity-token-redemption', 'clawback-freeze-trust-lines', 'what-are-commodity-tokens', 'xrpl-amm-commodity-tokens', 'peg-vs-spot']) {
      assert.match(localeLearnCopy(locale, slug).title, commodityWord, slug);
    }
    assert.match(localeNewsWeekCopy(locale, '2026-W47').title, commodityWord);
    for (const ledger of NEWS_LEDGERS) assert.match(localeNewsLedgerCopy(locale, ledger).title, commodityWord, ledger);
    const snap = localeSnapshotCopy(locale, '2026-11-05').title;
    const brief = localeBriefCopy(locale, { slug: '2026-11-05-unverified-gold-rmeld', date: '2026-11-05' }).title;
    assert.notEqual(snap, brief);
    assert.match(snap, /2026-11-05/);
    assert.match(brief, /GOLD/);
    assert.match(brief, /CRITICAL/);
  }
  const loans = localeLearnCopy('es', 'xrpl-lending-loans-collateral').title + localeLearnCopy('ja', 'xrpl-lending-loans-collateral').title + localeLearnCopy('ko', 'xrpl-lending-loans-collateral').title;
  assert.match(loans, /sin garantía|無担保|무담보/);
  assert.equal(/collateralized|garantizados|有担保|담보 있는/i.test(loans), false);
});

test('locale report downloads match the English files and locale pages do not use slug titles', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, headers: res.headers, text: await res.text() };
  };
  const titles = new Map<string, string>();
  try {
    const enCsv = await get('/reports/2026-11.csv');
    const enJson = await get('/reports/2026-11.json');
    assert.equal(enCsv.status, 200);
    assert.equal(enJson.status, 200);
    for (const locale of LOCALES) {
      const page = await get(`/${locale}/reports/2026-11`);
      assert.equal(page.status, 200);
      assert.match(page.text, /href="\/reports\/2026-11\.csv"/);
      assert.match(page.text, /href="\/reports\/2026-11\.json"/);
      assert.equal(page.text.includes(`/${locale}/reports/2026-11.csv`), false);
      assert.equal(page.text.includes(`/${locale}/reports/2026-11.json`), false);
      const csv = await get(`/${locale}/reports/2026-11.csv`);
      const json = await get(`/${locale}/reports/2026-11.json`);
      assert.equal(csv.status, 200, locale);
      assert.equal(json.status, 200, locale);
      assert.equal(csv.text, enCsv.text);
      assert.equal(json.text, enJson.text);
      const paths = [
        ...CLASS_PAGES.map(page => classPublicPath(page.slug)),
        '/ledger/solana', '/ledger/stellar', '/ledger/ethereum', '/ledger/all',
        ...LEARN.map(slug => `/learn/${slug}`),
        ...SNAPSHOTS.map(s => `/snapshots/${s.week}`),
        ...BRIEFS.map(b => `/briefs/${b.slug}`),
        '/news', '/news/archive', '/news/week/2026-W47',
        ...NEWS_LEDGERS.map(name => `/news/ledger/${name}`),
        ...NEWS_TAGS.map(tag => `/news/tag/${tag}`),
        '/commodities', '/learn', '/snapshots', '/briefs',
      ];
      for (const path of paths) {
        const res = await get(`/${locale}${path}`);
        assert.equal(res.status, 200, `/${locale}${path} ${res.status}`);
        const m = meta(res.text);
        assert.ok(m.title.length > 0 && m.title.length <= 60, `/${locale}${path} ${m.title.length}: ${m.title}`);
        assert.ok(m.description.length > 0 && m.description.length <= 155, `/${locale}${path} description ${m.description.length}`);
        assert.equal(SLUG_TITLE.test(m.title), false, `/${locale}${path} ${m.title}`);
        assert.equal(DATE_TITLE.test(m.title), false, `/${locale}${path} ${m.title}`);
        const prev = titles.get(m.title);
        assert.equal(prev, undefined, `duplicate title "${m.title}" on /${locale}${path} and ${prev}`);
        titles.set(m.title, `/${locale}${path}`);
        if (path.startsWith('/news/ledger/') || path.startsWith('/news/tag/')) {
          assert.equal(res.headers.get('x-robots-tag'), 'noindex', path);
        }
      }
      const news = meta((await get(`/${locale}/news`)).text).title;
      const week = meta((await get(`/${locale}/news/week/2026-W47`)).text).title;
      assert.notEqual(news, week);
      const snap = meta((await get(`/${locale}/snapshots/2026-11-05`)).text).title;
      const brief = meta((await get(`/${locale}/briefs/2026-11-05-unverified-gold-rmeld`)).text).title;
      assert.notEqual(snap, brief);
    }
    for (const path of ['/learn/commodity-token-redemption', '/learn/how-diamond-tokenization-works']) {
      const page = await get(path);
      const title = meta(page.text).title;
      assert.match(title, /commodity/i);
      if (path === '/learn/commodity-token-redemption') assert.equal(title.includes('Commodity'), false, title);
      const guide = LEARN_GUIDES.find(g => path.endsWith(g.slug));
      assert.equal(title, guide?.title);
    }
    const redeem = (await get('/learn/commodity-token-redemption')).text;
    assert.match(redeem, /How commodity token redemption works/);
    const diamond = (await get('/learn/how-diamond-tokenization-works')).text;
    assert.match(diamond, /How diamond tokenization works: commodity/);
    assert.match(diamond, /How does diamond tokenization work\?/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

const PHRASE = {
  es: 'materias primas',
  ja: 'コモディティ準備金',
  ko: '원자재 준비금',
} as const;

/** English token pages keep these titles. Locale pages must not copy them. */
function englishTokenTitle(code: string, ledger: string, metal = 'gold'): string {
  if (ledger === 'XRPL' && code === 'PAXG') return 'PAXG gold commodity token on XRPL · ReserveWatch';
  if (ledger === 'XRPL') return `${code} on XRPL · ReserveWatch`;
  return `${code} ${metal} commodity token on ${ledger} · ReserveWatch`;
}

function headTitles(html: string) {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  const og = html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] ?? '';
  const twitter = html.match(/<meta name="twitter:title" content="([^"]*)"/)?.[1] ?? '';
  return { title, og, twitter };
}

test('es, ja, and ko token titles differ from each other and from English', async () => {
  const rows = [
    ...TOKENS.map(t => ({ id: t.id, code: t.displayCode, ledger: 'XRPL' as const, metal: 'gold' })),
    ...CHAIN_TOKENS.map(t => ({ id: t.id, code: t.displayCode, ledger: t.ledger === 'solana' ? 'Solana' as const : 'Stellar' as const, metal: t.titleMetal ?? commodityMeta(t.metal).name })),
    ...ETH_TOKENS.map(t => ({ id: t.id, code: t.displayCode, ledger: 'Ethereum' as const, metal: t.classSlug === 'silver' ? 'silver' : 'gold' })),
  ];
  assert.ok(rows.length >= 26);
  assert.deepEqual([...new Set(rows.map(r => r.ledger))].sort(), ['Ethereum', 'Solana', 'Stellar', 'XRPL']);
  assert.equal(ui('en').tokenTitle, '{code} · {ledger} · ReserveWatch');
  assert.equal(fill(ui('es').tokenTitle, { code: 'PAXG', ledger: 'Solana' }), 'PAXG · Solana · materias primas · ReserveWatch');
  assert.equal(fill(ui('ja').tokenTitle, { code: 'PAXG', ledger: 'Solana' }), 'PAXG · Solanaのコモディティ準備金 · ReserveWatch');
  assert.equal(fill(ui('ko').tokenTitle, { code: 'PAXG', ledger: 'Solana' }), 'PAXG · Solana 원자재 준비금 · ReserveWatch');

  for (const row of rows) {
    const chain = CHAIN_TOKENS.find(token => token.id === row.id);
    const en = chain ? chainTokenTitle(chain) : englishTokenTitle(row.code, row.ledger, row.metal);
    const titles = {
      es: fill(ui('es').tokenTitle, row),
      ja: fill(ui('ja').tokenTitle, row),
      ko: fill(ui('ko').tokenTitle, row),
    };
    assert.notEqual(titles.es, titles.ja, row.id);
    assert.notEqual(titles.es, titles.ko, row.id);
    assert.notEqual(titles.ja, titles.ko, row.id);
    for (const locale of LOCALES) {
      const title = titles[locale];
      assert.notEqual(title, en, `${locale} ${row.id}`);
      assert.notEqual(title, `${row.code} · ${row.ledger} · ReserveWatch`, `${locale} ${row.id}`);
      assert.ok(title.startsWith(`${row.code} · ${row.ledger}`), title);
      assert.ok(title.endsWith(' · ReserveWatch'), title);
      assert.ok(title.includes(PHRASE[locale]), title);
      assert.ok(title.length > 0 && title.length <= 60, `${locale} ${row.id} ${title.length}: ${title}`);
    }
  }

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, text: await res.text() };
  };
  try {
    for (const row of rows) {
      const chain = CHAIN_TOKENS.find(token => token.id === row.id);
    const en = chain ? chainTokenTitle(chain) : englishTokenTitle(row.code, row.ledger, row.metal);
      const english = await get(`/token/${row.id}`);
      assert.ok(english.status === 200 || english.status === 503, `/token/${row.id} ${english.status}`);
      const enHead = headTitles(english.text);
      assert.equal(enHead.title, en, row.id);
      assert.equal(enHead.og, en, row.id);
      assert.equal(enHead.twitter, en, row.id);
      for (const locale of LOCALES) {
        const chain = CHAIN_TOKENS.find(token => token.id === row.id);
        const expected = chain ? localeChainTitle(locale, chain) : fill(ui(locale).tokenTitle, row);
      const page = await get(localizedHref(locale, `/token/${row.id}`));
      if (row.id === 'ethereum-xagm' || row.id === 'stellar-mintx-copr' || row.id === 'stellar-unitedcoin-ucr') {
        assert.equal(localizedHref(locale, `/token/${row.id}`), `/token/${row.id}`);
        continue;
      }
      assert.ok(page.status === 200 || page.status === 503, `/${locale}/token/${row.id} ${page.status}`);
        const head = headTitles(page.text);
        assert.equal(head.title, expected, `/${locale}/token/${row.id}`);
        assert.equal(head.og, expected, `/${locale}/token/${row.id} og:title`);
        assert.equal(head.twitter, expected, `/${locale}/token/${row.id} twitter:title`);
        assert.notEqual(head.title, enHead.title);
      }
    }

    const extra = [
      '/',
      '/attestations',
      '/compare/paxg-vs-xaut',
      '/learn/attestation-vs-audit-vs-proof-of-reserves',
      '/methodology',
      '/faq',
      '/about',
      '/developers',
      '/reports',
      '/reports/2026-11',
      '/news',
      '/news/archive',
      '/news/2026-11-20',
      '/alerts',
      '/vaults',
    ];
    for (const path of extra) {
      const found: string[] = [];
      for (const locale of LOCALES) {
        const page = await get(localizedHref(locale, path));
        assert.equal(page.status, 200, `${locale} ${path} ${page.status}`);
        found.push(headTitles(page.text).title);
      }
      assert.equal(new Set(found).size, 3, `${path} shares a title across es/ja/ko: ${found.join(' | ')}`);
    }
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
