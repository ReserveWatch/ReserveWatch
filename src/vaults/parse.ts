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

/**
 * Ledger status words. They describe the loan's on-ledger state, not its quality.
 * "Late, in grace": the next payment due date has passed but the grace period has not ended, so the
 * broker may impair (after the due date) but may not default yet. "Past grace": the grace period has
 * ended and the broker has not marked the loan defaulted. Both come before any impairment or default.
 */
export type LoanStatus = 'Active' | 'Late, in grace' | 'Past grace' | 'Impaired' | 'Defaulted' | 'Repaid';
export const LOAN_STATUSES: LoanStatus[] = ['Active', 'Late, in grace', 'Past grace', 'Impaired', 'Defaulted', 'Repaid'];
/** CSS / URL slug for a status. */
export const statusSlug = (s: LoanStatus) => ({ 'Active': 'active', 'Late, in grace': 'late', 'Past grace': 'pastgrace', 'Impaired': 'impaired', 'Defaulted': 'defaulted', 'Repaid': 'repaid' } as const)[s];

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
  /** LateInterestRate (absent = 0). */
  lateInterestRatePct?: number | null;
  /** LatePaymentFee (absent = 0). */
  latePaymentFee?: number | null;
  startDate: string | null;
  nextPaymentDue: string | null;
  previousPaymentDue?: string | null;
  /** Next due date + GracePeriod: the earliest moment LoanManage may mark a default. */
  graceEnds: string | null;
  paymentIntervalSec: number | null;
  gracePeriodSec: number | null;
  paymentsRemaining: number | null;
  prevTx: string | null;
  prevLedger: number | null;
}

export function loanStatus(flags: number, paymentsRemaining: number | null, nextDue: number | null, nowRipple: number, gracePeriod = 0): LoanStatus {
  if (flags & LSF_LOAN_DEFAULT) return 'Defaulted';
  if (flags & LSF_LOAN_IMPAIRED) return 'Impaired';
  if (paymentsRemaining === 0) return 'Repaid';
  if (nextDue != null && nowRipple > nextDue) return nowRipple <= nextDue + gracePeriod ? 'Late, in grace' : 'Past grace';
  return 'Active';
}

export function parseLoan(o: any, asset: AssetRef, nowRipple: number): LoanReading {
  const remaining = o.PaymentRemaining ?? 0;
  const next = o.NextPaymentDueDate ?? null;
  // An absent GracePeriod is 0, like every absent numeric field.
  const grace = Number(o.GracePeriod ?? 0) || 0;
  return {
    id: String(o.index ?? o.LedgerIndex ?? ''),
    brokerId: String(o.LoanBrokerID ?? ''),
    borrower: String(o.Borrower ?? ''),
    asset,
    status: loanStatus(Number(o.Flags) || 0, remaining, next, nowRipple, grace),
    principalOutstanding: amountOr0(o.PrincipalOutstanding, asset),
    totalValueOutstanding: amountOr0(o.TotalValueOutstanding, asset),
    periodicPayment: amount(o.PeriodicPayment, asset),
    interestRatePct: tenthBpsToPct(o.InterestRate ?? 0),
    lateInterestRatePct: tenthBpsToPct(o.LateInterestRate ?? 0),
    latePaymentFee: amountOr0(o.LatePaymentFee, asset),
    startDate: rippleToIso(o.StartDate),
    nextPaymentDue: rippleToIso(next),
    previousPaymentDue: rippleToIso(o.PreviousPaymentDueDate ?? null),
    graceEnds: next != null ? rippleToIso(next + grace) : null,
    paymentIntervalSec: o.PaymentInterval ?? null,
    gracePeriodSec: o.GracePeriod ?? 0,
    paymentsRemaining: remaining,
    prevTx: o.PreviousTxnID ?? null,
    prevLedger: o.PreviousTxnLgrSeq ?? null,
  };
}

// ---------- Payment calendar (from ledger fields) ----------

export interface ScheduledPayment {
  loanId: string;
  brokerId: string;
  asset: AssetRef;
  /** 1 = the next payment on the ledger. */
  n: number;
  of: number;
  due: string;
  graceEnds: string;
  amount: number | null;
  /** Due date already passed at the reading time (only possible for n = 1). */
  overdue: boolean;
  status: LoanStatus;
}

/**
 * Remaining scheduled payments: NextPaymentDueDate + PaymentInterval × k for k < PaymentRemaining.
 * A schedule read from the ledger, not a prediction that any payment will be made. Defaulted,
 * impaired-and-repaid, and repaid loans have no schedule.
 */
