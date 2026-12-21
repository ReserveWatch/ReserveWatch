import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { presentAttestation } from '../src/content/attestations.ts';
import { LEARN_DEC16_ISO, LEARN_DEC16_LINE, answerTableHtml, type LiveAnswer } from '../src/content/learn-dec16.ts';
import { LEARN_ATTESTATION_DATE, LEARN_ATTESTATION_REVIEWED } from '../src/content/learn-attestation.ts';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const PATHS = ['/learn/check-xrpl-gold-token-backing', '/learn/stellar-gold-commodity-tokens', '/learn/xrpl-silver-commodity-tokens'] as const;
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;
const CTX = { lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' };

function jsonLd(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]) as Record<string, unknown>);
}

function blank(): LiveAnswer {
  return {
    supply: null, requireAuth: null, globalFreeze: null, clawback: null, noFreeze: null,
    pegPct: null, pegReliable: null, pegThin: null, spotUnsupported: null,
  };
}

test('Dec 16 answer pages are dated, titled, and issuer-neutral', () => {
  for (const slug of ['check-xrpl-gold-token-backing', 'stellar-gold-commodity-tokens', 'xrpl-silver-commodity-tokens']) {
    const g = LEARN_GUIDES.find(x => x.slug === slug);
    assert.ok(g, slug);
    assert.match(g!.title, /commodity/i);
    assert.ok(g!.title.length <= 60, `${slug} title ${g!.title.length}: ${g!.title}`);
    assert.ok(g!.description.length > 0 && g!.description.length <= 155, `${slug} description ${g!.description.length}`);
    assert.equal(g!.datePublished, LEARN_DEC16_ISO);
    assert.equal(g!.dateModified, LEARN_DEC16_ISO);
    assert.equal(g!.dateline, LEARN_DEC16_LINE);
    const html = g!.body(CTX);
    const text = html.replace(/<[^>]+>/g, ' ');
    assert.equal(GRADE_WORDS.test(text), false, `${slug} ${text.match(GRADE_WORDS)?.[0]}`);
    assert.equal(/Peak Academic|OnchainAccord/i.test(text), false, slug);
    assert.equal(/vault was verified|reserves were verified|audit was verified|Verified seal/i.test(text), false, slug);
    const faq = g!.faq?.(CTX) ?? [];
    assert.ok(faq.length >= 4 && faq.length <= 6, `${slug} faq ${faq.length}`);
    assert.equal(GRADE_WORDS.test(faq.map(f => `${f.q} ${f.a}`).join(' ')), false, slug);
  }

  const gold = LEARN_GUIDES.find(g => g.slug === 'check-xrpl-gold-token-backing')!;
  const goldHtml = gold.body(CTX);
  assert.match(goldHtml, /To check whether a tokenized gold commodity token on the XRP Ledger is backed/);
  for (const href of ['/gold', '/attestations', '/faq', '/learn/attestation-vs-audit-vs-proof-of-reserves', '/learn/clawback-freeze-trust-lines', '/learn/commodity-token-redemption', '/methodology', '/token/meld-gld', '/token/assetiko-xaua', '/token/bpg-xau', '/token/unlisted-gold-rmeld', 'https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/ripplestate', 'https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/account-methods/gateway_balances', 'https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes', 'https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens', 'https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/accountroot']) {
    assert.ok(goldHtml.includes(href), href);
  }

  const stellar = LEARN_GUIDES.find(g => g.slug === 'stellar-gold-commodity-tokens')!;
  const stellarHtml = stellar.body(CTX);
  assert.match(stellarHtml, /gold commodity tokens ReserveWatch tracks on Stellar/);
  assert.match(stellarHtml, /not added/);
  for (const href of ['/gold', '/ledger/stellar', '/ledger/all', '/token/stellar-vnxau', '/token/stellar-xaum', '/token/stellar-assetiko-xaua', '/token/stellar-wisdomtree-gold', '/token/stellar-zeam-xauz', '/token/stellar-unitedcoin-ucc', '/token/stellar-mintx-gold', '/token/solana-vnxau', '/token/solana-xaum', '/learn/stellar-gold-supply', '/attestations', '/learn/clawback-freeze-trust-lines', 'https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets', 'https://developers.stellar.org/docs/tokens/control-asset-access', 'https://stellar.expert']) {
    assert.ok(stellarHtml.includes(href), href);
  }
  assert.equal(stellarHtml.includes('balances.authorized'), false);

  const silver = LEARN_GUIDES.find(g => g.slug === 'xrpl-silver-commodity-tokens')!;
  const silverHtml = silver.body(CTX);
  assert.match(silverHtml, /tokenized silver commodity tokens ReserveWatch tracks on the XRP Ledger/i);
  for (const href of ['/silver', '/token/assetiko-xaga', '/token/meld-slv', '/learn/peg-vs-spot', '/learn/xrpl-amm-commodity-tokens', '/learn/clawback-freeze-trust-lines', '/attestations', '/faq', 'https://www.lbma.org.uk/prices-and-data/precious-metal-prices', 'https://xrpl.org/docs/concepts/tokens/decentralized-exchange/automated-market-makers']) {
    assert.ok(silverHtml.includes(href), href);
  }
});

