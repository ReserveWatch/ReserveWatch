// Public, indexable /vaults pre-launch status page. Served only while VAULTS_NETWORK is unset.
// When VAULTS_NETWORK=mainnet, the live vault section replaces this page.
import { etTime, NOT_ADVICE, VAULTS_CSS, VAULTS_PATH, type Rendered } from './pages.js';
import type { Locale } from '../i18n/locales.js';
import { ui } from '../i18n/ui.js';
import { AMENDMENT_MAJORITY_DAYS, type AmendmentReading, type MainnetAmendment } from './amendments.js';
import {
  cachedVotes, historyWithLive, ledgerUrl, SOURCE_LINKS, VOTE_RULE_PLAIN, RIPPLED_RULE_URL, VOTES_SOURCE_PAGE,
  type VotesReading,
} from './votes.js';
import { HISTORY_SCANNED_FROM } from './votes-history.js';
import { cachedRelated, CLEANUP_KNOWN_URL, CLEANUP_SPEC_URL, RELATED_CLEANUP, RELATED_V1_2, V1_2_KNOWN_URL, type RelatedReading } from './related.js';
import { dailyVoteChart, loadDailyVotes, type DailyVoteFile } from './daily-votes.js';
import { cachedValidators, VALIDATOR_SOURCE_PAGE, type ValidatorReading } from './validators.js';
import { cachedMajorityScan, type MajorityScan } from './majority-scan.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const STATUS_TITLE = 'XRPL lending amendment votes and status · ReserveWatch';
export const STATUS_H1 = 'XRPL lending vaults are not yet active on mainnet.';
export const STATUS_DESCRIPTION = 'Live validator votes for the XRPL Single Asset Vault and Lending Protocol amendments against the votes needed, with dated majority history. Not advice.';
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
    q: 'How many validator votes does an XRPL amendment need?',
    a: 'More than 80% of the trusted validators that rippled heard in the latest tally, held for 14 days in a row. rippled takes 80% of the validators heard, rounds down, and requires strictly more votes than that. With 35 validators, 80% is 28, so 29 yes votes are needed. XRPScan\'s API field named threshold shows 28, which is the number a count must beat, not the number needed.',
  },
  {
    q: 'Why did the XRPL lending amendments lose their majority?',
    a: 'All three lost their majority on Dec 1, 2026 (ledger 108,697,601, 11:51 AM ET). At 11:57 AM ET XRP Ledger Operations said on X that a final round of formal verification of the Lending Protocol found issues to fix, and that the fixes need independent review. The amendments are not enabled and no activation date has been published. ReserveWatch reports the vote counts and the dates; it does not set or predict them.',
  },
  {
    q: 'Are XRPL lending loans collateralized on the ledger?',
    a: 'No. XLS-66 loans carry no on-ledger collateral. They rely on off-ledger underwriting and broker terms, and on optional first-loss cover deposited by the broker. First-loss cover is not loan collateral.',
  },
];

const EVENT_WORDS = { gained_majority: 'Gained a majority', lost_majority: 'Lost its majority' } as const;

