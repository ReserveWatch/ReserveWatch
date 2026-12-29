// Citability: keyless MCP vault tools, OpenAPI 3.1 validity, /developers docs, rate limit, and the
// network gating of every vault surface (unset, test network, mainnet).
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { eventsFromTx, isoToRipple, parseBroker, parseLoan, parseVault, type VaultsNetwork } from '../src/vaults/parse.ts';
import type { VaultsSnapshot } from '../src/vaults/read.ts';
import { listDaily, publishDaily, readDaily, readingHash } from '../src/vaults/snapshots.ts';
import { handleMcpMessage, TOOL_NAMES, VAULT_TOOLS, type McpContext } from '../src/mcp.ts';
import { openApiDocument } from '../src/openapi.ts';
import { rateLimiter } from '../src/ratelimit.ts';
import { citeSnapshot, NOT_ENABLED, type VaultsDataCtx } from '../src/vaults/tools.ts';
import { developersPage } from '../src/developers.ts';
import { snapshotsIndexPage, vaultsMethodPage } from '../src/vaults/pages.ts';
import { llmsFullTxt } from '../src/llms-full.ts';
import { app } from '../src/server.ts';

const F = JSON.parse(fs.readFileSync(new URL('./fixtures/vaults-devnet.json', import.meta.url), 'utf8'));
const NOW = isoToRipple('2026-11-30T23:00:00Z');
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;
const SEAL = /\bVerified\b/;
const SITE = 'https://thereservewatch.com';

function fixtureSnap(network: VaultsNetwork): VaultsSnapshot {
  const vault = parseVault(F.vault, NOW);
  const broker = parseBroker(F.broker, vault.asset);
  const loans = [parseLoan(F.loans.defaulted, vault.asset, NOW), parseLoan(F.loans.impaired, vault.asset, NOW), parseLoan(F.loans.active, vault.asset, NOW)].map(l => ({ ...l, brokerId: broker.id }));
  return {
    network, updatedAt: '2026-11-30T23:00:00.000Z', ledgerIndex: 140000, complete: true,
    amendments: [{ name: 'SingleAssetVault', enabled: true, majorityAt: null, source: 'x' }, { name: 'LendingProtocol', enabled: true, majorityAt: null, source: 'x' }],
    vaults: [vault], brokers: [broker], loans, events: F.brokerTxs.flatMap((t: any) => eventsFromTx(t)), errors: [],
  };
}

function dataCtx(network: VaultsNetwork | null, dir?: string): VaultsDataCtx {
  const snap = network ? fixtureSnap(network) : null;
  return {
    network, snap, readingSha: snap ? readingHash(snap) : null,
    daily: network && dir ? listDaily(dir, network) : [],
    readDaily: d => (network && dir ? readDaily(dir, network, d) : null),
    nowIso: '2026-11-30T23:00:00.000Z',
  };
}
const base: Omit<McpContext, 'vaults'> = { listTokens: () => ({ tokens: [] }), tokenReading: () => null, escrow: async () => ({ rows: [] }) };

async function call(name: string, args: Record<string, unknown>, vaults?: () => VaultsDataCtx) {
  const out = await handleMcpMessage({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name, arguments: args } }, { ...base, vaults });
  return (out.body as { result: { isError?: boolean; content: { text: string }[]; structuredContent: { data: any; canonicalUrl: string; disclaimer: string } } }).result;
}

function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'rw-cite-')); }

test('MCP: every tool is read only, and vault tools exist with input schemas', async () => {
  const listed = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, base);
  const tools = (listed.body as { result: { tools: { name: string; annotations: { readOnlyHint: boolean; destructiveHint: boolean }; inputSchema: { type: string } }[] } }).result.tools;
  for (const n of ['list_vaults', 'get_vault', 'get_broker', 'list_loans', 'get_payment_calendar', 'list_vault_snapshots', 'get_vault_snapshot']) assert.ok(tools.some(t => t.name === n), n);
  for (const t of tools) {
    assert.equal(t.annotations.readOnlyHint, true, t.name);
    assert.equal(t.annotations.destructiveHint, false, t.name);
    assert.equal(t.inputSchema.type, 'object');
    assert.equal(/^(send|sign|submit|create|delete|write|deposit|withdraw|pay|transfer|update|set)_/i.test(t.name), false, t.name);
  }
  assert.deepEqual(TOOL_NAMES, tools.map(t => t.name));
  const init = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'initialize' }, base);
  assert.match((init.body as any).result.instructions, /No keys, no writes, no signing/);
});

