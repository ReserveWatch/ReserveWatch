import { ATTESTATION_EXPLAINER } from './learn-attestation.js';
import { ETHEREUM_SUPPLY, SOLANA_SUPPLY } from './learn-chains.js';
import { CHAIN_PEG_LIQ_USD } from '../ledgers/read.js';

// Learn hub pillar explainers (/learn/:slug). Clear Money Voice: plain words, on-ledger facts, issuer-neutral,
// no investment advice, no vault-audit or proof-of-reserves claims. Rules described here must match monitor.ts.
// Bodies are HTML builders; server.ts passes live thresholds and helpers so numbers never drift from the code.

export interface LearnCtx {
  /** AMM TVL (USD) at or above which a peg reading is graded. */
  lowLiqUsd: number; pegWarnPct: number; pegCritPct: number; maxSpreadPct: number; concWarnPct: number;
  badge: (s: 'ok' | 'warn' | 'critical') => string;
  /** Pre-rendered live table rows (or '') supplied by server.ts. */
  liveTable?: string;
  asOf?: string;
}

export interface LearnGuide {
  slug: string;
  /** <title> */
  title: string;
  h1: string;
  /** Short breadcrumb name. */
  crumb: string;
  description: string;
  /** One-line summary for the /learn hub. */
  blurb: string;
  datePublished: string;
  dateModified: string;
  /** Visible date line. Defaults to "Last updated {long date}". */
  dateline?: string;
  body: (c: LearnCtx) => string;
  /** Extra JSON-LD beyond Breadcrumb + Article (e.g. DefinedTermSet). */
  extraLd?: (url: string) => object[];
  /** FAQPage entries: questions this page already answers. Plain text; same facts as `body`. */
  faq?: (c: LearnCtx) => { q: string; a: string }[];
}

/** Shared review date for the 2 December 2026 learn pages. */
export const LEARN_REVIEWED_ISO = '2026-12-02';
export const LEARN_REVIEWED_LINE = 'Last reviewed: Dec 2, 2026';
/** Review date for the 9 December 2026 learn pages. */
export const LEARN_DEC9_ISO = '2026-12-09';
export const LEARN_DEC9_LINE = 'Last reviewed: Dec 9, 2026';

const n0 = (n: number) => n.toLocaleString('en-US');
const pill = (t: string) => `<span class="pill">${t}</span>`;

// ---------- 1. Peg vs spot ----------
const PEG_VS_SPOT: LearnGuide = {
  slug: 'peg-vs-spot',
  title: 'Commodity peg vs spot: what deviation means · ReserveWatch',
  h1: 'Commodity token peg vs spot: what a price deviation means',
  crumb: 'Peg vs spot',
  description: 'A commodity token peg is the gap between its market price and the metal spot price. A thin pool can look far from spot. Not a vault check. Not advice.',
  blurb: 'How a commodity token\'s market price is compared with spot, and when a thin market is not measured.',
  datePublished: '2026-10-31', dateModified: LEARN_DEC9_ISO, dateline: LEARN_DEC9_LINE,
  body: c => `<p class="notice"><b>Short version:</b> For gold, silver, platinum and palladium tokens, ReserveWatch compares two numbers: the <b>spot price</b> of the metal a token says it represents, and the <b>price the token trades at on its chain</b>. The gap is the <b>peg deviation</b>. On the XRP Ledger we only grade that gap when the token's AMM pools hold at least about $${n0(c.lowLiqUsd)}. On Solana and Stellar we only grade the quoted price when the quote's liquidity is at least $${n0(CHAIN_PEG_LIQ_USD)}. On Ethereum no trading price versus spot is read, so it shows <b>Not measured</b>. A thin market or no market is <b>not measurable</b>, not a broken peg. A peg reading describes trading prices only. It is not proof that metal exists in a vault, and it is not investment advice.</p>
<p class="muted">Sources re-checked 9 December 2026 (2026-12-09): <a href="https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices">LBMA precious metal prices</a>, <a href="https://xrpl.org/docs/concepts/tokens/decentralized-exchange/automated-market-makers">XRPL automated market makers</a>, <a href="https://www.paxos.com/terms-and-conditions/pax-gold-terms-conditions">PAX Gold terms</a>, <a href="https://gold.tether.to/legal/termsofservice">Tether Gold terms</a>, and <a href="https://www.paxos.com/assets/paxg">Paxos PAX Gold</a>. A commodity token, in plain words: <a href="/learn/what-are-commodity-tokens">what commodity tokens are</a>.</p>

<h2>1. The two numbers (XRP Ledger)</h2>
<ul>
<li><b>Spot price per token.</b> We load the spot price per troy ounce (31.1035 g) for gold, silver, platinum or palladium from a public price API. Then we convert it using the weight each issuer says one token represents. A 1-gram gold token's spot value is the gold price divided by 31.1035.</li>
<li><b>On-ledger price.</b> We read the token's AMM (automated market maker) pools on the XRP Ledger against three quote assets: <b>XRP</b>, <b>RLUSD</b> and <b>USDV</b> (Valtorum USD). Each pool implies a price from the ratio of its two reserves. If a token has more than one live pool, we take a TVL-weighted average, so deeper pools count more. The token page names which pools contributed.</li>
</ul>
<p>Peg deviation = (on-ledger price − spot price per token) ÷ spot price per token, shown as a percentage. A positive number means the token traded above spot; a negative number means below.</p>

<h2>Where a token's market price comes from</h2>
<p>The spot figure and the token's market price are different numbers, from different places.</p>
<ul>
<li><b>Spot.</b> For gold, silver, platinum, and palladium, ReserveWatch loads a USD price per troy ounce from a public price API, then converts it by the weight the issuer says one token represents. <a href="https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices">LBMA publishes precious-metal price benchmarks</a> (gold, silver, platinum, and palladium) that many metal markets use as a reference. The figure on a ReserveWatch page is the API price it loaded. It is not, by itself, a claim that the figure is that day's LBMA print.</li>
<li><b>A centralized exchange.</b> A token can also trade on an exchange order book. That book is the venue's own bids and offers. ReserveWatch does not read those books for the peg comparison.</li>
<li><b>An on-chain pool or order book.</b> On the XRP Ledger the comparison uses AMM pools, as section 1 describes. A pool's price is the ratio of its two reserves, before the trading fee. How to read that ratio, and why a thin pool can mislead, is on <a href="/learn/xrpl-amm-commodity-tokens">XRPL AMM pools and commodity tokens</a>. If there is no pool, the middle of a tight DEX bid and ask may be shown, and it is not graded. On Solana and Stellar the comparison uses a quote, as section 5 describes.</li>
</ul>
<p>An issuer's redemption quote is a third number. Paxos and Tether Gold each publish terms that describe how a checked customer can ask the issuer for metal or cash. Those terms are not the trading price. <a href="https://www.paxos.com/terms-and-conditions/pax-gold-terms-conditions">PAX Gold terms</a>, <a href="https://gold.tether.to/legal/termsofservice">Tether Gold terms</a>, and <a href="/learn/commodity-token-redemption">how redemption differs from a trade</a>.</p>

<h2>2. Quote assets on the XRP Ledger: XRP, RLUSD and USDV</h2>
<ul>
<li><b>XRP</b> pools are converted to US dollars with a live XRP/USD rate.</li>
<li><b>RLUSD</b> and <b>USDV</b> pools are valued at a nominal $1 per unit. We do not check those stablecoins' own reserves, and USDV is never graded as a commodity.</li>
<li>USDV pools were added to the count after the first ledger snapshot (October 30, 2026). Many Assetiko metal pairs trade against USDV, so their liquidity and peg readings now include USDV pools that were not counted before.</li>
</ul>

<h2>3. When the XRPL peg reading is reliable</h2>
<p>A small pool can sit far from spot simply because nobody has traded it back into line. That is a liquidity fact, not a broken peg. So ReserveWatch uses a <b>liquidity gate</b>:</p>
<ul>
<li><b>Reliable</b> — the price comes from AMM pools holding at least about <b>$${n0(c.lowLiqUsd)}</b> in total value locked (TVL). Only then is the deviation graded. Under ${c.pegWarnPct}% the comparison says <b>price near spot</b> (measured — a trading price, not a safety rating). From ${c.pegWarnPct}% up to ${c.pegCritPct}% is a prominent caution. ${c.pegCritPct}% or more is critical. The raw check uses the same bands: ${c.badge('ok')}, ${c.badge('warn')}, ${c.badge('critical')}.</li>
<li><b>Not measurable</b> — pools below the gate, or no pool at all. If there is no pool, we may read the middle of the best bid and ask on the DEX order book (only when the spread is ${c.maxSpreadPct}% or less), but an order-book price is <b>never</b> graded as reliable because we do not measure its depth. The comparison shows "Peg not measurable" as a gap, not as a broken peg. The raw check is still ${c.badge('warn')}, which can make the legacy overall WARN. The raw number is kept and marked not graded.</li>
</ul>

<h2>4. Commodities with no spot reference: "not measured"</h2>
<p>Oil, natural gas, electricity, uranium, copper, diamonds, timber and crops have no single free, public spot price that maps cleanly onto a token. Contracts differ by grade, location and delivery terms. So for those classes ReserveWatch shows <b>"price vs spot not measured"</b> instead of a guess. Every other ledger check (supply, issuer flags, liquidity, holders, domain verification) still runs. Each <a href="/commodities">commodity page</a> explains why.</p>

<h2>5. Solana, Stellar, and Ethereum</h2>
<p>The same two numbers are used on the other chains, with a quote in place of an AMM pool and a different liquidity gate. They are not blended with the XRPL reading, and a gap on one chain says nothing about the same project on another chain.</p>
<ul>
<li><b>Solana.</b> The on-chain price is a quoted USD price per token from the Jupiter price API, with the quote's liquidity. It is converted to a price per troy ounce using the weight the issuer states, then compared with spot.</li>
<li><b>Stellar.</b> A classic asset is priced by a Horizon path quote into USDC. That quote carries no liquidity figure, so the reading shows the price per troy ounce and says <b>thin market, not graded</b>. A SEP-41 contract is priced by a path quote from the AQUA network AMM API, which also returns a liquidity figure.</li>
<li><b>Graded only above the gate.</b> On Solana and Stellar a quote is graded only when its liquidity is at least $${n0(CHAIN_PEG_LIQ_USD)}. Under 3% from spot the reading says within that gap of spot, from 3% up to 10% is a caution, and 10% or more is critical. A quote under the gate, or one with no liquidity figure, is not graded.</li>
<li><b>Ethereum.</b> ReserveWatch reads <code>totalSupply</code> and issuer controls for PAXG and XAUT. It does not read a trading price versus spot, AMM liquidity, or holders for them, so those show as Not measured. A missing price is not a peg of zero.</li>
</ul>
<p>Chain guides: <a href="/learn/solana-commodity-token-supply">Solana token supply</a>, <a href="/learn/stellar-gold-supply">Stellar gold supply</a>, <a href="/learn/ethereum-commodity-token-supply">Ethereum token supply</a>.</p>

<h2>6. What a peg reading does — and does not — tell you</h2>
<ul>
<li><b>It does</b> show whether the token's on-ledger trading price is close to the value of the metal it says it represents, at the time of reading.</li>
<li><b>It does not</b> show that the metal exists, is insured, or can be redeemed. ReserveWatch does not audit vaults or custodians, and on-ledger data is not proof of reserves.</li>
<li><b>It does not</b> tell anyone to acquire, dispose of, or hold a token. A token near spot can still carry other limits (clawback, freeze, concentration); a token far from spot may simply have a thin pool.</li>
</ul>

${c.liveTable ? `<h2>7. Live XRPL readings${c.asOf ? ` <span class="muted" style="font-size:14px;font-weight:400">(as of ${c.asOf})</span>` : ''}</h2>${c.liveTable}<p class="muted">This table lists XRPL tokens. Live values update about every five minutes on each token page and in the free <a href="/api/tokens">JSON API</a> (<code>peg</code> and <code>liquidity</code> fields). Solana, Stellar, and Ethereum readings are on <a href="/ledger/all">all ledgers</a>.</p>` : ''}

<p class="muted">Related: <a href="/methodology#peg">Methodology: peg</a> · <a href="/learn/what-are-commodity-tokens">What commodity tokens are</a> · <a href="/learn/xrpl-amm-commodity-tokens">XRPL AMM pools</a> · <a href="/ledger/all">All ledgers</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/learn/glossary">Glossary</a> · <a href="/learn/unverified-listings">Unverified listings explained</a> · <a href="/snapshots">Ledger snapshots</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: c => [
    { q: 'What is peg deviation?', a: `For gold, silver, platinum and palladium tokens, ReserveWatch compares the spot price of the metal a token says it represents with the price the token trades at on its chain. The gap is the peg deviation: (on-ledger price − spot price per token) ÷ spot price per token, shown as a percentage. A positive number means the token traded above spot; a negative number means below. The market price can come from an on-chain AMM pool or, on other chains, a quote. A centralized-exchange order book is a different price, and ReserveWatch does not read it for this comparison. A peg reading describes trading prices only. It is not proof that metal exists in a vault, and it is not investment advice.` },
    { q: 'When is a peg reading graded?', a: `ReserveWatch grades the gap only when the token's AMM pools hold at least about $${n0(c.lowLiqUsd)} in total value locked. Under ${c.pegWarnPct}% the comparison says price near spot (measured, not a safety rating) and the raw check is OK. From ${c.pegWarnPct}% up to ${c.pegCritPct}% is a caution, and the raw check is WARN. ${c.pegCritPct}% or more is critical on both the comparison and the raw check. Pools below that gate, or no pool at all, are not measurable: the comparison shows a gap, not a broken peg, and the raw check stays WARN. If there is no pool, the middle of the best bid and ask on the DEX order book may be shown when the spread is ${c.maxSpreadPct}% or less, but an order-book price is never graded as reliable.` },
    { q: 'Is peg vs spot read on Solana, Stellar, and Ethereum?', a: `On Solana and Stellar, ReserveWatch compares a quoted USD price per troy ounce with spot, and grades it only when the quote's liquidity is at least $${n0(CHAIN_PEG_LIQ_USD)}: under 3% from spot is within that gap, 3% up to 10% is a caution, and 10% or more is critical. A quote under the gate, or one with no liquidity figure, is not graded. On Ethereum, no trading price versus spot is read for PAXG or XAUT, so it shows Not measured. A missing price is not a peg of zero, and each chain is a separate reading.` },
    { q: 'Which commodities show "price vs spot not measured"?', a: 'Oil, natural gas, electricity, uranium, copper, diamonds, timber and crops have no single free, public spot price that maps cleanly onto a token. For those classes ReserveWatch shows "price vs spot not measured" instead of a guess. Every other ledger check (supply, issuer flags, liquidity, holders, domain verification) still runs.' },
    { q: 'What does a peg reading not show?', a: 'It does not show that the metal exists, is insured, or can be redeemed. ReserveWatch does not audit vaults or custodians, and on-ledger data is not proof of reserves. It does not tell anyone to acquire, dispose of, or hold a token. A token near spot can still carry other limits (clawback, freeze, concentration); a token far from spot may simply have a thin pool. An issuer redemption quote, such as the process in the PAX Gold or Tether Gold terms, is a different number from the trading price.' },
  ],
};

