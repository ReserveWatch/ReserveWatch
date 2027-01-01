// Lightweight on-site SEO helpers for ReserveWatch: canonical URLs, meta/OG/Twitter tags,
// JSON-LD, robots.txt and sitemap.xml. No dependencies; everything is server-rendered strings.
import { attribution } from './vaults/licence.js';
import { TOKENS } from './config/tokens.js';
import { SOLANA_VOLUME_METHOD } from './ledgers/markets.js';
import { CHAIN_TOKENS, nameWithCode } from './ledgers/registry.js';
import { ETH_TOKENS } from './ledgers/ethereum.js';
import { ATTESTATION_CHECKED, NEXT_REPORT_RULE, presentAttestation } from './content/attestations.js';
import { archivedIssuerReports, reportPath } from './content/issuer-report-archive.js';
import { KINESIS_TOKENS } from './ledgers/kinesis.js';
import { GENIUS_ACT_CHECKED } from './content/genius-act.js';
import { CORRECTIONS, CORRECTIONS_PATH } from './content/corrections.js';
import { loadNews, newsDays, type NewsFile } from './content/news.js';
import { SNAPSHOTS } from './content/snapshots.js';
import { CLASS_PAGES } from './content/commodities.js';
import { LEARN_GUIDES, LEARN_REVIEWED_ISO } from './content/learn.js';
import { TRANSLATED_PATHS, alternatePaths, alternatePathsFor, hasLocaleRoute, isTranslatedPath, localizedHref, localizedPath, parseLocalePath, stripLocale, LOCALE_META, type Locale } from './i18n/locales.js';
import { BRIEFS } from './content/briefs.js';

export const SITE_URL = (process.env.SITE_URL || 'https://thereservewatch.com').replace(/\/+$/, '');
export const SITE_NAME = 'ReserveWatch';
export const TAGLINE = 'On-chain reserve health for tokenized assets';
export const BRAND_NAVY = '#0B1F33';
export const LOGO_PATH = '/logo.png';
export const LOGO_W = 1200;
export const LOGO_H = 261;
/** 1200×630 share card (navy canvas + locked logo) used for og:image / twitter:image. */
export const OG_IMAGE_PATH = '/og-share.png';
export const OG_IMAGE_W = 1200;
export const OG_IMAGE_H = 630;
export const DEFAULT_DESCRIPTION =
  'Commodity supplies on XRPL, Solana, Stellar, and Ethereum, listed per ledger and never added together. Not a vault check.';
export const DATA_LICENSE_PATH = '/license';

const escAttr = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const abs = (p: string) => SITE_URL + (p.startsWith('/') ? p : '/' + p);

export interface SeoMeta {
  /** Full <title> (already branded). */
  title: string;
  description: string;
  /** Path for the canonical URL, e.g. "/token/meld-gld". */
  path: string;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  /** Emit a canonical link even when the page is noindex (news tag and ledger filters). */
  canonical?: boolean;
  /** News pages link the RSS feed. */
  rss?: boolean;
  /** Override the feed URL, for example a ledger filter. */
  rssHref?: string;
  jsonLd?: object[];
  /** BCP 47 language for html lang / og:locale. English default. */
  locale?: string;
  /** hreflang alternates, including x-default when this page is translated. */
  alternates?: { lang: string; path: string }[];
}

/** Drop query and hash so campaign tags cannot become a second canonical URL. */
export function seoPath(path: string): string {
  const cut = (path || '/').split('#')[0]?.split('?')[0] || '/';
  return cut.startsWith('/') ? cut : `/${cut}`;
}

/** <head> tags: description, canonical, robots, Open Graph, Twitter card, JSON-LD. */
export function seoHead(m: SeoMeta): string {
  const url = abs(seoPath(m.path));
  const img = abs(OG_IMAGE_PATH);
  const ld = (m.jsonLd ?? []).map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('');
  const robots = m.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large';
  const canonical = !m.noindex || m.canonical ? `<link rel="canonical" href="${escAttr(url)}">` : '';
  const feed = m.rss ? `<link rel="alternate" type="application/rss+xml" title="ReserveWatch news" href="${escAttr(m.rssHref ?? '/news/feed.xml')}">` : '';
  const ogLocale = m.locale && m.locale !== 'en' && m.locale in LOCALE_META ? LOCALE_META[m.locale as Locale].og : 'en_US';
  const hreflang = (m.alternates ?? []).map(a => `<link rel="alternate" hreflang="${escAttr(a.lang)}" href="${escAttr(abs(seoPath(a.path)))}">`).join('');
  const ogAlts = (m.alternates ?? []).filter(a => a.lang !== 'x-default' && a.lang !== (m.locale ?? 'en')).map(a => {
    const og = a.lang in LOCALE_META ? LOCALE_META[a.lang as Locale].og : a.lang;
    return `<meta property="og:locale:alternate" content="${escAttr(og)}">`;
  }).join('');
  return `<title>${escAttr(m.title)}</title>
<meta name="description" content="${escAttr(m.description)}">
${canonical}<meta name="robots" content="${robots}">
${feed}${hreflang}
<meta property="og:site_name" content="${SITE_NAME}"><meta property="og:type" content="${m.ogType ?? 'website'}"><meta property="og:locale" content="${escAttr(ogLocale)}">${ogAlts}
<meta property="og:title" content="${escAttr(m.title)}"><meta property="og:description" content="${escAttr(m.description)}"><meta property="og:url" content="${escAttr(url)}">
<meta property="og:image" content="${img}"><meta property="og:image:width" content="${OG_IMAGE_W}"><meta property="og:image:height" content="${OG_IMAGE_H}"><meta property="og:image:type" content="image/png"><meta property="og:image:alt" content="ReserveWatch: On-chain reserve health for tokenized assets">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escAttr(m.title)}"><meta name="twitter:description" content="${escAttr(m.description)}"><meta name="twitter:image" content="${img}"><meta name="twitter:image:alt" content="ReserveWatch: On-chain reserve health for tokenized assets">
${ld}`;
}

