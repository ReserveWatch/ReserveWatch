// Cached Solana and Stellar market reads. A success is kept for a few hours.
// A failed pass does not replace a previous success, and it is not retried immediately.
// Solana keeps the last good reading for each token, including a partial pass.
// The ledger total is set only when every Solana token is measured.
// Page loads read this cache. They do not call GeckoTerminal.

import fs from 'node:fs';
import path from 'node:path';
import { CHAIN_TOKENS } from './registry.js';
import { loadSolanaVolumes, type SolanaVolumeLoad, type SolanaVolumeToken } from './gecko-volume.js';
import {
  loadStellarMarkets,
  type ClaimableReading,
  type StellarMarketLoad,
  type StellarMarketToken,
} from './stellar-markets.js';
import {
  CLAIMABLE_EXPLANATION, CLAIMABLE_METHOD, CLAIMABLE_SOURCE,
  SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE,
  STELLAR_SEP41_VOLUME_METHOD, STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE,
  emptyLedger, solanaLedgerFrom, unmeasuredToken,
  type LedgerMarketActivity, type TokenMarketActivity,
} from './markets.js';

export const SUCCESS_TTL_MS = 3 * 60 * 60 * 1000;
export const FAIL_TTL_MS = 30 * 60 * 1000;
const SOLANA_FILE = 'solana-volume.json';

export interface ChainMarketFact {
  id: string;
  supply: number | null;
  clawback: boolean | null;
}

export interface SolanaCacheState {
  /** Timestamp of the last pass that measured every token it attempted, with a complete ledger. 0 if none. */
  at: number;
  failAt: number;
  value: SolanaVolumeLoad | null;
}

export interface SolanaVolumeSnapshot {
  at: number;
  failAt: number;
  value: SolanaVolumeLoad;
}

let solana: { at: number; value: SolanaVolumeLoad } | null = null;
let solanaFailAt = 0;
let solanaDir: string | null = null;
let solanaHydrated = false;
let stellar: StellarMarketLoad | null = null;
let stellarVolumeAt = 0;
let stellarClaimAt = 0;
let stellarVolumeFailAt = 0;
let stellarClaimFailAt = 0;
let busy = false;

const cooling = (at: number, now: number) => at > 0 && now - at < FAIL_TTL_MS;

export function emptySolanaCache(): SolanaCacheState {
  return { at: 0, failAt: 0, value: null };
}

export function solanaCacheState(): SolanaCacheState {
  return { at: solana?.at ?? 0, failAt: solanaFailAt, value: solana?.value ?? null };
}

/** A measured token younger than the success window does not need another GeckoTerminal pass. */
export function solanaTokenFresh(row: TokenMarketActivity | undefined, now: number, ttl = SUCCESS_TTL_MS): boolean {
  if (!row?.measured || row.volumeUsd == null || !row.asOf) return false;
  const at = Date.parse(row.asOf);
  return Number.isFinite(at) && now - at >= 0 && now - at < ttl;
}

/**
 * Keep a new measured token. Where this pass did not measure one, keep the last good reading.
 * The ledger total is present only when every token is measured.
 */
export function mergeSolanaVolume(
  tokens: { id: string }[],
  prior: SolanaVolumeLoad | null,
  fetched: SolanaVolumeLoad,
  asOf: string,
): SolanaVolumeLoad {
  const byId: Record<string, TokenMarketActivity> = {};
  for (const token of tokens) {
    const fresh = fetched.byId[token.id];
    const old = prior?.byId[token.id];
    if (fresh?.measured && fresh.volumeUsd != null) byId[token.id] = fresh;
    else if (old?.measured && old.volumeUsd != null) byId[token.id] = old;
    else byId[token.id] = fresh
      ?? old
      ?? unmeasuredToken(token.id, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, '7-day volume not measured.');
  }
  const rows = tokens.map(token => byId[token.id]);
  const ledger = solanaLedgerFrom(rows, asOf);
  return { sourceReachable: ledger.measured && ledger.usdTotal != null, byId, ledger };
}

export function nextSolanaCache(
  state: SolanaCacheState,
  tokens: { id: string }[],
  fetched: SolanaVolumeLoad,
  now: number,
): SolanaCacheState {
  const merged = mergeSolanaVolume(tokens, state.value, fetched, new Date(now).toISOString());
  const attempted = Object.keys(fetched.byId);
  const attemptComplete = attempted.every(id => fetched.byId[id]?.measured === true && fetched.byId[id]?.volumeUsd != null);
  const success = merged.sourceReachable && attemptComplete;
  return {
    at: success ? now : state.at,
    failAt: success ? 0 : now,
    value: merged,
  };
}

