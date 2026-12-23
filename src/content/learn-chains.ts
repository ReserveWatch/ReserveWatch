// Chain guides for /learn: how supply and issuer controls work on Solana and on Ethereum.
// Sources are the networks' own documentation, listed on each page. Clear Money Voice: plain words,
// facts about what a ledger or contract exposes, no grades, no investment advice, no vault or
// proof-of-reserves claims. Supply is never added across ledgers.

import type { LearnGuide } from './learn.js';

const DATED = '2026-12-08';
const SOLANA_REVIEWED = '2026-12-23';
const SOLANA_REVIEWED_LINE = 'Last reviewed: Dec 23, 2026';

// ---------- Solana ----------
export const SOLANA_SUPPLY: LearnGuide = {
  slug: 'solana-commodity-token-supply',
  title: 'Solana commodity token supply · ReserveWatch',
  h1: 'Solana commodity tokens: how supply and issuer controls work',
  crumb: 'Solana token supply',
  description: 'PAXG, XAUt0, and VNXAU supply on Solana, read with getTokenSupply and never summed across ledgers. Not a vault check. Not advice.',
  blurb: 'How Solana gold-token supply is read, including PAXG, XAUt0, and VNXAU, and what mint, freeze, and Token-2022 controls mean.',
  datePublished: DATED, dateModified: SOLANA_REVIEWED, dateline: SOLANA_REVIEWED_LINE,
  body: () => `<p class="notice"><b>Short version:</b> On Solana, a token is a <b>mint account</b>. The mint stores the total supply, the decimals, an optional <b>mint authority</b> that may create more tokens, and an optional <b>freeze authority</b> that may freeze a holder's token account. A mint made with the Token Extension Program (Token-2022) can add more controls, such as a <b>permanent delegate</b> or a <b>pause</b>. ReserveWatch shows the supply and the authorities the public endpoint returns. A Solana supply is its own number: it is not added to the same project's tokens on Ethereum, Stellar, or the XRP Ledger. A token count does not show that gold is in a vault. This page is not investment advice.</p>
<p class="muted">Sources re-checked 23 December 2026 (2026-12-23): <a href="https://solana.com/docs/tokens/basics/create-mint">Create a token mint</a>, <a href="https://solana.com/docs/rpc/http/gettokensupply">getTokenSupply</a>, <a href="https://solana.com/docs/tokens/basics/set-authority">Set authority</a>, <a href="https://solana.com/docs/tokens/basics/freeze-account">Freeze account</a>, <a href="https://solana.com/docs/tokens">Solana token docs</a>, <a href="https://solana.com/docs/tokens/extensions/permanent-delegate">Permanent delegate</a>, <a href="https://solana.com/docs/tokens/extensions/pausable">Pausable mint</a>, the <a href="https://spl.solana.com/token">SPL Token program</a>, the <a href="https://spl.solana.com/token-2022">Token-2022 program</a>, the <a href="https://spl.solana.com/token-2022/extensions">Token-2022 extension list</a>, <a href="https://www.paxos.com/pax-gold">Paxos PAX Gold</a>, <a href="https://docs.paxos.com/guides/stablecoin/paxg/mainnet">Paxos PAXG mainnet addresses</a>, <a href="https://gold.tether.to/">Tether Gold</a>, <a href="https://usdt0.gitbook.io/xaut0/technical-documentation/developer">XAUt0 developer docs</a>, and <a href="https://vnx.gitbook.io/vnx-platform/vnx-gold/token-details">VNX Gold token details</a>.</p>

<h2>Tracked Solana commodity tokens: how supply and reserves are read</h2>
<p>ReserveWatch tracks five Solana gold commodity tokens. Current supply is on each live token page, or on <a href="/ledger/solana">/ledger/solana</a>. If a reading is absent, the page says <b>Not measured</b>. A missing figure is not zero. Supplies are never summed across ledgers.</p>
<ul>
<li><a href="/token/solana-paxg">PAX Gold (PAXG) on Solana</a></li>
<li><a href="/token/solana-xaut0">Tether Gold (XAUT0) on Solana</a>, labeled bridged</li>
<li><a href="/token/solana-xaum">Matrixdock Gold (XAUm) on Solana</a></li>
<li><a href="/token/solana-dgld">DGLD on Solana</a></li>
<li><a href="/token/solana-vnxau">VNX Gold (VNXAU) on Solana</a></li>
</ul>

<h3>PAXG on Solana supply</h3>
<p>PAXG on Solana supply is the SPL mint's own supply field. ReserveWatch reads it with the public <a href="https://solana.com/docs/rpc/http/gettokensupply"><code>getTokenSupply</code></a> method. Paxos lists this Solana mint on its <a href="https://docs.paxos.com/guides/stablecoin/paxg/mainnet">PAXG mainnet address page</a>. The live reading is on <a href="/token/solana-paxg">/token/solana-paxg</a>. Ethereum PAXG is a separate ERC-20 reading on <a href="/token/ethereum-paxg">/token/ethereum-paxg</a>. The two supplies are reported separately and never summed across ledgers. How to compare those token counts with Paxos's monthly attestation: <a href="/learn/verify-paxg-reserves-on-chain">how to verify PAXG commodity reserves on-chain</a>. A Solana token count does not show that gold is in a vault.</p>

<h3>XAUT0 Solana reserves</h3>
<p>XAUt0 on Solana is the omnichain LayerZero form of Tether Gold. Tether's XAUt0 docs list the Solana token and the Ethereum OFT Adapter that holds XAUt locked for that form. The Solana reading is on <a href="/token/solana-xaut0">/token/solana-xaut0</a>. Ethereum XAUt is on <a href="/token/ethereum-xaut">/token/ethereum-xaut</a>. Solana on-chain supply shows how many XAUt0 tokens the mint reports. It cannot prove that physical gold sits in a vault, and it is not added to the Ethereum XAUt supply. The Ethereum adapter balance is its own line. ReserveWatch has not checked any vault.</p>

<h3>VNXAU on Solana vs. Stellar</h3>
<p>VNX Gold is tracked separately on Solana and on Stellar. Solana VNXAU is on <a href="/token/solana-vnxau">/token/solana-vnxau</a>. Stellar VNXAU is on <a href="/token/stellar-vnxau">/token/stellar-vnxau</a>. The Stellar ledger index is <a href="/ledger/stellar">/ledger/stellar</a>. VNX's token-details page lists both. Each supply is its own ledger reading. ReserveWatch does not sum VNXAU across Solana and Stellar. A token count on either ledger does not show that gold is in a vault.</p>

<h2>1. The mint account</h2>
<p>Solana's documentation says a mint account defines and uniquely identifies a token. The mint address is the token's identifier in wallets, apps, and explorers. The base <code>Mint</code> state in the Token Program has five fields:</p>
<ul>
<li><code>mint_authority</code>: optional. The authority that can mint new tokens. If no mint authority is present, the mint has a fixed supply and no further tokens can be minted.</li>
<li><code>supply</code>: the total supply of tokens, stored as a whole number in base units.</li>
<li><code>decimals</code>: the number of base-10 digits to the right of the decimal place.</li>
<li><code>is_initialized</code>: true once the mint has been set up.</li>
<li><code>freeze_authority</code>: optional. The authority that can freeze token accounts.</li>
</ul>
<p>There are two token programs. The original Token Program covers the five fields above. The Token Extension Program, also called Token-2022 (program address <code>TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb</code>), is a superset: the same instructions, with optional <b>extensions</b> stored after the base mint data. Mint creators opt in to each extension. A gold token can be on either program. The registry notes say, for example, that Gold Token SA lists its DGLD mint as a Token-2022 deployment.</p>

<h2>2. How the supply figure is read</h2>
<p>ReserveWatch calls the public <a href="https://solana.com/docs/rpc/http/gettokensupply"><code>getTokenSupply</code></a> method for the mint. It returns the raw total as a base-10 integer string (<code>amount</code>), the mint's <code>decimals</code>, and a decimal-scaled string (<code>uiAmountString</code>). The page shows the decimal-scaled supply. The same call reports the slot the node used, and the weekly snapshot stores a Solana slot with each Solana section.</p>
<p>That figure is the mint's own supply field. It is a count of tokens. It is not a count of holders, and it is not a count of gold. If the endpoint does not answer, the page keeps the last good figure and says so, or it says the supply is Not measured. A missing figure is never shown as zero.</p>

<h2>3. Mint authority and freeze authority</h2>
<p>ReserveWatch also asks the endpoint for the mint account and shows the two authority addresses when they come back.</p>
<ul>
<li><b>Mint authority.</b> Solana's <a href="https://solana.com/docs/tokens/basics/set-authority">Set authority</a> page says each authority is changed or revoked by the current authority signing a <code>SetAuthority</code> instruction, and that setting it to <code>None</code> permanently removes that role. A mint with no mint authority has a fixed supply. A mint with a mint authority can still have its supply increased by that authority.</li>
<li><b>Freeze authority.</b> The <a href="https://solana.com/docs/tokens/basics/freeze-account">Freeze account</a> page says a frozen token account keeps the same owner, mint, and balance, but cannot receive, transfer, or burn tokens until it is thawed. Only a mint that still has a freeze authority can freeze accounts. If the freeze authority is revoked, accounts for that mint can no longer be frozen.</li>
</ul>
<p>These are issuer controls. Having one is not an event, and not having one is not a promise. ReserveWatch lists them as facts about the mint, with no grade.</p>

<h2>4. What Token-2022 can add</h2>
<p>The Token-2022 documentation lists the mint extensions as: confidential transfers, confidential mint-burn, transfer fees, closing mint, interest-bearing tokens, non-transferable tokens, permanent delegate, transfer hook, metadata pointer, metadata, group pointer, group, group member pointer, group member, scaled UI amount, permissioned burn, and pausable. Account extensions include memo required on incoming transfers, immutable ownership, default account state, and CPI guard. Two of them change who controls a holder's balance:</p>
<ul>
<li><b>Permanent delegate.</b> The documentation describes it as a mint-level authority that can authorize transfers and burns for any token account of that mint, and says token account owners cannot revoke it. The current delegate can hand the role to a new address or clear it.</li>
<li><b>Pausable.</b> A pause authority can pause and resume token activity for the whole mint. While the mint is paused, the program rejects transfers, mints, and burns.</li>
</ul>
<p>ReserveWatch's Solana reading looks for the permanent delegate, pausable, transfer hook, default account state, transfer fee, and mint-close extensions on the mint, and shows them when the endpoint returns the mint's extension data. A control the endpoint did not return is not shown, and the page does not claim it is absent.</p>

<h2>5. How to read the number</h2>
<ol>
<li>Open the token page, or <code>/api/tokens/solana-paxg</code> and the other Solana ids. The Solana list is <a href="/api/tokens?ledger=solana">/api/tokens?ledger=solana</a>.</li>
<li>Read the supply and the time of the reading. Then read the mint authority, the freeze authority, and any Token-2022 controls beside it.</li>
<li>Keep the unit the issuer states. Some Solana gold tokens are one troy ounce each and some are one gram each. ReserveWatch does not convert one into another and does not add them.</li>
<li>Do not add a Solana supply to an Ethereum, Stellar, or XRPL supply. The same project can appear on more than one chain, and a bridged form (such as the LayerZero form of Tether Gold on Solana) is its own row. Each chain is a separate reading.</li>
</ol>

<h2>6. What the supply does not show</h2>
<p>The number is how many tokens the Solana mint reports. It does not show that gold exists, sits with a custodian, matches an issuer report, or can be redeemed. Issuer reports, when ReserveWatch has stored them, are on <a href="/attestations">/attestations</a>, with their own dates. A ledger supply and a report are different facts. ReserveWatch has not checked any vault.</p>

<h2>7. Questions and answers</h2>
<h3>Where does a Solana token's supply come from?</h3>
<p>From the mint account's <code>supply</code> field, which ReserveWatch reads through the public <code>getTokenSupply</code> method. It is a token count in base units, scaled by the mint's decimals.</p>
<h3>What is PAXG on Solana supply?</h3>
<p>It is the Solana mint's supply, read with getTokenSupply, and shown on the Solana PAXG token page. It is reported separately from Ethereum PAXG. The two figures are never summed across ledgers.</p>
<h3>What do XAUT0 Solana reserves show?</h3>
<p>Solana on-chain supply shows how many XAUt0 tokens the mint reports. XAUt0 is the omnichain form of Tether Gold tied to locked XAUt on Ethereum. The Solana count cannot prove physical gold in a vault, and it is not added to Ethereum XAUt.</p>
<h3>Is VNXAU on Solana the same supply as VNXAU on Stellar?</h3>
<p>No. VNX Gold is tracked separately on Solana and Stellar. The two supplies are not summed across ledgers.</p>
<h3>What does it mean if a mint has no mint authority?</h3>
<p>Solana's documentation says the mint has a fixed supply and no further tokens can be minted. It says nothing about the gold behind the token, and a fixed token count is not a reserve check.</p>
<h3>Can an issuer freeze a Solana token?</h3>
<p>If the mint still has a freeze authority, that authority can freeze individual token accounts. A frozen account cannot receive, transfer, or burn until thawed. A Token-2022 mint can also add a pause authority or a permanent delegate. ReserveWatch shows which of these the endpoint returns.</p>
<h3>Why can one project show up with different supplies on Solana and Ethereum?</h3>
<p>Because they are different ledgers with different token contracts. PAXG on Solana and PAXG on Ethereum are separate readings. ReserveWatch shows each on its own and never sums them.</p>
<p class="muted">Related: <a href="/token/solana-paxg">Solana PAXG</a> · <a href="/token/ethereum-paxg">Ethereum PAXG</a> · <a href="/token/solana-xaut0">Solana XAUT0</a> · <a href="/token/ethereum-xaut">Ethereum XAUT</a> · <a href="/token/solana-xaum">Solana XAUm</a> · <a href="/token/solana-dgld">Solana DGLD</a> · <a href="/token/solana-vnxau">Solana VNXAU</a> · <a href="/token/stellar-vnxau">Stellar VNXAU</a> · <a href="/ledger/solana">Solana</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/gold">Gold</a> · <a href="/learn/verify-paxg-reserves-on-chain">Verify PAXG on-chain</a> · <a href="/learn/ethereum-commodity-token-supply">Ethereum token supply</a> · <a href="/learn/stellar-gold-supply">Stellar gold supply</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/glossary">Glossary</a> · <a href="/ledger/all">All ledgers</a> · <a href="/methodology">Methodology</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'Where does a Solana token\'s supply come from?', a: 'From the supply field of the token\'s mint account. ReserveWatch reads it with the public getTokenSupply method, which returns the raw total in base units, the mint\'s decimals, and a decimal-scaled string. It is a token count. It is not a count of holders or of gold, and it is not added to the same project\'s tokens on other chains.' },
    { q: 'What is PAXG on Solana supply?', a: 'It is the supply of the PAXG mint on Solana, read with getTokenSupply and shown on the Solana PAXG token page. Ethereum PAXG is a separate ERC-20 reading. The two supplies are reported separately and never summed across ledgers. A token count does not show that gold is in a vault.' },
    { q: 'What do XAUT0 Solana reserves show?', a: 'XAUt0 on Solana is the omnichain LayerZero form of Tether Gold, tied to locked XAUt on Ethereum. Solana on-chain supply shows the mint\'s token count. It cannot prove physical gold in a vault, and it is not added to the Ethereum XAUt supply. ReserveWatch has not checked any vault.' },
    { q: 'Is VNXAU on Solana the same as VNXAU on Stellar?', a: 'No. VNX Gold is tracked separately on Solana and on Stellar. Each supply is its own ledger reading. ReserveWatch does not sum VNXAU across those ledgers.' },
    { q: 'What are the mint authority and the freeze authority on Solana?', a: 'The mint authority is an optional address that can create new tokens. If a mint has none, its supply is fixed. The freeze authority is an optional address that can freeze a token account, which then cannot receive, transfer, or burn until it is thawed. Setting either to None removes that role permanently. They are issuer controls, not events, and ReserveWatch shows them without a grade.' },
    { q: 'Does a Solana supply figure show that the gold is in a vault?', a: 'No. It is a token count from a public ledger. It does not show that gold exists, sits with a custodian, matches a report, or can be redeemed. ReserveWatch has not checked any vault, and this page is not investment advice.' },
  ],
};

// ---------- Ethereum ----------
export const ETHEREUM_SUPPLY: LearnGuide = {
  slug: 'ethereum-commodity-token-supply',
  title: 'Ethereum commodity token supply · ReserveWatch',
  h1: 'Ethereum commodity tokens: totalSupply and issuer controls',
  crumb: 'Ethereum token supply',
  description: 'How ERC-20 totalSupply is read for PAXG and XAUT on Ethereum, and which issuer controls a contract can add. Not a vault check. Not advice.',
  blurb: 'How ERC-20 totalSupply is read for Ethereum gold tokens, and what issuer controls a contract can add.',
  datePublished: DATED, dateModified: DATED,
  body: () => `<p class="notice"><b>Short version:</b> On Ethereum, a gold token is a smart contract that follows the <b>ERC-20</b> standard (EIP-20). The standard gives every token a <code>totalSupply()</code> function that returns the total token supply. ReserveWatch reads that number for PAX Gold (PAXG) and Tether Gold (XAUT). EIP-20 does not define a pause, a block list, or an address freeze. A contract can add them, and ReserveWatch reads the ones each contract exposes. An Ethereum supply is its own number: it is not added to the same project's tokens on Solana, Stellar, or the XRP Ledger. A token count does not show that gold is in a vault. This page is not investment advice.</p>
<p class="muted">Sources read 8 December 2026: <a href="https://eips.ethereum.org/EIPS/eip-20">ERC-20: Token Standard (EIP-20)</a>, <a href="https://ethereum.org/en/developers/docs/standards/tokens/erc-20/">ethereum.org: ERC-20 Token Standard</a>, <a href="https://eips.ethereum.org/EIPS/eip-1967">ERC-1967: Proxy Storage Slots</a>, and each issuer's own contract-address page, linked in section 3.</p>

<h2>1. What the ERC-20 standard defines</h2>
<p>EIP-20 describes a standard interface for tokens in smart contracts. Its methods are <code>name</code>, <code>symbol</code>, <code>decimals</code>, <code>totalSupply</code>, <code>balanceOf</code>, <code>transfer</code>, <code>transferFrom</code>, <code>approve</code>, and <code>allowance</code>. Its events are <code>Transfer</code> and <code>Approval</code>. Three facts matter for reading a gold token:</p>
<ul>
<li><code>totalSupply()</code> returns the total token supply, as an unsigned 256-bit integer.</li>
<li><code>name</code>, <code>symbol</code>, and <code>decimals</code> are optional in the standard. Other contracts must not expect them. In practice a gold token sets <code>decimals</code>, and ReserveWatch needs it to scale the integer.</li>
<li>The standard says a contract that creates new tokens <em>should</em> fire a <code>Transfer</code> event with the <code>_from</code> address set to <code>0x0</code>. It does not define how tokens are created or destroyed, and it does not define any pause, block list, or freeze function.</li>
</ul>

<h2>2. How the supply figure is read</h2>
<p>ReserveWatch calls <code>totalSupply()</code> and <code>decimals()</code> on the contract through public Ethereum JSON-RPC and divides the integer by ten to the power of <code>decimals</code>. The reading also stores the block number the call used. If one endpoint fails, ReserveWatch tries the next. If none answers, the page keeps the last good figure and says the endpoint was unreachable, or it says the supply was not read. A missing figure is never shown as zero.</p>
<p>The figure is the contract's own count of tokens on Ethereum. It is not a count of holders. Ethereum holder counts, trading price versus spot, and AMM liquidity are not read on these pages, and they show as Not measured.</p>

<h2>3. The two Ethereum tokens on this list</h2>
<ul>
<li><a href="/token/ethereum-paxg">PAX Gold (PAXG)</a>, issued by Paxos. Contract <code>0x45804880De22913dAFE09f4980848ECE6EcbAf78</code>, listed in the <a href="https://docs.paxos.com/guides/stablecoin/paxg/mainnet">Paxos developer docs</a>. Paxos says one token is one troy ounce of gold. Paxos also lists PAXG on other networks. Each network is its own reading.</li>
<li><a href="/token/ethereum-xaut">Tether Gold (XAUT)</a>, issued by Tether. Contract <code>0x68749665FF8D2d112Fa859AA293F07A622782F38</code>, listed on Tether's <a href="https://tether.to/en/supported-protocols/">supported protocols</a> page. Tether says one token is one fine troy ounce of gold. The LayerZero form of Tether Gold on Solana and other networks (XAUt0) is a separate token.</li>
</ul>
<p>Those are the Ethereum gold tokens on the ReserveWatch list. The list is not a claim that no other gold token exists on Ethereum. A token is added when its issuer publishes the contract address. ReserveWatch has not checked the gold behind either token.</p>

<h2>4. Issuer controls a contract can add</h2>
<p>Because EIP-20 leaves them out, each contract decides which controls it has. ReserveWatch reads the ones each contract exposes to a public call:</p>
<ul>
<li><b>Pause.</b> A <code>paused()</code> function that returns true or false, read for PAXG.</li>
<li><b>Owner and supply control.</b> An <code>owner()</code> address on both contracts, and a <code>supplyControl()</code> address on PAXG.</li>
<li><b>Per-address restriction.</b> PAXG exposes <code>isFrozen(address)</code>, an address freeze. XAUT exposes <code>isBlocked(address)</code>, an address block list. ReserveWatch records whether the function answers a call. It does not list which addresses are restricted.</li>
<li><b>Upgradeable proxy.</b> Both tokens sit behind a proxy that delegates to a logic contract. <a href="https://eips.ethereum.org/EIPS/eip-1967">ERC-1967</a> standardizes the storage slots where a proxy keeps the logic contract address and the admin address, and says a change to either slot should emit an event. ReserveWatch reads the implementation and admin addresses from those slots. XAUT uses the ERC-1967 slots, and PAXG uses the older ZeppelinOS slots. A proxy is used for upgradeability, so the logic address can change.</li>
<li><b>Bridge lock balance.</b> Tether documents an adapter contract that holds XAUT locked for the LayerZero XAUt0 form on other networks. That balance is shown on its own line. It is not subtracted from the Ethereum supply, and it is not added to any other network.</li>
</ul>
<p>These are issuer controls, like clawback and freeze on other ledgers. Having one is not an event. ReserveWatch shows them as facts about the contract, with no grade and no label. A control on one chain is not a control on another: Ethereum contracts, Solana mints, Stellar issuer flags, and XRPL account settings are different systems.</p>

<h2>5. How to read the number</h2>
<ol>
<li>Open the token page, or <code>/api/tokens/ethereum-paxg</code> and <code>/api/tokens/ethereum-xaut</code>. The Ethereum list is <a href="/api/tokens?ledger=ethereum">/api/tokens?ledger=ethereum</a>.</li>
<li>Read the supply, the block number, and the time of the reading. Then read the controls beside it.</li>
<li>Keep the unit the issuer states. PAXG and XAUT each name one troy ounce. ReserveWatch does not add them to each other.</li>
<li>Do not add an Ethereum supply to a Solana, Stellar, or XRPL supply. PAXG exists on Ethereum, on Solana, and as Axelar's bridged token on the XRP Ledger. Each is its own row. The Ethereum lock behind the XRPL token is a separate reading and is not added to the XRPL supply. The <a href="/compare/paxg-vs-xaut">PAXG vs XAUT comparison</a> lists the issuers' reports side by side, per network.</li>
</ol>

<h2>6. What the supply does not show</h2>
<p>The number is how many tokens the contract reports. It does not show that gold exists, sits with a custodian, matches an issuer report, or can be redeemed. Issuer reports, when ReserveWatch has stored them, are on <a href="/attestations">/attestations</a>, with their own dates. A ledger supply and a report are different facts. ReserveWatch has not checked any vault.</p>

<h2>7. Questions and answers</h2>
<h3>What does ERC-20 totalSupply return?</h3>
<p>The total token supply, as an unsigned 256-bit integer in the token's smallest unit. ReserveWatch divides it by ten to the power of the token's <code>decimals</code> to show it in whole tokens.</p>
<h3>Does the ERC-20 standard include a pause or a freeze?</h3>
<p>No. EIP-20 defines no pause, block list, or freeze. A contract can add them. ReserveWatch reads the ones PAXG and XAUT expose and shows them as facts, without a grade.</p>
<h3>Why does the same project have different supplies on Ethereum and Solana?</h3>
<p>Because each chain has its own token contract or mint, with its own supply. They are separate readings and are never summed.</p>
<h3>Is an upgradeable contract a problem?</h3>
<p>ReserveWatch does not label it. A proxy lets the logic address change, and ERC-1967 says a change should emit an event. The page shows the implementation and admin addresses it read, and leaves the judgement to the reader.</p>
<p class="muted">Related: <a href="/token/ethereum-paxg">Ethereum PAXG</a> · <a href="/token/ethereum-xaut">Ethereum XAUT</a> · <a href="/ledger/ethereum">Ethereum</a> · <a href="/gold">Gold</a> · <a href="/compare/paxg-vs-xaut">PAXG vs XAUT</a> · <a href="/learn/solana-commodity-token-supply">Solana token supply</a> · <a href="/learn/stellar-gold-supply">Stellar gold supply</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/learn/glossary">Glossary</a> · <a href="/ledger/all">All ledgers</a> · <a href="/methodology">Methodology</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'What does ERC-20 totalSupply return?', a: 'The total token supply, as an unsigned 256-bit integer in the token\'s smallest unit. ReserveWatch calls totalSupply() and decimals() on the contract through public Ethereum JSON-RPC and divides by ten to the power of decimals. It is a token count, not a count of holders or of gold, and it is not added to the same project\'s tokens on other chains.' },
    { q: 'Does the ERC-20 standard include a pause, block list, or freeze?', a: 'No. EIP-20 defines no pause, block list, or address freeze, and it does not define how tokens are created or destroyed. A contract can add them. ReserveWatch reads the controls each contract exposes: paused(), owner(), supplyControl(), and the address restriction (isFrozen on PAXG, isBlocked on XAUT), and shows them without a grade.' },
    { q: 'Which gold tokens does ReserveWatch read on Ethereum?', a: 'PAX Gold (PAXG) from Paxos and Tether Gold (XAUT) from Tether, at the contract addresses those issuers publish. The list is not a claim that no other gold token exists on Ethereum. Each supply is its own reading and is never added to another token or another chain.' },
    { q: 'Does an Ethereum supply figure show that the gold is in a vault?', a: 'No. It is a token count from a public contract. It does not show that gold exists, sits with a custodian, matches a report, or can be redeemed. ReserveWatch has not checked any vault, and this page is not investment advice.' },
  ],
};
