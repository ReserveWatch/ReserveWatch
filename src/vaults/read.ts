// Reads XLS-65 vaults and XLS-66 loan brokers / loans from one configured XRPL network over JSON-RPC.
// Read-only: no keys, no signing, no funds. The section is off unless VAULTS_NETWORK is set.
import fs from 'node:fs';
import path from 'node:path';
import {
  assetRef, eventsFromTx, isoToRipple, parseBroker, parseLoan, parseVault, seriesFromTxs, settingsChangesFromTxs,
  type AssetRef, type BrokerReading, type CreditEvent, type LoanReading, type SeriesPoint, type SettingsChange, type VaultReading, type VaultsNetwork,
} from './parse.js';

export const LENDING_AMENDMENTS = ['SingleAssetVault', 'LendingProtocol', 'LendingProtocolV1_1'] as const;

const DEFAULT_RPC: Record<VaultsNetwork, string[]> = {
  mainnet: ['https://xrplcluster.com', 'https://s1.ripple.com:51234', 'https://s2.ripple.com:51234'],
  testnet: ['https://clio.altnet.rippletest.net', 'https://s.altnet.rippletest.net:51234'],
  devnet: ['https://clio.devnet.rippletest.net', 'https://s.devnet.rippletest.net:51234'],
};
/** `feature` is a rippled method; Clio may not answer it, so it gets its own list. */
const DEFAULT_FEATURE_RPC: Record<VaultsNetwork, string[]> = {
  mainnet: ['https://xrplcluster.com', 'https://s1.ripple.com:51234'],
  testnet: ['https://s.altnet.rippletest.net:51234', 'https://clio.altnet.rippletest.net'],
  devnet: ['https://s.devnet.rippletest.net:51234', 'https://clio.devnet.rippletest.net'],
};

export interface VaultsConfig {
  network: VaultsNetwork | null;
  rpc: string[];
  featureRpc: string[];
  /** scan = ledger_data over the whole state (fine on test networks); ledgers = follow new ledgers (mainnet). */
  discovery: 'scan' | 'ledgers';
  scanMaxPages: number;
  ledgersPerRun: number;
  startLedger: number | null;
  refreshSec: number;
  /** Local demos only: show the nav item and homepage tile while on a test network. */
  previewChrome: boolean;
}

export function vaultsConfig(env: NodeJS.ProcessEnv = process.env): VaultsConfig {
  const raw = (env.VAULTS_NETWORK || '').trim().toLowerCase();
  const network = raw === 'mainnet' || raw === 'testnet' || raw === 'devnet' ? raw : null;
  const list = (s: string | undefined, d: string[]) => (s ? s.split(',').map(x => x.trim()).filter(Boolean) : d);
  const disc = (env.VAULTS_DISCOVERY || '').trim();
  return {
    network,
    rpc: list(env.VAULTS_RPC_URLS, network ? DEFAULT_RPC[network] : []),
    featureRpc: list(env.VAULTS_FEATURE_RPC_URLS, network ? DEFAULT_FEATURE_RPC[network] : []),
    discovery: disc === 'scan' || disc === 'ledgers' ? disc : network === 'mainnet' ? 'ledgers' : 'scan',
    scanMaxPages: Number(env.VAULTS_SCAN_MAX_PAGES || 3000),
    ledgersPerRun: Number(env.VAULTS_LEDGERS_PER_RUN || 400),
    startLedger: env.VAULTS_START_LEDGER ? Number(env.VAULTS_START_LEDGER) : null,
    refreshSec: Number(env.VAULTS_REFRESH_SEC || 900),
    previewChrome: env.VAULTS_PREVIEW_CHROME === '1',
  };
}

export const isTestNetwork = (n: VaultsNetwork | null) => n === 'testnet' || n === 'devnet';

const EXPLORER: Record<VaultsNetwork, string> = {
  mainnet: 'https://livenet.xrpl.org',
  testnet: 'https://testnet.xrpl.org',
  devnet: 'https://devnet.xrpl.org',
};
export const explorerTx = (n: VaultsNetwork, hash: string) => `${EXPLORER[n]}/transactions/${hash}`;
export const explorerAccount = (n: VaultsNetwork, acct: string) => `${EXPLORER[n]}/accounts/${acct}`;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Endpoint that answered the most recent successful call. */
export let lastRpcUrl: string | null = null;

