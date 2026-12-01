// Key lookup for the rate limiter. A missing or revoked key is treated as anonymous.
import type { Request } from 'express';
import { paidRateLimitPerMin, paidStorePath, paidTierEnabled } from './config.js';
import { hashSecret, openStore, type PaidDb } from './store.js';

export function hasActivePlan(db: PaidDb, userId: string, plan: 'alerts' | 'api'): boolean {
  return db.subs.some(s => s.userId === userId && s.plan === plan && (s.status === 'active' || s.status === 'trialing'));
}

export function bearerKey(q: Request): string | null {
  const header = q.get('authorization') || '';
  const m = /^Bearer\s+(rw_[A-Za-z0-9_-]+)$/.exec(header.trim());
  return m ? m[1] : null;
}

export function paidLimitChoice(q: Request, dataDir: string): { bucket: string; limit: number; onCount: () => void } | null {
  if (!paidTierEnabled()) return null;
  const raw = bearerKey(q);
  if (!raw) return null;
  const store = openStore(paidStorePath(process.env, dataDir));
  const db = store.load();
  const row = db.keys.find(k => k.hash === hashSecret(raw) && !k.revokedAt);
  if (!row) return null;
  if (!hasActivePlan(db, row.userId, 'api')) return null;
  return {
    bucket: `key:${row.id}`,
    limit: paidRateLimitPerMin(),
    onCount: () => store.update(next => {
      const key = next.keys.find(k => k.id === row.id);
      if (key) key.uses += 1;
    }),
  };
}
