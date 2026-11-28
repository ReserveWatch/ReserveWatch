// Solana 7-day USD volume from GeckoTerminal's free API.
// Pools for each tracked mint, then daily OHLCV. USD volume only when the
// other leg is Circle USDC, Tether USDT, or wrapped SOL. Gold-versus-gold
// pools are left out so two tracked tokens cannot count the same pool twice.
// A failed call is not measured, not zero. An empty qualifying pool list is
// a measured zero. Requests are spaced so a pass stays under ~30/minute.

import {
  SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, WINDOW_SEC,
  measuredToken, rollupLedger, unmeasuredToken,
  type LedgerMarketActivity, type TokenMarketActivity,
} from './markets.js';

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';

const QUOTE_MINTS = new Set([USDC_MINT, USDT_MINT, WSOL_MINT]);

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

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
  /** Milliseconds between requests. About 2.1s stays under 30/minute. Tests pass 0. */
  minIntervalMs?: number;
  baseUrl?: string;
  timeoutMs?: number;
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

export interface CountedPool { address: string; quote: 'USDC' | 'USDT' | 'SOL' }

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
    out.push({ address, quote: kind });
  }
  return out;
}

const geckoBase = (opts: GeckoOpts) => (opts.baseUrl || process.env.GECKOTERMINAL_URL || 'https://api.geckoterminal.com/api/v2').replace(/\/+$/, '');

async function getJson(fetchImpl: FetchLike, url: string, timeoutMs: number): Promise<{ status: number; body: unknown } | null> {
  try {
    const res = await fetchImpl(url, {
      headers: { accept: 'application/json', 'user-agent': 'ReserveWatch' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 429) return { status: 429, body: null };
    if (!res.ok) return { status: res.status, body: null };
    return { status: res.status, body: await res.json() };
  } catch {
    return null;
  }
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function loadSolanaVolumes(tokens: SolanaVolumeToken[], opts: GeckoOpts = {}): Promise<SolanaVolumeLoad> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const nowSec = Math.floor(now.getTime() / 1000);
  const asOf = now.toISOString();
  const gap = opts.minIntervalMs ?? 2100;
  const timeoutMs = opts.timeoutMs ?? 15000;
  const base = geckoBase(opts);
  const tracked = new Set(tokens.map(token => token.address));
  const byId: Record<string, TokenMarketActivity> = {};
  let reachable = false;
  let nextAt = 0;

  const read = async (url: string) => {
    const wait = Math.max(0, nextAt - Date.now());
    nextAt = Date.now() + gap;
    await delay(wait);
    return getJson(fetchImpl, url, timeoutMs);
  };

  const failAll = (note: string): SolanaVolumeLoad => {
    for (const token of tokens) {
      byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, note);
    }
    return {
      sourceReachable: false,
      byId,
      ledger: rollupLedger('solana', Object.values(byId), SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, null),
    };
  };

  try {
    for (const token of tokens) {
      const poolsUrl = `${base}/networks/solana/tokens/${encodeURIComponent(token.address)}/pools?page=1`;
      const first = await read(poolsUrl);
      if (!first) {
        byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'The pool list could not be read, so 7-day volume is not measured.');
        continue;
      }
      if (first.status === 429) return failAll('GeckoTerminal rate limit. 7-day volume is not measured.');
      reachable = true;
      if (first.status !== 200 || first.body == null) {
        byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, `The pool list returned HTTP ${first.status}, so 7-day volume is not measured.`);
        continue;
      }
      let body = first.body as { data?: unknown[] };
      const page1 = Array.isArray(body.data) ? body.data.length : 0;
      if (page1 >= 20) {
        const second = await read(`${base}/networks/solana/tokens/${encodeURIComponent(token.address)}/pools?page=2`);
        if (!second) {
          byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'A later pool page could not be read, so 7-day volume is not measured.');
          continue;
        }
        if (second.status === 429) return failAll('GeckoTerminal rate limit. 7-day volume is not measured.');
        if (second.status === 200 && second.body && Array.isArray((second.body as { data?: unknown[] }).data)) {
          const extra = (second.body as { data: unknown[]; included?: unknown[] });
          const included = [
            ...((body as { included?: unknown[] }).included ?? []),
            ...(extra.included ?? []),
          ];
          body = { ...body, data: [...(body.data ?? []), ...extra.data], included } as { data?: unknown[] };
        } else if (second.status !== 200) {
          byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'A later pool page could not be read, so 7-day volume is not measured.');
          continue;
        }
      }
      const selected = selectPools(body, token.address, tracked);
      if (selected == null) {
        byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'A pool\'s tokens could not be read, so 7-day volume is not measured.');
        continue;
      }
      if (selected.length === 0) {
        byId[token.id] = measuredToken(
          token.id, 'solana', 0, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, asOf,
          'Measured zero',
          'No USDC, USDT, or SOL pools. Measured zero. Gold-versus-gold pools are not counted.',
        );
        continue;
      }
      let usd = 0;
      let failed = false;
      const quotes = new Set<string>();
      for (const pool of selected) {
        const ohlcv = await read(`${base}/networks/solana/pools/${encodeURIComponent(pool.address)}/ohlcv/day?aggregate=1&limit=8&currency=usd`);
        if (!ohlcv || ohlcv.status === 429) {
          if (ohlcv?.status === 429) return failAll('GeckoTerminal rate limit. 7-day volume is not measured.');
          failed = true;
          break;
        }
        if (ohlcv.status !== 200) { failed = true; break; }
        const part = sumOhlcvUsd(ohlcv.body, nowSec);
        if (part == null) { failed = true; break; }
        usd += part;
        quotes.add(pool.quote);
      }
      if (failed) {
        byId[token.id] = unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'Pool daily volume could not be read, so 7-day volume is not measured.');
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
    return failAll('The volume read failed, so 7-day volume is not measured.');
  }

  const rows = tokens.map(token => byId[token.id] ?? unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, 'No volume reading for this token.'));
  const complete = reachable && rows.every(row => row.measured);
  return {
    sourceReachable: complete,
    byId: Object.fromEntries(rows.map(row => [row.tokenId, row])),
    ledger: rollupLedger('solana', rows, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, complete ? asOf : null),
  };
}
