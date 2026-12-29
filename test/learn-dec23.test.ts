import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { TOKENS } from '../src/config/tokens.ts';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { LEARN_DEC23_ISO, LEARN_DEC23_LINE, XRPL_GOLD_LIST_SLUG, xrplGoldListTableHtml } from '../src/content/learn-dec23.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const NEW_PATHS = ['/learn/verify-paxg-reserves-on-chain', '/learn/xrpl-gold-commodity-tokens'] as const;
const REFRESH_PATH = '/learn/solana-commodity-token-supply';
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;
const CTX = { lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' };

function jsonLd(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]) as Record<string, unknown>);
}

test('Dec 23 pages are dated, titled, and issuer-neutral', () => {
  for (const slug of ['verify-paxg-reserves-on-chain', 'xrpl-gold-commodity-tokens']) {
    const g = LEARN_GUIDES.find(x => x.slug === slug);
    assert.ok(g, slug);
    assert.match(g!.title, /commodity/i);
    assert.ok(g!.title.length <= 60, `${slug} title ${g!.title.length}: ${g!.title}`);
    assert.ok(g!.description.length > 0 && g!.description.length <= 155, `${slug} description ${g!.description.length}`);
    assert.equal(g!.datePublished, LEARN_DEC23_ISO);
    assert.equal(g!.dateModified, LEARN_DEC23_ISO);
    assert.equal(g!.dateline, LEARN_DEC23_LINE);
    const html = g!.body(CTX);
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.equal(GRADE_WORDS.test(text), false, `${slug} ${text.match(GRADE_WORDS)?.[0]}`);
    assert.equal(/Peak Academic|OnchainAccord/i.test(text), false, slug);
    assert.equal(/vault was verified|reserves were verified|audit was verified|Verified seal/i.test(text), false, slug);
    const faq = g!.faq?.(CTX) ?? [];
    assert.ok(faq.length >= 4 && faq.length <= 6, `${slug} faq ${faq.length}`);
    assert.equal(GRADE_WORDS.test(faq.map(f => `${f.q} ${f.a}`).join(' ')), false, slug);
  }

  const paxg = LEARN_GUIDES.find(g => g.slug === 'verify-paxg-reserves-on-chain')!;
  const paxgHtml = paxg.body(CTX);
  assert.match(paxgHtml, /To verify PAXG commodity reserves on-chain/);
  assert.match(paxgHtml, /never sums supply across ledgers|never summed|not added/i);
  for (const href of ['/token/ethereum-paxg', '/token/solana-paxg', '/token/axelar-paxg', '/compare/paxg-vs-xaut', '/attestations', '/attestations/calendar', '/learn/attestation-vs-audit-vs-proof-of-reserves', '/learn/commodity-token-redemption', '/ledger/ethereum', '/ledger/solana', 'https://www.paxos.com/pax-gold', 'https://www.dfs.ny.gov/', 'https://eips.ethereum.org/EIPS/eip-20', 'https://solana.com/docs/rpc/http/gettokensupply']) {
    assert.ok(paxgHtml.includes(href), href);
  }
  const eth = '0x45804880De22913dAFE09f4980848ECE6EcbAf78';
  const sol = '5GgRAEmv8ZxF2PR5hY72Qs5x1bnQ6UK2RbTPoqJ3wSwW';
  const xrpl = TOKENS.find(t => t.id === 'axelar-paxg')!;
  assert.ok(paxgHtml.includes(eth), eth);
  assert.ok(paxgHtml.includes(sol), sol);
  assert.ok(paxgHtml.includes(xrpl.issuer), xrpl.issuer);

  const gold = LEARN_GUIDES.find(g => g.slug === XRPL_GOLD_LIST_SLUG)!;
  const goldHtml = gold.body(CTX);
  assert.match(goldHtml, /The tokenized gold commodity tokens ReserveWatch tracks on the XRP Ledger/);
  assert.match(goldHtml, /unlisted\/unverified|Unverified listing/);
  assert.match(goldHtml, /Not measured/);
  for (const token of TOKENS.filter(t => t.metal === 'XAU')) {
    assert.ok(goldHtml.includes(`/token/${token.id}`), token.id);
    assert.ok(goldHtml.includes(token.issuer), token.issuer);
  }
  for (const href of ['/', '/gold', '/learn/check-xrpl-gold-token-backing', '/learn/xrpl-silver-commodity-tokens', '/learn/stellar-gold-commodity-tokens', '/learn/clawback-freeze-trust-lines', '/learn/xrpl-freeze-clawback-escrow', '/learn/unverified-listings', '/attestations', 'https://xrpl.org/docs/concepts/tokens/fungible-tokens', 'https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/account-methods/gateway_balances', 'https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes', 'https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawback']) {
    assert.ok(goldHtml.includes(`href="${href}"`) || goldHtml.includes(href), href);
  }

  const solGuide = LEARN_GUIDES.find(g => g.slug === 'solana-commodity-token-supply')!;
  assert.match(solGuide.title, /commodity/i);
  assert.ok(solGuide.title.length <= 60, solGuide.title);
  assert.ok(solGuide.description.length > 0 && solGuide.description.length <= 155, solGuide.description);
  assert.equal(solGuide.datePublished, '2026-12-08');
  assert.equal(solGuide.dateModified, LEARN_DEC23_ISO);
  assert.equal(solGuide.dateline, LEARN_DEC23_LINE);
  const solHtml = solGuide.body(CTX);
  const solText = solHtml.replace(/<[^>]+>/g, ' ');
  assert.equal(GRADE_WORDS.test(solText), false, solText.match(GRADE_WORDS)?.[0]);
  assert.match(solHtml, /PAXG on Solana supply/);
  assert.match(solHtml, /XAUT0 Solana reserves/);
  assert.match(solHtml, /VNXAU on Solana vs\. Stellar/);
  for (const href of ['/token/solana-paxg', '/token/ethereum-paxg', '/learn/verify-paxg-reserves-on-chain', '/token/solana-xaut0', '/token/ethereum-xaut', '/token/solana-vnxau', '/token/stellar-vnxau', '/ledger/stellar', '/token/solana-xaum', '/token/solana-dgld', '/ledger/solana', 'https://solana.com/docs/rpc/http/gettokensupply', 'https://www.paxos.com/pax-gold', 'https://gold.tether.to/', 'https://usdt0.gitbook.io/xaut0/technical-documentation/developer', 'https://vnx.gitbook.io/vnx-platform/vnx-gold/token-details']) {
    assert.ok(solHtml.includes(href), href);
  }
});

