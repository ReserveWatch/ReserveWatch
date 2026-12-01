// XRPL lending-vault ledger objects (XLS-65 Vault, XLS-66 LoanBroker / Loan) parsed into plain readings.
// Facts only: every field is read from a ledger object or a transaction. Nothing here grades a vault,
// a broker, or a borrower. Missing values stay null ("Not measured"), never 0.

export type VaultsNetwork = 'mainnet' | 'testnet' | 'devnet';

/** Seconds between the Unix epoch and the XRPL (Ripple) epoch, 2000-01-01T00:00:00Z. */
export const RIPPLE_EPOCH = 946684800;
export const rippleToIso = (t: number | null | undefined): string | null =>
  t == null || !Number.isFinite(t) ? null : new Date((t + RIPPLE_EPOCH) * 1000).toISOString();
export const isoToRipple = (iso: string): number => Math.floor(Date.parse(iso) / 1000) - RIPPLE_EPOCH;

/** Loan ledger-entry flags (XLS-66 §3.2.3). */
export const LSF_LOAN_DEFAULT = 0x00010000;
export const LSF_LOAN_IMPAIRED = 0x00020000;
export const LSF_LOAN_OVERPAYMENT = 0x00040000;
/** LoanManage transaction flags (XLS-66). */
export const TF_LOAN_DEFAULT = 0x00010000;
export const TF_LOAN_IMPAIR = 0x00020000;
export const TF_LOAN_UNIMPAIR = 0x00040000;
/** Vault flag: private vault (deposits gated by a permissioned domain). */
export const LSF_VAULT_PRIVATE = 0x00010000;

export interface AssetRef {
  /** Stable key: XRP, CUR.issuer, or mpt:<id>. */
  key: string;
  kind: 'xrp' | 'iou' | 'mpt';
  /** Short human code, e.g. XRP, RLUSD, USD, or MPT 0001DE1A…. */
  code: string;
  issuer?: string;
  currency?: string;
  mptId?: string;
  /** Unit wording for raw amounts. XRP is converted from drops; MPT stays in raw integer units. */
  unit: string;
}

/** Decode a 40-hex currency code to ASCII when it is printable, else keep the hex. */
export function currencyCode(cur: string): string {
  if (!/^[0-9A-F]{40}$/i.test(cur)) return cur;
  const bytes = cur.match(/../g)!.map(h => parseInt(h, 16));
  const trimmed = bytes.filter(b => b !== 0);
  if (trimmed.length && trimmed.every(b => b >= 32 && b < 127)) return String.fromCharCode(...trimmed);
  return cur.slice(0, 8) + '…';
}

export function assetRef(a: any): AssetRef {
  if (!a || typeof a !== 'object') return { key: 'unknown', kind: 'iou', code: 'Unknown asset', unit: '' };
  if (a.mpt_issuance_id) {
    const id = String(a.mpt_issuance_id);
    return { key: `mpt:${id}`, kind: 'mpt', code: `MPT ${id.slice(0, 8)}…`, mptId: id, unit: 'MPT units' };
  }
  if (a.currency === 'XRP' && !a.issuer) return { key: 'XRP', kind: 'xrp', code: 'XRP', unit: 'XRP' };
  const code = currencyCode(String(a.currency ?? ''));
  return { key: `${a.currency}.${a.issuer}`, kind: 'iou', code, currency: String(a.currency), issuer: String(a.issuer ?? ''), unit: code };
}

/** XLS-65/66 NUMBER fields arrive as strings. XRP vault amounts are in drops. */
export function amount(raw: unknown, asset: AssetRef): number | null {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return asset.kind === 'xrp' ? n / 1_000_000 : n;
}
/** Absent NUMBER fields default to 0 on ledger (spec default), so an absent field on a present object is a ledger zero. */
const amountOr0 = (raw: unknown, asset: AssetRef) => amount(raw ?? '0', asset);

/** 1/10-basis-point rate (XLS-66) to percent. 1 = 0.001 %. */
export const tenthBpsToPct = (v: unknown): number | null => (v == null || !Number.isFinite(Number(v)) ? null : Number(v) / 1000);

export type VaultPhase = 'No phase' | 'Subscription' | 'Investment' | 'Redemption';

export interface VaultReading {
  id: string;
  account: string;
  owner: string;
  asset: AssetRef;
  assetsTotal: number | null;
  assetsAvailable: number | null;
  /** AssetsTotal − AssetsAvailable: value not held liquid in the vault (lent out or otherwise deployed). */
  deployed: number | null;
  /** deployed / assetsTotal, as a percent. null when the vault holds nothing. */
  utilizationPct: number | null;
  lossUnrealized: number | null;
  /** null = no cap set (AssetsMaximum absent or 0). */
  assetsMaximum: number | null;
  kind: 'open-ended' | 'closed-ended';
  phase: VaultPhase;
  subscriptionDate: string | null;
  redemptionDate: string | null;
  private: boolean;
  shareMptId: string | null;
  withdrawalPolicy: number | null;
  leVersion: number | null;
  prevTx: string | null;
  prevLedger: number | null;
}

