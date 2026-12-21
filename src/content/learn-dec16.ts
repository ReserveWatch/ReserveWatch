// Answer pages for 16 December 2026. Figures come from the live reading when the
// server has one, otherwise from the latest frozen XRPL snapshot. A missing
// figure is "Not measured". Supplies are never added across ledgers.

import { TOKENS, type TokenDef } from '../config/tokens.js';
import { CHAIN_TOKENS, type ChainToken } from '../ledgers/registry.js';
import { SNAPSHOTS, type SnapToken } from './snapshots.js';
import { presentAttestation } from './attestations.js';
import { LEARN_GUIDES } from './learn.js';

interface TableCtx { liveTable?: string; asOf?: string }

export const LEARN_DEC16_ISO = '2026-12-16';
export const LEARN_DEC16_LINE = 'Last reviewed: Dec 16, 2026';

export const XRPL_GOLD_SLUG = 'check-xrpl-gold-token-backing';
export const STELLAR_GOLD_LIST_SLUG = 'stellar-gold-commodity-tokens';
export const XRPL_SILVER_SLUG = 'xrpl-silver-commodity-tokens';

const XRPL_GOLD_ORDER = ['meld-gld', 'assetiko-xaua', 'bpg-xau', 'unlisted-gold-rmeld'];
const STELLAR_GOLD_ORDER = ['stellar-vnxau', 'stellar-xaum', 'stellar-assetiko-xaua', 'stellar-wisdomtree-gold', 'stellar-zeam-xauz', 'stellar-unitedcoin-ucc', 'stellar-mintx-gold'];
const XRPL_SILVER_ORDER = ['assetiko-xaga', 'meld-slv'];

/** One token's reading. null means that field was not read. */
export interface LiveAnswer {
  supply: number | null;
  requireAuth: boolean | null;
  globalFreeze: boolean | null;
  clawback: boolean | null;
  noFreeze: boolean | null;
  pegPct: number | null;
  pegReliable: boolean | null;
  /** A price was read and was not graded. */
  pegThin: boolean | null;
  spotUnsupported: boolean | null;
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function ordered<T extends { id: string }>(rows: T[], order: string[]): T[] {
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length : i;
  };
  return [...rows].sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}

