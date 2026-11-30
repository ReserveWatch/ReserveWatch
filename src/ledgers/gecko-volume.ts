// Solana 7-day USD volume from GeckoTerminal's free API.
// One pool-list call per token (the top pools page), then daily OHLCV for at
// most the top 3 qualifying pools. The other leg must be Circle USDC, Tether
// USDT, or wrapped SOL. Gold-versus-gold pools are left out so two tracked
// tokens cannot count the same pool twice. A failed call is not measured, not
// zero. An empty qualifying pool list is a measured zero.
//
// Calls share one limiter: one request at a time, at least 2.5s apart, so a
// pass stays under the free ~30 calls/minute budget. A 429 waits for a
// positive Retry-After, or backs off when the header is missing or zero
// (the live API often sends Retry-After: 0). The pass then continues.
// Tokens already measured are kept.

import {
  SOLANA_MAX_POOLS_PER_TOKEN, SOLANA_MIN_POOL_RESERVE_USD, SOLANA_MIN_POOL_VOLUME_24H_USD,
  SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, WINDOW_SEC,
  measuredToken, solanaLedgerFrom, unmeasuredToken,
  type LedgerMarketActivity, type TokenMarketActivity,
} from './markets.js';

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';

const QUOTE_MINTS = new Set([USDC_MINT, USDT_MINT, WSOL_MINT]);

/** About 24 calls/minute. Under GeckoTerminal's free ~30/minute limit. */
export const GECKO_MIN_INTERVAL_MS = 2_500;
/** First try plus retries after a 429. Then that token is left unmeasured and the pass continues. */
export const GECKO_MAX_ATTEMPTS = 6;
const MAX_BACKOFF_MS = 60_000;
/** A huge Retry-After must not stall the process. Shorter values are honored as sent. */
const MAX_RETRY_AFTER_MS = 120_000;
/**
 * Live 429s often send Retry-After: 0, which would retry immediately and keep tripping the limit.
 * A header under this floor is ignored and the call backs off instead.
 */
const MIN_USEFUL_RETRY_AFTER_MS = 1_000;
/** First pause after a 429 when Retry-After is missing or zero. Then it doubles. */
const BACKOFF_FLOOR_MS = 5_000;

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export type SleepFn = (ms: number) => Promise<void>;

export interface SolanaVolumeToken {
  id: string;
  address: string;
  displayCode: string;
}

export interface SolanaVolumeLoad {
  sourceReachable: boolean;
  byId: Record<string, TokenMarketActivity>;
  ledger: LedgerMarketActivity;
}

export interface GeckoOpts {
  fetchImpl?: FetchLike;
  now?: Date;
  /** Milliseconds between requests. Defaults to GECKO_MIN_INTERVAL_MS. Tests pass 0. */
  minIntervalMs?: number;
  /** Shared limiter. Production uses one process-wide limiter when this is omitted. */
  limiter?: GeckoLimiter;
  sleep?: SleepFn;
  /** Clock for spacing and Retry-After. Defaults to Date.now. */
  clock?: () => number;
  baseUrl?: string;
  timeoutMs?: number;
  maxAttempts?: number;
}

interface Leg { address: string; symbol: string }

export function quoteKind(address: string): 'USDC' | 'USDT' | 'SOL' | null {
  if (address === USDC_MINT) return 'USDC';
  if (address === USDT_MINT) return 'USDT';
  if (address === WSOL_MINT) return 'SOL';
  return null;
}

/** True when the daily candle starts inside the last 7 days. A candle that only overlaps the window is left out, so one old day is not added whole. */
export function candleInWindow(tsSec: number, nowSec: number): boolean {
  if (!Number.isFinite(tsSec)) return false;
  const start = tsSec > 1e12 ? Math.floor(tsSec / 1000) : tsSec;
  return start >= nowSec - WINDOW_SEC && start <= nowSec;
}

/** Sum USD volume from a GeckoTerminal ohlcv_list. Null when the body is not that shape. */
export function sumOhlcvUsd(body: unknown, nowSec: number): number | null {
  const list = (body as { data?: { attributes?: { ohlcv_list?: unknown } } })?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(list)) return null;
  let sum = 0;
  for (const row of list) {
    if (!Array.isArray(row) || row.length < 6) return null;
    const ts = Number(row[0]);
    const vol = Number(row[5]);
    if (!Number.isFinite(ts) || !Number.isFinite(vol) || vol < 0) return null;
    if (!candleInWindow(ts, nowSec)) continue;
    sum += vol;
  }
  return sum;
}