test('MCP vault tools: unset network answers "section not enabled" for every tool', async () => {
  for (const t of VAULT_TOOLS) {
    const noCtx = await call(t.name, {});
    assert.equal(noCtx.isError, true);
    assert.equal(noCtx.structuredContent.data.status, NOT_ENABLED);
    const unset = await call(t.name, {}, () => dataCtx(null));
    assert.equal(unset.structuredContent.data.status, NOT_ENABLED, t.name);
    assert.equal(JSON.stringify(unset).includes('"vaults":['), false);
  }
});

test('MCP vault tools: test network data is labeled; mainnet is not; same facts as the API', async () => {
  const dir = tmpDir();
  try {
    publishDaily(dir, fixtureSnap('devnet'));
    const dev = () => dataCtx('devnet', dir);
    const list = await call('list_vaults', {}, dev);
    assert.notEqual(list.isError, true);
    assert.equal(list.structuredContent.data.testNetwork, true);
    assert.match(list.structuredContent.data.networkLabel, /Test network data \(XRPL devnet\)/);
    assert.equal(list.structuredContent.data.vaults.length, 1);
    assert.match(list.structuredContent.data.vaults[0].url, /\/vaults\/xrpl\/[0-9A-F]{64}$/);
    assert.match(list.structuredContent.disclaimer, /never added together/);
    assert.match(list.structuredContent.disclaimer, /no on-ledger collateral/);
    assert.equal(GRADE_WORDS.test(JSON.stringify(list.structuredContent.data.vaults)), false);

    const snap = fixtureSnap('devnet');
    const v = await call('get_vault', { vaultId: snap.vaults[0].id.toLowerCase() }, dev);
    assert.equal(v.structuredContent.data.vault.id, snap.vaults[0].id);
    assert.equal(v.structuredContent.canonicalUrl, `${SITE}/vaults/xrpl/${snap.vaults[0].id}`);
    const b = await call('get_broker', { brokerId: snap.brokers[0].id }, dev);
    assert.equal(b.structuredContent.data.broker.id, snap.brokers[0].id);
    const missing = await call('get_vault', { vaultId: 'F'.repeat(64) }, dev);
    assert.equal(missing.isError, true);
    assert.equal(missing.structuredContent.data.testNetwork, true);

    const loans = await call('list_loans', {}, dev);
    assert.equal(loans.structuredContent.data.loans.length, 3);
    for (const l of loans.structuredContent.data.loans) {
      assert.equal(l.collateral_asset, null, 'XRPL loans are never shown as collateralized');
      assert.equal(l.network, 'XRP Ledger devnet');
    }
    const defaulted = await call('list_loans', { status: 'defaulted' }, dev);
    assert.ok(defaulted.structuredContent.data.loans.every((l: any) => l.status === 'defaulted'));
    assert.ok(defaulted.structuredContent.data.loans.length >= 1);

    const cal = await call('get_payment_calendar', { horizonDays: 500 }, dev);
    assert.equal(cal.structuredContent.data.horizonDays, 90, 'horizon is capped');
    assert.match(cal.structuredContent.data.note, /Not a prediction/);

    const snaps = await call('list_vault_snapshots', {}, dev);
    const first = snaps.structuredContent.data.snapshots[0];
    assert.equal(first.url, `${SITE}/vaults/snapshots/2026-11-30.json`);
    assert.match(first.sha256, /^[0-9a-f]{64}$/);
    assert.match(snaps.structuredContent.data.citeNewest.text, new RegExp(first.sha256));
    const one = await call('get_vault_snapshot', { date: '2026-11-30' }, dev);
    assert.equal(one.structuredContent.data.sha256, first.sha256);
    assert.equal(one.structuredContent.data.snapshot.readingSha256, readingHash(snap));
    assert.match(one.structuredContent.data.cite.bibtex, /^@misc\{reservewatch_vaults_20261130,/);
    assert.equal((await call('get_vault_snapshot', { date: '2026-01-01' }, dev)).isError, true);
    assert.equal((await call('get_vault_snapshot', { date: '../etc' }, dev)).isError, true);

    const main = await call('list_vaults', {}, () => dataCtx('mainnet'));
    assert.equal(main.structuredContent.data.testNetwork, false);
    assert.equal('networkLabel' in main.structuredContent.data, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** Minimal structural OpenAPI 3.1 check: version, unique operationIds, declared path params, resolvable $refs. */
function checkOpenApi(doc: any) {
  assert.equal(doc.openapi, '3.1.0');
  assert.ok(doc.info?.title && doc.info?.version);
  assert.equal(doc.info.license.url, `${SITE}/license`);
  assert.ok(Array.isArray(doc.servers) && doc.servers[0].url === SITE);
  const ids = new Set<string>();
  for (const [p, item] of Object.entries<any>(doc.paths)) {
    assert.ok(p.startsWith('/'), p);
    const params = [...p.matchAll(/\{([^}]+)\}/g)].map(m => m[1]);
    for (const [method, op] of Object.entries<any>(item)) {
      assert.ok(['get', 'post', 'put', 'delete', 'patch', 'head', 'options'].includes(method), `${p} ${method}`);
      assert.equal(method, 'get', 'the public API is read only');
      assert.ok(op.operationId && !ids.has(op.operationId), `${p} operationId`);
      ids.add(op.operationId);
      assert.ok(op.responses && Object.keys(op.responses).length, `${p} responses`);
      for (const name of params) assert.ok((op.parameters ?? []).some((x: any) => x.in === 'path' && x.name === name && x.required === true), `${p} declares ${name}`);
      for (const x of op.parameters ?? []) assert.ok(['path', 'query', 'header', 'cookie'].includes(x.in));
    }
  }
  const walk = (v: unknown) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === '$ref') {
          const m = /^#\/components\/schemas\/(.+)$/.exec(String(x));
          assert.ok(m && doc.components?.schemas?.[m[1]], `ref ${x}`);
        } else walk(x);
      }
    }
  };
  walk(doc);
  JSON.parse(JSON.stringify(doc));
}

