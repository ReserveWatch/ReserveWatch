import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { app } from '../src/server.ts';
import { COMPARE_BANNED, COMPARE_PATH, compareTableHtml } from '../src/content/compare-paxg-xaut.ts';
import { LEARN_ATTESTATION_PATH, registryTableHtml } from '../src/content/learn-attestation.ts';
import { loadReport, reportCsv, reportJsonPayload, supplyCell, REPORTS_PATH } from '../src/content/reports.ts';
import { endSentence, productAttestation } from '../src/content/attestation-fields.ts';
import { paxgLivePorFaq, xautLastAttestedFaq } from '../src/content/token-faqs.ts';
import { developersPage } from '../src/developers.ts';
import fs from 'node:fs';
import { sitemapXml } from '../src/seo.ts';
import { XMLParser } from './xml-parser.ts';

const decode = (s: string) => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>');

async function withServer(fn: (get: (path: string) => Promise<{ status: number; html: string }>) => Promise<void>) {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    const get = async (path: string) => {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      return { status: res.status, html: await res.text() };
    };
    await fn(get);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

function jsonLdBlocks(html: string): object[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
}

test('PAXG vs XAUT comparison is generated from the registry and stays neutral', async () => {
  const asOf = '2026-12-01';
  const table = compareTableHtml(asOf);
  const paxg = productAttestation('PAXG', asOf);
  const xaut = productAttestation('XAUT', asOf);
  assert.ok(paxg && xaut);
  assert.match(table, new RegExp(paxg.reserveDate ?? 'Not stated on file'));
  assert.match(table, new RegExp(xaut.issuer.replace(/[()]/g, '\\$&')));
  assert.equal(COMPARE_BANNED.test(table), false);
  await withServer(async get => {
    const page = await get(COMPARE_PATH);
    assert.equal(page.status, 200);
    assert.equal(COMPARE_BANNED.test(page.html), false);
    assert.match(page.html, /Does PAXG have a live proof-of-reserves feed\?/);
    assert.match(page.html, /When was XAUT last attested\?/);
    assert.match(page.html, new RegExp(`As of ${asOf}|As of 2026-`));
    const ld = jsonLdBlocks(page.html);
    const faq = ld.find(block => (block as { '@type'?: string })['@type'] === 'FAQPage') as { mainEntity: { acceptedAnswer: { text: string } }[] };
    assert.ok(faq);
    for (const item of faq.mainEntity) {
      assert.equal(/<[^>]+>/.test(item.acceptedAnswer.text), false, item.acceptedAnswer.text);
    }
    assert.match(page.html, /hreflang="es"/);
    assert.match(page.html, /hreflang="x-default"/);
  });
});

test('the attestation explainer has a dated registry table and valid FAQ JSON-LD', async () => {
  const asOf = '2026-12-01';
  const table = registryTableHtml(asOf);
  assert.match(table, /solana-paxg/);
  assert.match(table, /solana-xaut0/);
  assert.match(table, /Not measured/);
  await withServer(async get => {
    const page = await get(LEARN_ATTESTATION_PATH);
    assert.equal(page.status, 200);
    assert.match(page.html, /ISAE 3000/);
    assert.match(page.html, /ISRS 4400/);
    assert.match(page.html, /As of 202[67]-/);
    assert.match(page.html, /PAXG/);
    const faq = jsonLdBlocks(page.html).find(block => (block as { '@type'?: string })['@type'] === 'FAQPage') as { mainEntity: { acceptedAnswer: { text: string } }[] };
    assert.ok(faq);
    for (const item of faq.mainEntity) {
      assert.equal(/<[^>]+>/.test(item.acceptedAnswer.text), false);
      assert.match(item.acceptedAnswer.text, /As of 202[67]-/);
    }
  });
});

test('PAXG and XAUT token pages carry dated FAQ answers from the registry', async () => {
  const asOf = '2026-12-01';
  assert.match(paxgLivePorFaq(asOf).a, /As of 2026-12-01/);
  assert.match(xautLastAttestedFaq(asOf).a, /As of 2026-12-01/);
  await withServer(async get => {
    const pax = await get('/token/solana-paxg');
    assert.equal(pax.status, 200);
    assert.match(pax.html, /Does PAXG have a live proof-of-reserves feed\?/);
    assert.match(pax.html, /As of 202[67]-/);
    const faq = jsonLdBlocks(pax.html).find(block => (block as { '@type'?: string })['@type'] === 'FAQPage') as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
    assert.ok(faq);
    assert.ok(faq.mainEntity.some(item => item.name.includes('live proof-of-reserves feed')));
    const xaut = await get('/token/solana-xaut0');
    assert.equal(xaut.status, 200);
    assert.match(xaut.html, /When was XAUT last attested\?/);
  });
});

test('the November 2026 report never sums across chains and uses the reuse note', async () => {
  const report = loadReport('2026-11');
  assert.ok(report);
  assert.equal(report.reuse, 'reuse-note');
  const ledgers = new Set(report.supplies.map(row => row.ledger));
  assert.ok(ledgers.has('XRPL'));
  assert.ok(ledgers.has('Solana'));
  const measured = report.supplies.filter(row => row.circulating != null);
  assert.ok(measured.every(row => row.ledger === 'XRPL'));
  assert.ok(report.supplies.some(row => row.ledger === 'Solana' && row.circulating == null && supplyCell(row) === 'Not measured'));
  const csv = reportCsv(report);
  assert.match(csv, /reuse note/i);
  assert.match(csv, /not licensed CC BY 4\.0/i);
  const json = JSON.stringify(reportJsonPayload(report));
  assert.match(json, /reuse note/i);
  assert.match(json, /not licensed CC BY 4\.0/i);
  await withServer(async get => {
    const index = await get(REPORTS_PATH);
    assert.equal(index.status, 200);
    assert.match(index.html, /November 2026/);
    const page = await get('/reports/2026-11');
    assert.equal(page.status, 200);
    assert.match(page.html, /Not measured/);
    assert.match(page.html, /never added across ledgers|are not added to other ledgers/i);
    assert.match(page.html, /not licensed CC BY 4\.0|not a Creative Commons licence/i);
    assert.match(page.html, /license#reuse-note/);
    const file = await get('/reports/2026-11.json');
    assert.equal(file.status, 200);
    const body = JSON.parse(file.html);
    assert.equal(body.supplies.some((row: { circulating: number | null; ledger: string }) => row.ledger === 'Solana' && row.circulating === 0), false);
  });
});

test('a firm name that already ends with a period does not gain a second one', async () => {
  assert.equal(endSentence('KPMG LLP'), 'KPMG LLP.');
  assert.equal(endSentence('BDO Advisory Services S.r.l.'), 'BDO Advisory Services S.r.l.');
  const faq = xautLastAttestedFaq('2026-12-01');
  assert.match(faq.a, /BDO Advisory Services S\.r\.l\./);
  assert.equal(faq.a.includes('S.r.l..'), false);
  await withServer(async get => {
    for (const path of ['/attestations', '/compare/paxg-vs-xaut']) {
      const page = await get(path);
      assert.equal(page.status, 200, path);
      assert.equal(page.html.includes('S.r.l..'), false, path);
      for (const block of jsonLdBlocks(page.html)) {
        assert.equal(JSON.stringify(block).includes('S.r.l..'), false, path);
      }
    }
  });
});

test('developers and the README link the Glama MCP listing without nofollow', () => {
  const html = developersPage({ siteUrl: 'https://thereservewatch.com', vaults: null, daily: [], rateLimitPerMin: 120 }).body;
  const href = 'https://glama.ai/mcp/connectors/com.thereservewatch/reserve-watch';
  assert.match(html, /id="mcp"/);
  assert.match(html, new RegExp(`<a href="${href}"><img src="${href}/badges/score.svg"`));
  assert.match(html, /ReserveWatch on Glama/);
  assert.equal(/rel=["'][^"']*nofollow/i.test(html), false);
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(readme, new RegExp(`<a href="${href}"><img src="${href}/badges/score.svg"`));
  assert.match(readme, /\[ReserveWatch on Glama\]/);
  assert.equal(/nofollow/i.test(readme), false);
});

test('translated top pages use hreflang, keep live data, and stay in the sitemap', async () => {
  const xml = sitemapXml('2026-12-01', '2026-11-22');
  assert.match(xml, /xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml"/);
  const doc = new XMLParser().parse(xml);
  const locs = doc.urlset!.url.map(u => u.loc);
  for (const path of ['/compare/paxg-vs-xaut', '/reports', '/reports/2026-11', '/es', '/ja', '/ko', '/es/attestations', '/ja/compare/paxg-vs-xaut', '/ko/learn/attestation-vs-audit-vs-proof-of-reserves']) {
    assert.ok(locs.includes(`https://thereservewatch.com${path}`), path);
  }
  assert.equal(locs.some(loc => loc.includes('/news/ledger/')), false);
  assert.equal(new Set(locs).size, locs.length);
  await withServer(async get => {
    const es = await get('/es/attestations');
    assert.equal(es.status, 200);
    assert.match(es.html, /lang="es"/);
    assert.match(es.html, /hreflang="x-default"/);
    assert.match(es.html, /solana-paxg|PAX Gold/);
    const ja = await get('/ja/compare/paxg-vs-xaut');
    assert.equal(ja.status, 200);
    assert.match(ja.html, /lang="ja"/);
    const paxg = productAttestation('PAXG', new Date().toISOString().slice(0, 10));
    if (paxg?.reserveDate) assert.match(ja.html, new RegExp(paxg.reserveDate));
    const ko = await get('/ko/learn/attestation-vs-audit-vs-proof-of-reserves');
    assert.equal(ko.status, 200);
    assert.match(ko.html, /lang="ko"/);
    assert.match(ko.html, /ISAE 3000/);
    const home = await get('/es');
    assert.equal(home.status, 200);
    assert.match(home.html, /materias primas/i);
    const sitemap = await get('/sitemap.xml');
    assert.equal(sitemap.html.includes('/news/ledger/'), false);
    assert.match(sitemap.html, /hreflang="es"/);
  });
});

test('"Why the numbers differ" is on the PAXG and XAUT token pages and the compare page, with dated, neutral copy', async () => {
  await withServer(async get => {
    for (const path of ['/token/ethereum-paxg', '/token/ethereum-xaut', '/token/solana-paxg', '/token/solana-xaut0', '/compare/paxg-vs-xaut']) {
      const page = await get(path);
      assert.equal(page.status, 200, path);
      assert.equal((page.html.match(/id="why-the-numbers-differ"/g) ?? []).length, 1, path);
      assert.match(page.html, /<h2>Why the numbers differ<\/h2>/, path);
      assert.match(page.html, /never added together/, path);
      assert.match(page.html, /434,512 on-chain, 4 networks, 29 Dec 2026/, path);
      assert.match(page.html, /764\.8K XAUt troy ounces/, path);
      assert.match(page.html, /827,417\.63 on-chain, less 77,994\.065468 held by the issuer/, path);
      assert.match(page.html, /29 Jan 2027/, path);
      assert.match(page.html, /do not list a Proof of Reserve feed for PAXG or XAUT/, path);
      assert.match(page.html, /2026-12-29/, path);
      assert.equal(page.html.includes('442,364'), false, path);
      const faq = jsonLdBlocks(page.html).filter(block => (block as { '@type'?: string })['@type'] === 'FAQPage') as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }[];
      assert.equal(faq.length, 1, path);
      const item = faq[0].mainEntity.find(q => q.name === 'Why do trackers report different PAXG and XAUT supply figures?');
      assert.ok(item, path);
      assert.equal(/<[^>]+>/.test(item!.acceptedAnswer.text), false, path);
      assert.equal(COMPARE_BANNED.test(item!.acceptedAnswer.text), false, path);
    }
    for (const path of ['/token/solana-xaum', '/token/stellar-xaum', '/es/compare/paxg-vs-xaut']) {
      const page = await get(path);
      assert.equal(page.status, 200, path);
      assert.equal(page.html.includes('id="why-the-numbers-differ"'), false, path);
    }
  });
});
