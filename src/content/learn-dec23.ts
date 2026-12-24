// Answer pages for 23 December 2026. Token names, ids, issuers, and mints come
// from the registries. A missing reading is "Not measured". Supplies are never
// added across ledgers. No vault, reserve, or audit is claimed as checked.

import { TOKENS, type TokenDef } from '../config/tokens.js';
import { ETH_TOKENS } from '../ledgers/ethereum.js';
import { CHAIN_TOKENS } from '../ledgers/registry.js';
import { LEARN_GUIDES } from './learn.js';
import type { LiveAnswer } from './learn-dec16.js';

interface TableCtx { liveTable?: string; asOf?: string }

export const LEARN_DEC23_ISO = '2026-12-23';
export const LEARN_DEC23_LINE = 'Last reviewed: Dec 23, 2026';

export const VERIFY_PAXG_SLUG = 'verify-paxg-reserves-on-chain';
export const XRPL_GOLD_LIST_SLUG = 'xrpl-gold-commodity-tokens';

const XRPL_GOLD_LIST_ORDER = ['meld-gld', 'assetiko-xaua', 'axelar-paxg', 'bpg-xau', 'unlisted-gold-rmeld'];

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

const xrplGold = () => ordered(TOKENS.filter(t => t.metal === 'XAU'), XRPL_GOLD_LIST_ORDER);