function tokenIndex(included: unknown): Map<string, Leg> {
  const map = new Map<string, Leg>();
  if (!Array.isArray(included)) return map;
  for (const item of included) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { id?: unknown; type?: unknown; attributes?: { address?: unknown; symbol?: unknown } };
    if (row.type !== 'token') continue;
    const address = String(row.attributes?.address ?? '').trim();
    const symbol = String(row.attributes?.symbol ?? '').trim();
    if (!address) continue;
    const leg = { address, symbol };
    if (row.id != null) map.set(String(row.id), leg);
    map.set(address, leg);
    map.set(`solana_${address}`, leg);
  }
  return map;
}

function addressFromId(id: string): string {
  const raw = id.trim();
  return raw.startsWith('solana_') ? raw.slice('solana_'.length) : raw;
}

function legOf(pool: any, rel: 'base_token' | 'quote_token', index: Map<string, Leg>): Leg | null {
  const id = pool?.relationships?.[rel]?.data?.id;
  if (id == null) return null;
  const known = index.get(String(id));
  if (known?.address) return known;
  // The live pools payload often omits `included` and puts the mint in the relationship id.
  const address = addressFromId(String(id));
  return address ? { address, symbol: '' } : null;
}

export interface CountedPool {
  address: string;
  quote: 'USDC' | 'USDT' | 'SOL';
  reserveUsd: number | null;
  volume24hUsd: number | null;
}

function usdNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return null;
}

function poolMetrics(pool: any): { reserveUsd: number | null; volume24hUsd: number | null } {
  const attrs = pool?.attributes;
  if (!attrs || typeof attrs !== 'object') return { reserveUsd: null, volume24hUsd: null };
  const volume = attrs.volume_usd;
  const h24 = volume && typeof volume === 'object' ? volume.h24 : null;
  return { reserveUsd: usdNumber(attrs.reserve_in_usd), volume24hUsd: usdNumber(h24) };
}

/**
 * Pools whose other leg is USDC, USDT, or wrapped SOL.
 * A pool between two tracked mints is gold-versus-gold and is not counted.
 * Returns null when a pool's legs could not be read (the week is then not measured).
 */
export function selectPools(body: unknown, mint: string, trackedMints: Set<string>): CountedPool[] | null {
  const data = (body as { data?: unknown })?.data;
  if (!Array.isArray(data)) return null;
  const index = tokenIndex((body as { included?: unknown }).included);
  const out: CountedPool[] = [];
  const seen = new Set<string>();
  for (const pool of data) {
    const address = String(pool?.attributes?.address ?? pool?.id ?? '').replace(/^solana_/, '').trim();
    if (!address) return null;
    const base = legOf(pool, 'base_token', index);
    const quote = legOf(pool, 'quote_token', index);
    if (!base || !quote) return null;
    const other = base.address === mint ? quote : quote.address === mint ? base : null;
    if (!other) continue;
    if (trackedMints.has(other.address) && other.address !== mint) continue;
    const kind = quoteKind(other.address);
    if (!kind || !QUOTE_MINTS.has(other.address)) continue;
    if (seen.has(address)) continue;
    seen.add(address);
    const metrics = poolMetrics(pool);
    out.push({ address, quote: kind, reserveUsd: metrics.reserveUsd, volume24hUsd: metrics.volume24hUsd });
  }
  return out;
}

/** A pool with no size fields is kept so a fixture or an unexpected payload is not silently zero. A present size below both thresholds is dust. */
export function poolQualifies(pool: CountedPool): boolean {
  const reserve = pool.reserveUsd;
  const vol = pool.volume24hUsd;
  if (reserve == null && vol == null) return true;
  if (reserve != null && reserve >= SOLANA_MIN_POOL_RESERVE_USD) return true;
  if (vol != null && vol >= SOLANA_MIN_POOL_VOLUME_24H_USD) return true;
  return false;
}