test('a missing reading renders Not measured and a supplied reading is shown', () => {
  const live = new Map<string, LiveAnswer>();
  for (const id of ['meld-gld', 'assetiko-xaua', 'bpg-xau', 'unlisted-gold-rmeld', 'stellar-vnxau', 'assetiko-xaga', 'meld-slv']) {
    live.set(id, { ...blank(), supply: id === 'meld-gld' ? 12345.67 : null });
  }
  const gold = answerTableHtml('check-xrpl-gold-token-backing', live, '2026-12-16');
  assert.match(gold, /12,345\.67/);
  assert.match(gold, /Not measured/);
  assert.match(gold, /href="\/token\/meld-gld"/);
  assert.match(gold, /href="\/token\/assetiko-xaua"/);
  assert.match(gold, /href="\/token\/bpg-xau"/);
  assert.match(gold, /href="\/token\/unlisted-gold-rmeld"/);

  const stellar = answerTableHtml('stellar-gold-commodity-tokens', live, '2026-12-16');
  const vnx = presentAttestation('stellar-vnxau', '2026-12-16');
  assert.match(stellar, /Not measured/);
  assert.match(stellar, /href="\/token\/stellar-xaum"/);
  if (vnx.officialReportUrl) assert.ok(stellar.includes(vnx.officialReportUrl), vnx.officialReportUrl);

  const silver = answerTableHtml('xrpl-silver-commodity-tokens', live, '2026-12-16');
  assert.match(silver, /Not measured/);
  assert.match(silver, /href="\/token\/assetiko-xaga"/);
  assert.match(silver, /href="\/token\/meld-slv"/);
  assert.equal(/\$0\b/.test(gold + stellar + silver), false);
});

test('sitemap and llms.txt list the new learn pages and the refreshed attestation date', () => {
  const xml = sitemapXml('2026-12-16', '2026-11-22');
  const llms = llmsTxt();
  for (const path of PATHS) {
    assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com${path}</loc><lastmod>${LEARN_DEC16_ISO}</lastmod>`));
    assert.match(llms, new RegExp(path.replace(/\//g, '\\/')));
  }
  assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com/learn/attestation-vs-audit-vs-proof-of-reserves</loc><lastmod>${LEARN_ATTESTATION_REVIEWED}</lastmod>`));
  assert.equal(xml.includes('/news/ledger/'), false);
  assert.equal(xml.includes('/news/tag/'), false);
});