/** False during the 3h success window and during the 30-minute cooldown after an incomplete pass. */
export function shouldRefreshSolana(state: SolanaCacheState, tokens: { id: string }[], now: number, force = false): boolean {
  if (force) return true;
  if (state.failAt > 0 && now - state.failAt < FAIL_TTL_MS) return false;
  if (state.value?.sourceReachable && tokens.length > 0 && tokens.every(token => solanaTokenFresh(state.value?.byId[token.id], now))) return false;
  return true;
}

/** Tokens with no measured reading inside the success window. A forced pass fetches every token. */
export function solanaTokensToFetch<T extends { id: string }>(tokens: T[], state: SolanaCacheState, now: number, force = false): T[] {
  if (force) return tokens.slice();
  return tokens.filter(token => !solanaTokenFresh(state.value?.byId[token.id], now));
}

function snapshotOk(raw: unknown): raw is SolanaVolumeSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const row = raw as SolanaVolumeSnapshot;
  return !!row.value && typeof row.value.byId === 'object' && row.value.byId != null && !!row.value.ledger;
}

export function readSolanaVolumeSnapshot(dir: string): SolanaVolumeSnapshot | null {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, SOLANA_FILE), 'utf8'));
    if (!snapshotOk(raw)) return null;
    return { at: Number(raw.at) || 0, failAt: Number(raw.failAt) || 0, value: raw.value };
  } catch {
    return null;
  }
}

export function writeSolanaVolumeSnapshot(dir: string, snapshot: SolanaVolumeSnapshot): void {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, SOLANA_FILE);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(snapshot));
  fs.renameSync(tmp, file);
}

function persistSolana(): void {
  if (!solanaDir || !solana?.value) return;
  try {
    writeSolanaVolumeSnapshot(solanaDir, { at: solana.at, failAt: solanaFailAt, value: solana.value });
  } catch (e) {
    console.error('[solana-volume] could not save the last reading', e);
  }
}

function hydrateSolana(): void {
  if (solanaHydrated || !solanaDir) return;
  solanaHydrated = true;
  if (solana) return;
  const snap = readSolanaVolumeSnapshot(solanaDir);
  if (!snap) return;
  solana = { at: snap.at, value: snap.value };
  solanaFailAt = snap.failAt;
}

/** Remember where the last Solana volume reading is stored. Does not fetch. */
export function configureSolanaVolumeDir(dir: string): void {
  solanaDir = dir;
  hydrateSolana();
}

export function peekSolanaVolume(): SolanaVolumeLoad | null {
  hydrateSolana();
  return solana?.value ?? null;
}

export function peekStellarMarkets(): StellarMarketLoad | null {
  return stellar;
}

