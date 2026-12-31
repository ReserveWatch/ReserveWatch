// Dated public briefs: new-issuer notes, CRITICAL / soft-label situations, material flag or
// measurement changes. Prepend new entries to BRIEFS (newest first). Parent-owned Monday
// issuer-scan and CRITICAL-event routines should append here via the deploy tree (see HOW_TO_ADD).
// Clear Money Voice only — ledger facts, what a label means / does not mean, links to token +
// methodology. Never invent issuer addresses. No buy/sell advice. Not a vault audit.

export type BriefKind = 'critical' | 'soft-label' | 'new-issuer' | 'measurement' | 'flag-change';

export interface Brief {
  /** URL slug under /briefs/{slug}. Stable once published. */
  slug: string;
  /** ISO date YYYY-MM-DD (publish day in America/New_York). */
  date: string;
  /** Short headline (also used in <title>). */
  title: string;
  /** Meta description; plain text, no HTML. */
  description: string;
  kind: BriefKind;
  /** Optional token id(s) this brief is about (must match TOKENS ids). */
  tokenIds: string[];
  /** Plain-text one-liner for index cards. */
  summary: string;
  /**
   * Body HTML fragments (already escaped where needed). Keep factual.
   * Prefer short sections: what we saw on ledger, what the label means / does not mean, links.
   */
  bodyHtml: string;
  /** ISO timestamp of the /api/tokens (or snapshot) reading the facts were taken from, if any. */
  asOf?: string;
}

/**
 * How to add a brief (Monday issuer scan / Thursday cadence / CRITICAL event):
 * 1. Pull live facts from https://thereservewatch.com/api/tokens (or a frozen weekly snapshot).
 * 2. Prepend a Brief object to BRIEFS below — never invent addresses or peg numbers.
 * 3. Commit the new Brief in this file. A brief that is only deployed and never committed is lost on the next clean checkout.
 * 4. Redeploy from this tree (`fly deploy -a reservewatch …`). Sitemap picks up /briefs/{slug} automatically.
 * 5. Parent owns UpdateRoutine wiring; this module is the durable content sink.
 */
export const HOW_TO_ADD = `Prepend to BRIEFS in src/content/briefs.ts from live /api/tokens facts; commit the brief to the repo; redeploy; do not invent issuers or pegs.`;