test('new learn routes and the refreshed attestation page render canonical JSON-LD', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, html: await res.text() };
  };
  try {
    for (const path of PATHS) {
      const page = await get(path);
      assert.equal(page.status, 200, path);
      const title = page.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
      assert.match(title, /commodity/i, title);
      assert.ok(title.length <= 60, `${path} ${title.length}: ${title}`);
      assert.match(page.html, new RegExp(`<link rel="canonical" href="https://thereservewatch\\.com${path}">`));
      assert.match(page.html, /property="og:title"/);
      assert.match(page.html, /property="og:description"/);
      assert.match(page.html, /name="twitter:card" content="summary_large_image"/);
      assert.match(page.html, /name="twitter:title"/);
      assert.match(page.html, new RegExp(LEARN_DEC16_LINE.replace(/[.]/g, '\\.')));
      const blocks = jsonLd(page.html);
      const article = blocks.find(b => b['@type'] === 'Article');
      const faq = blocks.find(b => b['@type'] === 'FAQPage');
      assert.ok(article, `${path} Article`);
      assert.equal(article?.dateModified, LEARN_DEC16_ISO);
      assert.equal(article?.datePublished, LEARN_DEC16_ISO);
      const publisher = article?.publisher as { name?: string } | undefined;
      assert.equal(publisher?.name, 'ReserveWatch');
      assert.ok(faq, `${path} FAQPage`);
      assert.ok(Array.isArray(faq?.mainEntity) && (faq?.mainEntity as unknown[]).length >= 4);
      assert.equal(GRADE_WORDS.test(page.html.replace(/<[^>]+>/g, ' ')), false, path);
    }

    const stellar = await get('/learn/stellar-gold-commodity-tokens');
    assert.match(stellar.html, /Not measured/);
    assert.match(stellar.html, /The gold commodity tokens ReserveWatch tracks on Stellar/);
    const gold = await get('/learn/check-xrpl-gold-token-backing');
    const first = gold.html.match(/<p class="notice">([\s\S]*?)<\/p>/)?.[1] ?? '';
    assert.match(first, /To check whether a tokenized gold commodity token on the XRP Ledger is backed/);
    const silver = await get('/learn/xrpl-silver-commodity-tokens');
    assert.match(silver.html, /The tokenized silver commodity tokens ReserveWatch tracks/);

    const attest = await get('/learn/attestation-vs-audit-vs-proof-of-reserves');
    assert.equal(attest.status, 200);
    assert.match(attest.html, /A tokenized gold attestation and an audit are different reports/);
    assert.match(attest.html, /Last reviewed: Dec 16, 2026/);
    assert.match(attest.html, /https:\/\/www\.aicpa-cima\.com\/resources\/landing\/attestation-standards/);
    assert.match(attest.html, /https:\/\/pcaobus\.org\/oversight\/standards\/auditing-standards/);
    assert.match(attest.html, /ISAE 3000/);
    assert.match(attest.html, /ISRS 4400/);
    assert.match(attest.html, /href="\/learn\/check-xrpl-gold-token-backing"/);
    assert.match(attest.html, /href="\/learn\/stellar-gold-commodity-tokens"/);
    assert.match(attest.html, /href="\/learn\/xrpl-silver-commodity-tokens"/);
    assert.match(attest.html, /href="\/learn\/commodity-token-redemption"/);
    assert.match(attest.html, /href="\/attestations"/);
    const title = attest.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.match(title, /commodity/i);
    assert.ok(title.length <= 60, title);
    const article = jsonLd(attest.html).find(b => b['@type'] === 'Article');
    assert.equal(article?.datePublished, LEARN_ATTESTATION_DATE);
    assert.equal(article?.dateModified, LEARN_ATTESTATION_REVIEWED);

    const hub = await get('/learn');
    for (const path of PATHS) assert.match(hub.html, new RegExp(`href="${path}"`));
    const goldPage = await get('/gold');
    assert.match(goldPage.html, /href="\/learn\/check-xrpl-gold-token-backing"/);
    assert.match(goldPage.html, /href="\/learn\/stellar-gold-commodity-tokens"/);
    const silverPage = await get('/silver');
    assert.match(silverPage.html, /href="\/learn\/xrpl-silver-commodity-tokens"/);
    const full = await get('/llms-full.txt');
    for (const path of PATHS) assert.match(full.html, new RegExp(path.replace(/\//g, '\\/')));
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