// ---------- 2. Unverified listings / issuer link unconfirmed ----------
const UNVERIFIED: LearnGuide = {
  slug: 'unverified-listings',
  title: 'Unverified listing label · ReserveWatch',
  h1: '"Unverified listing" and "Issuer link unconfirmed": what the labels mean',
  crumb: 'Unverified listings',
  description: 'What "Unverified listing" and "Issuer link unconfirmed" mean on XRPL, and what they do not mean. Not an allegation.',
  blurb: 'Two soft labels, what they mean, and what they do not mean.',
  datePublished: '2026-10-31', dateModified: '2026-12-04',
  body: c => `<p class="notice"><b>Short version:</b> On the XRP Ledger, anyone can create a token with any name. So ReserveWatch checks whether the project a token points to <b>confirms the issuer account itself</b>. A project list that leaves the account out is a <b>records conflict</b> (a prominent caution). A project that simply has not published a listing is <b>not confirmed</b>. Those are different. A label is a statement about what we could verify. It is <b>not</b> an accusation, and it says nothing about anyone's intentions or reserves.</p>

<h2>Definitions</h2>
<dl>
<dt id="issuer-address">Issuer address</dt>
<dd>The XRPL account that issued the token. Together with the currency code, it is the token's identity. The name on a website is not.</dd>
<dt id="currency-code">Currency code</dt>
<dd>The short code on the token, such as GOLD or XAU. It is not unique. Two accounts can issue the same code. They are different tokens.</dd>
<dt id="domain-field">Domain</dt>
<dd>A website name the issuer account can set on the ledger. Anyone can type any name into that field. The field alone does not confirm the account.</dd>
<dt id="toml">xrp-ledger.toml</dt>
<dd>A file the website publishes at <code>https://example.com/.well-known/xrp-ledger.toml</code>. The XRPL documentation describes it as the place a site lists the accounts it controls. ReserveWatch looks for the issuer address in that file, or on an official token page the project publishes.</dd>
<dt id="two-way">Two-way confirmation</dt>
<dd>The account's Domain points at a website, and that website's file or token page lists the same account. When both directions match, the comparison says <b>Identity confirmed</b>. That confirms the account link only. It is not a backing guarantee.</dd>
<dt id="domain-gap">Domain not confirmed</dt>
<dd>The account names a domain, but the file is missing or does not list the account. The comparison says <b>Domain not confirmed</b>. The raw domain check is still ${c.badge('warn')}. A missing file is not the same as a project token list that contradicts the account.</dd>
<dt id="records-conflict">Records conflict</dt>
<dd>The label <b>Unverified listing</b>. The account points at a project, and that project's own list leaves the account out. The sources disagree. See section 3.</dd>
<dt id="not-confirmed">Not confirmed</dt>
<dd>The label <b>Issuer link unconfirmed</b>. Third parties attribute the account to a project, and the project has published nothing that lists it. Nothing contradicts the link. See section 4.</dd>
</dl>
<p class="muted">The file format is described in the <a href="https://xrpl.org/docs/references/xrp-ledger-toml">XRPL xrp-ledger.toml reference</a>.</p>

<h2>1. Why issuer identity needs checking</h2>
<p>A token on the XRP Ledger is identified by its <b>issuer address</b> plus a <b>currency code</b>. The code ("GOLD", "XAU") is not unique: two different accounts can issue tokens with the same code. The only reliable way to know which token belongs to which project is for the project to publish the issuer address itself, in a place it controls.</p>

<h2>2. Two-way domain verification</h2>
<p>The XRP Ledger has a standard way to do this, described in the XRPL documentation for <code>xrp-ledger.toml</code>:</p>
<ol>
<li><b>Ledger → website.</b> The issuer account sets its <b>Domain</b> field on the ledger (for example <code>example.com</code>).</li>
<li><b>Website → ledger.</b> That website publishes a file at <code>https://example.com/.well-known/xrp-ledger.toml</code> that lists the issuer address.</li>
</ol>
<p>When both directions match, the comparison says <b>Identity confirmed</b> (measured). That confirms the account link only. It is not a backing guarantee. If the account claims a domain but the file is missing or does not list the account, the comparison says <b>Domain not confirmed</b>. The raw domain check is still ${c.badge('warn')}. One direction alone is not enough: anyone can type any domain into their account's Domain field. A missing file is not the same as a project token list that contradicts the account.</p>

<h2>3. "${pill('Unverified listing')}" — what it means</h2>
<p><b>It means:</b> the issuer account points to a project (for example through its on-ledger Domain), but that project's own published token list or <code>xrp-ledger.toml</code> does <b>not</b> include this account. The project's own source and the account disagree, so identity and backing could not be confirmed from those sources. The comparison shows this as <b>Critical — records conflict</b>, and the raw check is ${c.badge('critical')}. A holder cannot tell from those public sources whether the token is connected to the project it references. That is conflicting evidence. It is not a fraud finding.</p>

<h2>4. "${pill('Issuer link unconfirmed')}" — what it means</h2>
<p><b>It means:</b> third-party registries or data providers attribute the account to a project, but the project itself publishes no <code>xrp-ledger.toml</code> or official page listing the account. Nothing contradicts the link; it simply cannot be confirmed from the issuer's own channels. The comparison shows <b>Not confirmed</b>, not Critical. The raw check is still ${c.badge('warn')}, so the legacy overall can be WARN for this gap alone. It is common for newer or institution-only (represented) assets that are not marketed to the public.</p>

<h2>5. What neither label means</h2>
<ul>
<li>It is <b>not</b> a fraud finding, and it does not state that the token is unbacked.</li>
<li>ReserveWatch makes <b>no allegation</b> against any person or company.</li>
<li>It does <b>not</b> mean a token without the label is safe or fully backed. Verified identity is one check among many, and ReserveWatch does not audit vaults or attest to reserves.</li>
<li>It is <b>not</b> investment advice or a recommendation about any token.</li>
</ul>

<h2>6. How a label is removed</h2>
<p>Labels follow published rules, the same for every issuer. A label comes off when the project confirms the account from a source it controls — usually by listing the issuer address in its <code>xrp-ledger.toml</code> or on an official token page. Issuers can also <a href="/contact">contact us</a> with that link and we will review the listing.</p>

<h2>7. How to check a token yourself</h2>
<ol>
<li>Copy the issuer address from the token page (it links to a public explorer).</li>
<li>Find the project's official website from a source you trust, not from the token itself.</li>
<li>Open <code>/.well-known/xrp-ledger.toml</code> on that site, or its official token page, and look for the exact issuer address.</li>
<li>If the address is not there, treat the link between the token and the project as unconfirmed.</li>
</ol>
${c.liveTable ? `<h2>Tokens currently carrying a label${c.asOf ? ` <span class="muted" style="font-size:14px;font-weight:400">(as of ${c.asOf})</span>` : ''}</h2>${c.liveTable}<p class="muted">Shown for transparency only — not an endorsement, and not an allegation of wrongdoing.</p>` : ''}

<p class="muted">Related: <a href="/methodology">Methodology</a> · <a href="/learn/glossary">Glossary</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/xrpl-freeze-clawback-escrow">Freeze, clawback, and token escrow</a> · <a href="/faq">FAQ</a> · <a href="/about">About</a> · <a href="/independent">Independence</a> · <a href="https://xrpl.org/docs/references/xrp-ledger-toml">xrp-ledger.toml reference</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'What does "Unverified listing" mean?', a: 'The issuer account points to a project (for example through its on-ledger Domain), but that project\'s own published token list or xrp-ledger.toml does not include this account. The project\'s own source and the account disagree, so ReserveWatch cannot confirm identity or backing from those sources. The comparison shows this as a Critical records conflict, and the raw check is CRITICAL. A label is a statement about what could be verified. It is not an accusation and not a fraud finding.' },
    { q: 'What does "Issuer link unconfirmed" mean?', a: 'Third-party registries or data providers attribute the account to a project, but the project itself publishes no xrp-ledger.toml or official page listing the account. Nothing contradicts the link; it simply cannot be confirmed from the issuer\'s own channels. The comparison shows Not confirmed, not Critical. The raw check is still WARN. It is common for newer or institution-only (represented) assets that are not marketed to the public.' },
    { q: 'What is two-way domain verification?', a: 'The issuer account sets a Domain on the ledger, and that website publishes /.well-known/xrp-ledger.toml, or an official token page, that lists the same issuer address. When both directions match, the comparison says Identity confirmed. That confirms the account link only. It is not a backing guarantee. One direction is not enough, because anyone can type any domain into the account\'s Domain field.' },
    { q: 'How is a records conflict different from an unconfirmed link?', a: 'A records conflict means the project\'s own list leaves the account out, so the sources disagree. The comparison shows Critical. An unconfirmed link means the project has published nothing that lists the account, and nothing contradicts the attribution. The comparison shows Not confirmed, not Critical. A missing domain file is its own gap. It is not, by itself, a records conflict.' },
    { q: 'What do these labels not mean?', a: 'Neither label is a fraud finding, and neither states that a token is unbacked. ReserveWatch makes no allegation against any person or company. A token without the label is not thereby safe or fully backed. Verified identity is one check among many, and ReserveWatch does not audit vaults or attest to reserves. Neither label is investment advice or a recommendation about any token.' },
    { q: 'How does a label come off?', a: 'Labels follow published rules, the same for every issuer. A label comes off when the project confirms the account from a source it controls — usually by listing the issuer address in its xrp-ledger.toml or on an official token page. Issuers can send that link through the contact page, and ReserveWatch reviews the listing under the same rules.' },
  ],
};

// ---------- 3. Glossary ----------
export interface GlossaryTerm { id: string; term: string; def: (c: LearnCtx) => string }
export const GLOSSARY: GlossaryTerm[] = [
  { id: 'commodity-token', term: 'Commodity token', def: () => `A token on a public ledger that represents a claim on, or a price exposure to, a physical commodity held off the chain. The token is not the commodity. A ledger can show supply and issuer flags. It cannot show that metal or goods are in a vault. <a href="/learn/what-are-commodity-tokens">What commodity tokens are</a>.` },
  { id: 'amm-tvl', term: 'AMM TVL', def: c => `<b>Automated market maker total value locked.</b> An AMM pool on the XRP Ledger holds two assets (for example a gold token and XRP) and lets anyone trade against it. The pool price is the ratio of those two amounts. TVL is the US-dollar value of everything in the pool. ReserveWatch adds up a token's pools against XRP, RLUSD and USDV. Below about $${n0(c.lowLiqUsd)}, the pool is treated as too thin for a meaningful price. <a href="/learn/xrpl-amm-commodity-tokens">How to read an XRPL AMM pool</a>.` },
  { id: 'circulating-vs-treasury', term: 'Circulating vs treasury supply', def: () => `<b>Raw obligations</b> are every token the issuer has outstanding on trust lines. <b>Treasury</b> is the part held by wallets the issuer says it controls (pre-issued or not yet sold). <b>Circulating supply</b> is raw obligations minus treasury. On-ledger supply counts tokens; it does not prove any physical asset exists.` },
  { id: 'trust-line', term: 'Trust line', def: () => `The link an account must open to an issuer before it can hold that issuer's token. Each trust line ties one holder to one issuer for one currency code. <a href="/learn/clawback-freeze-trust-lines">More on trust lines</a>.` },
  { id: 'clawback', term: 'Clawback', def: c => `An issuer setting (<code>allowTrustLineClawback</code>) that lets the issuer pull tokens back out of a holder's account. It can only be turned on before the issuer has any trust lines, and it cannot be turned off. The comparison shows it as a <b>Feature</b>: some regulated issuers choose it, holders do not have final control of their balance, and the label does not say a clawback has happened or that the power is risk-free. The raw check is still ${c.badge('warn')}, so the legacy overall can be WARN for this feature alone.` },
  { id: 'freeze-nofreeze', term: 'Freeze / NoFreeze', def: () => `By default an issuer can <b>freeze</b> an individual trust line, which stops that holder sending the token to anyone except the issuer. Setting <b>NoFreeze</b> gives up individual freeze and deep freeze permanently. It does not stop the issuer from turning Global Freeze on. "Can freeze" is shown as normal context, not as a problem. <a href="/learn/clawback-freeze-trust-lines">More on freeze</a>.` },
  { id: 'global-freeze', term: 'Global Freeze', def: c => `An issuer setting that freezes <b>every</b> trust line at once, so the token cannot move between holders. ReserveWatch marks it ${c.badge('critical')}. NoFreeze does not block turning Global Freeze on. Once it is on, an issuer that has set NoFreeze cannot turn it off. <a href="/learn/clawback-freeze-trust-lines">More on Global Freeze</a>.` },
  { id: 'requireauth', term: 'RequireAuth', def: () => `An issuer setting that requires the issuer to approve each trust line before it can hold tokens. Common for regulated or institution-only tokens. Shown as context, not as a problem.` },
  { id: 'domain-toml', term: 'Domain / xrp-ledger.toml', def: () => `The <b>Domain</b> is a website name an issuer account can set on the ledger. The <b>xrp-ledger.toml</b> file is published by that website at <code>/.well-known/xrp-ledger.toml</code> and can list the issuer's accounts. When both point at each other, the issuer is verified two ways. <a href="/learn/unverified-listings">More on verification</a>.` },
  { id: 'health-labels', term: 'OK / WARN / CRITICAL', def: c => `The <b>legacy overall</b>. Each raw check is ${c.badge('ok')}, ${c.badge('warn')} or ${c.badge('critical')}, and a token's legacy overall is its worst check. A feature such as clawback, or a gap such as "no pool", still makes that overall WARN. The live comparison (measured, feature, not confirmed / not measurable, caution) is separate and does not rewrite these checks. Neither model is a rating, an audit, an opinion on solvency, or advice. <a href="/methodology">How classification works</a>.` },
  { id: 'peg-deviation', term: 'Peg deviation', def: c => `How far a metal token's on-ledger price is from the spot price of the metal it represents, in percent. Graded only when AMM pools hold at least about $${n0(c.lowLiqUsd)}: under ${c.pegWarnPct}% is price near spot (measured, not a safety rating), ${c.pegWarnPct}–${c.pegCritPct}% is a caution, ${c.pegCritPct}% or more is critical. Below that gate the comparison says not measurable, and the raw check stays WARN. Not measured for commodities without a public spot reference. <a href="/learn/peg-vs-spot">More on peg vs spot</a>.` },
  { id: 'quote-assets', term: 'Quote assets (XRP / RLUSD / USDV)', def: () => `The assets a token's AMM pools are paired against. ReserveWatch reads pools against <b>XRP</b> (converted with a live XRP/USD rate), <b>RLUSD</b> and <b>USDV</b> (Valtorum USD), both valued at a nominal $1. ReserveWatch does not check those stablecoins' own reserves.` },
  { id: 'mint-authority', term: 'Mint authority (Solana)', def: () => `An optional address on a Solana token mint that can create new tokens. If a mint has no mint authority, its supply is fixed. Setting an authority to None is permanent. It is an issuer control, not an event. <a href="/learn/solana-commodity-token-supply">More on Solana token supply</a>.` },
  { id: 'freeze-authority', term: 'Freeze authority (Solana)', def: () => `An optional address on a Solana token mint that can freeze a token account. A frozen account keeps its owner, mint, and balance but cannot receive, transfer, or burn tokens until it is thawed. If the authority is revoked, accounts for that mint can no longer be frozen. <a href="/learn/solana-commodity-token-supply">More on Solana token supply</a>.` },
  { id: 'token-2022', term: 'Token-2022 and permanent delegate (Solana)', def: () => `Token-2022, also called the Token Extension Program, is a superset of Solana's original Token Program with optional extensions. A <b>permanent delegate</b> is a mint-level authority that can authorize transfers and burns for any token account of the mint, and owners cannot revoke it. A <b>pausable</b> mint lets a pause authority stop transfers, mints, and burns for the whole mint. <a href="/learn/solana-commodity-token-supply">More on Token-2022</a>.` },
  { id: 'stellar-issuer-flags', term: 'Issuer flags (Stellar)', def: () => `Settings on a Stellar issuing account. AUTH_REQUIRED means the issuer must approve an account before it can hold the asset. AUTH_REVOCABLE lets the issuer revoke a trustline's authorization, which freezes the asset held by that account. AUTH_CLAWBACK_ENABLED lets the issuer take back (burn) the asset from trustlines created afterward. AUTH_IMMUTABLE means those authorization flags can no longer be set. <a href="/learn/stellar-gold-supply">More on Stellar gold supply</a>.` },
  { id: 'erc20-total-supply', term: 'totalSupply (Ethereum ERC-20)', def: () => `The ERC-20 function that returns a token contract's total token supply as an integer in the token's smallest unit. ReserveWatch divides it by ten to the power of the contract's <code>decimals</code>. EIP-20 defines no pause, block list, or freeze. A contract can add them. <a href="/learn/ethereum-commodity-token-supply">More on Ethereum token supply</a>.` },
  { id: 'upgradeable-proxy', term: 'Upgradeable proxy (Ethereum)', def: () => `A contract that delegates its calls to a separate logic contract. ERC-1967 standardizes the storage slots that hold the logic address and the admin address. The logic address can change, and the standard says a change should emit an event. ReserveWatch shows the addresses it read. It does not label a proxy as good or bad. <a href="/learn/ethereum-commodity-token-supply">More on Ethereum issuer controls</a>.` },
  { id: 'unverified-listing', term: 'Unverified listing / Issuer link unconfirmed', def: () => `Labels for issuers ReserveWatch could not confirm from the project's own sources. "Unverified listing": the project's own list does not include the account (comparison: Critical records conflict; raw check stays critical). "Issuer link unconfirmed": third parties attribute the account to a project, but the project publishes nothing listing it (comparison: Not confirmed; raw check stays warn). Neither is an allegation. <a href="/learn/unverified-listings">What the labels mean</a>.` },
];

/** Visible text of a glossary definition. Cross-links are navigation, not part of the definition. */
const plain = (html: string) => html
  .replace(/\s*<a\b[^>]*>.*?<\/a>/gi, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+\./g, '.')
  .replace(/\.{2,}/g, '.')
  .replace(/\s+/g, ' ').trim();

