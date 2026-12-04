// /vaults pages: on-chain reserve health for XRPL lending vaults (XLS-65 / XLS-66).
// Same voice and card structure as the token pages: Market, Controls, Identity, Readings.
// Facts only. No grades, no scores, no safe/unsafe words, no recommendations.
import type { AmendmentStatus, ObjectHistory, VaultsSnapshot } from './read.js';
import { explorerAccount, explorerTx, isTestNetwork } from './read.js';
import type { DailyIndexEntry } from './snapshots.js';
import { citeSnapshot } from './tools.js';
import { CC_BY_URL, NOTICE_PATH, VAULT_DATA_WORDS } from './licence.js';
import { howToVerifySnapshotsHtml } from '../signing.js';
import { CORRECTIONS, METHOD_CHANGELOG, NEUTRALITY, QUALITY_GATE, RWA_MAPPING, VAULTS_METHOD_PATH, VAULTS_METHOD_VERSION } from './method.js';
import { paymentCalendar, scheduledPayments, statusSlug, totalsByAsset, usdEquivalent, type AssetRef, type SettingsChange, type AssetTotal, type BrokerReading, type CreditEvent, type LoanReading, type LoanStatus, type SeriesPoint, type VaultReading, type VaultsNetwork } from './parse.js';
import type { Locale } from '../i18n/locales.js';
import { fill, formatCount, ui } from '../i18n/ui.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const VAULTS_PATH = '/vaults';
/** Chain-scoped URLs. XRPL is the default tab at /vaults; detail pages always carry the chain. */
export const chainPath = (chain: string) => (chain === 'xrpl' ? VAULTS_PATH : `${VAULTS_PATH}/${chain}`);
export const vaultPath = (id: string, chain = 'xrpl') => `/vaults/${chain}/${id}`;
export const brokerPath = (id: string, chain = 'xrpl') => `/vaults/${chain}/broker/${id}`;
export const shortId = (id: string) => id.slice(0, 8);
export const NOT_ADVICE = 'Informational only, not investment advice.';
export const LEDGER_FACT = 'This is a ledger fact, not a default prediction or a safety rating.';
/** XLS-66 loans are uncollateralized on-ledger. Stated wherever cover or loans are described. */
export const NO_COLLATERAL = 'First-loss cover is held by the broker; loans carry no on-ledger collateral.';
export const OVERVIEW_TITLE = 'XRPL lending vault reserves · ReserveWatch';
export const OVERVIEW_H1 = 'On-chain reserve health for XRPL lending vaults.';
export const OVERVIEW_DESCRIPTION = 'XRPL lending vault reserves: assets in vault vs lent out, first-loss cover vs minimum, debt limits, phases, and impaired or defaulted loans.';
const NET_LABEL: Record<VaultsNetwork, string> = { mainnet: 'XRPL mainnet', testnet: 'XRPL Testnet', devnet: 'XRPL Devnet' };

/** Short asset code for titles. */
/** Display name: IOUs with the same code from different issuers are different assets. */
export const assetName = (a: AssetRef) => (a.kind === 'iou' && a.issuer ? `${a.code} · ${a.issuer.slice(0, 6)}…` : a.code);
const titleCode = (a: AssetRef) => (a.code.length > 10 ? a.code.slice(0, 9) + '…' : a.code);

export interface VaultsCtx {
  network: VaultsNetwork;
  snap: VaultsSnapshot | null;
  /** USD per unit, only where a mainnet price source exists. Test networks always return null. */
  priceUsd: (a: AssetRef) => { usd: number; source: string } | null;
  /** Existing ReserveWatch token page for an asset, when there is one. */
  tokenLink: (a: AssetRef) => { href: string; name: string } | null;
  lastError: string | null;
  /** Chain tab row (already rendered). */
  tabs?: string;
  /** Render time, for data age. Defaults to now. */
  nowIso?: string;
  /** Deterministic SHA-256 of the current reading. */
  readingSha?: string | null;
  /** Published daily snapshots, oldest first. */
  daily?: DailyIndexEntry[];
}

/** Age of a reading in plain words. */
export function dataAge(iso: string | null | undefined, nowIso?: string): string {
  if (!iso) return 'age not measured';
  const s = Math.max(0, Math.round((Date.parse(nowIso ?? new Date().toISOString()) - Date.parse(iso)) / 1000));
  if (s < 60) return 'under 1 min old';
  if (s < 3600) return `${Math.round(s / 60)} min old`;
  if (s < 172800) return `${Math.round(s / 3600)} h old`;
  return `${Math.round(s / 86400)} d old`;
}
/** Provenance line: validated ledger index, read time, data age. Shown on every block. */
export function prov(ctx: VaultsCtx): string {
  const s = ctx.snap;
  if (!s) return '';
  return `<p class="vprov" title="Read ${esc(etTime(s.updatedAt))} from ${esc(NET_LABEL[ctx.network])}">Ledger ${esc(s.ledgerIndex ?? '—')} · ${esc(dataAge(s.updatedAt, ctx.nowIso))}</p>`;
}
const histProv = (fetchedAt: string, ctx: VaultsCtx) => `<p class="vprov" title="${esc(etTime(fetchedAt))}">From account_tx history · ${esc(dataAge(fetchedAt, ctx.nowIso))}</p>`;

// ---------- formatting ----------
export function fmtAmt(n: number | null | undefined, a?: AssetRef): string {
  if (n == null || !Number.isFinite(n)) return 'Not measured';
  const abs = Math.abs(n);
  const d = abs >= 1000 ? 0 : abs >= 1 ? 2 : 6;
  return n.toLocaleString('en-US', { maximumFractionDigits: d }) + (a ? ` ${a.code.length > 12 ? a.code.slice(0, 11) + '…' : a.code}` : '');
}
const pct = (n: number | null | undefined, d = 1) => (n == null || !Number.isFinite(n) ? 'Not measured' : `${n.toLocaleString('en-US', { maximumFractionDigits: d })}%`);
const usd0 = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
export const etTime = (iso: string | null | undefined) => {
  if (!iso) return 'Not measured';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }) + ' ET';
};
const width = (n: number | null) => (n == null || !Number.isFinite(n) ? 0 : Math.max(0, Math.min(100, n)));
const dur = (s: number | null) => {
  if (s == null) return 'Not measured';
  if (s % 86400 === 0) return `${s / 86400} d`;
  if (s % 3600 === 0) return `${s / 3600} h`;
  if (s >= 120) return `${Math.round(s / 60)} min`;
  return `${s} s`;
};

// ---------- small components ----------
export const STATUS_TITLE: Record<LoanStatus, string> = {
  'Active': 'Ledger state: the next payment is not past due at the reading time.',
  'Late, in grace': 'Ledger state: the next payment due date has passed and the grace period has not ended. The broker may impair the loan but may not default it yet.',
  'Past grace': 'Ledger state: the due date plus grace period has passed and the loan is not marked impaired or defaulted.',
  'Impaired': 'Ledger state: the broker marked the loan impaired (LoanManage tfLoanImpair). The vault records a paper loss.',
  'Defaulted': 'Ledger state: the broker marked the loan defaulted (LoanManage tfLoanDefault) after the due date plus grace period.',
  'Repaid': 'Ledger state: no payments remain.',
};
export const statusChip = (st: LoanStatus) => `<span class="chip st-${statusSlug(st)}" title="${esc(STATUS_TITLE[st] + ' ' + LEDGER_FACT)}">${esc(st)}</span>`;
const phaseChip = (v: VaultReading) => v.phase === 'No phase'
  ? `<span class="chip st-phase" title="Open-ended vault: no Subscription, Investment, or Redemption phases.">Open-ended</span>`
  : `<span class="chip st-phase" title="Closed-ended vault phase from SubscriptionDate and RedemptionDate (XLS-65.4.4).">${esc(v.phase)}</span>`;
const eventChip = (k: CreditEvent['kind']) => {
  const cls = k === 'Defaulted' ? 'st-defaulted' : k === 'Impaired' ? 'st-impaired' : k === 'Loan repaid' ? 'st-repaid' : 'st-active';
  return `<span class="chip ${cls}">${esc(k)}</span>`;
};
const bar = (n: number | null, label: string, cls = '') => n == null
  ? `<span class="muted">Not measured</span>`
  : `<div class="meter vbar${cls}" role="img" aria-label="${esc(label)}" title="${esc(label)}"><span style="width:${width(n)}%"></span></div>`;

/** Cover vs required minimum on a 0–200 % scale with a tick at 100 % (the on-ledger minimum). */
export function coverGauge(b: BrokerReading): string {
  if (b.coverRequired == null || b.coverRequired <= 0) {
    return `<p class="vnum">Cover ${esc(fmtAmt(b.coverAvailable, b.asset))}</p><p class="meter-cap">${b.coverRateMinimumPct ? 'No debt outstanding, so no minimum applies right now.' : 'No minimum cover rate set on this broker.'}</p>`;
  }
  const r = b.coverVsMinimumPct ?? 0;
  const label = `First-loss cover ${fmtAmt(b.coverAvailable, b.asset)} vs on-ledger minimum ${fmtAmt(b.coverRequired, b.asset)} (${pct(r, 0)} of minimum). ${LEDGER_FACT}`;
  return `<div class="gauge" role="img" aria-label="${esc(label)}" title="${esc(label)}"><span style="width:${width(r / 2)}%"></span><i style="left:50%"></i></div><p class="meter-cap">${esc(pct(r, 0))} of minimum · tick = minimum</p>`;
}

function amendmentChips(list: AmendmentStatus[], network: VaultsNetwork): string {
  return list.map(a => {
    const state = a.enabled === true ? 'Enabled' : a.enabled === false ? (network === 'mainnet' ? 'Not yet active on mainnet' : 'Not enabled') : 'Not measured';
    const cls = a.enabled === true ? 'st-active' : 'st-gap';
    const tip = a.enabled === false && a.majorityAt ? `Majority since ${etTime(a.majorityAt)}. Activation needs 80% support for 14 days.` : `Read with the feature method on ${NET_LABEL[network]}.`;
    return `<span class="chip ${cls}" title="${esc(tip)}">${esc(a.name)}: ${esc(state)}</span>`;
  }).join('');
}

export function previewBanner(network: VaultsNetwork): string {
  if (!isTestNetwork(network)) return '';
  return `<div class="alert-banner caution" role="note"><p><span class="banner-k">Test network preview</span> These readings come from ${esc(NET_LABEL[network])}, not mainnet. Test assets have no market value. This page is not indexed.</p></div>`;
}
export const notAdvice = () => `<p class="notice vnotice"><b>${esc(NOT_ADVICE)}</b> Ledger readings, not an audit, not a safety rating. <a href="${VAULTS_METHOD_PATH}">Method ${esc(VAULTS_METHOD_VERSION.replace('lending-', ''))}</a> · <a href="${VAULTS_METHOD_PATH}#neutrality">Neutrality policy</a> · <a href="/disclaimer">Disclaimer</a></p>`;

function assetCell(a: AssetRef, ctx: VaultsCtx): string {
  const t = ctx.tokenLink(a);
  const issuer = a.issuer ? ` <a class="muted" href="${esc(explorerAccount(ctx.network, a.issuer))}" target="_blank" rel="noopener" title="Issuer ${esc(a.issuer)}">${esc(a.issuer.slice(0, 6))}…</a>` : '';
  return t ? `<a href="${esc(t.href)}" title="ReserveWatch reading for ${esc(t.name)}">${esc(a.code)}</a>${issuer}` : `${esc(a.code)}${issuer}`;
}
const txLink = (n: VaultsNetwork, hash: string | null, text = 'tx') => (hash ? `<a href="${esc(explorerTx(n, hash))}" target="_blank" rel="noopener" title="${esc(hash)}">${esc(text)}</a>` : '—');
const acctLink = (n: VaultsNetwork, a: string) => `<a href="${esc(explorerAccount(n, a))}" target="_blank" rel="noopener"><code>${esc(a)}</code></a>`;