function poolRank(pool: CountedPool): number {
  return Math.max(pool.reserveUsd ?? 0, pool.volume24hUsd ?? 0);
}

/** Qualifying pools, largest first, capped so OHLCV stays a few calls per token. */
export function pickOhlcvPools(pools: CountedPool[], limit = SOLANA_MAX_POOLS_PER_TOKEN): CountedPool[] {
  return pools.filter(poolQualifies).sort((a, b) => poolRank(b) - poolRank(a)).slice(0, limit);
}

/** Retry-After as delay-seconds or an HTTP date. Null when the header is missing or not a wait. */
export function retryAfterMs(header: string | null, now: number): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const sec = Number(trimmed);
    if (!Number.isFinite(sec) || sec < 0) return null;
    return Math.round(sec * 1000);
  }
  const when = Date.parse(trimmed);
  if (!Number.isFinite(when)) return null;
  return Math.max(0, when - now);
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** One in-flight GeckoTerminal call at a time, with a minimum gap between starts. */
export class GeckoLimiter {
  private chain: Promise<void> = Promise.resolve();
  private nextAt = 0;

  constructor(
    readonly minIntervalMs: number,
    private readonly sleep: SleepFn,
    private readonly clock: () => number = Date.now,
  ) {}

  now(): number {
    return this.clock();
  }

  /** Push the next slot out to at least `ms` from the current clock. */
  hold(ms: number): void {
    if (!(ms > 0)) return;
    const until = this.clock() + ms;
    if (until > this.nextAt) this.nextAt = until;
  }

  async waitSlot(): Promise<void> {
    const wait = Math.max(0, this.nextAt - this.clock());
    if (wait > 0) await this.sleep(wait);
    this.nextAt = this.clock() + Math.max(0, this.minIntervalMs);
  }

