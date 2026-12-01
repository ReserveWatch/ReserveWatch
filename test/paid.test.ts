import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { app } from '../src/server.ts';
import type { ChangeEvent } from '../src/history.ts';
import { attestationPastNotes, notesFromChanges, vaultStatusNotes } from '../src/paid/match.ts';
import { recordStripeEvent, verifyStripeSignature } from '../src/paid/stripe.ts';
import { deliverNotes } from '../src/paid/dispatch.ts';
import { setMailSink } from '../src/paid/mail.ts';
import { hashSecret, openStore } from '../src/paid/store.ts';
import { paidLimitChoice } from '../src/paid/access.ts';
import { rateLimiter } from '../src/ratelimit.ts';
import { paidTierEnabled } from '../src/paid/config.ts';

test('paid tier is off unless the env flag is exactly on', () => {
  assert.equal(paidTierEnabled({}), false);
  assert.equal(paidTierEnabled({ PAID_TIER_ENABLED: '0' }), false);
  assert.equal(paidTierEnabled({ PAID_TIER_ENABLED: 'true' }), true);
});

test('with the flag unset, pricing and account are invisible', { skip: !!process.env.PAID_TIER_ENABLED }, async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = (p: string) => fetch(`http://127.0.0.1:${port}${p}`);
  try {
    assert.equal((await get('/pricing')).status, 404);
    assert.equal((await get('/account')).status, 404);
    assert.equal((await get('/api/stripe/webhook')).status, 404);
    const home = await (await get('/')).text();
    assert.equal(home.includes('href="/pricing"'), false);
    assert.equal(home.includes('>Pricing<'), false);
    const terms = await (await get('/terms')).text();
    assert.equal(terms.includes('Terms pending'), false);
    assert.match(terms, /Informational service/);
    const map = await (await get('/sitemap.xml')).text();
    assert.equal(map.includes('/pricing'), false);
    assert.equal(map.includes('/account'), false);
    const news = await get('/api/news');
    const left = news.headers.get('ratelimit-remaining');
    for (let i = 0; i < 3; i++) assert.equal((await fetch(`http://127.0.0.1:${port}/api/stripe/webhook`, { method: 'POST', body: '{}' })).status, 404);
    const again = await get('/api/news');
    if (left != null) assert.equal(again.headers.get('ratelimit-remaining'), String(Number(left) - 1));
    const keyed = { get: (n: string) => n === 'authorization' ? 'Bearer rw_nope' : undefined } as never;
    assert.equal(paidLimitChoice(keyed, dirUnused()), null);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('change notes reuse the history kinds and skip a first vault sighting', () => {
  const events: ChangeEvent[] = [
    { at: '2026-12-01T00:00:00Z', ledger: 'xrpl', tokenId: 'meld-gld', kind: 'supply', text: 'Supply changed.' },
    { at: '2026-12-01T00:00:00Z', ledger: 'xrpl', tokenId: 'meld-gld', kind: 'control', text: 'Flag changed.' },
    { at: '2026-12-01T00:00:00Z', ledger: 'xrpl', tokenId: 'new-token', kind: 'appeared', text: 'Token first seen in this history.' },
    { at: '2026-12-01T00:00:00Z', ledger: 'xrpl', tokenId: 'meld-gld', kind: 'peg', text: 'Peg moved.' },
  ];
  const notes = notesFromChanges(events);
  assert.deepEqual(notes.map(n => n.type), ['supply', 'control', 'new-issuer']);
  const past = attestationPastNotes([{ tokenId: 'paxg', nextReportExpectedBy: '2026-01-01' }], '2026-12-01');
  assert.equal(past[0]?.marker, 'past:2026-01-01');
  assert.equal(attestationPastNotes([{ tokenId: 'paxg', nextReportExpectedBy: '2026-12-02' }], '2026-12-01').length, 0);
  const first = vaultStatusNotes({}, [{ id: 'loan1', status: 'Active' }]);
  assert.equal(first.notes.length, 0);
  const second = vaultStatusNotes(first.seen, [{ id: 'loan1', status: 'Defaulted' }]);
  assert.equal(second.notes.length, 1);
  assert.match(second.notes[0].text, /Active to Defaulted/);
  assert.match(second.notes[0].text, /not a prediction/);
});

test('stripe signatures reject a tampered body', () => {
  const secret = 'whsec_test';
  const raw = '{"ok":true}';
  const t = '1700000000';
  const v1 = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  assert.equal(verifyStripeSignature(raw, `t=${t},v1=${v1}`, secret, 1700000000 * 1000), true);
  assert.equal(verifyStripeSignature(raw + 'x', `t=${t},v1=${v1}`, secret, 1700000000 * 1000), false);
});

test('an active plan sends one note and counts a keyed request above the anonymous limit', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-paid-'));
  const file = path.join(dir, 'paid-tier.json');
  const store = openStore(file);
  const sent: string[] = [];
  setMailSink(m => { sent.push(`${m.to} ${m.subject}`); });
  store.update(db => {
    db.users.push({ id: 'usr_1', email: 'reader@example.com', createdAt: '2026-12-01T00:00:00Z', stripeCustomerId: null });
    db.subs.push({ userId: 'usr_1', plan: 'alerts', status: 'active', subscriptionId: 'sub_1', customerId: 'cus_1' });
    db.users.push({ id: 'usr_2', email: 'api-only@example.com', createdAt: '2026-12-01T00:00:00Z', stripeCustomerId: null });
    db.subs.push({ userId: 'usr_2', plan: 'api', status: 'active', subscriptionId: 'sub_2', customerId: 'cus_2' });
    db.alerts.push({ id: 'alt_1', userId: 'usr_1', target: 'meld-gld', types: ['supply'], webhookUrl: null });
    db.alerts.push({ id: 'alt_2', userId: 'usr_2', target: 'meld-gld', types: ['supply'], webhookUrl: null });
    db.keys.push({ id: 'key_1', userId: 'usr_1', hash: hashSecret('rw_test'), prefix: 'rw_test', createdAt: '2026-12-01T00:00:00Z', revokedAt: null, uses: 0 });
  });
  const note = { type: 'supply' as const, target: 'meld-gld', text: 'Supply changed.' };
  assert.equal(await deliverNotes(store, [note, note]), 1);
  assert.equal(sent.length, 1);
  assert.equal(await deliverNotes(store, [note]), 0);
  setMailSink(null);

  let now = 1_000;
  const limiter = rateLimiter(1, 60_000, () => now, q => q.get('x-key') === 'yes' ? { bucket: 'key:key_1', limit: 3, onCount: () => store.update(db => { const k = db.keys[0]; if (k) k.uses += 1; }) } : null);
  const hits: number[] = [];
  const run = (keyed: boolean) => new Promise<number>(resolve => {
    const q = { get: (n: string) => n === 'x-key' && keyed ? 'yes' : undefined, ip: '1.1.1.1', socket: { remoteAddress: '1.1.1.1' } } as never;
    const headers: Record<string, string> = {};
    const r = { set(k: string, v: string) { headers[k] = v; return r; }, status() { return r; }, json() { resolve(429); } } as never;
    limiter(q, r, () => resolve(200));
  });
  hits.push(await run(false));
  hits.push(await run(false));
  hits.push(await run(true));
  hits.push(await run(true));
  assert.deepEqual(hits, [200, 429, 200, 200]);
  assert.equal(store.load().keys[0].uses, 2);
  assert.equal(sent.some(s => s.includes('api-only@example.com')), false);
});

test('a second checkout keeps the other plan', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-paid-stripe-'));
  const store = openStore(path.join(dir, 'paid-tier.json'));
  store.update(db => {
    db.users.push({ id: 'usr_1', email: 'reader@example.com', createdAt: '2026-12-01T00:00:00Z', stripeCustomerId: null });
  });
  recordStripeEvent(store, { type: 'checkout.session.completed', data: { object: { customer: 'cus_1', subscription: 'sub_a', metadata: { userId: 'usr_1', plan: 'alerts' } } } });
  recordStripeEvent(store, { type: 'checkout.session.completed', data: { object: { customer: 'cus_1', subscription: 'sub_b', metadata: { userId: 'usr_1', plan: 'api' } } } });
  recordStripeEvent(store, { type: 'customer.subscription.deleted', data: { object: { id: 'sub_b', metadata: { userId: 'usr_1', plan: 'api' } } } });
  const subs = store.load().subs;
  assert.equal(subs.find(s => s.plan === 'alerts')?.status, 'active');
  assert.equal(subs.find(s => s.plan === 'api')?.status, 'canceled');
});

