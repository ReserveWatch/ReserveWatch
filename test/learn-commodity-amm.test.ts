import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { LEARN_DEC9_ISO, LEARN_DEC9_LINE, LEARN_GUIDES } from '../src/content/learn.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const NEW_PATHS = ['/learn/what-are-commodity-tokens', '/learn/xrpl-amm-commodity-tokens'] as const;
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;

function jsonLd(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]) as Record<string, unknown>);
}

test('new commodity and AMM guides are dated, titled, and issuer-neutral', () => {
  for (const slug of ['what-are-commodity-tokens', 'xrpl-amm-commodity-tokens']) {
    const g = LEARN_GUIDES.find(x => x.slug === slug);
    assert.ok(g, slug);
    assert.match(g!.title, /commodity/i);
    assert.ok(g!.title.length <= 60, `${slug} title ${g!.title.length}: ${g!.title}`);
    assert.ok(g!.description.length > 0 && g!.description.length <= 155, `${slug} description ${g!.description.length}`);
    assert.equal(g!.datePublished, LEARN_DEC9_ISO);
    assert.equal(g!.dateModified, LEARN_DEC9_ISO);
    assert.equal(g!.dateline, LEARN_DEC9_LINE);
    const html = g!.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.equal(GRADE_WORDS.test(text), false, `${slug} ${text.match(GRADE_WORDS)?.[0]}`);
    assert.equal(/Peak Academic|OnchainAccord/i.test(text), false, slug);
    assert.equal(/vault was verified|reserves were verified|audit was verified/i.test(text), false, slug);
    const faq = g!.faq?.({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' }) ?? [];
    assert.ok(faq.length >= 4 && faq.length <= 6, `${slug} faq ${faq.length}`);
    assert.equal(GRADE_WORDS.test(faq.map(f => `${f.q} ${f.a}`).join(' ')), false, slug);
  }
  const what = LEARN_GUIDES.find(g => g.slug === 'what-are-commodity-tokens')!;
  const whatHtml = what.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
  for (const href of ['/ledger/all', '/ledger/solana', '/ledger/stellar', '/ledger/ethereum', '/learn/solana-commodity-token-supply', '/learn/ethereum-commodity-token-supply', '/learn/stellar-gold-supply', '/learn/attestation-vs-audit-vs-proof-of-reserves', '/attestations', '/learn/commodity-token-redemption', '/learn/clawback-freeze-trust-lines', '/learn/peg-vs-spot', '/methodology', '/commodities', '/gold', '/silver', '/platinum', '/diamonds', 'https://www.law.cornell.edu/uscode/text/7/1a', 'https://www.cftc.gov/LearnandProtect/digitalassets/index.htm', 'https://www.paxos.com/assets/paxg', 'https://gold.tether.to/', 'https://www.lbma.org.uk/good-delivery/about-good-delivery', 'https://xrpl.org/docs/concepts/tokens', 'https://developers.stellar.org/docs/tokens', 'https://solana.com/docs/tokens', 'https://ethereum.org/developers/docs/standards/tokens/erc-20/']) {
    assert.ok(whatHtml.includes(href), href);
  }

  const amm = LEARN_GUIDES.find(g => g.slug === 'xrpl-amm-commodity-tokens')!;
  const ammHtml = amm.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
  for (const href of ['/ledger/all', '/token/meld-gld', '/token/meld-slv', '/learn/peg-vs-spot', '/learn/what-are-commodity-tokens', '/learn/attestation-vs-audit-vs-proof-of-reserves', '/learn/commodity-token-redemption', '/learn/clawback-freeze-trust-lines', '/learn/xrpl-freeze-clawback-escrow', '/learn/xrpl-lending-loans-collateral', '/learn/xrpl-lending-vault-glossary', 'https://xrpl.org/docs/concepts/tokens/decentralized-exchange/automated-market-makers', 'https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/path-and-order-book-methods/amm_info', 'https://xrpl.org/docs/references/protocol/transactions/types/ammclawback', 'https://xrpl.org/resources/known-amendments', 'https://github.com/XRPLF/XRPL-Standards/tree/master/XLS-0030-automated-market-maker']) {
    assert.ok(ammHtml.includes(href), href);
  }
  assert.match(ammHtml, /2024-03-22/);
  assert.match(ammHtml, /2025-01-30/);
  assert.match(ammHtml, /Example only/);
});

test('refreshed peg vs spot page is dated 2026-12-09 and links the new guides', () => {
  const peg = LEARN_GUIDES.find(g => g.slug === 'peg-vs-spot');
  assert.ok(peg);
  assert.match(peg!.title, /commodity/i);
  assert.equal(/XRPL/.test(peg!.title), false);
  assert.equal(peg!.datePublished, '2026-10-31');
  assert.equal(peg!.dateModified, LEARN_DEC9_ISO);
  assert.equal(peg!.dateline, LEARN_DEC9_LINE);
  const html = peg!.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
  assert.match(html, /2026-12-09/);
  assert.match(html, /href="\/learn\/what-are-commodity-tokens"/);
  assert.match(html, /href="\/learn\/xrpl-amm-commodity-tokens"/);
  assert.match(html, /https:\/\/www\.lbma\.org\.uk\/prices-and-data\/lbma-precious-metal-prices/);
  assert.match(html, /https:\/\/xrpl\.org\/docs\/concepts\/tokens\/decentralized-exchange\/automated-market-makers/);
  assert.equal(GRADE_WORDS.test(html.replace(/<[^>]+>/g, ' ')), false);
});

test('sitemap and llms.txt list the new learn pages and the refreshed peg date', () => {
  const xml = sitemapXml('2026-12-09', '2026-11-22');
  const llms = llmsTxt();
  for (const path of [...NEW_PATHS, '/learn/peg-vs-spot']) {
    assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com${path}</loc><lastmod>${LEARN_DEC9_ISO}</lastmod>`));
    assert.match(llms, new RegExp(path.replace(/\//g, '\\/')));
  }
  assert.equal(xml.includes('/news/ledger/'), false);
  assert.equal(xml.includes('/news/tag/'), false);
});

test('new learn routes and the refreshed peg page render canonical JSON-LD', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, html: await res.text() };
  };
  try {
    for (const path of NEW_PATHS) {
      const page = await get(path);
      assert.equal(page.status, 200, path);
      const title = page.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
      assert.match(title, /commodity/i, title);
      assert.match(page.html, new RegExp(`<link rel="canonical" href="https://thereservewatch\\.com${path}">`));
      assert.match(page.html, /property="og:title"/);
      assert.match(page.html, /property="og:description"/);
      assert.match(page.html, /name="twitter:card" content="summary_large_image"/);
      assert.match(page.html, new RegExp(LEARN_DEC9_LINE.replace(/[.]/g, '\\.')));
      const blocks = jsonLd(page.html);
      const article = blocks.find(b => b['@type'] === 'Article');
      const faq = blocks.find(b => b['@type'] === 'FAQPage');
      assert.ok(article, `${path} Article`);
      assert.equal(article?.dateModified, LEARN_DEC9_ISO);
      const publisher = article?.publisher as { name?: string } | undefined;
      assert.equal(publisher?.name, 'ReserveWatch');
      assert.ok(faq, `${path} FAQPage`);
      assert.ok(Array.isArray(faq?.mainEntity) && (faq?.mainEntity as unknown[]).length >= 4);
    }

    const peg = await get('/learn/peg-vs-spot');
    assert.equal(peg.status, 200);
    assert.match(peg.html, /Last reviewed: Dec 9, 2026/);
    assert.match(peg.html, /2026-12-09/);
    const pegLd = jsonLd(peg.html).find(b => b['@type'] === 'Article');
    assert.equal(pegLd?.datePublished, '2026-10-31');
    assert.equal(pegLd?.dateModified, LEARN_DEC9_ISO);

    const hub = await get('/learn');
    assert.match(hub.html, /href="\/learn\/what-are-commodity-tokens"/);
    assert.match(hub.html, /href="\/learn\/xrpl-amm-commodity-tokens"/);
    const home = await get('/');
    assert.match(home.html, /href="\/learn\/what-are-commodity-tokens"/);
    const commodities = await get('/commodities');
    assert.match(commodities.html, /href="\/learn\/what-are-commodity-tokens"/);
    const gold = await get('/gold');
    assert.match(gold.html, /href="\/learn\/what-are-commodity-tokens"/);
    for (const locale of ['es', 'ja', 'ko'] as const) {
      const localHome = await get(`/${locale}`);
      assert.match(localHome.html, new RegExp(`href="/${locale}/learn/what-are-commodity-tokens"`), locale);
      const localCommodities = await get(`/${locale}/commodities`);
      assert.match(localCommodities.html, new RegExp(`href="/${locale}/learn/what-are-commodity-tokens"`), locale);
      const localGold = await get(`/${locale}/gold`);
      assert.match(localGold.html, new RegExp(`href="/${locale}/learn/what-are-commodity-tokens"`), locale);
    }
    const redeem = await get('/learn/commodity-token-redemption');
    assert.match(redeem.html, /href="\/learn\/what-are-commodity-tokens"/);
    const gloss = await get('/learn/glossary');
    assert.match(gloss.html, /id="commodity-token"/);
    assert.match(gloss.html, /href="\/learn\/xrpl-amm-commodity-tokens"/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
