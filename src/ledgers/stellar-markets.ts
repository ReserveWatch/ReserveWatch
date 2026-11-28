// Stellar 7-day SDEX volume and classic claimable balances, both from Horizon.
// Volume is USD-stable counter volume only. Aqua and other AMM volume is not
// included. A classic asset with 0 issued is a measured "No market / 0 issued".
// A failed call is not measured, not zero. SEP-41 contracts are not measured
// here: Horizon trade aggregations and claimable balances are classic-asset reads.

import {
  CLAIMABLE_EXPLANATION, CLAIMABLE_METHOD, CLAIMABLE_SOURCE,
  STELLAR_SEP41_VOLUME_METHOD, STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE,
  WINDOW_DAYS, measuredToken, rollupLedger, unmeasuredToken,
  type LedgerMarketActivity, type TokenMarketActivity,
} from './markets.js';

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Circle USDC on Stellar public. */
export const CIRCLE_USDC = {
  code: 'USDC',
  issuer: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
};

const STABLE_CODES = new Set(['USDC', 'USDT', 'USD', 'USDG', 'PYUSD', 'USDX']);
export const CLAIMABLE_PAGE_LIMIT = 200;
export const CLAIMABLE_PAGE_CAP = 5;
const STABLE_CAP = 8;

export interface StellarMarketToken {
  id: string;
  displayCode: string;
  kind: 'classic' | 'sep41' | 'mint';
  /** Classic asset code. */
  code?: string;
  issuer?: string;
  /** Null when supply was not read. Zero is 0 issued. */
  supply: number | null;
  /** Already-read issuer flag. Omitted from the payload when null. */
  clawback: boolean | null;
}

export interface ClaimableReading {
  tokenId: string;
  ledger: 'stellar';
  explanation: string;
  measured: boolean;
  count: number | null;
  /** Null when not measured. Zero is a measured zero. */
  amount: number | null;
  label: string;
  source: typeof CLAIMABLE_SOURCE;
  method: string;
  asOf: string | null;
  note: string;
  authClawbackEnabled?: boolean;
}

export interface StellarMarketLoad {
  /** False when a volume request failed. A 0-issued asset and a SEP-41 method limit are still complete. */
  volumeReachable: boolean;
  /** False when a claimable-balance request failed or the page cap cut the list off. */
  claimableReachable: boolean;
  byId: Record<string, TokenMarketActivity>;
  ledger: LedgerMarketActivity;
  claimable: Record<string, ClaimableReading>;
}

export interface StellarOpts {
  fetchImpl?: FetchLike;
  now?: Date;
  horizon?: string;
  timeoutMs?: number;
  minIntervalMs?: number;
}

export function stellarAssetType(code: string): 'credit_alphanum4' | 'credit_alphanum12' {
  return code.length <= 4 ? 'credit_alphanum4' : 'credit_alphanum12';
}

export function sumCounterVolume(body: unknown): number | null {
  const records = (body as { _embedded?: { records?: unknown } })?._embedded?.records;
  if (!Array.isArray(records)) return null;
  let sum = 0;
  for (const rec of records) {
    const n = Number((rec as { counter_volume?: unknown })?.counter_volume);
    if (!Number.isFinite(n) || n < 0) return null;
    sum += n;
  }
  return sum;
}

interface Stable { code: string; issuer: string }

function stableKey(row: Stable): string {
  return `${row.code}:${row.issuer}`;
}

/** USD-stable counters on one Horizon trades page. Native and non-stable counters are ignored. */
export function stableCountersFromTrades(body: unknown, sinceMs: number): Stable[] {
  const records = (body as { _embedded?: { records?: unknown } })?._embedded?.records;
  if (!Array.isArray(records)) return [];
  const out = new Map<string, Stable>();
  for (const rec of records) {
    const row = rec as {
      counter_asset_code?: unknown; counter_asset_issuer?: unknown; counter_asset_type?: unknown;
      base_asset_code?: unknown; base_asset_issuer?: unknown; base_asset_type?: unknown;
      ledger_close_time?: unknown;
    };
    const closed = Date.parse(String(row.ledger_close_time ?? ''));
    if (Number.isFinite(closed) && closed < sinceMs) continue;
    const sides: Stable[] = [];
    const counterCode = String(row.counter_asset_code ?? '').toUpperCase();
    const counterIssuer = String(row.counter_asset_issuer ?? '').trim();
    if (STABLE_CODES.has(counterCode) && counterIssuer && row.counter_asset_type !== 'native') {
      sides.push({ code: counterCode, issuer: counterIssuer });
    }
    const baseCode = String(row.base_asset_code ?? '').toUpperCase();
    const baseIssuer = String(row.base_asset_issuer ?? '').trim();
    if (STABLE_CODES.has(baseCode) && baseIssuer && row.base_asset_type !== 'native') {
      sides.push({ code: baseCode, issuer: baseIssuer });
    }
    for (const side of sides) out.set(stableKey(side), side);
  }
  return [...out.values()];
}