/** Question text for a glossary heading already on the page. */
const glossaryQuestion = (term: string) => ({
  'Commodity token': 'What is a commodity token?',
  'AMM TVL': 'What is AMM TVL?',
  'Circulating vs treasury supply': 'What is circulating supply versus treasury supply?',
  'Trust line': 'What is a trust line?',
  'Clawback': 'What is clawback?',
  'Freeze / NoFreeze': 'What do freeze and NoFreeze mean?',
  'Global Freeze': 'What is Global Freeze?',
  'RequireAuth': 'What is RequireAuth?',
  'Domain / xrp-ledger.toml': 'What are Domain and xrp-ledger.toml?',
  'OK / WARN / CRITICAL': 'What do OK, WARN and CRITICAL mean?',
  'Peg deviation': 'What is peg deviation?',
  'Quote assets (XRP / RLUSD / USDV)': 'What are quote assets (XRP, RLUSD and USDV)?',
  'Mint authority (Solana)': 'What is a mint authority on Solana?',
  'Freeze authority (Solana)': 'What is a freeze authority on Solana?',
  'Token-2022 and permanent delegate (Solana)': 'What are Token-2022 and a permanent delegate on Solana?',
  'Issuer flags (Stellar)': 'What are Stellar issuer flags?',
  'totalSupply (Ethereum ERC-20)': 'What is ERC-20 totalSupply on Ethereum?',
  'Upgradeable proxy (Ethereum)': 'What is an upgradeable proxy on Ethereum?',
  'Unverified listing / Issuer link unconfirmed': 'What do "Unverified listing" and "Issuer link unconfirmed" mean?',
}[term] ?? `What is ${term}?`);

const GLOSSARY_GUIDE: LearnGuide = {
  slug: 'glossary',
  title: 'Commodity token glossary · ReserveWatch',
  h1: 'Glossary: commodity token terms in plain words',
  crumb: 'Glossary',
  description: 'Plain definitions for commodity-token terms on XRPL, Solana, Stellar, and Ethereum: AMM depth, trust lines, mint authority, totalSupply, peg. Not advice.',
  blurb: 'Short, plain definitions of every term on ReserveWatch pages, for every chain tracked.',
  datePublished: '2026-10-31', dateModified: LEARN_DEC9_ISO,
  body: c => `<p class="notice">Plain definitions of the words ReserveWatch uses, for XRPL, Solana, Stellar, and Ethereum. These describe ledger settings and readings; none of them is investment advice, and none proves reserves. Measured does not mean safe.</p>
<p class="muted">Jump to: ${GLOSSARY.map(g => `<a href="#${g.id}">${g.term}</a>`).join(' · ')}</p>
<dl>${GLOSSARY.map(g => `<dt id="${g.id}" style="margin-top:16px"><h2 style="font-size:1.15em;margin:0">${g.term}</h2></dt><dd style="margin:6px 0 0 0;line-height:1.55">${g.def(c)}</dd>`).join('')}</dl>
<p class="muted" style="margin-top:24px">Related: <a href="/methodology">Methodology</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/unverified-listings">Unverified listings</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/solana-commodity-token-supply">Solana token supply</a> · <a href="/learn/stellar-gold-supply">Stellar gold supply</a> · <a href="/learn/ethereum-commodity-token-supply">Ethereum token supply</a> · <a href="/learn/xrpl-lending-vault-glossary">Lending vault glossary</a> · <a href="/learn">All guides</a></p>`,
  extraLd: url => [{
    '@context': 'https://schema.org', '@type': 'DefinedTermSet', '@id': url + '#terms', name: 'ReserveWatch glossary of commodity token terms', url,
    hasDefinedTerm: GLOSSARY.map(g => ({ '@type': 'DefinedTerm', '@id': `${url}#${g.id}`, name: g.term, url: `${url}#${g.id}`, inDefinedTermSet: url + '#terms' })),
  }],
  faq: c => GLOSSARY.map(g => ({ q: glossaryQuestion(g.term), a: plain(g.def(c)) })),
};

/** New pillar guides served from this module, in hub order. */
// ---------- 4. XRPL lending loans and collateral ----------
const XRPL_LENDING_LOANS: LearnGuide = {
  slug: 'xrpl-lending-loans-collateral',
  title: 'XRPL loans have no on-ledger collateral · ReserveWatch',
  h1: 'XRPL lending loans have no on-ledger collateral',
  crumb: 'XRPL lending loans',
  description: 'XLS-66 lending loans carry no on-ledger collateral. They rely on first-loss cover and broker terms. V1.1 closed-ended vault rules, sourced. Not advice.',
  blurb: 'Why XRPL lending loans are uncollateralized on the ledger, and what V1.1 changes for new brokers.',
  datePublished: '2026-12-01', dateModified: '2026-12-01',
  body: () => `<p class="notice"><b>Short version:</b> On the XRP Ledger, a lending-protocol loan is an uncollateralized, fixed-term loan. Nothing is posted on the ledger as collateral for the loan. Credit assessment and any off-ledger security sit in the broker's underwriting and in the broker's terms with the borrower, which ReserveWatch cannot read. First-loss cover is optional capital the broker may deposit; it is not loan collateral. This page describes the public specifications. It is not investment advice, not an audit, and not a claim that any vault or reserve was verified.</p>
<p class="muted">Sources read 1 December 2026: <a href="https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html">XLS-66 Lending Protocol</a>, <a href="https://xrpl.org/docs/concepts/tokens/lending-protocol">xrpl.org, Lending Protocol</a>, and <a href="https://xls.xrpl.org/xls/XLS-0066-lending-protocol/66.4-lending-protocol-v1_1/66.4.2-closed-ended-loan-gates.html">XLS-66.4.2 closed-ended loan gates (LendingProtocolV1_1)</a>. Vault phases come from <a href="https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html">XLS-65</a>.</p>

<h2>1. What an XLS-66 loan is</h2>
<p>XLS-66 adds two ledger entries, <code>LoanBroker</code> and <code>Loan</code>, on top of a Single Asset Vault (XLS-65). Depositors put one asset into the vault. The loan broker may then originate a fixed-term, interest-accruing loan by transferring principal from the vault to a borrower. The specification's own words call these <b>on-chain uncollateralized</b> loans. The current design intentionally omits automated on-ledger collateral and liquidation, and relies on off-chain underwriting to assess the borrower.</p>
<p>There is no collateral asset field on the Loan entry. If ReserveWatch later publishes loan records, <code>collateral_asset</code> is always <code>null</code> for that reason. An absent collateral field is not a zero of collateral; there is no on-ledger collateral to measure.</p>

<h2>2. First-loss cover is not collateral</h2>
<p>The broker may optionally deposit first-loss capital into the loan broker (CoverAvailable), in the same asset as the vault. Three on-ledger parameters describe it:</p>
<ul>
<li><b>CoverAvailable</b> — the amount of cover the broker has deposited.</li>
<li><b>CoverRateMinimum</b> — the share of outstanding debt that cover is supposed to meet.</li>
<li><b>CoverRateLiquidation</b> — the maximum share of the minimum required cover that can be moved into the vault if a loan is defaulted.</li>
</ul>
<p>If available cover falls below the minimum, the specification says the broker cannot originate new loans and cannot take fees directly; fees go to cover instead. On a default, cover can absorb part of the loss before depositors absorb the rest. Cover can be zero. It is held by the broker, not posted against a named loan as collateral, and it does not make a loan collateralized on the ledger.</p>
<p>Anything agreed off the ledger — a security interest, a guarantee, a contract between broker and borrower — is outside what the ledger, and ReserveWatch, can read.</p>

<h2>3. LendingProtocolV1_1: closed-ended vaults for new brokers</h2>
<p>Closed-ended vaults move through three phases from on-ledger dates (XLS-65): <b>Subscription</b> (deposits open, until SubscriptionDate), <b>Investment</b> (no deposits or withdrawals), and <b>Redemption</b> (withdrawals open, from RedemptionDate). Open-ended vaults have no phases.</p>
<p>Under <code>LendingProtocolV1_1</code>, a <b>new</b> loan broker can be created only against a closed-ended vault. Creating one against an open-ended vault fails (<code>tecNO_PERMISSION</code>). A broker that already exists on an open-ended vault can still be updated. This rule applies when a broker is created, not when an existing broker is changed.</p>
<p>On a closed-ended vault, a new loan may be originated only during the Investment phase, and only if the final scheduled payment plus a 60-second buffer falls before the vault's RedemptionDate. The buffer is a floor on the scheduled dates, not a promise that the borrower will pay on time. Repayment, loan management and loan deletion remain allowed in every phase, so late funds can still return to the vault after redemption opens.</p>
<p>Those V1_1 rules take effect when the <code>LendingProtocolV1_1</code> amendment is enabled on the network. The parent Lending Protocol, without V1_1, does not apply the closed-ended broker and origination gates. Amendment status: <a href="/vaults">/vaults</a>.</p>

<h2>4. What this is not</h2>
<p>This page is a reading of the public specifications. It is not a review of any broker, vault, or borrower. It is not a claim that first-loss cover will be deposited, or that it will be enough. It is not investment, legal, or credit advice, and it is not a vault or reserve verification.</p>
<p class="muted" style="margin-top:24px">Related: <a href="/vaults">Vault reserves amendment status</a> · <a href="/learn/xrpl-lending-vault-glossary">Lending vault glossary</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'Do XRPL lending loans have on-ledger collateral?', a: 'No. XLS-66 lending loans are uncollateralized on the ledger. There is no collateral asset on the Loan entry. Credit assessment and any off-ledger security sit in the broker\'s underwriting and terms, which are not on the ledger.' },
    { q: 'Is first-loss cover the same as collateral?', a: 'No. First-loss cover is optional capital a loan broker may deposit. On a default, some of that cover can be moved into the vault to absorb part of the loss. It is held by the broker, it can be zero, and it is not collateral posted against a loan.' },
    { q: 'What does LendingProtocolV1_1 change for new brokers?', a: 'After LendingProtocolV1_1 is enabled, a new loan broker can be created only against a closed-ended vault. Existing brokers on an open-ended vault can still be updated. New loans on a closed-ended vault may be originated only during the Investment phase, and only if the final scheduled payment plus a 60-second buffer falls before RedemptionDate. Repayment and loan management stay available in every phase.' },
  ],
};

// ---------- 5. How diamond tokenization works ----------
const DIAMOND_TOKENIZATION: LearnGuide = {
  slug: 'how-diamond-tokenization-works',
  title: 'How diamond tokenization works: commodity · ReserveWatch',
  h1: 'How does diamond tokenization work?',
  crumb: 'Diamond tokenization',
  description: 'How diamond tokenization works: a ledger claim, not the stone. Grading reports, custody, and why diamonds have no single spot price. Not advice.',
  blurb: 'How diamond tokenization works, whether diamonds can be tokenized, and the valuation limits of a diamond-backed token.',
  datePublished: LEARN_REVIEWED_ISO, dateModified: '2026-12-30', dateline: 'Last reviewed: Dec 30, 2026',
  body: () => `<p class="notice"><b>How does diamond tokenization work?</b> An issuer records a claim on a ledger. The claim may point to one stone, a parcel, or a share of a collection. A custodian holds the stone, or claims to hold it. The token is not the diamond. The ledger can show who issued the token, how many exist, and which controls the issuer kept. It cannot show that a stone exists, sits in a vault, matches a grading report, or is priced correctly. Holders rely on the issuer's terms for any redemption. This page is education, not investment advice, and ReserveWatch has not checked any vault.</p>
<p class="muted">Sources re-checked 30 December 2026 (2026-12-30): <a href="https://www.gia.edu/gem-lab">GIA analysis and grading</a>, <a href="https://4cs.gia.edu/">GIA 4Cs</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/trust-line-tokens">XRPL trust-line tokens</a>, <a href="https://ctrl-alt.co">Ctrl Alt</a>, <a href="https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/crypto-asset-securities">SEC investor alert on crypto asset securities (23 March 2023)</a>, and the FTC Jewelry Guides as published in <a href="https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-23">16 CFR Part 23</a>.</p>

<h2>1. What gets tokenized</h2>
<p>Two setups are common. In the first, the token points to one named stone, or one named parcel, that a custodian says it holds. In the second, many holders share a pooled claim on a collection of stones. Either way, the token is an entry on a ledger. It records a claim against an issuer. It does not put the stone on the ledger.</p>
<p>On the XRP Ledger, that claim is a trust-line token: an IOU from one issuing account, for one currency code. Two tokens with the same code from different issuers are different tokens. <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/trust-line-tokens">XRPL's trust-line token docs</a> describe that structure. Other ledgers use their own token accounts. The idea is the same: the chain records the claim, not the diamond.</p>
<p>ReserveWatch tracks diamond collection tokens on the XRP Ledger. They are listed on <a href="/diamonds">/diamonds</a>. Each collection is its own row. Supplies are not added across collections or ledgers. The issuer account's on-ledger Domain is ctrl-alt.co. That site's public homepage describes tokenization of alternative assets, including commodities. The token records label the issuer link unconfirmed, because ctrl-alt.co served no xrp-ledger.toml listing the account when last checked. That label is a records fact. It is not a finding about a stone. A search name this site does not track has no token page and no reading here.</p>

<h2>2. How a stone is identified off the chain</h2>
<p>Diamonds are not interchangeable the way standard gold bars are. Each stone differs. There is no single public spot price that maps onto "one diamond," which is why ReserveWatch shows <b>price vs spot not measured</b> for this class. See <a href="/diamonds">tokenized diamonds</a> and <a href="/learn/peg-vs-spot">peg vs spot</a>.</p>
<p>Off the chain, a stone is usually identified by a grading report. <a href="https://4cs.gia.edu/">GIA's 4Cs</a> are carat weight, color, clarity, and cut. GIA defines a metric carat as 200 milligrams. The report has a number. <a href="https://www.gia.edu/gem-lab">GIA's lab</a> says it tests whether a submitted stone is natural and discloses treatments it finds, and that laboratory-grown diamonds can carry a laser inscription for that disclosure. Other laboratories issue their own numbered reports. A laser inscription, when one exists, is a mark on the stone. It is not a field on the token.</p>
<p>A report number can be looked up on the laboratory's own site. A match there shows that the laboratory published a report with that number. It does not show that the token's custodian holds that stone, or that the stone in a vault is the one described.</p>

<h2>3. What the ledger can show</h2>
<p>On a public ledger such as the XRP Ledger, a reader can see:</p>
<ul>
<li>The <b>issuer account</b> and the currency code.</li>
<li><b>Supply</b>, from the balances on trust lines, and how those balances are spread across holders.</li>
<li><b>Issuer flags</b>, including whether the issuer can freeze a line or claw tokens back. <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a>.</li>
<li><b>Payments</b> of that token, which a public explorer can list. ReserveWatch reads supply, holders, and flags. This page does not replay every payment.</li>
</ul>
<p>The same limits apply on <a href="/">XRPL</a>, <a href="/ledger/all">the combined ledger list</a>, and any other chain: the record is the token. <a href="/learn/unverified-listings">A token name does not prove which project issued it</a> until the issuer's own site lists the account.</p>

<h2>4. What the ledger cannot show</h2>
<ul>
<li>That the stone, or the parcel, exists.</li>
<li>That it is in the vault named in a document.</li>
<li>That it matches the grading report.</li>
<li>That the price someone states for it is a price a later holder could actually receive. This page does not tell anyone to acquire or dispose of a token.</li>
</ul>
<p>The SEC's Office of Investor Education and Advocacy, in its <a href="https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/crypto-asset-securities">23 March 2023 investor alert on crypto asset securities</a>, says people should be cautious about treating a proof-of-reserves publication as proof that liabilities are covered. A diamond token's supply is a token count. It is not that proof. ReserveWatch does not audit vaults. <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation, audit, and proof of reserves</a> are different documents.</p>

<h2>5. What are the valuation risks of diamond-backed tokens?</h2>
<p>The valuation risks of diamond-backed tokens come from how diamonds are identified and priced. A grading certificate, such as a GIA report, describes one stone. It is not a market price. Unlike LBMA gold, diamonds have no single public spot price. Liquidity can be thin. Custody sits off the chain. Redemption, if it exists, is an issuer term. These are facts about the documents and the markets. They are not advice.</p>
<p>Gold has a public spot price per troy ounce. A diamond does not. Questions to ask, before relying on a number attached to a diamond token:</p>
<ul>
<li>Who set the price, and on what date?</li>
<li>Was it an appraisal of named stones, a model, or a figure the issuer chose?</li>
<li>What is the gap between a stated value and a price someone can actually receive, including any resale spread?</li>
<li>Is there a public benchmark, or only the issuer's number?</li>
</ul>
<p>The <a href="https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-23">FTC Jewelry Guides (16 CFR Part 23)</a> say it is deceptive to misrepresent the quality, treatment, origin, price, or value of a diamond, and they define what the word "diamond" may describe. They are marketing guides. They are not a custody rule and not a token rule.</p>

<h2>6. Redemption and custody questions</h2>
<ul>
<li>Can a holder redeem the token for the physical stone, or only transfer the token?</li>
<li>Is redemption limited to a whole stone, a minimum parcel, or customers the issuer has already checked?</li>
<li>What fees, timelines, and delivery places do the terms state?</li>
<li>Which jurisdiction's rules does the issuer name?</li>
<li>Who is the custodian, and do the terms say the stones are insured, and by whom?</li>
</ul>
<p>A redemption promise is a term in a document. It is not, by itself, a delivery. <a href="/learn/commodity-token-redemption">How commodity token redemption works</a> walks through that difference for metal tokens. The same questions apply here.</p>

<h2>7. Documents to look for</h2>
<p>These are questions, not a shopping list and not a recommendation:</p>
<ol>
<li>Do the issuer's terms say whether the token is a claim on one stone, a parcel, or a pool?</li>
<li>Is there a custody agreement that names the custodian and the location?</li>
<li>Is there a grading-report number, and does the laboratory's own site still show that report?</li>
<li>Is there an independent attestation, and what date, firm, and engagement type does it state? <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">How those words differ</a>. <a href="/methodology">How ReserveWatch labels a reading</a>.</li>
</ol>

<h2>8. Questions and answers</h2>
<h3>How does diamond tokenization work?</h3>
<p>An issuer records a claim on a ledger. The claim may point to one stone, a parcel, or a share of a collection. A custodian holds the stone, or claims to hold it. The token is not the diamond. Holders rely on the issuer's terms for any redemption.</p>
<h3>Can diamonds be tokenized?</h3>
<p>Yes, in the limited sense that a ledger can record a claim that points at a diamond, a parcel, or a collection. The token is that record. The stone stays off the chain. Tokenizing a claim does not put the diamond on the ledger, and it does not create a single spot price.</p>
<h3>What are the valuation risks of diamond-backed tokens?</h3>
<p>A grading certificate such as a GIA report identifies a stone. It is not a market price. Diamonds have no single spot price like LBMA gold. Liquidity can be thin. Custody is off-chain. Redemption depends on the issuer's terms. ReserveWatch shows price vs spot not measured for this class.</p>
<h3>Does a GIA report number on a website prove the token is backed?</h3>
<p>No. It can show that GIA published a report with that number. It does not show that the stone is in a vault or that the token maps to it.</p>
<h3>What can a ledger show about a diamond token?</h3>
<p>It can show the issuer account, the supply, the holders or trust lines, the issuer flags such as freeze and clawback, and the payments of that token. It cannot show that the stone exists, is in the vault, matches the grading report, or is valued correctly. ReserveWatch reads supply, holders, and flags. Tracked diamond tokens are on <a href="/diamonds">/diamonds</a>.</p>
<h3>What should a reader look for in the documents?</h3>
<p>Questions, not a shopping list: do the issuer terms say the token is a claim on one stone, a parcel, or a pool; is there a custody agreement that names the custodian; does a laboratory site still show the grading-report number; and is there an independent attestation with a date, a firm, and an engagement type. A redemption promise is not proof the stone can be delivered.</p>
<p class="muted">Related: <a href="/diamonds">Tokenized diamonds</a> · <a href="/commodities">All commodities</a> · <a href="/learn/what-are-commodity-tokens">What commodity tokens are</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/learn/independent-proof-of-reserves-commodity-tokens">Independent proof of reserves</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/learn/unverified-listings">Unverified listings</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/glossary">Glossary</a> · <a href="/methodology">Methodology</a> · <a href="/">XRPL</a> · <a href="/ledger/all">All ledgers</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'How does diamond tokenization work?', a: 'An issuer records a claim on a ledger. The claim may point to one stone, a parcel, or a share of a collection. A custodian holds the stone, or claims to hold it. The token is not the diamond. The ledger can show supply and issuer controls. It cannot show that a stone exists, sits in a vault, matches a grading report, or is priced correctly. Holders rely on the issuer\'s terms for any redemption.' },
    { q: 'Can diamonds be tokenized?', a: 'A ledger can record a claim that points at a diamond, a parcel, or a collection. The token is that record. The stone stays off the chain, with whoever holds it. Tokenizing a claim does not put the diamond on the ledger, and it does not create a single spot price. The ledger cannot show that the stone exists, is in a vault, matches a grading report, or is priced correctly.' },
    { q: 'What are the valuation risks of diamond-backed tokens?', a: 'A grading certificate such as a GIA report describes one stone. It is not a market price. Diamonds have no single public spot price like LBMA gold. Liquidity can be thin. Custody sits off the chain. Redemption, if it exists, is an issuer term. ReserveWatch shows price vs spot not measured for diamonds.' },
    { q: 'Does a GIA report number prove the token is backed by that stone?', a: 'No. A report number can show that GIA published a report with that number. It does not show that a custodian holds that stone, or that the stone in a vault is the one the report describes. A laser inscription, when one exists, is a mark on the stone, not a field on the token.' },
    { q: 'What can a ledger show about a diamond token?', a: 'It can show the issuer account, the supply, the holders or trust lines, the issuer flags such as freeze and clawback, and the payments of that token. It cannot show that the stone exists, is in the vault, matches the grading report, or is valued correctly. ReserveWatch reads supply, holders, and flags. It does not audit vaults.' },
    { q: 'What should a reader look for in the documents?', a: 'Questions, not a shopping list: do the issuer terms say the token is a claim on one stone, a parcel, or a pool; is there a custody agreement that names the custodian; does a laboratory site still show the grading-report number; and is there an independent attestation with a date, a firm, and an engagement type. A redemption promise is not proof the stone can be delivered.' },
  ],
};

