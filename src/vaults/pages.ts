// /vaults pages: on-chain reserve health for XRPL lending vaults (XLS-65 / XLS-66).
// Same voice and card structure as the token pages: Market, Controls, Identity, Readings.
// Facts only. No grades, no scores, no safe/unsafe words, no recommendations.
import type { AmendmentStatus, ObjectHistory, VaultsSnapshot } from './read.js';
import { explorerAccount, explorerTx, isTestNetwork } from './read.js';
import { totalsByAsset, usdEquivalent, type AssetRef, type AssetTotal, type BrokerReading, type CreditEvent, type LoanReading, type LoanStatus, type SeriesPoint, type VaultReading, type VaultsNetwork } from './parse.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const VAULTS_PATH = '/vaults';
/** Chain-scoped URLs. XRPL is the default tab at /vaults; detail pages always carry the chain. */
export const chainPath = (chain: string) => (chain === 'xrpl' ? VAULTS_PATH : `${VAULTS_PATH}/${chain}`);
export const vaultPath = (id: string, chain = 'xrpl') => `/vaults/${chain}/${id}`;
export const brokerPath = (id: string, chain = 'xrpl') => `/vaults/${chain}/broker/${id}`;
export const shortId = (id: string) => id.slice(0, 8);
export const NOT_ADVICE = 'Informational only, not investment advice.';
export const LEDGER_FACT = 'This is a ledger fact, not a default prediction or a safety rating.';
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
}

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
  Active: 'Ledger state: payments not past due at the reading time.',
  Late: 'Ledger state: the next payment due date has passed and the loan is not marked impaired or defaulted.',
  Impaired: 'Ledger state: the broker marked the loan impaired (LoanManage tfLoanImpair). The vault records a paper loss.',
  Defaulted: 'Ledger state: the broker marked the loan defaulted (LoanManage tfLoanDefault) after the due date plus grace period.',
  Repaid: 'Ledger state: no payments remain.',
};
export const statusChip = (s: LoanStatus) => `<span class="chip st-${s.toLowerCase()}" title="${esc(STATUS_TITLE[s] + ' ' + LEDGER_FACT)}">${esc(s)}</span>`;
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
export const notAdvice = () => `<p class="notice vnotice"><b>${esc(NOT_ADVICE)}</b> Ledger readings, not an audit, not a safety rating. <a href="/methodology#vaults">Method</a> · <a href="/disclaimer">Disclaimer</a></p>`;

function assetCell(a: AssetRef, ctx: VaultsCtx): string {
  const t = ctx.tokenLink(a);
  const issuer = a.issuer ? ` <a class="muted" href="${esc(explorerAccount(ctx.network, a.issuer))}" target="_blank" rel="noopener" title="Issuer ${esc(a.issuer)}">${esc(a.issuer.slice(0, 6))}…</a>` : '';
  return t ? `<a href="${esc(t.href)}" title="ReserveWatch reading for ${esc(t.name)}">${esc(a.code)}</a>${issuer}` : `${esc(a.code)}${issuer}`;
}
const txLink = (n: VaultsNetwork, hash: string | null, text = 'tx') => (hash ? `<a href="${esc(explorerTx(n, hash))}" target="_blank" rel="noopener" title="${esc(hash)}">${esc(text)}</a>` : '—');
const acctLink = (n: VaultsNetwork, a: string) => `<a href="${esc(explorerAccount(n, a))}" target="_blank" rel="noopener"><code>${esc(a)}</code></a>`;

// ---------- derived ----------
export interface LoanCounts { active: number; late: number; impaired: number; defaulted: number; repaid: number }
export function loanCounts(loans: LoanReading[]): LoanCounts {
  const c: LoanCounts = { active: 0, late: 0, impaired: 0, defaulted: 0, repaid: 0 };
  for (const l of loans) c[l.status.toLowerCase() as keyof LoanCounts]++;
  return c;
}
const countChips = (c: LoanCounts) => (['active', 'late', 'impaired', 'defaulted'] as const)
  .filter(k => c[k] > 0).map(k => `<span class="chip st-${k}" title="${esc(STATUS_TITLE[(k.charAt(0).toUpperCase() + k.slice(1)) as LoanStatus])}">${c[k]} ${k}</span>`).join('') || '<span class="muted">No open loans</span>';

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

