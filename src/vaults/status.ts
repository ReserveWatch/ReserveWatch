// Public, indexable /vaults pre-launch status page. Served only while VAULTS_NETWORK is unset.
// When VAULTS_NETWORK=mainnet, the live vault section replaces this page.
import { etTime, NOT_ADVICE, VAULTS_CSS, VAULTS_PATH, type Rendered } from './pages.js';
import type { Locale } from '../i18n/locales.js';
import { ui } from '../i18n/ui.js';
import { AMENDMENT_MAJORITY_DAYS, type AmendmentReading, type MainnetAmendment } from './amendments.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const STATUS_TITLE = 'XRPL lending vault amendment status · ReserveWatch';
export const STATUS_H1 = 'XRPL lending vaults are not yet active on mainnet.';
export const STATUS_DESCRIPTION = 'Live XRPL status for Single Asset Vault and Lending Protocol amendments, with earliest activation times if the majority holds. Not advice.';
export const LEARN_LOANS_PATH = '/learn/xrpl-lending-loans-collateral';

const SPEC: Record<string, { label: string; xls: string; href: string }> = {
  SingleAssetVault: { label: 'Single Asset Vault', xls: 'XLS-65', href: 'https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html' },
  LendingProtocol: { label: 'Lending Protocol', xls: 'XLS-66', href: 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html' },
  LendingProtocolV1_1: { label: 'Lending Protocol V1.1', xls: 'XLS-66.4', href: 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol/66.4-lending-protocol-v1_1/66.4.2-closed-ended-loan-gates.html' },
};

function stateWords(a: MainnetAmendment): { label: string; cls: string } {
  if (a.enabled === true) return { label: 'Enabled on mainnet', cls: 'st-active' };
  if (a.enabled === false && a.majorityAt) return { label: 'Majority held, not yet enabled', cls: 'st-phase' };
  if (a.enabled === false) return { label: 'No majority', cls: 'st-gap' };
  return { label: 'Not measured', cls: 'st-gap' };
}

function originNote(r: AmendmentReading): string {
  if (r.origin === 'live') return `Live reading from the public rippled feature method${r.source ? ` (${esc(r.source)})` : ''}.`;
  if (r.origin === 'cache') return 'Cached reading of the public rippled feature method. A fresh reading is being attempted.';
  return 'Live rippled feature status was not available. This fallback shows no majority and no activation date. It is not a live reading, and it does not restore a withdrawn majority.';
}

export const STATUS_FAQ: { q: string; a: string }[] = [
  {
    q: 'When can XRPL lending vaults exist on mainnet?',
    a: 'A vault can exist only after the SingleAssetVault amendment is enabled. The Lending Protocol amendments are required for loan brokers and loans. Each amendment activates no earlier than 14 days after it reaches majority, and only if that majority holds. One lost vote resets the 14-day clock. ReserveWatch reads this status from the public feature method; it does not set or guarantee the dates.',
  },
  {
    q: 'What will ReserveWatch publish when the amendments activate?',
    a: 'A method page, daily hashed snapshots, a free JSON API, MCP tools for AI agents, and the vault data under a CC BY 4.0 licence. Pages and API responses are ledger readings, not an audit or a safety rating. Until activation those endpoints are not served.',
  },
  {
    q: 'Are XRPL lending loans collateralized on the ledger?',
    a: 'No. XLS-66 loans carry no on-ledger collateral. They rely on off-ledger underwriting and broker terms, and on optional first-loss cover deposited by the broker. First-loss cover is not loan collateral.',
  },
];

export function vaultsStatusPage(reading: AmendmentReading, nowIso = new Date().toISOString()): Rendered {
  const rows = reading.amendments.map(a => {
    const spec = SPEC[a.name] ?? { label: a.name, xls: '', href: '' };
    const st = stateWords(a);
    const earliest = a.enabled ? 'Already enabled' : a.earliestActivationAt ? etTime(a.earliestActivationAt) : 'Not measured (no majority time)';
    return `<tr>
<td><b>${esc(spec.label)}</b><div class="meter-cap"><code>${esc(a.name)}</code>${spec.xls ? ` · <a href="${esc(spec.href)}" target="_blank" rel="noopener">${esc(spec.xls)}</a>` : ''}</div></td>
<td><span class="chip ${st.cls}">${esc(st.label)}</span></td>
<td>${a.majorityAt ? esc(etTime(a.majorityAt)) : '<span class="muted">No majority</span>'}</td>
<td>${esc(earliest)}</td>
</tr>`;
  }).join('');
  const asOf = etTime(reading.asOf);
  const body = `${VAULTS_CSS}<div class="legal legal-wide">
<h1>${esc(STATUS_H1)}</h1>
<p class="lede">ReserveWatch will publish on-chain reserve health for XRPL lending vaults when the XRP Ledger amendments that create them are enabled on mainnet. Until then this page reports amendment status only. ${esc(NOT_ADVICE)}</p>
<h2 id="status">Amendment status</h2>
<p>Status is read from the public rippled <code>feature</code> method. Activation needs 80% of validators for ${AMENDMENT_MAJORITY_DAYS} consecutive days. The earliest times below hold only if the majority holds. One lost vote resets the 14-day clock. These are not guaranteed launch times, and ReserveWatch does not control them.</p>
<div class="table-wrap"><table><thead><tr><th>Amendment</th><th>Majority status</th><th>Majority since</th><th>Earliest activation</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<p class="vprov">${esc(originNote(reading))} As of ${esc(asOf)}. Page rendered ${esc(etTime(nowIso))}.</p>
<h2 id="publish">What ReserveWatch will publish at activation</h2>
<p>When <code>SingleAssetVault</code> is enabled on mainnet, this page is replaced by the live vault section. ReserveWatch will then publish:</p>
<ul>
<li><b>Method</b> at <code>/vaults/method</code> — how readings are taken, the neutrality policy, and the corrections policy.</li>
<li><b>Daily snapshots</b> at <code>/vaults/snapshots</code> — one canonical JSON file per UTC day, with a SHA-256 hash chain, from complete readings only.</li>
<li><b>JSON API</b> at <code>/api/vaults/v1/*</code> — vaults, brokers, loans (including <code>collateral_asset: null</code>), the payment calendar, and the snapshot index.</li>
<li><b>MCP tools</b> at <code>/mcp</code> — the same facts, for AI agents, with no API key.</li>
<li><b>Licence</b> — those snapshot files, the free vault API and the vault MCP tools will be licensed <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</li>
</ul>
<p>Those URLs are not served yet. API docs, including the vault tools marked available at activation: <a href="/developers">/developers</a>.</p>
<h2 id="collateral">Loans and collateral</h2>
<p>XLS-66 lending loans carry no on-ledger collateral. They rely on off-ledger underwriting and broker terms, and on optional first-loss cover held by the broker. First-loss cover is not loan collateral. ReserveWatch will read what is on the ledger; it will not verify a vault, a reserve, or an audit, and it will not treat a loan as having on-ledger collateral. <a href="${LEARN_LOANS_PATH}">Explainer: XRPL lending loans and collateral</a>.</p>
<p class="notice"><b>${esc(NOT_ADVICE)}</b> This is a status page for public ledger amendments, not a listing of vaults and not a forecast. See the <a href="/disclaimer">disclaimer</a>.</p>
</div>`;
  return { title: STATUS_TITLE, description: STATUS_DESCRIPTION, path: VAULTS_PATH, noindex: false, jsonLd: [], body };
}

/** Compact homepage tile pointing at the pre-launch status page. */
export function statusHomeTile(reading: AmendmentReading, locale: Locale = 'en'): string {
  const sav = reading.amendments.find(a => a.name === 'SingleAssetVault');
  const lp = reading.amendments.find(a => a.name === 'LendingProtocol');
  const savWhen = sav?.enabled ? 'SingleAssetVault is enabled.' : sav?.earliestActivationAt ? `SingleAssetVault: no earlier than ${etTime(sav.earliestActivationAt)} if the majority holds.` : 'SingleAssetVault: earliest activation not measured.';
  const lpWhen = lp?.enabled ? 'LendingProtocol is enabled.' : lp?.earliestActivationAt ? `LendingProtocol: no earlier than ${etTime(lp.earliestActivationAt)} if the majority holds.` : '';
  if (locale !== 'en') {
    const u = ui(locale);
    const inactive = sav?.enabled ? savWhen : u.vaultInactive;
    return `<section class="card vtile" style="margin-top:24px"><h2 class="vtile-h" style="font-size:1.25rem;margin:0 0 4px"><a href="${VAULTS_PATH}" style="text-decoration:none">${esc(u.vaultTitle)}: XRPL</a></h2><p class="muted" style="margin:0">${esc(inactive)}. ${esc(savWhen)}${lpWhen ? ` ${esc(lpWhen)}` : ''} ${esc(u.notAdvice)}</p></section>`;
  }
  return `<section class="card vtile" style="margin-top:24px"><h2 class="vtile-h" style="font-size:1.25rem;margin:0 0 4px"><a href="${VAULTS_PATH}" style="text-decoration:none">Vault reserves: XRPL lending vaults</a></h2><p class="muted" style="margin:0">Not yet active on mainnet. ${esc(savWhen)}${lpWhen ? ` ${esc(lpWhen)}` : ''} ${esc(NOT_ADVICE)}</p></section>`;
}
