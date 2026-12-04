import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { BRIEFS } from '../src/content/briefs.ts';
import { CLASS_PAGES } from '../src/content/commodities.ts';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { SNAPSHOTS } from '../src/content/snapshots.ts';
import { TOKENS } from '../src/config/tokens.ts';
import { loadNews, NEWS_LEDGERS, NEWS_TAGS, newsByTag, newsDays } from '../src/content/news.ts';
import { CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import { app } from '../src/server.ts';

const decode = (s: string) => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function meta(html: string) {
  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
  const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '');
  const ogTitle = decode(html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] ?? '');
  const ogDescription = decode(html.match(/<meta property="og:description" content="([^"]*)"/)?.[1] ?? '');
  return { title, description, ogTitle, ogDescription };
}

const paths = [
  '/', '/commodities', '/state', '/alerts', '/methodology', '/faq', '/about', '/independent',
  '/news', '/news/archive', '/ledger/solana', '/ledger/stellar', '/ledger/ethereum', '/ledger/all',
  ...newsDays(loadNews()).map(d => `/news/${d.date}`),
  ...NEWS_LEDGERS.map(name => `/news/ledger/${name}`),
  ...CHAIN_TOKENS.map(t => `/token/${t.id}`),
  ...loadNews().weeks.map(w => `/news/week/${w.week}`),
  ...NEWS_TAGS.filter(tag => newsByTag(tag).length > 0).map(tag => `/news/tag/${tag}`),
  '/disclaimer', '/terms', '/contact', '/privacy', '/license', '/developers', '/snapshots', '/briefs', '/learn', '/vaults',
  '/compare/paxg-vs-xaut', '/reports', '/reports/2026-11',
  '/es', '/ja', '/ko', '/es/attestations', '/ja/attestations', '/ko/attestations',
  '/es/compare/paxg-vs-xaut', '/ja/compare/paxg-vs-xaut', '/ko/compare/paxg-vs-xaut',
  '/es/learn/attestation-vs-audit-vs-proof-of-reserves', '/ja/learn/attestation-vs-audit-vs-proof-of-reserves', '/ko/learn/attestation-vs-audit-vs-proof-of-reserves',
  '/learn/clawback-freeze-trust-lines',
  ...['gold', 'silver', 'platinum', 'energy', 'diamonds', 'palladium', 'oil', 'natural-gas', 'uranium', 'copper', 'timber', 'wheat', 'soybeans', 'corn', 'cotton', 'agriculture', 'other'].map(slug => {
    const tracked = CLASS_PAGES.some(c => c.slug === slug && TOKENS.some(t => c.codes.includes(t.metal)));
    return tracked ? `/${slug}` : `/commodities/${slug}`;
  }),
  ...TOKENS.map(t => `/token/${t.id}`),
  ...SNAPSHOTS.map(s => `/snapshots/${s.week}`),
  ...BRIEFS.map(b => `/briefs/${b.slug}`),
  ...LEARN_GUIDES.map(g => `/learn/${g.slug}`),
];

const live = new Set(['/', '/es', '/ja', '/ko', '/state', '/alerts', '/gold', '/silver', '/platinum', '/energy', '/diamonds', ...TOKENS.map(t => `/token/${t.id}`)]);

test('rendered titles and descriptions stay within search limits and stay unique', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const titles = new Map<string, string>();
  try {
    for (const path of paths) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.ok(res.status === 200 || res.status === 503, `${path} ${res.status}`);
      const html = await res.text();
      const m = meta(html);
      assert.ok(m.title.length > 0 && m.title.length <= 60, `${path} title ${m.title.length}: ${m.title}`);
      assert.ok(m.description.length > 0 && m.description.length <= 155, `${path} description ${m.description.length}: ${m.description}`);
      assert.equal(m.ogTitle, m.title, path);
      assert.equal(m.ogDescription, m.description, path);
      assert.equal(html.includes('http-equiv="refresh"'), false, path);
      if (live.has(path)) assert.match(html, /setTimeout\(function\(\)\{location\.reload\(\)\},60000\)/, path);
      else assert.equal(html.includes('location.reload'), false, path);
      const prev = titles.get(m.title);
      assert.equal(prev, undefined, `duplicate title "${m.title}" on ${path} and ${prev}`);
      titles.set(m.title, path);
      if (path === '/' || path === '/state' || path === '/snapshots') {
        assert.match(html, /"@type":"Dataset"/);
        assert.match(html, /"license":"https:\/\/thereservewatch\.com\/license"/);
      }
    }
    const license = await (await fetch(`http://127.0.0.1:${port}/license`)).text();
    assert.match(license, /https:\/\/thereservewatch\.com/);
    assert.match(license, /not investment advice/i);
    assert.equal(/creative commons/i.test(license), false);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('every sitemap HTML title is 60 characters or less and matches the share titles', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const origin = `http://127.0.0.1:${port}`;
  try {
    const xml = await (await fetch(`${origin}/sitemap.xml`)).text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => decode(match[1]));
    assert.ok(locs.length > 40, `sitemap has ${locs.length} urls`);
    const paths = [...new Set(locs.map(loc => new URL(loc).pathname))];
    const titles = new Map<string, string>();
    let cursor = 0;
    const failures: string[] = [];
    async function worker() {
      while (cursor < paths.length) {
        const path = paths[cursor++];
        const res = await fetch(origin + path);
        const type = res.headers.get('content-type') ?? '';
        const html = await res.text();
        if (!type.includes('text/html') || !html.includes('<title>')) continue;
        const m = meta(html);
        const twitter = decode(html.match(/<meta name="twitter:title" content="([^"]*)"/)?.[1] ?? '');
        if (!(m.title.length > 0 && m.title.length <= 60)) failures.push(`${path} title ${m.title.length}: ${m.title}`);
        if (m.ogTitle !== m.title) failures.push(`${path} og:title differs`);
        if (twitter !== m.title) failures.push(`${path} twitter:title differs`);
        const prev = titles.get(m.title);
        if (prev) failures.push(`duplicate title "${m.title}" on ${path} and ${prev}`);
        else titles.set(m.title, path);
      }
    }
    await Promise.all(Array.from({ length: 8 }, () => worker()));
    assert.deepEqual(failures, []);
    assert.ok(titles.size > 40, `checked ${titles.size} html titles`);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