export const ROW_LIMIT = 100;
/** Most loans first, then most recent activity. Unlike assets are never ranked by size. */
function orderVaults(vs: VaultReading[], brokersOf: Map<string, BrokerReading[]>, loansOfVault: Map<string, number>) {
  return [...vs].sort((a, b) => (loansOfVault.get(b.id) ?? 0) - (loansOfVault.get(a.id) ?? 0) || (brokersOf.get(b.id)?.length ?? 0) - (brokersOf.get(a.id)?.length ?? 0) || (b.prevLedger ?? 0) - (a.prevLedger ?? 0));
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

export function overviewPage(ctx: VaultsCtx, ld: { dataset: object; faq: object; crumbs: object }): Rendered {
  const s = ctx.snap;
  const net = ctx.network;
  const head = `${previewBanner(net)}<div class="mast"><h1>${esc(OVERVIEW_H1)}</h1>
<p class="lede">Assets still in each vault vs lent out, first-loss cover vs the on-ledger minimum, and loan status readings.</p>
${ctx.tabs ?? ''}${notAdvice()}</div>`;
  if (!s) {
    return { title: OVERVIEW_TITLE, description: OVERVIEW_DESCRIPTION, path: VAULTS_PATH, noindex: isTestNetwork(net), jsonLd: [ld.crumbs, ld.faq],
      body: `${VAULTS_CSS}${head}<div class="card">${ctx.lastError ? `Reading failed: ${esc(ctx.lastError)}` : `Reading ${esc(NET_LABEL[net])} for the first time… refresh in a minute.`}</div>${faqFold()}` };
  }
  const brokersOf = new Map<string, BrokerReading[]>();
  for (const b of s.brokers) brokersOf.set(b.vaultId, [...(brokersOf.get(b.vaultId) ?? []), b]);
  const loansOf = new Map<string, LoanReading[]>();
  for (const l of s.loans) loansOf.set(l.brokerId, [...(loansOf.get(l.brokerId) ?? []), l]);
  const loansOfVault = new Map<string, number>();
  for (const b of s.brokers) loansOfVault.set(b.vaultId, (loansOfVault.get(b.vaultId) ?? 0) + (loansOf.get(b.id)?.length ?? 0));
  const totals = totalsByAsset(s.vaults);
  const counts = loanCounts(s.loans);
  const recent = recentCreditEvents(s.events, 30, Date.parse(s.updatedAt));
  const imp30 = recent.filter(e => e.kind === 'Impaired').length;
  const def30 = recent.filter(e => e.kind === 'Defaulted').length;
  const sav = s.amendments.find(a => a.name === 'SingleAssetVault');
  const inactive = sav?.enabled === false;

  const stats = `<div class="vstats">
${statCard('Assets in vaults', perAssetLines(totals, r => r.assetsTotal) + usdLine(totals, ctx, r => r.assetsTotal), 'Sum of AssetsTotal per asset. Unlike assets are never added together.')}
${statCard('Lent out', perAssetLines(totals, r => r.deployed) + usdLine(totals, ctx, r => r.deployed), 'AssetsTotal − AssetsAvailable per asset: value not held liquid in the vault.')}
${statCard('Vaults · brokers · loans', `<p class="vbig">${s.vaults.length.toLocaleString('en-US')} · ${s.brokers.length.toLocaleString('en-US')} · ${s.loans.length.toLocaleString('en-US')}</p><div class="facts">${countChips(counts)}</div>`, 'Vault, LoanBroker and Loan ledger entries read at the ledger shown below.')}
${statCard('Impaired · defaulted, last 30 days', `<p class="vbig">${imp30} · ${def30}</p><p class="meter-cap">From LoanManage transactions read. ${esc(LEDGER_FACT)}</p>`, 'Counts of LoanManage impair and default transactions found in broker account history.')}
</div>`;

  const assetRow = (r: AssetTotal) => `<tr id="asset-${esc(r.asset.code.replace(/[^A-Za-z0-9]/g, ''))}"><td>${assetCell(r.asset, ctx)}</td><td data-v="${r.vaults}">${r.vaults}</td><td data-v="${r.assetsTotal}">${esc(fmtAmt(r.assetsTotal))}</td><td data-v="${r.available}">${esc(fmtAmt(r.available))}</td><td data-v="${r.deployed}">${esc(fmtAmt(r.deployed))}</td><td data-v="${r.assetsTotal ? (r.deployed / r.assetsTotal) * 100 : -1}">${r.assetsTotal ? `${bar((r.deployed / r.assetsTotal) * 100, `${pct((r.deployed / r.assetsTotal) * 100)} lent out`)}<span class="meter-cap">${esc(pct((r.deployed / r.assetsTotal) * 100, 0))}</span>` : '<span class="muted">Empty</span>'}</td></tr>`;
  const ASSET_ROWS = 12;
  const assetRows = totals.slice(0, ASSET_ROWS).map(assetRow).join('');
  const assetRest = totals.length > ASSET_ROWS ? `<details class="fold"><summary>All ${totals.length} assets</summary><div class="fold-body"><div class="table-wrap"><table class="vsort"><tbody>${totals.slice(ASSET_ROWS).map(assetRow).join('')}</tbody></table></div></div></details>` : '';

  const ordered = orderVaults(s.vaults, brokersOf, loansOfVault);
  const vaultRows = ordered.slice(0, ROW_LIMIT).map(v => {
    const bs = brokersOf.get(v.id) ?? [];
    const one = bs.length === 1 ? bs[0] : null;
    const debtLimit = one ? (one.debtMaximum == null ? 'No limit' : fmtAmt(one.debtMaximum)) : bs.length ? `${bs.length} brokers` : '—';
    const dates = v.kind === 'closed-ended' ? `<span class="meter-cap">Sub. ends ${esc(etTime(v.subscriptionDate).replace(/,? \d+:\d+ [AP]M ET$/, ''))} · Redemption ${esc(etTime(v.redemptionDate).replace(/,? \d+:\d+ [AP]M ET$/, ''))}</span>` : '';
    return `<tr><td><a href="${esc(vaultPath(v.id))}"><code>${esc(shortId(v.id))}</code></a></td><td>${assetCell(v.asset, ctx)}</td><td data-v="${v.assetsTotal ?? ''}">${esc(fmtAmt(v.assetsTotal))}</td><td data-v="${v.assetsAvailable ?? ''}">${esc(fmtAmt(v.assetsAvailable))}</td><td data-v="${v.utilizationPct ?? -1}">${v.utilizationPct == null ? '<span class="muted">Empty</span>' : `${bar(v.utilizationPct, `${pct(v.utilizationPct)} lent out`)}<span class="meter-cap">${esc(pct(v.utilizationPct, 0))}</span>`}</td><td data-v="${one?.coverVsMinimumPct ?? -1}">${one ? coverGauge(one) : bs.length ? `<span class="muted">${bs.length} brokers</span>` : '<span class="muted">No broker</span>'}</td><td>${esc(debtLimit)}</td><td data-v="${loansOfVault.get(v.id) ?? 0}">${loansOfVault.get(v.id) ?? 0}</td><td>${phaseChip(v)}${dates}</td></tr>`;
  }).join('');

  const brokerOrdered = [...s.brokers].sort((a, b) => (loansOf.get(b.id)?.length ?? 0) - (loansOf.get(a.id)?.length ?? 0) || (b.prevLedger ?? 0) - (a.prevLedger ?? 0));
  const brokerRows = brokerOrdered.slice(0, ROW_LIMIT).map(b => {
    const headroomPct = b.debtMaximum ? ((b.debtTotal ?? 0) / b.debtMaximum) * 100 : null;
    return `<tr><td><a href="${esc(brokerPath(b.id))}"><code>${esc(shortId(b.id))}</code></a></td><td><a href="${esc(vaultPath(b.vaultId))}"><code>${esc(shortId(b.vaultId))}</code></a></td><td>${assetCell(b.asset, ctx)}</td><td data-v="${b.debtTotal ?? ''}">${esc(fmtAmt(b.debtTotal))}</td><td data-v="${headroomPct ?? -1}">${b.debtMaximum == null ? 'No limit' : `${bar(headroomPct, `${pct(headroomPct)} of debt limit used`)}<span class="meter-cap">${esc(pct(headroomPct, 0))} of ${esc(fmtAmt(b.debtMaximum))}</span>`}</td><td data-v="${b.coverVsMinimumPct ?? -1}">${coverGauge(b)}</td><td><div class="facts">${countChips(loanCounts(loansOf.get(b.id) ?? []))}</div></td><td data-v="${b.managementFeePct ?? ''}">${esc(pct(b.managementFeePct, 3))}</td></tr>`;
  }).join('');

  const more = (n: number, what: string) => (n > ROW_LIMIT ? `<p class="meter-cap">Showing ${ROW_LIMIT} of ${n.toLocaleString('en-US')} ${what}, ordered by number of loans, then most recent ledger activity. Full list: <a href="/api/vaults">/api/vaults</a>.</p>` : '');
  const asOf = `<p class="asof">${esc(NET_LABEL[net])} ledger ${esc(s.ledgerIndex ?? '—')} · read ${esc(etTime(s.updatedAt))}${s.complete ? '' : ' · <b>partial read: some objects not yet read this cycle</b>'}${ctx.lastError ? ` · <strong class="fail">refresh failed: ${esc(ctx.lastError)}</strong>` : ''}</p>`;

  const empty = !s.vaults.length;
  const body = `${VAULTS_CSS}${head}
<div class="facts vamend">${amendmentChips(s.amendments, net)}</div>
${asOf}
${empty ? `<div class="card"><p class="vbig">${inactive ? 'Not yet active on mainnet' : 'No vaults found'}</p><p class="muted">${inactive ? `The SingleAssetVault amendment is not enabled on this network yet, so no vault can exist. Readings start when it is enabled.${s.amendments.filter(a => a.enabled === false && a.majorityAt).map(a => ` ${a.name}: majority since ${etTime(a.majorityAt)}; earliest activation ${etTime(new Date(Date.parse(a.majorityAt!) + 14 * 86400_000).toISOString())} if support holds.`).join('')}` : 'No Vault ledger entries were found at this ledger.'}</p></div>` : stats}
${empty ? '' : `<section class="vsec"><h2>By asset</h2><p class="meter-cap">One row per asset. Unlike assets are never added together.</p><div class="table-wrap"><table class="vsort"><thead><tr><th data-k="s">Asset</th><th data-k="n">Vaults</th><th data-k="n">Assets in vaults</th><th data-k="n">Still in vault</th><th data-k="n">Lent out</th><th data-k="n">Share lent</th></tr></thead><tbody>${assetRows}</tbody></table></div>${assetRest}</section>
<section class="vsec"><h2>Vaults</h2><div class="table-wrap"><table class="vsort"><thead><tr><th data-k="s">Vault</th><th data-k="s">Asset</th><th data-k="n">Total</th><th data-k="n">Still in vault</th><th data-k="n">Lent out</th><th data-k="n">Cover vs minimum</th><th>Debt limit</th><th data-k="n">Loans</th><th>Phase</th></tr></thead><tbody>${vaultRows}</tbody></table></div>${more(s.vaults.length, 'vaults')}</section>
<section class="vsec"><h2>Loan brokers</h2>${s.brokers.length ? `<div class="table-wrap"><table class="vsort"><thead><tr><th data-k="s">Broker</th><th data-k="s">Vault</th><th data-k="s">Asset</th><th data-k="n">Debt</th><th data-k="n">Debt limit used</th><th data-k="n">Cover vs minimum</th><th>Loans</th><th data-k="n">Mgmt fee</th></tr></thead><tbody>${brokerRows}</tbody></table></div>${more(s.brokers.length, 'brokers')}` : '<p class="muted">No LoanBroker entries found.</p>'}</section>`}
<section class="vsec"><h2>Impaired and defaulted loans</h2><p class="meter-cap">Readings from LoanManage transactions. ${esc(LEDGER_FACT)}</p>${timeline(s.events.filter(e => e.kind === 'Impaired' || e.kind === 'Defaulted' || e.kind === 'Unimpaired'), ctx, 25)}</section>
${faqFold()}
<details class="fold"><summary>How these readings work</summary><div class="fold-body">${methodNote()}</div></details>
<p class="cite">Cite as: ReserveWatch, ${esc(OVERVIEW_H1.replace(/\.$/, ''))}, ${esc(NET_LABEL[net])} ledger ${esc(s.ledgerIndex ?? '')}, read ${esc(s.updatedAt.slice(0, 10))}. ${esc(NOT_ADVICE)}</p>
<script>${SORT_JS}</script>`;
  return { title: OVERVIEW_TITLE, description: OVERVIEW_DESCRIPTION, path: VAULTS_PATH, noindex: isTestNetwork(net), jsonLd: [ld.crumbs, ld.dataset, ld.faq], body };
}

export function methodNote(): string {
  return `<p>ReserveWatch reads Vault, LoanBroker and Loan ledger entries from public XRPL servers (ledger_data, ledger_entry, account_tx, feature). Nothing is signed and no funds are held.</p>
<ul><li><b>Still in vault</b> is AssetsAvailable. <b>Lent out</b> is AssetsTotal − AssetsAvailable.</li>
<li><b>Minimum cover</b> is DebtTotal × CoverRateMinimum (rates are stored in 1/10 basis points). The gauge compares CoverAvailable with it.</li>
<li><b>Debt limit</b> is DebtMaximum. 0 on ledger means no limit.</li>
<li><b>Late</b> means the next payment due date has passed at the reading time. <b>Impaired</b> and <b>Defaulted</b> are the on-ledger Loan flags set by LoanManage.</li>
<li>XRP amounts are converted from drops. MPT amounts are raw units. Amounts in different assets are never added together. A USD-equivalent is shown only when every asset has a price source.</li>
<li>${esc(LEDGER_FACT)} ${esc(NOT_ADVICE)}</li></ul>
<p>Specs: <a href="https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html">XLS-65 Single Asset Vault</a> · <a href="https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html">XLS-66 Lending Protocol</a>.</p>`;
}

// ---------- Detail pages ----------
function block(title: string, inner: string, explain: string[]): string {
  return `<section class="panel"><h2>${esc(title)}</h2>${inner}<details class="fold"><summary>Explanation</summary><div class="fold-body">${explain.map(p => `<p>${p}</p>`).join('')}</div></details></section>`;
}
function loansTable(loans: LoanReading[], ctx: VaultsCtx): string {
  if (!loans.length) return '<p class="muted">No Loan entries on this broker at this ledger.</p>';
  const rows = loans.map(l => `<tr><td><code title="${esc(l.id)}">${esc(shortId(l.id))}</code></td><td>${statusChip(l.status)}</td><td data-v="${l.principalOutstanding ?? ''}">${esc(fmtAmt(l.principalOutstanding))}</td><td data-v="${l.interestRatePct ?? ''}">${esc(pct(l.interestRatePct, 3))}</td><td>${l.status === 'Defaulted' || l.status === 'Repaid' ? '—' : esc(etTime(l.nextPaymentDue))}</td><td>${l.status === 'Defaulted' || l.status === 'Repaid' ? '—' : esc(etTime(l.graceEnds))}</td><td data-v="${l.paymentsRemaining ?? ''}">${esc(l.paymentsRemaining ?? '—')}</td><td>${esc(dur(l.paymentIntervalSec))}</td><td>${esc(etTime(l.startDate))}</td><td>${txLink(ctx.network, l.prevTx, 'last tx')}</td></tr>`).join('');
  return `<div class="table-wrap"><table class="vsort"><thead><tr><th>Loan</th><th data-k="s">Status</th><th data-k="n">Principal outstanding</th><th data-k="n">Rate</th><th>Next due</th><th>Grace ends</th><th data-k="n">Payments left</th><th>Interval</th><th>Start</th><th>Source</th></tr></thead><tbody>${rows}</tbody></table></div><script>${SORT_JS}</script>`;
}

export function vaultDetailPage(ctx: VaultsCtx, v: VaultReading, hist: ObjectHistory, ld: (title: string, description: string, path: string) => object[]): Rendered {
  const s = ctx.snap!;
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
    ['<b>Still in vault</b> is AssetsAvailable. <b>Lent out</b> is AssetsTotal − AssetsAvailable.', `<b>Paper loss</b> is LossUnrealized, set when a loan is impaired. ${esc(LEDGER_FACT)}`]);
  const controls = block('Controls', `<div class="facts">${phaseChip(v)}${v.private ? '<span class="chip tone-feature" title="Deposits are gated by a permissioned domain.">Private vault</span>' : '<span class="chip tone-feature">Public deposits</span>'}<span class="chip tone-feature" title="AssetsMaximum">${v.assetsMaximum == null ? 'No deposit cap' : `Cap ${esc(fmtAmt(v.assetsMaximum, v.asset))}`}</span></div>${v.kind === 'closed-ended' ? `<ul class="vdates"><li><b>Subscription ends</b> ${esc(etTime(v.subscriptionDate))}</li><li><b>Redemption opens</b> ${esc(etTime(v.redemptionDate))}</li></ul>` : ''}`,
    ['Phases come from SubscriptionDate and RedemptionDate on closed-ended vaults (XLS-65.4.4). Deposits close after Subscription; withdrawals open at Redemption.', 'Private vaults admit depositors through a permissioned domain (XLS-80).']);
  const identity = block('Identity', `<ul class="vids"><li><b>Vault ID</b> <code class="scrollcode">${esc(v.id)}</code></li><li><b>Owner</b> ${acctLink(ctx.network, v.owner)}</li><li><b>Pseudo-account</b> ${acctLink(ctx.network, v.account)}</li><li><b>Asset</b> ${assetCell(v.asset, ctx)}${token ? ` · <a href="${esc(token.href)}">ReserveWatch reading</a>` : ''}</li>${v.shareMptId ? `<li><b>Share MPT</b> <code class="scrollcode">${esc(v.shareMptId)}</code></li>` : ''}</ul>`,
    ['The pseudo-account holds the vault\'s assets. The owner created the vault. ReserveWatch does not identify the people behind any account.']);
  const brokerCards = brokers.map(b => `<article class="vbroker"><h3><a href="${esc(brokerPath(b.id))}">Broker ${esc(shortId(b.id))}</a></h3><p class="readout">Debt ${esc(fmtAmt(b.debtTotal, b.asset))} · ${b.debtMaximum == null ? 'no debt limit' : `limit ${esc(fmtAmt(b.debtMaximum, b.asset))}`}</p>${coverGauge(b)}<div class="facts">${countChips(loanCounts(s.loans.filter(l => l.brokerId === b.id)))}</div></article>`).join('') || '<p class="muted">No loan broker is attached to this vault.</p>';
  const body = `${VAULTS_CSS}${previewBanner(ctx.network)}<p class="crumb"><a href="${VAULTS_PATH}">Vault reserves</a></p>
<header class="card-top vhead"><div><h1>${esc(v.asset.code)} lending vault <code>${esc(shortId(v.id))}</code></h1><p class="card-sub">${esc(NET_LABEL[ctx.network])} · ${esc(v.kind)} · ${brokers.length} broker${brokers.length === 1 ? '' : 's'} · ${loans.length} loan${loans.length === 1 ? '' : 's'}</p></div><p class="supply"><b>${esc(fmtAmt(v.assetsTotal))}</b><span>${esc(v.asset.code)} total</span></p></header>
${notAdvice()}
<div class="panels">${market}${controls}${identity}</div>
<section class="panel vread"><h2>Readings</h2><div class="facts">${countChips(counts)}</div><p class="meter-cap">${esc(LEDGER_FACT)}</p>
<h3>Assets over time</h3>${lineChart(hist.series, ['Total assets', 'Still in vault'], v.asset.code, s.updatedAt)}${hist.truncated ? '<p class="meter-cap">Older transactions not read.</p>' : ''}
<h3>Brokers on this vault</h3><div class="vbrokers">${brokerCards}</div>
<h3>Loans</h3>${loansTable(loans, ctx)}
<h3>Status timeline</h3>${timeline(events, ctx)}</section>
<p class="muted">JSON: <a href="/api/vaults/xrpl/${esc(v.id)}">/api/vaults/xrpl/${esc(shortId(v.id))}…</a> · <a href="/methodology#vaults">Method</a> · Last change ${txLink(ctx.network, v.prevTx, 'source tx')}</p>
<p class="cite">Cite as: ReserveWatch, ${esc(v.asset.code)} lending vault ${esc(shortId(v.id))}, ${esc(NET_LABEL[ctx.network])} ledger ${esc(s.ledgerIndex ?? '')}, read ${esc(s.updatedAt.slice(0, 10))}. ${esc(NOT_ADVICE)}</p>`;
  return { title, description, path: vaultPath(v.id), noindex: isTestNetwork(ctx.network), jsonLd: ld(title, description, vaultPath(v.id)), body };
}

