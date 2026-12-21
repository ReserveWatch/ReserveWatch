// Pure readers for Solana RPC and Stellar Horizon JSON. No network.

export const GRAMS_PER_TROY_OZ = 31.1034768;
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export function troyOz(supply: number, gramsPerToken: number): number {
  return supply * gramsPerToken / GRAMS_PER_TROY_OZ;
}

export function fmtNum(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** Native token units from a Soroban total_supply and decimals pair. */
export function sorobanSupply(raw: bigint, decimals: number): number {
  return Number(BigInt(raw)) / 10 ** Number(decimals);
}

export interface SolanaControls {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  program: 'token' | 'token-2022' | null;
  permanentDelegate: boolean;
  pausable: boolean;
  paused: boolean;
  transferHook: boolean;
  defaultFrozen: boolean;
  transferFeeBps: number | null;
  mintCloseAuthority: boolean;
}

export function parseSolanaSupply(body: unknown): { supply: number | null; decimals: number | null } {
  const value = (body as { result?: { value?: { uiAmount?: unknown; uiAmountString?: unknown; amount?: unknown; decimals?: unknown } } })?.result?.value;
  if (!value) return { supply: null, decimals: null };
  const decimals = Number(value.decimals);
  const ui = Number(value.uiAmountString ?? value.uiAmount);
  if (Number.isFinite(ui)) return { supply: ui, decimals: Number.isFinite(decimals) ? decimals : null };
  const raw = Number(value.amount);
  if (Number.isFinite(raw) && Number.isFinite(decimals)) return { supply: raw / 10 ** decimals, decimals };
  return { supply: null, decimals: Number.isFinite(decimals) ? decimals : null };
}

export function parseSolanaMintAccount(body: unknown): SolanaControls {
  const value = (body as { result?: { value?: { owner?: unknown; data?: { parsed?: { info?: Record<string, unknown> } } } } })?.result?.value;
  const info = value?.data?.parsed?.info ?? {};
  const owner = typeof value?.owner === 'string' ? value.owner : '';
  const extensions = Array.isArray(info.extensions) ? info.extensions as { extension?: string; state?: Record<string, unknown> }[] : [];
  const ext = (name: string) => extensions.find(item => item.extension === name);
  const fee = ext('transferFeeConfig');
  const newer = (fee?.state?.newerTransferFee ?? fee?.state) as { transferFeeBasisPoints?: unknown } | undefined;
  const bps = Number(newer?.transferFeeBasisPoints);
  const hook = ext('transferHook')?.state?.programId;
  const paused = ext('pausableConfig')?.state?.paused === true;
  const accountState = String(ext('defaultAccountState')?.state?.state ?? '');
  return {
    mintAuthority: typeof info.mintAuthority === 'string' ? info.mintAuthority : null,
    freezeAuthority: typeof info.freezeAuthority === 'string' ? info.freezeAuthority : null,
    program: owner === TOKEN_2022 ? 'token-2022' : owner === TOKEN_PROGRAM ? 'token' : null,
    permanentDelegate: !!ext('permanentDelegate'),
    pausable: !!ext('pausableConfig'),
    paused,
    transferHook: typeof hook === 'string' && hook.length > 0,
    defaultFrozen: accountState === 'frozen',
    transferFeeBps: Number.isFinite(bps) && bps > 0 ? bps : null,
    mintCloseAuthority: !!ext('mintCloseAuthority'),
  };
}

export function parseSolanaHolders(body: unknown): number | null {
  const result = (body as { result?: { total?: unknown; token_accounts?: unknown[] } })?.result;
  if (!result) return null;
  if (typeof result.total === 'number' && Number.isFinite(result.total)) return result.total;
  if (Array.isArray(result.token_accounts)) return result.token_accounts.length;
  return null;
}

function num(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function parseHorizonAsset(body: unknown): {
  supply: number | null;
  holders: number | null;
  authRequired: boolean | null;
  revocable: boolean | null;
  clawback: boolean | null;
} {
  const rec = (body as { _embedded?: { records?: Record<string, unknown>[] } })?._embedded?.records?.[0];
  if (!rec) return { supply: null, holders: null, authRequired: null, revocable: null, clawback: null };
  const balances = (rec.balances ?? {}) as Record<string, unknown>;
  const accounts = (rec.accounts ?? {}) as Record<string, unknown>;
  const parts = ['authorized', 'authorized_to_maintain_liabilities'].map(key => num(balances[key]));
  const extra = ['claimable_balances_amount', 'liquidity_pools_amount', 'contracts_amount'].map(key => num(rec[key]));
  const supplyParts = [...parts, ...extra];
  const summed = supplyParts.every(part => part != null)
    ? supplyParts.reduce((sum: number, part) => sum + (part ?? 0), 0)
    : null;
  const holdersParts = ['authorized', 'authorized_to_maintain_liabilities'].map(key => num(accounts[key]));
  const holders = holdersParts.every(part => part != null)
    ? holdersParts.reduce((sum: number, part) => sum + (part ?? 0), 0)
    : num(rec.num_accounts);
  const flags = (rec.flags ?? {}) as Record<string, unknown>;
  const flag = (key: string) => typeof flags[key] === 'boolean' ? flags[key] as boolean : null;
  return {
    supply: summed ?? num(rec.amount),
    holders,
    authRequired: flag('auth_required'),
    revocable: flag('auth_revocable'),
    clawback: flag('auth_clawback_enabled'),
  };
}

export function parseJupiterPrices(body: unknown): Record<string, { usdPrice: number | null; liquidity: number | null }> {
  const root = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<string, unknown>;
  const out: Record<string, { usdPrice: number | null; liquidity: number | null }> = {};
  for (const [mint, row] of Object.entries(data)) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as { usdPrice?: unknown; liquidity?: unknown };
    out[mint] = { usdPrice: num(rec.usdPrice), liquidity: num(rec.liquidity) };
  }
  return out;
}

export function parseAquaUsdc(body: unknown, inputBaseUnits: bigint, tokenDecimals: number): { usd: number | null; liquidity: number | null } {
  const amount = num((body as { amount?: unknown })?.amount);
  if (amount == null) return { usd: null, liquidity: num((body as { liquidity?: unknown })?.liquidity) };
  const usd = amount / 1e7;
  const tokens = Number(inputBaseUnits) / 10 ** tokenDecimals;
  const liquidity = num((body as { liquidity?: unknown })?.liquidity);
  return { usd: tokens > 0 ? usd / tokens : null, liquidity };
}

export interface HorizonReserve {
  /** Horizon asset string: "native" or "CODE:ISSUER". */
  asset: string;
  code: string;
  amount: number;
}

export interface HorizonPool {
  id: string;
  feeBp: number | null;
  reserves: HorizonReserve[];
}

export interface HorizonBook {
  counter: string;
  bids: number;
  asks: number;
  bidBase: number;
  askBase: number;
  bidCounter: number;
  askCounter: number;
  /** True when a side came back full, so the amounts are not the whole book. */
  capped: boolean;
}

/** Classic Horizon AMM pools and order books for one Stellar asset. */
export interface StellarDepth {
  poolsMeasured: boolean;
  pools: HorizonPool[];
  /** True when the pool page was full, so a reserve total would be incomplete. */
  poolsCapped: boolean;
  booksMeasured: boolean;
  books: HorizonBook[];
  note: string;
}

export const STELLAR_DEPTH_PAGE = 200;

function reserveCode(asset: string): string {
  if (asset === 'native') return 'XLM';
  const code = asset.split(':')[0];
  return code || asset;
}

/** Horizon `/liquidity_pools` body. Null when the body is not a record list. */
export function parseLiquidityPools(body: unknown, pageSize = STELLAR_DEPTH_PAGE): { pools: HorizonPool[]; capped: boolean } | null {
  const records = (body as { _embedded?: { records?: unknown } })?._embedded?.records;
  if (!Array.isArray(records)) return null;
  const pools: HorizonPool[] = [];
  for (const rec of records) {
    if (!rec || typeof rec !== 'object') return null;
    const row = rec as { id?: unknown; fee_bp?: unknown; reserves?: unknown };
    if (typeof row.id !== 'string' || !Array.isArray(row.reserves)) return null;
    const reserves: HorizonReserve[] = [];
    for (const item of row.reserves) {
      if (!item || typeof item !== 'object') return null;
      const reserve = item as { asset?: unknown; amount?: unknown };
      if (typeof reserve.asset !== 'string') return null;
      const amount = num(reserve.amount);
      if (amount == null || amount < 0) return null;
      reserves.push({ asset: reserve.asset, code: reserveCode(reserve.asset), amount });
    }
    const fee = num(row.fee_bp);
    pools.push({ id: row.id, feeBp: fee, reserves });
  }
  return { pools, capped: records.length >= pageSize };
}

function bookSide(rows: unknown[]): { n: number; base: number; counter: number } | null {
  let base = 0;
  let counter = 0;
  for (const row of rows) {
    if (!row || typeof row !== 'object') return null;
    const amount = num((row as { amount?: unknown }).amount);
    const price = num((row as { price?: unknown }).price);
    if (amount == null || price == null || amount < 0 || price < 0) return null;
    base += amount;
    counter += amount * price;
  }
  return { n: rows.length, base, counter };
}

/** Horizon `/order_book` body. Null when bids or asks are missing. */
export function parseOrderBook(body: unknown, counter: string, pageSize = STELLAR_DEPTH_PAGE): HorizonBook | null {
  if (!body || typeof body !== 'object') return null;
  const bids = (body as { bids?: unknown }).bids;
  const asks = (body as { asks?: unknown }).asks;
  if (!Array.isArray(bids) || !Array.isArray(asks)) return null;
  const bid = bookSide(bids);
  const ask = bookSide(asks);
  if (!bid || !ask) return null;
  return {
    counter,
    bids: bid.n,
    asks: ask.n,
    bidBase: bid.base,
    askBase: ask.base,
    bidCounter: bid.counter,
    askCounter: ask.counter,
    capped: bids.length >= pageSize || asks.length >= pageSize,
  };
}