// ---------- 6. Commodity token redemption ----------
const COMMODITY_REDEMPTION: LearnGuide = {
  slug: 'commodity-token-redemption',
  title: 'How commodity token redemption works · ReserveWatch',
  h1: 'How commodity token redemption works',
  crumb: 'Commodity token redemption',
  description: 'Redeeming a commodity token for metal or cash is an issuer process, not a market trade. A promise is not a reserve check. Not advice.',
  blurb: 'Physical delivery, cash redemption, and a secondary-market trade are different. Read the issuer terms.',
  datePublished: LEARN_REVIEWED_ISO, dateModified: LEARN_REVIEWED_ISO, dateline: LEARN_REVIEWED_LINE,
  body: () => `<p class="notice"><b>Short version:</b> Redemption means asking the issuer to take tokens back and deliver metal, or cash, under that issuer's terms. A trade on a secondary market is not redemption. Often only a customer the issuer has already checked can redeem, and physical metal may require a whole bar. A redemption clause is a promise in a document. It is not proof that metal is in a vault. This page is education, not investment advice. ReserveWatch has not checked any vault, reserve, or redemption.</p>
<p class="muted">Sources read 2 December 2026: <a href="https://www.paxos.com/terms-and-conditions/pax-gold-terms-conditions">PAX Gold Terms and Conditions</a> (last modified 12 December 2025), <a href="https://support.paxos.com/articles/5590384005-pax-gold-paxg-overview">Paxos help center, PAX Gold overview</a>, <a href="https://www.paxos.com/paxg/">Paxos PAXG product page</a>, <a href="https://gold.tether.to/faq">Tether Gold FAQ</a>, <a href="https://gold.tether.to/legal/termsofservice">Tether Gold Terms of Service</a> (last updated 9 September 2025), <a href="https://xrpl.org/docs/concepts/accounts/account-types">XRPL account types</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/trust-line-tokens">XRPL trust-line tokens</a>, and <a href="https://www.dfs.ny.gov/industry_guidance/industry_letters/il20220608_issuance_stablecoins">NYDFS industry letter of 8 June 2022</a> on U.S. dollar-backed stablecoins.</p>

<h2>1. Three paths that get mixed up</h2>
<ul>
<li><b>Physical delivery.</b> The issuer's process for turning tokens into metal the holder can take, usually a whole bar, under the issuer's rules.</li>
<li><b>Cash redemption.</b> The issuer's process for turning tokens into money, or into a gold claim the issuer then converts, again under its rules.</li>
<li><b>A secondary-market trade.</b> One holder transfers the token to another. The issuer is not delivering metal or cash. That is not redemption.</li>
</ul>
<p>Who may use the first two paths is a term in the issuer's documents. For the two gold tokens below, the issuer's own text limits redemption to customers it has checked. A wallet that only holds the token on a public chain is not, by that fact alone, a customer who can redeem. The token those terms attach to is a ledger record, not the metal. <a href="/learn/what-are-commodity-tokens">What a commodity token is</a>.</p>

<h2>2. Terms to read</h2>
<p>Before treating a token as redeemable, read the issuer's current terms for the minimum size, the fees, where metal can be delivered, how long the issuer says it may take, and whether the metal is allocated (a named bar) or unallocated (a claim for a quantity of metal). When this page quotes a figure, it cites the document and the retrieval date. Terms change. The issuer's page is the source.</p>

<h3>PAXG, as stated by Paxos</h3>
<p>As stated in the <a href="https://www.paxos.com/terms-and-conditions/pax-gold-terms-conditions">PAX Gold Terms and Conditions</a>, retrieved Dec 2026, only a verified Paxos customer may convert or redeem PAXG with Paxos (section 4.11). The same terms define allocated gold as a specific London Good Delivery bar identified by serial number, weight, and purity (section 1.1), and unallocated gold as a claim on an LBMA-approved institution for an equivalent balance (section 1.5).</p>
<p>As stated in those terms, a funded account can convert PAXG into dollars (section 11.2), into unallocated gold sent to a Loco London account the customer names (section 11.3), or into allocated gold (section 11.4). Allocated redemption requires a minimum of 430 PAXG plus the fee in the Paxos user guide, per London Good Delivery bar. Tokens above the actual fine weight of the bars chosen are credited back, net of fees. The customer arranges delivery. Paxos says it will try to complete a conversion or redemption quickly, and that it may take several business days (section 11.5).</p>
<p>As stated in the <a href="https://support.paxos.com/articles/5590384005-pax-gold-paxg-overview">Paxos help center overview</a>, retrieved Dec 2026, a 0.05% fee applies to in-kind conversion from PAXG into unallocated or allocated gold, effective 1 September 2026, and redemption fees step up with the account's rolling 30-day net redemption. The product page is <a href="https://www.paxos.com/paxg/">paxos.com/paxg</a>. Pages that show the on-chain supply ReserveWatch can read: <a href="/token/ethereum-paxg">Ethereum PAXG</a> and <a href="/token/solana-paxg">Solana PAXG</a>.</p>

<h3>XAUT, as stated by Tether Gold</h3>
<p>As stated in the <a href="https://gold.tether.to/legal/termsofservice">Tether Gold Terms of Service</a>, retrieved Dec 2026, only a verified customer may redeem gold tokens through the site (sections 4.6 and 5.1). The terms say a holder can receive a London Good Delivery bar when redeeming a number of tokens equal to the fine troy ounces in that bar, and that Tether Gold may ask for a deposit of 430 tokens because bars vary and generally contain fewer than 430 fine troy ounces (section 5.4). The terms also say redemption may take several business days, and that Tether Gold may delay it if the gold reserves are illiquid, unavailable, or lost, or if law requires a delay (section 5.3).</p>
<p>As stated in the <a href="https://gold.tether.to/faq">Tether Gold FAQ</a>, retrieved Dec 2026, redemption is in whole bars. The FAQ says the issuer normally suggests depositing 430 XAU₮ so the balance can cover a bar of up to 430 fine troy ounces. Physical delivery, if requested, goes to an address in Switzerland that the customer specifies. The FAQ states a charge of 25 basis points on the Swiss gold price at redemption, plus the cost of delivery. The customer may instead ask TG Commodities to attempt a sale of the bar on the Swiss gold market and wire the dollar proceeds, less a 25 basis point fee. The FAQ also says U.S. persons are prohibited from redeeming XAU₮. The product site is <a href="https://gold.tether.to/">gold.tether.to</a>. The Ethereum supply ReserveWatch can read is on <a href="/token/ethereum-xaut">Ethereum XAUT</a>.</p>
<p>The two issuers are described here from their own documents, side by side. Neither description is a preference. Neither is a check that the issuer will redeem, or that the gold is in a vault.</p>

<h2>3. What can change on the chain</h2>
<p>A redemption starts as an instruction to the issuer. What the public ledger then shows depends on the chain and on the issuer's process.</p>
<p>On the XRP Ledger, sending issued tokens back to the issuing account destroys them. <a href="https://xrpl.org/docs/concepts/accounts/account-types">XRPL's account-types page</a> says that when someone sends tokens back to the issuer, those tokens are destroyed and the issuer's obligations on the ledger fall. If the token is meant to be redeemed for something off the ledger, that payment is the on-ledger step. <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/trust-line-tokens">The trust-line token page</a> says the same thing in short: you can burn tokens by sending them back to the issuer. Destroyed tokens are no longer supply.</p>
<p>On Ethereum, Solana, or Stellar, a lower supply appears only if the issuer's process burns tokens or otherwise removes them from the supply the ledger reports. A transfer into a treasury the issuer still counts may not look like a burn. ReserveWatch shows the supply it could read. It does not show that metal or cash was delivered.</p>
<p>To watch a supply figure, open the token page and the JSON at <code>/api/tokens/{id}</code>. Ledger indexes: <a href="/ledger/ethereum">Ethereum</a>, <a href="/ledger/solana">Solana</a>, <a href="/ledger/stellar">Stellar</a>, <a href="/ledger/all">all ledgers</a>, and <a href="/">XRPL</a>. A change in the number is a token count.</p>

<h2>4. Peg and redemption are different</h2>
<p>A token can trade above or below the spot price of the metal it names when redemption is slow, limited to checked customers, or sized to a whole bar. The trading price is what <a href="/learn/peg-vs-spot">peg vs spot</a> measures, and only where a public spot price exists and the pool is deep enough to grade. That reading is not the issuer's redemption quote, and it is not a promise that redemption is open.</p>

<h2>5. What a redemption term does not prove</h2>
<p>A sentence that says tokens can be redeemed is not an attestation, not an audit, and not proof of reserves. <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Those are different reports</a>. The dated rows ReserveWatch stores are on <a href="/attestations">/attestations</a>. ReserveWatch has not audited any vault.</p>
<p>One regulator's writing on redemption policy is a useful comparison, and only that. The <a href="https://www.dfs.ny.gov/industry_guidance/industry_letters/il20220608_issuance_stablecoins">NYDFS industry letter of 8 June 2022</a> covers U.S. dollar-backed stablecoins issued under DFS supervision. It says those issuers are generally expected to publish a clear redemption policy: a lawful holder may redeem at par for dollars, in a stated time (the letter's default is two business days after a compliant order), net of ordinary disclosed fees. The letter says it applies to dollar-backed stablecoins, not to gold tokens. It is cited here as an example of how one supervisor describes a clear redemption policy. It is not a finding about PAXG, XAUT, or any commodity token.</p>

<h2>6. Questions and answers</h2>
<h3>Is trading a gold token the same as redeeming it?</h3>
<p>No. A trade moves the token from one holder to another. Redemption is a request to the issuer, under the issuer's terms, for metal or cash.</p>
<h3>Can every holder redeem?</h3>
<p>Not from the documents quoted above. Paxos says only a verified customer may redeem PAXG with Paxos. Tether Gold says only a verified customer may redeem, and its FAQ says U.S. persons may not redeem. A token in a wallet is not, by itself, a redemption right.</p>
<h3>Why do both gold issuers mention about 430 tokens for a bar?</h3>
<p>As stated in both documents, retrieved Dec 2026, a London Good Delivery bar varies in fine weight and can be as large as about 430 fine troy ounces. Paxos requires a minimum of 430 PAXG plus the stated fee per bar. Tether Gold's FAQ suggests depositing 430 XAU₮ so the balance can cover a full bar. Extra tokens above the bar's actual weight are handled as each document describes. That minimum is not the smallest amount of the token that can exist.</p>
<h3>Does a falling supply prove the issuer paid out metal?</h3>
<p>No. On XRPL, tokens sent to the issuing account are destroyed, so that supply falls. On other chains, supply falls only if the process removes tokens from the reported supply. A lower number is a token count. It does not show that metal or cash moved.</p>
<h3>Does a redemption policy prove the reserve?</h3>
<p>No. It is a term. It is not an attestation and not a vault check. The NYDFS letter cited above is about dollar stablecoins under DFS supervision. It does not verify any commodity token.</p>
<p class="muted">Related: <a href="/gold">Gold</a> · <a href="/silver">Silver</a> · <a href="/platinum">Platinum</a> · <a href="/compare/paxg-vs-xaut">PAXG vs XAUT attestation facts</a> · <a href="/token/ethereum-paxg">Ethereum PAXG</a> · <a href="/token/ethereum-xaut">Ethereum XAUT</a> · <a href="/token/solana-paxg">Solana PAXG</a> · <a href="/learn/what-are-commodity-tokens">What commodity tokens are</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/xrpl-amm-commodity-tokens">XRPL AMM pools</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/attestations">Attestations</a> · <a href="/ledger/all">All ledgers</a> · <a href="/ledger/ethereum">Ethereum</a> · <a href="/ledger/solana">Solana</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/learn/how-diamond-tokenization-works">Diamond tokenization</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'Is trading a commodity token the same as redeeming it?', a: 'No. A secondary-market trade moves the token from one holder to another. The issuer is not delivering metal or cash. Redemption is a request to the issuer, under the issuer\'s terms, for metal or for cash.' },
    { q: 'Can every holder of PAXG or XAUT redeem with the issuer?', a: 'Not from the documents quoted on this page. As stated in the PAX Gold Terms and Conditions, retrieved Dec 2026, only a verified Paxos customer may redeem PAXG with Paxos. As stated in the Tether Gold terms and FAQ, retrieved Dec 2026, only a verified customer may redeem, and U.S. persons are prohibited from redeeming XAU₮. Holding the token in a wallet is not, by itself, a redemption right.' },
    { q: 'Why do the PAXG and XAUT documents mention about 430 tokens for physical gold?', a: 'As stated in both issuers\' documents, retrieved Dec 2026, a London Good Delivery bar varies in fine weight and can be as large as about 430 fine troy ounces. Paxos requires a minimum of 430 PAXG plus the fee in its user guide, per bar. Tether Gold\'s FAQ says it normally suggests depositing 430 XAU₮ so the balance can cover a full bar. That figure is not the smallest amount of the token that can exist.' },
    { q: 'What happens on the XRP Ledger when tokens are sent back to the issuer?', a: 'Sending issued tokens to the issuing account destroys them. XRPL\'s account-types page says that payment reduces the issuer\'s on-ledger obligations, and calls it the on-ledger step of redeeming tokens for off-ledger assets. The trust-line token page says the same: tokens are burned by sending them back to the issuer. A lower supply is a token count. It does not show that metal or cash was delivered.' },
    { q: 'Does a redemption promise prove reserves?', a: 'No. A redemption clause is a term in the issuer\'s document. It is not an attestation, not an audit, and not proof that metal is in a vault. ReserveWatch has not checked any vault. The NYDFS letter of 8 June 2022, cited as a comparison, covers U.S. dollar-backed stablecoins under DFS supervision. It does not apply to gold tokens and it does not verify any commodity token.' },
  ],
};

const STELLAR_GOLD: LearnGuide = {
  slug: 'stellar-gold-supply',
  title: 'Stellar gold token supply · ReserveWatch',
  h1: 'Gold tokens on Stellar, and how to read their supply',
  crumb: 'Stellar gold supply',
  description: 'Which gold tokens ReserveWatch reads on Stellar, and how Horizon and Soroban supply figures are built. Not a vault check. Not advice.',
  blurb: 'The Stellar gold tokens on this site, and how each supply figure is read.',
  datePublished: '2026-12-04', dateModified: '2026-12-08',
  body: () => `<p class="notice"><b>Short version:</b> ReserveWatch reads the Stellar gold tokens whose issuers publish them: Matrixdock Gold (XAUm), a SEP-41 contract, plus the classic assets VNX Gold (VNXAU), Assetiko Gold (XAUa), WisdomTree Gold (GOLD), Zeam Gold (XAUZ), United Coin Gold (UCC), and MINTX Gold (GOLD). Their supplies are separate numbers and are not added to each other or to any other ledger. A classic-asset supply comes from Horizon. A SEP-41 supply is the contract's <code>total_supply</code>. Both are token counts. Neither shows that gold is in a vault. Silver, platinum, palladium, and zinc on Stellar are listed on <a href="/ledger/stellar">the Stellar page</a>, not in this gold note. This page is not investment advice.</p>
<p class="muted">Sources read 4 December 2026: <a href="https://developers.stellar.org/docs/data/horizon/api-reference/resources/assets">Stellar Horizon assets</a>, <a href="https://developers.stellar.org/docs/tokens/control-asset-access">Stellar asset-control flags</a>, and <a href="https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0041.md">SEP-41</a>.</p>

<h2>1. Which gold tokens are on this list</h2>
<ul>
<li><a href="/token/stellar-xaum">Matrixdock Gold (XAUm)</a>. SEP-41 contract <code>CC2RBGYNCFBCVENIDL5BFBWPH4OUZM2UA3OD2K2N54GLMWCC4KWPVAGO</code>. Matrixdock lists this contract in its stellar.toml. Matrixdock says each token stands for one troy ounce. ReserveWatch has not checked the gold.</li>
<li><a href="/token/stellar-vnxau">VNX Gold (VNXAU)</a>. Classic asset code <code>VNXAU</code>, issuer <code>GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3</code>. VNX says one token is one gram of gold. ReserveWatch has not checked the gold.</li>
<li><a href="/token/stellar-assetiko-xaua">Assetiko Gold (XAUa)</a>. Classic asset code <code>XAUa</code>, issuer <code>GB2I4YQVCMSKOFRAQYPRNLMCTGMO7OKHQ4YOBSDJ77BG2MYZYNET27YE</code>. Assetiko lists this asset in its stellar.toml. Assetiko says each XAUa is intended to represent one fine troy ounce of gold exposure. ReserveWatch has not checked the gold.</li>
<li><a href="/token/stellar-wisdomtree-gold">WisdomTree Gold (GOLD)</a>. Classic asset code <code>GOLD</code>, issuer <code>GCK75CK3VX5L4ZLSD7HHNVA4L3LKGIAYWLCZO2IBNGOFTBV3HJBE2MPJ</code>. WisdomTree lists this asset in stellar.wisdomtree.com/.well-known/stellar.toml. WisdomTree says each token represents one troy ounce. ReserveWatch has not checked the gold.</li>
<li><a href="/token/stellar-zeam-xauz">Zeam Gold (XAUZ)</a>. Classic asset code <code>XAUZ</code>, issuer <code>GD3MMNHD5U5H732GTLYO7DZVUNGPVP462KVNFO4HALNPP6C7ESQAGOLD</code>. Zeam lists this asset in zeam.money/.well-known/stellar.toml. Zeam says XAUZ is expressed in troy ounces and is backed by Pax Gold and Tether Gold. The same file sets the anchor type to crypto. ReserveWatch has not checked that backing.</li>
<li><a href="/token/stellar-unitedcoin-ucc">United Coin Gold (UCC)</a>. Classic asset code <code>UCC</code>, issuer <code>GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2</code>. United Coin's stellar.toml sets anchor_asset to XAU/480. ReserveWatch reads that as one token per 1/480 troy ounce. ReserveWatch has not checked the gold.</li>
<li><a href="/token/stellar-mintx-gold">MINTX Gold (GOLD)</a>. Classic asset code <code>GOLD</code>, issuer <code>GBC5ZGK6MQU3XG5Y72SXPA7P5R5NHYT2475SNEJB2U3EQ6J56QLVGOLD</code>. MINTX lists this asset in mintx.co/.well-known/stellar.toml and says 1 GOLD equals 1 gram. MINTX also says pregenerated balances are not client circulation. The page shows the Horizon total and does not split those balances. ReserveWatch has not checked the gold.</li>
</ul>
<p>Those are the Stellar gold tokens on the ReserveWatch list. The list is not a claim that no other gold token exists on Stellar. A token is added when the issuer's own page or stellar.toml names that contract or classic asset and Horizon returns the same code and issuer. DGLD is read on Solana, not on this Stellar list. Silver, platinum, palladium, and zinc on Stellar are on <a href="/ledger/stellar">the Stellar page</a>. Pages: <a href="/ledger/stellar">Stellar</a>, <a href="/gold">gold</a>, <a href="/ledger/all">all ledgers</a>.</p>

<h2>2. Classic assets: the Horizon figure</h2>
<p>VNXAU is a classic asset. ReserveWatch asks Horizon for that asset code and issuer. The <a href="https://developers.stellar.org/docs/data/horizon/api-reference/resources/assets">assets resource</a> returns several amount fields. When all of these parts come back, the supply on the token page is their sum:</p>
<ul>
<li><code>balances.authorized</code></li>
<li><code>balances.authorized_to_maintain_liabilities</code></li>
<li><code>claimable_balances_amount</code></li>
<li><code>liquidity_pools_amount</code></li>
<li><code>contracts_amount</code></li>
</ul>
<p>If one of those parts is missing, the page uses the asset's <code>amount</code> instead of a partial sum. The trustline count is <code>accounts.authorized</code> plus <code>accounts.authorized_to_maintain_liabilities</code>, or <code>num_accounts</code> when those account counts are missing. A trustline is an account that can hold the asset. It is not a holder of metal.</p>
<p>Claimable balances are Stellar's way to lock tokens for a named recipient, sometimes with a time condition. The amount Horizon reports in <code>claimable_balances_amount</code> is already inside the supply sum above. The token page also lists open claimable balances from Horizon's claimable-balances endpoint. Do not add that second list on top of the supply. A SEP-41 contract is not included in that claimable-balance read.</p>
<p>Issuer flags on a classic asset are <code>auth_required</code>, <code>auth_revocable</code>, and <code>auth_clawback_enabled</code>. <a href="https://developers.stellar.org/docs/tokens/control-asset-access">Stellar's asset-control page</a> describes them. They are issuer controls. They are not an event, and they do not show that gold is in a vault.</p>

<h2>3. SEP-41: the contract figure</h2>
<p>XAUm is a <a href="https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0041.md">SEP-41</a> contract, not a classic asset. ReserveWatch calls <code>total_supply</code> and <code>decimals</code> on the contract through a public Soroban RPC, and shows that supply. Holder counts are not read from that RPC, so the page says holders are not available. Horizon claimable balances are not queried for this contract, so that line stays "Not measured".</p>
<p>The published XAUm contract includes forced transfer, a blocklist, a timelocked upgrade, and Owner, Operator, and Revoker roles. Those are issuer controls, not an event. The token page says so.</p>

<h2>4. How to read the number</h2>
<ol>
<li>Open the token page, or <code>/api/tokens/stellar-xaum</code>, <code>/api/tokens/stellar-vnxau</code>, and <code>/api/tokens/stellar-assetiko-xaua</code>. The Stellar list is <a href="/api/tokens?ledger=stellar">/api/tokens?ledger=stellar</a>.</li>
<li>Read the supply and the time on that reading. If the endpoint did not answer, the page keeps the last good figure and says the endpoint was unreachable, or it says the supply was not read. A missing figure is not a zero.</li>
<li>Keep the unit the issuer states. XAUm and VNXAU are not the same size of gold in the issuer's own words: one names a troy ounce, the other a gram. ReserveWatch does not convert one into the other, and does not add them.</li>
<li>Do not add a Stellar supply to a Solana, Ethereum, or XRPL supply. The same project can appear on more than one ledger. Each ledger is its own row.</li>
</ol>

<h2>5. What the supply does not show</h2>
<p>The number is how many tokens the public ledger reported. It does not show that gold exists, sits with a custodian, matches a report, or can be redeemed. Issuer documents, when ReserveWatch has stored them, are on <a href="/attestations">/attestations</a>. A report and a ledger supply are different facts, with different dates. This page does not rank the tokens.</p>

<h2>6. Questions and answers</h2>
<h3>Which gold tokens does ReserveWatch read on Stellar?</h3>
<p>Matrixdock Gold (XAUm), VNX Gold (VNXAU), and Assetiko Gold (XAUa). XAUm is a SEP-41 contract. VNXAU and XAUa are classic assets. Supplies are listed separately.</p>
<h3>Why can the classic-asset supply be larger than the sum of trustline balances?</h3>
<p>Because the page adds claimable balances, liquidity-pool amounts, and contract amounts when Horizon returns those fields. Tokens locked in a claimable balance are still part of that sum. The separate claimable-balance list on the page is the same idea counted again for display. Do not add it a second time.</p>
<h3>Does a SEP-41 total supply include claimable balances?</h3>
<p>The figure is whatever <code>total_supply</code> returns. ReserveWatch does not query Horizon claimable balances for a SEP-41 contract, and it does not add a second number to <code>total_supply</code>.</p>
<h3>Can I add XAUm and VNXAU?</h3>
<p>No. They are different tokens, and the issuers state different units. They are also not added to gold tokens on other ledgers.</p>
<p class="muted">Related: <a href="/token/stellar-xaum">Stellar XAUm</a> · <a href="/token/stellar-vnxau">Stellar VNXAU</a> · <a href="/token/stellar-assetiko-xaua">Stellar Assetiko XAUa</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/gold">Gold</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/attestations">Attestations</a> · <a href="/methodology">Methodology</a> · <a href="/embed">Embed a reading</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'Which gold tokens does ReserveWatch read on Stellar?', a: 'Matrixdock Gold (XAUm) is a SEP-41 contract. VNX Gold (VNXAU), Assetiko Gold (XAUa), WisdomTree Gold (GOLD), Zeam Gold (XAUZ), United Coin Gold (UCC), and MINTX Gold (GOLD) are classic assets. Their supplies are separate and are not added to each other or to any other ledger. The list is not a claim that no other gold token exists on Stellar.' },
    { q: 'How is a classic Stellar gold supply read?', a: 'ReserveWatch asks Horizon for the asset. When balances.authorized, balances.authorized_to_maintain_liabilities, claimable_balances_amount, liquidity_pools_amount, and contracts_amount all come back, the supply is their sum. If a part is missing, the page uses the asset amount instead of a partial sum. Trustlines are accounts, not holders of metal. Claimable balances are already inside that sum. Do not add the separate claimable-balance list on top.' },
    { q: 'How is a SEP-41 gold supply read?', a: 'ReserveWatch calls total_supply and decimals on the contract through a public Soroban RPC. Holder counts are not read from that RPC. Horizon claimable balances are not queried for a SEP-41 contract. The published XAUm contract controls, such as forced transfer and a blocklist, are issuer controls, not an event.' },
    { q: 'Does a Stellar supply figure show that the gold is in a vault?', a: 'No. It is a token count from a public ledger. It does not show that gold exists, sits with a custodian, matches a report, or can be redeemed. ReserveWatch has not checked any vault. The issuers\' own unit statements (a troy ounce for XAUm, a gram for VNXAU) are their statements. This page does not check them and does not convert one into the other.' },
  ],
};

