import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { INDEPENDENT_POR_SLUG, LEARN_DEC30_ISO, LEARN_DEC30_LINE, TOKENIZED_SILVER_SLUG } from '../src/content/learn-dec30.ts';
import { hasLocaleRoute } from '../src/i18n/locales.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const NEW_PATHS = ['/learn/how-tokenized-silver-works', '/learn/independent-proof-of-reserves-commodity-tokens'] as const;
const REFRESH_PATH = '/learn/how-diamond-tokenization-works';
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;
const CTX = { lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' };

function jsonLd(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]) as Record<string, unknown>);
}

test('Dec 30 pages are dated, titled, and issuer-neutral', () => {
  for (const slug of [TOKENIZED_SILVER_SLUG, INDEPENDENT_POR_SLUG]) {
    const g = LEARN_GUIDES.find(x => x.slug === slug);
    assert.ok(g, slug);
    assert.match(g!.title, /commodity/i);
    assert.ok(g!.title.length <= 60, `${slug} title ${g!.title.length}: ${g!.title}`);
    assert.ok(g!.description.length > 0 && g!.description.length <= 155, `${slug} description ${g!.description.length}`);
    assert.equal(g!.datePublished, LEARN_DEC30_ISO);
    assert.equal(g!.dateModified, LEARN_DEC30_ISO);
    assert.equal(g!.dateline, LEARN_DEC30_LINE);
    const html = g!.body(CTX);
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.equal(GRADE_WORDS.test(text), false, `${slug} ${text.match(GRADE_WORDS)?.[0]}`);
    assert.equal(/Peak Academic|OnchainAccord/i.test(text), false, slug);
    assert.equal(/vault was verified|reserves were verified|audit was verified|Verified seal/i.test(text), false, slug);
    const faq = g!.faq?.(CTX) ?? [];
    assert.ok(faq.length >= 4 && faq.length <= 6, `${slug} faq ${faq.length}`);
    assert.equal(GRADE_WORDS.test(faq.map(f => `${f.q} ${f.a}`).join(' ')), false, slug);
    for (const item of faq) assert.ok(html.includes(item.q), `${slug} visible FAQ ${item.q}`);
  }

  const silver = LEARN_GUIDES.find(g => g.slug === TOKENIZED_SILVER_SLUG)!;
  const silverHtml = silver.body(CTX);
  assert.match(silverHtml, /How does tokenized silver work\?/);
  assert.match(silverHtml, /How do people get tokenized silver\?/);
  assert.match(silverHtml, /This is not investment advice/);
  assert.match(silverHtml, /never added across ledgers|not added/i);
  assert.match(silverHtml, /No silver commodity token is tracked on Solana/);
  for (const href of ['/learn/xrpl-silver-commodity-tokens', '/learn/commodity-token-redemption', '/learn/clawback-freeze-trust-lines', '/learn/peg-vs-spot', '/silver', '/token/assetiko-xaga', '/token/meld-slv', '/token/ethereum-xagm', '/token/stellar-unitedcoin-ucs', '/token/stellar-mintx-slvr', '/token/kinesis-kag', '/ledger/ethereum', '/ledger/stellar', '/ledger/kinesis', 'https://xrpl.org/docs/concepts/tokens/fungible-tokens/trust-line-tokens', 'https://ethereum.org/developers/docs/standards/tokens/erc-20/', 'https://solana.com/docs/tokens', 'https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets', 'https://www.lbma.org.uk/prices-and-data/precious-metal-prices', 'https://www.lbma.org.uk/good-delivery/about-good-delivery']) {
    assert.ok(silverHtml.includes(href), href);
  }

  const por = LEARN_GUIDES.find(g => g.slug === INDEPENDENT_POR_SLUG)!;
  const porHtml = por.body(CTX);
  assert.match(porHtml, /What is independent proof of reserves for tokenized gold\?/);
  assert.match(porHtml, /None of these alone is a vault audit/);
  assert.match(porHtml, /does not visit a vault/);
  for (const href of ['/learn/attestation-vs-audit-vs-proof-of-reserves', '/learn/verify-paxg-reserves-on-chain', '/learn/check-xrpl-gold-token-backing', '/independent', '/methodology', '/attestations', '/token/ethereum-paxg', '/token/ethereum-xaut', '/gold', 'https://us.aicpa.org/research/standards/auditattest/ssae', 'https://docs.chain.link/data-feeds/proof-of-reserve', 'https://www.paxos.com/transparency/paxg', 'https://gold.tether.to/reports/', 'https://www.dfs.ny.gov/industry_guidance/industry_letters/il20220608_issuance_stablecoins']) {
    assert.ok(porHtml.includes(href), href);
  }

  const diamond = LEARN_GUIDES.find(g => g.slug === 'how-diamond-tokenization-works')!;
  assert.equal(diamond.dateModified, LEARN_DEC30_ISO);
  const diamondHtml = diamond.body(CTX);
  for (const href of ['/learn/what-are-commodity-tokens', '/learn/commodity-token-redemption', '/learn/independent-proof-of-reserves-commodity-tokens', '/learn/peg-vs-spot']) {
    assert.ok(diamondHtml.includes(href), href);
  }
});