export async function rpc<T = any>(urls: string[], method: string, params: Record<string, unknown>, timeoutMs = 30000): Promise<T> {
  let last: unknown = new Error('no endpoint configured');
  lastRpcUrl = null;
  for (let attempt = 0; attempt < Math.max(2, urls.length * 2); attempt++) {
    const url = urls[attempt % urls.length];
    if (!url) break;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': 'ReserveWatch (+https://thereservewatch.com)' },
        body: JSON.stringify({ method, params: [{ api_version: 2, ...params }] }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body: any = await res.json();
      const result = body?.result;
      if (result?.status === 'error' || result?.error) {
        const code = String(result.error ?? 'error');
        if (/slowDown|tooBusy|noNetwork|noCurrent/.test(code)) throw new Error(code);
        const err: any = new Error(code); err.ledger = true; throw err;
      }
      lastRpcUrl = url;
      return result as T;
    } catch (e: any) {
      if (e?.ledger) throw e;
      last = e;
      await sleep(400 * (attempt + 1));
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

export interface AmendmentStatus { name: string; enabled: boolean | null; majorityAt: string | null; source: string | null }

/** `feature` per amendment. enabled=null means the reading failed (Not measured). */
export async function readAmendments(urls: string[]): Promise<AmendmentStatus[]> {
  const out: AmendmentStatus[] = [];
  for (const name of LENDING_AMENDMENTS) {
    try {
      const r: any = await rpc(urls, 'feature', { feature: name });
      const entry: any = Object.values(r).find((v: any) => v && typeof v === 'object' && v.name === name) ?? null;
      const maj = typeof r.majority === 'number' ? new Date((r.majority + 946684800) * 1000).toISOString() : null;
      out.push({ name, enabled: entry ? !!entry.enabled : null, majorityAt: entry?.enabled ? null : maj, source: lastRpcUrl });
    } catch {
      out.push({ name, enabled: null, majorityAt: null, source: null });
    }
  }
  return out;
}

export interface VaultsSnapshot {
  network: VaultsNetwork;
  updatedAt: string;
  ledgerIndex: number | null;
  /** True when every object of every type was read this cycle. */
  complete: boolean;
  amendments: AmendmentStatus[];
  vaults: VaultReading[];
  brokers: BrokerReading[];
  loans: LoanReading[];
  events: CreditEvent[];
  errors: string[];
}

interface DiscoveryState { network: VaultsNetwork; lastLedger: number | null; vault: string[]; broker: string[]; loan: string[]; scan?: ScanCursor | null; scanDone?: { ledger: number; objs: any[][] } | null }

const statePath = (dir: string, n: VaultsNetwork) => path.join(dir, `vaults-${n}.json`);
const eventsPath = (dir: string, n: VaultsNetwork) => path.join(dir, `vaults-events-${n}.json`);
const snapPath = (dir: string, n: VaultsNetwork) => path.join(dir, `vaults-snapshot-${n}.json`);

function readJson<T>(p: string, d: T): T {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) as T; } catch { return d; }
}
function writeJson(p: string, v: unknown) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p + '.tmp', JSON.stringify(v));
  fs.renameSync(p + '.tmp', p);
}

export function loadCachedSnapshot(dir: string, n: VaultsNetwork): VaultsSnapshot | null {
  return readJson<VaultsSnapshot | null>(snapPath(dir, n), null);
}

interface ScanCursor { ledger: number; marker: unknown; pages: number; objs: any[][] }
const SCAN_INDEX: Record<string, number> = { Vault: 0, LoanBroker: 1, Loan: 2 };

/**
 * Whole-state ledger_data scan, resumable across refreshes. One untyped pass collects all three entry
 * types (a typed request walks the same pages, so this is a third of the work). Each run reads at most
 * scanMaxPages pages; a cycle is published only when the pass at one ledger finishes.
 */
async function scanStep(cfg: VaultsConfig, cur: ScanCursor | null, validated: number): Promise<{ cur: ScanCursor | null; done: any[][] | null }> {
  const c: ScanCursor = cur ?? { ledger: validated, marker: undefined, pages: 0, objs: [[], [], []] };
  for (let page = 0; page < cfg.scanMaxPages; page++) {
    const r: any = await rpc(cfg.rpc, 'ledger_data', { ledger_index: c.ledger, limit: 2048, ...(c.marker ? { marker: c.marker } : {}) }, 60000);
    for (const o of r.state ?? []) {
      const i = SCAN_INDEX[o.LedgerEntryType];
      if (i !== undefined) c.objs[i].push(o);
    }
    c.pages++;
    if (process.env.VAULTS_DEBUG && c.pages % 50 === 0) console.log(`[vaults] scan page ${c.pages}: ${c.objs.map(x => x.length).join('/')}`);
    c.marker = r.marker;
    if (!c.marker) return { cur: null, done: c.objs };
  }
  return { cur: c, done: null };
}

const TYPES = { Vault: 'vault', LoanBroker: 'broker', Loan: 'loan' } as const;