test('OpenAPI 3.1 is valid in every mode; vault paths are documented when unset (404 until activation)', () => {
  const unset = openApiDocument();
  checkOpenApi(unset);
  assert.ok((unset.paths as any)['/api/vaults']);
  assert.match(JSON.stringify((unset.paths as any)['/api/vaults']), /404 until/);
  assert.ok((unset.components as any)?.schemas?.Vault?.properties?.phase);
  assert.ok((unset.components as any)?.schemas?.Vault?.properties?.private);
  for (const p of ['/api/tokens', '/api/commodities', '/api/news', '/api/history/{tokenId}', '/api/daily-history', '/api/daily-history/{tokenId}']) assert.ok((unset.paths as any)[p], p);
  for (const n of ['mainnet', 'testnet', 'devnet'] as const) {
    const doc = openApiDocument({ vaults: n }) as any;
    checkOpenApi(doc);
    for (const p of ['/api/vaults', '/api/vaults/v1/loans', '/api/vaults/v1/calendar', '/api/vaults/v1/snapshots', '/api/vaults/xrpl/{vaultId}', '/api/vaults/xrpl/broker/{brokerId}', '/vaults/snapshots/{date}.json']) assert.ok(doc.paths[p], `${n} ${p}`);
    assert.equal(doc.components.schemas.RwaLoan.properties.collateral_asset.type, 'null');
    assert.match(doc.info.description, /requests per minute per IP|Fair use/);
    assert.equal(/test-network data/.test(JSON.stringify(doc.paths['/api/vaults'])), n !== 'mainnet');
    assert.equal(GRADE_WORDS.test(JSON.stringify(doc)), false);
  }
});