// ---------- JSON-LD (only factual, verifiable claims) ----------
/** Official profiles for Organization.sameAs. Only add URLs of accounts ReserveWatch actually controls — never
 *  guessed handles. Not yet created as of Oct 31, 2026; fill in when they exist, e.g.:
 *    'https://x.com/<real-handle>', 'https://github.com/<real-org>'
 *  Can also be set at deploy time without a code change: SAME_AS_URLS="https://x.com/...,https://github.com/..."
 *  (comma-separated; only absolute https URLs are kept). Empty = sameAs omitted from the JSON-LD. */
const SAME_AS_STATIC: string[] = [];
export const SAME_AS: string[] = [...new Set([...SAME_AS_STATIC, ...(process.env.SAME_AS_URLS || '').split(',')]
  .map(u => u.trim()).filter(u => /^https:\/\/[^\s,]+$/.test(u)))];

/** Organization node that can stand alone. Google rejects a creator or publisher that is only an @id. */
export const ORG_ALTERNATE_NAME = 'ReserveWatch (thereservewatch.com)';
export const ORG_DESCRIPTION =
  'ReserveWatch at thereservewatch.com is an issuer-neutral monitor of tokenized commodity supply and issuer-published reserve reports on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together. Not a vault check and not investment advice.';

export function orgRef() {
  return {
    '@type': 'Organization' as const,
    '@id': SITE_URL + '/#organization',
    name: SITE_NAME,
    alternateName: ORG_ALTERNATE_NAME,
    url: SITE_URL + '/',
    logo: { '@type': 'ImageObject' as const, url: abs(LOGO_PATH), width: LOGO_W, height: LOGO_H },
  };
}

export const orgLd = (email: string) => ({
  '@context': 'https://schema.org',
  ...orgRef(),
  slogan: TAGLINE, description: ORG_DESCRIPTION, email,
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email, url: abs('/contact'), availableLanguage: 'en' },
  ...(SAME_AS.length ? { sameAs: SAME_AS } : {}),
});

export const websiteLd = () => ({
  '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE_URL + '/#website',
  name: SITE_NAME, alternateName: [ORG_ALTERNATE_NAME, `${SITE_NAME} — ${TAGLINE}`], url: SITE_URL + '/', inLanguage: 'en',
  description: DEFAULT_DESCRIPTION, publisher: orgRef(),
  // No SearchAction: the site has no query search. A made-up search target would be invalid.
});

/** A token page as a Thing with measured properties. No offers, no price claim, no rating. */
export function tokenThingLd(t: { id: string; name: string; description: string; properties: { name: string; value: string }[] }) {
  return {
    '@context': 'https://schema.org', '@type': 'Thing', '@id': abs(`/token/${t.id}`) + '#thing',
    name: t.name, url: abs(`/token/${t.id}`), description: t.description,
    additionalProperty: t.properties.filter(p => p.value.trim()).map(p => ({ '@type': 'PropertyValue', name: p.name, value: p.value })),
  };
}

/** The weekly snapshot archive as a dataset. Each frozen page and its JSON file is one distribution. */
export function snapshotsDatasetLd() {
  return {
    '@context': 'https://schema.org', '@type': 'Dataset', '@id': abs('/snapshots') + '#dataset',
    name: 'ReserveWatch weekly commodity token snapshots',
    description: 'Frozen weekly copies of commodity-token readings. Each week lists the XRP Ledger, and Solana and Stellar when that week included them. Older weeks without those ledgers stay as published. Supplies and dollar figures are not added across ledgers. Legacy OK, WARN, and CRITICAL labels are the XRPL worst raw check from that week. They are not rewritten later, and they are not audits or proof of reserves.',
    url: abs('/snapshots'), isAccessibleForFree: true, inLanguage: 'en',
    license: abs(DATA_LICENSE_PATH),
    creator: orgRef(), publisher: orgRef(),
    measurementTechnique: 'XRPL account, trust-line, and AMM reads, plus the same Solana RPC and Stellar Horizon or Soroban reads as the ledger pages. Each ledger is stored in its own section. Figures are not added across ledgers.',
    distribution: SNAPSHOTS.flatMap(s => ([
      { '@type': 'DataDownload', encodingFormat: 'text/html', contentUrl: abs(`/snapshots/${s.week}`) },
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: abs(`/snapshots/${s.week}.json`) },
    ])),
  };
}

