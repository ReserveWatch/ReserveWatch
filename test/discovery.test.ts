import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { llmsTxt } from '../src/seo.ts';
import { app } from '../src/server.ts';

test('discovery files, daily-history in llms.txt, and domain-qualified Organization data are served', async () => {
  assert.match(llmsTxt(), /\/api\/daily-history/);
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, type: res.headers.get('content-type') ?? '', text: await res.text() };
  };
  try {
    const catalog = await get('/.well-known/ai-catalog.json');
    assert.equal(catalog.status, 200);
    assert.match(catalog.type, /ai-catalog\+json/);
    const body = JSON.parse(catalog.text) as { specVersion: string; entries: { identifier: string; type: string; url: string }[] };
    assert.equal(body.specVersion, '1.0');
    assert.equal(body.entries[0]?.identifier, 'urn:air:thereservewatch.com:mcp:reservewatch');
    const mcp = await get('/.well-known/mcp.json');
    assert.equal(mcp.status, 200);
    assert.match(mcp.text, /"version":"1.0.1"/);
    const card = await get('/.well-known/mcp/server-card.json');
    assert.equal(card.status, 200);
    const home = await get('/');
    assert.match(home.text, /ReserveWatch \(thereservewatch.com\)/);
    assert.match(home.text, /thereservewatch.com is an issuer-neutral monitor/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