export interface ClaimPage { amounts: number[]; cursor: string; full: boolean }

/** One claimable_balances page. Null when the body is not a record list. */
export function parseClaimablePage(body: unknown): ClaimPage | null {
  const records = (body as { _embedded?: { records?: unknown } })?._embedded?.records;
  if (!Array.isArray(records)) return null;
  const amounts: number[] = [];
  let cursor = '';
  for (const rec of records) {
    const row = rec as { amount?: unknown; paging_token?: unknown };
    const amount = Number(row.amount);
    if (!Number.isFinite(amount) || amount < 0) return null;
    amounts.push(amount);
    if (row.paging_token != null) cursor = String(row.paging_token);
  }
  return { amounts, cursor, full: records.length >= CLAIMABLE_PAGE_LIMIT };
}

function horizonBase(opts: StellarOpts): string {
  return (opts.horizon || process.env.STELLAR_HORIZON_URL || 'https://horizon.stellar.org').replace(/\/+$/, '');
}

async function getJson(fetchImpl: FetchLike, url: string, timeoutMs: number): Promise<{ status: number; body: unknown } | null> {
  try {
    const res = await fetchImpl(url, {
      headers: { accept: 'application/json', 'user-agent': 'ReserveWatch' },
      signal: AbortSignal.timeout(timeoutMs),
    });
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

function assetQuery(code: string, issuer: string, prefix: 'base' | 'counter'): string {
  const type = stellarAssetType(code);
  return `${prefix}_asset_type=${type}&${prefix}_asset_code=${encodeURIComponent(code)}&${prefix}_asset_issuer=${encodeURIComponent(issuer)}`;
}

function withClawback(reading: ClaimableReading, clawback: boolean | null): ClaimableReading {
  if (clawback === true || clawback === false) return { ...reading, authClawbackEnabled: clawback };
  return reading;
}

function claimNote(clawback: boolean | null): string {
  if (clawback === true) return ' The issuer flag auth_clawback_enabled was enabled in this reading.';
  if (clawback === false) return ' The issuer flag auth_clawback_enabled was not enabled in this reading.';
  return '';
}

export async function loadStellarMarkets(tokens: StellarMarketToken[], opts: StellarOpts = {}): Promise<StellarMarketLoad> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const asOf = now.toISOString();
  const sinceMs = now.getTime() - WINDOW_DAYS * 86400_000;
  const horizon = horizonBase(opts);
  const timeoutMs = opts.timeoutMs ?? 15000;
  const gap = opts.minIntervalMs ?? 200;
  const byId: Record<string, TokenMarketActivity> = {};
  const claimable: Record<string, ClaimableReading> = {};
  let volumeFetchFailed = false;
  let claimableFetchFailed = false;
  let nextAt = 0;

  const read = async (url: string) => {
    const wait = Math.max(0, nextAt - Date.now());
    nextAt = Date.now() + gap;
    await delay(wait);
    return getJson(fetchImpl, url, timeoutMs);
  };

  for (const token of tokens) {
    const classic = token.kind === 'classic' && !!token.code && !!token.issuer;
    if (!classic) {
      byId[token.id] = unmeasuredToken(token.id, 'stellar', STELLAR_SEP41_VOLUME_METHOD, STELLAR_VOLUME_SOURCE, STELLAR_SEP41_VOLUME_METHOD);
      claimable[token.id] = {
        tokenId: token.id, ledger: 'stellar', explanation: CLAIMABLE_EXPLANATION,
        measured: false, count: null, amount: null, label: 'Not measured',
        source: CLAIMABLE_SOURCE, method: CLAIMABLE_METHOD, asOf: null,
        note: 'This token is a SEP-41 contract, not a classic asset. Horizon claimable balances were not queried.',
      };
      continue;
    }
    if (token.supply === 0) {
      byId[token.id] = measuredToken(
        token.id, 'stellar', 0, STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE, asOf,
        'No market / 0 issued',
        'No market / 0 issued. This is a measured zero, not a missing read.',
      );
    } else {
      const code = token.code!;
      const issuer = token.issuer!;
      const baseQ = assetQuery(code, issuer, 'base');
      const counterQ = assetQuery(code, issuer, 'counter');
      const [asBase, asCounter] = await Promise.all([
        read(`${horizon}/trades?${baseQ}&limit=200&order=desc`),
        read(`${horizon}/trades?${counterQ}&limit=200&order=desc`),
      ]);
      const tradesRead = (asBase?.status === 200 && asBase.body) || (asCounter?.status === 200 && asCounter.body);
      const found = new Map<string, Stable>();
      found.set(stableKey(CIRCLE_USDC), CIRCLE_USDC);
      if (asBase?.status === 200 && asBase.body) {
        for (const row of stableCountersFromTrades(asBase.body, sinceMs)) found.set(stableKey(row), row);
      }
      if (asCounter?.status === 200 && asCounter.body) {
        for (const row of stableCountersFromTrades(asCounter.body, sinceMs)) found.set(stableKey(row), row);
      }
      const stables = [...found.values()];
      if (stables.length > STABLE_CAP) {
        byId[token.id] = unmeasuredToken(token.id, 'stellar', STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE, 'More USD-stable counters were on the trade page than this reading sums, so 7-day volume is not measured.');
      } else {
        let usd = 0;
        let failed = false;
        for (const stable of stables) {
          const q = `${horizon}/trade_aggregations?${baseQ}&counter_asset_type=${stellarAssetType(stable.code)}&counter_asset_code=${encodeURIComponent(stable.code)}&counter_asset_issuer=${encodeURIComponent(stable.issuer)}&resolution=86400000&start_time=${sinceMs}&end_time=${now.getTime()}&limit=200`;
          const agg = await read(q);
          if (!agg || agg.status !== 200) { failed = true; volumeFetchFailed = true; break; }
          const part = sumCounterVolume(agg.body);
          if (part == null) { failed = true; volumeFetchFailed = true; break; }
          usd += part;
        }
        if (failed) {
          byId[token.id] = unmeasuredToken(token.id, 'stellar', STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE, 'Horizon trade aggregations could not be read, so 7-day volume is not measured.');
        } else {
          const scanNote = tradesRead ? '' : ' The newest trades page was not read, so only Circle USDC was counted.';
          byId[token.id] = measuredToken(
            token.id, 'stellar', usd, STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE, asOf,
            usd === 0 ? 'Measured zero' : '',
            (usd === 0 ? 'Measured zero. No SDEX trades against the counted USD stables in this window.' : STELLAR_VOLUME_METHOD) + scanNote,
          );
        }
      }
    }

    const asset = `${token.code}:${token.issuer}`;
    let count = 0;
    let amount = 0;
    let cursor = '';
    let failed = false;
    let truncated = false;
    for (let page = 0; page < CLAIMABLE_PAGE_CAP; page++) {
      const url = `${horizon}/claimable_balances?asset=${encodeURIComponent(asset)}&limit=${CLAIMABLE_PAGE_LIMIT}&order=asc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const res = await read(url);
      if (!res || res.status !== 200) { failed = true; claimableFetchFailed = true; break; }
      const parsed = parseClaimablePage(res.body);
      if (!parsed) { failed = true; break; }
      count += parsed.amounts.length;
      amount += parsed.amounts.reduce((sum, n) => sum + n, 0);
      if (!parsed.full || !parsed.cursor) { truncated = false; break; }
      if (page === CLAIMABLE_PAGE_CAP - 1) { truncated = true; claimableFetchFailed = true; break; }
      cursor = parsed.cursor;
    }
    if (failed || truncated) {
      claimable[token.id] = withClawback({
        tokenId: token.id, ledger: 'stellar', explanation: CLAIMABLE_EXPLANATION,
        measured: false, count: null, amount: null, label: 'Not measured',
        source: CLAIMABLE_SOURCE, method: CLAIMABLE_METHOD, asOf: null,
        note: truncated
          ? 'The page cap was reached before the list ended, so the total is not measured.'
          : 'Claimable balances could not be read, so the total is not measured.',
      }, token.clawback);
    } else {
      const label = count === 0 ? 'Measured zero' : '';
      claimable[token.id] = withClawback({
        tokenId: token.id, ledger: 'stellar', explanation: CLAIMABLE_EXPLANATION,
        measured: true, count, amount, label,
        source: CLAIMABLE_SOURCE, method: CLAIMABLE_METHOD, asOf,
        note: (count === 0
          ? 'Measured zero. Horizon returned no open claimable balances.'
          : `${count.toLocaleString('en-US')} open claimable balances.`) + claimNote(token.clawback),
      }, token.clawback);
    }
  }

  const rows = tokens.map(token => byId[token.id] ?? unmeasuredToken(token.id, 'stellar', STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE, 'No volume reading for this token.'));
  const volumeComplete = !volumeFetchFailed;
  const claimableComplete = !claimableFetchFailed;
  return {
    volumeReachable: volumeComplete,
    claimableReachable: claimableComplete,
    byId: Object.fromEntries(rows.map(row => [row.tokenId, row])),
    ledger: rollupLedger('stellar', rows, STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE, volumeComplete ? asOf : null),
    claimable,
  };
}
