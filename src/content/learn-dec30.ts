// Answer pages for 30 December 2026. Token names, ids, and issuers come from
// the registries. A missing reading is "Not measured". Supplies are never
// added across ledgers. No vault, reserve, or audit is claimed as checked.

import { TOKENS } from '../config/tokens.js';
import { ETH_TOKENS } from '../ledgers/ethereum.js';
import { KINESIS_TOKENS } from '../ledgers/kinesis.js';
import { CHAIN_TOKENS } from '../ledgers/registry.js';
import { LEARN_GUIDES } from './learn.js';

export const LEARN_DEC30_ISO = '2026-12-30';
export const LEARN_DEC30_LINE = 'Last reviewed: Dec 30, 2026';

export const TOKENIZED_SILVER_SLUG = 'how-tokenized-silver-works';
export const INDEPENDENT_POR_SLUG = 'independent-proof-of-reserves-commodity-tokens';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function series(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

interface SilverRow {
  id: string;
  name: string;
  ledger: string;
  project: string;
  website?: string;
}

function trackedSilver(): SilverRow[] {
  const xrpl = TOKENS.filter(t => t.metal === 'XAG').map(t => ({
    id: t.id, name: t.name, ledger: 'XRP Ledger', project: t.project, website: t.website,
  }));
  const eth = ETH_TOKENS.filter(t => t.classSlug === 'silver').map(t => ({
    id: t.id, name: t.name, ledger: 'Ethereum', project: t.project, website: t.website,
  }));
  const chain = CHAIN_TOKENS.filter(t => t.classSlug === 'silver').map(t => ({
    id: t.id, name: t.name, ledger: t.ledger === 'solana' ? 'Solana' : 'Stellar', project: t.project, website: t.website,
  }));
  const kinesis = KINESIS_TOKENS.filter(t => t.metal === 'silver').map(t => ({
    id: t.id, name: t.name, ledger: 'Kinesis', project: 'Kinesis Money', website: 'https://kinesis.money/audits/',
  }));
  return [...xrpl, ...eth, ...chain, ...kinesis];
}

function silverListHtml(): string {
  return `<ul>${trackedSilver().map(t => {
    const site = t.website ? ` Issuer page on file: <a href="${esc(t.website)}">${esc(t.website.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>.` : '';
    return `<li><a href="/token/${esc(t.id)}">${esc(t.name)}</a> on ${esc(t.ledger)}. ${esc(t.project)}.${site} The latest dated supply, when this site has a reading, is in the figures box above and on the token page. A missing reading is Not measured.</li>`;
  }).join('')}</ul>`;
}

function silverNames(): string {
  return series(trackedSilver().map(t => `${t.name} (${t.ledger})`));
}

const TOKENIZED_SILVER = {
  slug: TOKENIZED_SILVER_SLUG,
  title: 'How Tokenized Silver Works: Commodity · ReserveWatch',
  h1: 'How does tokenized silver work?',
  crumb: 'Tokenized silver',
  description: 'How tokenized silver works: an issuer holds or claims silver, issues tokens, and publishes reports. Holders rely on issuer terms. Not advice.',
  blurb: 'A cross-ledger explainer of tokenized silver: custody claims, issuance, attestations, and redemption. Not the XRPL list.',
  datePublished: LEARN_DEC30_ISO,
  dateModified: LEARN_DEC30_ISO,
  dateline: LEARN_DEC30_LINE,
  body: () => `<p class="notice"><b>How does tokenized silver work?</b> An issuer holds silver with a custodian, or claims to hold it. The issuer then issues tokens on a ledger and publishes attestations or other reports. A holder relies on the issuer's terms for any redemption. The token is a ledger record. It is not the metal. ReserveWatch has not checked any vault. This page is not investment advice.</p>
<p class="muted">Sources re-checked 30 December 2026 (2026-12-30): <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/trust-line-tokens">XRPL trust-line tokens</a>, <a href="https://ethereum.org/developers/docs/standards/tokens/erc-20/">Ethereum ERC-20</a>, <a href="https://solana.com/docs/tokens">Solana tokens</a>, <a href="https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets">Stellar assets</a>, <a href="https://www.lbma.org.uk/prices-and-data/precious-metal-prices">LBMA precious metal prices</a>, <a href="https://www.lbma.org.uk/good-delivery/about-good-delivery">LBMA Good Delivery</a>, <a href="https://www.meld.gold/tokens">Meld Gold tokens</a>, <a href="https://silver.assetiko.com">Assetiko XAGa</a>, <a href="https://www.matrixdock.com/transparency/underlying-assets?type=xagm">Matrixdock XAGm underlying assets</a>, <a href="https://docs.matrixdock.com/english/silver-token-xagm/physical-silver-vault-audit.md">Matrixdock silver vault audit docs</a>, <a href="https://mintx.co/">MINTX</a>, <a href="https://unitedcoin.cc/.well-known/stellar.toml">United Coin stellar.toml</a>, and <a href="https://kinesis.money/audits/">Kinesis audits</a>.</p>

<h2>1. What a silver token is</h2>
<p>A silver token is a token on a public ledger. The issuer's documents usually say it stands for a quantity of silver, such as one gram or one troy ounce. Some documents describe a claim on metal. Others describe price exposure. The name on the token does not settle which design it is. The issuer's terms do. A plain definition of the wider class is on <a href="/learn/what-are-commodity-tokens">what commodity tokens are</a>. The silver class page is <a href="/silver">/silver</a>.</p>
<p>The XRP Ledger list on this site is a separate page: <a href="/learn/xrpl-silver-commodity-tokens">XRPL silver commodity tokens</a>. This page is the cross-ledger explainer. It does not repeat that list.</p>

<h2>2. Who holds the metal</h2>
<p>The silver, if it exists, stays off the ledger. The issuer's documents name a custodian, a vault, or a reserve method. Those sentences are the issuer's statements. ReserveWatch links issuer pages and reports on file. It does not visit a vault, and it does not treat a website sentence as a custody check.</p>
<p>Read the issuer page linked from each token record. For the tracked silver tokens, those pages include Meld Gold, Assetiko Silver, Matrixdock XAGm, MINTX, United Coin, and Kinesis. A custodian name in a document is not a finding that the metal is there today.</p>

<h2>3. How supply is issued, ledger by ledger</h2>
<p>Each ledger records supply in its own way. Supplies are never added across ledgers. No silver commodity token is tracked on Solana. The Solana notes below describe how an SPL mint would record supply, because that is the public Solana token model. They are not a claim that this site reads a Solana silver token.</p>
<ul>
<li><b>XRP Ledger.</b> A silver token is an issued currency: one issuer account and one currency code, held on trust lines. <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/trust-line-tokens">XRPL trust-line token docs</a> describe that structure. Tracked XRPL silver pages: <a href="/token/assetiko-xaga">Assetiko XAGa</a> and <a href="/token/meld-slv">Meld Gold SLV</a>. The XRPL-only list is <a href="/learn/xrpl-silver-commodity-tokens">XRPL silver commodity tokens</a>.</li>
<li><b>Ethereum ERC-20.</b> An ERC-20 contract reports <code>totalSupply</code>. <a href="https://ethereum.org/developers/docs/standards/tokens/erc-20/">Ethereum's ERC-20 page</a> describes the standard. The tracked Ethereum silver token is <a href="/token/ethereum-xagm">Matrixdock XAGm</a>. Matrixdock also links a Sui contract. ReserveWatch does not read Sui, and the Ethereum supply is not added to any other network. How an Ethereum supply reading works: <a href="/learn/ethereum-commodity-token-supply">Ethereum commodity token supply</a>.</li>
<li><b>Solana SPL.</b> A Solana token is a mint account. The mint stores supply. <a href="https://solana.com/docs/tokens">Solana token docs</a> describe mints and token accounts. ReserveWatch tracks no silver commodity token on Solana, so there is no Solana silver supply on this site. A missing token is not a supply of zero.</li>
<li><b>Stellar assets.</b> A classic Stellar asset is an asset code plus an issuing account, held on trustlines. <a href="https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets">Stellar asset docs</a> describe that form. Tracked Stellar silver pages: <a href="/token/stellar-unitedcoin-ucs">United Coin Sterling</a> and <a href="/token/stellar-mintx-slvr">MINTX Silver</a>.</li>
<li><b>Kinesis.</b> Kinesis KAG is its own ledger. Circulation comes from an endpoint Kinesis operates. The page is <a href="/token/kinesis-kag">Kinesis Silver (KAG)</a>. Ethereum KAG is not added. The ledger index is <a href="/ledger/kinesis">/ledger/kinesis</a>.</li>
</ul>

<h2>4. Silver tokens this site tracks</h2>
<p>ReserveWatch tracks ${esc(silverNames())}. That is the site's list. It is not a claim that no other silver token exists. A search for a name this site does not track, including names that appear in public search logs, has no token page and no reading here. Listing a token is not an endorsement.</p>
${silverListHtml()}
<p>Open a token page for the current reading. If the page has no figure, it says <b>Not measured</b>. A missing figure is not zero. Ledger indexes: <a href="/">XRPL</a>, <a href="/ledger/ethereum">Ethereum</a>, <a href="/ledger/stellar">Stellar</a>, <a href="/ledger/solana">Solana</a>, <a href="/ledger/kinesis">Kinesis</a>, and <a href="/ledger/all">all ledgers</a>.</p>

<h2>5. What attestations do and do not show</h2>
<p>An attestation, an audit, and a proof-of-reserves feed are different documents. Definitions are on <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">attestation vs audit vs proof of reserves</a>. Dated rows for tracked tokens are on <a href="/attestations">/attestations</a>.</p>
<p>An attestation can show what a named firm reported, on a named date, within the engagement the report describes. It does not, by itself, show that silver sits in a vault today. On-chain supply is a token count. It is not that report. How an independent monitor differs from those documents: <a href="/learn/independent-proof-of-reserves-commodity-tokens">independent proof of reserves for commodity tokens</a>.</p>
<p>Matrixdock publishes a Bureau Veritas silver vault audit on its docs site. Kinesis publishes Bureau Veritas audit letters on its audits page. Those are the issuers' publications. ReserveWatch stores the report date and a link when a report is on file. It does not re-perform the examination. Assetiko's XAGa page says independent auditor reports will be published once issued. A promise to publish later is not a report on file.</p>

<h2>6. Redemption basics</h2>
<p>Redemption is the issuer's process for metal or cash, under that issuer's terms. A transfer between holders is not redemption. Often only a customer the issuer has already checked can use the process. <a href="/learn/commodity-token-redemption">How commodity token redemption works</a>.</p>
<p>Issuer pages state their own minimums. Assetiko's XAGa page says physical delivery may be requested from 1,000 XAGa, and that physical redemption is not offered in the United States. Kinesis's audits page says holders may redeem bullion subject to fees and minimums, and it states 200 ounces of silver as a minimum. Those are the issuers' published terms. This page does not add a minimum the issuer page does not state. A redemption sentence is not a vault check.</p>

<h2>7. Freeze and clawback</h2>
<p>An issuer can keep controls that freeze a balance or pull tokens back. On the XRP Ledger those include freeze, Global Freeze, and clawback. Other ledgers use their own flags. <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a>. A flag says what the issuer can do to the token. It does not show that silver is in a vault, and it does not say a freeze or clawback has happened.</p>

<h2>8. Peg versus spot</h2>
<p>Silver has a public reference price. <a href="https://www.lbma.org.uk/prices-and-data/precious-metal-prices">LBMA publishes an LBMA Silver Price</a>, set in a daily auction administered by ICE Benchmark Administration. <a href="https://www.lbma.org.uk/good-delivery/about-good-delivery">LBMA Good Delivery</a> describes the silver-bar standard used in the London market, including bars of about 1,000 troy ounces. The figure ReserveWatch loads on a token page is the API price it read. It is not, by itself, a claim that the figure is that day's LBMA print.</p>
<p>The gap between a token's trading price and spot is the peg. A thin market is not measurable. The comparison is on <a href="/learn/peg-vs-spot">peg vs spot</a>. A peg reading is a trading fact. It is not proof that silver is missing, and it is not proof that silver is there.</p>

<h2>9. How do people get tokenized silver?</h2>
<p>People obtain tokenized silver in a few documented ways. An issuer can onboard a customer under its own terms and issue tokens to that customer. Some exchanges list a token so holders can transfer it. Some ledgers have automated market-maker pools or order books where the token trades. Those are descriptions of how the tokens move. They are not a venue list, not an endorsement, and not a statement that any path is open to every person.</p>
<p>This page does not tell anyone to acquire, hold, or dispose of a token. This is not investment advice.</p>

<h2>10. Questions and answers</h2>
<h3>How does tokenized silver work?</h3>
<p>An issuer holds silver with a custodian, or claims to hold it, issues tokens on a ledger, and publishes attestations. Holders rely on the issuer's terms for redemption. The token is not the metal. ReserveWatch has not checked any vault.</p>
<h3>Which silver tokens does ReserveWatch track?</h3>
<p>ReserveWatch tracks ${esc(silverNames())}. No silver commodity token is tracked on Solana. Each supply stays on its own ledger and is not added to another. A missing reading is Not measured.</p>
<h3>What do attestations show for a silver token?</h3>
<p>An attestation can show what a named firm reported, on a named date, within the engagement the report describes. It does not, by itself, show that silver sits in a vault today. On-chain supply is a token count. Definitions of attestation, audit, and proof of reserves are on a separate page. <a href="/learn/xrpl-silver-commodity-tokens">XRPL silver commodity tokens</a> lists the XRP Ledger rows. This page explains how tokenized silver works across the ledgers this site tracks.</p>
<h3>How does redemption work for tokenized silver?</h3>
<p>Redemption is the issuer's process for metal or cash, under that issuer's terms. A transfer between holders is not redemption. Issuer pages state their own minimums and limits. A redemption sentence is not a vault check.</p>
<h3>How do people get tokenized silver?</h3>
<p>Issuers onboard customers under their terms, some exchanges list tokens, and some ledgers have pools or order books. Those facts are descriptive. This page is not investment advice and does not name a venue to use.</p>
<p class="muted">Related: <a href="/silver">Silver</a> · <a href="/learn/xrpl-silver-commodity-tokens">XRPL silver commodity tokens</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/learn/independent-proof-of-reserves-commodity-tokens">Independent proof of reserves</a> · <a href="/token/assetiko-xaga">Assetiko XAGa</a> · <a href="/token/meld-slv">Meld Gold SLV</a> · <a href="/token/ethereum-xagm">Ethereum XAGm</a> · <a href="/token/stellar-unitedcoin-ucs">United Coin UCS</a> · <a href="/token/stellar-mintx-slvr">MINTX SLVR</a> · <a href="/token/kinesis-kag">Kinesis KAG</a> · <a href="/attestations">Attestations</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'How does tokenized silver work?', a: 'An issuer holds silver with a custodian, or claims to hold it, issues tokens on a ledger, and publishes attestations. Holders rely on the issuer\'s terms for redemption. The token is a ledger record. It is not the metal. ReserveWatch has not checked any vault. This page is not investment advice.' },
    { q: 'Which silver tokens does ReserveWatch track?', a: `ReserveWatch tracks ${silverNames()}. No silver commodity token is tracked on Solana. Each supply stays on its own ledger and is not added to another. A missing reading is Not measured. The XRPL-only list is a separate page.` },
    { q: 'What do attestations show for a silver token?', a: 'An attestation can show what a named firm reported, on a named date, within the engagement the report describes. It does not, by itself, show that silver sits in a vault today. On-chain supply is a token count. Definitions of attestation, audit, and proof of reserves are on a separate page.' },
    { q: 'How does redemption work for tokenized silver?', a: 'Redemption is the issuer\'s process for metal or cash, under that issuer\'s terms. A transfer between holders is not redemption. Issuer pages state their own minimums and limits. A redemption sentence is not a vault check.' },
    { q: 'How do people get tokenized silver?', a: 'Issuers onboard customers under their terms, some exchanges list tokens, and some ledgers have pools or order books. Those facts are descriptive. This page does not name a venue to use, and it is not investment advice.' },
  ],
};

const GOLD_LINKS = [
  ['ethereum-paxg', 'PAXG on Ethereum'],
  ['solana-paxg', 'PAXG on Solana'],
  ['ethereum-xaut', 'XAUT on Ethereum'],
  ['meld-gld', 'Meld GLD on XRPL'],
  ['kinesis-kau', 'Kinesis KAU'],
] as const;

const INDEPENDENT_POR = {
  slug: INDEPENDENT_POR_SLUG,
  title: 'Independent Proof of Reserves: Commodity · ReserveWatch',
  h1: 'What is independent proof of reserves for tokenized gold?',
  crumb: 'Independent proof of reserves',
  description: 'Independent proof of reserves for tokenized gold can mean an issuer attestation, an on-chain feed, or a public monitor. None is a vault audit.',
  blurb: 'Three kinds of independence for tokenized gold, and what a public monitor can and cannot show.',
  datePublished: LEARN_DEC30_ISO,
  dateModified: LEARN_DEC30_ISO,
  dateline: LEARN_DEC30_LINE,
  body: () => `<p class="notice"><b>What is independent proof of reserves for tokenized gold?</b> "Independent" can mean three different things. It can mean a third-party accountant attestation commissioned by the issuer. It can mean an on-chain reserve feed, such as a Chainlink Proof of Reserve feed, where one exists. It can mean an independent public monitor that reads on-chain supply and compares it with the issuer's own published reports. None of these alone is a vault audit. ReserveWatch has not checked any vault. This page is not investment advice.</p>
<p class="muted">Sources re-checked 30 December 2026 (2026-12-30): <a href="https://us.aicpa.org/research/standards/auditattest/ssae">AICPA SSAEs currently effective</a>, <a href="https://docs.chain.link/data-feeds/proof-of-reserve">Chainlink Proof of Reserve docs</a>, <a href="https://www.paxos.com/transparency/paxg">Paxos PAXG attestation reports</a>, <a href="https://gold.tether.to/reports/">Tether Gold reserves reports</a>, <a href="https://www.dfs.ny.gov/industry_guidance/industry_letters/il20220608_issuance_stablecoins">NYDFS guidance of 8 June 2022</a> on U.S. dollar-backed stablecoins, and <a href="https://kinesis.money/audits/">Kinesis audits</a>.</p>

<h2>1. Three kinds of independence</h2>
<p>The word "independent" does not name one document. The three uses below can sit next to each other. They do not replace each other. Definitions of attestation, audit, and a proof-of-reserves feed are on <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">attestation vs audit vs proof of reserves</a>. This page does not repeat those definitions.</p>
<ul>
<li><b>A third-party accountant attestation commissioned by the issuer.</b> The issuer hires a firm. The firm reports on management's assertion, on a named date, under a named standard. Paxos's PAXG transparency page says reports posted on or after 28 February 2025 are issued by KPMG LLP, and that the examination follows attestation standards established by the AICPA. Tether Gold's reports page says independent auditor reports on its reserves reports are prepared by BDO. The AICPA page on currently effective SSAEs says those statements apply to attestation reports for nonissuers, and it lists AT-C sections. An attestation can show what that engagement covered. It cannot show vault contents after the report date, and it is not a continuous feed.</li>
<li><b>An on-chain reserve feed, where one exists.</b> <a href="https://docs.chain.link/data-feeds/proof-of-reserve">Chainlink Proof of Reserve docs</a> describe feeds that publish a reserve figure on-chain. The same docs say many of those feeds rely on a single data source, which can be an issuer, a custodian, an auditor, or a self-reported issuer API. A feed can show the number that source reported at the last update. It cannot, by itself, show that a vault was inspected. ReserveWatch records whether a tracked token has a live feed on file. PAXG and XAUT rows on file say no live feed. Kinesis KAU and KAG rows name Chainlink reserve feeds. Those feeds are separate from circulation readings.</li>
<li><b>An independent public monitor.</b> A public monitor reads on-chain supply and compares it with the issuer's own published reports. ReserveWatch is that kind of monitor. The independence statement is on <a href="/independent">/independent</a>. A monitor can show a dated token count and a dated report link. It cannot visit a vault.</li>
</ul>
<p>The NYDFS industry letter of 8 June 2022 is guidance on attestations for U.S. dollar-backed stablecoins issued under NYDFS supervision. Existing ReserveWatch notes already treat that letter as stablecoin guidance, not as a finding about gold tokens. Paxos's PAXG transparency page still names NYDFS when it describes approval of the examination provider. A supervisor's name is not a vault check.</p>

<h2>2. What an independent on-chain monitor measures</h2>
<p>ReserveWatch reads public ledger data. For tracked gold tokens it can show:</p>
<ul>
<li>on-chain supply per ledger, never added across ledgers;</li>
<li>the issuer report date on file, and a link to the issuer's page;</li>
<li>supply versus the issuer's own stated figures, when the report gives a count for that network.</li>
</ul>
<p>How those labels are set: <a href="/methodology">methodology</a>. Dated report rows: <a href="/attestations">/attestations</a>. How to compare PAXG supply with the monthly Paxos report: <a href="/learn/verify-paxg-reserves-on-chain">verify PAXG reserves on-chain</a>. How to check an XRPL gold token: <a href="/learn/check-xrpl-gold-token-backing">check XRPL gold token backing</a>.</p>
<p>Tracked gold pages used as examples, each on its own ledger: ${GOLD_LINKS.map(([id, name]) => `<a href="/token/${id}">${name}</a>`).join(', ')}. The gold class page is <a href="/gold">/gold</a>. Ledger indexes: <a href="/ledger/ethereum">Ethereum</a>, <a href="/ledger/solana">Solana</a>, <a href="/">XRPL</a>, <a href="/ledger/kinesis">Kinesis</a>, and <a href="/ledger/all">all ledgers</a>.</p>

<h2>3. What that monitor does not do</h2>
<ul>
<li>It does not visit a vault.</li>
<li>It does not perform an audit.</li>
<li>It does not inspect or weigh metal.</li>
<li>It does not assign letter grades or 0–100 marks.</li>
<li>It does not treat a matching token count as proof that gold is in a vault today.</li>
</ul>
<p>The <a href="/independent">independence page</a> says ReserveWatch is not a custodian, not an issuer, not a vault auditor, and not investment advice. On-ledger supply shows how many tokens exist. It is not proof of reserves.</p>

<h2>4. Questions to ask an issuer</h2>
<p>These are questions, not a shopping list:</p>
<ul>
<li>Who holds the gold, and does a custody document name that party?</li>
<li>Is there a third-party attestation, and what date, firm, and engagement type does it state?</li>
<li>Does the report give a token count for the ledger you are reading?</li>
<li>Is there an on-chain reserve feed, and who is the data source?</li>
<li>What do the redemption terms say about who may redeem, and in what size?</li>
</ul>
<p>Redemption is a separate issuer process: <a href="/learn/commodity-token-redemption">commodity token redemption</a>.</p>

<h2>5. How to read a dated reading</h2>
<p>A supply figure has a reading time. A report has a reserve date. Those dates are often different. Compare like with like: one ledger's supply, against that ledger's count in the report, with both dates in view. If a figure was not read, the page says <b>Not measured</b>. A missing figure is not zero. Do not add Ethereum PAXG to Solana PAXG. Do not add Kinesis circulation to any other ledger.</p>
<p>The figures box at the top of this page uses the latest readings and report dates already stored on this site. Open the token page for the live reading.</p>

<h2>6. Questions and answers</h2>
<h3>What is independent proof of reserves for tokenized gold?</h3>
<p>It can mean a third-party accountant attestation commissioned by the issuer, an on-chain reserve feed where one exists, or an independent public monitor that reads on-chain supply and compares it with the issuer's published reports. None of these alone is a vault audit.</p>
<h3>Is a Chainlink Proof of Reserve feed a vault audit?</h3>
<p>No. Chainlink's docs say a Proof of Reserve feed publishes a reserve figure, and that many feeds rely on a single data source. A feed is not a vault visit.</p>
<h3>What does an independent on-chain monitor measure?</h3>
<p>On-chain supply per ledger, issuer report dates on file, and supply versus the issuer's own stated figures when those figures exist. A missing reading is Not measured. Supplies are not added across ledgers.</p>
<h3>What does ReserveWatch not do?</h3>
<p>It does not visit vaults, perform audits, inspect metal, or assign letter grades or 0–100 marks. It has not checked any vault.</p>
<h3>Where are attestation, audit, and proof of reserves defined?</h3>
<p>On <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">attestation vs audit vs proof of reserves</a>. This page covers what "independent" can mean. It does not replace that page.</p>
<p class="muted">Related: <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/learn/verify-paxg-reserves-on-chain">Verify PAXG on-chain</a> · <a href="/learn/check-xrpl-gold-token-backing">Check XRPL gold backing</a> · <a href="/independent">Independence</a> · <a href="/methodology">Methodology</a> · <a href="/attestations">Attestations</a> · <a href="/gold">Gold</a> · <a href="/token/ethereum-paxg">Ethereum PAXG</a> · <a href="/token/ethereum-xaut">Ethereum XAUT</a> · <a href="/token/kinesis-kau">Kinesis KAU</a> · <a href="/learn/how-tokenized-silver-works">How tokenized silver works</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'What is independent proof of reserves for tokenized gold?', a: 'It can mean a third-party accountant attestation commissioned by the issuer, an on-chain reserve feed such as Chainlink Proof of Reserve where one exists, or an independent public monitor that reads on-chain supply and compares it with the issuer\'s own published reports. None of these alone is a vault audit. ReserveWatch has not checked any vault.' },
    { q: 'Is a Chainlink Proof of Reserve feed a vault audit?', a: 'No. Chainlink\'s docs say a Proof of Reserve feed publishes a reserve figure on-chain, and that many feeds rely on a single data source. A feed can show the number that source reported. It is not a vault visit.' },
    { q: 'What does an independent on-chain monitor measure?', a: 'It can measure on-chain supply per ledger, issuer report dates on file, and supply versus the issuer\'s own stated figures when the report gives a count for that network. Supplies are never added across ledgers. A missing reading is Not measured.' },
    { q: 'What does ReserveWatch not do?', a: 'ReserveWatch does not visit vaults, perform audits, inspect metal, or assign letter grades or 0-100 marks. On-ledger supply is a token count. It is not proof of reserves. ReserveWatch has not checked any vault.' },
    { q: 'Where are attestation, audit, and proof of reserves defined?', a: 'On the attestation vs audit vs proof of reserves page. This page explains three kinds of independence. It does not replace those definitions.' },
  ],
};

export const DEC30_GUIDES = [TOKENIZED_SILVER, INDEPENDENT_POR];

for (const guide of DEC30_GUIDES) {
  if (!LEARN_GUIDES.some(existing => existing.slug === guide.slug)) LEARN_GUIDES.push(guide as (typeof LEARN_GUIDES)[number]);
}
