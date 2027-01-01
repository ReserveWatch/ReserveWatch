// GENIUS Act v1: roster, PDF guardrails, English-only isolation, and rendering.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  FEDERAL_NON_AFFILIATION,
  GENIUS_EXCLUDED,
  GENIUS_ISSUERS,
  ONCHAIN_PARTIAL_LABEL,
  geniusIssuerById,
  pdfCoveragePct,
} from '../src/content/genius-act.ts';
import { geniusActCsv, geniusActPayload } from '../src/genius-act.ts';
import { hasLocaleRoute } from '../src/i18n/locales.ts';
import { sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const BANNED = /\b(best|cheapest|lowest|grade [a-f]|score|verified seal|safe|unsafe)\b/i;
const IDS = ['usdc', 'rlusd', 'pyusd', 'usd1', 'sofid', 'usat', 'gusd', 'usdp'];

async function withServer(fn: (get: (path: string) => Promise<{ status: number; html: string; headers: Headers }>) => Promise<void>) {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    const get = async (path: string) => {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      return { status: res.status, html: await res.text(), headers: res.headers };
    };
    await fn(get);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

test('v1 roster is eight U.S. issuers keyed by legal entity and contract, and cuts USDT USDG AUSD FIUSD', () => {
  assert.deepEqual(GENIUS_ISSUERS.map(row => row.id), IDS);
  assert.equal(geniusIssuerById('usdc')!.legalEntity, 'Circle Internet Financial, LLC');
  assert.equal(geniusIssuerById('rlusd')!.legalEntity, 'Standard Custody & Trust Company, LLC');
  assert.equal(geniusIssuerById('pyusd')!.legalEntity, 'Paxos Trust Company, National Association');
  assert.equal(geniusIssuerById('usd1')!.legalEntity, 'BitGo Bank & Trust, N.A.');
  assert.equal(geniusIssuerById('sofid')!.legalEntity, 'SoFi Bank, N.A.');
  assert.equal(geniusIssuerById('usat')!.legalEntity, 'Anchorage Digital Bank, National Association');
  assert.equal(geniusIssuerById('gusd')!.legalEntity, 'Gemini Trust Company, LLC');
  assert.equal(geniusIssuerById('usdp')!.legalEntity, 'Paxos Trust Company, National Association');
  for (const issuer of GENIUS_ISSUERS) {
    assert.ok(issuer.contracts.length >= 1, issuer.id);
    assert.match(issuer.report.sourcePdfSha256, /^[a-f0-9]{64}$/);
    assert.ok(issuer.report.tokensOutstanding > 0);
    assert.ok(issuer.report.reservesUsd > 0);
  }
  assert.deepEqual(GENIUS_EXCLUDED.map(row => row.ticker), ['USDT', 'USDG', 'AUSD', 'FIUSD']);
  assert.equal(geniusIssuerById('usdt'), undefined);
  assert.match(geniusIssuerById('gusd')!.tickerCollision ?? '', /Gate USD/);
  assert.match(geniusIssuerById('usdp')!.tickerCollision ?? '', /Parallel/);
  assert.equal(geniusIssuerById('usdc')!.report.independentFirm, 'Deloitte & Touche LLP');
  assert.equal(geniusIssuerById('rlusd')!.report.independentFirm, 'Deloitte & Touche LLP');
  assert.equal(geniusIssuerById('usat')!.report.independentFirm, 'Deloitte & Touche LLP');
  assert.equal(geniusIssuerById('rlusd')!.report.reserveDate, '2026-11-30');
  assert.equal(geniusIssuerById('usat')!.report.reserveDate, '2026-11-30');
  assert.equal(geniusIssuerById('gusd')!.report.reserveDate, '2026-11-30');
  assert.equal(geniusIssuerById('gusd')!.report.reportSignedDate, '2026-12-18');
  assert.equal(geniusIssuerById('gusd')!.report.independentFirm, 'BPM LLP');
  assert.equal(geniusIssuerById('gusd')!.report.tokensOutstanding, 33800888);
  assert.equal(geniusIssuerById('gusd')!.report.reservesUsd, 33800888);
  assert.equal(geniusIssuerById('gusd')!.report.sourcePdfSha256, '4b7e929c08844d588b7e18214e2336c7beb364757fc2028f310f0ebc52a8321b');
  assert.equal(geniusIssuerById('rlusd')!.table1.find(row => row.rowId === 'treasuries')!.amount, '$1,938,368,999');
  assert.equal(geniusIssuerById('usat')!.report.tokensOutstanding, 174644408);
  assert.equal(geniusIssuerById('usdc')!.report.tokensOutstanding, 68019310326);
  assert.equal(geniusIssuerById('usdc')!.report.reservesUsd, 68097666030);
});

test('every contract source is an http(s) URL, including the PYUSD Stellar footnote PDF', () => {
  for (const issuer of GENIUS_ISSUERS) {
    for (const contract of issuer.contracts) {
      assert.match(contract.sourceUrl, /^https?:\/\//, `${issuer.id} ${contract.ledger}`);
    }
  }
  const pyusd = geniusIssuerById('pyusd')!;
  const stellar = pyusd.contracts.find(row => row.ledger === 'Stellar')!;
  assert.equal(stellar.address, 'GDQE7IXJ4HUHV6RQHIUPRJSEZE4DRS5WY577O2FY6YQ5LVWZ7JZTU2V5');
  assert.equal(stellar.sourceUrl, pyusd.report.sourcePdfUrl);
  assert.equal(stellar.sourceUrl, 'https://framerusercontent.com/assets/a6gPmqlTHzJPJwIGBUfLe5Nl9x0.pdf');
});

test('PDF coverage uses two figures from the same report and never treats missing supply as zero', () => {
  const usdc = geniusIssuerById('usdc')!;
  const pct = pdfCoveragePct(usdc.report.reservesUsd, usdc.report.tokensOutstanding);
  assert.ok(pct != null && pct > 100 && pct < 101);
  assert.equal(pdfCoveragePct(null, 10), null);
  assert.equal(pdfCoveragePct(10, null), null);
  assert.equal(pdfCoveragePct(10, 0), null);
  const payload = geniusActPayload();
  for (const issuer of payload.issuers) {
    assert.equal(issuer.onchainSupplyPartial4Ledgers, null);
    assert.equal(issuer.onchainSupplyLabel, 'Not measured');
    assert.equal(issuer.onchainScope, ONCHAIN_PARTIAL_LABEL);
  }
  const csv = geniusActCsv();
  assert.match(csv, /Not measured/);
  assert.equal(csv.includes('$0'), false);
  assert.equal(/\b0\b/.test(csv.split('\n')[1] ?? ''), false);
});

test('GENIUS pages stay English-only, carry the federal notice, and avoid grades', async () => {
  assert.equal(hasLocaleRoute('/genius-act'), false);
  assert.equal(hasLocaleRoute('/genius-act/usdc'), false);
  const xml = sitemapXml('2026-12-26', '2026-11-22');
  assert.match(xml, /<loc>https:\/\/thereservewatch\.com\/genius-act<\/loc>/);
  assert.match(xml, /<loc>https:\/\/thereservewatch\.com\/genius-act\/usdc<\/loc>/);
  assert.equal(xml.includes('/es/genius-act'), false);
  assert.equal(xml.includes('/ja/genius-act'), false);
  assert.equal(xml.includes('/ko/genius-act'), false);
  const hubBlock = xml.slice(xml.indexOf('/genius-act</loc>') - 80, xml.indexOf('/genius-act</loc>') + 220);
  assert.equal(hubBlock.includes('hreflang'), false);

  await withServer(async get => {
    const home = await get('/');
    const homeTitle = home.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.match(homeTitle, /commodity/i);
    assert.ok(homeTitle.length <= 60, homeTitle);

    const hub = await get('/genius-act');
    assert.equal(hub.status, 200);
    assert.match(hub.html, /GENIUS Act baseline readiness matrix/);
    assert.match(hub.html, /18 U\.S\.C\. § 709/);
    assert.match(hub.html, /12 C\.F\.R\. Part 328/);
    assert.match(hub.html, /Not measured/);
    assert.match(hub.html, /partial \(4 tracked ledgers/);
    assert.match(hub.html, /in thousands of U\.S\. dollars/);
    assert.match(hub.html, /Anzens, Inc\./);
    assert.match(hub.html, /1MONEY USA, INC\./);
    assert.match(hub.html, /\$10 billion/);
    assert.match(hub.html, /200 percent/);
    assert.match(hub.html, /TreasuryStateSimilarityFinalRule\.pdf/);
    assert.match(hub.html, /USDT/);
    assert.equal(hub.html.includes('hreflang="es"') && hub.html.includes('hreflang="/es/genius-act"'), false);
    assert.equal(/hreflang="es"[^>]*genius-act/.test(hub.html), false);
    assert.equal(BANNED.test(hub.html), false, hub.html.slice(0, 400));
    assert.equal(hub.html.includes('$0'), false);
    assert.equal(/Peak Academic Coaching|OnchainAccord/.test(hub.html), false);
    assert.match(hub.html, /href="\/genius-act"/);
    const title = hub.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.ok(title.length <= 60, title);

    for (const id of IDS) {
      const page = await get(`/genius-act/${id}`);
      assert.equal(page.status, 200, id);
      assert.match(page.html, /OCC Table 1 baseline mapping/);
      assert.match(page.html, /Not measured/);
      if (id === 'usdc' || id === 'rlusd' || id === 'usat') assert.match(page.html, /Deloitte &amp; Touche LLP/);
      if (id === 'rlusd') assert.match(page.html, /\$1,938,368,999/);
      if (id === 'usat') assert.match(page.html, /174,644,408/);
      if (id === 'gusd') {
        assert.match(page.html, /33,800,888\.00/);
        assert.match(page.html, /2026-11-30/);
        assert.match(page.html, /BPM LLP/);
        assert.match(page.html, /4b7e929c08844d588b7e18214e2336c7beb364757fc2028f310f0ebc52a8321b/);
      }
      if (id === 'pyusd') {
        assert.match(page.html, /href="https:\/\/framerusercontent\.com\/assets\/a6gPmqlTHzJPJwIGBUfLe5Nl9x0\.pdf"/);
        assert.equal(page.html.includes('November 2026 PYUSD PDF Exhibit A footnote'), false);
        assert.equal(page.html.includes('href="November'), false);
      }
      assert.equal(BANNED.test(page.html), false, id);
      assert.equal(page.html.includes('$0'), false, id);
    }

    assert.equal((await get('/es/genius-act')).status, 404);
    assert.equal((await get('/ja/genius-act')).status, 404);
    assert.equal((await get('/ko/genius-act/usdc')).status, 404);
    assert.equal((await get('/genius-act/usdt')).status, 404);

    const json = await get('/api/genius-act');
    assert.equal(json.status, 200);
    assert.equal(json.headers.get('x-robots-tag'), 'noindex');
    const body = JSON.parse(json.html) as { issuers: { id: string }[]; federalNonAffiliation: string };
    assert.deepEqual(body.issuers.map(row => row.id), IDS);
    assert.equal(body.federalNonAffiliation, FEDERAL_NON_AFFILIATION);
    const one = await get('/api/genius-act/rlusd');
    assert.equal(one.status, 200);
    assert.equal(one.headers.get('x-robots-tag'), 'noindex');
    assert.equal((await get('/api/genius-act/usdt')).status, 404);

    const csv = await get('/genius-act.csv');
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type') ?? '', /csv/);
    assert.match(csv.html, /usdc/);
    assert.match(csv.html, /Not measured/);

    const newsLedger = await get('/news/ledger/solana');
    assert.equal(newsLedger.status, 200);
    assert.match(newsLedger.html, /<meta name="robots" content="noindex,follow">/);
    const newsTag = await get('/news/tag/gold');
    if (newsTag.status === 200) assert.match(newsTag.html, /<meta name="robots" content="noindex,follow">/);
  });
});