function votesSection(votes: VotesReading, reading: AmendmentReading, scan: MajorityScan): string {
  const rows = votes.counts.map(c => {
    const spec = SPEC[c.name] ?? { label: c.name, xls: '', href: '' };
    const a = reading.amendments.find(x => x.name === c.name);
    const ledgerMajority = a?.enabled === true ? 'Enabled' : a?.enabled === false ? (a.majorityAt ? 'Majority held' : 'No majority') : 'Not measured';
    const nm = (n: number | null) => (n === null ? '<span class="muted">Not measured</span>' : String(n));
    return `<tr>
<td><b>${esc(spec.label)}</b><div class="meter-cap"><code>${esc(c.name)}</code></div></td>
<td>${nm(c.yes)}${c.validators !== null ? ` of ${c.validators}` : ''}</td>
<td>${nm(c.needed)}</td>
<td>${nm(c.short)}</td>
<td>${esc(ledgerMajority)}</td>
</tr>`;
  }).join('');
  const measured = votes.origin !== 'none';
  const note = votes.origin === 'live'
    ? `Vote counts read from the <a href="${esc(VOTES_SOURCE_PAGE)}" target="_blank" rel="noopener">XRPScan</a> public amendments API at ${esc(etTime(votes.asOf))}. XRPScan relays the tally of its rippled node.`
    : votes.origin === 'cache'
      ? `Last good reading of the XRPScan public amendments API, taken ${esc(etTime(votes.asOf))}. A fresh reading is being attempted.`
      : 'The vote count source did not answer, so counts show Not measured. They are never estimated.';
  const hist = historyWithLive(reading).slice().reverse().map(h => `<tr>
<td>${esc(etTime(h.closeTimeUtc))}</td>
<td><code>${esc(h.amendment)}</code></td>
<td>${esc(EVENT_WORDS[h.event])}</td>
<td>${h.ledgerIndex > 0 ? `<a href="${esc(ledgerUrl(h.ledgerIndex))}" target="_blank" rel="noopener">${h.ledgerIndex.toLocaleString('en-US')}</a>` : '<span class="muted">Not recorded yet</span>'}</td>
</tr>`).join('');
  return `<h2 id="votes">Validator votes against the count needed</h2>
<p>Yes votes are validators that voted for the amendment in the latest tally. They are shown against the votes needed for a majority. ${measured ? '' : 'No count is shown until the source answers. '}${reading.amendments.some(x => x.enabled === true) ? 'At least one of the three amendments is now enabled on mainnet; see the status table above.' : 'None of the three amendments is enabled, and no activation date exists.'}</p>
<div class="table-wrap"><table><thead><tr><th>Amendment</th><th>Yes votes</th><th>Votes needed</th><th>Short by</th><th>Majority on ledger</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<p class="vprov">${note}</p>
<h3 id="rule">How many votes are needed</h3>
<p>${esc(VOTE_RULE_PLAIN)} Source: <a href="${esc(RIPPLED_RULE_URL)}" target="_blank" rel="noopener">rippled AmendmentTable.cpp</a>, which sets the threshold to 80 percent of the validators heard, rounded down, and passes an amendment only when its votes are greater than that. The XRPL documentation says the same in words: more than 80% support, held for two weeks.</p>
<h2 id="history">Majority history</h2>
<p>When each amendment gained or lost a majority, read from the EnableAmendment pseudo-transaction in the named mainnet ledger. ${historyCheckSentence(scan)} Times are Eastern. Each row links to the ledger.</p>
<div class="table-wrap"><table><thead><tr><th>Time</th><th>Amendment</th><th>Event</th><th>Ledger</th></tr></thead><tbody>
${hist}
</tbody></table></div>
<p><b>Downloads:</b> <a href="/api/amendments/history.csv">history.csv</a> · <a href="/api/amendments/history.json">history.json</a> · <a href="/api/amendments">status and history JSON</a>. MCP tool: <code>get_amendment_status</code> at <code>/mcp</code>. Free, no key.</p>
<h3 id="reason">Why the majorities were lost, and what is next</h3>
<p>On Dec 1, 2026 all three amendments lost their majority in ledger 108,697,601. About seven minutes later, at 11:57 AM ET, XRP Ledger Operations posted on X that the final round of formal verification of the Lending Protocol found issues to fix, and that the fixes need independent review (<a href="${esc(SOURCE_LINKS.xrplOperationsPost.url)}" target="_blank" rel="noopener">post</a>). Related public code changes: <a href="${esc(SOURCE_LINKS.xrpld350.url)}" target="_blank" rel="noopener">xrpld 3.5.0</a>, released Dec 4, and <a href="${esc(SOURCE_LINKS.rippledPr8852.url)}" target="_blank" rel="noopener">rippled PR #8852</a>, merged Dec 8. xrpl.org lists <code>LendingProtocolV1_2</code> separately, as in development; see Related amendments. ReserveWatch is not affiliated with Ripple, the XRPL Foundation or the authors of those changes, and it does not set or predict dates.</p>`;
}

function historyCheckSentence(scan: MajorityScan): string {
  const through = scan.throughLedger.toLocaleString('en-US');
  if (!scan.complete) {
    return `History checked ${esc(scan.checkedOn)}, covering every flag ledger since Sep 15, 2026 (ledger ${HISTORY_SCANNED_FROM.ledgerIndex.toLocaleString('en-US')}) through ledger ${through}. A newer ledger scan has not finished, so the check date has not moved.`;
  }
  return `History checked ${esc(scan.checkedOn)} from mainnet flag ledgers, covering every flag ledger since Sep 15, 2026 (ledger ${HISTORY_SCANNED_FROM.ledgerIndex.toLocaleString('en-US')}) through ledger ${through}. No other majority change for these three amendments appears in that window unless a later row is listed.`;
}

function relatedState(a: RelatedReading['amendments'][number]): string {
  if (a.development) return 'In development';
  if (a.enabled === true) return 'Enabled on mainnet';
  if (a.enabled === false && a.majorityAt) return 'Majority held, not yet enabled';
  if (a.enabled === false) return 'No majority';
  return 'Not measured';
}

