// Read-only data views for Vault reserves, shared by the JSON API (/api/vaults/v1/*) and the public MCP
// tools, so both always return the same facts. No keys, no signing, no writes.
import { isTestNetwork, type VaultsSnapshot } from './read.js';
import { paymentCalendar, rwaLoan, scheduledPayments, statusSlug, type VaultsNetwork } from './parse.js';
import { DATE_RE, type DailyIndexEntry } from './snapshots.js';
import { VAULTS_METHOD_PATH, VAULTS_METHOD_VERSION } from './method.js';
import { attribution, licenceMeta } from './licence.js';

export const VAULTS_DISCLAIMER = 'Ledger facts, not a default prediction or a safety rating. Informational only, not investment advice. Amounts in different assets are never added together. Loans carry no on-ledger collateral; first-loss cover is held by the broker.';
export const NOT_ENABLED = 'section not enabled';
export const CALENDAR_HORIZON_DAYS = 90;

export interface VaultsDataCtx {
  network: VaultsNetwork | null;
  snap: VaultsSnapshot | null;
  readingSha: string | null;
  daily: DailyIndexEntry[];
  readDaily: (date: string) => string | null;
  /** Optional: detached signature bytes for a daily file, when one has been published. */
  readDailySig?: (date: string) => string | null;
  nowIso: string;
}

/** Meta block on every vault API response and MCP tool result. */
export function vaultsMeta(c: VaultsDataCtx) {
  const test = isTestNetwork(c.network);
  return {
    chain: 'xrpl', methodology: VAULTS_METHOD_VERSION, readingSha256: c.readingSha, network: c.network, testNetwork: test,
    ...(test ? { networkLabel: `Test network data (XRPL ${c.network}). Not mainnet data, and test assets have no market value.` } : {}),
    updatedAt: c.snap?.updatedAt ?? null, ledgerIndex: c.snap?.ledgerIndex ?? null, complete: c.snap?.complete ?? false,
    disclaimer: VAULTS_DISCLAIMER,
    ...licenceMeta(),
  };
}

const up = (v: unknown) => (typeof v === 'string' ? v.trim().toUpperCase() : '');

export function loansPayload(c: VaultsDataCtx, brokerId?: string | null, status?: string | null) {
  const b = up(brokerId);
  const st = typeof status === 'string' ? status.trim().toLowerCase() : '';
  const loans = (c.snap?.loans ?? []).filter(l => (!b || l.brokerId === b) && (!st || statusSlug(l.status) === st));
  return { ...vaultsMeta(c), schema: 'rwa.xyz-aligned loan fields; mapping at ' + VAULTS_METHOD_PATH + '#api', loans: loans.map(l => rwaLoan(l, c.network!)) };
}

export function calendarPayload(c: VaultsDataCtx, horizonDays = CALENDAR_HORIZON_DAYS) {
  const days = Math.max(1, Math.min(CALENDAR_HORIZON_DAYS, Math.floor(Number(horizonDays) || CALENDAR_HORIZON_DAYS)));
  const now = c.nowIso;
  const until = new Date(Date.parse(now) + days * 86400_000).toISOString();
  const loans = c.snap?.loans ?? [];
  return {
    ...vaultsMeta(c), generatedAt: now, horizonDays: days,
    note: 'Scheduled from NextPaymentDueDate + PaymentInterval × n while payments remain. Not a prediction that payments will be made.',
    buckets: paymentCalendar(loans, now),
    payments: loans.flatMap(l => scheduledPayments(l, until, 24, now)).sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 5000),
  };
}

export function overviewPayload(c: VaultsDataCtx) {
  const s = c.snap;
  return { ...vaultsMeta(c), amendments: s?.amendments ?? [], vaults: s?.vaults ?? [], brokers: s?.brokers ?? [], loans: s?.loans ?? [], events: s?.events.slice(0, 200) ?? [] };
}

export function vaultPayload(c: VaultsDataCtx, id: string) {
  const v = c.snap?.vaults.find(x => x.id === up(id));
  if (!v) return null;
  const brokers = c.snap!.brokers.filter(b => b.vaultId === v.id);
  const loans = c.snap!.loans.filter(l => brokers.some(b => b.id === l.brokerId));
  return { ...vaultsMeta(c), vault: v, brokers, loans, loansRwa: loans.map(l => rwaLoan(l, c.network!)) };
}

export function brokerPayload(c: VaultsDataCtx, id: string) {
  const b = c.snap?.brokers.find(x => x.id === up(id));
  if (!b) return null;
  const loans = c.snap!.loans.filter(l => l.brokerId === b.id);
  return { ...vaultsMeta(c), broker: b, loans, loansRwa: loans.map(l => rwaLoan(l, c.network!)), events: c.snap!.events.filter(e => e.brokerId === b.id) };
}

export function snapshotUrl(siteUrl: string, date: string) {
  return `${siteUrl}/vaults/snapshots/${date}.json`;
}

export function snapshotsListPayload(c: VaultsDataCtx, siteUrl: string) {
  return {
    ...vaultsMeta(c),
    note: 'One canonical JSON file per UTC day from a complete reading, never rewritten. sha256 is over the exact bytes served; prevSha256 links each file to the day before.',
    snapshots: [...c.daily].reverse().map(e => {
      const url = snapshotUrl(siteUrl, e.date);
      const signed = !!c.readDailySig?.(e.date);
      return { ...e, url, ...(signed ? { signatureUrl: url + '.sig' } : {}) };
    }),
  };
}

export function snapshotPayload(c: VaultsDataCtx, siteUrl: string, date: string) {
  if (!DATE_RE.test(date)) return null;
  const entry = c.daily.find(e => e.date === date);
  const text = entry ? c.readDaily(date) : null;
  if (!entry || text == null) return null;
  return { ...vaultsMeta(c), date, url: snapshotUrl(siteUrl, date), sha256: entry.sha256, prevSha256: entry.prevSha256, snapshot: JSON.parse(text) as unknown };
}

/** Citation strings for one daily snapshot: the memo's full and short attribution, plus BibTeX. A request, not a licence condition. */
export function citeSnapshot(siteUrl: string, e: Pick<DailyIndexEntry, 'date' | 'sha256'>) {
  const url = snapshotUrl(siteUrl, e.date);
  const key = `reservewatch_vaults_${e.date.replace(/-/g, '')}`;
  const a = attribution(e.date, e.sha256);
  return {
    url,
    text: a.full,
    short: a.short,
    request: 'Citing the permalink and SHA-256 is a request that helps others verify the exact file. It is not an extra licence condition.',
    bibtex: `@misc{${key},\n  author = {{ReserveWatch}},\n  title = {XRPL lending vault reserve readings, daily snapshot ${e.date}},\n  year = {${e.date.slice(0, 4)}},\n  howpublished = {\\url{${url}}},\n  note = {Method ${VAULTS_METHOD_VERSION}. SHA-256 ${e.sha256}. CC BY 4.0, https://creativecommons.org/licenses/by/4.0/}\n}`,
  };
}
