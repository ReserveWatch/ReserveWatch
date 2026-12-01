// Simple per-IP fixed-window limit for the free JSON API and MCP endpoint. In memory, no storage, no
// accounts. Generous enough that ordinary use and crawlers never notice; it only stops floods that would
// slow the site for everyone. RATE_LIMIT_PER_MIN=0 turns it off.
import type { NextFunction, Request, Response } from 'express';

const parsed = Number(process.env.RATE_LIMIT_PER_MIN ?? 120);
export const RATE_LIMIT_PER_MIN = Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 120;
const WINDOW_MS = 60_000;

/** Fly sets Fly-Client-IP to the real client address; elsewhere the socket address is used. */
export function clientIp(q: Request): string {
  const fly = q.get('fly-client-ip');
  return (fly && fly.trim()) || q.ip || q.socket.remoteAddress || 'unknown';
}

export interface LimitChoice { bucket: string; limit: number; onCount?: () => void }

export function rateLimiter(limit = RATE_LIMIT_PER_MIN, windowMs = WINDOW_MS, now: () => number = Date.now, choose?: (q: Request) => LimitChoice | null) {
  const hits = new Map<string, { start: number; n: number }>();
  let lastSweep = now();
  return (q: Request, r: Response, next: NextFunction) => {
    const choice = choose?.(q) ?? null;
    const cap = choice?.limit ?? limit;
    if (cap <= 0) return next();
    const t = now();
    if (t - lastSweep > windowMs) {
      for (const [k, v] of hits) if (t - v.start >= windowMs) hits.delete(k);
      lastSweep = t;
    }
    const key = choice?.bucket ?? clientIp(q);
    let h = hits.get(key);
    if (!h || t - h.start >= windowMs) { h = { start: t, n: 0 }; hits.set(key, h); }
    h.n++;
    const reset = Math.max(1, Math.ceil((h.start + windowMs - t) / 1000));
    r.set('RateLimit-Limit', String(cap));
    r.set('RateLimit-Remaining', String(Math.max(0, cap - h.n)));
    r.set('RateLimit-Reset', String(reset));
    if (h.n > cap) {
      r.set('Retry-After', String(reset));
      const scope = choice ? '' : ' per IP';
      return void r.status(429).json({ error: `rate limited: ${cap} requests per minute${scope}. Retry after ${reset}s. Cache responses; the data refreshes every few minutes.` });
    }
    choice?.onCount?.();
    next();
  };
}