test('rate limiter: per IP fixed window, 429 with Retry-After, off at 0', async () => {
  let t = 0;
  const a = express();
  a.use(rateLimiter(3, 60_000, () => t));
  a.get('/x', (_q, r) => { r.json({ ok: true }); });
  const off = express();
  off.use(rateLimiter(0));
  off.get('/x', (_q, r) => { r.json({ ok: true }); });
  const servers = [http.createServer(a), http.createServer(off)];
  for (const s of servers) await new Promise<void>(r => s.listen(0, '127.0.0.1', () => r()));
  const [p1, p2] = servers.map(s => (s.address() as AddressInfo).port);
  try {
    const get = (port: number, ip = '1.1.1.1') => fetch(`http://127.0.0.1:${port}/x`, { headers: { 'fly-client-ip': ip } });
    for (let i = 0; i < 3; i++) assert.equal((await get(p1)).status, 200);
    const limited = await get(p1);
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
    assert.equal(limited.headers.get('ratelimit-limit'), '3');
    assert.equal((await get(p1, '2.2.2.2')).status, 200, 'other IPs are not affected');
    t += 60_000;
    assert.equal((await get(p1)).status, 200, 'window resets');
    for (let i = 0; i < 10; i++) assert.equal((await get(p2)).status, 200);
  } finally {
    for (const s of servers) await new Promise<void>(r => s.close(() => r()));
  }
});

test('how-to-cite block: stable permalinks, hashes, text and BibTeX on method, snapshots and docs', () => {
  const dir = tmpDir();
  try {
    const e = publishDaily(dir, fixtureSnap('mainnet'))!;
    const list = listDaily(dir, 'mainnet');
    const c = citeSnapshot(SITE, e);
    assert.equal(c.url, `${SITE}/vaults/snapshots/2026-11-30.json`);
    assert.match(c.text, new RegExp(`SHA-256 ${e.sha256}`));
    assert.match(c.bibtex, /howpublished = \{\\url\{https:\/\/thereservewatch\.com\/vaults\/snapshots\/2026-11-30\.json\}\}/);
    for (const html of [vaultsMethodPage('mainnet', list, SITE).body, snapshotsIndexPage('mainnet', list, SITE).body, developersPage({ siteUrl: SITE, vaults: 'mainnet', daily: list, rateLimitPerMin: 120 }).body]) {
      assert.match(html, /How to cite ReserveWatch/);
      assert.ok(html.includes(e.sha256));
      assert.ok(html.includes('/vaults/snapshots/2026-11-30.json'));
      assert.match(html, /@misc\{reservewatch_vaults_20261130/);
      assert.equal(/Peak Academic|OnchainAccord/i.test(html), false);
    }
    const empty = vaultsMethodPage('mainnet', [], SITE).body;
    assert.match(empty, /No daily snapshot is published yet/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('/developers: lists all MCP tools, marks vault tools available at activation when unset, noindex on a test network', () => {
  const unset = developersPage({ siteUrl: SITE, vaults: null, daily: [], rateLimitPerMin: 120 });
  assert.equal(unset.noindex, false);
  assert.match(unset.title, /Commodity/);
  assert.ok(unset.title.length <= 60 && unset.description.length <= 155);
  assert.match(unset.body, /available at activation/);
  assert.match(unset.body, /list_vaults/);
  assert.match(unset.body, /get_vault_snapshot/);
  assert.match(unset.body, /\/api\/vaults/);
  assert.match(unset.body, /href="\/api\/history\/solana-paxg"/);
  assert.equal(unset.body.includes('href="/api/history/"'), false);
  assert.match(unset.body, /How to verify a signed snapshot/);
  assert.match(unset.body, /120 requests per minute per IP/);
  assert.match(unset.body, /curl -s https:\/\/thereservewatch\.com\/api\/tokens/);
  const main = developersPage({ siteUrl: SITE, vaults: 'mainnet', daily: [], rateLimitPerMin: 120 });
  assert.equal(main.noindex, false);
  assert.match(main.title, /Commodity/);
  assert.ok(main.title.length <= 60 && main.description.length <= 155);
  assert.match(main.body, /list_vaults/);
  assert.match(main.body, /collateral_asset is always null/);
  const dev = developersPage({ siteUrl: SITE, vaults: 'devnet', daily: [], rateLimitPerMin: 0 });
  assert.equal(dev.noindex, true);
  assert.match(dev.body, /Test network/);
  assert.match(dev.body, /No hard limit is enforced/);
  for (const p of [unset, main, dev]) {
    assert.equal(GRADE_WORDS.test(p.body.replace(/<[^>]+>/g, ' ')), false);
    assert.equal(SEAL.test(p.body), false);
  }
});

test('llms-full lists vault API and tools in mainnet mode only', () => {
  const input = { updatedAt: '2026-11-30T00:00:00Z', xrplTokens: [], chainReadings: [], rlusdLock: null, xrplMarket: null, pages: [] };
  const off = llmsFullTxt(input);
  assert.equal(off.includes('list_vaults'), false);
  assert.equal(off.includes('/api/vaults'), false);
  assert.match(off, /\/developers/);
  const on = llmsFullTxt({ ...input, vaultsPublic: true });
  assert.match(on, /list_vaults/);
  assert.match(on, /\/api\/vaults\/v1\/loans/);
});

test('server, VAULTS_NETWORK unset: docs live, vault surfaces off', { skip: !!process.env.VAULTS_NETWORK }, async () => {
  const server = http.createServer(app);
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()));
  const port = (server.address() as AddressInfo).port;
  const get = (p: string, init?: RequestInit) => fetch(`http://127.0.0.1:${port}${p}`, { redirect: 'manual', ...init });
  try {
    const docs = await get('/developers');
    assert.equal(docs.status, 200);
    assert.equal(docs.headers.get('x-robots-tag'), null);
    const html = await docs.text();
    assert.match(html, /available at activation/);
    assert.match(html, /list_vaults/);
    assert.match(html, /href="\/api\/history\/solana-paxg"/);
    assert.match(html, /"@type":"WebAPI"/);
    const api = await get('/api');
    assert.equal(api.status, 301);
    assert.equal(api.headers.get('location'), '/developers');
    const spec = await (await get('/openapi.json')).json() as { paths: Record<string, unknown> };
    assert.ok(spec.paths['/api/vaults']);
    assert.match(JSON.stringify(spec.paths['/api/vaults']), /404 until/);
    const sm = await (await get('/sitemap.xml')).text();
    assert.match(sm, /\/developers<\/loc>/);
    assert.match(sm, /\/vaults<\/loc>/);
    assert.equal(sm.includes('/vaults/method'), false);
    const llms = await (await get('/llms.txt')).text();
    assert.match(llms, /\/developers/);
    assert.match(llms, /\/vaults/);
    assert.match(llms, /pre-launch status/);
    assert.equal(llms.includes('list_vaults'), false);
    const lic = await (await get('/license')).text();
    assert.equal(lic.includes('id="vaults"'), false);
    assert.equal((await get('/api/vaults/v1/snapshots')).status, 404);
    const mcp = await get('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_vaults', arguments: {} } }) });
    assert.ok(mcp.headers.get('ratelimit-limit'));
    const body = await mcp.json() as { result: { structuredContent: { data: { status: string } } } };
    assert.equal(body.result.structuredContent.data.status, NOT_ENABLED);
    assert.equal((await get('/developers')).headers.get('ratelimit-limit'), null, 'pages are not rate limited');
  } finally {
    await new Promise<void>(r => server.close(() => r()));
  }
});