const XRPL_ESCROW_QA: LearnGuide = {
  slug: 'xrpl-freeze-clawback-escrow',
  title: 'XRPL freeze, clawback, and escrow · ReserveWatch',
  h1: 'XRPL freeze, clawback, and the token escrow amendment',
  crumb: 'Freeze, clawback, escrow',
  description: 'What freeze, clawback, and the XLS-85 TokenEscrow flag do on the XRP Ledger. Not a vault check. Not advice.',
  blurb: 'Questions on freeze, clawback, and the XLS-85 flag that lets trust-line tokens sit in escrow.',
  datePublished: '2026-12-04', dateModified: '2026-12-04',
  body: () => `<p class="notice"><b>Short version:</b> Freeze, clawback, and token escrow are three different issuer settings on the XRP Ledger. Freeze stops a token moving. Clawback lets the issuer pull tokens back. The XLS-85 TokenEscrow amendment, enabled on mainnet on 2026-02-12, lets trust-line tokens sit in an escrow only if the issuer has turned on Allow Trust Line Locking. That flag can be turned off later. None of these settings shows that a commodity is in a vault. This page is not investment advice.</p>
<p class="muted">Sources read 4 December 2026: <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">Freezing tokens</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens">Clawing back tokens</a>, <a href="https://xrpl.org/docs/concepts/payment-types/escrow">Escrow</a>, <a href="https://xrpl.org/docs/references/protocol/transactions/types/accountset">AccountSet</a>, and <a href="https://xls.xrpl.org/xls/XLS-0085-token-escrow.html">XLS-85</a>. A longer page on freeze and clawback, including other ledgers: <a href="/learn/clawback-freeze-trust-lines">clawback, freeze, and trust lines</a>.</p>

<h2>What does freeze do?</h2>
<p>By default an XRPL issuer can freeze the tokens it issues. XRP itself cannot be frozen. The <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">freezes page</a> describes four settings:</p>
<ul>
<li><b>Individual freeze.</b> One holder's trust line. That holder can still deal with the issuer, and generally cannot send the tokens to anyone else.</li>
<li><b>Deep freeze.</b> Stricter, on one line. The holder cannot send those tokens to others or receive them from others. Direct payments with the issuer can still occur. The DeepFreeze amendment was enabled on mainnet on 2025-05-04.</li>
<li><b>Global Freeze.</b> Every counterparty at once. ReserveWatch marks Global Freeze critical on the raw check. The token cannot move between holders.</li>
<li><b>NoFreeze.</b> The issuer permanently gives up individual freeze and deep freeze. It can still turn Global Freeze on, and then it cannot turn Global Freeze off.</li>
</ul>
<p>"Can freeze" is normal for many issuers. ReserveWatch shows it for context. It is not, by itself, a statement that a freeze has happened.</p>

<h2>What does clawback do?</h2>
<p>Clawback lets the issuer pull tokens out of a holder's trust line, including tokens that are frozen. The issuer turns it on with Allow Trust Line Clawback, and only while the account's owner directory is empty: before trust lines, offers, escrows, payment channels, checks, or signer lists. After it is on, it cannot be switched off, and it cannot be combined with NoFreeze. The Clawback amendment was enabled on mainnet on 2024-02-08. The <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/clawing-back-tokens">clawback page</a> is the reference.</p>
<p>The comparison shows clawback as a feature: some issuers choose it, and holders do not have final control of the balance. The label does not say a clawback has happened. The raw check can still make the legacy overall WARN for this feature alone.</p>

<h2>What is the XLS-85 token escrow amendment?</h2>
<p>Before TokenEscrow, an XRPL escrow held XRP. <a href="https://xls.xrpl.org/xls/XLS-0085-token-escrow.html">XLS-85</a> extends escrow to trust-line tokens and to multi-purpose tokens. The <a href="https://xrpl.org/docs/concepts/payment-types/escrow">escrow page</a> says the amendment was enabled on mainnet on 2026-02-12.</p>
<p>For a trust-line token, the issuing account must set Allow Trust Line Locking (<code>asfAllowTrustLineLocking</code>, AccountSet flag 17). That sets <code>lsfAllowTrustLineLocking</code> on the account. The <a href="https://xrpl.org/docs/references/protocol/transactions/types/accountset">AccountSet reference</a> says the flag is not permanent, unlike clawback. The issuer can clear it later. After it is cleared, new escrows of that issuer's tokens fail with <code>tecNO_PERMISSION</code>. Escrows created while the flag was on can still be finished or canceled. The issuer can turn the flag on again.</p>
<p>The issuer cannot create an escrow of its own issued tokens. It can be the recipient. If the token is frozen for the sender, by an individual freeze, a deep freeze, or a global freeze, creating the escrow fails with <code>tecFROZEN</code>. If the issuer uses RequireAuth, the sender has to be authorized, and the recipient has to be authorized before the escrow can finish.</p>
<p>Multi-purpose tokens use different flags on the issuance, Can Escrow and Can Transfer. ReserveWatch's commodity tokens on XRPL are trust-line tokens, so the line it reads is Allow Trust Line Locking. The home page table is that flag for each tracked issuer, plus RLUSD as a reference settlement asset. RLUSD is not a commodity token. The same rows are in <a href="/api/escrow-readiness">/api/escrow-readiness</a>. Enabled means the flag was read and is on. Not enabled means the flag was read and is off. Not read means this run did not get the flag.</p>

<h2>Do these settings travel together?</h2>
<p>No. An issuer can freeze without clawback, and can allow escrow without either. NoFreeze blocks individual freeze, deep freeze, and turning clawback on. It does not block Global Freeze, and it is a separate question from Allow Trust Line Locking. A control on XRPL is not a control on Solana, Stellar, or Ethereum. <a href="/learn/clawback-freeze-trust-lines">The longer page</a> sets those ledgers side by side.</p>

<h2>What do the settings not show?</h2>
<p>They describe what the issuer can do to the token, or whether holders may lock that token in an escrow. They do not show that a commodity exists, is in a vault, or can be redeemed. They are not a recommendation to buy, sell, or hold. Identity of the issuer account is a different check: <a href="/learn/unverified-listings">unverified listings</a>.</p>
<p class="muted">Related: <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a> · <a href="/learn/glossary">Glossary</a> · <a href="/learn/unverified-listings">Unverified listings</a> · <a href="/methodology">Methodology</a> · <a href="/">XRP Ledger</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'What is the difference between freeze and clawback on XRPL?', a: 'Freeze stops a token moving, on one trust line, as a deep freeze, or for every holder at once under Global Freeze. Clawback lets the issuer pull tokens back from a holder. Clawback can be turned on only before the issuer has trust lines, and then it cannot be turned off. Freeze, except where NoFreeze was set, can be used later. Neither setting shows that a commodity is in a vault.' },
    { q: 'What did the XLS-85 TokenEscrow amendment change?', a: 'It lets trust-line tokens and multi-purpose tokens sit in an XRPL escrow, not only XRP. The amendment was enabled on mainnet on 2026-02-12. For a trust-line token, the issuer must set Allow Trust Line Locking first. Without that flag, a new escrow of the token fails with tecNO_PERMISSION.' },
    { q: 'Can the issuer turn Allow Trust Line Locking off?', a: 'Yes. Unlike clawback, the flag is not permanent. After the issuer clears it, new escrows of that issuer\'s tokens fail with tecNO_PERMISSION. Escrows created while the flag was on can still be finished or canceled. The issuer can turn the flag on again. ReserveWatch reads the flag as enabled, not enabled, or not read this run.' },
    { q: 'Does a freeze, a clawback flag, or an escrow flag show that metal is in a vault?', a: 'No. These settings describe issuer powers and whether holders may lock the token in an escrow. They say nothing about a vault, a custodian, or redemption. They are not investment advice.' },
  ],
};

interface VaultTerm { id: string; term: string; def: string }
const VAULT_TERMS: VaultTerm[] = [
  { id: 'single-asset-vault', term: 'SingleAssetVault', def: 'The XLS-65 amendment, and the Vault ledger entry it adds. A vault holds one asset. Depositors put that asset in and receive shares. ReserveWatch reads Vault entries from the public ledger. It does not check a custodian.' },
  { id: 'assets-total', term: 'AssetsTotal', def: 'The assets the vault accounts for, in the vault\'s one asset. ReserveWatch does not add this number to a total in a different asset.' },
  { id: 'assets-available', term: 'AssetsAvailable', def: 'The part of AssetsTotal still held liquid in the vault. "Lent out" on ReserveWatch pages is AssetsTotal minus AssetsAvailable. That is a split of one asset. It is not a judgment of quality.' },
  { id: 'shares', term: 'Shares', def: 'The units a depositor holds against the vault. Shares are a ledger claim on the vault\'s one asset. They are not a second commodity, and they are not collateral posted by a borrower.' },
  { id: 'phases', term: 'Open-ended and closed-ended', def: 'An open-ended vault has no phases. A closed-ended vault moves by on-ledger dates through Subscription (deposits open), Investment (no deposits or withdrawals), and Redemption (withdrawals open). The dates are fields. They are not a promise that a borrower will pay.' },
  { id: 'lending-protocol', term: 'LendingProtocol', def: 'The XLS-66 amendment. It adds LoanBroker and Loan entries on top of a Single Asset Vault. The loans are fixed-term and accrue interest. They have no collateral asset on the ledger.' },
  { id: 'loan-broker', term: 'LoanBroker', def: 'The ledger entry that sits on one vault and originates loans from it. It carries a debt maximum (0 means no limit is set), a management fee, and first-loss cover rates. Underwriting sits off the ledger, where ReserveWatch cannot read it.' },
  { id: 'loan', term: 'Loan', def: 'A fixed-term loan drawn from the vault. There is no collateral asset field on the Loan entry. If ReserveWatch publishes loan records, collateral_asset is null for that reason. An absent field is not a zero of collateral. There is no on-ledger collateral to measure.' },
  { id: 'cover', term: 'First-loss cover', def: 'Optional capital the broker may deposit, in the vault\'s asset. CoverAvailable is the amount deposited. CoverRateMinimum is the share of outstanding debt that cover is supposed to meet. CoverRateLiquidation is the maximum share of the minimum required cover that can move into the vault if a loan is defaulted. Cover can be zero. It is not collateral posted against a named loan.' },
  { id: 'debt-total', term: 'DebtTotal', def: 'Outstanding debt on a loan broker, in the vault\'s asset. It is not added to debt in a different asset.' },
  { id: 'v1-1', term: 'LendingProtocolV1_1', def: 'An amendment on top of the lending protocol. After it is enabled, a new loan broker can be created only against a closed-ended vault. A broker that already exists on an open-ended vault can still be updated. New loans on a closed-ended vault may be originated only during the Investment phase, and only if the last scheduled payment plus a 60-second buffer falls before RedemptionDate. Repayment stays available in every phase.' },
  { id: 'utilization', term: 'Utilization', def: 'The share of a vault\'s AssetsTotal that is not held in AssetsAvailable: (AssetsTotal − AssetsAvailable) ÷ AssetsTotal. XLS-65 defines AssetsTotal as the total value of the vault and AssetsAvailable as the asset amount available in the vault. An empty vault has neither field stored, and utilization is not measured. The figure describes how much of that one asset is not liquid in the vault. It is not a measure of quality.' },
  { id: 'impaired-loan', term: 'Impaired loan', def: 'A Loan whose lsfLoanImpaired flag is set. XLS-66 says that flag, value 0x00020000, means the loan is impaired. The broker sets it with LoanManage. Under fixCleanup3_4_0, a loan can be impaired only when the ledger close time is later than Loan.NextPaymentDueDate. Impairment is a ledger flag. It is not a credit score.' },
  { id: 'payment-due-date', term: 'Payment due date', def: 'Loan.NextPaymentDueDate, the time the next payment is due, stored as a Ripple Epoch timestamp. XLS-66 says LoanSet sets it to StartDate + PaymentInterval. An absent field means 0. A payment is late only after that time has passed; equality is not late under the cleanup rule in XLS-66.' },
  { id: 'cash-basis-interest', term: 'Cash-basis interest', def: 'Accounting used when a vault\'s LEVersion is 1. XLS-66 says LendingProtocolV1_1 selects cash-basis accounting from the amendments enabled when the vault is created, and LEVersion 1 is a cash-basis vault. On that vault, XLS-65 says AssetsTotal excludes interest not yet paid. xrpl.org says cash-basis accounting realizes interest as income only when payments are made, instead of recognizing scheduled interest when the loan is originated.' },
];

const VAULT_GLOSSARY: LearnGuide = {
  slug: 'xrpl-lending-vault-glossary',
  title: 'XRPL lending vault glossary · ReserveWatch',
  h1: 'Glossary: XRPL lending vault terms',
  crumb: 'Lending vault glossary',
  description: 'Plain definitions for SingleAssetVault and LendingProtocol terms. Loans have no on-ledger collateral. Not advice.',
  blurb: 'SingleAssetVault, LendingProtocol, cover, and the other words on the vault pages.',
  datePublished: '2026-12-04', dateModified: '2026-12-29',
  body: () => `<p class="notice"><b>Short version:</b> A Single Asset Vault (XLS-65) holds one asset. The Lending Protocol (XLS-66) lets a broker originate fixed-term loans from that vault. Those loans have no collateral on the ledger. First-loss cover is capital the broker may deposit. It is not collateral. This page defines the words. It is not investment advice, not an audit, and not a statement that any vault was checked.</p>
<p class="muted">Sources read 4 December 2026, with utilization, impaired loan, payment due date, and cash-basis interest added from the same specifications on 29 December 2026: <a href="https://xls.xrpl.org/xls/XLS-0065-single-asset-vault.html">XLS-65</a>, <a href="https://xls.xrpl.org/xls/XLS-0066-lending-protocol.html">XLS-66</a>, <a href="https://xrpl.org/docs/concepts/tokens/lending-protocol">xrpl.org, Lending Protocol</a>, <a href="https://xrpl.org/resources/known-amendments">xrpl.org known amendments</a>, and <a href="https://xls.xrpl.org/xls/XLS-0066-lending-protocol/66.4-lending-protocol-v1_1/66.4.2-closed-ended-loan-gates.html">XLS-66.4.2 closed-ended loan gates</a>. The same limits, in a longer page: <a href="/learn/xrpl-lending-loans-collateral">XRPL lending loans have no on-ledger collateral</a>.</p>
<p class="muted">Jump to: ${VAULT_TERMS.map(g => `<a href="#${g.id}">${g.term}</a>`).join(' · ')}</p>
<dl>${VAULT_TERMS.map(g => `<dt id="${g.id}" style="margin-top:16px"><h2 style="font-size:1.15em;margin:0">${g.term}</h2></dt><dd style="margin:6px 0 0 0;line-height:1.55">${g.def}</dd>`).join('')}</dl>
<h2>What these words are not</h2>
<p>They are names from the public specifications and from the ledger entries. A share is not proof of a reserve. A loan status word, when readings are published, is computed from the Loan entry. It is not a credit score. Amendment status, while the features are not yet enabled on mainnet, is on <a href="/vaults">/vaults</a>. The method, when readings are published, is linked from that page. Nothing here says a borrower posted collateral, on the ledger or off it. Off-ledger agreements are outside what ReserveWatch can read.</p>
<p class="muted">Related: <a href="/learn/xrpl-lending-loans-collateral">Loans have no on-ledger collateral</a> · <a href="/vaults">Vault reserves</a> · <a href="/learn/glossary">Commodity token glossary</a> · <a href="/methodology#vaults">Methodology</a> · <a href="/license">Data licence</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  extraLd: url => [{
    '@context': 'https://schema.org', '@type': 'DefinedTermSet', '@id': url + '#terms', name: 'ReserveWatch glossary of XRPL lending vault terms', url,
    hasDefinedTerm: VAULT_TERMS.map(g => ({ '@type': 'DefinedTerm', '@id': `${url}#${g.id}`, name: g.term, url: `${url}#${g.id}`, inDefinedTermSet: url + '#terms' })),
  }],
  faq: () => [
    { q: 'What is a SingleAssetVault?', a: 'It is the XLS-65 Vault ledger entry. The vault holds one asset. Depositors receive shares. AssetsAvailable is the part still held liquid in the vault. Lent out, on these pages, is AssetsTotal minus AssetsAvailable. Amounts in different assets are not added together.' },
    { q: 'What is the LendingProtocol?', a: 'It is the XLS-66 amendment. A LoanBroker on a vault can originate a fixed-term loan. The Loan entry has no collateral asset. Loans have no on-ledger collateral. Credit assessment and any off-ledger security are not on the ledger, and ReserveWatch cannot read them.' },
    { q: 'Is first-loss cover collateral?', a: 'No. First-loss cover is optional capital a broker may deposit in the vault\'s asset. CoverAvailable can be zero. It is not collateral posted against a named loan. On a default, cover up to the stated rates can absorb part of the loss before depositors absorb the rest. That does not put a collateral asset on the loan.' },
    { q: 'What does LendingProtocolV1_1 change?', a: 'After it is enabled, a new loan broker can be created only against a closed-ended vault. Existing brokers on an open-ended vault can still be updated. New loans on a closed-ended vault may be originated only during the Investment phase, and only if the final scheduled payment plus a 60-second buffer falls before RedemptionDate.' },
  ],
};