function amount(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return 'Not measured';
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

function onOff(v: boolean | null): string {
  if (v == null) return 'Not measured';
  return v ? 'on' : 'off';
}

function day(asOf: string): string {
  const d = (asOf || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toISOString().slice(0, 10);
}

function kindLabel(t: TokenDef): string {
  if (t.bridged) return 'Bridged gold token';
  if (t.knownStatus === 'unverified' || t.label === 'Unverified listing') return 'Unlisted / unverified listing';
  if (t.knownStatus === 'discontinued') return 'Native XRPL gold IOU (discontinued)';
  return 'Native XRPL gold IOU';
}

function emptyAnswer(): LiveAnswer {
  return {
    supply: null, requireAuth: null, globalFreeze: null, clawback: null, noFreeze: null,
    pegPct: null, pegReliable: null, pegThin: null, spotUnsupported: null,
  };
}

/** Live XRPL gold list table. A missing figure is Not measured. */
export function xrplGoldListTableHtml(live: Map<string, LiveAnswer> | null, asOf: string): string {
  const rows = xrplGold().map(t => {
    const fact = live?.get(t.id) ?? emptyAnswer();
    return `<tr>
<td><a href="/token/${esc(t.id)}">${esc(t.name)}</a></td>
<td>${esc(kindLabel(t))}</td>
<td><code>${esc(t.displayCode)}</code></td>
<td><code>${esc(t.issuer)}</code></td>
<td>${esc(amount(fact.supply))}</td>
<td>${onOff(fact.globalFreeze)}</td>
<td>${onOff(fact.clawback)}</td>
<td>${onOff(fact.requireAuth)}</td>
</tr>`;
  }).join('');
  return `<div class="table-wrap"><table>
<tr><th>Token</th><th>Kind</th><th>Currency code</th><th>Issuer account</th><th>XRPL supply</th><th>Global Freeze</th><th>Clawback</th><th>RequireAuth</th></tr>
${rows}
</table></div>
<p class="muted">Table as of ${esc(day(asOf))}. A cell says Not measured when this table has no figure for it. Supply is the XRP Ledger reading only. It is not added to Ethereum, Solana, or Stellar. ReserveWatch has not checked any vault.</p>`;
}

function tableOr(c: TableCtx): string {
  return c.liveTable || xrplGoldListTableHtml(null, c.asOf || LEARN_DEC23_ISO);
}

function siteLink(url: string | undefined): string {
  if (!url) return '';
  const host = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return ` Issuer page on file: <a href="${esc(url)}">${esc(host)}</a>.`;
}

function goldNote(t: TokenDef): string {
  if (t.id === 'meld-gld') return 'Native XRPL gold IOU. Meld\'s token page says one GLD is one gram of gold. That is the issuer\'s statement. ReserveWatch has not checked the gold.';
  if (t.id === 'assetiko-xaua') return 'Native XRPL gold IOU. Read the issuer page for what Assetiko says the token represents. ReserveWatch has not checked the gold.';
  if (t.id === 'axelar-paxg') return 'Bridged representation of PAX Gold on the XRP Ledger, listed by Axelar. Paxos\'s published mainnet address list names Ethereum, Solana, and Base. It does not name this XRPL account. The Ethereum lock behind Axelar transfers is a separate reading and is not added to this XRPL supply. Bridged tokens do not add new gold.';
  if (t.id === 'bpg-xau') return 'Native XRPL gold IOU. The token record links a GateHub support article that describes this token as delisted. That is the published statement on file. ReserveWatch has not checked a vault.';
  if (t.id === 'unlisted-gold-rmeld') return 'Unlisted / unverified listing. The issuer account\'s Domain names Meld Gold, and Meld\'s published token list does not include this account. That is a records conflict. It is not a fraud finding, and it does not say whether metal exists.';
  return 'This token is on the ReserveWatch XRPL gold list. ReserveWatch has not checked a vault.';
}

const ethPaxg = ETH_TOKENS.find(t => t.id === 'ethereum-paxg')!;
const solPaxg = CHAIN_TOKENS.find(t => t.id === 'solana-paxg')!;
const axelarPaxg = TOKENS.find(t => t.id === 'axelar-paxg')!;

const VERIFY_PAXG = {
  slug: VERIFY_PAXG_SLUG,
  title: 'Verify PAXG Commodity Reserves On-Chain · ReserveWatch',
  h1: 'How to verify PAXG commodity reserves on-chain',
  crumb: 'Verify PAXG on-chain',
  description: 'How to verify PAXG commodity reserves on-chain: compare each ledger\'s issued supply with Paxos monthly attestations. Not a vault check.',
  blurb: 'Compare PAXG supply on each ledger with the monthly Paxos attestation. On-chain supply is not a vault check.',
  datePublished: LEARN_DEC23_ISO,
  dateModified: LEARN_DEC23_ISO,
  dateline: LEARN_DEC23_LINE,
  body: () => `<p class="notice"><b>To verify PAXG commodity reserves on-chain,</b> read the issued PAX Gold (PAXG) supply on each ledger separately, then compare those token counts with Paxos's monthly third-party attestation reports. On-chain supply shows how many tokens a contract, mint, or bridged issuer reports. It does not show that gold bars sit in a vault. ReserveWatch has not checked any vault. This page is not investment advice.</p>
<p class="muted">Sources re-checked 23 December 2026 (2026-12-23): <a href="https://www.paxos.com/pax-gold">Paxos PAX Gold transparency and product page</a>, <a href="https://www.paxos.com/transparency/paxg">Paxos PAXG attestation reports</a>, <a href="https://docs.paxos.com/guides/stablecoin/paxg/mainnet">Paxos PAXG mainnet addresses</a>, <a href="https://www.dfs.ny.gov/">New York State Department of Financial Services</a>, <a href="https://eips.ethereum.org/EIPS/eip-20">ERC-20 token standard (EIP-20)</a>, and <a href="https://solana.com/docs/rpc/http/gettokensupply">Solana getTokenSupply</a>.</p>

<h2>1. Short answer</h2>
<p>Checking Pax Gold means two separate readings. First, read issued supply on each ledger ReserveWatch tracks: Ethereum, Solana, and the Axelar bridged form on the XRP Ledger. Second, open Paxos's monthly attestation and note the report's cut-off date, the gold the report describes, and the token counts the report states. Keep each ledger's supply on its own line. Do not add Ethereum PAXG, Solana PAXG, and XRPL bridged PAXG into one total. A bridged or wrapped representation does not add new gold. On-chain supply can confirm a token count and some contract or mint controls. It cannot prove physical gold, bar custody, or a legal right to redeem.</p>

<h2>2. Step 1 — Check PAXG on-chain supply per ledger</h2>
<p>Use the addresses in the ReserveWatch token records. Those addresses come from the issuer or, for the XRPL row, from Axelar's published file. Current readings sit on the live token pages. If a page has no reading, it says <b>Not measured</b>. A missing figure is not zero.</p>
<ul>
<li><b>Ethereum ERC-20.</b> <a href="/token/ethereum-paxg">/token/ethereum-paxg</a>. Contract <code>${esc(ethPaxg.address)}</code>, listed in the <a href="https://docs.paxos.com/guides/stablecoin/paxg/mainnet">Paxos mainnet address list</a>. ReserveWatch reads <code>totalSupply()</code> as described in <a href="https://eips.ethereum.org/EIPS/eip-20">EIP-20</a>. How that reading works: <a href="/learn/ethereum-commodity-token-supply">Ethereum commodity token supply</a>. Ledger index: <a href="/ledger/ethereum">/ledger/ethereum</a>.</li>
<li><b>Solana SPL.</b> <a href="/token/solana-paxg">/token/solana-paxg</a>. Mint <code>${esc(solPaxg.address)}</code>, listed on the same Paxos page. ReserveWatch reads supply with <a href="https://solana.com/docs/rpc/http/gettokensupply">getTokenSupply</a>. How that reading works: <a href="/learn/solana-commodity-token-supply">Solana commodity token supply</a>. Ledger index: <a href="/ledger/solana">/ledger/solana</a>.</li>
<li><b>XRPL bridged Axelar PAXG.</b> <a href="/token/axelar-paxg">/token/axelar-paxg</a>. Issuer account <code>${esc(axelarPaxg.issuer)}</code>, currency code PAXG. Axelar's XRPL file lists this account. Paxos's mainnet address list does not. The Ethereum lock used for Axelar transfers is a separate Ethereum reading. It is not added to the XRPL supply.</li>
</ul>
<p>Each ledger's supply is shown on its own. ReserveWatch never sums supply across ledgers. Paxos also lists PAXG on Base. That network is not a ReserveWatch token page. The <a href="/compare/paxg-vs-xaut">PAXG vs XAUT comparison</a> keeps issuer reports side by side, still per network.</p>

<h2>3. Step 2 — Read the monthly Paxos attestation report</h2>
<p>Paxos publishes monthly PAXG attestation reports. The product page is <a href="https://www.paxos.com/pax-gold">paxos.com/pax-gold</a>. The report list is <a href="https://www.paxos.com/transparency/paxg">paxos.com/transparency/paxg</a>. Paxos's transparency page says reports posted on or after 28 February 2025 are issued by KPMG LLP, and that earlier reports were issued by WithumSmith+Brown, PC. The same page says Paxos publishes monthly reserve reports on Paxos-issued digital assets.</p>
<p>Paxos's current PAXG product page describes issuance under OCC oversight. The transparency page still names the New York State Department of Financial Services as Paxos's prudential regulator when it describes approval of the examination provider, and it points to DFS dollar-backed stablecoin guidance. The <a href="https://www.dfs.ny.gov/">NYDFS site</a> is the supervisor's own publication. Existing ReserveWatch notes already treat the June 2022 NYDFS letter as guidance on U.S. dollar-backed stablecoins, not as a finding about gold tokens. This page does not treat a supervisor's name as a vault check.</p>
<p>The reporting cut-off is the date and time the attestation covers. A supply read today is a different moment. Compare like with like: the report's stated token count for a named network, against that network's on-chain supply, with both dates in view. Paxos's reports on file describe allocated London Good Delivery gold bars relative to PAXG tokens outstanding. That is the issuer's report. ReserveWatch stores the report date and a link on <a href="/attestations">/attestations</a> and the next expected dates on <a href="/attestations/calendar">/attestations/calendar</a>. It does not re-perform the examination.</p>
<p>Attestation cadence is monthly. On-chain supply can change whenever tokens are minted, burned, or moved. A monthly report is not a real-time reserve feed. What an attestation is, and how it differs from an audit or a proof-of-reserves feed: <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">attestation vs audit vs proof of reserves</a>.</p>

<h2>4. Step 3 — What on-chain checks show vs. what they cannot prove</h2>
<p>On-chain reads can confirm:</p>
<ul>
<li>issued token supply on that ledger, at the time of the reading;</li>
<li>the contract, mint, or XRPL issuer account named on the token page;</li>
<li>controls the ledger or contract exposes, such as an Ethereum pause or address freeze, a Solana freeze authority, or XRPL freeze and clawback flags.</li>
</ul>
<p>On-chain reads cannot prove:</p>
<ul>
<li>that physical gold sits in a vault;</li>
<li>that a named bar is in custody, or that a bar list matches today's holdings;</li>
<li>that a holder has a legal right to redeem.</li>
</ul>
<p>Redemption is an issuer process under the issuer's terms. <a href="/learn/commodity-token-redemption">How commodity token redemption works</a>. A matching token count and a sentence in a report are still not a vault inspection. ReserveWatch has not checked any vault.</p>

<h2>5. Questions and answers</h2>
<h3>How do I verify PAXG reserves on-chain?</h3>
<p>Read issued PAXG supply on each ledger separately, then compare those token counts with Paxos's monthly attestation, using the report's cut-off date. Do not add supplies across ledgers. On-chain supply is a token count. It is not a vault check.</p>
<h3>Can I add Ethereum PAXG, Solana PAXG, and XRPL PAXG together?</h3>
<p>No. Each ledger has its own issued supply. The XRPL row is Axelar's bridged representation. Bridged or wrapped tokens do not add new gold. ReserveWatch shows each reading on its own and never sums them.</p>
<h3>Where does Paxos publish the monthly attestation?</h3>
<p>On <a href="https://www.paxos.com/transparency/paxg">paxos.com/transparency/paxg</a>, linked from <a href="https://www.paxos.com/pax-gold">paxos.com/pax-gold</a>. The report has a cut-off date. That date is not the same as a live on-chain reading.</p>
<h3>Does on-chain supply prove the gold is in a vault?</h3>
<p>No. On-chain reads confirm token supply and some issuer controls. They cannot verify physical gold in a vault, bar custody, or legal redemption rights. ReserveWatch has not checked any vault.</p>
<h3>What if a token page says Not measured?</h3>
<p>The reading was not available. A missing figure is not zero, and it is not a finding that supply is empty. Open the live token page again later, or use the JSON for that token id.</p>
<p class="muted">Related: <a href="/token/ethereum-paxg">Ethereum PAXG</a> · <a href="/token/solana-paxg">Solana PAXG</a> · <a href="/token/axelar-paxg">XRPL Axelar PAXG</a> · <a href="/compare/paxg-vs-xaut">PAXG vs XAUT</a> · <a href="/attestations">Attestations</a> · <a href="/attestations/calendar">Attestation calendar</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/ledger/ethereum">Ethereum</a> · <a href="/ledger/solana">Solana</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'How do I verify PAXG reserves on-chain?', a: 'Read issued PAX Gold supply on each ledger separately: Ethereum ERC-20 totalSupply, Solana getTokenSupply, and the Axelar bridged PAXG supply on the XRP Ledger. Then compare those token counts with Paxos\'s monthly third-party attestation, using the report\'s cut-off date. Do not add supplies across ledgers. On-chain supply is a token count. It does not show that gold is in a vault. ReserveWatch has not checked any vault.' },
    { q: 'Can Ethereum PAXG, Solana PAXG, and XRPL PAXG be added together?', a: 'No. Each ledger\'s supply is shown on its own. The XRPL token is Axelar\'s bridged representation of PAXG. Bridged or wrapped representations do not add new gold. ReserveWatch never sums supply across ledgers.' },
    { q: 'Where does Paxos publish monthly PAXG attestations?', a: 'Paxos publishes monthly attestation reports on its PAXG transparency page, linked from the PAX Gold product page. The report has a cut-off date. On-chain supply can change after that date. A monthly attestation is not a real-time reserve feed. ReserveWatch links reports on file and does not re-perform the examination.' },
    { q: 'What can an on-chain PAXG check not prove?', a: 'It cannot prove that physical gold sits in a vault, that a named bar is in custody, or that a holder has a legal right to redeem. It can confirm token supply and some contract, mint, or issuer controls such as pause or freeze. Those are ledger facts, not a vault inspection.' },
    { q: 'What does Not measured mean on a PAXG token page?', a: 'The supply reading was not available. A missing figure is not zero. Open the live token page for Ethereum PAXG, Solana PAXG, or XRPL Axelar PAXG for the current reading when one exists.' },
  ],
};

const XRPL_GOLD_LIST = {
  slug: XRPL_GOLD_LIST_SLUG,
  title: 'XRPL Gold Commodity Tokens List · ReserveWatch',
  h1: 'Which tokenized gold commodity tokens are on the XRP Ledger?',
  crumb: 'XRPL gold list',
  description: 'XRPL gold commodity tokens ReserveWatch tracks, listed per issuer. Live supply is on each token page. Not a vault check. Not advice.',
  blurb: 'The XRPL gold tokens on this site, including bridged PAXG and the unverified GOLD listing. Supplies stay on this ledger.',
  datePublished: LEARN_DEC23_ISO,
  dateModified: LEARN_DEC23_ISO,
  dateline: LEARN_DEC23_LINE,
  body: (c: TableCtx) => {
    const names = series(xrplGold().map(t => {
      const tag = t.id === 'unlisted-gold-rmeld' ? ', unlisted/unverified' : t.bridged ? ', bridged' : t.knownStatus === 'discontinued' ? ', discontinued' : '';
      return `${t.name} (${t.displayCode}${tag})`;
    }));
    return `<p class="notice"><b>The tokenized gold commodity tokens ReserveWatch tracks on the XRP Ledger</b> are ${esc(names)}. Native XRPL gold IOUs, the bridged Axelar PAXG token, and the unlisted/unverified GOLD listing are different kinds of row. Each supply is the XRP Ledger figure only. Current readings are on the live token pages. If a reading is absent, the page shows <b>Not measured</b>. A missing figure is not zero. Supplies are never summed across ledgers. Listing a token here is not an endorsement, not an audit, and not a vault check. ReserveWatch has not checked any vault.</p>
<p class="muted">Sources re-checked 23 December 2026 (2026-12-23): <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens">XRPL issued currencies</a>, <a href="https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/account-methods/gateway_balances">gateway_balances</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">XRPL freezes</a>, and <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawback">XRPL clawback</a>. Issuer pages already stored on the token records are linked below.</p>

<h2>1. The tracked XRPL gold tokens</h2>
<p>This is the site's list, not a claim that no other gold token exists on the XRP Ledger. A token is on the list when ReserveWatch tracks that issuer account and currency code. The gold class page is <a href="/gold">/gold</a>. The home page is <a href="/">/</a>. How to check backing after you have the list: <a href="/learn/check-xrpl-gold-token-backing">how to check an XRPL gold commodity token</a>.</p>
${tableOr(c)}
<ul>${xrplGold().map(t => `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> (${esc(t.displayCode)}). ${esc(kindLabel(t))}. Issuer account <code>${esc(t.issuer)}</code>.${siteLink(t.website)} ${goldNote(t)}</li>`).join('')}</ul>

<h2>2. How XRPL gold token supply is read on-chain</h2>
<p>An XRPL token is the pair of an issuing account and a currency code. Holders keep the token on trust lines. Outstanding supply is the sum of those balances. <a href="https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/account-methods/gateway_balances">gateway_balances</a> returns that sum as obligations. ReserveWatch subtracts wallets the issuer says it controls, and shows the result as circulating supply. The number is a token count. It is not a count of bars.</p>
<p>XRPL supply is read separately from Ethereum, Solana, and Stellar. Axelar PAXG on XRPL is not added to Ethereum PAXG or Solana PAXG. Assetiko XAUa on XRPL is not added to Assetiko XAUa on Stellar. Open the token page for the current XRPL reading. If that reading is missing, the cell says Not measured.</p>

<h2>3. Issuer controls to check on XRPL gold tokens</h2>
<p>The issuing account's flags say what the issuer can do to the token. They do not say what it has done, and they do not describe a vault.</p>
<ul>
<li><b>Freeze.</b> An issuer can freeze one holder's trust line. <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">The freezes page</a> describes individual freeze, deep freeze, and Global Freeze.</li>
<li><b>Global Freeze.</b> The token cannot move between holders. Direct payments with the issuer can still occur.</li>
<li><b>Clawback.</b> If the issuer enabled clawback, it can pull tokens back from a trust line. <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawback">The clawback page</a> describes that setting.</li>
<li><b>RequireAuth.</b> The issuer must approve a trust line before it can hold the token.</li>
</ul>
<p>Longer explainers: <a href="/learn/clawback-freeze-trust-lines">clawback, freeze, and trust lines</a> and <a href="/learn/xrpl-freeze-clawback-escrow">XRPL freeze, clawback, and escrow</a>. A flag is an issuer control. It is not a vault check.</p>

<h2>4. Native IOUs vs. bridged tokens vs. unlisted listings</h2>
<p>A <b>native XRPL gold IOU</b> is issued by the account named on the token page, for that currency code. Meld Gold GLD, Assetiko XAUa, and BPG XAU are native rows on this list. BPG XAU is marked discontinued on the token record.</p>
<p>A <b>bridged gold token</b> is a representation of a token issued on another ledger. Axelar PAXG is that kind of row. It does not add new gold. Its XRPL supply is not added to Ethereum or Solana PAXG.</p>
<p>An <b>unlisted / unverified listing</b> is a row whose issuer account points at a project whose own published list does not include that account. The GOLD token from issuer rMELD… is labeled Unverified listing. What the label means: <a href="/learn/unverified-listings">unverified listings</a>. How to check backing: <a href="/learn/check-xrpl-gold-token-backing">check XRPL gold token backing</a>.</p>
<p>Related lists, still per ledger: <a href="/learn/xrpl-silver-commodity-tokens">XRPL silver commodity tokens</a> and <a href="/learn/stellar-gold-commodity-tokens">Stellar gold commodity tokens</a>.</p>

<h2>5. What this list does not prove</h2>
<p>Listing or tracking a token on XRPL is not an endorsement, not an audit, and not a vault verification. A supply figure, an issuer flag, and an attestation are three different facts. Issuer reports on file are on <a href="/attestations">/attestations</a>. None of those facts shows that gold sits in a vault today. ReserveWatch has not checked any vault. This page is not investment advice.</p>

<h2>6. Questions and answers</h2>
<h3>Which tokenized gold tokens are on the XRP Ledger?</h3>
<p>ReserveWatch tracks ${esc(names)}. That is the site's list. It is not a claim that the ledger has no others. Open each token page for the current XRPL supply, or read Not measured if that reading is absent.</p>
<h3>Is Axelar PAXG the same supply as Ethereum PAXG?</h3>
<p>No. Axelar PAXG is a bridged representation on the XRP Ledger. Ethereum PAXG is a separate reading. The two supplies are not added. Bridged tokens do not add new gold.</p>
<h3>What does the unverified GOLD listing mean?</h3>
<p>The issuer account's Domain names Meld Gold, and Meld's published token list does not include that account. The label is a records conflict. It is not a fraud finding, and it is not a statement that metal is missing.</p>
<h3>How is XRPL gold token supply read?</h3>
<p>From trust-line balances to that issuer and currency code, or from gateway_balances obligations, minus treasury wallets the issuer says it controls. The figure is for the XRP Ledger only.</p>
<h3>Does this list prove the gold is in a vault?</h3>
<p>No. Tracking a token is not an endorsement, an audit, or a vault check. ReserveWatch has not checked any vault.</p>
<p class="muted">Related: <a href="/">Home</a> · <a href="/gold">Gold</a> · ${xrplGold().map(t => `<a href="/token/${esc(t.id)}">${esc(t.name)}</a>`).join(' · ')} · <a href="/learn/check-xrpl-gold-token-backing">Check XRPL gold backing</a> · <a href="/learn/xrpl-silver-commodity-tokens">XRPL silver tokens</a> · <a href="/learn/stellar-gold-commodity-tokens">Stellar gold tokens</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a> · <a href="/learn/unverified-listings">Unverified listings</a> · <a href="/attestations">Attestations</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`;
  },
  faq: () => {
    const names = series(xrplGold().map(t => `${t.name} (${t.displayCode})`));
    return [
      { q: 'Which tokenized gold tokens are on the XRP Ledger?', a: `ReserveWatch tracks ${names}. Native XRPL gold IOUs, bridged Axelar PAXG, and the unlisted/unverified GOLD listing are different kinds of row. Each supply is the XRP Ledger figure only. If a reading is absent, the page shows Not measured. The list is not a claim that no other gold token exists on the XRP Ledger.` },
      { q: 'Is bridged Axelar PAXG added to Ethereum PAXG?', a: 'No. Axelar PAXG on the XRP Ledger is a bridged representation. Ethereum PAXG and Solana PAXG are separate readings. Bridged tokens do not add new gold. ReserveWatch never sums supply across ledgers.' },
      { q: 'How is XRPL gold token supply read on-chain?', a: 'Holders keep the token on trust lines to one issuer account for one currency code. Outstanding supply is the sum of those balances. gateway_balances returns that sum as obligations. ReserveWatch subtracts wallets the issuer says it controls. The number is a token count for the XRP Ledger only.' },
      { q: 'Which issuer controls should I check on an XRPL gold token?', a: 'Freeze, Global Freeze, clawback, and RequireAuth. Those flags say what the issuer can do to the token. They do not show that gold is in a vault. Longer explainers cover clawback, freeze, trust lines, and escrow.' },
      { q: 'Does listing a gold token on XRPL prove it is backed?', a: 'No. Listing or tracking a token is not an endorsement, not an audit, and not a vault verification. ReserveWatch has not checked any vault. An attestation, when one is on file, is a separate report.' },
    ];
  },
};

export const DEC23_GUIDES = [VERIFY_PAXG, XRPL_GOLD_LIST];

for (const guide of DEC23_GUIDES) {
  if (!LEARN_GUIDES.some(existing => existing.slug === guide.slug)) LEARN_GUIDES.push(guide as (typeof LEARN_GUIDES)[number]);
}