/** Closed-ended phase rules from XLS-65.4.4: now ≤ Subscription → Subscription; < Redemption → Investment; else Redemption. */
export function vaultPhase(kind: number | undefined, sub: number | undefined, red: number | undefined, nowRipple: number): VaultPhase {
  if (kind !== 1 || sub == null || red == null) return 'No phase';
  if (nowRipple <= sub) return 'Subscription';
  if (nowRipple < red) return 'Investment';
  return 'Redemption';
}

export function parseVault(o: any, nowRipple: number): VaultReading {
  const asset = assetRef(o.Asset);
  const total = amountOr0(o.AssetsTotal, asset);
  const avail = amountOr0(o.AssetsAvailable, asset);
  const deployed = total != null && avail != null ? Math.max(0, total - avail) : null;
  const max = amount(o.AssetsMaximum, asset);
  const closed = o.VaultKind === 1;
  return {
    id: String(o.index ?? o.LedgerIndex ?? ''),
    account: String(o.Account ?? ''),
    owner: String(o.Owner ?? ''),
    asset,
    assetsTotal: total,
    assetsAvailable: avail,
    deployed,
    utilizationPct: total != null && total > 0 && deployed != null ? (deployed / total) * 100 : null,
    lossUnrealized: amountOr0(o.LossUnrealized, asset),
    assetsMaximum: max != null && max > 0 ? max : null,
    kind: closed ? 'closed-ended' : 'open-ended',
    phase: vaultPhase(o.VaultKind, o.SubscriptionDate, o.RedemptionDate, nowRipple),
    subscriptionDate: closed ? rippleToIso(o.SubscriptionDate) : null,
    redemptionDate: closed ? rippleToIso(o.RedemptionDate) : null,
    private: ((Number(o.Flags) || 0) & LSF_VAULT_PRIVATE) !== 0,
    shareMptId: o.ShareMPTID ?? null,
    withdrawalPolicy: o.WithdrawalPolicy ?? null,
    leVersion: o.LEVersion ?? null,
    prevTx: o.PreviousTxnID ?? null,
    prevLedger: o.PreviousTxnLgrSeq ?? null,
  };
}

export interface BrokerReading {
  id: string;
  vaultId: string;
  account: string;
  owner: string;
  asset: AssetRef;
  debtTotal: number | null;
  /** null = no limit (DebtMaximum 0). */
  debtMaximum: number | null;
  /** debtMaximum − debtTotal; null when there is no limit. */
  debtHeadroom: number | null;
  coverAvailable: number | null;
  coverRateMinimumPct: number | null;
  coverRateLiquidationPct: number | null;
  /** DebtTotal × CoverRateMinimum: the on-ledger minimum first-loss cover. */
  coverRequired: number | null;
  /** CoverAvailable ÷ coverRequired as a percent. null when no minimum applies. */
  coverVsMinimumPct: number | null;
  managementFeePct: number | null;
  activeLoans: number | null;
  loanSequence: number | null;
  prevTx: string | null;
  prevLedger: number | null;
}

export function parseBroker(o: any, asset: AssetRef): BrokerReading {
  const debt = amountOr0(o.DebtTotal, asset);
  const maxRaw = amountOr0(o.DebtMaximum, asset);
  const debtMaximum = maxRaw != null && maxRaw > 0 ? maxRaw : null;
  const cover = amountOr0(o.CoverAvailable, asset);
  const minPct = tenthBpsToPct(o.CoverRateMinimum ?? 0);
  const required = debt != null && minPct != null ? debt * (minPct / 100) : null;
  return {
    id: String(o.index ?? o.LedgerIndex ?? ''),
    vaultId: String(o.VaultID ?? ''),
    account: String(o.Account ?? ''),
    owner: String(o.Owner ?? ''),
    asset,
    debtTotal: debt,
    debtMaximum,
    debtHeadroom: debtMaximum != null && debt != null ? debtMaximum - debt : null,
    coverAvailable: cover,
    coverRateMinimumPct: minPct,
    coverRateLiquidationPct: tenthBpsToPct(o.CoverRateLiquidation ?? 0),
    coverRequired: required,
    coverVsMinimumPct: required != null && required > 0 && cover != null ? (cover / required) * 100 : null,
    managementFeePct: tenthBpsToPct(o.ManagementFeeRate ?? 0),
    activeLoans: o.OwnerCount ?? 0,
    loanSequence: o.LoanSequence ?? null,
    prevTx: o.PreviousTxnID ?? null,
    prevLedger: o.PreviousTxnLgrSeq ?? null,
  };
}

