// Paid alerts and the paid API tier. Off unless PAID_TIER_ENABLED is exactly "1" or "true".
// While off, no pricing page, account page, nav link, or sitemap entry is published.

export function paidTierEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const v = (env.PAID_TIER_ENABLED ?? '').trim().toLowerCase();
  return v === '1' || v === 'true';
}

export function paidStorePath(env: NodeJS.ProcessEnv = process.env, dataDir?: string): string {
  if (env.PAID_STORE_PATH?.trim()) return env.PAID_STORE_PATH.trim();
  const dir = dataDir || env.DATA_DIR || 'data';
  return `${dir.replace(/\/+$/, '')}/paid-tier.json`;
}

export function paidFromEmail(env: NodeJS.ProcessEnv = process.env): string {
  return (env.PAID_FROM_EMAIL || env.CONTACT_EMAIL || 'josh@thereservewatch.com').trim();
}

export function paidRateLimitPerMin(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.PAID_RATE_LIMIT_PER_MIN ?? 600);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 600;
}

export function stripePriceId(plan: 'alerts' | 'api', env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = plan === 'alerts' ? env.STRIPE_PRICE_ALERTS : env.STRIPE_PRICE_API;
  const id = raw?.trim();
  return id ? id : null;
}

export const ALERT_TYPES = ['supply', 'control', 'attestation', 'new-issuer', 'vault-status'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export function isAlertType(value: string): value is AlertType {
  return (ALERT_TYPES as readonly string[]).includes(value);
}

/** Routes that must 404 before the free rate limiter while the paid tier is off. */
export function paidSurfacePath(path: string): boolean {
  return path === '/pricing' || path === '/account' || path.startsWith('/account/')
    || path === '/api/stripe' || path.startsWith('/api/stripe/')
    || path === '/api/account' || path.startsWith('/api/account/')
    || path === '/api/keys' || path.startsWith('/api/keys/');
}
