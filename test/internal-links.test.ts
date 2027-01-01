// Built pages must not ship malformed hrefs or links to missing internal routes.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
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

    const malformed: string[] = [];
    const from = new Map<string, string>();
    const pageErrors: string[] = [];
    await pool(pages, 8, async path => {
      const res = await fetch(origin + path);
      const html = await res.text();
      if (res.status !== 200 && res.status !== 503) {
        pageErrors.push(`${path} -> ${res.status}`);
        return;
      }
      const type = res.headers.get('content-type') ?? '';
      if (!type.includes('html') && !html.includes('<a ')) return;
      for (const match of html.matchAll(/href="([^"]*)"/g)) {
        if (malformedHref(match[1])) malformed.push(`${path} href="${decode(match[1])}"`);
        const target = internalPath(match[1]);
        if (target && !from.has(target)) from.set(target, path);
      }
    });
    assert.deepEqual(pageErrors, []);
    malformed.sort();
    assert.deepEqual(malformed, []);

    const broken: string[] = [];
    await pool([...from.entries()], 8, async ([path, source]) => {
      const res = await fetch(origin + path);
      const html = await res.text();
      // 429 is a rate limit, not a missing route. 503 is a reading that is not loaded yet.
      if (notFoundPage(res.status, html) || (res.status >= 400 && res.status !== 503 && res.status !== 429)) {
        broken.push(`${path} -> ${res.status} (linked from ${source})`);
      }
    });
    broken.sort();
    assert.deepEqual(broken, []);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
