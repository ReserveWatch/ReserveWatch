import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { LEARN_GUIDES, LEARN_REVIEWED_ISO, LEARN_REVIEWED_LINE } from '../src/content/learn.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const NEW_PATHS = ['/learn/how-diamond-tokenization-works', '/learn/commodity-token-redemption'] as const;
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;

function jsonLd(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]) as Record<string, unknown>);
}

test('new evergreen guides are dated, issuer-neutral, and inside the title limit', () => {
  for (const slug of ['how-diamond-tokenization-works', 'commodity-token-redemption']) {
    const g = LEARN_GUIDES.find(x => x.slug === slug);
    assert.ok(g, slug);
    assert.match(g!.title, /commodity/i);
    const head = g!.title.replace(/ · ReserveWatch$/, '');
    assert.equal(head.includes('Commodity'), head.startsWith('Commodity'), head);
    assert.ok(g!.title.length <= 60, `${slug} title ${g!.title.length}: ${g!.title}`);
    assert.ok(g!.description.length > 0 && g!.description.length <= 155, `${slug} description ${g!.description.length}`);
    assert.equal(g!.datePublished, LEARN_REVIEWED_ISO);
    if (slug === 'how-diamond-tokenization-works') {
      assert.equal(g!.dateModified, '2026-12-30');
      assert.equal(g!.dateline, 'Last reviewed: Dec 30, 2026');
    } else {
      assert.equal(g!.dateModified, LEARN_REVIEWED_ISO);
      assert.equal(g!.dateline, LEARN_REVIEWED_LINE);
    }
    const html = g!.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.equal(GRADE_WORDS.test(text), false, slug);
    assert.equal(/Peak Academic|OnchainAccord/i.test(text), false, slug);
    assert.equal(/vault was verified|reserves were verified|audit was verified/i.test(text), false, slug);
    const faq = g!.faq?.({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' }) ?? [];
    assert.ok(faq.length >= 4 && faq.length <= 6, `${slug} faq ${faq.length}`);
    assert.equal(GRADE_WORDS.test(faq.map(f => `${f.q} ${f.a}`).join(' ')), false, slug);
  }
  const diamond = LEARN_GUIDES.find(g => g.slug === 'how-diamond-tokenization-works')!;
  const diamondHtml = diamond.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
  for (const href of ['/diamonds', '/commodities', '/learn/what-are-commodity-tokens', '/learn/commodity-token-redemption', '/learn/independent-proof-of-reserves-commodity-tokens', '/learn/peg-vs-spot', '/learn/attestation-vs-audit-vs-proof-of-reserves', '/learn/unverified-listings', '/learn/clawback-freeze-trust-lines', '/learn/glossary', '/methodology', '/ledger/all', 'https://www.gia.edu/gem-lab', 'https://4cs.gia.edu/', 'https://ctrl-alt.co', 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/crypto-asset-securities', 'https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-23']) {
    assert.ok(diamondHtml.includes(href), href);
  }
  assert.match(diamondHtml, /How does diamond tokenization work\?/);
  assert.match(diamondHtml, /Can diamonds be tokenized\?/);
  assert.match(diamondHtml, /What are the valuation risks of diamond-backed tokens\?/);
  assert.equal(/diamond standard/i.test(diamondHtml), false);

  const redeem = LEARN_GUIDES.find(g => g.slug === 'commodity-token-redemption')!;
  const redeemHtml = redeem.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
  for (const href of ['/gold', '/silver', '/platinum', '/compare/paxg-vs-xaut', '/token/ethereum-paxg', '/token/ethereum-xaut', '/token/solana-paxg', '/learn/peg-vs-spot', '/learn/attestation-vs-audit-vs-proof-of-reserves', '/attestations', '/ledger/all', '/ledger/ethereum', '/ledger/solana', '/ledger/stellar', 'https://www.paxos.com/terms-and-conditions/pax-gold-terms-conditions', 'https://support.paxos.com/articles/5590384005-pax-gold-paxg-overview', 'https://gold.tether.to/faq', 'https://gold.tether.to/legal/termsofservice', 'https://xrpl.org/docs/concepts/accounts/account-types', 'https://www.dfs.ny.gov/industry_guidance/industry_letters/il20220608_issuance_stablecoins']) {
    assert.ok(redeemHtml.includes(href), href);
  }
  assert.match(redeemHtml, /U\.S\. dollar-backed stablecoins/);
  assert.match(redeemHtml, /retrieved Dec 2026/);
});

test('sitemap and llms.txt list the new learn pages and the refreshed clawback date', () => {
  const xml = sitemapXml('2026-12-02', '2026-11-22');
  const llms = llmsTxt();
  for (const path of [...NEW_PATHS, '/learn/clawback-freeze-trust-lines']) {
    const lastmod = path === '/learn/how-diamond-tokenization-works' ? '2026-12-30' : LEARN_REVIEWED_ISO;
    assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com${path}</loc><lastmod>${lastmod}</lastmod>`));
    assert.match(llms, new RegExp(path.replace(/\//g, '\\/')));
  }
  assert.equal(xml.includes('/news/ledger/'), false);
  assert.equal(xml.includes('/news/tag/'), false);
});

test('new learn routes and the refreshed clawback page render canonical JSON-LD', async () => {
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
      const head = title.replace(/ · ReserveWatch$/, '');
      assert.equal(head.includes('Commodity'), head.startsWith('Commodity'), title);
      assert.match(page.html, new RegExp(`<link rel="canonical" href="https://thereservewatch\\.com${path}">`));
      assert.match(page.html, /property="og:image" content="https:\/\/thereservewatch\.com\/og-share\.png"/);
      assert.match(page.html, /name="twitter:card" content="summary_large_image"/);
      const reviewed = path === '/learn/how-diamond-tokenization-works' ? 'Last reviewed: Dec 30, 2026' : LEARN_REVIEWED_LINE;
      const modified = path === '/learn/how-diamond-tokenization-works' ? '2026-12-30' : LEARN_REVIEWED_ISO;
      assert.match(page.html, new RegExp(reviewed.replace(/[.]/g, '\\.')));
      const blocks = jsonLd(page.html);
      const article = blocks.find(b => b['@type'] === 'Article');
      const faq = blocks.find(b => b['@type'] === 'FAQPage');
      assert.ok(article, `${path} Article`);
      assert.equal(article?.datePublished, LEARN_REVIEWED_ISO);
      assert.equal(article?.dateModified, modified);
      const publisher = article?.publisher as { name?: string } | undefined;
      assert.equal(publisher?.name, 'ReserveWatch');
      assert.ok(faq, `${path} FAQPage`);
      assert.ok(Array.isArray(faq?.mainEntity) && (faq?.mainEntity as unknown[]).length >= 4);
    }

    const claw = await get('/learn/clawback-freeze-trust-lines');
    assert.equal(claw.status, 200);
    const clawTitle = claw.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.match(clawTitle, /Commodity/);
    assert.match(claw.html, /Last reviewed: Dec 2, 2026/);
    assert.match(claw.html, /DeepFreeze amendment/);
    assert.match(claw.html, /2025-05-04/);
    assert.match(claw.html, /2024-02-08/);
    assert.match(claw.html, /AUTH_CLAWBACK_ENABLED/);
    assert.match(claw.html, /permanent delegate/i);
    assert.match(claw.html, /href="\/learn\/how-diamond-tokenization-works"/);
    assert.match(claw.html, /href="\/learn\/commodity-token-redemption"/);
    assert.match(claw.html, /href="\/ledger\/solana"/);
    assert.match(claw.html, /href="\/ledger\/stellar"/);
    assert.match(claw.html, /href="\/ledger\/ethereum"/);
    assert.match(claw.html, /href="\/ledger\/all"/);
    const clawLd = jsonLd(claw.html).find(b => b['@type'] === 'Article');
    assert.equal(clawLd?.datePublished, '2026-10-30');
    assert.equal(clawLd?.dateModified, LEARN_REVIEWED_ISO);
    assert.equal((clawLd?.publisher as { name?: string } | undefined)?.name, 'ReserveWatch');

    const hub = await get('/learn');
    assert.match(hub.html, /href="\/learn\/how-diamond-tokenization-works"/);
    assert.match(hub.html, /href="\/learn\/commodity-token-redemption"/);
    const diamonds = await get('/diamonds');
    assert.match(diamonds.html, /href="\/learn\/how-diamond-tokenization-works"/);
    const gold = await get('/gold');
    assert.match(gold.html, /href="\/learn\/commodity-token-redemption"/);
    const compare = await get('/compare/paxg-vs-xaut');
    assert.match(compare.html, /href="\/learn\/commodity-token-redemption"/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