/** Ledger status words. They describe the loan's on-ledger state, not its quality. */
export type LoanStatus = 'Active' | 'Late' | 'Impaired' | 'Defaulted' | 'Repaid';

export interface LoanReading {
  id: string;
  brokerId: string;
  borrower: string;
  asset: AssetRef;
  status: LoanStatus;
  principalOutstanding: number | null;
  totalValueOutstanding: number | null;
  periodicPayment: number | null;
  interestRatePct: number | null;
  startDate: string | null;
  nextPaymentDue: string | null;
  /** Next due date + GracePeriod: the earliest moment LoanManage may mark a default. */
  graceEnds: string | null;
  paymentIntervalSec: number | null;
  gracePeriodSec: number | null;
  paymentsRemaining: number | null;
  prevTx: string | null;
  prevLedger: number | null;
}

export function loanStatus(flags: number, paymentsRemaining: number | null, nextDue: number | null, nowRipple: number): LoanStatus {
  if (flags & LSF_LOAN_DEFAULT) return 'Defaulted';
  if (flags & LSF_LOAN_IMPAIRED) return 'Impaired';
  if (paymentsRemaining === 0) return 'Repaid';
  if (nextDue != null && nowRipple > nextDue) return 'Late';
  return 'Active';
}

export function parseLoan(o: any, asset: AssetRef, nowRipple: number): LoanReading {
  const remaining = o.PaymentRemaining ?? 0;
  const next = o.NextPaymentDueDate ?? null;
  return {
    id: String(o.index ?? o.LedgerIndex ?? ''),
    brokerId: String(o.LoanBrokerID ?? ''),
    borrower: String(o.Borrower ?? ''),
    asset,
    status: loanStatus(Number(o.Flags) || 0, remaining, next, nowRipple),
    principalOutstanding: amountOr0(o.PrincipalOutstanding, asset),
    totalValueOutstanding: amountOr0(o.TotalValueOutstanding, asset),
    periodicPayment: amount(o.PeriodicPayment, asset),
    interestRatePct: tenthBpsToPct(o.InterestRate ?? 0),
    startDate: rippleToIso(o.StartDate),
    nextPaymentDue: rippleToIso(next),
    graceEnds: next != null && o.GracePeriod != null ? rippleToIso(next + Number(o.GracePeriod)) : null,
    paymentIntervalSec: o.PaymentInterval ?? null,
    gracePeriodSec: o.GracePeriod ?? null,
    paymentsRemaining: remaining,
    prevTx: o.PreviousTxnID ?? null,
    prevLedger: o.PreviousTxnLgrSeq ?? null,
  };
}

// ---------- Events from transactions ----------

export type CreditEventKind = 'Impaired' | 'Unimpaired' | 'Defaulted' | 'Loan created' | 'Loan repaid' | 'Loan deleted';

export interface CreditEvent {
  kind: CreditEventKind;
  tx: string;
  ledger: number | null;
  /** ISO time of the ledger close, when the transaction carries one. */
  at: string | null;
  loanId: string | null;
  brokerId: string | null;
  vaultId: string | null;
  /** Vault.LossUnrealized after the transaction, when the vault node is in the metadata. */
  lossUnrealizedAfter?: string | null;
}

type AnyNode = { CreatedNode?: any; ModifiedNode?: any; DeletedNode?: any };
const nodeOf = (n: AnyNode) => n.CreatedNode ?? n.ModifiedNode ?? n.DeletedNode;
const fieldsOf = (n: any) => ({ ...(n?.PreviousFields ? {} : {}), ...(n?.NewFields ?? {}), ...(n?.FinalFields ?? {}) });

/** Pull the tx object and meta out of account_tx / tx / ledger responses, which nest them differently. */
export function unwrapTx(entry: any): { tx: any; meta: any; hash: string; ledger: number | null; at: string | null } {
  const tx = entry?.tx_json ?? entry?.tx ?? entry;
  const meta = entry?.meta ?? entry?.metaData ?? tx?.meta ?? tx?.metaData ?? {};
  const hash = String(entry?.hash ?? tx?.hash ?? '');
  const ledger = entry?.ledger_index ?? tx?.ledger_index ?? null;
  const closeIso = typeof entry?.close_time_iso === 'string' ? entry.close_time_iso : null;
  const at = closeIso ?? (tx?.date != null ? rippleToIso(tx.date) : null);
  return { tx, meta, hash, ledger: ledger == null ? null : Number(ledger), at };
}