export function scheduledPayments(l: LoanReading, untilIso: string, max = 24, nowIso: string = new Date().toISOString()): ScheduledPayment[] {
  if (l.status === 'Defaulted' || l.status === 'Repaid' || !l.nextPaymentDue || !l.paymentsRemaining) return [];
  const t0 = Date.parse(l.nextPaymentDue);
  const step = (l.paymentIntervalSec ?? 0) * 1000;
  const grace = (l.gracePeriodSec ?? 0) * 1000;
  const until = Date.parse(untilIso);
  const now = Date.parse(nowIso);
  const out: ScheduledPayment[] = [];
  for (let k = 0; k < l.paymentsRemaining && out.length < max; k++) {
    const t = t0 + k * step;
    if (t > until) break;
    out.push({ loanId: l.id, brokerId: l.brokerId, asset: l.asset, n: k + 1, of: l.paymentsRemaining, due: new Date(t).toISOString(), graceEnds: new Date(t + grace).toISOString(), amount: l.periodicPayment, overdue: k === 0 && t < now, status: l.status });
    if (!step) break;
  }
  return out;
}

export type CalendarBucket = 'Overdue, in grace' | 'Overdue, past grace' | 'Next 24 hours' | '1–7 days' | '8–30 days' | '31–90 days';
export const CALENDAR_BUCKETS: CalendarBucket[] = ['Overdue, in grace', 'Overdue, past grace', 'Next 24 hours', '1–7 days', '8–30 days', '31–90 days'];
export interface CalendarRow { bucket: CalendarBucket; asset: AssetRef; payments: number; loans: number; amount: number }