function relatedSection(related: RelatedReading): string {
  const rows = related.amendments.map(a => {
    const yes = a.development ? 'Not votable yet' : a.votes.yes === null ? '<span class="muted">Not measured</span>' : `${a.votes.yes}${a.votes.validators !== null ? ` of ${a.votes.validators}` : ''}`;
    const needed = a.development ? '—' : a.votes.needed === null ? '<span class="muted">Not measured</span>' : String(a.votes.needed);
    return `<tr>
<td><code>${esc(a.name)}</code></td>
<td>${esc(relatedState(a))}</td>
<td>${yes}</td>
<td>${needed}</td>
<td>${a.majorityAt ? esc(etTime(a.majorityAt)) : '<span class="muted">No majority time</span>'}</td>
</tr>`;
  }).join('');
  const source = related.origin === 'live'
    ? `Status read from the public rippled feature method${related.featureSource ? ` (${esc(related.featureSource)})` : ''}${related.votesSource ? ` and yes votes from the XRPScan amendments API` : ''}, at ${esc(etTime(related.asOf))}.`
    : related.origin === 'cache'
      ? `Last good reading of the related amendments, taken ${esc(etTime(related.asOf))}. A fresh reading is being attempted.`
      : 'The related-amendment sources did not answer, so status and counts show Not measured. They are never estimated.';
  return `<h2 id="related">Related amendments</h2>
<p><code>${RELATED_CLEANUP}</code> is a separate amendment from SingleAssetVault and the Lending Protocol. xrpl.org describes it as a collection of fixes, including Single Asset Vault and Lending Protocol fixes. For vaults, that page says the amendment charges the asset transfer fee when <code>VaultWithdraw</code> sends assets to a different account than the one withdrawing, as long as neither is the issuer; makes <code>VaultClawback</code> reject a holder that does not exist before charging the transaction fee; and rejects <code>VaultCreate</code>, <code>VaultSet</code>, and Lending Protocol amounts that are out of range for the asset. It also says the amendment enforces asset authorization on <code>LoanBrokerDelete</code>, waives the <code>CanTransfer</code> check on loan defaults and <code>LoanBrokerDelete</code>, and changes <code>LoanSet</code> to reject an overpayment charge of 100% or more. <a href="${CLEANUP_KNOWN_URL}" target="_blank" rel="noopener">xrpl.org known amendments</a>. XLS-66.6 states the Lending Protocol changes under the same amendment: a <code>LoanBroker</code> pseudo-account may own only its loans and its holding of the vault asset; <code>LoanBrokerSet</code> and <code>LoanSet</code> reject a value outside the range of the vault asset; <code>LoanSet</code> rejects overpayment rates that add up to 100% or more; and <code>LoanBrokerDelete</code> checks that remaining first-loss capital can be paid to the broker owner. <a href="${CLEANUP_SPEC_URL}" target="_blank" rel="noopener">XLS-66.6</a>. The status below is the live reading, including after the amendment is enabled.</p>
<p><code>${RELATED_V1_2}</code> is the name on the <a href="${V1_2_KNOWN_URL}" target="_blank" rel="noopener">xrpl.org known amendments</a> page. That page lists it as in development. xrpl.org says it extends LendingProtocolV1_1: new vaults use fixed-precision accounting, <code>VaultSet</code> requires <code>AssetsMaximum</code> to be exactly representable at the vault scale, loan brokers can use a permissioned domain through <code>DomainID</code>, and Single Asset Vault and Lending Protocol transactions can be inner transactions of a Batch. If a public vote tally later appears for this name, this table shows those live votes.</p>
<div class="table-wrap"><table><thead><tr><th>Amendment</th><th>Status</th><th>Yes votes</th><th>Votes needed</th><th>Majority since</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<p class="vprov">${source}</p>`;
}

function nativeNote(reading: AmendmentReading): string {
  const sav = reading.amendments.find(a => a.name === 'SingleAssetVault');
  const lp = reading.amendments.find(a => a.name === 'LendingProtocol');
  const v11 = reading.amendments.find(a => a.name === 'LendingProtocolV1_1');
  if (!sav || sav.enabled === null || !lp || lp.enabled === null || !v11 || v11.enabled === null) {
    return 'Native XLS-65 and XLS-66 vaults are ledger objects. Whether those objects can exist on mainnet is not measured on this reading, because the amendment status was not read.';
  }
  const lendingOn = lp.enabled === true && v11.enabled === true;
  if (sav.enabled === true && lendingOn) {
    return 'SingleAssetVault, LendingProtocol, and LendingProtocolV1_1 are enabled on this reading. A native XLS-65 vault is a Vault ledger object, and a native XLS-66 loan broker or loan is a LoanBroker or Loan ledger object. Those objects exist only because the amendments that define them are enabled. A product called a vault that is not one of those ledger objects is not a native XLS-65 or XLS-66 vault.';
  }
  const missing = [
    sav.enabled === true ? null : 'SingleAssetVault',
    lp.enabled === true ? null : 'LendingProtocol',
    v11.enabled === true ? null : 'LendingProtocolV1_1',
  ].filter(Boolean).join(', ');
  return `Native XLS-65 and XLS-66 vaults are ledger objects. A Vault entry can exist only after SingleAssetVault is enabled. A LoanBroker or Loan entry can exist only after the Lending Protocol amendments are enabled. On this reading, ${esc(missing)} ${missing.includes(',') ? 'are' : 'is'} not enabled, so those ledger objects are not created by an amendment that is still off. A product called a vault before the amendments that define these objects are enabled is not one of those ledger objects.`;
}