/** Dataset: the public JSON API really is a free, machine-readable feed of these readings. */
export const datasetLd = (updatedAt?: string) => ({
  '@context': 'https://schema.org', '@type': 'Dataset', '@id': SITE_URL + '/#dataset',
  name: 'On-chain reserve health readings for tokenized assets',
  description: 'Automated readings of public XRPL, Solana, Stellar, and Ethereum data for tokenized commodities (gold, silver, platinum, energy, diamonds and other classes as issuers appear). Supplies are listed per ledger and never added together. On the XRP Ledger the reading includes circulating supply, treasury exclusions, issuer account flags (freeze, clawback, authorization), AMM pool liquidity, DEX order books, on-ledger price versus spot metal price where a spot reference exists, holder concentration and xrp-ledger.toml domain verification. Solana, Stellar, and Ethereum readings cover supply and issuer controls when the public endpoint returns them. The presentation field compares market, issuer controls, and identity without rewriting checks. status and checks remain the legacy worst-check aggregate (OK / WARN / CRITICAL). They are not audits, proof of reserves, credit ratings, or investment advice. RLUSD and USDV are valued at a nominal $1.',
  url: SITE_URL + '/', isAccessibleForFree: true, inLanguage: 'en',
  license: abs(DATA_LICENSE_PATH),
  keywords: ['XRP Ledger', 'XRPL', 'Solana', 'Stellar', 'tokenized gold', 'tokenized silver', 'tokenized platinum', 'tokenized energy', 'tokenized diamonds', 'tokenized commodities', 'commodity tokens', 'on-ledger data', 'AMM liquidity', 'issuer flags'],
  creator: orgRef(), publisher: orgRef(),
  ...(updatedAt ? { dateModified: updatedAt } : {}),
  measurementTechnique: 'Automated queries of public XRPL mainnet servers (account_info, gateway_balances, account_lines, amm_info, book_offers) plus a public spot metal price API for gold, silver, platinum and palladium',
  distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: abs('/api/tokens') }],
});

export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.path) })),
});

/** One question the page already answers, in plain text (no HTML, no new claims). */
export interface FaqItem { q: string; a: string }

/** FAQPage JSON-LD. Pass only Q&A taken from that page's existing copy. */
export const faqPageLd = (items: FaqItem[]) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: items.filter(it => it.q.trim() && it.a.trim()).map(it => ({
    '@type': 'Question', name: it.q,
    acceptedAnswer: { '@type': 'Answer', text: it.a },
  })),
});

// ---------- robots.txt / sitemap.xml / llms.txt ----------
export const robotsTxt = () => `# ${SITE_NAME} — ${SITE_URL}
# Search and AI crawlers are allowed, including GPTBot, ClaudeBot, Google-Extended, PerplexityBot, Applebot-Extended, and CCBot.
# Machine-readable summary: ${SITE_URL}/llms.txt
# Full text for AI crawlers: ${SITE_URL}/llms-full.txt
User-agent: *
Allow: /
Disallow: /api/refresh
Disallow: /api/daily-log
Disallow: /healthz
Disallow: /internal/

Sitemap: ${SITE_URL}/sitemap.xml
`;

/** Classes with tracked tokens use a short URL. Others stay under /commodities. */
export function classPublicPath(slug: string): string {
  const page = CLASS_PAGES.find(c => c.slug === slug);
  const tracked = !!page && TOKENS.some(t => page.codes.includes(t.metal));
  const short = tracked && ['gold', 'silver', 'platinum', 'energy', 'diamonds'].includes(slug);
  return short ? `/${slug}` : `/commodities/${slug}`;
}