// ---------- derived ----------
export interface LoanCounts { active: number; late: number; pastgrace: number; impaired: number; defaulted: number; repaid: number }
export function loanCounts(loans: LoanReading[]): LoanCounts {
  const c: LoanCounts = { active: 0, late: 0, pastgrace: 0, impaired: 0, defaulted: 0, repaid: 0 };
  for (const l of loans) c[statusSlug(l.status)]++;
  return c;
}
const COUNT_LABEL: Record<keyof LoanCounts, [string, LoanStatus]> = { active: ['active', 'Active'], late: ['late, in grace', 'Late, in grace'], pastgrace: ['past grace', 'Past grace'], impaired: ['impaired', 'Impaired'], defaulted: ['defaulted', 'Defaulted'], repaid: ['repaid', 'Repaid'] };
const countChips = (c: LoanCounts) => (['active', 'late', 'pastgrace', 'impaired', 'defaulted'] as const)
  .filter(k => c[k] > 0).map(k => `<span class="chip st-${k}" title="${esc(STATUS_TITLE[COUNT_LABEL[k][1]])}">${c[k]} ${COUNT_LABEL[k][0]}</span>`).join('') || '<span class="muted">No open loans</span>';

export function recentCreditEvents(events: CreditEvent[], days: number, now = Date.now()): CreditEvent[] {
  const since = now - days * 86400_000;
  return events.filter(e => (e.kind === 'Impaired' || e.kind === 'Defaulted') && e.at && Date.parse(e.at) >= since);
}

// ---------- SVG line chart ----------
/** Two-line step chart. Fewer than two points shows "History building". No invented points. */
export function lineChart(points: SeriesPoint[], labels: [string, string], unit: string, nowIso: string): string {
  const pts = points.filter(p => p.a != null || p.b != null);
  if (pts.length < 2) return `<p class="muted">History building${pts.length === 1 ? ` · one reading on ${esc(etTime(pts[0].at))}` : ''}</p>`;
  const W = 640, H = 180, L = 8, R = 8, T = 10, B = 22;
  const t0 = Date.parse(pts[0].at), tLast = Date.parse(pts[pts.length - 1].at);
  // When nothing changed for a long time, end the axis shortly after the last change instead of squashing the history.
  const idle = Date.parse(nowIso) - tLast > (tLast - t0) * 0.5;
  const t1 = idle ? tLast + Math.max((tLast - t0) * 0.08, 1000) : Math.max(Date.parse(nowIso), tLast);
  const span = t1 - t0 || 1;
  const vals = pts.flatMap(p => [p.a, p.b]).filter((v): v is number => v != null);
  const max = Math.max(...vals, 0) || 1;
  const x = (iso: string) => L + ((Date.parse(iso) - t0) / span) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const step = (k: 'a' | 'b') => {
    let d = '';
    let prev: number | null = null;
    for (const p of pts) {
      const v = p[k];
      if (v == null) continue;
      const px = x(p.at).toFixed(1);
      d += prev == null ? `M${px},${y(v).toFixed(1)}` : `H${px}V${y(v).toFixed(1)}`;
      prev = v;
    }
    if (prev != null) d += `H${(W - R).toFixed(1)}`;
    return d;
  };
  const caption = `${labels[0]} and ${labels[1]} after each transaction, ${etTime(pts[0].at)} to ${etTime(idle ? pts[pts.length - 1].at : nowIso)}${idle ? ', unchanged since' : ''}. Peak ${fmtAmt(max)} ${unit}.`;
  return `<figure class="vchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(caption)}">
<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" class="axis"></line>
<path d="${step('a')}" class="la"></path><path d="${step('b')}" class="lb"></path>
<text x="${L}" y="${H - 6}">${esc(etTime(pts[0].at).replace(/,? \d+:\d+ [AP]M ET$/, ''))}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${idle ? esc('last change ' + etTime(pts[pts.length - 1].at)) : 'now'}</text><text x="${W - R}" y="${T + 10}" text-anchor="end">${esc(fmtAmt(max))}</text>
</svg><figcaption><span class="key ka"></span>${esc(labels[0])} <span class="key kb"></span>${esc(labels[1])} <span class="muted">· ${esc(unit)} · from transaction metadata${idle ? ` · unchanged since ${esc(etTime(pts[pts.length - 1].at))}` : ''}</span></figcaption></figure>`;
}

// ---------- timeline ----------
function timeline(events: CreditEvent[], ctx: VaultsCtx, limit = 30): string {
  if (!events.length) return '<p class="muted">No impaired, defaulted, created, or repaid loan events found in the history read.</p>';
  return `<ol class="vtimeline">${events.slice(0, limit).map(e => `<li>${eventChip(e.kind)} <time datetime="${esc(e.at ?? '')}">${esc(etTime(e.at))}</time> · ${e.loanId ? `loan <code>${esc(shortId(e.loanId))}</code>` : 'loan'}${e.brokerId ? ` · <a href="${esc(brokerPath(e.brokerId))}">broker ${esc(shortId(e.brokerId))}</a>` : ''}${e.vaultId ? ` · <a href="${esc(vaultPath(e.vaultId))}">vault ${esc(shortId(e.vaultId))}</a>` : ''} · ${txLink(ctx.network, e.tx, 'source tx')}</li>`).join('')}</ol>`;
}