  async exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const prev = this.chain;
    let release: () => void = () => {};
    this.chain = new Promise<void>(resolve => { release = resolve; });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

let sharedLimiter: GeckoLimiter | null = null;

export function sharedGeckoLimiter(): GeckoLimiter {
  if (!sharedLimiter) sharedLimiter = new GeckoLimiter(GECKO_MIN_INTERVAL_MS, delay);
  return sharedLimiter;
}

export function resetSharedGeckoLimiterForTests(): void {
  sharedLimiter = null;
}

function resolveLimiter(opts: GeckoOpts): GeckoLimiter {
  if (opts.limiter) return opts.limiter;
  const custom = opts.fetchImpl != null || opts.minIntervalMs != null || opts.sleep != null || opts.clock != null;
  if (!custom) return sharedGeckoLimiter();
  return new GeckoLimiter(opts.minIntervalMs ?? GECKO_MIN_INTERVAL_MS, opts.sleep ?? delay, opts.clock ?? Date.now);
}

const geckoBase = (opts: GeckoOpts) => (opts.baseUrl || process.env.GECKOTERMINAL_URL || 'https://api.geckoterminal.com/api/v2').replace(/\/+$/, '');

interface GeckoResult { status: number; body: unknown; retryAfter: string | null }

async function getJson(fetchImpl: FetchLike, url: string, timeoutMs: number): Promise<GeckoResult | null> {
  try {
    const res = await fetchImpl(url, {
      headers: { accept: 'application/json', 'user-agent': 'ReserveWatch' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const retryAfter = res.headers.get('retry-after');
    if (res.status === 429) return { status: 429, body: null, retryAfter };
    if (!res.ok) return { status: res.status, body: null, retryAfter };
    return { status: res.status, body: await res.json(), retryAfter };
  } catch {
    return null;
  }
}

async function spacedGet(
  limiter: GeckoLimiter,
  fetchImpl: FetchLike,
  url: string,
  timeoutMs: number,
  maxAttempts: number,
): Promise<GeckoResult | null> {
  return limiter.exclusive(async () => {
    let backoff = limiter.minIntervalMs > 0 ? Math.max(limiter.minIntervalMs, BACKOFF_FLOOR_MS) : 0;
    let last: GeckoResult | null = null;
    const attempts = Math.max(1, maxAttempts);
    for (let attempt = 1; attempt <= attempts; attempt++) {
      await limiter.waitSlot();
      const res = await getJson(fetchImpl, url, timeoutMs);
      if (!res || res.status !== 429) return res;
      last = res;
      if (attempt === attempts) return res;
      const parsed = retryAfterMs(res.retryAfter, limiter.now());
      const useful = parsed != null && parsed >= MIN_USEFUL_RETRY_AFTER_MS ? Math.min(parsed, MAX_RETRY_AFTER_MS) : null;
      const wait = useful ?? backoff;
      if (wait > 0) limiter.hold(wait);
      if (backoff > 0) backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
    }
    return last;
  });
}

export async function loadSolanaVolumes(tokens: SolanaVolumeToken[], opts: GeckoOpts = {}): Promise<SolanaVolumeLoad> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const nowSec = Math.floor(now.getTime() / 1000);
  const asOf = now.toISOString();
  const timeoutMs = opts.timeoutMs ?? 15000;
  const base = geckoBase(opts);
  const tracked = new Set(tokens.map(token => token.address));
  const limiter = resolveLimiter(opts);
  const maxAttempts = opts.maxAttempts ?? GECKO_MAX_ATTEMPTS;
  const byId: Record<string, TokenMarketActivity> = {};

  const read = (url: string) => spacedGet(limiter, fetchImpl, url, timeoutMs, maxAttempts);

  const unread = (token: SolanaVolumeToken, note: string) => {
    byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, note);
  };

  try {
    for (const token of tokens) {
      const poolsUrl = `${base}/networks/solana/tokens/${encodeURIComponent(token.address)}/pools?page=1`;
      const first = await read(poolsUrl);
      if (!first) {
        unread(token, 'The pool list could not be read, so 7-day volume is not measured.');
        continue;
      }
      if (first.status === 429) {
        unread(token, 'GeckoTerminal rate limit. 7-day volume is not measured.');
        continue;
      }
      if (first.status !== 200 || first.body == null) {
        unread(token, `The pool list returned HTTP ${first.status}, so 7-day volume is not measured.`);
        continue;
      }
      const selected = selectPools(first.body, token.address, tracked);
      if (selected == null) {
        unread(token, 'A pool\'s tokens could not be read, so 7-day volume is not measured.');
        continue;
      }
      const picked = pickOhlcvPools(selected);
      if (picked.length === 0) {
        const note = selected.length === 0
          ? 'No USDC, USDT, or SOL pools. Measured zero. Gold-versus-gold pools are not counted.'
          : 'No USDC, USDT, or SOL pool above the liquidity threshold. Measured zero. Gold-versus-gold pools are not counted.';
        byId[token.id] = measuredToken(
          token.id, 'solana', 0, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, asOf,
          'Measured zero',
          note,
        );
        continue;
      }
      let usd = 0;
      let failed = false;
      const quotes = new Set<string>();
      for (const pool of picked) {
        const ohlcv = await read(`${base}/networks/solana/pools/${encodeURIComponent(pool.address)}/ohlcv/day?aggregate=1&limit=8&currency=usd`);
        if (!ohlcv || ohlcv.status !== 200) { failed = true; break; }
        const part = sumOhlcvUsd(ohlcv.body, nowSec);
        if (part == null) { failed = true; break; }
        usd += part;
        quotes.add(pool.quote);
      }
      if (failed) {
        unread(token, 'Pool daily volume could not be read, so 7-day volume is not measured.');
        continue;
      }
      const quoteList = [...quotes].sort().join(', ');
      byId[token.id] = measuredToken(
        token.id, 'solana', usd, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, asOf,
        usd === 0 ? 'Measured zero' : '',
        usd === 0
          ? `Measured zero. Pools counted: ${quoteList}.`
          : `Pools counted: ${quoteList}. ${SOLANA_VOLUME_METHOD}`,
      );
    }
  } catch {
    for (const token of tokens) {
      if (!byId[token.id]) unread(token, 'The volume read failed, so 7-day volume is not measured.');
    }
  }

  const rows = tokens.map(token => byId[token.id] ?? unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'No volume reading for this token.'));
  const ledger = solanaLedgerFrom(rows, asOf);
  return {
    sourceReachable: ledger.measured && ledger.usdTotal != null,
    byId: Object.fromEntries(rows.map(row => [row.tokenId, row])),
    ledger,
  };
}