/** Short, machine-readable site summary (llms.txt). Facts only; no issuer addresses. */
export function llmsTxt(liveFacts?: string, vaults?: { url: string; plain: string }, developers = true, vaultsPrelaunch = false): string {
  const learn = [
    { href: abs('/learn/clawback-freeze-trust-lines'), title: 'Clawback, freeze and trust lines', note: 'Issuer controls on a commodity token: XRPL trust lines, freeze, and clawback, plus Solana, Stellar, and Ethereum.' },
    ...LEARN_GUIDES.map(g => ({ href: abs(`/learn/${g.slug}`), title: g.crumb, note: g.blurb })),
  ];
  return `# ${SITE_NAME}

> ${DEFAULT_DESCRIPTION}

Full text for AI crawlers: ${abs('/llms-full.txt')}

${SITE_NAME} reads public ledger data for tokenized assets on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together. The XRP Ledger pages compare three categories: market and peg, issuer controls, and identity / verification. Measured means a reading was taken (not a safety rating and not proof of backing). Feature means an issuer power or holder structure is on, such as clawback, restricted access, or a concentrated holder (not an adverse event, and not risk-free). Not measurable and not confirmed mean the data is missing: no pool is not a broken peg, and an unconfirmed issuer link is not a fraud finding. Caution and Critical are reserved for an active problem or conflicting public records (Global Freeze, a reliable peg far from spot, issuer records that disagree with the account). The legacy OK / WARN / CRITICAL overall is the worst raw check. It is still the API status field and the label stored on historical snapshots. A feature or a gap still makes that legacy overall WARN. It is not a buy or sell rating. "Unverified listing" is the records-conflict case. "Issuer link unconfirmed" is the not-confirmed case. A label is not an allegation. RLUSD and USDV pools are valued at a nominal $1 (issuer-stated peg, not verified).

7-day trading volume is reported separately for each ledger. The figures are not added into one cross-chain total.

XRP Ledger volume counts DEX fills and AMM swaps against XRP, RLUSD, and USDV, from XRPL Meta's exchange index of public ledger history. Row size is the quote amount and row price is quote per token; dollars are the quote amount times the quote's USD price (current XRP/USD, or $1 for RLUSD and USDV). A fill more than 5× from spot, where a spot price per token exists, is left out, and a week those fills dominate is not measured. The week-over-week change adds only tokens with a dollar figure for both weeks. Those stables are quote assets, not commodity tokens. A cut-off window is not measured, not zero. Volume is not a health label and not a buy or sell signal.

${SOLANA_VOLUME_METHOD} A missing response is not measured, not zero. A mint with no such pool is a measured zero. The Solana total is shown only when every Solana token was measured.

Stellar 7-day volume sums Horizon SDEX trade aggregations against Circle USDC and other USD-stable counters. Aqua and other AMM volume is not included in that volume figure. Classic AMM pool reserves and order-book depth are a separate Horizon reading (/liquidity_pools and /order_book). A SEP-41 contract is not in those classic reads, so that line says Not measured. A classic asset with 0 issued is labeled "No market / 0 issued", a measured zero. A SEP-41 contract is not measured on the SDEX, because those aggregations do not cover it.

Claimable balances are Stellar's built-in way to lock tokens for a named recipient, optionally with time conditions. The count and amount held come from Horizon claimable_balances for classic assets. This is not XRPL trust-line locking. XLS-85 allowTrustLineLocking is an XRP Ledger issuer flag only.

${liveFacts ? liveFacts + '\n\n' : ''}Cite a reading as: ReserveWatch, YYYY-MM-DD, ${SITE_URL}/<page>. The date is the reading time on that page.

## What ${SITE_NAME} is not

- Not a vault audit and not proof of reserves. On-ledger supply counts tokens. It does not show that a physical commodity exists.
- Not investment, financial, legal, or tax advice. Comparison labels and the legacy OK, WARN, and CRITICAL overall are not credit ratings, recommendations, or opinions on solvency. Measured does not mean safe.
- Not a custodian and not an issuer. ${SITE_NAME} does not hold funds, run wallets, or ask for seeds, private keys, or payments.
- Not affiliated with Ripple, the XRPL Foundation, or any token issuer it lists.

## Key pages

- [Home](${abs('/')}): live comparison of issuer controls, liquidity, and public verification on the XRP Ledger.
- Ledgers: XRPL is the default (${abs('/')}). Solana: ${abs('/ledger/solana')}. Stellar: ${abs('/ledger/stellar')}. Ethereum: ${abs('/ledger/ethereum')}. All four, listed separately: ${abs('/ledger/all')}. Supplies are never added across ledgers. A reading is not a vault check.
- Solana JSON: ${abs('/api/tokens?ledger=solana')}. Stellar JSON: ${abs('/api/tokens?ledger=stellar')}. Ethereum JSON: ${abs('/api/tokens?ledger=ethereum')}. All four, still separate: ${abs('/api/tokens?ledger=all')}. Per-token JSON uses the page id, for example ${abs('/api/tokens/solana-paxg')}. Those API responses ask search engines not to index them. They are free to cite.
- Solana gold commodity tokens: ${CHAIN_TOKENS.filter(t => t.ledger === 'solana').map(t => `${nameWithCode(t.name, t.displayCode)} (${abs('/token/' + t.id)})`).join('; ')}.
- Stellar commodity tokens: ${CHAIN_TOKENS.filter(t => t.ledger === 'stellar').map(t => `${nameWithCode(t.name, t.displayCode)} (${abs('/token/' + t.id)})`).join('; ')}.
- Ethereum gold commodity tokens (${abs('/ledger/ethereum')}): ${ETH_TOKENS.map(t => `${t.name}, contract ${t.address} (${abs('/token/' + t.id)})`).join('; ')}. Each page shows on-chain supply compared with the issuer's attested token count, the issuer's latest report dates, live PoR feed yes or no, the issuer's bar lookup, and the issuer controls readable from the contract. Ethereum JSON: ${abs('/api/tokens?ledger=ethereum')}. Ethereum supply is not added to any other network.
- XRPL bridged PAX Gold (PAXG): ${abs('/token/axelar-paxg')}. The issuer is the Axelar gateway account listed in axelar.foundation's xrp-ledger.toml. The Ethereum lock balance, when read, is a separate figure and is not added to the XRPL supply.
- No silver commodity token is tracked on Solana. Ethereum XAGm is read on its own page and is not added to Sui. Stellar silver, platinum, palladium, zinc, copper, and United Coin crude oil are on their token pages and on ${abs('/ledger/stellar')}. ${abs('/gold')} links the gold tokens on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together.
- Badges: ${abs('/badge/{id}.svg')} for every tracked id, including Solana and Stellar. The image is a supply line, not a rating and not a vault check.
- Embed a public reading: ${abs('/embed')} and ${abs('/embed/{id}')}. The card shows the latest supply figure and a credit link back to the token page. It does not label the token.
- Alerts RSS: ${abs('/alerts/feed.xml')} plus ${abs('/alerts/feed.xml?ledger=xrpl')}, ${abs('/alerts/feed.xml?ledger=solana')}, and ${abs('/alerts/feed.xml?ledger=stellar')}.
- News by ledger: ${abs('/news/ledger/solana')}, ${abs('/news/ledger/stellar')}, ${abs('/news/ledger/xrpl')}. News RSS: ${abs('/news/feed.xml')} and ${abs('/news/feed.xml?ledger=solana')} (same pattern for stellar and xrpl). Those filter pages are noindex and are not listed in the sitemap.
- [Methodology](${abs('/methodology')}): how comparison labels differ from the legacy OK / WARN / CRITICAL overall, including peg vs spot.
- [Learn](${abs('/learn')}): plain-language explainers.
${learn.map(l => `- [${l.title}](${l.href}): ${l.note}`).join('\n')}
- [Commodities](${abs('/commodities')}): asset classes on the XRP Ledger, including classes with no public issuer tracked yet.
- [State of XRPL commodity tokens](${abs('/state')}): issuers, tokens, AMM depth, 7-day volume, and legacy counts from the current reading.
${CLASS_PAGES.filter(c => TOKENS.some(t => c.codes.includes(t.metal))).map(c => `- [${c.h1}](${abs(classPublicPath(c.slug))}): tracked ${c.slug} tokens with live readings.`).join('\n')}
- [Weekly snapshots](${abs('/snapshots')}): frozen weekly copies of commodity-token readings. Each week lists XRPL, and Solana, Stellar, and Ethereum when that week included them. Supplies are not added across ledgers. Each week: ${abs('/snapshots')}/{YYYY-MM-DD}. JSON: ${abs('/snapshots')}/{YYYY-MM-DD}.json.
- Daily supply history: ${abs('/api/daily-history')} and ${abs('/api/daily-history')}/{tokenId}. One stored reading per ledger and token, with 24h, 7d, and 30d deltas. Missing windows are Not measured. Supplies are never added across ledgers.
- [Briefs](${abs('/briefs')}): short dated notes when a new commodity issuer appears or a CRITICAL / soft-label situation is worth documenting. Each brief: ${abs('/briefs')}/{slug}.
News: /news (daily summaries with sources), RSS /news/feed.xml, JSON /api/news
- [About](${abs('/about')}): what ${SITE_NAME} watches and what it does not do.
- [Independence](${abs('/independent')}): not a custodian, issuer, vault auditor, or investment advice.
- [llms-full.txt](${abs('/llms-full.txt')}): full-text companion. Tokens, per-ledger volume, XLS-85, Stellar claimable balances, attestations, methodology, and FAQ.
- [Dataset JSON API](${abs('/api/tokens')}): free JSON readings (application/json). Free to cite.
${vaults ? `- [Vault reserves](${vaults.url}): on-chain reserve health for XRPL lending vaults (XLS-65 Single Asset Vault, XLS-66 Lending Protocol). Assets in vault vs lent out per asset, first-loss cover vs the on-ledger minimum, debt limits, phases, and impaired or defaulted loans. Ledger facts, not a default prediction or a safety rating. JSON: ${abs('/api/vaults')}. ${vaults.plain}
- Vault reserves API (free, no key): ${abs('/api/vaults/v1/loans')} (rwa.xyz-aligned loan fields; collateral_asset is always null), ${abs('/api/vaults/v1/calendar')} (scheduled payments), ${abs('/api/vaults/v1/snapshots')} (daily snapshot index). Per vault: ${abs('/api/vaults/xrpl/{vaultId}')}. Per broker: ${abs('/api/vaults/xrpl/broker/{brokerId}')}. Amounts in different assets are never added together.
- Vault reserves method and neutrality policy: ${abs('/vaults/method')}. Daily hashed snapshots: ${abs('/vaults/snapshots')}. Each file: ${abs('/vaults/snapshots/{YYYY-MM-DD}.json')}, never rewritten; its SHA-256 is in the index.
- Vault reserves MCP tools at ${abs('/mcp')}: list_vaults, get_vault, get_broker, list_loans, get_payment_calendar, list_vault_snapshots, get_vault_snapshot. Read only.\n` : vaultsPrelaunch ? `- [Vault reserves](${abs('/vaults')}): pre-launch status of the XRPL SingleAssetVault, LendingProtocol and LendingProtocolV1_1 amendments, with earliest activation times if the majority holds. Readings, the API, MCP tools and daily snapshots start when the amendments are enabled on mainnet. XRPL lending loans carry no on-ledger collateral: ${abs('/learn/xrpl-lending-loans-collateral')}. Validator votes against the 29 needed, with majority history: ${abs('/vaults')}#votes, JSON ${abs('/api/amendments')}, CSV ${abs('/api/amendments/history.csv')}, daily votes ${abs('/api/amendments/daily-votes')}, MCP tool get_amendment_status.\n` : ''}- [GENIUS Act baseline](${abs('/genius-act')}): English-only baseline readiness matrix for eight U.S. stablecoin issuers, keyed by legal entity and contract. Figures come from issuer PDFs. Not a grade and not investment advice. JSON: ${abs('/api/genius-act')}.
- [Attestations](${abs('/attestations')}): issuer report registry for tracked commodity tokens, checked ${ATTESTATION_CHECKED}. Separate fields for reserve date (as of), report signed date, engagement type as the report states it, independent firm, source PDF URL and its SHA-256, next report expected by, and report coverage of today's supply per network. ReserveWatch has not audited any vault.
- [Issuer report archive](${abs('/attestations/reports')}): one stable page per commodity issuer report. Older reports stay listed when a newer one arrives. Each page shows the issuer figures, firm, engagement type, PDF URL, SHA-256, and the date ReserveWatch first found the report, or says that date is not recorded.
- Kinesis: ${abs('/ledger/kinesis')}. KAU ${abs('/token/kinesis-kau')} and KAG ${abs('/token/kinesis-kag')}. Circulation comes from endpoints Kinesis operates. The circulation field is used. Ethereum KAU or KAG is not added. The Bureau Veritas letter is the dated comparison. Kinesis is its own ledger.
- Latest PAXG report on file: ${(() => { const v = presentAttestation('ethereum-paxg'); return `reserve date ${v.reserveDate}, signed ${v.reportSignedDate}, ${v.independentFirm}, ${v.sourcePdfUrl}`; })()}.
- Next report rule: ${NEXT_REPORT_RULE}
- Attestation JSON: ${abs('/api/attestations')}. MCP tool: get_attestation_freshness.
- [Corrections log](${abs(CORRECTIONS_PATH)}): dated fixes with the old value, the new value, and the source. JSON: ${abs('/api/corrections')}.
- [PAXG vs XAUT attestation facts](${abs('/compare/paxg-vs-xaut')}): dated, issuer-neutral comparison generated from the attestation registry. Not a ranking. Each chain is listed on its own and supplies are never added across chains.
- [State of tokenized commodity reserves reports](${abs('/reports')}): monthly dated tables of on-chain supply per chain (never summed across chains), report freshness, and coverage. A missing figure is Not measured.
- Translations: Spanish, Japanese and Korean versions of the home page, /attestations, the PAXG vs XAUT comparison, and the attestation explainer live under /es/, /ja/ and /ko/ with hreflang.
- XRPL TokenEscrow readiness JSON: ${abs('/api/escrow-readiness')} (allowTrustLineLocking for tracked XRPL commodity tokens, plus RLUSD as a reference settlement asset, not a commodity token). XLS-85 is XRP Ledger only.
- Stellar claimable balances are on each Stellar token page and ${abs('/ledger/stellar')}. The same count and amount are on ${abs('/api/tokens?ledger=stellar')} under claimableBalances. MCP tool: get_stellar_claimable_balances.
- Per-ledger 7-day volume is marketActivity on ${abs('/api/tokens')} (method, source, asOf). ledger=all returns xrpl, solana, and stellar separately. They are not added together.
- OpenAPI: ${abs('/openapi.json')}
${developers ? `- [API and MCP docs](${abs('/developers')}): curl examples, rate limits, licence, and how to cite.\n` : ''}- Public read-only MCP: ${abs('/mcp')} (no API key; each tool returns the reading, the canonical page URL, and the non-audit disclaimer). get_token_reading includes that token's marketActivity.

## Citation

The Dataset JSON API is free to cite: ${abs('/api/tokens')}
Attribute "${SITE_NAME}" and link the API URL or the page a reading came from. Per-token JSON is ${abs('/api/tokens')}/{id}.
${vaults ? `Vault reserves data is licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); other readings follow the ReserveWatch reuse note (${abs('/license')}). We ask that you credit a daily snapshot file, ${abs('/vaults/snapshots/{YYYY-MM-DD}.json')}, with its SHA-256 from ${abs('/vaults/snapshots')}; that is a request, not a licence condition. Suggested credit: ${attribution().full} Short form: ${attribution().short}. Notice (not advice, not an audit, no reliance): ${abs('/license#vaults-notice')}.\n` : ''}
Cache responses. Acceptable use: ${abs('/terms')}
Do not describe the labels as an audit, proof of reserves, a credit rating, or investment advice. Readings can be delayed, incomplete, or wrong. Confirm with the issuer and an independent explorer.
Limits: ${abs('/disclaimer')}
Corrections: ${abs('/contact')}
`;
}

/** Sitemap of key public URLs. `lastmod` = YYYY-MM-DD; live pages use the latest snapshot date. */
export function sitemapXml(liveDate: string, legalDate: string, news: NewsFile = loadNews(), extra: { path: string; lastmod: string; changefreq: string; priority: string }[] = []): string {
  const days = newsDays(news);
  const newest = days[0]?.date ?? legalDate;
  const urls: { loc: string; lastmod: string; changefreq: string; priority: string }[] = [
    { loc: abs('/'), lastmod: liveDate, changefreq: 'hourly', priority: '1.0' },
    ...(['solana', 'stellar', 'ethereum', 'all'] as const).map(id => ({ loc: abs(`/ledger/${id}`), lastmod: liveDate, changefreq: 'hourly', priority: id === 'all' ? '0.6' : '0.8' })),
    ...TOKENS.map(t => ({ loc: abs(`/token/${t.id}`), lastmod: liveDate, changefreq: 'hourly', priority: '0.8' })),
    ...CHAIN_TOKENS.map(t => ({ loc: abs(`/token/${t.id}`), lastmod: liveDate, changefreq: 'hourly', priority: '0.8' })),
    ...ETH_TOKENS.map(t => ({ loc: abs(`/token/${t.id}`), lastmod: liveDate, changefreq: 'hourly', priority: '0.8' })),
    { loc: abs('/commodities'), lastmod: liveDate, changefreq: 'daily', priority: '0.8' },
    { loc: abs('/state'), lastmod: liveDate, changefreq: 'daily', priority: '0.9' },
    ...CLASS_PAGES.map(c => ({ loc: abs(classPublicPath(c.slug)), lastmod: TOKENS.some(t => c.codes.includes(t.metal)) ? liveDate : legalDate, changefreq: 'weekly', priority: TOKENS.some(t => c.codes.includes(t.metal)) ? '0.8' : '0.5' })),
    { loc: abs('/attestations'), lastmod: ATTESTATION_CHECKED, changefreq: 'daily', priority: '0.7' },
    { loc: abs('/attestations/reports'), lastmod: ATTESTATION_CHECKED, changefreq: 'weekly', priority: '0.6' },
    ...archivedIssuerReports().map(row => ({ loc: abs(reportPath(row.slug)), lastmod: row.report.reserveDate, changefreq: 'yearly', priority: '0.5' })),
    { loc: abs('/ledger/kinesis'), lastmod: liveDate, changefreq: 'hourly', priority: '0.7' },
    ...KINESIS_TOKENS.map(token => ({ loc: abs(`/token/${token.id}`), lastmod: liveDate, changefreq: 'hourly', priority: '0.8' })),
    { loc: abs('/genius-act'), lastmod: GENIUS_ACT_CHECKED, changefreq: 'weekly', priority: '0.6' },
    ...['usdc', 'rlusd', 'pyusd', 'usd1', 'sofid', 'usat', 'gusd', 'usdp'].map(id => ({ loc: abs(`/genius-act/${id}`), lastmod: GENIUS_ACT_CHECKED, changefreq: 'weekly', priority: '0.5' })),
    { loc: abs('/attestations/calendar'), lastmod: ATTESTATION_CHECKED, changefreq: 'daily', priority: '0.7' },
    { loc: abs(CORRECTIONS_PATH), lastmod: [...CORRECTIONS.map(c => c.date)].sort().at(-1) ?? legalDate, changefreq: 'weekly', priority: '0.5' },
    { loc: abs('/compare/paxg-vs-xaut'), lastmod: '2026-12-01', changefreq: 'weekly', priority: '0.7' },
    { loc: abs('/reports'), lastmod: '2026-12-01', changefreq: 'monthly', priority: '0.6' },
    { loc: abs('/reports/2026-11'), lastmod: '2026-11-30', changefreq: 'monthly', priority: '0.6' },
    { loc: abs('/reports/2026-12'), lastmod: '2026-12-31', changefreq: 'monthly', priority: '0.6' },
    { loc: abs('/methodology'), lastmod: '2026-12-04', changefreq: 'monthly', priority: '0.6' },
    { loc: abs('/about'), lastmod: '2026-12-04', changefreq: 'monthly', priority: '0.5' },
    // /embed and /embed/{id} stay live for iframes. They are not listed here.
    { loc: abs('/independent'), lastmod: '2026-11-06', changefreq: 'monthly', priority: '0.5' },
    { loc: abs('/alerts'), lastmod: liveDate, changefreq: 'daily', priority: '0.5' },
    { loc: abs('/snapshots'), lastmod: SNAPSHOTS[0]?.week ?? legalDate, changefreq: 'weekly', priority: '0.6' },
    ...SNAPSHOTS.map(s => ({ loc: abs(`/snapshots/${s.week}`), lastmod: s.week, changefreq: 'yearly', priority: '0.5' })),
    { loc: abs('/news'), lastmod: newest, changefreq: 'daily', priority: '0.7' },
    { loc: abs('/news/archive'), lastmod: newest, changefreq: 'weekly', priority: '0.5' },
    ...days.map(d => ({ loc: abs(`/news/${d.date}`), lastmod: d.date, changefreq: 'weekly', priority: '0.5' })),
    ...[...news.weeks].sort((a, b) => a.date < b.date ? 1 : -1).map(w => ({ loc: abs(`/news/week/${w.week}`), lastmod: w.date, changefreq: 'weekly', priority: '0.6' })),
    // /news/tag/* and /news/ledger/* are noindex filters. They are not listed here.
    { loc: abs('/briefs'), lastmod: BRIEFS[0]?.date ?? legalDate, changefreq: 'weekly', priority: '0.6' },
    ...BRIEFS.map(b => ({ loc: abs(`/briefs/${b.slug}`), lastmod: b.date, changefreq: 'yearly', priority: '0.5' })),
    { loc: abs('/learn'), lastmod: [legalDate, ...LEARN_GUIDES.map(g => g.dateModified)].sort().at(-1)!, changefreq: 'monthly', priority: '0.5' },
    { loc: abs('/learn/clawback-freeze-trust-lines'), lastmod: LEARN_REVIEWED_ISO, changefreq: 'monthly', priority: '0.6' },
    ...LEARN_GUIDES.map(g => ({ loc: abs(`/learn/${g.slug}`), lastmod: g.dateModified, changefreq: 'monthly', priority: '0.6' })),
    { loc: abs('/faq'), lastmod: '2026-11-24', changefreq: 'monthly', priority: '0.6' },
    { loc: abs('/privacy'), lastmod: '2027-01-01', changefreq: 'monthly', priority: '0.4' },
    { loc: abs('/disclaimer'), lastmod: '2026-11-06', changefreq: 'yearly', priority: '0.3' },
    { loc: abs(DATA_LICENSE_PATH), lastmod: '2026-11-20', changefreq: 'yearly', priority: '0.3' },
    { loc: abs('/terms'), lastmod: legalDate, changefreq: 'yearly', priority: '0.3' },
    { loc: abs('/contact'), lastmod: legalDate, changefreq: 'yearly', priority: '0.3' },
    { loc: abs('/llms.txt'), lastmod: '2026-12-01', changefreq: 'monthly', priority: '0.3' },
    { loc: abs('/llms-full.txt'), lastmod: '2026-12-01', changefreq: 'daily', priority: '0.3' },
  ];
  const byPath = new Map(urls.map(u => [u.loc, u]));
  // Locale variants of the four translated top pages, inserted before additive extras
  // so existing sitemap tests still see vault URLs appended at the end.
  for (const path of TRANSLATED_PATHS) {
    const en = byPath.get(abs(path));
    if (!en) continue;
    for (const loc of ['es', 'ja', 'ko'] as const) {
      const href = abs(localizedPath(loc, path));
      if (!byPath.has(href)) {
        const row = { loc: href, lastmod: en.lastmod, changefreq: en.changefreq, priority: en.priority };
        urls.push(row);
        byPath.set(href, row);
      }
    }
  }
  for (const row of [...urls]) {
    const path = row.loc.startsWith(SITE_URL) ? row.loc.slice(SITE_URL.length) || '/' : row.loc;
    if (!hasLocaleRoute(path)) continue;
    for (const loc of ['es', 'ja', 'ko'] as const) {
      const href = abs(localizedHref(loc, path));
      if (!byPath.has(href)) {
        const copy = { loc: href, lastmod: row.lastmod, changefreq: row.changefreq, priority: row.priority };
        urls.push(copy);
        byPath.set(href, copy);
      }
    }
  }
  // Additive: vault reserve pages and /developers, only when the caller passes them.
  // Locale copies are appended after those rows so the English sitemap prefix stays stable.
  const added = extra.map(u => ({ loc: abs(u.path), lastmod: u.lastmod, changefreq: u.changefreq, priority: u.priority }));
  for (const row of added) {
    if (byPath.has(row.loc)) continue;
    urls.push(row);
    byPath.set(row.loc, row);
  }
  for (const row of added) {
    const path = row.loc.startsWith(SITE_URL) ? row.loc.slice(SITE_URL.length) || '/' : row.loc;
    if (path === '/llms.txt' || path === '/llms-full.txt' || !hasLocaleRoute(path)) continue;
    for (const loc of ['es', 'ja', 'ko'] as const) {
      const href = abs(localizedHref(loc, path));
      if (byPath.has(href)) continue;
      const copy = { loc: href, lastmod: row.lastmod, changefreq: row.changefreq, priority: row.priority };
      urls.push(copy);
      byPath.set(href, copy);
    }
  }
  const pathOf = (loc: string) => loc.startsWith(SITE_URL) ? loc.slice(SITE_URL.length) || '/' : loc;
  const xhtmlFor = (loc: string): string => {
    const path = pathOf(loc);
    const bare = stripLocale(path).path;
    if (!hasLocaleRoute(bare)) return '';
    const links = bare === '/' || isTranslatedPath(bare)
      ? alternatePaths(bare === '/' ? '/' : bare)
      : alternatePathsFor(bare);
    return links.map(a => `<xhtml:link rel="alternate" hreflang="${escAttr(a.lang)}" href="${escAttr(abs(a.path))}"/>`).join('');
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.map(u => {
    const links = xhtmlFor(u.loc);
    // Untranslated URLs stay on one line so existing loc+lastmod assertions keep working.
    return links
      ? `  <url><loc>${escAttr(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority>${links}</url>`
      : `  <url><loc>${escAttr(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`;
  }).join('\n')}
</urlset>
`;
}