/** Start the app in a child process with its own VAULTS_NETWORK and DATA_DIR. Nothing is read from a ledger. */
async function child(network: VaultsNetwork, dir: string): Promise<{ port: number; proc: ChildProcess }> {
  const code = `const { app } = await import(${JSON.stringify(new URL('../src/server.ts', import.meta.url).href)}); const s = app.listen(0, '127.0.0.1', () => console.log('PORT=' + s.address().port));`;
  const proc = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
    env: { ...process.env, VAULTS_NETWORK: network, DATA_DIR: dir, VAULTS_REFRESH_SEC: '0', NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const port = await new Promise<number>((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error('child did not start: ' + out)), 30000);
    proc.stdout!.on('data', d => { out += d; const m = /PORT=(\d+)/.exec(out); if (m) { clearTimeout(timer); resolve(Number(m[1])); } });
    proc.stderr!.on('data', d => { out += d; });
    proc.on('exit', c => { clearTimeout(timer); reject(new Error(`child exited ${c}: ${out}`)); });
  });
  return { port, proc };
}

for (const network of ['devnet', 'mainnet'] as const) {
  test(`server, VAULTS_NETWORK=${network}: gating of docs, sitemap, llms, OpenAPI, MCP and cite block`, async () => {
    const dir = tmpDir();
    const s = fixtureSnap(network);
    fs.writeFileSync(path.join(dir, `vaults-snapshot-${network}.json`), JSON.stringify(s));
    const entry = publishDaily(dir, s)!;
    const { port, proc } = await child(network, dir);
    const get = (p: string, init?: RequestInit) => fetch(`http://127.0.0.1:${port}${p}`, { redirect: 'manual', ...init });
    const test = network !== 'mainnet';
    try {
      const docs = await get('/developers');
      assert.equal(docs.status, 200);
      assert.equal(docs.headers.get('x-robots-tag'), test ? 'noindex' : null);
      const html = await docs.text();
      assert.match(html, /list_vaults/);
      assert.ok(html.includes(entry.sha256));
      const sm = await (await get('/sitemap.xml')).text();
      assert.equal(sm.includes('/developers'), !test);
      assert.equal(sm.includes('/vaults/method'), !test);
      assert.equal(sm.includes('/vaults<'), !test);
      assert.equal(sm.includes('.json<'), false, 'snapshot files are not in the sitemap');
      const llms = await (await get('/llms.txt')).text();
      assert.equal(llms.includes('/vaults'), !test);
      assert.equal(llms.includes('list_vaults'), !test);
      assert.equal(llms.includes('/developers'), !test);
      const full = await (await get('/llms-full.txt')).text();
      assert.equal(full.includes('list_vaults'), !test);
      const specRes = await get('/openapi.json');
      assert.equal(specRes.headers.get('x-robots-tag'), test ? 'noindex' : null);
      const spec = await specRes.json() as { paths: Record<string, unknown> };
      assert.ok(spec.paths['/api/vaults/v1/snapshots']);
      const lic = await (await get('/license')).text();
      assert.equal(lic.includes('id="vaults"'), !test);
      assert.equal(lic.includes('id="vaults-notice"'), !test);
      assert.equal(lic.includes('Other readings:'), !test);
      assert.equal(/same terms|cite ReserveWatch/.test(lic), false);
      assert.match(lic, /id="reuse-note"/);
      const ov = await (await get('/vaults')).text();
      assert.equal(ov.includes('"@type":"Dataset"'), true);
      assert.match(ov, /api\/vaults\/v1\/snapshots/);
      for (const p of ['/vaults/method', '/vaults/snapshots']) {
        const r = await get(p);
        assert.equal(r.headers.get('x-robots-tag'), test ? 'noindex' : null, p);
        const t = await r.text();
        assert.match(t, /How to cite ReserveWatch/, p);
        assert.ok(t.includes(`/vaults/snapshots/${entry.date}.json`), p);
      }
      const idx = await (await get('/api/vaults/v1/snapshots')).json() as { testNetwork: boolean; snapshots: { sha256: string; url: string }[] };
      assert.equal(idx.testNetwork, test);
      assert.equal(idx.snapshots[0].sha256, entry.sha256);
      const file = await get(`/vaults/snapshots/${entry.date}.json`);
      assert.equal(file.headers.get('x-content-sha256'), entry.sha256);
      const loans = await (await get('/api/vaults/v1/loans')).json() as { loans: { collateral_asset: null }[]; notice: string; license: string };
      assert.equal(loans.notice, 'https://thereservewatch.com/license#vaults-notice');
      assert.equal(loans.license, 'CC-BY-4.0');
      assert.equal(JSON.parse(await (await get(`/vaults/snapshots/${entry.date}.json`)).text()).license.spdx, 'CC-BY-4.0');
      assert.ok(loans.loans.length > 0 && loans.loans.every(l => l.collateral_asset === null));
      const mcp = await (await get('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_loans', arguments: {} } }) })).json() as { result: { structuredContent: { data: { testNetwork: boolean; loans: unknown[] } } } };
      assert.equal(mcp.result.structuredContent.data.testNetwork, test);
      assert.deepEqual(mcp.result.structuredContent.data.loans, loans.loans, 'MCP and API return the same loans');
    } finally {
      proc.kill();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}
