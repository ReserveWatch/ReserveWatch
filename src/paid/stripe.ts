// Stripe test mode. Prices and secrets come from the environment. Nothing here is a live charge.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { stripePriceId } from './config.js';
import type { PaidStore } from './store.js';

export function recordStripeEvent(store: PaidStore, event: { type?: string; data?: { object?: Record<string, unknown> } }): void {
  const obj = event.data?.object ?? {};
  const meta = (obj.metadata ?? {}) as { userId?: string; plan?: string };
  const plan = meta.plan === 'api' ? 'api' : meta.plan === 'alerts' ? 'alerts' : null;
  const customer = typeof obj.customer === 'string' ? obj.customer : null;
  if (event.type === 'checkout.session.completed' && meta.userId && plan) {
    const subId = typeof obj.subscription === 'string' ? obj.subscription : null;
    const chosen: 'alerts' | 'api' = plan;
    store.update(db => {
      const user = db.users.find(u => u.id === meta.userId);
      if (user && customer) user.stripeCustomerId = customer;
      const row = db.subs.find(x => x.userId === meta.userId && x.plan === chosen);
      const next = { userId: meta.userId!, plan: chosen, status: 'active', subscriptionId: subId, customerId: customer };
      if (row) Object.assign(row, next);
      else db.subs.push(next);
    });
    return;
  }
  if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    const status = event.type === 'customer.subscription.deleted' ? 'canceled' : String(obj.status || 'active');
    const subId = typeof obj.id === 'string' ? obj.id : null;
    store.update(db => {
      const row = db.subs.find(x => (subId && x.subscriptionId === subId) || (plan != null && meta.userId != null && x.userId === meta.userId && x.plan === plan));
      if (row) row.status = status;
    });
  }
}

export function verifyStripeSignature(raw: string, header: string | undefined, secret: string, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=') as [string, string]));
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1) return false;
  const age = Math.abs(now - Number(t) * 1000);
  if (!Number.isFinite(age) || age > 5 * 60_000) return false;
  const expect = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  const a = Buffer.from(v1);
  const b = Buffer.from(expect);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createCheckout(opts: {
  plan: 'alerts' | 'api';
  email: string;
  userId: string;
  customerId: string | null;
  siteUrl: string;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}): Promise<{ url: string } | { error: string }> {
  const env = opts.env ?? process.env;
  const key = env.STRIPE_SECRET_KEY?.trim();
  const price = stripePriceId(opts.plan, env);
  if (!key || !price) return { error: 'Billing is not configured. Set STRIPE_SECRET_KEY and the price id.' };
  const body = new URLSearchParams({
    mode: 'subscription',
    success_url: `${opts.siteUrl}/account?checkout=return`,
    cancel_url: `${opts.siteUrl}/pricing`,
    'line_items[0][price]': price,
    'line_items[0][quantity]': '1',
    'metadata[userId]': opts.userId,
    'metadata[plan]': opts.plan,
    'subscription_data[metadata][userId]': opts.userId,
    'subscription_data[metadata][plan]': opts.plan,
  });
  if (opts.customerId) body.set('customer', opts.customerId);
  else body.set('customer_email', opts.email);
  const res = await (opts.fetchImpl ?? fetch)('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await res.json() as { url?: string; error?: { message?: string } };
  if (!res.ok || !json.url) return { error: json.error?.message || `stripe ${res.status}` };
  return { url: json.url };
}

export async function createPortal(opts: { customerId: string; siteUrl: string; env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch }): Promise<{ url: string } | { error: string }> {
  const env = opts.env ?? process.env;
  const key = env.STRIPE_SECRET_KEY?.trim();
  if (!key) return { error: 'Billing is not configured.' };
  const body = new URLSearchParams({ customer: opts.customerId, return_url: `${opts.siteUrl}/account` });
  const res = await (opts.fetchImpl ?? fetch)('https://api.stripe.com/v1/billing_portal/sessions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await res.json() as { url?: string; error?: { message?: string } };
  if (!res.ok || !json.url) return { error: json.error?.message || `stripe ${res.status}` };
  return { url: json.url };
}