function series(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

const xrplGold = () => ordered(TOKENS.filter(t => t.metal === 'XAU'), XRPL_GOLD_ORDER);
const xrplSilver = () => ordered(TOKENS.filter(t => t.metal === 'XAG'), XRPL_SILVER_ORDER);
const stellarGold = () => ordered(CHAIN_TOKENS.filter(t => t.ledger === 'stellar' && t.classSlug === 'gold'), STELLAR_GOLD_ORDER);

function emptyAnswer(): LiveAnswer {
  return {
    supply: null, requireAuth: null, globalFreeze: null, clawback: null, noFreeze: null,
    pegPct: null, pegReliable: null, pegThin: null, spotUnsupported: null,
  };
}

function fromSnapshot(row: SnapToken): LiveAnswer {
  const thin = row.pegRawPct != null && !row.pegReliable || (row.hasPool && !row.pegReliable);
  return {
    supply: row.circulating,
    requireAuth: row.requireAuth,
    globalFreeze: row.globalFreeze,
    clawback: row.clawback,
    noFreeze: row.noFreeze,
    pegPct: row.pegRawPct,
    pegReliable: row.pegReliable,
    pegThin: thin,
    spotUnsupported: row.spotUsdPerToken == null && row.pegRawPct == null && !row.hasPool,
  };
}

function factFor(id: string, live: Map<string, LiveAnswer> | null): LiveAnswer {
  const row = live?.get(id);
  if (row) return row;
  const frozen = SNAPSHOTS[0]?.tokens.find(t => t.id === id);
  return frozen ? fromSnapshot(frozen) : emptyAnswer();
}

function amount(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return 'Not measured';
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

function onOff(v: boolean | null): string {
  if (v == null) return 'Not measured';
  return v ? 'on' : 'off';
}

function pegText(row: LiveAnswer): string {
  if (row.spotUnsupported) return 'Not measured';
  if (row.pegReliable && row.pegPct != null && Number.isFinite(row.pegPct)) {
    return `${row.pegPct.toLocaleString('en-US', { maximumFractionDigits: 2 })}% vs spot`;
  }
  if (row.pegThin || (row.pegPct != null && Number.isFinite(row.pegPct))) return 'not measurable';
  return 'Not measured';
}

function day(asOf: string): string {
  const d = (asOf || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toISOString().slice(0, 10);
}

function attestationCell(id: string, asOf: string): string {
  const view = presentAttestation(id, day(asOf));
  const label = view.label || 'Not measured';
  const reserve = view.reserveDate ? ` · reserve date ${esc(view.reserveDate)}` : '';
  const link = view.officialReportUrl
    ? ` · <a href="${esc(view.officialReportUrl)}" target="_blank" rel="noopener">Issuer report</a>`
    : '';
  return `${esc(label)}${reserve}${link}`;
}

function caption(asOf: string): string {
  return `<p class="muted">Table as of ${esc(day(asOf))}. A cell says Not measured when this table has no figure for it. Supply is the reading for this ledger only. It is not added to any other ledger. Attestation status is the registry label for the issuer's report on file. ReserveWatch has not checked any vault.</p>`;
}

function goldTable(live: Map<string, LiveAnswer> | null, asOf: string): string {
  const rows = xrplGold().map(t => {
    const fact = factFor(t.id, live);
    return `<tr>
<td><a href="/token/${esc(t.id)}">${esc(t.name)}</a></td>
<td>${esc(t.project)}</td>
<td><code>${esc(t.displayCode)}</code></td>
<td><code>${esc(t.issuer)}</code></td>
<td>${esc(amount(fact.supply))}</td>
<td>${attestationCell(t.id, asOf)}</td>
</tr>`;
  }).join('');
  return `<div class="table-wrap"><table>
<tr><th>Token</th><th>Issuer</th><th>Currency code</th><th>Issuer account</th><th>Supply</th><th>Attestation</th></tr>
${rows}
</table></div>
${caption(asOf)}`;
}

function goldFlags(live: Map<string, LiveAnswer> | null, asOf: string): string {
  const rows = xrplGold().map(t => {
    const fact = factFor(t.id, live);
    return `<tr>
<td><a href="/token/${esc(t.id)}">${esc(t.name)}</a></td>
<td>${onOff(fact.requireAuth)}</td>
<td>${onOff(fact.globalFreeze)}</td>
<td>${onOff(fact.clawback)}</td>
<td>${onOff(fact.noFreeze)}</td>
</tr>`;
  }).join('');
  return `<div class="table-wrap"><table>
<tr><th>Token</th><th>RequireAuth</th><th>Global Freeze</th><th>Clawback</th><th>NoFreeze</th></tr>
${rows}
</table></div>
<p class="muted">On means the flag was read and is set. Off means it was read and is not set. Not measured means this table has no flag reading. Clawback here is <code>lsfAllowTrustLineClawback</code>. As of ${esc(day(asOf))}.</p>`;
}

function stellarTable(live: Map<string, LiveAnswer> | null, asOf: string): string {
  const rows = stellarGold().map(t => {
    const fact = factFor(t.id, live);
    const account = t.issuer ? `<code>${esc(t.issuer)}</code>` : 'Not measured';
    return `<tr>
<td><a href="/token/${esc(t.id)}">${esc(t.name)}</a></td>
<td>${esc(t.project)}</td>
<td><code>${esc(t.displayCode)}</code></td>
<td>${account}</td>
<td>${esc(fact.supply === 0 ? '0 issued' : amount(fact.supply))}</td>
<td>${attestationCell(t.id, asOf)}</td>
</tr>`;
  }).join('');
  return `<div class="table-wrap"><table>
<tr><th>Token</th><th>Issuer</th><th>Asset code</th><th>Issuing account</th><th>Supply on Stellar</th><th>Attestation</th></tr>
${rows}
</table></div>
${caption(asOf)}`;
}

function silverTable(live: Map<string, LiveAnswer> | null, asOf: string): string {
  const rows = xrplSilver().map(t => {
    const fact = factFor(t.id, live);
    return `<tr>
<td><a href="/token/${esc(t.id)}">${esc(t.name)}</a></td>
<td>${esc(t.project)}</td>
<td><code>${esc(t.displayCode)}</code></td>
<td>${esc(amount(fact.supply))}</td>
<td>${esc(pegText(fact))}</td>
<td>${attestationCell(t.id, asOf)}</td>
</tr>`;
  }).join('');
  return `<div class="table-wrap"><table>
<tr><th>Token</th><th>Issuer</th><th>Currency code</th><th>Supply</th><th>Peg / market</th><th>Attestation</th></tr>
${rows}
</table></div>
${caption(asOf)}`;
}

/** HTML table for one answer page. `live` overrides the frozen snapshot per id. */
export function answerTableHtml(slug: string, live: Map<string, LiveAnswer> | null, asOf: string): string {
  if (slug === XRPL_GOLD_SLUG) return `${goldTable(live, asOf)}${goldFlags(live, asOf)}`;
  if (slug === STELLAR_GOLD_LIST_SLUG) return stellarTable(live, asOf);
  if (slug === XRPL_SILVER_SLUG) return silverTable(live, asOf);
  return '';
}

function tableOr(slug: string, c: TableCtx): string {
  return c.liveTable || answerTableHtml(slug, null, c.asOf || LEARN_DEC16_ISO);
}

function siteLink(url: string | undefined): string {
  if (!url) return '';
  const host = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return ` Issuer page on file: <a href="${esc(url)}">${esc(host)}</a>.`;
}

function goldNote(t: TokenDef): string {
  if (t.id === 'meld-gld') return 'Meld\'s token page says one GLD is one gram of gold. That is the issuer\'s statement. ReserveWatch has not checked the gold.';
  if (t.id === 'assetiko-xaua') return 'Read the issuer page for what Assetiko says the token represents and who may redeem. ReserveWatch has not checked the gold.';
  if (t.id === 'bpg-xau') return 'The token record links a GateHub support article that describes this token as delisted. That is the issuer\'s published statement. ReserveWatch has not checked a vault.';
  if (t.id === 'unlisted-gold-rmeld') return 'The token page can show Unverified listing when the project\'s published list does not include this account. That is a records conflict. It is not a fraud finding, and it does not say whether metal exists.';
  return 'This token is on the ReserveWatch XRPL gold list. ReserveWatch has not checked a vault.';
}

function silverNote(t: TokenDef): string {
  if (t.id === 'assetiko-xaga') return 'The issuer page on file describes XAGa. Read it for the issuer\'s own reserve wording. ReserveWatch has not checked the silver.';
  if (t.id === 'meld-slv') return 'Meld\'s token page says one SLV is one gram of silver. That is the issuer\'s statement. ReserveWatch has not checked the silver.';
  return 'This token is on the ReserveWatch XRPL silver list. ReserveWatch has not checked a vault.';
}

function stellarNote(t: ChainToken): string {
  const id = t.issuer
    ? `Classic asset <code>${esc(t.address)}</code>, issuing account <code>${esc(t.issuer)}</code>.`
    : `SEP-41 contract <code>${esc(t.address)}</code>. There is no classic issuing account, so the issuing-account cell says Not measured.`;
  if (t.id === 'stellar-vnxau') return `${id} VNX says one token is one gram of gold. Horizon's reading of this account can be 0 issued. That is a supply reading, not a missing cell, and it is not the Solana token at <a href="/token/solana-vnxau">/token/solana-vnxau</a>. The two supplies are not added.`;
  if (t.id === 'stellar-xaum') return `${id} Matrixdock says each token stands for one troy ounce. Classic Horizon AMM pools do not hold this contract, so that line on the token page says Not measured. The same project lists a separate Solana token at <a href="/token/solana-xaum">/token/solana-xaum</a>. The two supplies are not added.`;
  if (t.id === 'stellar-assetiko-xaua') return `${id} Assetiko says each XAUa is intended to represent one fine troy ounce of gold exposure, and that this Stellar asset is not the same token as <a href="/token/assetiko-xaua">XRPL XAUa</a>. ReserveWatch has not checked the gold.`;
  if (t.id === 'stellar-wisdomtree-gold') return `${id} WisdomTree lists this asset in its stellar.toml and says each token represents one troy ounce. ReserveWatch has not checked the gold.`;
  if (t.id === 'stellar-zeam-xauz') return `${id} Zeam lists this asset in its stellar.toml and says Zeam Gold is expressed in troy ounces and backed by Pax Gold and Tether Gold. The same file sets the anchor type to crypto. ReserveWatch has not checked that backing.`;
  if (t.id === 'stellar-unitedcoin-ucc') return `${id} United Coin's stellar.toml sets anchor_asset to XAU/480. ReserveWatch reads that as one token per 1/480 troy ounce. ReserveWatch has not checked the gold.`;
  if (t.id === 'stellar-mintx-gold') return `${id} MINTX says 1 GOLD equals 1 gram. MINTX also says the Horizon total includes pregenerated balances that are not client circulation. This table shows the Horizon supply and does not split those balances. ReserveWatch has not checked the gold.`;
  return `${id} ReserveWatch has not checked the gold.`;
}

const CHECK_XRPL_GOLD = {
  slug: XRPL_GOLD_SLUG,
  title: 'Check XRPL gold commodity backing · ReserveWatch',
  h1: 'How to check if an XRPL gold commodity token is backed',
  crumb: 'XRPL gold backing',
  description: 'How to check whether an XRPL gold commodity token is backed: supply and issuer flags on-chain, then the issuer attestation. Not a vault check.',
  blurb: 'On-chain supply and issuer flags, then the issuer\'s attestation. The ledger does not show the vault.',
  datePublished: LEARN_DEC16_ISO,
  dateModified: LEARN_DEC16_ISO,
  dateline: LEARN_DEC16_LINE,
  body: (c: TableCtx) => {
    const names = series(xrplGold().map(t => `${t.name} (${t.displayCode})`));
    return `<p class="notice"><b>To check whether a tokenized gold commodity token on the XRP Ledger is backed,</b> read the on-chain supply, the issuer account, and the issuer's flags, then compare that supply with the issuer's latest off-chain attestation. The ledger shows how many tokens exist and what the issuer account can do. Backing is shown only by the issuer's report, when one is published. ReserveWatch links those reports. It does not verify them, and it has not checked any vault. The gold commodity tokens ReserveWatch tracks on the XRP Ledger are ${esc(names)}.</p>
<p class="muted">Sources re-checked 16 December 2026 (2026-12-16): <a href="https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/ripplestate">RippleState (trust lines)</a>, <a href="https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/account-methods/gateway_balances">gateway_balances</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">Freezing tokens</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens">Clawing back tokens</a>, and <a href="https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/accountroot">AccountRoot flags</a>. Issuer report pages already stored for a tracked token are linked from the table and from <a href="/attestations">/attestations</a>.</p>

<h2>1. Find the issuer account and the currency code</h2>
<p>An XRPL token is the pair of an issuing account and a currency code. The code alone is not the token. Two accounts can issue the same code. Copy the account from the token page, or from the table below. The gold list on this site is also on <a href="/gold">/gold</a>.</p>

<h2>2. Read the outstanding supply</h2>
<p>Holders keep the token on trust lines. A trust line is a <a href="https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/ripplestate">RippleState</a> entry. The issuer's outstanding supply is the sum of those balances. <a href="https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/account-methods/gateway_balances">gateway_balances</a> returns that sum as obligations. ReserveWatch subtracts wallets the issuer says it controls, and shows the result as circulating supply. The number is a token count. It is not a count of bars.</p>
${tableOr(XRPL_GOLD_SLUG, c)}

<h2>3. Check the issuer flags</h2>
<p>The issuing account's <a href="https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/accountroot">AccountRoot</a> flags say what the issuer can do to the token. They do not say what it has done, and they do not describe a vault.</p>
<ul>
<li><b>RequireAuth.</b> The issuer must approve a trust line before it can hold the token.</li>
<li><b>Global Freeze.</b> The token cannot move between holders. Direct payments with the issuer can still occur. <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">The freezes page</a> describes this.</li>
<li><b>Clawback</b> (<code>lsfAllowTrustLineClawback</code>). The issuer can pull tokens back from a trust line. <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens">The clawback page</a> says the flag, once set, cannot be cleared, and it cannot be combined with NoFreeze. The comparison shows this as a Feature when it is on. The label does not say a clawback has happened.</li>
<li><b>NoFreeze.</b> The issuer has given up individual freeze and deep freeze. It can still turn Global Freeze on.</li>
</ul>
<p>A longer page, including other ledgers: <a href="/learn/clawback-freeze-trust-lines">clawback, freeze, and trust lines</a>. How ReserveWatch labels a reading: <a href="/methodology">methodology</a>.</p>

<h2>4. Find the latest attestation and compare it with supply</h2>
<p>The ledger does not store the issuer's reserve report. When ReserveWatch has a report on file, the table links it and shows the registry's freshness label and the reserve date. Compare that date, and any token count the report states for the XRP Ledger, with the supply in the table. The two numbers can differ because they are different dates, or because the report does not give a count for this ledger. A missing report is "Not published / none found", which is the registry label, not a guess at the metal. Dated rows for every tracked token are on <a href="/attestations">/attestations</a>. What the words mean: <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">attestation, audit, and proof of reserves</a>.</p>

<h2>5. Check the redemption terms</h2>
<p>A redemption term is the issuer's process for metal or cash. It is not the trading price, and a sentence that names redemption is not an attestation. <a href="/learn/commodity-token-redemption">How redemption differs from a trade</a>. For these tokens, read the issuer page linked from the token record. This page does not add a redemption minimum the issuer page does not state here.</p>

<h2>6. What this check does not prove</h2>
<p>There is no vault inspection in these steps. ReserveWatch does not visit a vault, count bars, or sign an attestation. A supply figure that matches a number in a report is not proof that the metal is there today. The report has a date, a firm, and a scope. The supply has a different time. Holders, flags, and an attestation are three different facts. Common questions are on the <a href="/faq">FAQ</a>.</p>

<h2>The tokens on this list</h2>
<ul>${xrplGold().map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> (${esc(t.displayCode)}).${siteLink(t.website)} ${goldNote(t)}</li>`).join('')}</ul>

<h2>Questions and answers</h2>
<h3>How do I check if a tokenized gold token on XRPL is backed?</h3>
<p>Read the issuer account and currency code, the outstanding supply from trust lines or gateway_balances, and the issuer flags. Then open the issuer's latest attestation, if one is published, and compare its date and stated amount with that supply. Finish by reading the redemption terms. None of those steps is a vault inspection.</p>
<h3>What does the XRP Ledger show about backing?</h3>
<p>It shows supply, holders on trust lines, and account flags such as RequireAuth, Global Freeze, clawback, and NoFreeze. It does not show bars in a vault. Backing is an off-chain report.</p>
<h3>Does a matching number prove the gold is there?</h3>
<p>No. A match between a report's stated amount and the on-chain supply is two figures that agree at the times they name. It is not a vault check, and ReserveWatch has not checked any vault.</p>
<h3>Which XRPL gold commodity tokens does ReserveWatch track?</h3>
<p>${esc(names)}. Each row is this ledger only. Supplies are not added to gold tokens on any other ledger.</p>
<h3>Where are the issuer reports?</h3>
<p>On <a href="/attestations">/attestations</a>, and in the table on this page when a report is on file. A token with no report on file says Not published / none found.</p>
<p class="muted">Related: <a href="/gold">Gold</a> · <a href="/attestations">Attestations</a> · <a href="/faq">FAQ</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/methodology">Methodology</a> · <a href="/token/meld-gld">Meld Gold GLD</a> · <a href="/token/assetiko-xaua">Assetiko XAUa</a> · <a href="/token/bpg-xau">BPG XAU</a> · <a href="/token/unlisted-gold-rmeld">Unverified GOLD</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`;
  },
  faq: () => [
    { q: 'How do I check if a tokenized gold token on XRPL is backed?', a: 'Read the issuer account and the currency code, then the outstanding supply from trust-line balances or gateway_balances, then the issuer flags (RequireAuth, Global Freeze, clawback, NoFreeze). Then open the issuer\'s latest attestation, if one is published, and compare its date and stated amount with that supply. Read the redemption terms as a separate document. The ledger shows supply and flags. It does not show a vault. ReserveWatch links reports it has on file and does not verify them.' },
    { q: 'What does on-chain data show about an XRPL gold commodity token?', a: 'It shows the issuing account, the currency code, the supply outstanding on trust lines, and account flags such as RequireAuth, Global Freeze, lsfAllowTrustLineClawback, and NoFreeze. Those are ledger facts. They are not a count of bars and not an attestation.' },
    { q: 'Where does the backing figure come from?', a: 'From the issuer\'s off-chain attestation or reserve report, when the issuer publishes one. ReserveWatch stores the reserve date, the firm, and a link when a report is on file. No report on file is labeled Not published / none found. That label is not a measurement of metal.' },
    { q: 'Does a supply figure that matches an attestation prove the gold is in a vault?', a: 'No. The supply is a token count at the time it was read. The attestation is a report on what its engagement covers, on its own date. A matching number is not a vault inspection. ReserveWatch has not checked any vault.' },
    { q: 'Which XRPL gold commodity tokens does ReserveWatch track?', a: `ReserveWatch tracks ${series(xrplGold().map(t => `${t.name} (${t.displayCode})`))}. Each supply is for the XRP Ledger only and is not added to another ledger.` },
  ],
};

const STELLAR_GOLD_LIST = {
  slug: STELLAR_GOLD_LIST_SLUG,
  title: 'Stellar gold commodity token list · ReserveWatch',
  h1: 'Gold commodity tokens on Stellar',
  crumb: 'Stellar gold list',
  description: 'Gold commodity tokens ReserveWatch tracks on Stellar, each supply on its own ledger. Solana VNXAU and XAUm are separate. Not a vault check.',
  blurb: 'The Stellar gold tokens on this site, listed one ledger at a time. Not the supply method page.',
  datePublished: LEARN_DEC16_ISO,
  dateModified: LEARN_DEC16_ISO,
  dateline: LEARN_DEC16_LINE,
  body: (c: TableCtx) => {
    const names = series(stellarGold().map(t => `${t.name} (${t.displayCode})`));
    return `<p class="notice"><b>The gold commodity tokens ReserveWatch tracks on Stellar</b> are ${esc(names)}. Each supply below is the Stellar figure only. VNXAU and XAUm also exist on Solana, as <a href="/token/solana-vnxau">Solana VNXAU</a> and <a href="/token/solana-xaum">Solana XAUm</a>. Those are separate ledger entries and are not added to the Stellar rows. A Stellar supply is a token count. It does not show that gold is in a vault. This page is the list. How a Stellar supply figure is built is on <a href="/learn/stellar-gold-supply">Stellar gold supply</a>.</p>
<p class="muted">Sources re-checked 16 December 2026 (2026-12-16): <a href="https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets">Stellar assets</a>, <a href="https://developers.stellar.org/docs/tokens/control-asset-access">Stellar asset-control flags</a>, and <a href="https://stellar.expert">stellar.expert</a>. Issuer pages already stored on the token records are linked below.</p>

<h2>The list</h2>
<p>The list is not a claim that no other gold token exists on Stellar. A token is added when the issuer's own page or stellar.toml names that contract or classic asset and Horizon returns the same code and issuer. The same names on <a href="/ledger/all">other ledgers</a> are different rows. The Stellar index is <a href="/ledger/stellar">/ledger/stellar</a>. Gold on every tracked ledger, still listed separately, is on <a href="/gold">/gold</a>.</p>
${tableOr(STELLAR_GOLD_LIST_SLUG, c)}

<h2>Notes on each token</h2>
<ul>${stellarGold().map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a>.${siteLink(t.website)} ${stellarNote(t)}</li>`).join('')}</ul>

<h2>How a Stellar gold token is issued</h2>
<p>A classic asset is issued by an account. Holders keep it on trustlines. The asset code and the issuing account together identify it. A SEP-41 token is a contract. It has a contract id, not a classic issuing account. <a href="https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets">Stellar's asset docs</a> describe both forms.</p>
<p><a href="https://developers.stellar.org/docs/tokens/control-asset-access">Authorization flags</a> sit on a classic issuing account. AUTH_REQUIRED means the issuer must approve a trustline. AUTH_REVOCABLE lets the issuer revoke that approval, which freezes the balance. AUTH_CLAWBACK_ENABLED lets the issuer claw back later trustlines, and the docs say it requires AUTH_REVOCABLE. AUTH_IMMUTABLE locks those authorization flags. The flags are issuer controls. They are not an event, and they are not a vault check. The same ideas on other ledgers: <a href="/learn/clawback-freeze-trust-lines">clawback, freeze, and trust lines</a>.</p>
<p>The supply on this page is the figure for Stellar alone. It is never summed with Solana, Ethereum, or the XRP Ledger, and two Stellar tokens are never summed with each other. VNX and MINTX say one gram. Matrixdock, Assetiko, WisdomTree, and Zeam describe a troy ounce. United Coin's stellar.toml sets anchor_asset to XAU/480, read here as 1/480 troy ounce. ReserveWatch does not convert one unit into another. A Horizon supply of 0 is labeled 0 issued. A cell with no reading says Not measured. That is not zero. The method, including Horizon fields and a SEP-41 <code>total_supply</code>, is on <a href="/learn/stellar-gold-supply">Stellar gold supply</a>. Open a row in <a href="https://stellar.expert">stellar.expert</a> to read the same public record.</p>

<h2>What the list does not show</h2>
<p>It does not show that gold sits with a custodian, that a report matches today's supply, or that a holder can redeem. Issuer reports on file are linked from the table and from <a href="/attestations">/attestations</a>. A report and a ledger supply are different facts. This page does not rank the tokens.</p>

<h2>Questions and answers</h2>
<h3>Which gold tokens are on Stellar?</h3>
<p>ReserveWatch tracks ${esc(names)}. That is the site's list, not a claim that the ledger has no others.</p>
<h3>What is the VNXAU supply on Stellar?</h3>
<p>It is the Stellar row in the table and on <a href="/token/stellar-vnxau">/token/stellar-vnxau</a>. A Horizon reading of 0 is labeled 0 issued. If that reading is missing, the cell says Not measured. A missing figure is not zero. It is not the Solana VNXAU supply, and the two are not added.</p>
<h3>Are Stellar XAUm and Solana XAUm one supply?</h3>
<p>No. They are separate ledger entries. <a href="/token/solana-xaum">Solana XAUm</a> is not part of the Stellar total. ReserveWatch does not add them.</p>
<h3>What do AUTH_REQUIRED, AUTH_REVOCABLE, and AUTH_CLAWBACK_ENABLED do?</h3>
<p>They are flags on a classic issuing account. AUTH_REQUIRED gates who may hold the asset. AUTH_REVOCABLE lets the issuer freeze a trustline by revoking authorization. AUTH_CLAWBACK_ENABLED lets the issuer claw back later trustlines. They do not show that gold is in a vault.</p>
<p class="muted">Related: <a href="/gold">Gold</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/ledger/all">All ledgers</a> · <a href="/token/stellar-vnxau">Stellar VNXAU</a> · <a href="/token/stellar-xaum">Stellar XAUm</a> · <a href="/token/stellar-assetiko-xaua">Stellar Assetiko XAUa</a> · <a href="/token/stellar-wisdomtree-gold">WisdomTree GOLD</a> · <a href="/token/stellar-zeam-xauz">Zeam XAUZ</a> · <a href="/token/solana-vnxau">Solana VNXAU</a> · <a href="/token/solana-xaum">Solana XAUm</a> · <a href="/learn/stellar-gold-supply">Stellar gold supply</a> · <a href="/attestations">Attestations</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`;
  },
  faq: () => [
    { q: 'Which gold tokens are on Stellar?', a: `ReserveWatch tracks ${series(stellarGold().map(t => `${t.name} (${t.displayCode})`))}. Each supply is the Stellar figure only. The list is not a claim that no other gold token exists on Stellar.` },
    { q: 'What is the VNXAU supply on Stellar?', a: 'It is the supply reading on the Stellar VNXAU row. A Horizon reading of 0 is labeled 0 issued. If that reading is missing, the page says Not measured. A missing figure is not zero. The Solana VNXAU supply is a different token and is not added to the Stellar figure.' },
    { q: 'Do VNXAU or XAUm supplies include other ledgers?', a: 'No. Stellar VNXAU and Solana VNXAU are separate entries. Stellar XAUm and Solana XAUm are separate entries. ReserveWatch lists each ledger on its own and does not add the supplies together.' },
    { q: 'How does Stellar issuance work for these gold tokens?', a: 'A classic asset is an asset code plus an issuing account, held on trustlines. Authorization flags on that account include AUTH_REQUIRED, AUTH_REVOCABLE, and AUTH_CLAWBACK_ENABLED. A SEP-41 token is a contract id, with no classic issuing account. The supply method is on the Stellar gold supply page.' },
    { q: 'Does a Stellar gold supply show that the gold is in a vault?', a: 'No. It is a token count from the public ledger. An attestation, when one is on file, is a separate report. ReserveWatch has not checked any vault.' },
  ],
};