// ---------- What are commodity tokens ----------
const WHAT_ARE_COMMODITY_TOKENS: LearnGuide = {
  slug: 'what-are-commodity-tokens',
  title: 'What are commodity tokens? · ReserveWatch',
  h1: 'What are commodity tokens?',
  crumb: 'Commodity tokens',
  description: 'A commodity token is a ledger claim on a physical commodity held off-chain, or a price exposure to one. It is not the metal. Not a vault check. Not advice.',
  blurb: 'A plain definition of commodity tokens, what a ledger can show, and what a backing claim does not show.',
  datePublished: LEARN_DEC9_ISO, dateModified: LEARN_DEC9_ISO, dateline: LEARN_DEC9_LINE,
  body: () => `<p class="notice"><b>Short version:</b> A commodity token is a token on a public ledger. It represents a claim on a physical commodity held off the chain, or a price exposure to one. Gold, silver, platinum, diamonds, energy, and crops are examples. The token is not the bar, the stone, or the crop. A token the issuer says is backed and redeemable is not the same as a token that only tracks a price. This page is education, not investment advice. ReserveWatch reads public ledger data. It has not checked any vault.</p>
<p class="muted">Sources read 9 December 2026 (2026-12-09): <a href="https://www.law.cornell.edu/uscode/text/7/1a">Commodity Exchange Act, 7 U.S.C. § 1a</a> (the definition of "commodity" is paragraph (9)); <a href="https://www.cftc.gov/LearnandProtect/digitalassets/index.htm">CFTC digital-asset resources</a> (the older address /digitalassets/index.htm redirects here); <a href="https://www.iosco.org/library/pubdocs/pdf/IOSCOPD809.pdf">IOSCO, Tokenization of Financial Assets (November 2025)</a>; <a href="https://www.paxos.com/assets/paxg">Paxos, PAX Gold</a>; <a href="https://gold.tether.to/">Tether Gold</a>; <a href="https://www.lbma.org.uk/good-delivery/about-good-delivery">LBMA Good Delivery</a>; <a href="https://xrpl.org/docs/concepts/tokens">XRPL tokens</a>; <a href="https://ethereum.org/developers/docs/standards/tokens/erc-20/">Ethereum ERC-20</a>; <a href="https://solana.com/docs/tokens">Solana tokens</a>; <a href="https://developers.stellar.org/docs/tokens">Stellar assets</a>.</p>

<h2>1. A plain definition</h2>
<p>The token is an entry on a ledger. The commodity stays with whoever holds it: a vault, a warehouse, or someone else the issuer names. The ledger records the token. It does not record the bar.</p>
<p>Two designs get mixed up:</p>
<ul>
<li><b>Backed, or redeemable.</b> The issuer's documents say the token is a claim on metal or goods, and they describe a way to ask for delivery or cash. The claim is only as good as those documents and the party who must perform them.</li>
<li><b>Synthetic, or price-tracking.</b> The token is built to follow a commodity price. It does not, by that design alone, give a claim on a bar or a crop.</li>
</ul>
<p>The name on the token does not tell you which design it is. The issuer's terms do. A trade between holders is not either design. It moves the token. It does not move the commodity.</p>
<p>The word "commodity" in U.S. law is older than these tokens. <a href="https://www.law.cornell.edu/uscode/text/7/1a">7 U.S.C. § 1a(9)</a> defines "commodity" to include listed agricultural goods, other goods and articles (with stated exceptions), and services, rights, and interests in which futures contracts are or will be dealt in. That is a statute about commodities. It is not a definition of a token. Whether a particular token falls under that statute is a legal question. This page does not answer it. The <a href="https://www.cftc.gov/LearnandProtect/digitalassets/index.htm">CFTC's digital-asset page</a> is where that agency publishes customer materials on digital assets. Those materials are not a label for any token on this site.</p>
<p><a href="https://www.iosco.org/library/pubdocs/pdf/IOSCOPD809.pdf">IOSCO's November 2025 report, Tokenization of Financial Assets</a>, discusses tokenization and mentions commodities among other asset types. It is a survey of market practice and regulatory issues. It is not a finding about a named token.</p>

<h2>2. The parts</h2>
<p>A commodity token usually has these pieces. They are not all on the ledger.</p>
<ul>
<li><b>Issuer.</b> The account or contract that creates the token and states what it stands for.</li>
<li><b>Custodian or vault.</b> The party the documents say holds the commodity. That party is off the chain.</li>
<li><b>The token.</b> On some ledgers this is an issued asset identified by an issuer and a code. On others it is a contract. The public record can show supply and, where the chain exposes them, holder balances and issuer flags.</li>
<li><b>Attestation or audit reports.</b> Documents a firm signs about stated holdings on a date. They are not the same as the token's supply. <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">How those words differ</a>.</li>
<li><b>Redemption terms.</b> The rules, if any, for asking the issuer for metal or cash. <a href="/learn/commodity-token-redemption">How redemption works</a>.</li>
</ul>
<p>The ledger can show supply, holders or trust lines, and issuer-account flags such as freeze or clawback. It cannot show bars in a vault, stones in a parcel, or oil in a tank.</p>
<p>Two gold issuers publish their own pages. Paxos describes PAXG on <a href="https://www.paxos.com/assets/paxg">its product page</a> (the older /paxg/ address redirects there) and says it publishes attestation reports. Tether Gold publishes <a href="https://gold.tether.to/">a product site</a>, a FAQ, and terms. Those are the issuers' statements, retrieved Dec 2026. ReserveWatch has not checked either vault. The pages are not a preference. <a href="https://www.lbma.org.uk/good-delivery/about-good-delivery">LBMA Good Delivery</a> is the association's standard for large bars and the refiners on its list. Some gold-token terms name that standard. Naming it is the issuer's statement. It is not, by itself, proof a bar is in a vault.</p>

<h2>3. Where they live</h2>
<p>The same commodity name can appear on more than one ledger. Each ledger is its own supply. ReserveWatch does not add them together. The combined list, still separate by ledger, is <a href="/ledger/all">/ledger/all</a>.</p>
<p><b>XRP Ledger.</b> A commodity token here is an issued currency. A holder keeps it on a trust line to one issuing account, for one currency code. Two tokens with the same code and different issuers are different tokens. <a href="https://xrpl.org/docs/concepts/tokens">XRPL's token docs</a> describe issued tokens. Tracked examples of gold and silver issued currencies include <a href="/token/meld-gld">Meld Gold GLD</a> and <a href="/token/meld-slv">Meld Gold SLV</a>. A token page states whether an AMM pool was read. A missing pool is a market fact. It is not a statement about metal. Issuer flags: <a href="/learn/clawback-freeze-trust-lines">clawback, freeze, and trust lines</a>.</p>
<p><b>Ethereum.</b> A commodity token that follows ERC-20 exposes a total supply and balances. <a href="https://ethereum.org/developers/docs/standards/tokens/erc-20/">ethereum.org's ERC-20 page</a> describes that standard. The standard does not define a freeze. A contract can add one. Supply readings for the tokens ReserveWatch tracks are on <a href="/learn/ethereum-commodity-token-supply">Ethereum token supply</a> and <a href="/ledger/ethereum">/ledger/ethereum</a>.</p>
<p><b>Solana.</b> A commodity token is a mint under the token program, or under Token-2022. The mint account stores the supply and the authorities that program exposes. <a href="https://solana.com/docs/tokens">Solana's token docs</a> describe those accounts. How ReserveWatch reads the supply is on <a href="/learn/solana-commodity-token-supply">Solana token supply</a>. The list is <a href="/ledger/solana">/ledger/solana</a>.</p>
<p><b>Stellar.</b> A commodity token can be a classic asset, issued by an account and held on trustlines, or a contract. <a href="https://developers.stellar.org/docs/tokens">Stellar's asset docs</a> describe that model. ReserveWatch explains the gold figures on <a href="/learn/stellar-gold-supply">Stellar gold supply</a>. The list is <a href="/ledger/stellar">/ledger/stellar</a>.</p>
<p>Other chains issue commodity tokens too. This site reads the four ledgers above.</p>

<h2>4. Questions to ask before trusting a backing claim</h2>
<p>These are questions about documents and public data. They are not a checklist that makes a token sound, and they are not a recommendation.</p>
<ul>
<li><b>Who holds the commodity?</b> The terms should name the custodian, and whether the holding is allocated (a named bar or parcel) or a claim for a quantity.</li>
<li><b>How often is the holding attested, and by whom?</b> Look for the firm, the date, and the type of engagement. <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation, audit, and proof of reserves</a> are different. Dated rows ReserveWatch stores are on <a href="/attestations">/attestations</a>.</li>
<li><b>Can it be redeemed, and at what minimum?</b> Read who may ask, the smallest amount, the fees, and where delivery can go. <a href="/learn/commodity-token-redemption">Redemption is an issuer process</a>, not a market trade.</li>
<li><b>Can the issuer freeze or claw tokens back?</b> On ledgers that expose the flags, the token page shows them. <a href="/learn/clawback-freeze-trust-lines">What those controls do</a>.</li>
<li><b>Does the market price track spot?</b> Where a public spot price exists, compare it with the trading price. A gap is a trading fact. <a href="/learn/peg-vs-spot">Peg vs spot</a>. On XRPL, one trading price is an AMM pool. <a href="/learn/xrpl-amm-commodity-tokens">How to read that pool</a>.</li>
</ul>

<h2>5. Limits, in neutral terms</h2>
<ul>
<li><b>Custody.</b> The commodity is held off the chain. The token does not show who has it now, or that they still have it.</li>
<li><b>Counterparty.</b> The claim runs to the issuer, and often to a custodian. If that party does not perform, the token does not perform the claim.</li>
<li><b>Legal claim.</b> The token may be a claim on named metal, a claim for a quantity, or only a price exposure. The terms say which. The ledger does not.</li>
<li><b>Redemption.</b> A term that names delivery or cash may be limited to checked customers, a minimum size, a place, and a fee. A term is not a completed delivery.</li>
<li><b>Liquidity.</b> A thin market can move a long way when someone trades a large amount, or when nobody trades at all.</li>
<li><b>Peg deviation.</b> The trading price can sit away from the spot price of the named commodity. That gap is a trading fact. It is not proof the commodity is missing.</li>
<li><b>Issuer controls.</b> On some ledgers the issuer can freeze transfers or pull tokens back. Those settings, where the chain exposes them, are public. They say nothing about a vault.</li>
</ul>

<h2>6. How ReserveWatch monitors them</h2>
<p>ReserveWatch reads public data on the ledgers it tracks: supply, holders or trust lines when the endpoint returns them, issuer flags, and, where a spot price and a deep enough market exist, the gap between the trading price and spot. The method is on the <a href="/methodology">methodology</a> page. Commodity classes are on <a href="/commodities">/commodities</a>, including <a href="/gold">gold</a>, <a href="/silver">silver</a>, <a href="/platinum">platinum</a>, and <a href="/diamonds">diamonds</a>. The reading is the public record. It is not a verification of a vault, a reserve, or an audit.</p>

<h2>7. Questions and answers</h2>
<h3>Are commodity tokens the same as stablecoins?</h3>
<p>No. A stablecoin is a token that says it tracks a currency, often the U.S. dollar. A commodity token says it represents, or tracks the price of, a physical commodity. An issuer, a reserve sentence, and a redemption clause can appear in both. They are not the same product. A supervisor's writing on dollar stablecoins does not, by itself, apply to a gold token. See the comparison on <a href="/learn/commodity-token-redemption">the redemption page</a>.</p>
<h3>Is a commodity token the same as owning the commodity?</h3>
<p>No. It is a ledger record of a claim, or of a price exposure. The metal or goods stay off the chain. The terms say what the claim is. Holding the token is not, by itself, holding the bar.</p>
<h3>Can tokenized commodities be redeemed?</h3>
<p>Sometimes, under the issuer's terms. Often only a customer the issuer has checked can redeem, and physical metal may require a whole bar. A trade on a market is not redemption. Some tokens have no redemption term at all. <a href="/learn/commodity-token-redemption">How to read a redemption clause</a>.</p>
<h3>Which blockchains issue commodity tokens?</h3>
<p>Issued currencies on the XRP Ledger, ERC-20 contracts on Ethereum, SPL and Token-2022 mints on Solana, and classic assets or contracts on Stellar are four common forms. Other chains issue them too. ReserveWatch lists the four it reads on <a href="/ledger/all">/ledger/all</a>, each supply on its own.</p>
<h3>How do I check a commodity token's supply?</h3>
<p>Open the token page, or the JSON at <code>/api/tokens/{id}</code>. The supply explainers walk through the figure on <a href="/learn/solana-commodity-token-supply">Solana</a>, <a href="/learn/ethereum-commodity-token-supply">Ethereum</a>, and <a href="/learn/stellar-gold-supply">Stellar</a>. On XRPL the supply is the sum of trust-line balances, minus treasury wallets the issuer says it controls. The number is a token count. It is not a vault check.</p>
<h3>Does an attestation prove the reserves exist?</h3>
<p>No. An attestation is a point-in-time report by an accountant on what the engagement covers, often the issuer's stated holdings on a named date. The scope has limits: a date, a firm, and a stated subject. It is not a continuous feed, and it is not a check by ReserveWatch. <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">How an attestation differs from an audit and from a proof-of-reserves feed</a>.</p>
<p class="muted">Related: <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/xrpl-amm-commodity-tokens">XRPL AMM pools</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/glossary">Glossary</a> · <a href="/ledger/all">All ledgers</a> · <a href="/gold">Gold</a> · <a href="/silver">Silver</a> · <a href="/platinum">Platinum</a> · <a href="/diamonds">Diamonds</a> · <a href="/methodology">Methodology</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'Are commodity tokens the same as stablecoins?', a: 'No. A stablecoin is a token that says it tracks a currency, often the U.S. dollar. A commodity token says it represents, or tracks the price of, a physical commodity. An issuer, a reserve sentence, and a redemption clause can appear in both. They are not the same product. A writing about dollar stablecoins does not, by itself, apply to a gold token.' },
    { q: 'Is a commodity token the same as owning the commodity?', a: 'No. It is a ledger record of a claim on a physical commodity held off the chain, or of a price exposure to one. The metal or goods stay off the chain. The issuer\'s terms say what the claim is. Holding the token is not, by itself, holding the bar, the stone, or the crop.' },
    { q: 'Can tokenized commodities be redeemed?', a: 'Sometimes, under the issuer\'s terms. Often only a customer the issuer has already checked can redeem, and physical metal may require a whole bar. A trade between holders is not redemption. Some tokens have no redemption term. A redemption sentence is not proof that metal is in a vault.' },
    { q: 'Which blockchains issue commodity tokens?', a: 'Issued currencies on the XRP Ledger, ERC-20 contracts on Ethereum, SPL and Token-2022 mints on Solana, and classic assets or contracts on Stellar are four common forms. Other chains issue them too. ReserveWatch lists the four it reads separately. Supplies are not added across ledgers.' },
    { q: 'How do I check a commodity token\'s supply?', a: 'Open the token page or /api/tokens/{id}. On XRPL the supply is trust-line balances minus treasury wallets the issuer says it controls. Solana reads the mint supply. Ethereum reads ERC-20 totalSupply. Stellar reads a Horizon figure for a classic asset or a contract total_supply for a SEP-41 token. The number is a token count. It is not a vault check.' },
    { q: 'Does an attestation prove the reserves exist?', a: 'No. An attestation is a point-in-time accountant\'s report on what the engagement covers, often the issuer\'s stated holdings on a named date. The scope has limits: a date, a firm, and a stated subject. It is not a continuous feed, and ReserveWatch has not checked any vault. An attestation, an audit, and a proof-of-reserves feed are different documents.' },
  ],
};

// ---------- XRPL AMM pools and commodity tokens ----------
const XRPL_AMM_COMMODITY: LearnGuide = {
  slug: 'xrpl-amm-commodity-tokens',
  title: 'XRPL AMM pools and commodity tokens · ReserveWatch',
  h1: 'XRPL AMM pools and commodity tokens: reading pool prices',
  crumb: 'XRPL AMM pools',
  description: 'An XRPL AMM pool price is the ratio of its two reserves. It is one market price for a commodity token, not a vault check or a spot price. Not advice.',
  blurb: 'How an XRPL AMM pool price is read, and what that price does not say about a commodity token.',
  datePublished: LEARN_DEC9_ISO, dateModified: LEARN_DEC9_ISO, dateline: LEARN_DEC9_LINE,
  body: () => `<p class="notice"><b>Short version:</b> The XRP Ledger has a built-in automated market maker. Each pool holds two assets and sets a price from the ratio of those two amounts. For a commodity token, that price is one market signal. Compare it with the metal's spot price to see a peg gap, and only when the pool is deep enough to read. The pool says nothing about a vault, an attestation, or whether the token can be redeemed. This page is education, not investment advice. ReserveWatch has not checked any vault.</p>
<p class="muted">Sources read 9 December 2026 (2026-12-09): <a href="https://xrpl.org/docs/concepts/tokens/decentralized-exchange/automated-market-makers">Automated market makers</a> (AMM amendment enabled 2024-03-22), <a href="https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/path-and-order-book-methods/amm_info">amm_info</a>, <a href="https://xrpl.org/docs/references/protocol/transactions/types/ammclawback">AMMClawback</a> (enabled 2025-01-30), <a href="https://xrpl.org/docs/references/protocol/transactions/types/ammdeposit">AMMDeposit</a>, <a href="https://xrpl.org/docs/references/protocol/transactions/types/ammwithdraw">AMMWithdraw</a>, <a href="https://xrpl.org/docs/references/protocol/transactions/types/ammcreate">AMMCreate</a>, <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">Freezing tokens</a>, <a href="https://xrpl.org/resources/known-amendments">Known amendments</a>, and <a href="https://github.com/XRPLF/XRPL-Standards/tree/master/XLS-0030-automated-market-maker">XLS-30</a> in the XRPL Standards repository.</p>

<h2>1. What the XRPL AMM is</h2>
<p>The AMM amendment added native pools to the XRP Ledger's decentralized exchange. xrpl.org dates that amendment as enabled on 2024-03-22. The specification is <a href="https://github.com/XRPLF/XRPL-Standards/tree/master/XLS-0030-automated-market-maker">XLS-30</a>.</p>
<p>Each pool holds two assets. At most one of them can be XRP. One or both can be trust-line tokens. For any pair of assets there is at most one pool. The <a href="https://xrpl.org/docs/concepts/tokens/decentralized-exchange/automated-market-makers">AMM concept page</a> says the ledger uses a geometric-mean formula with equal weights, so the pool works like a constant-product market maker: the exchange rate comes from the balance of the two assets, and a trade moves that balance.</p>
<p>Someone who deposits assets is a liquidity provider and receives LP tokens. Those tokens are a share of the pool, including trading fees the pool has collected. Holders vote on the trading fee, each vote weighted by LP tokens. They can also bid LP tokens for the auction slot.</p>
<p>The trading fee is 0% to 1%, in steps of 0.001%. In the ledger field, 1 unit is 0.001%, and 1000 is 1%. Up to eight liquidity providers' votes count, the eight with the most LP tokens. The fee is charged on top of the exchange rate. It is paid into the pool, not straight to a liquidity provider. A provider gets it by redeeming LP tokens for a share of the pool.</p>
<p>The auction slot lasts 24 hours. The holder, and up to four other accounts they name, pays a trading fee equal to one tenth of the normal fee. The LP tokens they bid go back to the pool. The concept page says the slot is meant to pass some of the value of a fast price move back to liquidity providers.</p>
<p>The AMM sits next to the built-in order book. Offers and cross-currency payments can use offers, a pool, or both, whichever path the ledger prices as cheaper. One payment can use a mix.</p>

<h2>2. Why a pool matters for a commodity token</h2>
<p>A commodity token on the XRP Ledger is an issued currency. Gold and silver examples on this site include <a href="/token/meld-gld">Meld Gold GLD</a> and <a href="/token/meld-slv">Meld Gold SLV</a>, listed with the other tracked tokens on <a href="/ledger/all">/ledger/all</a>. A token page states whether a pool was read. Some tokens have no pool. A missing pool is not a statement about the metal.</p>
<p>When a pool exists, its price is one market price for that token. <a href="/learn/peg-vs-spot">Peg vs spot</a> compares that price with the spot price of the metal the token says it represents, and only when the pools hold enough value to grade. A gap is a trading fact. It is not proof the metal is missing, and it is not a vault check. What a commodity token is, in plain words: <a href="/learn/what-are-commodity-tokens">what commodity tokens are</a>.</p>

<h2>3. How to read a pool</h2>
<p>The <a href="https://xrpl.org/docs/references/http-websocket-apis/public-api-methods/path-and-order-book-methods/amm_info">amm_info</a> method returns the pool. The fields that matter for a price reading:</p>
<ul>
<li><code>amount</code> and <code>amount2</code> — how much of each asset the pool holds.</li>
<li><code>lp_token</code> — the LP tokens outstanding, or, if the request names one account, the LP tokens that account holds.</li>
<li><code>trading_fee</code> — the fee in units of 1/100,000. A value of 1 is 0.001%. A value of 1000 is 1%.</li>
<li><code>vote_slots</code> — the current fee votes, when any are stored.</li>
<li><code>auction_slot</code> — the current slot holder, when there is one. It may be omitted.</li>
</ul>
<p>The implied price of one asset, in units of the other, is the ratio of the two reserve amounts. A trade changes the ratio. The trading fee sits on top of that rate. A larger pool moves less for the same trade, because the trade is a smaller share of the balances. The concept page says a small pool gives a more extreme rate as a trade unbalances it. A thin pool can show a price that is a poor guide to what a larger trade would receive, and a poor guide to spot.</p>
<p class="notice"><b>Example only.</b> The numbers below are made up so the arithmetic is easy to follow. They are not a live pool, not a ReserveWatch reading, and not a claim about any issuer or any token on this site.</p>
<ul>
<li>Suppose a pool holds 100 units of a made-up gold token and 260,000 units of a dollar quote. The ratio is 260,000 / 100 = 2,600 dollars per token, before the trading fee.</li>
<li>Suppose the spot value of the weight that token's issuer says it represents is 2,500 dollars. The pool price is 100 dollars above that spot: (2,600 − 2,500) / 2,500 = 4%.</li>
<li>A thin pool with 0.2 token and 800 dollars implies 4,000 dollars per token. Against the same 2,500-dollar spot, that is a 60% gap. One small trade, or no trade at all, can leave a thin pool at a ratio like that. The gap is a liquidity fact. It is not evidence about a vault.</li>
<li>If <code>trading_fee</code> were 500, the docs' unit makes that 0.5% (500 / 100,000). That fee is charged on top of the ratio. It is not part of the 2,600 figure above.</li>
</ul>

<h2>4. What a pool price does not tell you</h2>
<p>The ratio is a trading price at one moment. It does not show:</p>
<ul>
<li>that a commodity sits in a vault;</li>
<li>that an attestation is current, or what its scope was;</li>
<li>that a holder can redeem the token for metal or cash.</li>
</ul>
<p><a href="/learn/attestation-vs-audit-vs-proof-of-reserves">An attestation, an audit, and a proof-of-reserves feed</a> are documents or feeds. A pool is neither. <a href="/learn/commodity-token-redemption">Redemption</a> is an issuer process under the issuer's terms. A swap against the pool is not that process.</p>

<h2>5. Issuer controls, freeze, and clawback</h2>
<p>The <a href="https://xrpl.org/resources/known-amendments">known amendments</a> entry for AMMClawback says that amendment allows tokens whose issuer has clawback enabled to be used in an AMM. It adds the <a href="https://xrpl.org/docs/references/protocol/transactions/types/ammclawback">AMMClawback</a> transaction, so the issuer can claw back tokens a holder has deposited in a pool, when clawback is enabled for that token. The transaction reference dates the amendment as enabled on 2025-01-30. If the named holder has no LP tokens in that pool, the transaction fails with <code>tecAMM_BALANCE</code>.</p>
<p>The AMM concept page still includes a line that creating a pool fails if the issuer has clawback turned on. The amendment entry says the later change allows those tokens in an AMM. This page follows the amendment entry and the AMMClawback reference for what clawback can do inside a pool. Clawback on a trust line, outside a pool, is a different transaction. <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze, and trust lines</a>. <a href="/learn/xrpl-freeze-clawback-escrow">Freeze, clawback, and token escrow</a>.</p>
<p>Frozen trust lines and pools, as the current references state them:</p>
<ul>
<li><a href="https://xrpl.org/docs/references/protocol/transactions/types/ammdeposit">AMMDeposit</a> says you cannot deposit either asset if at least one pooled asset is frozen by the issuer. The error <code>tecFROZEN</code> covers a token frozen globally, for the sender, or for the AMM account. A freeze on one asset blocks deposits of both. The known-amendments entry says AMMClawback also changed AMMDeposit so frozen tokens cannot be deposited.</li>
<li><a href="https://xrpl.org/docs/references/protocol/transactions/types/ammwithdraw">AMMWithdraw</a> says <code>tecFROZEN</code> applies when a token being withdrawn is frozen globally for the AMM account, or deep-frozen for the sender. It says a regular freeze on the sender does not cause that error.</li>
<li>The concept page says that if the pool holds at least one frozen asset, the LP token is frozen too. The holder cannot send that LP token to other accounts.</li>
<li>The <a href="https://xrpl.org/docs/concepts/tokens/fungible-tokens/freezes">freezes page</a> says an AMMClawback can override a freeze to take tokens deposited in an AMM, except that, without the fixCleanup3_4_0 amendment, it cannot claw back funds if the issuer has frozen the AMM's trust line. That page lists fixCleanup3_4_0 as open for voting, not as enabled.</li>
</ul>

<h2>6. A pool is not a lending vault</h2>
<p>An AMM pool and a Single Asset Vault are different ledger objects. The pool holds two assets so people can trade. A lending vault holds one asset for deposits and, under the lending protocol, for loans. <a href="https://xrpl.org/docs/references/protocol/transactions/types/ammcreate">AMMCreate</a> says the shares of a Single Asset Vault cannot be one of the two assets in a pool. Loans under that protocol have no collateral field on the ledger. <a href="/learn/xrpl-lending-loans-collateral">XRPL lending loans have no on-ledger collateral</a>. The words on the vault pages are in <a href="/learn/xrpl-lending-vault-glossary">the lending vault glossary</a>. Neither object is a commodity vault, and neither shows that metal exists.</p>

<h2>7. Questions and answers</h2>
<h3>Does the XRPL have an AMM?</h3>
<p>Yes. The AMM amendment is enabled. xrpl.org dates it 2024-03-22. Pools of two assets sit beside the order-book exchange. Payments can use offers, a pool, or both.</p>
<h3>How is the AMM price calculated?</h3>
<p>The implied price is the ratio of the two reserve amounts in the pool. A trade moves that ratio. The trading fee, from 0% to 1%, is charged on top. <code>amm_info</code> returns <code>amount</code>, <code>amount2</code>, <code>lp_token</code>, <code>trading_fee</code>, <code>vote_slots</code>, and, when one exists, <code>auction_slot</code>. A thin pool's ratio can sit far from a larger market because a small trade moves it a lot.</p>
<h3>Is an AMM price the same as the spot gold price?</h3>
<p>No. The pool price is a trading price for the two assets in that pool. Spot is the price of the metal. They can differ, especially in a thin pool. <a href="/learn/peg-vs-spot">Peg vs spot</a> is the comparison, and only where a public spot price exists and the pool is deep enough to grade.</p>
<h3>Can an issuer claw back tokens from an AMM pool?</h3>
<p>The AMMClawback amendment, enabled 2025-01-30, adds a transaction for that. The issuer must already have clawback enabled. The transaction claws back tokens a named holder deposited in the pool. The known-amendments page says the same amendment allows clawback-enabled tokens to be used in an AMM. It does not show that a clawback has happened, and it does not show anything about a vault.</p>
<h3>What is an LP token on XRPL?</h3>
<p>It is a trust-line token issued by the pool's special account. It represents a share of the two assets in the pool, including fees the pool has collected. Depositing issues LP tokens. Withdrawing redeems them for a share of the pool. If the pool holds a frozen asset, the LP token is frozen and the holder cannot send it on.</p>
<p class="muted">Related: <a href="/learn/peg-vs-spot">Peg vs spot</a> · <a href="/learn/what-are-commodity-tokens">What commodity tokens are</a> · <a href="/learn/clawback-freeze-trust-lines">Clawback, freeze and trust lines</a> · <a href="/learn/xrpl-freeze-clawback-escrow">Freeze, clawback, and escrow</a> · <a href="/learn/xrpl-lending-loans-collateral">Lending loans</a> · <a href="/learn/xrpl-lending-vault-glossary">Lending vault glossary</a> · <a href="/learn/glossary">Glossary</a> · <a href="/ledger/all">All ledgers</a> · <a href="/token/meld-gld">Meld Gold GLD</a> · <a href="/token/meld-slv">Meld Gold SLV</a> · <a href="/methodology">Methodology</a> · <a href="/learn">All guides</a> · <a href="/disclaimer">Disclaimer</a></p>`,
  faq: () => [
    { q: 'Does the XRPL have an AMM?', a: 'Yes. The AMM amendment added native two-asset pools to the XRP Ledger decentralized exchange. xrpl.org dates the amendment as enabled on 2024-03-22. The pools sit beside the order book. A payment can use offers, a pool, or both, whichever path the ledger prices as cheaper.' },
    { q: 'How is the AMM price calculated?', a: 'The implied price of one asset, in units of the other, is the ratio of the two reserve amounts. A trade moves that ratio. The trading fee, from 0% to 1%, is charged on top of the rate. The amm_info method returns amount, amount2, lp_token, trading_fee, vote_slots, and auction_slot when a slot holder exists. A thin pool can show a ratio far from a larger market because a small trade moves it a lot.' },
    { q: 'Is an AMM price the same as the spot gold price?', a: 'No. An AMM price is the trading price implied by one pool\'s two reserves. Spot is the price of the metal the token says it represents. They can differ, especially when the pool is thin. Peg vs spot compares them only where a public spot price exists and the pool is deep enough to grade. The pool price is not a vault check.' },
    { q: 'Can an issuer claw back tokens from an AMM pool?', a: 'The AMMClawback amendment, which xrpl.org dates as enabled on 2025-01-30, adds a transaction for tokens a holder deposited in a pool, when that issuer has clawback enabled. The known-amendments page says the amendment allows clawback-enabled tokens to be used in an AMM. If the holder has no LP tokens in the pool, the transaction fails. A clawback flag does not show that a clawback has happened, and it does not show that metal is in a vault.' },
    { q: 'What is an LP token on XRPL?', a: 'An LP token is a trust-line token issued by the AMM account. It represents a share of the two assets in the pool, including trading fees the pool has collected. A deposit issues LP tokens. A withdrawal redeems them for a proportional share of the pool. If the pool holds at least one frozen asset, the LP token is frozen and the holder cannot send it to other accounts.' },
  ],
};

export const LEARN_GUIDES: LearnGuide[] = [PEG_VS_SPOT, UNVERIFIED, GLOSSARY_GUIDE, XRPL_LENDING_LOANS, ATTESTATION_EXPLAINER, DIAMOND_TOKENIZATION, COMMODITY_REDEMPTION, WHAT_ARE_COMMODITY_TOKENS, XRPL_AMM_COMMODITY, STELLAR_GOLD, XRPL_ESCROW_QA, VAULT_GLOSSARY, SOLANA_SUPPLY, ETHEREUM_SUPPLY];

/** FAQ for the clawback pillar (body lives in server.ts). Wording matches that page; no live token lists. */
export const CLAWBACK_FAQ: { q: string; a: string }[] = [
  { q: 'What is a trust line?', a: 'On the XRP Ledger, a gold, silver, platinum or other commodity token is an IOU from an issuer, and you hold it through a trust line. Before you can hold one, your account must open a trust line to that issuer. Each trust line ties one holder to one issuer for one currency code. Two tokens with the same code from different issuers are different tokens.' },
  { q: 'What do freeze, Global Freeze, deep freeze, and NoFreeze mean?', a: 'By default an XRPL issuer can freeze one holder\'s trust line: that holder can still send the tokens back to the issuer, but generally cannot send them to anyone else, and can still receive them. Deep freeze is stricter. It was enabled on mainnet on 2025-05-04. A deep-frozen holder cannot send those tokens to others or receive them from others. Direct payments with the issuer can still occur. Global Freeze stops counterparties from moving the token among themselves. ReserveWatch marks Global Freeze CRITICAL. NoFreeze permanently gives up individual freeze and deep freeze. It does not stop the issuer from turning Global Freeze on. Once Global Freeze is on, an issuer that has set NoFreeze cannot turn it off. ReserveWatch treats "can freeze" as normal (OK) and shows it for context.' },
  { q: 'What is clawback?', a: 'Clawback lets an issuer pull tokens out of a holder\'s trust line and back to itself. The issuer switches this on with the allowTrustLineClawback account setting, and only while its owner directory is empty, before trust lines, offers, escrows, payment channels, checks, or signer lists. After it is on, it cannot be switched off, and it cannot be combined with NoFreeze. The Clawback amendment was enabled on mainnet on 2024-02-08. The comparison shows clawback as a Feature, not as Caution or Critical: some regulated issuers choose it, and holders do not have final control of their balance. The label does not say a clawback has happened, and it does not say the power is risk-free. The raw check is still WARN, so the legacy overall can be WARN for this feature alone.' },
  { q: 'Do Solana, Stellar, and Ethereum have the same issuer controls?', a: 'No. They are different systems. A Solana mint can have a mint authority and a freeze authority, and a Token-2022 mint can add a permanent delegate that can transfer or burn any holder\'s tokens. Stellar uses issuer flags: AUTH_REQUIRED, AUTH_REVOCABLE, AUTH_CLAWBACK_ENABLED, and AUTH_IMMUTABLE. An Ethereum ERC-20 contract, as specified in EIP-20, does not define a pause or a block list. Some contracts add those functions. A control on one ledger is not a control on another, and none of them shows that a commodity is in a vault.' },
  { q: 'Do freeze and clawback settings prove metal is in a vault?', a: 'No. These settings say nothing about whether metal sits in a vault. On-ledger data is not proof of reserves. A redemption promise is a separate document, and it is not a reserve check either. The page is education, not investment advice.' },
];