/** Follow validated ledgers and collect every created or modified lending object id plus credit events. */
async function followLedgers(cfg: VaultsConfig, st: DiscoveryState, validated: number, events: CreditEvent[]): Promise<boolean> {
  if (st.lastLedger == null && cfg.startLedger == null) { st.lastLedger = validated; return true; }
  const from = st.lastLedger == null ? cfg.startLedger! : st.lastLedger + 1;
  const to = Math.min(validated, from + cfg.ledgersPerRun - 1);
  for (let li = from; li <= to; li++) {
    const r: any = await rpc(cfg.rpc, 'ledger', { ledger_index: li, transactions: true, expand: true }, 60000);
    const txs: any[] = r.ledger?.transactions ?? [];
    const closeIso = r.ledger?.close_time_iso ?? null;
    for (const t of txs) {
      const meta = t.meta ?? t.metaData;
      for (const n of meta?.AffectedNodes ?? []) {
        const node = n.CreatedNode ?? n.ModifiedNode ?? n.DeletedNode;
        const k = TYPES[node?.LedgerEntryType as keyof typeof TYPES];
        if (k && node.LedgerIndex && !st[k].includes(node.LedgerIndex)) st[k].push(node.LedgerIndex);
      }
      events.push(...eventsFromTx({ ...t, ledger_index: li, close_time_iso: closeIso }));
    }
    st.lastLedger = li;
  }
  return st.lastLedger === validated;
}

async function entries(cfg: VaultsConfig, ids: string[], ledger: number): Promise<any[]> {
  const out: any[] = [];
  for (const id of ids) {
    try {
      const r: any = await rpc(cfg.rpc, 'ledger_entry', { index: id, ledger_index: ledger });
      if (r.node) out.push({ ...r.node, index: r.index ?? id });
    } catch { /* deleted: entryNotFound */ }
  }
  return out;
}

function mergeEvents(dir: string, n: VaultsNetwork, fresh: CreditEvent[]): CreditEvent[] {
  const old = readJson<CreditEvent[]>(eventsPath(dir, n), []);
  const seen = new Map(old.map(e => [`${e.tx}:${e.kind}`, e] as const));
  for (const e of fresh) seen.set(`${e.tx}:${e.kind}`, e);
  const all = [...seen.values()].sort((a, b) => (b.ledger ?? 0) - (a.ledger ?? 0)).slice(0, 2000);
  writeJson(eventsPath(dir, n), all);
  return all;
}

/** Brokers whose account history is read for credit events each cycle (scan mode). */
const EVENT_BROKER_CAP = 40;