test('sitemap and llms.txt list the Dec 30 pages, and new pages have no locale routes', () => {
  const xml = sitemapXml(LEARN_DEC30_ISO, '2026-11-22');
  const llms = llmsTxt();
  for (const path of [...NEW_PATHS, REFRESH_PATH]) {
    assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com${path}</loc><lastmod>${LEARN_DEC30_ISO}</lastmod>`));
    assert.match(llms, new RegExp(path.replace(/\//g, '\\/')));
  }
  for (const path of NEW_PATHS) {
    assert.equal(hasLocaleRoute(path), false, path);
    assert.equal(xml.includes(`/es${path}`), false, path);
    assert.equal(xml.includes(`/ja${path}`), false, path);
    assert.equal(xml.includes(`/ko${path}`), false, path);
  }
  assert.equal(xml.includes('/news/ledger/'), false);
  assert.equal(xml.includes('/news/tag/'), false);
});

test('new learn routes and the refreshed diamond page render canonical JSON-LD', async () => {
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
      assert.equal(article?.dateModified, LEARN_DEC30_ISO);
      const publisher = article?.publisher as { name?: string } | undefined;
      assert.equal(publisher?.name, 'ReserveWatch');
      assert.ok(faq, `${path} FAQPage`);
      assert.ok(Array.isArray(faq?.mainEntity) && (faq?.mainEntity as unknown[]).length >= 4);
      assert.equal(GRADE_WORDS.test(page.html.replace(/<[^>]+>/g, ' ')), false, path);
      assert.equal(/Peak Academic|OnchainAccord/i.test(page.html), false, path);
      assert.match(page.html, /learn-figures/);
      assert.match(page.html, /Not measured|supply /);
    }

    const silver = await get('/learn/how-tokenized-silver-works');
    const first = silver.html.match(/<p class="notice">([\s\S]*?)<\/p>/)?.[1] ?? '';
    assert.match(first, /How does tokenized silver work\?/);
    assert.match(silver.html, /Last reviewed: Dec 30, 2026/);
    assert.match(silver.html, /href="\/learn\/xrpl-silver-commodity-tokens"/);

    const por = await get('/learn/independent-proof-of-reserves-commodity-tokens');
    const porFirst = por.html.match(/<p class="notice">([\s\S]*?)<\/p>/)?.[1] ?? '';
    assert.match(porFirst, /What is independent proof of reserves for tokenized gold\?/);
    assert.match(por.html, /href="\/independent"/);

    const diamond = await get(REFRESH_PATH);
    assert.match(diamond.html, /Last reviewed: Dec 30, 2026/);
    assert.match(diamond.html, /How does diamond tokenization work\?/);
    assert.match(diamond.html, /Can diamonds be tokenized\?/);
    assert.match(diamond.html, /What are the valuation risks of diamond-backed tokens\?/);
    assert.match(diamond.html, /href="\/learn\/independent-proof-of-reserves-commodity-tokens"/);
    const diamondArticle = jsonLd(diamond.html).find(b => b['@type'] === 'Article');
    assert.equal(diamondArticle?.datePublished, '2026-12-02');
    assert.equal(diamondArticle?.dateModified, LEARN_DEC30_ISO);

    for (const locale of ['es', 'ja', 'ko'] as const) {
      for (const path of NEW_PATHS) {
        const loc = await get(`/${locale}${path}`);
        assert.equal(loc.status, 404, `/${locale}${path}`);
      }
      const locDiamond = await get(`/${locale}${REFRESH_PATH}`);
      assert.equal(locDiamond.status, 200, `/${locale}${REFRESH_PATH}`);
      assert.match(locDiamond.html, /2026-12-30/);
    }

    const hub = await get('/learn');
    for (const path of [...NEW_PATHS, REFRESH_PATH]) assert.match(hub.html, new RegExp(`href="${path}"`));
    const silverHub = await get('/silver');
    assert.match(silverHub.html, /href="\/learn\/how-tokenized-silver-works"/);
    const goldHub = await get('/gold');
    assert.match(goldHub.html, /href="\/learn\/independent-proof-of-reserves-commodity-tokens"/);
    const sitemap = await get('/sitemap.xml');
    for (const path of [...NEW_PATHS, REFRESH_PATH]) {
      assert.match(sitemap.html, new RegExp(`<loc>https://thereservewatch\\.com${path}</loc><lastmod>${LEARN_DEC30_ISO}</lastmod>`));
    }
    for (const path of NEW_PATHS) {
      assert.equal(sitemap.html.includes(`/es${path}`), false);
    }
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
