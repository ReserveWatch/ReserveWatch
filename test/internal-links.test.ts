// Built pages must not ship malformed hrefs or links to missing internal routes.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { KINESIS_TOKENS } from '../src/ledgers/kinesis.ts';
import { app } from '../src/server.ts';

const SITE = 'https://thereservewatch.com';

function decode(href: string): string {
  return href.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
}

function malformedHref(href: string): boolean {
  const value = decode(href).trim();
  if (value === '' || value.startsWith('#') || value.startsWith('mailto:') || value.startsWith('tel:')) return false;
  if (value.startsWith('https://') || value.startsWith('http://')) {
    try { new URL(value); return false; } catch { return true; }
  }
  if (value.startsWith('/') && !value.startsWith('//')) return false;
  return true;
}

function internalPath(href: string): string | null {
  let value = decode(href).trim();
  if (value.startsWith(SITE)) value = value.slice(SITE.length) || '/';
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  return (value.split('#')[0] || '/').split('?')[0] || '/';
}

function notFoundPage(status: number, html: string): boolean {
  if (status === 404) return true;
  return /<title>Not found · ReserveWatch<\/title>/.test(html);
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

async function fetchSettled(origin: string, path: string): Promise<{ status: number; html: string }> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await fetch(origin + path);
    const html = await res.text();
    if (res.status !== 429) return { status: res.status, html };
    const waitSec = Math.max(1, Number(res.headers.get('retry-after') || '1'));
    await new Promise(resolve => setTimeout(resolve, waitSec * 1000));
  }
  const res = await fetch(origin + path);
  return { status: res.status, html: await res.text() };
}

test('known Kinesis token JSON is Not measured before the background read, and is not a 404', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    for (const token of KINESIS_TOKENS) {
      const one = await fetchSettled(origin, `/api/tokens/${token.id}`);
      assert.equal(one.status, 200, token.id);
      const body = JSON.parse(one.html) as { id: string; ledger: string; supply: number | null };
      assert.equal(body.id, token.id);
      assert.equal(body.ledger, 'kinesis');
      assert.equal(body.supply, null);
    }
    const list = await fetchSettled(origin, '/api/tokens?ledger=kinesis');
    assert.equal(list.status, 200);
    const payload = JSON.parse(list.html) as { tokens: { id: string; supply: number | null }[] };
    assert.deepEqual(payload.tokens.map(row => row.id), KINESIS_TOKENS.map(token => token.id));
    assert.ok(payload.tokens.every(row => row.supply == null));
    const missing = await fetchSettled(origin, '/api/tokens/not-a-token');
    assert.equal(missing.status, 404);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('sitemap pages use well-formed hrefs and do not link to missing internal routes', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const xml = await (await fetch(`${origin}/sitemap.xml`)).text();
    const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map(match => new URL(match[1].replace(/&amp;/g, '&')).pathname);
    assert.ok(pages.length >= 80, `sitemap pages: ${pages.length}`);
    assert.ok(pages.includes('/attestations/reports/matrixdock-xagm-2026-06'));
    assert.ok(pages.includes('/genius-act/pyusd'));
    assert.ok(pages.includes('/token/kinesis-kau'));
    assert.ok(pages.includes('/token/kinesis-kag'));

    const malformed: string[] = [];
    const from = new Map<string, string>();
    const pageErrors: string[] = [];
    await pool(pages, 8, async path => {
      const { status, html } = await fetchSettled(origin, path);
      if (status !== 200 && status !== 503) {
        pageErrors.push(`${path} -> ${status}`);
        return;
      }
      const type = html.includes('<html') || html.includes('<a ') ? 'html' : '';
      if (!type) return;
      for (const match of html.matchAll(/href="([^"]*)"/g)) {
        if (malformedHref(match[1])) malformed.push(`${path} href="${decode(match[1])}"`);
        const target = internalPath(match[1]);
        if (target && !from.has(target)) from.set(target, path);
      }
    });
    assert.deepEqual(pageErrors, []);
    malformed.sort();
    assert.deepEqual(malformed, []);
    assert.equal(from.has('/api/tokens/kinesis-kau'), true);
    assert.equal(from.has('/api/tokens/kinesis-kag'), true);

    const broken: string[] = [];
    const targets = [...from.entries()];
    const pagesToCheck = targets.filter(([path]) => !path.startsWith('/api/'));
    const apisToCheck = targets.filter(([path]) => path.startsWith('/api/'));
    const checkTarget = async ([path, source]: [string, string]) => {
      const { status, html } = await fetchSettled(origin, path);
      // 503 is a reading that is not loaded yet. 429 is retried until the route answers.
      if (notFoundPage(status, html) || (status >= 400 && status !== 503)) {
        broken.push(`${path} -> ${status} (linked from ${source})`);
      }
    };
    await pool(pagesToCheck, 8, checkTarget);
    // /api/* is rate-limited per IP. Check those links one at a time so a 429 cannot hide a 404.
    for (const row of apisToCheck) await checkTarget(row);
    broken.sort();
    assert.deepEqual(broken, []);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