const XRPL_SILVER = {
  slug: XRPL_SILVER_SLUG,
  title: 'Tokenized silver commodity tokens on XRPL · ReserveWatch',
  h1: 'Tokenized silver commodity tokens on the XRP Ledger',
  crumb: 'XRPL silver tokens',
  description: 'Tokenized silver commodity tokens on XRPL: supply, peg versus the silver spot price, and attestation status. Not a vault check.',
  blurb: 'The XRPL silver tokens on this site, with supply, peg, and attestation status.',
  datePublished: LEARN_DEC16_ISO,
  dateModified: LEARN_DEC16_ISO,
  dateline: LEARN_DEC16_LINE,
  body: (c: TableCtx) => {
    const names = series(xrplSilver().map(t => `${t.name} (${t.displayCode})`));
    const extras = xrplSilver().filter(t => !XRPL_SILVER_ORDER.includes(t.id)).map(t => t.name);
    const extraLine = extras.length ? ` Also on the list: ${esc(series(extras))}.` : '';
    return `<p class="notice"><b>The tokenized silver commodity tokens ReserveWatch tracks on the XRP Ledger</b> are ${esc(names)}.${extraLine} Each row is an XRPL supply, a peg or market reading when one was taken, and the attestation status on file. No silver commodity token is tracked on Solana. Stellar silver is a separate list and is not added to these XRPL rows. The supply is a token count. It does not show that silver is in a vault. ReserveWatch has not checked any vault.</p>
<p class="muted">Sources re-checked 16 December 2026 (2026-12-16): <a href="https://xrpl.org/docs/references/protocol/ledger-data/ledger-entry-types/ripplestate">RippleState (trust lines)</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">Freezing tokens</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens">Clawing back tokens</a>, <a href="https://xrpl.org/docs/concepts/tokens/decentralized-exchange/automated-market-makers">XRPL automated market makers</a>, and <a href="https://www.lbma.org.uk/prices-and-data/precious-metal-prices">LBMA precious metal prices</a>. Issuer pages already stored on the token records are linked below.</p>

<h2>The list</h2>
<p>The silver class page is <a href="/silver">/silver</a>. A token is this list when ReserveWatch tracks that issuer account and currency code. The list is not a claim that no other silver token exists on the XRP Ledger.</p>
${tableOr(XRPL_SILVER_SLUG, c)}

<h2>Notes on each token</h2>
<ul>${xrplSilver().map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> (${esc(t.displayCode)}). Issuer account <code>${esc(t.issuer)}</code>.${siteLink(t.website)} ${silverNote(t)}</li>`).join('')}</ul>

