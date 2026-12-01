// Account, pricing, and Stripe routes. Each handler returns 404 while the flag is off.
import type { Express, Request, Response } from 'express';
import { hasActivePlan } from './access.js';
import { isAlertType, paidStorePath, paidTierEnabled } from './config.js';
import { accountPage, paidTermsBlock, pricingPage } from './pages.js';
import { sendMail } from './mail.js';
import { createCheckout, createPortal, recordStripeEvent, verifyStripeSignature } from './stripe.js';
import { hashSecret, newId, newSecret, openStore, readSessionId, signSession, type PaidStore } from './store.js';

function want(q: Request, r: Response): boolean {
  if (paidTierEnabled()) return true;
  r.status(404).type('text/plain').send('Not found');
  return false;
}

function userOf(store: PaidStore, q: Request) {
  const db = store.load();
  const id = readSessionId(q.get('cookie'), db.cookieSecret);
  if (!id) return null;
  const session = db.sessions.find(s => s.id === id && s.expiresAt > new Date().toISOString());
  if (!session) return null;
  return db.users.find(u => u.id === session.userId) ?? null;
}

async function readRaw(q: Request): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of q) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

export function mountPaidRoutes(app: Express, opts: { dataDir: string; siteUrl: string; page: (o: { title: string; description: string; path: string; body: string }) => string }): void {
  const store = () => openStore(paidStorePath(process.env, opts.dataDir));
  const html = (res: Response, path: string, doc: { title: string; description: string; body: string }) => {
    res.send(opts.page({ ...doc, path }));
  };

  app.get('/pricing', (_q, r) => {
    if (!want(_q, r)) return;
    html(r, '/pricing', pricingPage());
  });
  app.get('/account', (q, r) => {
    if (!want(q, r)) return;
    const db = store().load();
    const user = userOf(store(), q);
    if (!user) return void html(r, '/account', accountPage({}));
    const plans = db.subs.filter(s => s.userId === user.id);
    html(r, '/account', accountPage({
      email: user.email,
      plan: plans.length ? plans.map(s => `${s.plan} (${s.status})`).join(', ') : 'none',
      keys: db.keys.filter(k => k.userId === user.id && !k.revokedAt).map(k => ({ id: k.id, prefix: k.prefix, uses: k.uses })),
      alerts: db.alerts.filter(a => a.userId === user.id).map(a => ({ id: a.id, target: a.target, types: a.types })),
    }));
  });
  app.post('/account/magic', async (q, r) => {
    if (!want(q, r)) return;
    const raw = await readRaw(q);
    const email = String(new URLSearchParams(raw).get('email') || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return void r.status(400).type('text/plain').send('Enter an email address.');
    const token = newSecret();
    const s = store();
    s.update(db => {
      db.magic = db.magic.filter(m => m.expiresAt > new Date().toISOString());
      db.magic.push({ hash: hashSecret(token), email, expiresAt: new Date(Date.now() + 30 * 60_000).toISOString() });
    });
    const link = `${opts.siteUrl}/account/magic?token=${encodeURIComponent(token)}`;
    await sendMail({ to: email, subject: 'ReserveWatch sign-in link', text: `Sign in: ${link}\n\nThe link expires in 30 minutes. If you did not ask for it, ignore this message.` });
    r.type('text/html').send(opts.page({ title: 'Check your email · ReserveWatch', description: 'A sign-in link was requested.', path: '/account', body: '<div class="legal"><h1>Check your email</h1><p>If that address can receive mail, a sign-in link is on its way. It expires in 30 minutes.</p></div>' }));
  });
  app.get('/account/magic', (q, r) => {
    if (!want(q, r)) return;
    const token = String(q.query.token || '');
    const s = store();
    const db = s.load();
    const row = db.magic.find(m => m.hash === hashSecret(token) && m.expiresAt > new Date().toISOString());
    if (!row) return void r.status(400).type('text/plain').send('That link is expired or unknown.');
    let user = db.users.find(u => u.email === row.email);
    if (!user) {
      user = { id: newId('usr_'), email: row.email, createdAt: new Date().toISOString(), stripeCustomerId: null };
      db.users.push(user);
    }
    const session = { id: newId('ses_'), userId: user.id, expiresAt: new Date(Date.now() + 30 * 864e5).toISOString() };
    db.sessions.push(session);
    db.magic = db.magic.filter(m => m.hash !== row.hash);
    s.save(db);
    const cookie = signSession(session.id, db.cookieSecret);
    r.set('Set-Cookie', `paid_session=${encodeURIComponent(cookie)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000`);
    r.redirect(303, '/account');
  });
  app.post('/account/keys', (q, r) => {
    if (!want(q, r)) return;
    const s = store();
    const user = userOf(s, q);
    if (!user) return void r.status(401).type('text/plain').send('Sign in first.');
    const db = s.load();
    if (!hasActivePlan(db, user.id, 'api')) return void r.status(402).type('text/plain').send('An active API plan is required before a key is created.');
    const secret = `rw_${newSecret()}`;
    const row = { id: newId('key_'), userId: user.id, hash: hashSecret(secret), prefix: secret.slice(0, 10), createdAt: new Date().toISOString(), revokedAt: null, uses: 0 };
    s.update(next => { next.keys.push(row); });
    r.type('text/html').send(opts.page({ title: 'New API key · ReserveWatch', description: 'Copy the key now. It is not shown again.', path: '/account', body: `<div class="legal"><h1>New API key</h1><p>Copy this key now. It is stored only as a hash and will not be shown again.</p><p><code>${secret}</code></p><p>Send it as <code>Authorization: Bearer</code> on <code>/api/*</code>. The MCP server does not take a key. <a href="/account">Back</a></p></div>` }));
  });
  app.post('/account/keys/:id/revoke', (q, r) => {
    if (!want(q, r)) return;
    const s = store();
    const user = userOf(s, q);
    if (!user) return void r.status(401).type('text/plain').send('Sign in first.');
    s.update(db => {
      const row = db.keys.find(k => k.id === q.params.id && k.userId === user.id);
      if (row) row.revokedAt = new Date().toISOString();
    });
    r.redirect(303, '/account');
  });
  app.post('/account/alerts', async (q, r) => {
    if (!want(q, r)) return;
    const s = store();
    const user = userOf(s, q);
    if (!user) return void r.status(401).type('text/plain').send('Sign in first.');
    const form = new URLSearchParams(await readBody(q));
    const target = (form.get('target') || '').trim();
    const types = form.getAll('types').filter(isAlertType);
    const webhook = (form.get('webhook') || '').trim();
    if (!target || !types.length) return void r.status(400).type('text/plain').send('Choose a target and at least one change.');
    if (webhook && !/^https:\/\//.test(webhook)) return void r.status(400).type('text/plain').send('A webhook must be an https URL.');
    s.update(db => { db.alerts.push({ id: newId('alt_'), userId: user.id, target, types, webhookUrl: webhook || null }); });
    r.redirect(303, '/account');
  });
  app.post('/account/checkout', async (q, r) => {
    if (!want(q, r)) return;
    const s = store();
    const user = userOf(s, q);
    if (!user) return void r.redirect(303, '/account');
    const plan = new URLSearchParams(await readBody(q)).get('plan') === 'api' ? 'api' : 'alerts';
    const result = await createCheckout({ plan, email: user.email, userId: user.id, customerId: user.stripeCustomerId, siteUrl: opts.siteUrl });
    if ('error' in result) return void r.status(503).type('text/plain').send(result.error);
    r.redirect(303, result.url);
  });
  app.post('/account/portal', async (q, r) => {
    if (!want(q, r)) return;
    const user = userOf(store(), q);
    if (!user?.stripeCustomerId) return void r.status(400).type('text/plain').send('No billing customer yet.');
    const result = await createPortal({ customerId: user.stripeCustomerId, siteUrl: opts.siteUrl });
    if ('error' in result) return void r.status(503).type('text/plain').send(result.error);
    r.redirect(303, result.url);
  });
  app.post('/api/stripe/webhook', async (q, r) => {
    if (!want(q, r)) return;
    const raw = await readRaw(q);
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
    if (!verifyStripeSignature(raw, q.get('stripe-signature'), secret)) return void r.status(400).json({ error: 'bad signature' });
    let event: { type?: string; data?: { object?: Record<string, unknown> } };
    try { event = JSON.parse(raw) as typeof event; }
    catch { return void r.status(400).json({ error: 'bad json' }); }
    recordStripeEvent(store(), event);
    r.json({ received: true });
  });
}

async function readBody(q: Request): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of q) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

export { paidTermsBlock };