export const BRIEFS: Brief[] = [
  {
    slug: '2026-12-31-measurement-ethereum-kinesis-stellar',
    date: '2026-12-31',
    title: 'Dec 31 commodity: Ethereum, Kinesis',
    description:
      'The 31 December 2026 weekly snapshot adds separate Ethereum and Kinesis sections and two Stellar commodity tokens. Not advice.',
    kind: 'measurement',
    tokenIds: [],
    summary:
      'The 31 December 2026 snapshot is the first weekly record with Ethereum and Kinesis sections. Stellar lists 14 commodity tokens, up from 12 on 24 December.',
    asOf: '2026-12-31T15:20:31.506Z',
    bodyHtml: `
<p class="notice"><b>Dated note, not advice.</b> This brief records what the frozen weekly snapshot shows. It is not investment advice, not an audit, and not proof of reserves.</p>

<h2>What the snapshot shows</h2>
<p>The <a href="/snapshots/2026-12-31">weekly snapshot for 31 December 2026</a> has separate sections for the XRP Ledger, Solana, Stellar, Ethereum, and Kinesis. The <a href="/snapshots/2026-12-24">24 December 2026 snapshot</a> had no Ethereum or Kinesis section.</p>

<h2>Ethereum</h2>
<p>At Ethereum block 26751112, the snapshot recorded total supply of 427,514.329403 for PAX Gold (PAXG), 827,417.63 for Tether Gold (XAUT), and 33,104.705130457 for Matrixdock Silver (XAGm).</p>

<h2>Kinesis</h2>
<p>Kinesis circulation comes from the endpoint Kinesis operates. The snapshot recorded 2,701,485.8154 Kinesis Gold (KAU), in grams, with a record date of 9 December 2026, and 3,661,749.9826 Kinesis Silver (KAG), in troy ounces, with a record date of 31 December 2026.</p>

<h2>Stellar</h2>
<p>Stellar lists 14 commodity tokens, compared with 12 on 24 December 2026. The added rows are MINTX Copper (COPR), with a reported supply of 2,000,000,000 and 1,488 holders, and United Coin Crude (UCR), with a reported supply of 802,466.0604811 and 10 holders. The MINTX Copper figure includes balances in distribution accounts, which MINTX says are not client circulation.</p>

<h2>XRP Ledger and Solana</h2>
<p>The XRP Ledger still lists 18 commodity tokens, and Solana still lists 5, the same tokens as the previous week. Quote assets on the XRP Ledger remain XRP, RLUSD, and USDV.</p>

<h2>What this note does not mean</h2>
<ul>
<li>It is not a rating, a buy or sell signal, or an opinion on backing.</li>
<li>A ledger supply is a token count. It does not show that a commodity is in a vault.</li>
<li>Supplies and dollar figures are listed per ledger and are not added together.</li>
<li>A row appearing in the weekly archive means ReserveWatch recorded that reading that week. It is not an endorsement.</li>
</ul>

<h2>Related</h2>
<p><a href="/snapshots/2026-12-31">Snapshot 2026-12-31</a> · <a href="/snapshots/2026-12-24">Snapshot 2026-12-24</a> · <a href="/methodology">Methodology</a> · <a href="/disclaimer">Disclaimer</a></p>
`,
  },
  {
    slug: '2026-12-24-measurement-snapshot-coverage',
    date: '2026-12-24',
    title: 'Dec 24 snapshot adds XRPL PAXG',
    description:
      'The 24 December 2026 snapshot is the first weekly record with XRPL PAX Gold and nine more Stellar commodity tokens. Not advice.',
    kind: 'measurement',
    tokenIds: ['axelar-paxg', 'stellar-wisdomtree-gold', 'stellar-zeam-xauz', 'stellar-unitedcoin-ucc', 'stellar-unitedcoin-ucs', 'stellar-mintx-gold', 'stellar-mintx-slvr', 'stellar-mintx-plat', 'stellar-mintx-pall', 'stellar-mintx-zinc'],
    summary:
      'The 24 December 2026 snapshot lists 18 XRP Ledger commodity tokens and 12 Stellar commodity tokens. The 17 December snapshot listed 17 and 3. Solana still lists 5. No Monday brief covered this coverage change.',
    asOf: '2026-12-24T15:10:41.752Z',
    bodyHtml: `
<p class="notice"><b>Dated note, not advice.</b> This brief records what the frozen weekly snapshot shows. It is not investment advice, not an audit, and not proof of reserves.</p>

<h2>What the snapshot shows</h2>
<p>The <a href="/snapshots/2026-12-24">weekly snapshot for 24 December 2026</a> is the first frozen week that includes <a href="/token/axelar-paxg">PAX Gold (PAXG)</a> on the XRP Ledger, and the first that includes nine additional Stellar commodity tokens. The <a href="/snapshots/2026-12-17">17 December 2026 snapshot</a> listed 17 XRP Ledger tokens and 3 Stellar tokens. This week lists 18 XRP Ledger tokens and 12 Stellar tokens. Solana still lists 5. Supplies and dollar figures are listed per ledger and are not added together.</p>
<p>On the XRP Ledger, PAX Gold circulating supply is about 3.90, with 171 holders. Status is warn. AMM liquidity is about $143 across PAXG/XRP, below the $10,000 gate, so peg versus spot is not measurable.</p>
<p>The Stellar rows that were not in the 17 December snapshot are <a href="/token/stellar-wisdomtree-gold">WisdomTree Gold Token</a>, <a href="/token/stellar-zeam-xauz">Zeam Gold</a>, <a href="/token/stellar-unitedcoin-ucc">United Coin Gold</a>, <a href="/token/stellar-unitedcoin-ucs">United Coin Sterling</a>, <a href="/token/stellar-mintx-gold">MINTX Gold</a>, <a href="/token/stellar-mintx-slvr">MINTX Silver</a>, <a href="/token/stellar-mintx-plat">MINTX Platinum</a>, <a href="/token/stellar-mintx-pall">MINTX Palladium</a>, and <a href="/token/stellar-mintx-zinc">MINTX Zinc</a>. The three Stellar rows already in the prior week, Matrixdock Gold, VNX Gold, and Assetiko Gold, are unchanged in supply.</p>
<p>Quote assets on the XRP Ledger are unchanged: XRP, RLUSD, and USDV. The two CRITICAL rows are unchanged from last week: the unverified GOLD listing, and BPG XAU, which the issuer has discontinued and which has Global Freeze enabled.</p>

<h2>What this note does not mean</h2>
<ul>
<li>It is not a rating, a buy or sell signal, or an opinion on backing.</li>
<li>A ledger supply is a token count. It does not show that metal is in a vault.</li>
<li>A row appearing in the weekly archive means ReserveWatch recorded that ledger reading that week. It is not an endorsement.</li>
</ul>

<h2>Related</h2>
<p><a href="/snapshots/2026-12-24">Snapshot 2026-12-24</a> · <a href="/token/axelar-paxg">PAX Gold on the XRP Ledger</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/methodology">Methodology</a> · <a href="/disclaimer">Disclaimer</a></p>
`,
  },
  {
    slug: '2026-12-08-new-issuer-assetiko-xaua-stellar',
    date: '2026-12-08',
    title: 'New issuer: Assetiko XAUa on Stellar',
    description:
      'ReserveWatch added Assetiko XAUa on Stellar, a classic asset listed in Assetiko\'s stellar.toml. Stellar and XRPL XAUa are separate assets. Not advice.',
    kind: 'new-issuer',
    tokenIds: ['stellar-assetiko-xaua', 'assetiko-xaua'],
    summary:
      'Assetiko XAUa on Stellar is now on the ReserveWatch list. Assetiko lists the classic asset in its stellar.toml and says Stellar XAUa and XRPL XAUa are separate network assets, not automatically interchangeable on-chain.',
    bodyHtml: `
<p class="notice"><b>Dated note, not advice.</b> This brief records a registry addition. It is not investment advice, not an audit, and not proof of reserves.</p>

<h2>What was added</h2>
<p>On 8 December 2026, ReserveWatch added <a href="/token/stellar-assetiko-xaua">Assetiko Gold (XAUa) on Stellar</a> to its list of tracked tokens. Assetiko lists this classic Stellar asset in its <a href="https://gold.assetiko.com/.well-known/stellar.toml">stellar.toml</a>: asset code <code>XAUa</code>, issuer <code>GB2I4YQVCMSKOFRAQYPRNLMCTGMO7OKHQ4YOBSDJ77BG2MYZYNET27YE</code>. The issuer account's home domain on Stellar is gold.assetiko.com.</p>
<p>Assetiko XAUa on the XRP Ledger was already tracked as <a href="/token/assetiko-xaua">Assetiko XAUa</a>. The two are separate rows, one for each ledger. Their supplies are not added together.</p>

<h2>What the issuer says</h2>
<ul>
<li>Assetiko's stellar.toml says: "Native Stellar XAUa and native XRPL XAUa are separate network assets under the same product framework and are not automatically interchangeable on-chain."</li>
<li>The same file describes XAUa as "supported by a diversified reserve portfolio that may include allocated physical gold, gold ETFs, gold certificates, cash and cash-equivalent assets." That is Assetiko's own statement about its reserve mix, which it describes as including ETFs and certificates, not only physical gold. ReserveWatch has not checked the reserve.</li>
<li>Assetiko says each XAUa is intended to represent one fine troy ounce of gold exposure. That is the issuer's own statement.</li>
</ul>

<h2>What this note does not mean</h2>
<ul>
<li>It is not a rating, a buy or sell signal, or an opinion on backing.</li>
<li>A ledger supply is a token count. It does not show that gold is in a vault.</li>
<li>A Stellar supply and an XRP Ledger supply for the same project are separate numbers and are not added together.</li>
</ul>

<h2>Related</h2>
<p><a href="/token/stellar-assetiko-xaua">Assetiko XAUa on Stellar</a> · <a href="/token/assetiko-xaua">Assetiko XAUa on the XRP Ledger</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/learn/stellar-gold-supply">Stellar gold supply</a> · <a href="/methodology">Methodology</a> · <a href="/disclaimer">Disclaimer</a></p>
`,
  },
  {
    slug: '2026-11-05-unverified-gold-rmeld',
    date: '2026-11-05',
    title: 'Unverified GOLD stays CRITICAL',
    description:
      'The unverified XRPL GOLD listing stayed CRITICAL on 5 Nov 2026. The domain and the project list disagree. Not an allegation, and not advice.',
    kind: 'soft-label',
    tokenIds: ['unlisted-gold-rmeld'],
    summary:
      'The Unverified listing check is still CRITICAL for the GOLD token whose issuer Domain points at meld.gold. Peg is not measurable on thin AMM liquidity.',
    asOf: '2026-11-05T17:08:00.823Z',
    bodyHtml: `
<p class="notice"><b>Automated readings, not advice.</b> This brief records what ReserveWatch’s public ledger checks showed at one moment. It is not investment advice, not an audit, and not proof of reserves. It is not an allegation of wrongdoing against any person or project.</p>

<h2>What changed on the ledger</h2>
<p>Nothing new flipped the overall label on 5 November 2026. The token <a href="/token/unlisted-gold-rmeld">Unverified “GOLD” (issuer rMELD…)</a> remains <span class="badge critical">CRITICAL</span> under the long-standing <b>Unverified listing</b> rule. A live reading at 12:08&nbsp;PM America/New_York (from <a href="/api/tokens/unlisted-gold-rmeld">/api/tokens/unlisted-gold-rmeld</a>) showed roughly:</p>
<ul>
<li>~2.70&nbsp;million GOLD circulating after excluding the known distribution wallet treated as treasury;</li>
<li>90 non-zero holders across ~2,207 trust lines;</li>
<li>an AMM pool only against XRP, with total TVL about $92 — well under the ~$10,000 gate, so peg vs spot is <b>not measurable</b> (the raw GOLD/XRP implied price is far from spot gold and is marked not meaningful);</li>
<li>no GOLD/RLUSD or GOLD/USDV AMM pool;</li>
<li>on-ledger Domain set to a meld.gold URL, with no confirming <code>xrp-ledger.toml</code> at that host (HTTP 404 on check).</li>
</ul>
<p>Meld Gold’s own published XRPL token page lists different issuers for GLD and SLV. Those separate listings are tracked as <a href="/token/meld-gld">Meld Gold GLD</a> and <a href="/token/meld-slv">Meld Gold SLV</a>.</p>

<h2>What the label means</h2>
<p><b>Unverified listing</b> means ReserveWatch could not match this issuer account to the project its Domain field references. The project’s published token list and this account disagree, so identity and backing could not be confirmed from the project’s own sources. That check is CRITICAL under the <a href="/methodology">methodology</a>.</p>

<h2>What the label does not mean</h2>
<ul>
<li>It does <b>not</b> mean the token is a scam, a fake, or unbacked.</li>
<li>It does <b>not</b> mean anyone did something wrong.</li>
<li>It is <b>not</b> a rating, a buy/sell signal, or an opinion on solvency.</li>
<li>Thin AMM depth and “peg not measurable” describe liquidity on the ledger only. They are not proof that metal is missing from a vault.</li>
</ul>
<p>Longer explainer: <a href="/learn/unverified-listings">what the soft labels mean</a>. Peg rules: <a href="/learn/peg-vs-spot">peg vs spot</a>.</p>

<h2>Related</h2>
<p><a href="/token/unlisted-gold-rmeld">Token page (live)</a> · <a href="/methodology">Methodology</a> · <a href="/snapshots/2026-11-05">Weekly snapshot 2026-11-05</a> · <a href="/alerts">Alert log</a> · <a href="/disclaimer">Disclaimer</a></p>
<p class="muted">If you operate this issuer and can show a published listing or two-way <code>xrp-ledger.toml</code> confirmation, <a href="/contact">contact ReserveWatch</a> with the proof and the listing will be reviewed.</p>
`,
  },
];