test('a missing XRPL gold list reading renders Not measured', () => {
  const html = xrplGoldListTableHtml(null, LEARN_DEC23_ISO);
  assert.match(html, /Not measured/);
  assert.match(html, /href="\/token\/meld-gld"/);
  assert.match(html, /href="\/token\/axelar-paxg"/);
  assert.match(html, /href="\/token\/unlisted-gold-rmeld"/);
  assert.equal(/\$0\b/.test(html), false);
});

test('sitemap and llms.txt list the new learn pages and the refreshed Solana date', () => {
  const xml = sitemapXml(LEARN_DEC23_ISO, '2026-11-22');
  const llms = llmsTxt();
  for (const path of [...NEW_PATHS, REFRESH_PATH]) {
    const lastmod = path === REFRESH_PATH || NEW_PATHS.includes(path as typeof NEW_PATHS[number]) ? LEARN_DEC23_ISO : LEARN_DEC23_ISO;
    assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com${path}</loc><lastmod>${lastmod}</lastmod>`));
    assert.match(llms, new RegExp(path.replace(/\//g, '\\/')));
  }
  assert.equal(xml.includes('/news/ledger/'), false);
  assert.equal(xml.includes('/news/tag/'), false);
});

test('new learn routes and the refreshed Solana page render canonical JSON-LD', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, html: await res.text() };
  };
  try {
    for (const path of [...NEW_PATHS, REFRESH_PATH]) {
      const page = await get(path);
      assert.equal(page.status, 200, path);
      const title = page.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
      assert.match(title, /commodity/i, title);
      assert.ok(title.length <= 60, `${path} ${title.length}: ${title}`);
      const description = page.html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
      assert.ok(description.length > 0 && description.length <= 155, `${path} description`);
      assert.match(page.html, new RegExp(`<link rel="canonical" href="https://thereservewatch\\.com${path}">`));
      assert.match(page.html, /property="og:title"/);
      assert.match(page.html, /property="og:description"/);
      assert.match(page.html, /property="og:image" content="https:\/\/thereservewatch\.com\/og-share\.png"/);
      assert.match(page.html, /name="twitter:card" content="summary_large_image"/);
      assert.match(page.html, /name="twitter:title"/);
      assert.match(page.html, /name="twitter:description"/);
      const blocks = jsonLd(page.html);
      const article = blocks.find(b => b['@type'] === 'Article');
      const faq = blocks.find(b => b['@type'] === 'FAQPage');
      assert.ok(article, `${path} Article`);
      assert.equal(article?.dateModified, LEARN_DEC23_ISO);
      const publisher = article?.publisher as { name?: string } | undefined;
      assert.equal(publisher?.name, 'ReserveWatch');
      assert.ok(faq, `${path} FAQPage`);
      assert.ok(Array.isArray(faq?.mainEntity) && (faq?.mainEntity as unknown[]).length >= 4);
      assert.equal(GRADE_WORDS.test(page.html.replace(/<[^>]+>/g, ' ')), false, path);
      assert.equal(/Peak Academic|OnchainAccord/i.test(page.html), false, path);
    }

    const paxg = await get('/learn/verify-paxg-reserves-on-chain');
    const first = paxg.html.match(/<p class="notice">([\s\S]*?)<\/p>/)?.[1] ?? '';
    assert.match(first, /To verify PAXG commodity reserves on-chain/);
    assert.match(paxg.html, /Last reviewed: Dec 23, 2026/);

    const gold = await get('/learn/xrpl-gold-commodity-tokens');
    const goldFirst = gold.html.match(/<p class="notice">([\s\S]*?)<\/p>/)?.[1] ?? '';
    assert.match(goldFirst, /The tokenized gold commodity tokens ReserveWatch tracks on the XRP Ledger/);
    assert.match(gold.html, /Not measured/);
    assert.match(gold.html, /Last reviewed: Dec 23, 2026/);

    const sol = await get(REFRESH_PATH);
    assert.match(sol.html, /Last reviewed: Dec 23, 2026/);
    assert.match(sol.html, /PAXG on Solana supply/);
    assert.match(sol.html, /XAUT0 Solana reserves/);
    assert.match(sol.html, /VNXAU on Solana vs\. Stellar/);
    const solArticle = jsonLd(sol.html).find(b => b['@type'] === 'Article');
    assert.equal(solArticle?.datePublished, '2026-12-08');
    assert.equal(solArticle?.dateModified, LEARN_DEC23_ISO);

    const hub = await get('/learn');
    for (const path of [...NEW_PATHS, REFRESH_PATH]) assert.match(hub.html, new RegExp(`href="${path}"`));
    const goldPage = await get('/gold');
    assert.match(goldPage.html, /href="\/learn\/xrpl-gold-commodity-tokens"/);
    assert.match(goldPage.html, /href="\/learn\/verify-paxg-reserves-on-chain"/);
    const faq = await get('/faq');
    assert.match(faq.html, /href="\/learn\/verify-paxg-reserves-on-chain"/);
    const full = await get('/llms-full.txt');
    for (const path of NEW_PATHS) assert.match(full.html, new RegExp(path.replace(/\//g, '\\/')));
    const sitemap = await get('/sitemap.xml');
    for (const path of [...NEW_PATHS, REFRESH_PATH]) {
      assert.match(sitemap.html, new RegExp(`<loc>https://thereservewatch\\.com${path}</loc><lastmod>${LEARN_DEC23_ISO}</lastmod>`));
    }
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
