// Cached Solana and Stellar market reads. A success is kept for a few hours.
// A failed pass does not replace a previous success, and it is not retried immediately.

import { CHAIN_TOKENS } from './registry.js';
import { loadSolanaVolumes, type SolanaVolumeLoad } from './gecko-volume.js';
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
  emptyLedger, unmeasuredToken,
  type LedgerMarketActivity, type TokenMarketActivity,
} from './markets.js';

const SUCCESS_TTL_MS = 3 * 60 * 60 * 1000;
const FAIL_TTL_MS = 30 * 60 * 1000;

export interface ChainMarketFact {
  id: string;
  supply: number | null;
  clawback: boolean | null;
}

let solana: { at: number; value: SolanaVolumeLoad } | null = null;
let solanaFailAt = 0;
let stellar: StellarMarketLoad | null = null;
let stellarVolumeAt = 0;
let stellarClaimAt = 0;
let stellarVolumeFailAt = 0;
let stellarClaimFailAt = 0;
let busy = false;

const cooling = (at: number, now: number) => at > 0 && now - at < FAIL_TTL_MS;

export function peekSolanaVolume(): SolanaVolumeLoad | null {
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
    const solanaFresh = !force && !!solana?.value.sourceReachable && now - solana.at < SUCCESS_TTL_MS;
    const solanaCool = !force && cooling(solanaFailAt, now);
    const volumeFresh = !force && !!stellar?.volumeReachable && now - stellarVolumeAt < SUCCESS_TTL_MS;
    const claimFresh = !force && !!stellar?.claimableReachable && now - stellarClaimAt < SUCCESS_TTL_MS;
    const volumeCool = !force && cooling(stellarVolumeFailAt, now);
    const claimCool = !force && cooling(stellarClaimFailAt, now);
    const jobs: Promise<void>[] = [];
    if (!solanaFresh && !solanaCool) {
      jobs.push((async () => {
        try {
          const value = await loadSolanaVolumes(CHAIN_TOKENS.filter(token => token.ledger === 'solana').map(token => ({
            id: token.id, address: token.address, displayCode: token.displayCode,
          })));
          if (value.sourceReachable) {
            solana = { at: Date.now(), value };
            solanaFailAt = 0;
          } else {
            solanaFailAt = Date.now();
            if (!solana) solana = { at: 0, value };
          }
        } catch {
          solanaFailAt = Date.now();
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
  stellar = null;
  stellarVolumeAt = 0;
  stellarClaimAt = 0;
  stellarVolumeFailAt = 0;
  stellarClaimFailAt = 0;
  busy = false;
}