function dirUnused(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rw-paid-off-'));
}

test('with the flag on, pricing and account render and the sitemap lists them', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-paid-on-'));
  const code = `const { app } = await import(${JSON.stringify(new URL('../src/server.ts', import.meta.url).href)}); const s = app.listen(0, '127.0.0.1', () => console.log('PORT=' + s.address().port));`;
  const proc: ChildProcess = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], {
    env: { ...process.env, PAID_TIER_ENABLED: '1', DATA_DIR: dir, VAULTS_REFRESH_SEC: '0', NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  const port = await new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('child did not start: ' + out)), 30000);
    proc.stdout!.on('data', d => { out += d; const m = /PORT=(\d+)/.exec(out); if (m) { clearTimeout(timer); resolve(Number(m[1])); } });
    proc.stderr!.on('data', d => { out += d; });
    proc.on('exit', c => { clearTimeout(timer); reject(new Error(`child exited ${c}: ${out}`)); });
  });
  const get = (p: string) => fetch(`http://127.0.0.1:${port}${p}`);
  try {
    const pricing = await get('/pricing');
    assert.equal(pricing.status, 200);
    const html = await pricing.text();
    assert.match(html, /TODO/);
    assert.match(html, /href="\/disclaimer"/);
    assert.match(html, /Terms pending|terms pending|Paid terms/);
    assert.equal(/investment advice is to|safe to (buy|hold)|collateralized/i.test(html), false);
    const home = await (await get('/')).text();
    assert.match(home, /href="\/pricing"/);
    const terms = await (await get('/terms')).text();
    assert.match(terms, /Terms pending/);
    assert.match(terms, /Informational service/);
    const map = await (await get('/sitemap.xml')).text();
    assert.match(map, /\/pricing</);
    const account = await (await get('/account')).text();
    assert.match(account, /sign-in link/i);
  } finally {
    proc.kill();
  }
});