/** Scheduled payments over the next 90 days, one row per bucket and asset. Unlike assets are never added. */
export function paymentCalendar(loans: LoanReading[], nowIso: string): CalendarRow[] {
  const now = Date.parse(nowIso);
  const until = new Date(now + 90 * 86400_000).toISOString();
  const m = new Map<string, CalendarRow & { ids: Set<string> }>();
  for (const l of loans) {
    for (const p of scheduledPayments(l, until, 400, nowIso)) {
      const t = Date.parse(p.due);
      const d = (t - now) / 86400_000;
      const bucket: CalendarBucket = t < now ? (Date.parse(p.graceEnds) >= now ? 'Overdue, in grace' : 'Overdue, past grace') : d <= 1 ? 'Next 24 hours' : d <= 7 ? '1–7 days' : d <= 30 ? '8–30 days' : '31–90 days';
      const key = bucket + '|' + p.asset.key;
      const row = m.get(key) ?? { bucket, asset: p.asset, payments: 0, loans: 0, amount: 0, ids: new Set<string>() };
      row.payments++;
      row.amount += p.amount ?? 0;
      row.ids.add(p.loanId);
      row.loans = row.ids.size;
      m.set(key, row);
    }
  }
  return [...m.values()].map(({ ids: _ids, ...r }) => r).sort((a, b) => CALENDAR_BUCKETS.indexOf(a.bucket) - CALENDAR_BUCKETS.indexOf(b.bucket) || b.payments - a.payments);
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

// ---------- Settings change log (from transaction history) ----------

export type SettingsChangeKind =
  | 'Vault created' | 'Vault settings changed' | 'Vault deleted'
  | 'Broker created' | 'Broker settings changed' | 'Broker deleted'
  | 'Cover deposited' | 'Cover withdrawn' | 'Cover clawed back' | 'Cover used on default';

export interface SettingChange { field: string; label: string; before: string | null; after: string | null }
export interface SettingsChange {
  kind: SettingsChangeKind;
  objectId: string;
  tx: string;
  ledger: number | null;
  at: string | null;
  changes: SettingChange[];
}

type FieldKind = 'amount' | 'limit' | 'rate' | 'date' | 'raw' | 'flag';
const VAULT_FIELDS: [string, string, FieldKind][] = [
  ['AssetsMaximum', 'Deposit cap', 'limit'], ['DomainID', 'Permissioned domain', 'raw'], ['Data', 'Data field', 'raw'],
  ['VaultKind', 'Vault kind', 'raw'], ['SubscriptionDate', 'Subscription ends', 'date'], ['RedemptionDate', 'Redemption opens', 'date'], ['Flags', 'Flags', 'flag'],
];
const BROKER_FIELDS: [string, string, FieldKind][] = [
  ['DebtMaximum', 'Debt limit', 'limit'], ['CoverRateMinimum', 'Minimum cover rate', 'rate'], ['CoverRateLiquidation', 'Cover used on default (max, of minimum)', 'rate'],
  ['ManagementFeeRate', 'Management fee', 'rate'], ['Data', 'Data field', 'raw'], ['CoverAvailable', 'First-loss cover', 'amount'],
];

function fmtField(kind: FieldKind, v: unknown, asset: AssetRef): string | null {
  if (v == null) return null;
  if (kind === 'amount') { const n = amount(v, asset); return n == null ? String(v) : `${n.toLocaleString('en-US', { maximumFractionDigits: 10 })} ${asset.code}`; }
  if (kind === 'limit') { const n = amount(v, asset); return n == null ? String(v) : n === 0 ? 'No limit' : `${n.toLocaleString('en-US', { maximumFractionDigits: 10 })} ${asset.code}`; }
  if (kind === 'rate') { const p = tenthBpsToPct(v); return p == null ? String(v) : `${p.toLocaleString('en-US', { maximumFractionDigits: 3 })}%`; }
  if (kind === 'date') return rippleToIso(Number(v));
  if (kind === 'flag') return `0x${Number(v).toString(16)}`;
  return String(v);
}

/**
 * Settings and cover changes for one Vault or LoanBroker, from account_tx entries with metadata.
 * Each entry names the transaction, and every value comes from the object's metadata after the
 * transaction (before values only when the metadata carries PreviousFields).
 */
export function settingsChangesFromTxs(entries: any[], objectId: string, type: 'Vault' | 'LoanBroker', asset: AssetRef): SettingsChange[] {
  const out: SettingsChange[] = [];
  const fields = type === 'Vault' ? VAULT_FIELDS : BROKER_FIELDS;
  for (const e of entries) {
    const { tx, meta, hash, ledger, at } = unwrapTx(e);
    if (!tx || meta?.TransactionResult !== 'tesSUCCESS') continue;
    const raw = (meta.AffectedNodes ?? []).find((n: AnyNode) => { const x = nodeOf(n); return x?.LedgerEntryType === type && x?.LedgerIndex === objectId; });
    if (!raw) continue;
    const created = !!raw.CreatedNode, deleted = !!raw.DeletedNode;
    const node = nodeOf(raw);
    const prev = node.PreviousFields ?? {};
    const fin = node.FinalFields ?? node.NewFields ?? {};
    const tt = String(tx.TransactionType);
    let kind: SettingsChangeKind | null = null;
    let watch = fields;
    if (type === 'Vault') {
      if (tt === 'VaultCreate' && created) kind = 'Vault created';
      else if (tt === 'VaultSet') kind = 'Vault settings changed';
      else if (tt === 'VaultDelete' || deleted) kind = 'Vault deleted';
      watch = fields.filter(f => f[0] !== 'Flags' || created);
    } else {
      if (tt === 'LoanBrokerSet') kind = created ? 'Broker created' : 'Broker settings changed';
      else if (tt === 'LoanBrokerDelete' || deleted) kind = 'Broker deleted';
      else if (tt === 'LoanBrokerCoverDeposit') kind = 'Cover deposited';
      else if (tt === 'LoanBrokerCoverWithdraw') kind = 'Cover withdrawn';
      else if (tt === 'LoanBrokerCoverClawback') kind = 'Cover clawed back';
      else if (tt === 'LoanManage' && 'CoverAvailable' in prev) kind = 'Cover used on default';
      if (kind && kind.startsWith('Cover')) watch = fields.filter(f => f[0] === 'CoverAvailable');
      else if (kind) watch = fields.filter(f => f[0] !== 'CoverAvailable');
    }
    if (!kind) continue;
    const changes: SettingChange[] = [];
    for (const [f, label, k] of watch) {
      const after = fmtField(k, fin[f] ?? (k === 'amount' || k === 'limit' ? (deleted ? null : '0') : null), asset);
      if (created) { if (fin[f] != null) changes.push({ field: f, label, before: null, after }); continue; }
      if (f in prev) changes.push({ field: f, label, before: fmtField(k, prev[f], asset), after });
      else if (tx[f] != null && kind.endsWith('settings changed')) changes.push({ field: f, label, before: null, after: fmtField(k, tx[f], asset) });
      else if (k === 'amount' && kind.startsWith('Cover')) changes.push({ field: f, label, before: null, after });
    }
    if (kind.startsWith('Cover') && tx.Amount != null) {
      const a = typeof tx.Amount === 'object' ? tx.Amount.value : tx.Amount;
      changes.unshift({ field: 'Amount', label: 'Amount', before: null, after: fmtField('amount', a, asset) });
    }
    out.push({ kind, objectId, tx: hash, ledger, at, changes });
  }
  return out.sort((a, b) => (b.ledger ?? 0) - (a.ledger ?? 0));
}

// ---------- rwa.xyz-aligned loan record ----------

/**
 * One loan in field names aligned to the rwa.xyz loan schema (docs.rwa.xyz/schemas/loans), so
 * aggregators can ingest it. Fields XLS-66 does not carry are null, never 0. xrpl_* fields keep the
 * native ledger detail. See docs/vaults-api-schema.md for the mapping.
 */
export interface RwaLoan {
  id: string;
  status: 'active' | 'repaid' | 'late' | 'defaulted';
  term_type: 'CLOSED_TERM';
  created_date: string | null;
  funding_start_date: null;
  funding_end_date: null;
  term_start_date: string | null;
  term_end_date: string | null;
  initial_principal_amount: null;
  base_asset: { code: string; issuer: string | null; mpt_id: string | null; kind: string };
  collateral_asset: null;
  payment_interval_days: number | null;
  num_of_payments_remaining: number | null;
  amortization_type: null;
  interest_rate: number | null;
  late_fee_rate: number | null;
  default_interest_rate: null;
  onchain_address: string;
  network: string;
  protocol: string;
  outstanding_principal_token: number | null;
  written_off_principal_token: null;
  periodic_payment_token: number | null;
  next_payment_due_date: string | null;
  grace_period_end_date: string | null;
  xrpl_status: LoanStatus;
  xrpl_loan_broker_id: string;
  xrpl_borrower: string;
  xrpl_total_value_outstanding_token: number | null;
  xrpl_late_payment_fee_token: number | null;
  xrpl_last_tx: string | null;
  xrpl_last_ledger: number | null;
}

export function rwaLoan(l: LoanReading, network: VaultsNetwork): RwaLoan {
  const status: RwaLoan['status'] = l.status === 'Defaulted' ? 'defaulted' : l.status === 'Repaid' ? 'repaid' : l.status === 'Active' ? 'active' : 'late';
  const last = l.nextPaymentDue && l.paymentsRemaining && l.paymentIntervalSec != null
    ? new Date(Date.parse(l.nextPaymentDue) + (l.paymentsRemaining - 1) * l.paymentIntervalSec * 1000).toISOString() : null;
  const day = (iso: string | null) => (iso ? iso.slice(0, 10) : null);
  return {
    id: l.id,
    status,
    term_type: 'CLOSED_TERM',
    created_date: day(l.startDate),
    funding_start_date: null,
    funding_end_date: null,
    term_start_date: day(l.startDate),
    term_end_date: status === 'active' || status === 'late' ? day(last) : null,
    initial_principal_amount: null,
    base_asset: { code: l.asset.code, issuer: l.asset.issuer ?? null, mpt_id: l.asset.mptId ?? null, kind: l.asset.kind },
    collateral_asset: null,
    payment_interval_days: l.paymentIntervalSec == null ? null : Math.round((l.paymentIntervalSec / 86400) * 10000) / 10000,
    num_of_payments_remaining: l.paymentsRemaining,
    amortization_type: null,
    interest_rate: l.interestRatePct == null ? null : l.interestRatePct / 100,
    late_fee_rate: l.lateInterestRatePct == null ? null : l.lateInterestRatePct / 100,
    default_interest_rate: null,
    onchain_address: l.id,
    network: network === 'mainnet' ? 'XRP Ledger' : `XRP Ledger ${network}`,
    protocol: 'XLS-66 Lending Protocol',
    outstanding_principal_token: l.principalOutstanding,
    written_off_principal_token: null,
    periodic_payment_token: l.periodicPayment,
    next_payment_due_date: l.status === 'Defaulted' || l.status === 'Repaid' ? null : l.nextPaymentDue,
    grace_period_end_date: l.status === 'Defaulted' || l.status === 'Repaid' ? null : l.graceEnds,
    xrpl_status: l.status,
    xrpl_loan_broker_id: l.brokerId,
    xrpl_borrower: l.borrower,
    xrpl_total_value_outstanding_token: l.totalValueOutstanding,
    xrpl_late_payment_fee_token: l.latePaymentFee ?? null,
    xrpl_last_tx: l.prevTx,
    xrpl_last_ledger: l.prevLedger,
  };
}
