// Per-ledger 7-day volume. XRPL, Solana, and Stellar stay separate.
// A missing read is not measured. A measured zero stays a zero with a label.
// Nothing in this file adds one ledger's dollars to another's.

export const WINDOW_DAYS = 7;
export const WINDOW_SEC = WINDOW_DAYS * 86400;

export const SOLANA_VOLUME_SOURCE = 'geckoterminal';
export const STELLAR_VOLUME_SOURCE = 'horizon-trade-aggregations';
export const CLAIMABLE_SOURCE = 'horizon-claimable-balances';

/** How many qualifying pools get a daily OHLCV call. The pool list itself is one call per token. */
export const SOLANA_MAX_POOLS_PER_TOKEN = 3;
/** Pool liquidity (reserve, USD) at or above this can be counted. */
export const SOLANA_MIN_POOL_RESERVE_USD = 1_000;
/** Pool 24-hour USD volume at or above this can be counted. */
export const SOLANA_MIN_POOL_VOLUME_24H_USD = 100;

const solanaUsd = (n: number) => '$' + n.toLocaleString('en-US');

/** One sentence. Shown on the Solana ledger page and in the API method field. */
export const SOLANA_VOLUME_METHOD =
  `Solana 7-day volume sums GeckoTerminal daily USD OHLCV for up to the top ${SOLANA_MAX_POOLS_PER_TOKEN} pools per token whose other leg is Circle USDC, Tether USDT, or wrapped SOL and whose liquidity is at least ${solanaUsd(SOLANA_MIN_POOL_RESERVE_USD)} or whose 24-hour volume is at least ${solanaUsd(SOLANA_MIN_POOL_VOLUME_24H_USD)}, and leaves out gold-versus-gold pools.`;

/** One sentence. Shown on the Stellar ledger page and in the API method field. */
export const STELLAR_VOLUME_METHOD =
  'Stellar 7-day volume sums Horizon SDEX trade aggregations against Circle USDC and other USD-stable counters on the newest trades page. Aqua and other AMM volume is not included.';

export const STELLAR_SEP41_VOLUME_METHOD =
  'Horizon SDEX trade aggregations do not cover this SEP-41 contract, and Aqua AMM volume is not measured.';

export const CLAIMABLE_EXPLANATION =
  'Claimable balances are Stellar\'s built-in way to lock tokens for a named recipient, optionally with time conditions.';

export const CLAIMABLE_METHOD =
  'Open claimable balances and the amount held are summed from Horizon claimable_balances for the classic asset. A list that hits the page cap is not measured.';

export type MarketLedger = 'xrpl' | 'solana' | 'stellar';

export interface TokenMarketActivity {
  tokenId: string;
  ledger: 'solana' | 'stellar';
  windowDays: number;
  /** Null when the week was not measured. Zero is a measured zero. */
  volumeUsd: number | null;
  measured: boolean;
  method: string;
  source: string;
  asOf: string | null;
  /** "Not measured", "Measured zero", "No market / 0 issued", or "" when volumeUsd is the figure. */
  label: string;
  note: string;
}

export interface LedgerMarketActivity {
  ledger: MarketLedger;
  windowDays: number;
  /** Null when nothing on this ledger was measured. Never a sum across ledgers. */
  usdTotal: number | null;
  measured: boolean;
  method: string;
  source: string;
  asOf: string | null;
  label: string;
  tokensMeasured: number;
  tokensUnknown: number;
}

export function unmeasuredToken(tokenId: string, ledger: 'solana' | 'stellar', method: string, source: string, note: string): TokenMarketActivity {
  return {
    tokenId, ledger, windowDays: WINDOW_DAYS, volumeUsd: null, measured: false,
    method, source, asOf: null, label: 'Not measured', note,
  };
}

export function measuredToken(
  tokenId: string,
  ledger: 'solana' | 'stellar',
  volumeUsd: number,
  method: string,
  source: string,
  asOf: string,
  label: string,
  note: string,
): TokenMarketActivity {
  return {
    tokenId, ledger, windowDays: WINDOW_DAYS, volumeUsd, measured: true,
    method, source, asOf, label, note,
  };
}

/** Sum one ledger. Refuses a row from another ledger. Does not invent a cross-chain total. */
export function rollupLedger(
  ledger: 'solana' | 'stellar',
  rows: TokenMarketActivity[],
  method: string,
  source: string,
  asOf: string | null,
): LedgerMarketActivity {
  if (rows.some(row => row.ledger !== ledger)) {
    throw new Error(`refusing to mix ledgers into one ${ledger} total`);
  }
  const measured = rows.filter(row => row.measured && row.volumeUsd != null);
  const unknown = rows.length - measured.length;
  const usdTotal = measured.length === 0 ? null : measured.reduce((sum, row) => sum + (row.volumeUsd ?? 0), 0);
  const allZeroIssued = measured.length > 0 && unknown === 0 && measured.every(row => row.label === 'No market / 0 issued');
  const label = usdTotal == null ? 'Not measured' : allZeroIssued ? 'No market / 0 issued' : usdTotal === 0 ? 'Measured zero' : '';
  return {
    ledger, windowDays: WINDOW_DAYS, usdTotal, measured: usdTotal != null,
    method, source, asOf, label, tokensMeasured: measured.length, tokensUnknown: unknown,
  };
}

export function emptyLedger(ledger: 'solana' | 'stellar', method: string, source: string): LedgerMarketActivity {
  return rollupLedger(ledger, [], method, source, null);
}

/**
 * Solana ledger total only when every token was measured.
 * A partial sum is not stored as usdTotal and is not labeled as the ledger total.
 */
export function solanaLedgerFrom(rows: TokenMarketActivity[], asOf: string | null): LedgerMarketActivity {
  const base = rollupLedger('solana', rows, SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, asOf);
  const total = rows.length;
  const measured = base.tokensMeasured;
  if (total === 0 || measured === 0) {
    return { ...base, usdTotal: null, measured: false, asOf: null, label: 'Not measured' };
  }
  if (measured < total) {
    return {
      ...base,
      usdTotal: null,
      measured: false,
      asOf: null,
      label: `Partial: ${measured} of ${total} tokens measured`,
    };
  }
  return base;
}

/** The three ledger objects, unchanged. There is no fourth combined total. */
export function separateLedgers(rows: LedgerMarketActivity[]): LedgerMarketActivity[] {
  const order: MarketLedger[] = ['xrpl', 'solana', 'stellar'];
  return order.map(ledger => rows.find(row => row.ledger === ledger)).filter((row): row is LedgerMarketActivity => !!row);
}
