// Chain adapters for Vault reserves. Every chain maps its lending objects into the common model in
// parse.ts (VaultReading, BrokerReading, LoanReading, CreditEvent) so pages, totals, JSON and SEO are
// shared. Only XRPL is implemented. Planned chains render "Not measured yet" (noindex, no tables).
import type { AssetRef } from './parse.js';
import {
  explorerAccount, explorerTx, isTestNetwork, loadCachedSnapshot, objectHistory, readVaults,
  type ObjectHistory, type VaultsConfig, type VaultsSnapshot,
} from './read.js';

export type ChainId = 'xrpl' | 'stellar' | 'hedera' | 'plume' | 'canton';

/**
 * One chain's lending data source. Mapping into the common model:
 * - "vault" = a pool of one asset that lenders deposit into (XRPL Vault; Stellar Blend pool reserve; Hedera/Plume ERC-4626 vault).
 * - "broker" = the party that lends from the vault and posts first-loss cover (XRPL LoanBroker; Blend backstop; pool manager).
 * - "loan" = an individual loan when the chain exposes one (XRPL Loan). Chains without loan objects return [].
 * - "event" = a dated credit event with a source transaction (impair, default, liquidation, bad-debt write-off).
 */
export interface VaultsAdapter {
  chain: ChainId;
  /** Tab label. */
  label: string;
  implemented: boolean;
  /** Network label for banners and cite lines; test networks are noindex. */
  testNetwork: boolean;
  read(dir: string, now?: Date): Promise<VaultsSnapshot>;
  loadCached(dir: string): VaultsSnapshot | null;
  history(type: 'Vault' | 'LoanBroker', id: string, account: string, asset: AssetRef): Promise<ObjectHistory>;
  explorerTx(hash: string): string;
  explorerAccount(account: string): string;
}

export interface PlannedChain { chain: Exclude<ChainId, 'xrpl'>; label: string; note: string }

/** Rollout order (see chain-rollout plan). Shown only as "Not measured yet" until an adapter exists. */
export const PLANNED_CHAINS: PlannedChain[] = [
  { chain: 'stellar', label: 'Stellar', note: 'Blend lending pools, Alula approved-investor pools, and institutional repo where readable.' },
  { chain: 'hedera', label: 'Hedera', note: 'Credit vaults such as Kea, cSigma and Isle, read from the public mirror node.' },
  { chain: 'plume', label: 'Plume', note: 'ERC-4626 private-credit vaults.' },
  { chain: 'canton', label: 'Canton', note: 'Private by design; readable only through a participant.' },
];

export function xrplAdapter(cfg: VaultsConfig): VaultsAdapter | null {
  const net = cfg.network;
  if (!net) return null;
  return {
    chain: 'xrpl', label: 'XRPL', implemented: true, testNetwork: isTestNetwork(net),
    read: (dir, now) => readVaults(cfg, dir, now),
    loadCached: dir => loadCachedSnapshot(dir, net),
    history: (type, id, account, asset) => objectHistory(cfg, type, id, account, asset),
    explorerTx: hash => explorerTx(net, hash),
    explorerAccount: a => explorerAccount(net, a),
  };
}

/** Implemented adapters for this deployment, XRPL first (the default tab). */
export function adapters(cfg: VaultsConfig): VaultsAdapter[] {
  return [xrplAdapter(cfg)].filter((a): a is VaultsAdapter => !!a);
}