<h2>How to read an XRPL silver token</h2>
<p>The token sits on trust lines to one issuer, for one currency code. Outstanding supply is the sum of those balances, minus treasury wallets the issuer says it controls. The same account flags as any other XRPL token apply: RequireAuth, Global Freeze, clawback (<code>lsfAllowTrustLineClawback</code>), and NoFreeze. <a href="/learn/clawback-freeze-trust-lines">What those controls do</a>. They say nothing about a vault.</p>
<p>The peg column compares a trading price with the silver spot price, and only when the reading was graded. On the XRP Ledger that trading price is an AMM pool, or a DEX mid that is shown and not graded. <a href="/learn/xrpl-amm-commodity-tokens">How to read an AMM pool</a>. <a href="/learn/peg-vs-spot">Peg vs spot</a> is the comparison. A thin pool shows as not measurable, which means the gap was not graded. No price in this table shows as Not measured. <a href="https://www.lbma.org.uk/prices-and-data/precious-metal-prices">LBMA publishes a silver price</a> that many metal markets use as a reference. The figure ReserveWatch loads is the API price on the token page. It is not, by itself, a claim that the figure is that day's LBMA print. A gap from spot is a trading fact. It is not proof the silver is missing.</p>
<p>The attestation column is the registry label. When a report is on file, the cell links the issuer's page. Reports for every tracked token are on <a href="/attestations">/attestations</a>. An attestation is not the peg, and it is not a vault check.</p>