function validatorSection(validators: ValidatorReading): string {
  if (validators.origin !== 'live') {
    return `<h2 id="validators">Validator votes</h2>
<p>The validator vote table is unavailable. The public XRPScan validator registry did not answer, or UNL membership could not be determined, so no validator row is shown. An older table is not used in its place.</p>`;
  }
  const yesLine = validators.amendments.map(name => `${esc(name)} ${validators.yesCounts?.[name] ?? 'Not measured'}`).join('; ');
  const head = validators.amendments.map(name => `<th><code>${esc(name)}</code></th>`).join('');
  const body = validators.rows.map(row => {
    const cells = validators.amendments.map(name => {
      const vote = row.votes[name];
      const word = vote === 'yes' ? 'Yes' : vote === 'no' ? 'No' : 'Not measured';
      return `<td>${word}</td>`;
    }).join('');
    const label = row.domain ? `${esc(row.domain)}<div class="meter-cap"><code>${esc(row.masterKey)}</code></div>` : `<code>${esc(row.masterKey)}</code>`;
    const unl = row.unl.length ? esc(row.unl.join(', ')) : 'None listed';
    return `<tr><td>${label}</td><td>${unl}</td>${cells}</tr>`;
  }).join('');
  return `<h2 id="validators">Validator votes</h2>
<p>Each row is one validator XRPScan lists on a UNL, unl.xrplf.org or vl.ripple.com. These are the UNL-listed validators whose votes make up the tally. Yes means that validator's published amendment list includes the amendment. No means the list was read and does not include it. Yes counts for this table: ${yesLine}. Rows are ordered by domain, then master key. This table does not rank validators.</p>
<div class="table-wrap"><table><thead><tr><th>Validator</th><th>UNL listed by XRPScan</th>${head}</tr></thead><tbody>
${body}
</tbody></table></div>
<p class="vprov">Source: <a href="${esc(VALIDATOR_SOURCE_PAGE)}" target="_blank" rel="noopener">XRPScan validator registry</a>, read at ${esc(etTime(validators.asOf))}.</p>`;
}

export interface StatusExtras {
  related?: RelatedReading;
  daily?: DailyVoteFile;
  validators?: ValidatorReading;
  scan?: MajorityScan;
}

export function vaultsStatusPage(reading: AmendmentReading, nowIso = new Date().toISOString(), votes: VotesReading = cachedVotes(null), extras: StatusExtras = {}): Rendered {
  const related = extras.related ?? cachedRelated(null);
  const daily = extras.daily ?? loadDailyVotes(null);
  const validators = extras.validators ?? cachedValidators();
  const scan = extras.scan ?? cachedMajorityScan(null);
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
<p>Status is read from the public rippled <code>feature</code> method. Activation needs more than 80% of validators for ${AMENDMENT_MAJORITY_DAYS} consecutive days. The earliest times below hold only if the majority holds. One lost vote resets the 14-day clock. These are not guaranteed launch times, and ReserveWatch does not control them.</p>
<div class="table-wrap"><table><thead><tr><th>Amendment</th><th>Majority status</th><th>Majority since</th><th>Earliest activation</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<p class="vprov">${esc(originNote(reading))} As of ${esc(asOf)}. Page rendered ${esc(etTime(nowIso))}.</p>
${votesSection(votes, reading, scan)}
${relatedSection(related)}
<h2 id="daily-votes">Daily vote history</h2>
${dailyVoteChart(daily, ['SingleAssetVault', 'LendingProtocol', 'LendingProtocolV1_1', RELATED_CLEANUP, ...(related.amendments.some(a => a.name === RELATED_V1_2 && !a.development) ? [RELATED_V1_2] : [])])}
<p><b>Downloads:</b> <a href="/api/amendments/votes.csv">votes.csv</a> · <a href="/api/amendments/daily-votes">daily votes JSON</a>.</p>
${validatorSection(validators)}
<h2 id="native">Native ledger objects and other products called vaults</h2>
<p>${nativeNote(reading)}</p>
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