export function solanaActivity(tokenId: string): TokenMarketActivity {
  return peekSolanaVolume()?.byId[tokenId]
    ?? unmeasuredToken(tokenId, 'solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE, '7-day volume not measured.');
}

export function stellarActivity(tokenId: string): TokenMarketActivity {
  const token = CHAIN_TOKENS.find(row => row.id === tokenId);
  const method = token?.kind === 'sep41' ? STELLAR_SEP41_VOLUME_METHOD : STELLAR_VOLUME_METHOD;
  return peekStellarMarkets()?.byId[tokenId]
    ?? unmeasuredToken(tokenId, 'stellar', method, STELLAR_VOLUME_SOURCE, method === STELLAR_SEP41_VOLUME_METHOD ? method : '7-day volume not measured.');
}

export function solanaLedgerActivity(): LedgerMarketActivity {
  return peekSolanaVolume()?.ledger ?? emptyLedger('solana', SOLANA_VOLUME_METHOD, SOLANA_VOLUME_SOURCE);
}

export function stellarLedgerActivity(): LedgerMarketActivity {
  return peekStellarMarkets()?.ledger ?? emptyLedger('stellar', STELLAR_VOLUME_METHOD, STELLAR_VOLUME_SOURCE);
}

function placeholderClaim(tokenId: string, kind: string | undefined): ClaimableReading {
  const contract = kind === 'sep41';
  return {
    tokenId, ledger: 'stellar', explanation: CLAIMABLE_EXPLANATION,
    measured: false, count: null, amount: null, label: 'Not measured',
    source: CLAIMABLE_SOURCE, method: CLAIMABLE_METHOD, asOf: null,
    note: contract
      ? 'This token is a SEP-41 contract, not a classic asset. Horizon claimable balances were not queried.'
      : 'Claimable balances were not read, so the total is not measured.',
  };
}

export function claimableFor(tokenId: string): ClaimableReading {
  const token = CHAIN_TOKENS.find(row => row.id === tokenId);
  return peekStellarMarkets()?.claimable[tokenId] ?? placeholderClaim(tokenId, token?.kind);
}

export function claimableList(): ClaimableReading[] {
  return CHAIN_TOKENS.filter(token => token.ledger === 'stellar').map(token => claimableFor(token.id));
}

function solanaTokenRefs(): SolanaVolumeToken[] {
  return CHAIN_TOKENS.filter(token => token.ledger === 'solana').map(token => ({
    id: token.id, address: token.address, displayCode: token.displayCode,
  }));
}

function applySolana(next: SolanaCacheState): void {
  solana = next.value ? { at: next.at, value: next.value } : null;
  solanaFailAt = next.failAt;
  if (next.value) persistSolana();
}

function stellarInputs(facts: ChainMarketFact[]): StellarMarketToken[] {
  const byId = new Map(facts.map(row => [row.id, row]));
  return CHAIN_TOKENS.filter(token => token.ledger === 'stellar').map(token => {
    const fact = byId.get(token.id);
    return {
      id: token.id,
      displayCode: token.displayCode,
      kind: token.kind,
      code: token.kind === 'classic' ? token.address : undefined,
      issuer: token.issuer,
      supply: fact?.supply ?? null,
      clawback: fact?.clawback ?? null,
    };
  });
}

export async function refreshChainMarkets(facts: ChainMarketFact[], force = false): Promise<void> {
  if (busy) return;
  busy = true;
  const now = Date.now();
  try {
    hydrateSolana();
    const solanaState = solanaCacheState();
    const solanaTokens = solanaTokenRefs();
    const volumeFresh = !force && !!stellar?.volumeReachable && now - stellarVolumeAt < SUCCESS_TTL_MS;
    const claimFresh = !force && !!stellar?.claimableReachable && now - stellarClaimAt < SUCCESS_TTL_MS;
    const volumeCool = !force && cooling(stellarVolumeFailAt, now);
    const claimCool = !force && cooling(stellarClaimFailAt, now);
    const jobs: Promise<void>[] = [];
    if (shouldRefreshSolana(solanaState, solanaTokens, now, force)) {
      jobs.push((async () => {
        const tokens = solanaTokenRefs();
        const state = solanaCacheState();
        try {
          const stale = solanaTokensToFetch(tokens, state, now, force);
          if (!stale.length) return;
          const fetched = await loadSolanaVolumes(stale);
          const next = nextSolanaCache(state, tokens, fetched, Date.now());
          applySolana(next);
          const total = next.value?.ledger.usdTotal;
          const label = next.value?.ledger.label || (total == null ? 'not measured' : '$' + Math.round(total));
          console.log(`[solana-volume] ${label} (${next.value?.ledger.tokensMeasured ?? 0} of ${tokens.length} tokens)`);
        } catch {
          solanaFailAt = Date.now();
          persistSolana();
        }
      })());
    }
    if ((!volumeFresh && !volumeCool) || (!claimFresh && !claimCool)) {
      jobs.push((async () => {
        try {
          const value = await loadStellarMarkets(stellarInputs(facts));
          const stamp = Date.now();
          if (!stellar) stellar = value;
          else {
            const next: StellarMarketLoad = { ...stellar };
            if (value.volumeReachable) {
              next.byId = value.byId;
              next.ledger = value.ledger;
              next.volumeReachable = true;
            }
            if (value.claimableReachable) {
              next.claimable = value.claimable;
              next.claimableReachable = true;
            }
            stellar = next;
          }
          if (value.volumeReachable) { stellarVolumeAt = stamp; stellarVolumeFailAt = 0; }
          else stellarVolumeFailAt = stamp;
          if (value.claimableReachable) { stellarClaimAt = stamp; stellarClaimFailAt = 0; }
          else stellarClaimFailAt = stamp;
        } catch {
          const stamp = Date.now();
          stellarVolumeFailAt = stamp;
          stellarClaimFailAt = stamp;
        }
      })());
    }
    await Promise.all(jobs);
  } finally {
    busy = false;
  }
}

export function resetMarketCacheForTests(): void {
  solana = null;
  solanaFailAt = 0;
  solanaHydrated = false;
  stellar = null;
  stellarVolumeAt = 0;
  stellarClaimAt = 0;
  stellarVolumeFailAt = 0;
  stellarClaimFailAt = 0;
  busy = false;
}