<h2>What the list does not prove</h2>
<p>It is not a vault check. A supply, a pool price, and an attestation are three different facts, with different times. None of them shows that silver is in a vault today. ReserveWatch has not checked any vault. Questions about the labels are on the <a href="/faq">FAQ</a>.</p>

<h2>Questions and answers</h2>
<h3>Which tokenized silver tokens are on XRPL?</h3>
<p>ReserveWatch tracks ${esc(names)}. No silver commodity token is tracked on Solana. Stellar silver is a separate list and is not added to these XRPL rows. Supplies are not added across ledgers.</p>
<h3>How do I read the supply?</h3>
<p>It is the sum of trust-line balances for that issuer and currency code, minus treasury wallets the issuer says it controls. If the cell says Not measured, this table has no supply reading. A missing figure is not zero.</p>
<h3>What does the peg column mean?</h3>
<p>It is the gap between the token's on-ledger trading price and the silver spot price, when that gap was graded. A thin market shows as not measurable. No price in the table shows as Not measured. The gap is not a vault check.</p>
<h3>Does an AMM price show that the silver is in a vault?</h3>
<p>No. An AMM price is the ratio of the two amounts in a pool. An attestation is a separate report. Neither one is a vault inspection.</p>
<p class="muted">Related: <a href="/silver">Silver</a> · <a href="/token/assetiko-xaga">Assetiko XAGa</a> · <a href="/token/meld-slv">Meld Gold SLV</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/xrpl-amm-commodity-tokens">XRPL AMM pools</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a> · <a href="/attestations">Attestations</a> · <a href="/faq">FAQ</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`;
  },
  faq: () => [
    { q: 'Which tokenized silver tokens are on the XRP Ledger?', a: `ReserveWatch tracks ${series(xrplSilver().map(t => `${t.name} (${t.displayCode})`))}. No silver commodity token is tracked on Solana. Stellar silver is a separate list and is not added to these XRPL rows. Supplies are listed for the XRP Ledger only and are not added to another ledger.` },
    { q: 'How do I read an XRPL silver token\'s supply?', a: 'The supply is the sum of trust-line balances for that issuer and currency code, minus treasury wallets the issuer says it controls. If the table says Not measured, there is no supply reading in that cell. A missing figure is not zero. The number is a token count, not a vault check.' },
    { q: 'How does the peg compare with the silver spot price?', a: 'When a pool is deep enough to grade, the peg column is the gap between the on-ledger trading price and the silver spot price. A thin market shows as not measurable. No price in the table shows as Not measured. LBMA publishes a silver price that many markets use as a reference. The figure on the token page is the API price ReserveWatch loaded. A gap is a trading fact, not proof that silver is missing.' },
    { q: 'What is the attestation status of an XRPL silver token?', a: 'It is the registry label for the issuer\'s latest report on file, with a link when a report page is stored. Not published / none found means no report is on file. That is not a measurement of metal. The rows are also on the attestations page.' },
    { q: 'Does this list show that the silver is in a vault?', a: 'No. Supply, a pool price, and an attestation are different facts. ReserveWatch has not checked any vault. Issuer flags such as freeze and clawback describe the token, not the metal.' },
  ],
};

export const DEC16_GUIDES = [CHECK_XRPL_GOLD, STELLAR_GOLD_LIST, XRPL_SILVER];

for (const guide of DEC16_GUIDES) {
  if (!LEARN_GUIDES.some(existing => existing.slug === guide.slug)) LEARN_GUIDES.push(guide as (typeof LEARN_GUIDES)[number]);
}