/** Keep the brand suffix only when it fits in 60 characters. */
function title60(core: string): string {
  return (core + ' · ReserveWatch').length <= 60 ? ' · ReserveWatch' : '';
}

export function brokerDetailPage(ctx: VaultsCtx, b: BrokerReading, hist: ObjectHistory, ld: (title: string, description: string, path: string) => object[]): Rendered {
  const s = ctx.snap!;
  const v = s.vaults.find(x => x.id === b.vaultId) ?? null;
  const loans = s.loans.filter(l => l.brokerId === b.id);
  const counts = loanCounts(loans);
  const core = `${titleCode(b.asset)} loan broker ${shortId(b.id)} · XRPL vault reserves`;
  const title = core + title60(core);
  const description = `XRPL vault reserves for ${b.asset.code.slice(0, 16)} loan broker ${shortId(b.id)}: debt ${fmtAmt(b.debtTotal)}, first-loss cover ${pct(b.coverVsMinimumPct, 0)} of minimum, ${loans.length} loan(s).`.slice(0, 155);
  const used = b.debtMaximum ? ((b.debtTotal ?? 0) / b.debtMaximum) * 100 : null;
  const events = [...hist.events].sort((a, x) => (x.ledger ?? 0) - (a.ledger ?? 0));
  const market = block('Market', `<p class="readout">Debt ${esc(fmtAmt(b.debtTotal, b.asset))} · ${b.debtMaximum == null ? 'no debt limit' : `headroom ${esc(fmtAmt(b.debtHeadroom, b.asset))}`}</p>${b.debtMaximum == null ? '' : `${bar(used, `${pct(used)} of debt limit used`)}<p class="meter-cap">${esc(pct(used, 1))} of the ${esc(fmtAmt(b.debtMaximum, b.asset))} debt limit used</p>`}<h3>First-loss cover vs minimum</h3>${b.coverRequired ? `<p class="readout">${esc(fmtAmt(b.coverAvailable, b.asset))} cover · minimum ${esc(fmtAmt(b.coverRequired, b.asset))}</p>` : ''}${coverGauge(b)}`,
    ['<b>Debt</b> is DebtTotal, owed to the vault. <b>Debt limit</b> is DebtMaximum; 0 on ledger means no limit.', `<b>Minimum cover</b> is DebtTotal × CoverRateMinimum. ${esc(LEDGER_FACT)}`]);
  const controls = block('Controls', `<ul class="vdates"><li><b>Minimum cover rate</b> ${esc(pct(b.coverRateMinimumPct, 3))}</li><li><b>Cover used on default (max)</b> ${esc(pct(b.coverRateLiquidationPct, 3))} of minimum</li><li><b>Management fee</b> ${esc(pct(b.managementFeePct, 3))} of interest</li></ul>`,
    ['CoverRateMinimum, CoverRateLiquidation and ManagementFeeRate are fixed when the broker is created (XLS-66). Rates are stored in 1/10 basis points.', 'On a default, up to minimum cover × CoverRateLiquidation is used before depositors absorb the rest.']);
  const identity = block('Identity', `<ul class="vids"><li><b>Broker ID</b> <code class="scrollcode">${esc(b.id)}</code></li><li><b>Vault</b> <a href="${esc(vaultPath(b.vaultId))}"><code>${esc(shortId(b.vaultId))}</code></a>${v ? ` · ${esc(v.asset.code)}` : ''}</li><li><b>Owner</b> ${acctLink(ctx.network, b.owner)}</li><li><b>Pseudo-account</b> ${acctLink(ctx.network, b.account)}</li><li><b>Asset</b> ${assetCell(b.asset, ctx)}</li></ul>`,
    ['The broker owner is the vault owner (XLS-66). ReserveWatch does not identify the people behind any account.']);
  const body = `${VAULTS_CSS}${previewBanner(ctx.network)}<p class="crumb"><a href="${VAULTS_PATH}">Vault reserves</a> · <a href="${esc(vaultPath(b.vaultId))}">Vault ${esc(shortId(b.vaultId))}</a></p>
<header class="card-top vhead"><div><h1>${esc(b.asset.code)} loan broker <code>${esc(shortId(b.id))}</code></h1><p class="card-sub">${esc(NET_LABEL[ctx.network])} · ${loans.length} loan${loans.length === 1 ? '' : 's'}</p></div><p class="supply"><b>${esc(fmtAmt(b.debtTotal))}</b><span>${esc(b.asset.code)} debt</span></p></header>
${notAdvice()}
<div class="panels">${market}${controls}${identity}</div>
<section class="panel vread"><h2>Readings</h2><div class="facts">${countChips(counts)}</div><p class="meter-cap">${esc(LEDGER_FACT)}</p>
<h3>Debt and cover over time</h3>${lineChart(hist.series, ['Debt', 'First-loss cover'], b.asset.code, s.updatedAt)}${hist.truncated ? '<p class="meter-cap">Older transactions not read.</p>' : ''}
<h3>Loans</h3>${loansTable(loans, ctx)}
<h3>Status timeline</h3>${timeline(events, ctx)}</section>
<p class="muted">JSON: <a href="/api/vaults/xrpl/broker/${esc(b.id)}">/api/vaults/xrpl/broker/${esc(shortId(b.id))}…</a> · <a href="/methodology#vaults">Method</a> · Last change ${txLink(ctx.network, b.prevTx, 'source tx')}</p>
<p class="cite">Cite as: ReserveWatch, ${esc(b.asset.code)} loan broker ${esc(shortId(b.id))}, ${esc(NET_LABEL[ctx.network])} ledger ${esc(s.ledgerIndex ?? '')}, read ${esc(s.updatedAt.slice(0, 10))}. ${esc(NOT_ADVICE)}</p>`;
  return { title, description, path: brokerPath(b.id), noindex: isTestNetwork(ctx.network), jsonLd: ld(title, description, brokerPath(b.id)), body };
}

/** Homepage tile, placed below the core commodity content. */
export function homeTile(snap: VaultsSnapshot | null): string {
  const n = snap?.vaults.length ?? 0;
  const sav = snap?.amendments.find(a => a.name === 'SingleAssetVault');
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
  return `Vault reserves (XRPL lending vaults, XLS-65/XLS-66), ledger ${snap.ledgerIndex}: ${snap.vaults.length} vaults, ${snap.brokers.length} loan brokers, ${snap.loans.length} loans (${c.active} active, ${c.late} late, ${c.impaired} impaired, ${c.defaulted} defaulted). Per asset, never added together: ${totals.slice(0, 10).map(t => `${t.asset.code} ${fmtAmt(t.assetsTotal)} in vaults, ${fmtAmt(t.deployed)} lent out`).join('; ')}. ${LEDGER_FACT} ${NOT_ADVICE}`;
}

export const VAULTS_CSS = `<style>
.vnotice{font-size:.92rem}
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