// ---------- Q&A ----------
export const VAULT_FAQ: { q: string; a: string; cite: string }[] = [
  { q: 'What is an XRPL lending vault?', a: 'A Single Asset Vault (XLS-65) pools one asset, such as XRP, RLUSD, or an MPT, and issues share tokens to depositors. Under the Lending Protocol (XLS-66), a loan broker lends from the vault. ReserveWatch reads how much of the asset is still in the vault and how much is lent out.', cite: 'https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html' },
  { q: 'What is a loan broker on the XRP Ledger?', a: 'A LoanBroker ledger entry sits on one vault and originates fixed-term loans from it. It sets a debt limit (DebtMaximum, 0 means no limit), a management fee, and first-loss cover rates. Loans are uncollateralized on-ledger; underwriting happens off-ledger.', cite: 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html' },
  { q: 'Are XRPL lending vault loans collateralized?', a: 'No. Loans under XLS-66 carry no on-ledger collateral; the borrower posts nothing on the ledger and underwriting happens off-ledger. First-loss cover is capital held by the loan broker (in the broker\'s pseudo-account) and is used, up to a limit, before depositors absorb a default.', cite: 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html' },
  { q: 'What does late within the grace period mean?', a: 'Each loan has a next payment due date and a grace period. Once the due date passes, ReserveWatch shows the loan as Late, in grace. The broker may impair a loan once a payment is overdue, but may mark a default only after the due date plus the grace period. Late is a ledger fact, not a default prediction.', cite: 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html' },
  { q: 'What does first-loss cover mean?', a: 'First-loss cover is capital the broker deposits (CoverAvailable). The on-ledger minimum is DebtTotal × CoverRateMinimum. On a default, up to the minimum × CoverRateLiquidation is used before depositors absorb the rest. Cover above the minimum is a ledger fact, not a safety rating.', cite: 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html' },
  { q: 'What does impaired mean on XRPL?', a: 'A broker can mark a loan impaired with LoanManage (tfLoanImpair) once a payment is overdue. The vault then records a paper loss (LossUnrealized). A loan can be unimpaired later. Defaulted (tfLoanDefault) is allowed only after the due date plus the grace period.', cite: 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html' },
  { q: 'What is vault utilization?', a: 'Utilization here is the share of a vault\'s total assets that is not held liquid in the vault: (AssetsTotal − AssetsAvailable) ÷ AssetsTotal. It describes how much is lent out or committed. It is not a measure of quality.', cite: 'https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html' },
  { q: 'What are vault phases?', a: 'Closed-ended vaults (LendingProtocolV1_1) move through Subscription (deposits open), Investment (no deposits or withdrawals), and Redemption (withdrawals open) at fixed on-ledger dates. Open-ended vaults have no phases.', cite: 'https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html' },
];
function faqFold(): string {
  return `<details class="fold vfaq"><summary>Questions: vaults, brokers, cover, impaired loans</summary><div class="fold-body">${VAULT_FAQ.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)} <a href="${esc(f.cite)}" target="_blank" rel="noopener">Spec</a></p>`).join('')}</div></details>`;
}

// ---------- Overview ----------
function statCard(k: string, inner: string, tip: string): string {
  return `<div class="vstat" title="${esc(tip)}"><h3>${esc(k)}</h3>${inner}</div>`;
}
function perAssetLines(rows: AssetTotal[], pick: (r: AssetTotal) => number, max = 3): string {
  if (!rows.length) return '<p class="vbig">Not yet active</p>';
  const shown = rows.slice(0, max).map(r => `<p class="vline"><b>${esc(fmtAmt(pick(r)))}</b> ${esc(assetName(r.asset))}</p>`).join('');
  return shown + (rows.length > max ? `<p class="meter-cap">+ ${rows.length - max} more assets, each shown separately below</p>` : '');
}
function usdLine(rows: AssetTotal[], ctx: VaultsCtx, pick: (r: AssetTotal) => number): string {
  if (!rows.length) return '';
  const u = usdEquivalent(rows, a => ctx.priceUsd(a)?.usd ?? null, pick);
  return u.usd != null
    ? `<p class="meter-cap">USD-equivalent ${esc(usd0(u.usd))} (${esc([...new Set(rows.map(r => ctx.priceUsd(r.asset)?.source ?? ''))].join('; '))})</p>`
    : `<p class="meter-cap">USD-equivalent: Not measured (${u.unpriced.length} asset${u.unpriced.length === 1 ? '' : 's'} without a price source). Assets are not added together.</p>`;
}

const SORT_JS = `(function(){document.querySelectorAll('table.vsort').forEach(function(t){t.querySelectorAll('th[data-k]').forEach(function(th,i){var b=document.createElement('button');b.type='button';b.textContent=th.textContent;b.title='Sort';th.textContent='';th.appendChild(b);var dir=1;b.addEventListener('click',function(){var col=th.cellIndex;var rows=[].slice.call(t.tBodies[0].rows);var num=th.getAttribute('data-k')==='n';rows.sort(function(x,y){var a=x.cells[col].getAttribute('data-v')||x.cells[col].textContent;var c=y.cells[col].getAttribute('data-v')||y.cells[col].textContent;if(num){a=parseFloat(a);c=parseFloat(c);a=isNaN(a)?-1:a;c=isNaN(c)?-1:c;return (a-c)*dir;}return a.localeCompare(c)*dir;});dir=-dir;rows.forEach(function(r){t.tBodies[0].appendChild(r);});});});});})();`;

/** Chain tabs in the same style as the token view's ledger tabs. Planned chains appear only when asked. */
export function chainTabs(active: string, chains: { chain: string; label: string }[]): string {
  return `<nav class="ledger-tabs" aria-label="Chains">${chains.map(c => `<a class="ledger-tab" href="${esc(chainPath(c.chain))}"${c.chain === active ? ' aria-current="page"' : ''}><span class="ledger-dot"></span>${esc(c.label)}</a>`).join('')}</nav>`;
}

/** A chain without an adapter yet: no tables, no totals, noindex. */
export function plannedChainPage(chain: { chain: string; label: string; note: string }, tabs: string): Rendered {
  return {
    title: `${chain.label} lending vaults: not measured yet · ReserveWatch`.slice(0, 60),
    description: `ReserveWatch does not read ${chain.label} lending vaults yet. XRPL lending vault reserves are live.`,
    path: chainPath(chain.chain), noindex: true, jsonLd: [],
    body: `${VAULTS_CSS}<p class="crumb"><a href="${VAULTS_PATH}">Vault reserves</a></p><h1>${esc(chain.label)} lending vaults</h1>${tabs}${notAdvice()}<div class="card"><p class="vbig">Not measured yet</p><p class="muted">${esc(chain.note)} No readings are published for this chain, so nothing is shown here, not even zero.</p></div>`,
  };
}

export interface Rendered { title: string; description: string; path: string; body: string; jsonLd: object[]; noindex: boolean }

// ---------- Overview: filters, groups, pagination ----------
export type StatusFilter = 'all' | 'late' | 'impaired' | 'defaulted' | 'credit' | 'noloans';
export const STATUS_FILTERS: [StatusFilter, string][] = [
  ['all', 'Any loan status'], ['late', 'Has late loans (in or past grace)'], ['impaired', 'Has impaired loans'], ['defaulted', 'Has defaulted loans'], ['credit', 'Has impaired or defaulted loans'], ['noloans', 'No loans'],
];
export interface OverviewQuery { asset: string | null; status: StatusFilter; limit: number; blimit: number }
export const PAGE_ROWS = 25;
export const GROUP_ROWS = 10;
export const GROUPS_SHOWN = 12;
export const GROUPS_OPEN = 3;
/** Caps that keep the page light as counts grow; the full list is always in the JSON API. */
export const ASSET_OPTIONS = 60;
const ASSET_FOLD_ROWS = 100;
const MORE_ASSET_LINKS = 60;
const MAX_ROWS = 500;

/** Parse ?asset=&status=&limit=&blimit= safely. Unknown values fall back to defaults. */
export function parseOverviewQuery(q: Record<string, unknown>): OverviewQuery {
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const n = (v: unknown) => { const x = parseInt(str(v), 10); return Number.isFinite(x) && x > 0 ? Math.min(MAX_ROWS, Math.ceil(x / PAGE_ROWS) * PAGE_ROWS) : PAGE_ROWS; };
  const status = STATUS_FILTERS.some(f => f[0] === str(q.status)) ? (str(q.status) as StatusFilter) : 'all';
  const asset = str(q.asset).slice(0, 200) || null;
  return { asset, status, limit: n(q.limit), blimit: n(q.blimit) };
}
const isDefaultQuery = (q: OverviewQuery) => !q.asset && q.status === 'all' && q.limit === PAGE_ROWS && q.blimit === PAGE_ROWS;
function queryHref(q: OverviewQuery, patch: Partial<OverviewQuery>, hash = ''): string {
  const m = { ...q, ...patch };
  const p = new URLSearchParams();
  if (m.asset) p.set('asset', m.asset);
  if (m.status !== 'all') p.set('status', m.status);
  if (m.limit !== PAGE_ROWS) p.set('limit', String(m.limit));
  if (m.blimit !== PAGE_ROWS) p.set('blimit', String(m.blimit));
  const qs = p.toString();
  return `${VAULTS_PATH}${qs ? '?' + qs : ''}${hash}`;
}
function matchesStatus(c: LoanCounts, total: number, f: StatusFilter): boolean {
  switch (f) {
    case 'late': return c.late + c.pastgrace > 0;
    case 'impaired': return c.impaired > 0;
    case 'defaulted': return c.defaulted > 0;
    case 'credit': return c.impaired + c.defaulted > 0;
    case 'noloans': return total === 0;
    default: return true;
  }
}
const FILTER_JS = `(function(){var f=document.getElementById('vfilter');if(!f)return;f.querySelectorAll('select').forEach(function(s){s.addEventListener('change',function(){f.submit();});});var b=f.querySelector('button');if(b)b.style.display='none';})();`;

export function overviewPage(ctx: VaultsCtx, ld: { dataset: object; faq: object; crumbs: object }, query: OverviewQuery = { asset: null, status: 'all', limit: PAGE_ROWS, blimit: PAGE_ROWS }): Rendered {
  const s = ctx.snap;
  const net = ctx.network;
  const filtered = !isDefaultQuery(query);
  const head = `${previewBanner(net)}<div class="mast"><h1>${esc(OVERVIEW_H1)}</h1>
<p class="lede">Assets still in each vault vs lent out, first-loss cover vs the on-ledger minimum, upcoming payments, and loan status readings. ${esc(NO_COLLATERAL)}</p>
${ctx.tabs ?? ''}${notAdvice()}</div>`;
  if (!s) {
    return { title: OVERVIEW_TITLE, description: OVERVIEW_DESCRIPTION, path: VAULTS_PATH, noindex: isTestNetwork(net) || filtered, jsonLd: [ld.crumbs, ld.faq],
      body: `${VAULTS_CSS}${head}<div class="card">${ctx.lastError ? `Reading failed: ${esc(ctx.lastError)}` : `Reading ${esc(NET_LABEL[net])} for the first time… refresh in a minute.`}</div>${faqFold()}` };
  }
  const P = prov(ctx);
  const brokersOf = new Map<string, BrokerReading[]>();
  for (const b of s.brokers) brokersOf.set(b.vaultId, [...(brokersOf.get(b.vaultId) ?? []), b]);
  const loansOf = new Map<string, LoanReading[]>();
  for (const l of s.loans) loansOf.set(l.brokerId, [...(loansOf.get(l.brokerId) ?? []), l]);
  const loansOfVaultList = new Map<string, LoanReading[]>();
  for (const b of s.brokers) loansOfVaultList.set(b.vaultId, [...(loansOfVaultList.get(b.vaultId) ?? []), ...(loansOf.get(b.id) ?? [])]);
  const loansOfVault = new Map<string, number>([...loansOfVaultList].map(([k, v]) => [k, v.length] as const));
  const vaultCounts = new Map<string, LoanCounts>(s.vaults.map(v => [v.id, loanCounts(loansOfVaultList.get(v.id) ?? [])] as const));
  const totals = totalsByAsset(s.vaults);
  const counts = loanCounts(s.loans);
  const recent = recentCreditEvents(s.events, 30, Date.parse(s.updatedAt));
  const imp30 = recent.filter(e => e.kind === 'Impaired').length;
  const def30 = recent.filter(e => e.kind === 'Defaulted').length;
  const sav = s.amendments.find(a => a.name === 'SingleAssetVault');
  const inactive = sav?.enabled === false;

  const stats = `<div class="vstats">
${statCard('Assets in vaults', perAssetLines(totals, r => r.assetsTotal) + usdLine(totals, ctx, r => r.assetsTotal) + P, 'Sum of AssetsTotal per asset. Unlike assets are never added together.')}
${statCard('Lent out', perAssetLines(totals, r => r.deployed) + usdLine(totals, ctx, r => r.deployed) + P, 'AssetsTotal − AssetsAvailable per asset: value not held liquid in the vault.')}
${statCard('Vaults · brokers · loans', `<p class="vbig">${s.vaults.length.toLocaleString('en-US')} · ${s.brokers.length.toLocaleString('en-US')} · ${s.loans.length.toLocaleString('en-US')}</p><div class="facts">${countChips(counts)}</div>${P}`, 'Vault, LoanBroker and Loan ledger entries read at the ledger shown.')}
${statCard('Impaired · defaulted, last 30 days', `<p class="vbig">${imp30} · ${def30}</p><p class="meter-cap">From LoanManage transactions read. ${esc(LEDGER_FACT)}</p>${P}`, 'Counts of LoanManage impair and default transactions found in the history read.')}
</div>`;

  const assetRow = (r: AssetTotal) => `<tr id="asset-${esc(r.asset.code.replace(/[^A-Za-z0-9]/g, ''))}"><td>${assetCell(r.asset, ctx)}</td><td data-v="${r.vaults}"><a href="${esc(queryHref(query, { asset: r.asset.key, limit: PAGE_ROWS }, '#vaults'))}" title="Show these vaults">${r.vaults}</a></td><td data-v="${r.assetsTotal}">${esc(fmtAmt(r.assetsTotal))}</td><td data-v="${r.available}">${esc(fmtAmt(r.available))}</td><td data-v="${r.deployed}">${esc(fmtAmt(r.deployed))}</td><td data-v="${r.assetsTotal ? (r.deployed / r.assetsTotal) * 100 : -1}">${r.assetsTotal ? `${bar((r.deployed / r.assetsTotal) * 100, `${pct((r.deployed / r.assetsTotal) * 100)} lent out`)}<span class="meter-cap">${esc(pct((r.deployed / r.assetsTotal) * 100, 0))}</span>` : '<span class="muted">Empty</span>'}</td></tr>`;
  const ASSET_ROWS = 12;
  const assetRows = totals.slice(0, ASSET_ROWS).map(assetRow).join('');
  const foldRows = totals.slice(ASSET_ROWS, ASSET_ROWS + ASSET_FOLD_ROWS);
  const assetRest = totals.length > ASSET_ROWS ? `<details class="fold"><summary>${totals.length > ASSET_ROWS + ASSET_FOLD_ROWS ? `Next ${foldRows.length} of ${totals.length.toLocaleString('en-US')} assets` : `All ${totals.length} assets`}</summary><div class="fold-body"><div class="table-wrap"><table class="vsort"><tbody>${foldRows.map(assetRow).join('')}</tbody></table></div>${totals.length > ASSET_ROWS + ASSET_FOLD_ROWS ? `<p class="meter-cap">Every asset is in <a href="/api/vaults">/api/vaults</a>.</p>` : ''}</div></details>` : '';

  // Vault rows
  const vaultRow = (v: VaultReading) => {
    const bs = brokersOf.get(v.id) ?? [];
    const one = bs.length === 1 ? bs[0] : null;
    const debtLimit = one ? (one.debtMaximum == null ? 'No limit' : fmtAmt(one.debtMaximum)) : bs.length ? `${bs.length} brokers` : '—';
    const dates = v.kind === 'closed-ended' ? `<span class="meter-cap">Sub. ends ${esc(etTime(v.subscriptionDate).replace(/,? \d+:\d+ [AP]M ET$/, ''))} · Redemption ${esc(etTime(v.redemptionDate).replace(/,? \d+:\d+ [AP]M ET$/, ''))}</span>` : '';
    const c = vaultCounts.get(v.id)!;
    return `<tr><td><a href="${esc(vaultPath(v.id))}"><code>${esc(shortId(v.id))}</code></a></td><td data-v="${v.assetsTotal ?? ''}">${esc(fmtAmt(v.assetsTotal))}</td><td data-v="${v.assetsAvailable ?? ''}">${esc(fmtAmt(v.assetsAvailable))}</td><td data-v="${v.utilizationPct ?? -1}">${v.utilizationPct == null ? '<span class="muted">Empty</span>' : `${bar(v.utilizationPct, `${pct(v.utilizationPct)} lent out`)}<span class="meter-cap">${esc(pct(v.utilizationPct, 0))}</span>`}</td><td data-v="${one?.coverVsMinimumPct ?? -1}">${one ? coverGauge(one) : bs.length ? `<span class="muted">${bs.length} brokers</span>` : '<span class="muted">No broker</span>'}</td><td>${esc(debtLimit)}</td><td data-v="${loansOfVault.get(v.id) ?? 0}"><div class="facts">${loansOfVault.get(v.id) ? countChips(c) : '<span class="muted">0</span>'}</div></td><td>${phaseChip(v)}${dates}</td></tr>`;
  };
  const vaultHead = `<thead><tr><th data-k="s">Vault</th><th data-k="n">Total</th><th data-k="n">Still in vault</th><th data-k="n">Lent out</th><th data-k="n">Cover vs minimum</th><th>Debt limit</th><th data-k="n">Loans</th><th>Phase</th></tr></thead>`;
  const bySize = (a: VaultReading, b: VaultReading) => (b.assetsTotal ?? -1) - (a.assetsTotal ?? -1) || (loansOfVault.get(b.id) ?? 0) - (loansOfVault.get(a.id) ?? 0) || (b.prevLedger ?? 0) - (a.prevLedger ?? 0);
  const vMatch = s.vaults.filter(v => matchesStatus(vaultCounts.get(v.id)!, loansOfVault.get(v.id) ?? 0, query.status) && (!query.asset || v.asset.key === query.asset));
  const optAssets = totals.slice(0, ASSET_OPTIONS);
  const selected = query.asset ? totals.find(t => t.asset.key === query.asset) : undefined;
  if (selected && !optAssets.includes(selected)) optAssets.push(selected);
  const assetOpts = optAssets.map(t => `<option value="${esc(t.asset.key)}"${t.asset.key === query.asset ? ' selected' : ''}>${esc(assetName(t.asset))} (${t.vaults})</option>`).join('');
  const statusOpts = STATUS_FILTERS.map(([k, l]) => `<option value="${k}"${k === query.status ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const filterBar = `<form id="vfilter" class="vfilter" method="get" action="${VAULTS_PATH}#vaults"><label>Asset <select name="asset"><option value="">All assets</option>${assetOpts}</select></label><label>Loan status <select name="status">${statusOpts}</select></label><button type="submit" class="vbtn">Apply</button>${filtered ? `<a href="${VAULTS_PATH}#vaults">Clear filters</a>` : ''}</form><p class="meter-cap">${vMatch.length.toLocaleString('en-US')} of ${s.vaults.length.toLocaleString('en-US')} vaults match. Vaults are ranked by size only within one asset; different assets are grouped, never ranked against each other.${totals.length > ASSET_OPTIONS ? ` The asset list shows the ${ASSET_OPTIONS} assets with the most vaults; the by-asset table links to every asset shown there.` : ''}</p>`;
  let vaultSection: string;
  if (query.asset) {
    const list = vMatch.sort(bySize);
    const shown = list.slice(0, query.limit);
    const t = totals.find(x => x.asset.key === query.asset);
    vaultSection = `${t ? `<p class="meter-cap">${esc(assetName(t.asset))}: largest first by total assets.</p>` : ''}${shown.length ? `<div class="table-wrap"><table class="vsort">${vaultHead}<tbody>${shown.map(vaultRow).join('')}</tbody></table></div>` : '<p class="muted">No vaults match these filters.</p>'}
${list.length > shown.length ? `<p class="vmore">Showing ${shown.length} of ${list.length.toLocaleString('en-US')}. ${query.limit < MAX_ROWS ? `<a class="vbtn" href="${esc(queryHref(query, { limit: query.limit + PAGE_ROWS }, '#vaults'))}">Show ${Math.min(PAGE_ROWS, list.length - shown.length)} more</a>` : ''} Full list: <a href="/api/vaults">/api/vaults</a>.</p>` : ''}`;
  } else {
    const byAsset = new Map<string, VaultReading[]>();
    for (const v of vMatch) byAsset.set(v.asset.key, [...(byAsset.get(v.asset.key) ?? []), v]);
    const groups = totals.filter(t => byAsset.has(t.asset.key)).map(t => ({ t, vs: byAsset.get(t.asset.key)!.sort(bySize) }));
    const groupHtml = (g: { t: AssetTotal; vs: VaultReading[] }, i: number) => {
      const gc = loanCounts(g.vs.flatMap(v => loansOfVaultList.get(v.id) ?? []));
      const lent = g.t.assetsTotal ? (g.t.deployed / g.t.assetsTotal) * 100 : null;
      return `<details class="vgroup"${i < GROUPS_OPEN ? ' open' : ''}><summary><b>${esc(assetName(g.t.asset))}</b> <span class="muted">· ${g.vs.length.toLocaleString('en-US')} vault${g.vs.length === 1 ? '' : 's'} · ${esc(fmtAmt(g.t.assetsTotal))} total · ${esc(lent == null ? 'empty' : pct(lent, 0) + ' lent out')}</span> <span class="facts">${countChips(gc)}</span></summary><div class="table-wrap"><table class="vsort">${vaultHead}<tbody>${g.vs.slice(0, GROUP_ROWS).map(vaultRow).join('')}</tbody></table></div>${g.vs.length > GROUP_ROWS ? `<p class="vmore">Top ${GROUP_ROWS} by total assets. <a href="${esc(queryHref(query, { asset: g.t.asset.key, limit: PAGE_ROWS }, '#vaults'))}">All ${g.vs.length.toLocaleString('en-US')} ${esc(g.t.asset.code)} vaults</a></p>` : ''}</details>`;
    };
    const rest = groups.slice(GROUPS_SHOWN);
    vaultSection = groups.length ? `${groups.slice(0, GROUPS_SHOWN).map(groupHtml).join('')}${rest.length ? `<details class="fold"><summary>${rest.length} more assets</summary><div class="fold-body"><ul class="vlinks">${rest.slice(0, MORE_ASSET_LINKS).map(g => `<li><a href="${esc(queryHref(query, { asset: g.t.asset.key, limit: PAGE_ROWS }, '#vaults'))}">${esc(assetName(g.t.asset))}</a> <span class="muted">${g.vs.length}</span></li>`).join('')}</ul>${rest.length > MORE_ASSET_LINKS ? `<p class="meter-cap">${(rest.length - MORE_ASSET_LINKS).toLocaleString('en-US')} more assets in <a href="/api/vaults">/api/vaults</a>.</p>` : ''}</div></details>` : ''}` : '<p class="muted">No vaults match these filters.</p>';
  }

  // Broker rows
  const flagScore = (c: LoanCounts) => c.defaulted * 1000 + c.impaired * 100 + c.pastgrace * 10 + c.late;
  const bCounts = new Map<string, LoanCounts>(s.brokers.map(b => [b.id, loanCounts(loansOf.get(b.id) ?? [])] as const));
  const bMatch = s.brokers.filter(b => matchesStatus(bCounts.get(b.id)!, loansOf.get(b.id)?.length ?? 0, query.status) && (!query.asset || b.asset.key === query.asset))
    .sort((a, b) => flagScore(bCounts.get(b.id)!) - flagScore(bCounts.get(a.id)!) || (loansOf.get(b.id)?.length ?? 0) - (loansOf.get(a.id)?.length ?? 0) || (b.prevLedger ?? 0) - (a.prevLedger ?? 0));
  const brokerRows = bMatch.slice(0, query.blimit).map(b => {
    const headroomPct = b.debtMaximum ? ((b.debtTotal ?? 0) / b.debtMaximum) * 100 : null;
    return `<tr><td><a href="${esc(brokerPath(b.id))}"><code>${esc(shortId(b.id))}</code></a></td><td><a href="${esc(vaultPath(b.vaultId))}"><code>${esc(shortId(b.vaultId))}</code></a></td><td>${assetCell(b.asset, ctx)}</td><td data-v="${b.debtTotal ?? ''}">${esc(fmtAmt(b.debtTotal))}</td><td data-v="${headroomPct ?? -1}">${b.debtMaximum == null ? 'No limit' : `${bar(headroomPct, `${pct(headroomPct)} of debt limit used`)}<span class="meter-cap">${esc(pct(headroomPct, 0))} of ${esc(fmtAmt(b.debtMaximum))}</span>`}</td><td data-v="${b.coverVsMinimumPct ?? -1}">${coverGauge(b)}</td><td><div class="facts">${countChips(bCounts.get(b.id)!)}</div></td><td data-v="${b.managementFeePct ?? ''}">${esc(pct(b.managementFeePct, 3))}</td></tr>`;
  }).join('');
  const brokerMore = bMatch.length > query.blimit ? `<p class="vmore">Showing ${Math.min(query.blimit, bMatch.length)} of ${bMatch.length.toLocaleString('en-US')} brokers: late, impaired or defaulted loans first, then most loans, then most recent activity. ${query.blimit < MAX_ROWS ? `<a class="vbtn" href="${esc(queryHref(query, { blimit: query.blimit + PAGE_ROWS }, '#brokers'))}">Show ${Math.min(PAGE_ROWS, bMatch.length - query.blimit)} more</a>` : ''} Full list: <a href="/api/vaults">/api/vaults</a>.</p>` : '';

  // Payment calendar (all brokers, or the filtered asset)
  const calLoans = query.asset ? s.loans.filter(l => l.asset.key === query.asset) : s.loans;
  const cal = paymentCalendar(calLoans, ctx.nowIso ?? new Date().toISOString());
  const calendar = `<section class="vsec" id="calendar"><h2>Upcoming payments</h2><p class="meter-cap">Scheduled payments over the next 90 days, from NextPaymentDueDate, PaymentInterval, PaymentRemaining and GracePeriod on each Loan entry. One row per asset; amounts are PeriodicPayment and are never added across assets. A schedule is not a prediction that payments will be made.</p>${cal.length ? `<div class="table-wrap"><table class="vsort"><thead><tr><th>When</th><th data-k="s">Asset</th><th data-k="n">Payments</th><th data-k="n">Loans</th><th data-k="n">Scheduled amount</th></tr></thead><tbody>${cal.slice(0, 40).map(r => `<tr><td>${r.bucket.startsWith('Overdue') ? `<span class="chip st-${r.bucket.endsWith('in grace') ? 'late' : 'pastgrace'}">${esc(r.bucket)}</span>` : esc(r.bucket)}</td><td>${assetCell(r.asset, ctx)}</td><td data-v="${r.payments}">${r.payments}</td><td data-v="${r.loans}">${r.loans}</td><td data-v="${r.amount}">${esc(fmtAmt(r.amount, r.asset))}</td></tr>`).join('')}</tbody></table></div>${cal.length > 40 ? `<p class="meter-cap">First 40 rows. Per-loan schedules are on each broker page and in <a href="/api/vaults/v1/calendar">/api/vaults/v1/calendar</a>.</p>` : ''}` : '<p class="muted">No payments scheduled in the next 90 days on the loans read.</p>'}${P}</section>`;

  const asOf = `<p class="asof">${esc(NET_LABEL[net])} ledger ${esc(s.ledgerIndex ?? '—')} · read ${esc(etTime(s.updatedAt))} · ${esc(dataAge(s.updatedAt, ctx.nowIso))}${s.complete ? '' : ' · <b>partial read: some objects not yet read this cycle</b>'}${ctx.lastError ? ` · <strong class="fail">refresh failed: ${esc(ctx.lastError)}</strong>` : ''}</p>`;
  const lastDaily = ctx.daily?.length ? ctx.daily[ctx.daily.length - 1] : null;
  const citeBlock = `<section class="vsec" id="cite"><h2>Cite this reading</h2><ul class="vids"><li><b>Reading SHA-256</b> <code class="scrollcode">${esc(ctx.readingSha ?? 'Not measured')}</code><span class="meter-cap">Deterministic hash of the ledger facts in this reading (ledger ${esc(s.ledgerIndex ?? '—')}, method ${esc(VAULTS_METHOD_VERSION)}). Recompute it from <a href="/api/vaults">/api/vaults</a> as described in the <a href="${VAULTS_METHOD_PATH}#snapshots">method</a>.</span></li><li><b>Latest daily snapshot</b> ${lastDaily ? `<a href="${VAULTS_PATH}/snapshots/${esc(lastDaily.date)}.json">${esc(lastDaily.date)}.json</a> · SHA-256 <code class="scrollcode">${esc(lastDaily.sha256)}</code>` : '<span class="muted">None published yet. One file is published per UTC day from a complete reading.</span>'} · <a href="${VAULTS_PATH}/snapshots">All daily snapshots</a></li></ul></section>`;

  const empty = !s.vaults.length;
  const body = `${VAULTS_CSS}${head}
<div class="facts vamend">${amendmentChips(s.amendments, net)}</div>
${asOf}
${empty ? `<div class="card"><p class="vbig">${inactive ? 'Not yet active on mainnet' : 'No vaults found'}</p><p class="muted">${inactive ? `The SingleAssetVault amendment is not enabled on this network yet, so no vault can exist. Readings start when it is enabled.${s.amendments.filter(a => a.enabled === false && a.majorityAt).map(a => ` ${a.name}: majority since ${etTime(a.majorityAt)}; earliest activation ${etTime(new Date(Date.parse(a.majorityAt!) + 14 * 86400_000).toISOString())} if support holds.`).join('')}` : 'No Vault ledger entries were found at this ledger.'}</p></div>` : stats}
${empty ? '' : `<section class="vsec"><h2>By asset</h2><p class="meter-cap">One row per asset. Unlike assets are never added together. Click a vault count to filter.</p><div class="table-wrap"><table class="vsort"><thead><tr><th data-k="s">Asset</th><th data-k="n">Vaults</th><th data-k="n">Assets in vaults</th><th data-k="n">Still in vault</th><th data-k="n">Lent out</th><th data-k="n">Share lent</th></tr></thead><tbody>${assetRows}</tbody></table></div>${assetRest}${P}</section>
<section class="vsec" id="vaults"><h2>Vaults</h2>${filterBar}${vaultSection}${P}</section>
<section class="vsec" id="brokers"><h2>Loan brokers</h2><p class="meter-cap">${esc(NO_COLLATERAL)}</p>${bMatch.length ? `<div class="table-wrap"><table class="vsort"><thead><tr><th data-k="s">Broker</th><th data-k="s">Vault</th><th data-k="s">Asset</th><th data-k="n">Debt</th><th data-k="n">Debt limit used</th><th data-k="n">Cover vs minimum</th><th>Loans</th><th data-k="n">Mgmt fee</th></tr></thead><tbody>${brokerRows}</tbody></table></div>${brokerMore}` : '<p class="muted">No LoanBroker entries match.</p>'}${P}</section>
${calendar}`}
<section class="vsec"><h2>Impaired and defaulted loans</h2><p class="meter-cap">Readings from LoanManage transactions. ${esc(LEDGER_FACT)}</p>${timeline(s.events.filter(e => e.kind === 'Impaired' || e.kind === 'Defaulted' || e.kind === 'Unimpaired'), ctx, 25)}${P}</section>
${empty ? '' : citeBlock}
${faqFold()}
<details class="fold"><summary>How these readings work</summary><div class="fold-body">${methodNote()}</div></details>
<p class="cite">Cite as: ReserveWatch, ${esc(OVERVIEW_H1.replace(/\.$/, ''))}, ${esc(NET_LABEL[net])} ledger ${esc(s.ledgerIndex ?? '')}, read ${esc(s.updatedAt.slice(0, 10))} UTC, method ${esc(VAULTS_METHOD_VERSION)}${ctx.readingSha ? `, SHA-256 ${esc(ctx.readingSha.slice(0, 16))}…` : ''}. ${esc(NOT_ADVICE)}</p>
<script>${SORT_JS}${FILTER_JS}</script>`;
  return { title: OVERVIEW_TITLE, description: OVERVIEW_DESCRIPTION, path: VAULTS_PATH, noindex: isTestNetwork(net) || filtered, jsonLd: [ld.crumbs, ld.dataset, ld.faq], body };
}

export function methodNote(): string {
  return `<p>ReserveWatch reads Vault, LoanBroker and Loan ledger entries from public XRPL servers (ledger_data, ledger_entry, account_tx, feature). Nothing is signed and no funds are held.</p>
<ul><li><b>Still in vault</b> is AssetsAvailable. <b>Lent out</b> is AssetsTotal − AssetsAvailable.</li>
<li><b>Minimum cover</b> is DebtTotal × CoverRateMinimum (rates are stored in 1/10 basis points). The gauge compares CoverAvailable with it.</li>
<li><b>Debt limit</b> is DebtMaximum. 0 on ledger means no limit.</li>
<li><b>Late, in grace</b> means the next payment due date has passed but the grace period (GracePeriod) has not ended. <b>Past grace</b> means the grace period has also ended and the broker has not marked a default. <b>Impaired</b> and <b>Defaulted</b> are the on-ledger Loan flags set by LoanManage.</li>
<li><b>Upcoming payments</b> are NextPaymentDueDate + PaymentInterval × n while payments remain, with PeriodicPayment as the amount. A schedule is not a prediction.</li>
<li>${esc(NO_COLLATERAL)} Underwriting happens off-ledger. On a default, cover up to the minimum × CoverRateLiquidation is used before depositors absorb the rest.</li>
<li>XRP amounts are converted from drops. MPT amounts are raw units. Amounts in different assets are never added together. A USD-equivalent is shown only when every asset has a price source.</li>
<li>${esc(LEDGER_FACT)} ${esc(NOT_ADVICE)}</li></ul>
<p>Specs: <a href="https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html">XLS-65 Single Asset Vault</a> · <a href="https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html">XLS-66 Lending Protocol</a>. Full method ${esc(VAULTS_METHOD_VERSION)}, neutrality and corrections policy: <a href="${VAULTS_METHOD_PATH}">${VAULTS_METHOD_PATH}</a>.</p>`;
}

// ---------- Detail pages ----------
/** Per-loan payment calendar: the next scheduled payments from ledger fields, soonest first. */
export function loanCalendarTable(loans: LoanReading[], ctx: VaultsCtx, max = 20): string {
  const now = ctx.nowIso ?? new Date().toISOString();
  const until = new Date(Date.parse(now) + 90 * 86400_000).toISOString();
  const rows = loans.flatMap(l => scheduledPayments(l, until, 6, now)).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  if (!rows.length) return '<p class="muted">No payments scheduled in the next 90 days on these loans.</p>';
  const tr = rows.slice(0, max).map(p => {
    const st: LoanStatus = p.overdue ? p.status : 'Active';
    const when = p.overdue ? statusChip(st) : `<span class="muted">Scheduled</span>`;
    return `<tr><td>${esc(etTime(p.due))}</td><td>${esc(etTime(p.graceEnds))}</td><td><code title="${esc(p.loanId)}">${esc(shortId(p.loanId))}</code></td><td>${p.n} of ${p.of}</td><td data-v="${p.amount ?? ''}">${esc(fmtAmt(p.amount, p.asset))}</td><td>${when}</td></tr>`;
  }).join('');
  return `<div class="table-wrap"><table><thead><tr><th>Due</th><th>Grace ends</th><th>Loan</th><th>Payment</th><th>Scheduled amount</th><th>State</th></tr></thead><tbody>${tr}</tbody></table></div><p class="meter-cap">${rows.length > max ? `First ${max} of ${rows.length} scheduled payments in the next 90 days. ` : ''}NextPaymentDueDate + PaymentInterval × n while payments remain; amount is PeriodicPayment. A schedule is not a prediction that payments will be made.</p>`;
}

const changeChip = (k: SettingsChange['kind']) => `<span class="chip ${k.startsWith('Cover used') ? 'st-impaired' : k.endsWith('deleted') ? 'st-repaid' : 'st-active'}">${esc(k)}</span>`;
/** Settings and cover change log from transaction history. */
export function changeLog(changes: SettingsChange[], ctx: VaultsCtx, limit = 30): string {
  if (!changes.length) return '<p class="muted">No settings or cover changes found in the history read.</p>';
  return `<ol class="vtimeline">${changes.slice(0, limit).map(c => `<li>${changeChip(c.kind)} <time datetime="${esc(c.at ?? '')}">${esc(etTime(c.at))}</time>${c.changes.length ? ` · ${c.changes.map(f => `${esc(f.label)}: ${f.before != null ? `${esc(fmtSetting(f.before))} → ` : ''}<b>${esc(fmtSetting(f.after))}</b>`).join('; ')}` : ''} · ${txLink(ctx.network, c.tx, 'source tx')}</li>`).join('')}</ol>`;
}
const fmtSetting = (v: string | null) => (v == null ? 'not set' : /^\d{4}-\d{2}-\d{2}T/.test(v) ? etTime(v) : v);

function block(title: string, inner: string, explain: string[], provLine = ''): string {
  return `<section class="panel"><h2>${esc(title)}</h2>${inner}${provLine}<details class="fold"><summary>Explanation</summary><div class="fold-body">${explain.map(p => `<p>${p}</p>`).join('')}</div></details></section>`;
}
function loansTable(loans: LoanReading[], ctx: VaultsCtx): string {
  if (!loans.length) return '<p class="muted">No Loan entries on this broker at this ledger.</p>';
  const rows = loans.map(l => `<tr><td><code title="${esc(l.id)}">${esc(shortId(l.id))}</code></td><td>${statusChip(l.status)}</td><td data-v="${l.principalOutstanding ?? ''}">${esc(fmtAmt(l.principalOutstanding))}</td><td data-v="${l.interestRatePct ?? ''}">${esc(pct(l.interestRatePct, 3))}</td><td>${l.status === 'Defaulted' || l.status === 'Repaid' ? '—' : esc(etTime(l.nextPaymentDue))}</td><td>${l.status === 'Defaulted' || l.status === 'Repaid' ? '—' : esc(etTime(l.graceEnds))}</td><td data-v="${l.paymentsRemaining ?? ''}">${esc(l.paymentsRemaining ?? '—')}</td><td>${esc(dur(l.paymentIntervalSec))}</td><td>${esc(etTime(l.startDate))}</td><td>${txLink(ctx.network, l.prevTx, 'last tx')}</td></tr>`).join('');
  return `<div class="table-wrap"><table class="vsort"><thead><tr><th>Loan</th><th data-k="s">Status</th><th data-k="n">Principal outstanding</th><th data-k="n">Rate</th><th>Next due</th><th>Grace ends</th><th data-k="n">Payments left</th><th>Interval</th><th>Start</th><th>Source</th></tr></thead><tbody>${rows}</tbody></table></div><script>${SORT_JS}</script>`;
}

export function vaultDetailPage(ctx: VaultsCtx, v: VaultReading, hist: ObjectHistory, ld: (title: string, description: string, path: string) => object[]): Rendered {
  const s = ctx.snap!;
  const P = prov(ctx);
  const brokers = s.brokers.filter(b => b.vaultId === v.id);
  const loans = s.loans.filter(l => brokers.some(b => b.id === l.brokerId));
  const counts = loanCounts(loans);
  const token = ctx.tokenLink(v.asset);
  const price = ctx.priceUsd(v.asset);
  const core = `${titleCode(v.asset)} vault ${shortId(v.id)} · XRPL vault reserves`;
  const title = core + title60(core);
  const description = `XRPL vault reserves for ${v.asset.code.slice(0, 16)} vault ${shortId(v.id)}: ${fmtAmt(v.assetsTotal)} total, ${pct(v.utilizationPct, 0)} lent out, ${brokers.length} broker(s), ${loans.length} loan(s). Ledger facts.`.slice(0, 155);
  const events = [...hist.events].sort((a, b) => (b.ledger ?? 0) - (a.ledger ?? 0));
  const market = block('Market', `<p class="readout">${esc(fmtAmt(v.assetsAvailable, v.asset))} still in vault · ${esc(fmtAmt(v.deployed, v.asset))} lent out</p>${bar(v.utilizationPct, `${pct(v.utilizationPct)} lent out`)}<p class="meter-cap">${esc(v.utilizationPct == null ? 'Empty vault' : `${pct(v.utilizationPct, 1)} of ${fmtAmt(v.assetsTotal, v.asset)} lent out`)}${price ? ` · ≈ ${esc(usd0((v.assetsTotal ?? 0) * price.usd))} at ${esc(price.source)}` : ' · USD-equivalent: Not measured'}</p>${v.lossUnrealized ? `<p class="readout">Paper loss recorded: ${esc(fmtAmt(v.lossUnrealized, v.asset))}</p>` : ''}`,
    ['<b>Still in vault</b> is AssetsAvailable. <b>Lent out</b> is AssetsTotal − AssetsAvailable.', `<b>Paper loss</b> is LossUnrealized, set when a loan is impaired. ${esc(LEDGER_FACT)}`], P);
  const controls = block('Controls', `<div class="facts">${phaseChip(v)}${v.private ? '<span class="chip tone-feature" title="Deposits are gated by a permissioned domain.">Private vault</span>' : '<span class="chip tone-feature">Public deposits</span>'}<span class="chip tone-feature" title="AssetsMaximum">${v.assetsMaximum == null ? 'No deposit cap' : `Cap ${esc(fmtAmt(v.assetsMaximum, v.asset))}`}</span></div>${v.kind === 'closed-ended' ? `<ul class="vdates"><li><b>Subscription ends</b> ${esc(etTime(v.subscriptionDate))}</li><li><b>Redemption opens</b> ${esc(etTime(v.redemptionDate))}</li></ul>` : ''}`,
    ['Phases come from SubscriptionDate and RedemptionDate on closed-ended vaults (XLS-65.4.4). Deposits close after Subscription; withdrawals open at Redemption.', 'Private vaults admit depositors through a permissioned domain (XLS-80).'], P);
  const identity = block('Identity', `<ul class="vids"><li><b>Vault ID</b> <code class="scrollcode">${esc(v.id)}</code></li><li><b>Owner</b> ${acctLink(ctx.network, v.owner)}</li><li><b>Pseudo-account</b> ${acctLink(ctx.network, v.account)}</li><li><b>Asset</b> ${assetCell(v.asset, ctx)}${token ? ` · <a href="${esc(token.href)}">ReserveWatch reading</a>` : ''}</li>${v.shareMptId ? `<li><b>Share MPT</b> <code class="scrollcode">${esc(v.shareMptId)}</code></li>` : ''}</ul>`,
    ['The pseudo-account holds the vault\'s assets. The owner created the vault. ReserveWatch does not identify the people behind any account.'], P);
  const brokerCards = brokers.map(b => `<article class="vbroker"><h3><a href="${esc(brokerPath(b.id))}">Broker ${esc(shortId(b.id))}</a></h3><p class="readout">Debt ${esc(fmtAmt(b.debtTotal, b.asset))} · ${b.debtMaximum == null ? 'no debt limit' : `limit ${esc(fmtAmt(b.debtMaximum, b.asset))}`}</p>${coverGauge(b)}<div class="facts">${countChips(loanCounts(s.loans.filter(l => l.brokerId === b.id)))}</div></article>`).join('') || '<p class="muted">No loan broker is attached to this vault.</p>';
  const body = `${VAULTS_CSS}${previewBanner(ctx.network)}<p class="crumb"><a href="${VAULTS_PATH}">Vault reserves</a></p>
<header class="card-top vhead"><div><h1>${esc(v.asset.code)} lending vault <code>${esc(shortId(v.id))}</code></h1><p class="card-sub">${esc(NET_LABEL[ctx.network])} · ${esc(v.kind)} · ${brokers.length} broker${brokers.length === 1 ? '' : 's'} · ${loans.length} loan${loans.length === 1 ? '' : 's'}</p></div><p class="supply"><b>${esc(fmtAmt(v.assetsTotal))}</b><span>${esc(v.asset.code)} total</span></p></header>
${notAdvice()}
<div class="panels">${market}${controls}${identity}</div>
<section class="panel vread"><h2>Readings</h2><div class="facts">${countChips(counts)}</div><p class="meter-cap">${esc(LEDGER_FACT)}</p>${P}
<h3>Assets over time</h3>${lineChart(hist.series, ['Total assets', 'Still in vault'], v.asset.code, s.updatedAt)}${hist.truncated ? '<p class="meter-cap">Older transactions not read.</p>' : ''}${histProv(hist.fetchedAt, ctx)}
<h3>Brokers on this vault</h3><p class="meter-cap">${esc(NO_COLLATERAL)}</p><div class="vbrokers">${brokerCards}</div>${P}
<h3 id="calendar">Upcoming payments</h3>${loanCalendarTable(loans, ctx)}${P}
<h3>Loans</h3>${loansTable(loans, ctx)}${P}
<h3>Status timeline</h3>${timeline(events, ctx)}${histProv(hist.fetchedAt, ctx)}
<h3 id="changes">Settings change log</h3><p class="meter-cap">VaultCreate and VaultSet transactions that touched this vault: deposit cap, permissioned domain, data field.</p>${changeLog(hist.changes ?? [], ctx)}${histProv(hist.fetchedAt, ctx)}</section>
<p class="muted">JSON: <a href="/api/vaults/xrpl/${esc(v.id)}">/api/vaults/xrpl/${esc(shortId(v.id))}…</a> · <a href="/methodology#vaults">Method</a> · Last change ${txLink(ctx.network, v.prevTx, 'source tx')}</p>
<p class="cite">Cite as: ReserveWatch, ${esc(v.asset.code)} lending vault ${esc(shortId(v.id))}, ${esc(NET_LABEL[ctx.network])} ledger ${esc(s.ledgerIndex ?? '')}, read ${esc(s.updatedAt.slice(0, 10))} UTC, method ${esc(VAULTS_METHOD_VERSION)}. ${esc(NOT_ADVICE)}</p>`;
  return { title, description, path: vaultPath(v.id), noindex: isTestNetwork(ctx.network), jsonLd: ld(title, description, vaultPath(v.id)), body };
}

/** Keep the brand suffix only when it fits in 60 characters. */
function title60(core: string): string {
  return (core + ' · ReserveWatch').length <= 60 ? ' · ReserveWatch' : '';
}

export function brokerDetailPage(ctx: VaultsCtx, b: BrokerReading, hist: ObjectHistory, ld: (title: string, description: string, path: string) => object[]): Rendered {
  const s = ctx.snap!;
  const P = prov(ctx);
  const v = s.vaults.find(x => x.id === b.vaultId) ?? null;
  const loans = s.loans.filter(l => l.brokerId === b.id);
  const counts = loanCounts(loans);
  const core = `${titleCode(b.asset)} loan broker ${shortId(b.id)} · XRPL vault reserves`;
  const title = core + title60(core);
  const description = `XRPL vault reserves for ${b.asset.code.slice(0, 16)} loan broker ${shortId(b.id)}: debt ${fmtAmt(b.debtTotal)}, first-loss cover ${pct(b.coverVsMinimumPct, 0)} of minimum, ${loans.length} loan(s).`.slice(0, 155);
  const used = b.debtMaximum ? ((b.debtTotal ?? 0) / b.debtMaximum) * 100 : null;
  const events = [...hist.events].sort((a, x) => (x.ledger ?? 0) - (a.ledger ?? 0));
  const market = block('Market', `<p class="readout">Debt ${esc(fmtAmt(b.debtTotal, b.asset))} · ${b.debtMaximum == null ? 'no debt limit' : `headroom ${esc(fmtAmt(b.debtHeadroom, b.asset))}`}</p>${b.debtMaximum == null ? '' : `${bar(used, `${pct(used)} of debt limit used`)}<p class="meter-cap">${esc(pct(used, 1))} of the ${esc(fmtAmt(b.debtMaximum, b.asset))} debt limit used</p>`}<h3>First-loss cover vs minimum</h3><p class="meter-cap">${esc(NO_COLLATERAL)}</p>${b.coverRequired ? `<p class="readout">${esc(fmtAmt(b.coverAvailable, b.asset))} cover · minimum ${esc(fmtAmt(b.coverRequired, b.asset))}</p>` : ''}${coverGauge(b)}`,
    ['<b>Debt</b> is DebtTotal, owed to the vault. <b>Debt limit</b> is DebtMaximum; 0 on ledger means no limit.', `<b>Minimum cover</b> is DebtTotal × CoverRateMinimum. ${esc(LEDGER_FACT)}`], P);
  const controls = block('Controls', `<ul class="vdates"><li><b>Minimum cover rate</b> ${esc(pct(b.coverRateMinimumPct, 3))}</li><li><b>Cover used on default (max)</b> ${esc(pct(b.coverRateLiquidationPct, 3))} of minimum</li><li><b>Management fee</b> ${esc(pct(b.managementFeePct, 3))} of interest</li></ul>`,
    ['CoverRateMinimum, CoverRateLiquidation and ManagementFeeRate are fixed when the broker is created (XLS-66). Rates are stored in 1/10 basis points.', 'On a default, up to minimum cover × CoverRateLiquidation is used before depositors absorb the rest.'], P);
  const identity = block('Identity', `<ul class="vids"><li><b>Broker ID</b> <code class="scrollcode">${esc(b.id)}</code></li><li><b>Vault</b> <a href="${esc(vaultPath(b.vaultId))}"><code>${esc(shortId(b.vaultId))}</code></a>${v ? ` · ${esc(v.asset.code)}` : ''}</li><li><b>Owner</b> ${acctLink(ctx.network, b.owner)}</li><li><b>Pseudo-account</b> ${acctLink(ctx.network, b.account)}</li><li><b>Asset</b> ${assetCell(b.asset, ctx)}</li></ul>`,
    ['The broker owner is the vault owner (XLS-66). ReserveWatch does not identify the people behind any account.'], P);
  const body = `${VAULTS_CSS}${previewBanner(ctx.network)}<p class="crumb"><a href="${VAULTS_PATH}">Vault reserves</a> · <a href="${esc(vaultPath(b.vaultId))}">Vault ${esc(shortId(b.vaultId))}</a></p>
<header class="card-top vhead"><div><h1>${esc(b.asset.code)} loan broker <code>${esc(shortId(b.id))}</code></h1><p class="card-sub">${esc(NET_LABEL[ctx.network])} · ${loans.length} loan${loans.length === 1 ? '' : 's'}</p></div><p class="supply"><b>${esc(fmtAmt(b.debtTotal))}</b><span>${esc(b.asset.code)} debt</span></p></header>
${notAdvice()}
<div class="panels">${market}${controls}${identity}</div>
<section class="panel vread"><h2>Readings</h2><div class="facts">${countChips(counts)}</div><p class="meter-cap">${esc(LEDGER_FACT)}</p>${P}
<h3>Debt and cover over time</h3>${lineChart(hist.series, ['Debt', 'First-loss cover'], b.asset.code, s.updatedAt)}${hist.truncated ? '<p class="meter-cap">Older transactions not read.</p>' : ''}${histProv(hist.fetchedAt, ctx)}
<h3 id="calendar">Upcoming payments</h3>${loanCalendarTable(loans, ctx)}${P}
<h3>Loans</h3>${loansTable(loans, ctx)}${P}
<h3>Status timeline</h3>${timeline(events, ctx)}${histProv(hist.fetchedAt, ctx)}
<h3 id="changes">Settings and cover change log</h3><p class="meter-cap">LoanBrokerSet (debt limit, data), cover deposits, withdrawals and clawbacks, and cover used on default, from transactions that touched this broker.</p>${changeLog(hist.changes ?? [], ctx)}${histProv(hist.fetchedAt, ctx)}</section>
<p class="muted">JSON: <a href="/api/vaults/xrpl/broker/${esc(b.id)}">/api/vaults/xrpl/broker/${esc(shortId(b.id))}…</a> · <a href="/methodology#vaults">Method</a> · Last change ${txLink(ctx.network, b.prevTx, 'source tx')}</p>
<p class="cite">Cite as: ReserveWatch, ${esc(b.asset.code)} loan broker ${esc(shortId(b.id))}, ${esc(NET_LABEL[ctx.network])} ledger ${esc(s.ledgerIndex ?? '')}, read ${esc(s.updatedAt.slice(0, 10))} UTC, method ${esc(VAULTS_METHOD_VERSION)}. ${esc(NOT_ADVICE)}</p>`;
  return { title, description, path: brokerPath(b.id), noindex: isTestNetwork(ctx.network), jsonLd: ld(title, description, brokerPath(b.id)), body };
}


/** Vault reserves methodology: versioned, with neutrality covenants, corrections policy and changelog. */
export function vaultsMethodPage(network: VaultsNetwork, daily: DailyIndexEntry[] = [], siteUrl = 'https://thereservewatch.com'): Rendered {
  const title = 'Vault reserves methodology and neutrality policy · ReserveWatch';
  const description = `How ReserveWatch reads XRPL lending vaults (XLS-65, XLS-66): method ${VAULTS_METHOD_VERSION}, neutrality covenants, corrections policy, snapshot hashes, API fields.`.slice(0, 155);
  const body = `${VAULTS_CSS}${previewBanner(network)}<div class="legal"><p class="crumb"><a href="${VAULTS_PATH}">Vault reserves</a></p>
<h1>Vault reserves methodology</h1>
<p class="lede">Version <b>${esc(VAULTS_METHOD_VERSION)}</b>, published ${esc(METHOD_CHANGELOG[0].date)}. ${esc(NOT_ADVICE)} ${esc(LEDGER_FACT)} <a href="${NOTICE_PATH}">Notice: not advice, not an audit, no reliance</a> · Data licence: <a href="/license#vaults">CC BY 4.0</a>.</p>
<h2 id="neutrality">Neutrality policy</h2>
<ul>${NEUTRALITY.map(n => `<li><b>${esc(n.k)}.</b> ${esc(n.v)}</li>`).join('')}</ul>
<h2 id="readings">What is read</h2>
${methodNote()}
<h2 id="collateral">Collateral and cover</h2>
<p>${esc(NO_COLLATERAL)} Under XLS-66 the borrower posts nothing on the ledger; underwriting and any off-ledger security are outside what ReserveWatch can read. First-loss cover is capital the broker deposits (CoverAvailable). On a default, cover up to the minimum (DebtTotal × CoverRateMinimum) × CoverRateLiquidation is used before depositors absorb the rest. A longer, sourced explainer: <a href="/learn/xrpl-lending-loans-collateral">XRPL lending loans have no on-ledger collateral</a>. Terms: <a href="/learn/xrpl-lending-vault-glossary">lending vault glossary</a>.</p>
<h2 id="status">Loan status words</h2>
<ul>${(Object.keys(STATUS_TITLE) as LoanStatus[]).map(k => `<li>${statusChip(k)} ${esc(STATUS_TITLE[k])}</li>`).join('')}</ul>
<p>Status words are computed from the Loan entry's flags, NextPaymentDueDate and GracePeriod at the reading time. An absent GracePeriod is 0.</p>
<h2 id="quality">Quality gate</h2>
<ul>${QUALITY_GATE.map(q => `<li>${esc(q)}</li>`).join('')}</ul>
<h2 id="snapshots">Daily snapshots and hashes</h2>
<p>Once per UTC day, from a complete reading, ReserveWatch publishes <code>${VAULTS_PATH}/snapshots/YYYY-MM-DD.json</code>. The file is canonical JSON (object keys sorted at every level, entries sorted by ID). Its SHA-256 is computed over the exact bytes served, and each file carries <code>prevSha256</code>, the hash of the day before, so the files form a hash chain. Check one with <code>curl -s URL | sha256sum</code>. Published files are never rewritten; the newest ${'120'} files are kept online and older ones are removed while their hashes stay in the index.</p>
<p>The <b>reading SHA-256</b> on the overview is the hash of the same canonical body for the current reading (ledger facts and status words, without read time or errors), so the same reading always gives the same hash. Snapshots are stored on ReserveWatch's own data volume and are not yet anchored to an outside timestamp service. When a signing key is configured, a detached Ed25519 signature is published at the same URL with <code>.sig</code> appended; the signature does not change the file bytes or the hash chain.</p>
${howToVerifySnapshotsHtml(siteUrl)}
<p>Each file names its licence in a structured <code>license</code> field (SPDX <code>CC-BY-4.0</code>, the licence URL, the copyright line and the <a href="${NOTICE_PATH}">notice</a> link) under schema <code>reservewatch.vault-reserves.daily/2</code>. Files published earlier keep schema <code>/1</code> and their bytes; the hash chain links <code>/1</code> and <code>/2</code> files without change, because it hashes file bytes, not field layout.</p>
${howToCiteVaults(siteUrl, daily)}
<h2 id="api">JSON API and field names</h2>
<p>Free, no API key. Full reference with curl examples, rate limits and the MCP server for AI agents: <a href="/developers#vaults">/developers</a>. OpenAPI 3.1: <a href="/openapi.json">/openapi.json</a>.</p>
<p><a href="/api/vaults">/api/vaults</a> (all readings), <a href="/api/vaults/v1/loans">/api/vaults/v1/loans</a> (loans in rwa.xyz-aligned fields), <a href="/api/vaults/v1/calendar">/api/vaults/v1/calendar</a> (scheduled payments), <code>/api/vaults/xrpl/&lt;vaultId&gt;</code>, <code>/api/vaults/xrpl/broker/&lt;brokerId&gt;</code>. Loan field mapping to the <a href="https://docs.rwa.xyz/schemas/loans" target="_blank" rel="noopener">rwa.xyz loan schema</a>:</p>
<div class="table-wrap"><table><thead><tr><th>Field</th><th>From the XRPL Loan entry</th></tr></thead><tbody>${RWA_MAPPING.map(([f, v]) => `<tr><td><code>${esc(f)}</code></td><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
<h2 id="corrections">Corrections policy</h2>
<ul>${CORRECTIONS.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
<h2 id="changelog">Changelog</h2>
${METHOD_CHANGELOG.map(c => `<h3>${esc(c.version)} · ${esc(c.date)}</h3><ul>${c.changes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}
<p class="meter-cap">Method changes are announced here with a new version before they change any output. Corrections are listed here with their date.</p>
<p>Specs: <a href="https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html">XLS-65</a> · <a href="https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html">XLS-66</a>. Site-wide method: <a href="/methodology#vaults">/methodology</a>.</p></div>`;
  return { title, description, path: VAULTS_METHOD_PATH, noindex: isTestNetwork(network), jsonLd: [], body };
}

/** Index of published daily snapshot files with their SHA-256 hash chain. */
export function snapshotsIndexPage(network: VaultsNetwork, list: DailyIndexEntry[], siteUrl = 'https://thereservewatch.com'): Rendered {
  const rows = [...list].reverse().map(e => `<tr><td><a href="${VAULTS_PATH}/snapshots/${esc(e.date)}.json">${esc(e.date)}</a></td><td>${esc(e.ledgerIndex ?? '—')}</td><td><code class="scrollcode">${esc(e.sha256)}</code></td><td><code class="scrollcode">${esc(e.prevSha256 ?? 'none (first file)')}</code></td><td data-v="${e.bytes}">${(e.bytes / 1024).toLocaleString('en-US', { maximumFractionDigits: 0 })} KB</td></tr>`).join('');
  const body = `${VAULTS_CSS}${previewBanner(network)}<p class="crumb"><a href="${VAULTS_PATH}">Vault reserves</a></p><h1>Daily vault reserve snapshots</h1>${notAdvice()}
<p>One canonical JSON file per UTC day, published from a complete reading and never rewritten. Each row shows the file's SHA-256 and the previous day's, so the files form a hash chain. Check a file with <code>curl -s URL | sha256sum</code>. When a file has been signed, a detached Ed25519 signature is at the same URL with <code>.sig</code> appended; the signature does not change the file or the chain. How it works: <a href="${VAULTS_METHOD_PATH}#snapshots">method</a> · <a href="${VAULTS_METHOD_PATH}#verify-signatures">verify a signature</a>. Licence: <a href="/license#vaults">CC BY 4.0</a>. <a href="${NOTICE_PATH}">Notice: not advice, not an audit, no reliance</a>.</p>
${rows ? `<div class="table-wrap"><table><thead><tr><th>Date (UTC)</th><th>Ledger</th><th>SHA-256</th><th>Previous SHA-256</th><th>Size</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="card"><p class="muted">No daily snapshot published yet. The first file is published from the first complete reading of a UTC day.</p></div>'}
<p class="muted">JSON index: <a href="/api/vaults/v1/snapshots">/api/vaults/v1/snapshots</a> · MCP tools <code>list_vault_snapshots</code> and <code>get_vault_snapshot</code> at <a href="/developers#mcp">/mcp</a>.</p>
${howToCiteVaults(siteUrl, list)}`;
  return { title: 'Daily XRPL vault reserve snapshots · ReserveWatch', description: 'Daily, hash-chained snapshots of XRPL lending vault reserve readings (XLS-65, XLS-66) that others can cite. CC BY 4.0. Not ratings.', path: `${VAULTS_PATH}/snapshots`, noindex: isTestNetwork(network), jsonLd: [], body };
}

/** Homepage tile, placed below the core commodity content. */
export function homeTile(snap: VaultsSnapshot | null, locale: Locale = 'en'): string {
  const n = snap?.vaults.length ?? 0;
  const sav = snap?.amendments.find(a => a.name === 'SingleAssetVault');
  if (locale !== 'en') {
    const u = ui(locale);
    const title = !snap || sav?.enabled === false ? `${u.vaultTitle}: ${u.vaultInactive}` : `${u.vaultTitle}: ${fill(u.vaultCounts, { vaults: formatCount(n, locale), brokers: formatCount(snap.brokers.length, locale), loans: formatCount(snap.loans.length, locale) })}`;
    const line = !snap ? u.loadingSnapshot : sav?.enabled === false ? u.vaultInactive : fill(u.vaultCounts, { vaults: formatCount(n, locale), brokers: formatCount(snap.brokers.length, locale), loans: formatCount(snap.loans.length, locale) });
    return `<section class="card vtile" style="margin-top:24px"><h2 class="vtile-h" style="font-size:1.25rem;margin:0 0 4px"><a href="${VAULTS_PATH}" style="text-decoration:none">${esc(title)}</a></h2><p class="muted" style="margin:0">${esc(line)} ${esc(u.vaultBlurb)} ${esc(u.notAdvice)}</p></section>`;
  }
  const line = !snap ? 'Readings start shortly.' : sav?.enabled === false ? 'Not yet active on mainnet. Readings start when the SingleAssetVault amendment is enabled.' : `${n.toLocaleString('en-US')} XRPL lending vault${n === 1 ? '' : 's'} · ${snap.brokers.length} broker${snap.brokers.length === 1 ? '' : 's'} · ${snap.loans.length} loan${snap.loans.length === 1 ? '' : 's'}`;
  return `<section class="card vtile" style="margin-top:24px"><h2 class="vtile-h" style="font-size:1.25rem;margin:0 0 4px"><a href="${VAULTS_PATH}" style="text-decoration:none">Vault reserves: ${sav?.enabled === false || !snap ? 'XRPL lending vaults' : `${n.toLocaleString('en-US')} XRPL lending vault${n === 1 ? '' : 's'}`}</a></h2><p class="muted" style="margin:0">${esc(line)} Assets in vault vs lent out, first-loss cover, impaired loans. ${esc(NOT_ADVICE)}</p></section>`;
}

/** Small line for an existing token page when vaults hold that token. */
export function tokenVaultLine(snap: VaultsSnapshot | null, issuer: string, currency: string): string {
  if (!snap) return '';
  const vs = snap.vaults.filter(v => v.asset.kind === 'iou' && v.asset.issuer === issuer && v.asset.currency === currency);
  if (!vs.length) return '';
  return `<p class="muted">Lending vaults holding this token: ${vs.slice(0, 5).map(v => `<a href="${esc(vaultPath(v.id))}"><code>${esc(shortId(v.id))}</code></a>`).join(', ')}${vs.length > 5 ? ` and ${vs.length - 5} more` : ''} · <a href="${VAULTS_PATH}">Vault reserves</a></p>`;
}

/** Plain-text block for llms-full.txt. */
export function vaultsPlain(snap: VaultsSnapshot | null): string {
  if (!snap) return 'Vault reserves: readings not available yet.';
  const totals = totalsByAsset(snap.vaults);
  const c = loanCounts(snap.loans);
  const sav = snap.amendments.find(a => a.name === 'SingleAssetVault');
  if (sav?.enabled === false) return 'Vault reserves (XRPL lending vaults, XLS-65/XLS-66): not yet active on mainnet. The SingleAssetVault amendment is not enabled.';
  return `Vault reserves (XRPL lending vaults, XLS-65/XLS-66), ledger ${snap.ledgerIndex}: ${snap.vaults.length} vaults, ${snap.brokers.length} loan brokers, ${snap.loans.length} loans (${c.active} active, ${c.late} late within grace, ${c.pastgrace} past grace, ${c.impaired} impaired, ${c.defaulted} defaulted). Per asset, never added together: ${totals.slice(0, 10).map(t => `${t.asset.code} ${fmtAmt(t.assetsTotal)} in vaults, ${fmtAmt(t.deployed)} lent out`).join('; ')}. ${NO_COLLATERAL} ${LEDGER_FACT} ${NOT_ADVICE}`;
}

export const VAULTS_CSS = `<style>
.vnotice{font-size:.92rem}
.vprov{margin:6px 0 0;font-size:.74rem;color:var(--rw-muted);letter-spacing:.01em}
.st-pastgrace{background:#FCEBD9;color:var(--rw-warn);border:1px solid var(--rw-warn)}
.vfilter{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:end;margin:4px 0 6px}
.vfilter label{display:flex;flex-direction:column;font-size:.74rem;font-weight:750;letter-spacing:.06em;text-transform:uppercase;color:var(--rw-gold-ink)}
.vfilter select{margin-top:4px;font:inherit;font-size:.92rem;text-transform:none;letter-spacing:0;font-weight:500;color:var(--rw-navy);padding:6px 8px;border:1px solid var(--rw-border);border-radius:10px;background:#fff;max-width:22rem}
.vgroup{border:1px solid var(--rw-border);border-radius:14px;background:var(--rw-card);margin:0 0 10px;padding:0 12px}
.vgroup>summary{cursor:pointer;padding:10px 0;list-style-position:outside}
.vgroup>summary .facts{display:inline-flex;margin-left:6px}
.vgroup .table-wrap{margin-bottom:6px}
.vmore{font-size:.86rem;margin:6px 0 10px}
.vbtn{display:inline-block;font:inherit;font-size:.86rem;font-weight:650;color:var(--rw-navy);background:#fff;border:1px solid var(--rw-navy);border-radius:99px;padding:4px 12px;text-decoration:none;cursor:pointer;margin:0 6px}
.vlinks{columns:2;margin:0;padding-left:18px}
.vamend{margin:0 0 8px}
.vstats{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin:8px 0 26px}
.vstat{background:var(--rw-card);border:1px solid var(--rw-border);border-radius:16px;padding:16px 18px;min-width:0}
.vstat h3{margin:0 0 8px}
.vbig{margin:0;font-family:var(--serif);font-size:clamp(1.6rem,2.6vw,2.1rem);line-height:1.1;color:var(--rw-navy)}
.vline{margin:0 0 2px;font-size:1.02rem;color:var(--rw-navy)}.vline b{font-family:var(--serif);font-weight:500;font-size:1.35rem}
.vsec{margin:0 0 26px}
.vsec h2{margin-top:.6em}
.vbar{max-width:9rem;margin-top:6px}
td .meter-cap{display:block}
.gauge{position:relative;height:10px;max-width:9rem;background:#E4DCCB;border-radius:99px;margin-top:6px;overflow:visible}
.gauge>span{display:block;height:100%;background:var(--rw-navy);border-radius:99px}
.gauge>i{position:absolute;top:-4px;width:2px;height:18px;background:var(--rw-gold-ink)}
.panel .gauge,.panel .vbar{max-width:28rem}
.vnum{margin:0;font-weight:650}
.st-active{background:#fff;color:var(--rw-navy);border:1px solid var(--rw-navy)}
.st-late{background:#FFF7E6;color:var(--rw-warn);border:1px solid var(--rw-warn)}
.st-impaired{background:var(--rw-warn);color:#fff;border:1px solid var(--rw-warn)}
.st-defaulted{background:var(--rw-critical);color:#fff;border:1px solid var(--rw-critical)}
.st-repaid{background:#F4F6F8;color:var(--rw-gap);border:1px solid #C9D1DA}
.st-phase{background:var(--rw-gold-wash);color:var(--rw-gold-ink);border:1px solid #E4D7B0}
.st-gap{background:#F4F6F8;color:var(--rw-gap);border:1px dashed #8B97A4}
.vtimeline{list-style:none;margin:8px 0;padding:0 0 0 14px;border-left:2px solid var(--rw-border)}
.vtimeline li{position:relative;margin:0 0 10px;font-size:.92rem}
.vtimeline li::before{content:"";position:absolute;left:-20px;top:7px;width:10px;height:10px;border-radius:99px;background:var(--rw-card);border:2px solid var(--rw-gold)}
.vhead{margin-bottom:10px}.vhead h1 code{font-size:.6em}
.vids,.vdates{list-style:none;margin:0;padding:0}.vids li,.vdates li{margin:0 0 6px;min-width:0}
.vids b,.vdates b{display:block;color:var(--rw-gold-ink);font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;font-weight:750}
.vread h3{margin-top:18px}
.vbrokers{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.vbroker{border:1px solid var(--rw-border);border-radius:14px;padding:12px 14px;background:#fff}
.vbroker h3{margin:0 0 6px}
.vchart{margin:6px 0 4px}.vchart svg{width:100%;height:auto;max-height:220px;display:block}
.vchart .axis{stroke:var(--rw-border)}.vchart .la{fill:none;stroke:var(--rw-navy);stroke-width:2}.vchart .lb{fill:none;stroke:var(--rw-gold);stroke-width:2;stroke-dasharray:5 3}
.vchart text{font-size:11px;fill:var(--rw-muted)}
.vchart figcaption{font-size:.82rem;color:var(--rw-navy)}
.key{display:inline-block;width:16px;height:3px;margin:0 4px 3px 10px;vertical-align:middle}.key.ka{background:var(--rw-navy)}.key.kb{background:var(--rw-gold)}
.vfaq h3{margin-top:12px}
.vtile{margin-top:24px}.vtile-h{font-size:1.25rem;margin:0 0 4px}.vtile-h a{text-decoration:none}
table.vsort th button{background:none;border:0;padding:0;font:inherit;font-weight:750;letter-spacing:inherit;text-transform:inherit;color:inherit;cursor:pointer}
@media(max-width:720px){.vstats{grid-template-columns:1fr 1fr}.vstat{padding:12px}.vbig{font-size:1.4rem}}
</style>`;

/** "How to cite ReserveWatch" block for Vault reserves: permalinks, hashes, the memo's attribution strings, BibTeX. Citing is a request. */
export function howToCiteVaults(siteUrl: string, list: DailyIndexEntry[], id = 'how-to-cite'): string {
  const latest = list.at(-1) ?? null;
  const c = latest ? citeSnapshot(siteUrl, latest) : citeSnapshot(siteUrl, { date: 'YYYY-MM-DD', sha256: '<hash>' });
  const recent = [...list].reverse().slice(0, 5);
  return `<section class="vsec" id="${esc(id)}"><h2>How to cite ReserveWatch</h2>
<p>Vault reserves data is licensed under <a href="${CC_BY_URL}" rel="license">CC BY 4.0</a> (<a href="/license#vaults">scope and terms</a>), which requires credit when you share it. We ask that you credit a fixed daily snapshot rather than the live page, so a reader can check exactly what you saw. Each file has a stable permalink, <code>${esc(siteUrl)}${VAULTS_PATH}/snapshots/YYYY-MM-DD.json</code>, is never rewritten, and is identified by the SHA-256 of its exact bytes (check with <code>curl -s URL | sha256sum</code>). ${esc(c.request)}</p>
${recent.length ? `<div class="table-wrap"><table><thead><tr><th>Snapshot permalink</th><th>SHA-256</th></tr></thead><tbody>${recent.map(e => `<tr><td><a href="${VAULTS_PATH}/snapshots/${esc(e.date)}.json">${esc(siteUrl)}${VAULTS_PATH}/snapshots/${esc(e.date)}.json</a></td><td><code class="scrollcode">${esc(e.sha256)}</code></td></tr>`).join('')}</tbody></table></div><p class="meter-cap">Newest ${recent.length} shown. Full list with the hash chain: <a href="${VAULTS_PATH}/snapshots">${VAULTS_PATH}/snapshots</a>.</p>` : `<p class="muted">No daily snapshot is published yet. Until one exists, a link to the live page with its reading SHA-256 and read time is a reasonable credit. The format below fills in once files exist.</p>`}
<h3>Suggested credit</h3><pre class="scrollcode">${esc(c.text)}</pre>
<h3>Short form for charts and posts</h3><pre class="scrollcode">${esc(c.short)}</pre>
<h3>BibTeX</h3><pre class="scrollcode">${esc(c.bibtex)}</pre>
<p class="meter-cap">These are ${esc(VAULT_DATA_WORDS)}. <a href="${NOTICE_PATH}">Notice: not advice, not an audit, no reliance</a> (information, not a condition of use).</p></section>`;
}