/** Credit events in one validated transaction. Only successful transactions count. */
export function eventsFromTx(entry: any): CreditEvent[] {
  const { tx, meta, hash, ledger, at } = unwrapTx(entry);
  if (!tx || meta?.TransactionResult !== 'tesSUCCESS') return [];
  const nodes: AnyNode[] = Array.isArray(meta.AffectedNodes) ? meta.AffectedNodes : [];
  const loanNode = nodes.map(nodeOf).find(n => n?.LedgerEntryType === 'Loan');
  const vaultNode = nodes.map(nodeOf).find(n => n?.LedgerEntryType === 'Vault');
  const loanFields = fieldsOf(loanNode);
  const base = {
    tx: hash, ledger, at,
    loanId: String(tx.LoanID ?? loanNode?.LedgerIndex ?? '') || null,
    brokerId: String(tx.LoanBrokerID ?? loanFields.LoanBrokerID ?? '') || null,
    vaultId: (vaultNode?.LedgerIndex as string | undefined) ?? null,
    lossUnrealizedAfter: vaultNode ? (fieldsOf(vaultNode).LossUnrealized ?? '0') : null,
  };
  const out: CreditEvent[] = [];
  if (tx.TransactionType === 'LoanManage') {
    const f = typeof tx.Flags === 'number' ? tx.Flags : 0;
    if (f & TF_LOAN_DEFAULT) out.push({ kind: 'Defaulted', ...base });
    else if (f & TF_LOAN_IMPAIR) out.push({ kind: 'Impaired', ...base });
    else if (f & TF_LOAN_UNIMPAIR) out.push({ kind: 'Unimpaired', ...base });
  } else if (tx.TransactionType === 'LoanSet' && nodes.some(n => n.CreatedNode?.LedgerEntryType === 'Loan')) {
    out.push({ kind: 'Loan created', ...base, loanId: nodes.find(n => n.CreatedNode?.LedgerEntryType === 'Loan')!.CreatedNode.LedgerIndex });
  } else if (tx.TransactionType === 'LoanPay' && loanNode && Number(loanFields.PaymentRemaining) === 0) {
    out.push({ kind: 'Loan repaid', ...base });
  } else if (tx.TransactionType === 'LoanDelete' && nodes.some(n => n.DeletedNode?.LedgerEntryType === 'Loan')) {
    out.push({ kind: 'Loan deleted', ...base });
  }
  return out;
}

export interface SeriesPoint { at: string; ledger: number | null; a: number | null; b: number | null }

/**
 * Time series from transaction metadata. For a vault: a = AssetsTotal, b = AssetsAvailable.
 * For a broker: a = DebtTotal, b = CoverAvailable. Values are as stored after each transaction.
 */
export function seriesFromTxs(entries: any[], objectId: string, type: 'Vault' | 'LoanBroker', asset: AssetRef): SeriesPoint[] {
  const pts: SeriesPoint[] = [];
  for (const e of entries) {
    const { meta, ledger, at } = unwrapTx(e);
    if (meta?.TransactionResult !== 'tesSUCCESS' || !at) continue;
    const node = (meta.AffectedNodes ?? []).map(nodeOf).find((n: any) => n?.LedgerEntryType === type && n?.LedgerIndex === objectId);
    if (!node) continue;
    const f = fieldsOf(node);
    const [ka, kb] = type === 'Vault' ? ['AssetsTotal', 'AssetsAvailable'] : ['DebtTotal', 'CoverAvailable'];
    pts.push({ at, ledger, a: amountOr0(f[ka], asset), b: amountOr0(f[kb], asset) });
  }
  return pts.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
}

// ---------- Totals ----------

export interface AssetTotal {
  asset: AssetRef;
  vaults: number;
  assetsTotal: number;
  deployed: number;
  available: number;
}

/** One row per asset. Unlike assets are never added together. */
export function totalsByAsset(vaults: VaultReading[]): AssetTotal[] {
  const m = new Map<string, AssetTotal>();
  for (const v of vaults) {
    const row = m.get(v.asset.key) ?? { asset: v.asset, vaults: 0, assetsTotal: 0, deployed: 0, available: 0 };
    row.vaults += 1;
    row.assetsTotal += v.assetsTotal ?? 0;
    row.deployed += v.deployed ?? 0;
    row.available += v.assetsAvailable ?? 0;
    m.set(v.asset.key, row);
  }
  return [...m.values()].sort((a, b) => b.vaults - a.vaults || a.asset.code.localeCompare(b.asset.code));
}

/**
 * USD-equivalent across every asset, only when every asset has a price. Otherwise null with the
 * list of unpriced assets, so a partial sum is never presented as a whole.
 */
export function usdEquivalent(rows: AssetTotal[], price: (a: AssetRef) => number | null, pick: (r: AssetTotal) => number): { usd: number | null; unpriced: string[] } {
  let sum = 0;
  const unpriced: string[] = [];
  for (const r of rows) {
    const p = price(r.asset);
    if (p == null) unpriced.push(r.asset.code); else sum += pick(r) * p;
  }
  return { usd: unpriced.length || !rows.length ? null : sum, unpriced };
}
