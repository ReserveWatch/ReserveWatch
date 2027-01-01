// Locale pages must not link at a route the server does not build.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { hasLocaleRoute, localizedHref } from '../src/i18n/locales.ts';
import { app } from '../src/server.ts';

const SITE = 'https://thereservewatch.com';

function internalPaths(html: string): string[] {
  const found: string[] = [];
  for (const match of html.matchAll(/href="([^"]*)"/g)) {
    let href = match[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    if (href.startsWith(SITE)) href = href.slice(SITE.length) || '/';
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const path = (href.split('#')[0] || '/').split('?')[0] || '/';
    found.push(path.startsWith('/') ? path : `/${path}`);
  }
  return found;
}

async function pool<T>(items: T[], width: number, run: (item: T) => Promise<void>): Promise<void> {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const item = items[cursor++];
      await run(item);
    }
  }
  await Promise.all(Array.from({ length: width }, () => worker()));
}

test('a link is localized only when that locale route exists', () => {
  assert.equal(hasLocaleRoute('/state'), false);
  assert.equal(hasLocaleRoute('/embed'), false);
  assert.equal(hasLocaleRoute('/embed/stellar-xaum'), false);
  assert.equal(hasLocaleRoute('/disclaimer'), false);
  assert.equal(hasLocaleRoute('/vaults/method'), false);
  assert.equal(hasLocaleRoute('/vaults/snapshots'), false);
  assert.equal(hasLocaleRoute('/'), true);
  assert.equal(hasLocaleRoute('/methodology'), true);
  assert.equal(hasLocaleRoute('/ledger/ethereum'), true);
  assert.equal(hasLocaleRoute('/news/tag/gold'), true);
  assert.equal(hasLocaleRoute('/news/ledger/xrpl'), true);
  assert.equal(hasLocaleRoute('/vaults'), true);
  assert.equal(hasLocaleRoute('/vaults/xrpl/ABC'), true);
  assert.equal(hasLocaleRoute('/vaults/xrpl/broker/ABC'), true);
  for (const locale of ['es', 'ja', 'ko'] as const) {
    assert.equal(localizedHref(locale, '/state'), '/state');
    assert.equal(localizedHref(locale, `/${locale}/state`), '/state');
    assert.equal(localizedHref(locale, '/methodology'), `/${locale}/methodology`);
    assert.equal(localizedHref(locale, '/news/ledger/solana'), `/${locale}/news/ledger/solana`);
  }
  assert.equal(localizedHref('en', '/state'), '/state');
  assert.equal(localizedHref('ja', '/'), '/ja');
});

test('every internal link on built es, ja, and ko pages resolves to an existing route', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const origin = `http://127.0.0.1:${port}`;
  try {
    for (const locale of ['es', 'ja', 'ko'] as const) {
      const missing = await fetch(`${origin}/${locale}/state`);
      assert.equal(missing.status, 404, `/${locale}/state stays unbuilt`);
      await missing.text();
    }
    const xml = await (await fetch(`${origin}/sitemap.xml`)).text();
    const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map(match => new URL(match[1].replace(/&amp;/g, '&')).pathname)
      .filter(path => /^\/(es|ja|ko)(\/|$)/.test(path));
    assert.ok(pages.length >= 80, `built locale pages: ${pages.length}`);

    const from = new Map<string, string>();
    const pageErrors: string[] = [];
    await pool(pages, 8, async (path) => {
      const res = await fetch(origin + path);
      const html = await res.text();
      if (res.status !== 200 && res.status !== 503) {
        pageErrors.push(`${path} -> ${res.status}`);
        return;
      }
      for (const href of internalPaths(html)) {
        if (!from.has(href)) from.set(href, path);
      }
    });
    assert.deepEqual(pageErrors, []);

    const broken: string[] = [];
    const targets = [...from.entries()];
    await pool(targets, 8, async ([path, source]) => {
      const res = await fetch(origin + path);
      const html = await res.text();
      if (res.status === 404 || /<title>Not found · ReserveWatch<\/title>/.test(html) || (res.status >= 400 && res.status !== 503)) {
        broken.push(`${path} -> ${res.status} (linked from ${source})`);
      }
    });
    broken.sort();
    assert.deepEqual(broken, []);

    const home = await (await fetch(`${origin}/es`)).text();
    assert.match(home, /href="\/state"/);
    assert.equal(home.includes('href="/es/state"'), false);
    const attestations = await (await fetch(`${origin}/es/attestations`)).text();
    assert.equal(attestations.includes('href="/es/state"'), false);
    const ledger = await (await fetch(`${origin}/ja/ledger/stellar`)).text();
    assert.equal(ledger.includes('href="/ja/state"'), false);
    assert.match(ledger, /href="\/state"/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