export async function readVaults(cfg: VaultsConfig, dir: string, now = new Date()): Promise<VaultsSnapshot> {
  if (!cfg.network) throw new Error('VAULTS_NETWORK is not set');
  const network = cfg.network;
  const errors: string[] = [];
  const amendments = await readAmendments(cfg.featureRpc);
  const v: any = await rpc(cfg.rpc, 'ledger', { ledger_index: 'validated' });
  const ledger = Number(v.ledger_index ?? v.ledger?.ledger_index);
  const nowRipple = isoToRipple(now.toISOString());
  const savActive = amendments.find(a => a.name === 'SingleAssetVault')?.enabled;
  const st = readJson<DiscoveryState>(statePath(dir, network), { network, lastLedger: null, vault: [], broker: [], loan: [] });
  const fresh: CreditEvent[] = [];
  let complete = true;
  let rawVaults: any[] = [], rawBrokers: any[] = [], rawLoans: any[] = [];

  if (cfg.discovery === 'scan') {
    try {
      const step = await scanStep(cfg, st.scan ?? null, ledger);
      st.scan = step.cur;
      if (step.done) st.scanDone = { ledger, objs: step.done };
    } catch (e) { errors.push(`ledger_data: ${(e as Error).message}`); }
    complete = !st.scan;
    [rawVaults, rawBrokers, rawLoans] = st.scanDone?.objs ?? (st.scan?.objs ?? [[], [], []]);
    if (!st.scanDone) complete = false;
  } else if (savActive === false) {
    // Nothing can exist before the amendment is enabled. Keep the cursor current so activation is not missed.
    st.lastLedger = ledger;
  } else {
    try { complete = await followLedgers(cfg, st, ledger, fresh); } catch (e) { complete = false; errors.push(`ledgers: ${(e as Error).message}`); }
    rawVaults = await entries(cfg, st.vault, ledger);
    rawBrokers = await entries(cfg, st.broker, ledger);
    rawLoans = await entries(cfg, st.loan, ledger);
  }
  writeJson(statePath(dir, network), st);

  // Objects whose parent was not read yet (partial scan) get the parent fetched directly, so the asset is known.
  const haveBroker = new Set(rawBrokers.map(o => String(o.index)));
  const missingBrokers = [...new Set(rawLoans.map(o => String(o.LoanBrokerID)).filter(id => id && !haveBroker.has(id)))].slice(0, 300);
  if (missingBrokers.length) rawBrokers = [...rawBrokers, ...(await entries(cfg, missingBrokers, ledger))];
  const haveVault = new Set(rawVaults.map(o => String(o.index)));
  const missingVaults = [...new Set(rawBrokers.map(o => String(o.VaultID)).filter(id => id && !haveVault.has(id)))].slice(0, 300);
  if (missingVaults.length) rawVaults = [...rawVaults, ...(await entries(cfg, missingVaults, ledger))];
  const vaults = rawVaults.map(o => parseVault(o, nowRipple));
  const assetOfVault = new Map(vaults.map(x => [x.id, x.asset] as const));
  const unknown: AssetRef = assetRef(null);
  const brokers = rawBrokers.map(o => parseBroker(o, assetOfVault.get(String(o.VaultID)) ?? unknown));
  const assetOfBroker = new Map(brokers.map(b => [b.id, b.asset] as const));
  const loans = rawLoans.map(o => parseLoan(o, assetOfBroker.get(String(o.LoanBrokerID)) ?? unknown, nowRipple));

  if (cfg.discovery === 'scan') {
    // Credit events come from the broker pseudo-account history. Brokers with an impaired or
    // defaulted loan go first, then the most recently touched.
    const flagged = new Set(loans.filter(l => l.status === 'Impaired' || l.status === 'Defaulted').map(l => l.brokerId));
    const pick = [...brokers].sort((a, b) => Number(flagged.has(b.id)) - Number(flagged.has(a.id)) || (b.prevLedger ?? 0) - (a.prevLedger ?? 0)).slice(0, EVENT_BROKER_CAP);
    for (const b of pick) {
      try {
        const r: any = await rpc(cfg.rpc, 'account_tx', { account: b.account, limit: 200 });
        for (const t of r.transactions ?? []) for (const e of eventsFromTx(t)) fresh.push({ ...e, brokerId: e.brokerId ?? b.id, vaultId: e.vaultId ?? b.vaultId });
      } catch (e) { errors.push(`account_tx ${b.id.slice(0, 8)}: ${(e as Error).message}`); }
    }
  }
  const brokerVault = new Map(brokers.map(b => [b.id, b.vaultId] as const));
  const events = mergeEvents(dir, network, fresh.map(e => ({ ...e, vaultId: e.vaultId ?? (e.brokerId ? brokerVault.get(e.brokerId) ?? null : null) })));
  const snapshot: VaultsSnapshot = { network, updatedAt: now.toISOString(), ledgerIndex: ledger, complete, amendments, vaults, brokers, loans, events, errors };
  writeJson(snapPath(dir, network), snapshot);
  return snapshot;
}

// ---------- Per-object history for detail pages (cached) ----------

export interface ObjectHistory { series: SeriesPoint[]; events: CreditEvent[]; changes: SettingsChange[]; fetchedAt: string; truncated: boolean; error?: string }
const historyCache = new Map<string, { at: number; h: ObjectHistory }>();
const HISTORY_TTL_MS = 10 * 60 * 1000;

export async function objectHistory(cfg: VaultsConfig, type: 'Vault' | 'LoanBroker', id: string, account: string, asset: AssetRef): Promise<ObjectHistory> {
  const key = `${cfg.network}:${type}:${id}`;
  const hit = historyCache.get(key);
  if (hit && Date.now() - hit.at < HISTORY_TTL_MS) return hit.h;
  let h: ObjectHistory;
  try {
    const txs: any[] = [];
    let marker: unknown;
    let pages = 0;
    do {
      const r: any = await rpc(cfg.rpc, 'account_tx', { account, limit: 400, forward: false, ...(marker ? { marker } : {}) });
      txs.push(...(r.transactions ?? []));
      marker = r.marker;
      pages++;
    } while (marker && pages < 3);
    h = {
      series: seriesFromTxs(txs, id, type, asset),
      events: txs.flatMap(t => eventsFromTx(t)).filter(e => type === 'Vault' ? true : (e.brokerId === id || e.brokerId == null)),
      changes: settingsChangesFromTxs(txs, id, type, asset),
      fetchedAt: new Date().toISOString(),
      truncated: !!marker,
    };
  } catch (e) {
    h = { series: [], events: [], changes: [], fetchedAt: new Date().toISOString(), truncated: false, error: (e as Error).message };
  }
  historyCache.set(key, { at: Date.now(), h });
  return h;
}
