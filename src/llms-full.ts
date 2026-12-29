// Full-text companion to llms.txt. Built from the same registries, readings, and page
// copy the site renders. Ledger volumes stay separate: this module never adds them.
import { TOKENS } from './config/tokens.js';
import { CLASS_PAGES } from './content/commodities.js';
import { BRIEFS } from './content/briefs.js';
import { SNAPSHOTS } from './content/snapshots.js';
import { snapshotArchiveClause } from './snapshot-build.js';
import { newsDays, loadNews } from './content/news.js';
import { presentAttestations, ATTESTATION_CHECKED, ATTESTATION_DISCLAIMER, COVERAGE_RULE, NEXT_REPORT_RULE, PUBLIC_RECORD_DISCLAIMER } from './content/attestations.js';
import { endSentence } from './content/attestation-fields.js';
import { CORRECTIONS_PATH, correctionsNewestFirst } from './content/corrections.js';
import { ETH_TOKENS, type EthReading } from './ledgers/ethereum.js';
import { ethereumLlmsLines } from './ethereum-pages.js';
import { commodityEscrowRows, lockingText, rlusdEscrowRow } from './escrow.js';
import { CHAIN_TOKENS, nameWithCode } from './ledgers/registry.js';
import { placeholderChainReading, presentFromChain } from './ledgers/present.js';
import { claimableFor, solanaActivity, solanaLedgerActivity, stellarActivity, stellarLedgerActivity } from './ledgers/market-cache.js';
import { SOLANA_VOLUME_METHOD, STELLAR_VOLUME_METHOD, type LedgerMarketActivity } from './ledgers/markets.js';
import type { ChainReading } from './ledgers/read.js';
import type { TokenReport } from './monitor.js';
import { openApiDocument } from './openapi.js';
import { itemsOf, presentFromReport, type PresentItem, type PresentTone } from './presentation.js';
import { abs, classPublicPath, DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL } from './seo.js';
import { VOLUME_METHOD, type IndustryActivity } from './volume.js';

export interface LlmsPage {
  title: string;
  path: string;
  html: string;
}

export interface LlmsFullInput {
  updatedAt: string | null;
  xrplTokens: TokenReport[];
  chainReadings: ChainReading[];
  rlusdLock: { value: boolean | null; error?: string } | null;
  xrplMarket: IndustryActivity | null;
  /** When omitted, the Solana and Stellar totals are the same cache the ledger pages read. */
  solanaLedger?: LedgerMarketActivity;
  stellarLedger?: LedgerMarketActivity;
  pages: LlmsPage[];
  /** True only in mainnet mode: list the Vault reserves API and MCP tools. */
  vaultsPublic?: boolean;
  /** Ethereum PAXG and XAUT readings. Missing means Not measured. */
  ethReadings?: EthReading[];
}

const KICKER: Record<PresentTone, string> = {
  measured: 'Measured', feature: 'Feature', gap: 'Gap', warn: 'Caution', critical: 'Critical',
};

function chipKicker(it: PresentItem): string {
  return it.kicker ?? (it.tone === 'gap' ? (it.gapKind === 'not-confirmed' ? 'Not confirmed' : 'Not measurable') : KICKER[it.tone]);
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

/** Page HTML to plain text. Links keep their URL. Tags and scripts are dropped. */
export function htmlToPlain(html: string): string {
  let s = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  s = s.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, text: string) => {
    const label = decodeEntities(text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    const url = href.startsWith('http') || href.startsWith('mailto:') ? href : href.startsWith('/') ? abs(href) : href;
    if (!label || label === href || label === url) return url;
    return `${label} (${url})`;
  });
  s = s
    .replace(/<h1[^>]*>/gi, '\n# ')
    .replace(/<h2[^>]*>/gi, '\n## ')
    .replace(/<h3[^>]*>/gi, '\n### ')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|li|tr|section|ul|ol|table)>/gi, '\n');
  s = decodeEntities(s.replace(/<[^>]+>/g, ''));
  return s.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

/** A missing dollar figure is Not measured. A real zero is Measured zero. Never "$0". */
export function dollarReading(measured: boolean, amount: number | null | undefined, label = ''): string {
  if (label.startsWith('Partial:')) return label;
  if (!measured || amount == null || !Number.isFinite(amount)) return 'Not measured';
  if (label === 'No market / 0 issued') return 'No market / 0 issued. This is a measured zero, not a missing read.';
  if (amount === 0 || label === 'Measured zero') return 'Measured zero';
  const text = amount >= 100
    ? '$' + Math.round(amount).toLocaleString('en-US')
    : '$' + amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (text === '$0' || text === '$0.00') return 'Measured zero';
  return text;
}

function supplyReading(amount: number | null | undefined, code: string, stellarZero: boolean): string {
  if (stellarZero && amount === 0) return `0 issued ${code} on Stellar`;
  if (amount == null || !Number.isFinite(amount)) return 'Not measured';
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${code} circulating`;
}

function statusReading(items: PresentItem[]): string {
  if (!items.length) return 'Not measured';
  return items.map(it => `${chipKicker(it)}: ${it.label}`).join('; ');
}

function xrplTokenVolume(t: TokenReport | undefined): string {
  const activity = t?.activity;
  const measured = !!(activity && activity.measured && activity.usdPriced && activity.recent.complete && activity.recent.usdVolume != null);
  return dollarReading(measured, measured ? activity!.recent.usdVolume : null);
}

function ledgerVolumeLine(m: { measured: boolean; usdTotal: number | null; label: string; tokensUnknown?: number } | null | undefined): string {
  if (!m) return 'Not measured';
  const figure = dollarReading(m.measured && m.usdTotal != null, m.usdTotal, m.label);
  const unknown = m.tokensUnknown ? ` ${m.tokensUnknown} not measured, left out of this figure.` : '';
  return figure === 'Not measured' || figure.startsWith('Partial:') ? figure : `${figure}.${unknown}`.trim();
}

function tokenBlock(lines: string[]): string {
  return lines.filter(line => line.trim().length > 0).join('\n');
}

function xrplTokensText(rows: TokenReport[]): string {
  return TOKENS.map(def => {
    const live = rows.find(row => row.id === def.id);
    const view = live ? presentFromReport(live) : null;
    const labels = view ? statusReading(itemsOf(view)) : 'Not measured';
    const legacy = live ? `Legacy overall: ${live.status.toUpperCase()} (worst raw check, not a rating)` : 'Legacy overall: Not measured';
    return tokenBlock([
      `### ${def.name}`,
      `Id: ${def.id}`,
      'Ledger: XRPL',
      `Issuer account: ${def.issuer}`,
      `Currency: ${def.displayCode}`,
      def.label ? `Listing label: ${def.label}` : '',
      def.bridged ? 'Listing label: bridged' : '',
      `Supply: ${supplyReading(live?.supply.circulating ?? null, def.displayCode, false)}`,
      def.ethereumLock ? `Ethereum lock (separate reading, not added to the XRPL supply): ${live?.ethereumLock && live.ethereumLock.balance != null ? `${live.ethereumLock.balance} ${def.displayCode}` : 'Not measured'} at ${def.ethereumLock.holder}` : '',
      `7-day volume: ${xrplTokenVolume(live)}`,
      `Status: ${labels}`,
      legacy,
      `Page: ${abs('/token/' + def.id)}`,
    ]);
  }).join('\n\n');
}

function chainTokensText(readings: ChainReading[]): string {
  return CHAIN_TOKENS.map(def => {
    const live = readings.find(row => row.id === def.id) ?? placeholderChainReading(def);
    const activity = def.ledger === 'solana' ? solanaActivity(def.id) : stellarActivity(def.id);
    const view = presentFromChain(live, activity.measured ? '7-day volume measured.' : '7-day volume not measured.');
    const kind = def.kind === 'mint' ? 'Mint' : def.kind === 'sep41' ? 'Contract' : 'Asset code';
    const stellarZero = def.ledger === 'stellar' && live.supply === 0;
    return tokenBlock([
      `### ${nameWithCode(def.name, def.displayCode)}`,
      `Id: ${def.id}`,
      `Ledger: ${def.ledger === 'solana' ? 'Solana' : 'Stellar'}`,
      `${kind}: ${def.address}`,
      def.issuer ? `Issuer account: ${def.issuer}` : '',
      def.bridged ? 'Listing label: bridged' : '',
      `Supply: ${supplyReading(live.supply, def.displayCode, stellarZero)}`,
      `7-day volume: ${dollarReading(activity.measured, activity.volumeUsd, activity.label)}`,
      `Status: ${statusReading(itemsOf(view.presentation))}`,
      'Legacy overall: Not available on this ledger',
      `Page: ${abs('/token/' + def.id)}`,
    ]);
  }).join('\n\n');
}

function volumeSection(xrpl: IndustryActivity | null, solana: LedgerMarketActivity, stellar: LedgerMarketActivity): string {
  // Three ledger figures, printed separately. Do not add usdTotal values.
  return `## 7-day volume by ledger

XRPL, Solana, Stellar, and Ethereum are reported separately. Supplies are listed per ledger and are not added together. There is no combined cross-chain total.

### XRP Ledger
${ledgerVolumeLine(xrpl ? { measured: xrpl.usdTotal != null, usdTotal: xrpl.usdTotal, label: xrpl.usdTotal === 0 ? 'Measured zero' : '', tokensUnknown: xrpl.tokensUnknown } : null)}
${VOLUME_METHOD}

### Solana
${ledgerVolumeLine(solana)}
${solana.method || SOLANA_VOLUME_METHOD}
A Solana total is shown only when every Solana token was measured. A mint with no qualifying pool is a measured zero. A missing response is Not measured.

### Stellar
${ledgerVolumeLine(stellar)}
${stellar.method || STELLAR_VOLUME_METHOD}
A classic asset with 0 issued is labeled "No market / 0 issued", a measured zero. A SEP-41 contract is Not measured on the SDEX.`;
}

function escrowSection(rows: TokenReport[], rlusd: LlmsFullInput['rlusdLock']): string {
  const flags = rows.map(token => ({
    id: token.id,
    name: token.name,
    issuer: token.issuer,
    allowTrustLineLocking: typeof token.flags?.allowTrustLineLocking === 'boolean' ? token.flags.allowTrustLineLocking : null,
  }));
  const table = [...commodityEscrowRows(flags), rlusdEscrowRow(rlusd?.value ?? null, rlusd?.error || 'Not read this run')];
  const lines = table.map(row => {
    const flag = row.allowTrustLineLocking == null ? (row.readNote || 'Not read this run') : lockingText(row.allowTrustLineLocking);
    return `- ${row.name} (${row.id}): issuer account ${row.issuer}; trust line locking (XLS-85): ${flag}. ${row.note}`;
  });
  return `## XLS-85 escrow readiness (XRPL only)

Each row is the issuer account flag allowTrustLineLocking (XLS-85). Enabled means the flag is set. Not enabled means the flag was read and is off. This flag is an XRP Ledger issuer flag only. It is not Stellar claimable balances, and Solana has no such line here. RLUSD is a reference settlement asset, not a commodity token.

${lines.join('\n')}`;
}

function claimableSection(): string {
  const lines = CHAIN_TOKENS.filter(token => token.ledger === 'stellar').map(token => {
    const reading = claimableFor(token.id);
    const shown = !reading.measured || reading.count == null || reading.amount == null
      ? 'Not measured'
      : reading.label === 'Measured zero' || (reading.count === 0 && reading.amount === 0)
        ? 'Measured zero'
        : `${reading.count.toLocaleString('en-US')} open · ${reading.amount.toLocaleString('en-US', { maximumFractionDigits: 7 })} ${token.displayCode} held`;
    const claw = reading.authClawbackEnabled === true
      ? ' Issuer flag auth_clawback_enabled was enabled in this reading.'
      : reading.authClawbackEnabled === false
        ? ' Issuer flag auth_clawback_enabled was not enabled in this reading.'
        : '';
    return `- ${nameWithCode(token.name, token.displayCode)} (${token.id}): ${shown}. ${reading.note}${claw}`;
  });
  return `## Claimable balances (Stellar)

Claimable balances are Stellar's built-in way to lock tokens for a named recipient, optionally with time conditions. The count and amount held come from Horizon claimable_balances for classic assets. This is not XRPL trust-line locking. A SEP-41 contract is Not measured here.

${lines.join('\n')}`;
}

function attestationSection(asOf: string): string {
  const lines = presentAttestations(asOf).map(entry => {
    const chain = CHAIN_TOKENS.find(token => token.id === entry.tokenId);
    const eth = ETH_TOKENS.find(token => token.id === entry.tokenId);
    const name = TOKENS.find(token => token.id === entry.tokenId)?.name
      ?? (chain ? nameWithCode(chain.name, chain.displayCode) : undefined)
      ?? (eth ? nameWithCode(eth.name, eth.displayCode) : undefined)
      ?? entry.tokenId;
    if (!entry.reserveDate) {
      return `- ${name} (${entry.tokenId}, ${entry.network}): ${entry.label}.${entry.cadenceStatement ? ` Issuer cadence: ${entry.cadenceStatement}` : ''} Report covers today's supply: Not measured.`;
    }
    const age = entry.ageDays == null ? 'Age: Not measured' : `Reserve date age: ${entry.ageDays} days`;
    return [
      `- ${name} (${entry.tokenId}, ${entry.network}): ${entry.label}.`,
      `Reserve date (as of): ${entry.reserveDate} (${entry.reserveAsOfText ?? 'as stated'}).`,
      `Report signed: ${entry.reportSignedDate ?? 'Not stated'}.`,
      `Engagement, as the report states it: ${entry.engagementType ?? 'Not stated'}.`,
      `Independent firm: ${endSentence(entry.independentFirm ?? 'None named')}`,
      `Source PDF: ${entry.sourcePdfUrl ?? 'Not on file'}${entry.sourcePdfSha256 ? ` (SHA-256 ${entry.sourcePdfSha256})` : ''}.`,
      `Next report expected by: ${entry.nextReportExpectedBy ?? 'Not computed (issuer states no cadence)'}.`,
      `Report covers today's supply: ${entry.coverage.label}`,
      `Live PoR feed: ${entry.livePorFeed ? 'Yes' : 'No'}.`,
      `${age}. ${ATTESTATION_DISCLAIMER}`,
      ...(entry.custodianDocuments ?? []).map(doc =>
        `Custodian document, not a replacement for the report above: ${doc.publisher}, document date ${doc.documentDate}. ${doc.stated} ${doc.limit} PDF ${doc.url}. SHA-256 ${doc.sha256}.`),
    ].join(' ');
  });
  const fixes = correctionsNewestFirst().map(c => `- ${c.date}: ${c.field}. Was: ${c.was} Now: ${c.now} Source: ${c.sourceUrl}`);
  return `## Attestation registry

These notes point at issuer-published reports. ${PUBLIC_RECORD_DISCLAIMER} A status label is not a grade, a score, or a statement that ReserveWatch verified a vault or an audit.

Registry checked ${ATTESTATION_CHECKED}. Computed on ${asOf}. Page: ${abs('/attestations')}. JSON: ${abs('/api/attestations')}. Report archive: ${abs('/attestations/reports')}. Each archived report has its own page under ${abs('/attestations/reports')}/{slug}.

${NEXT_REPORT_RULE}

${COVERAGE_RULE}

${lines.join('\n')}

### Corrections log
${abs(CORRECTIONS_PATH)}

${fixes.join('\n')}`;
}

function ethereumSection(readings: EthReading[]): string {
  return `## Ethereum gold commodity tokens

Page: ${abs('/ledger/ethereum')}. JSON: ${abs('/api/tokens?ledger=ethereum')}. On-chain supply compared with the issuer's attested token count. Ethereum supply is not added to Solana, Stellar, or XRPL supply. ReserveWatch has not verified any vault, reserve, or audit.

${ethereumLlmsLines(readings).join('\n')}`;
}

function commoditySection(): string {
  return CLASS_PAGES.map(page => {
    const defs = TOKENS.filter(token => page.codes.includes(token.metal));
    const chain = CHAIN_TOKENS.filter(token => token.classSlug === page.slug);
    const tracked = defs.length
      ? `Tracked on the XRP Ledger: ${defs.map(token => token.name).join(', ')}.`
      : 'No public XRPL issuer is tracked for this class yet.';
    const other = chain.length
      ? `Other ledgers, listed separately: ${chain.map(token => `${nameWithCode(token.name, token.displayCode)} on ${token.ledger === 'solana' ? 'Solana' : 'Stellar'}`).join('; ')}.`
      : page.slug === 'silver'
        ? 'No Solana or Stellar silver commodity token is tracked.'
        : '';
    return [
      `## ${page.h1}`,
      abs(classPublicPath(page.slug)),
      '',
      page.what,
      '',
      htmlToPlain(`<p>${page.pricing}</p>`),
      '',
      htmlToPlain(page.xrplStatus),
      tracked,
      other,
      page.elsewhere ? htmlToPlain(`<p>${page.elsewhere}</p>`) : '',
      'On-ledger supply counts tokens. ReserveWatch does not verify vaults or audits. This is not investment advice.',
    ].filter(part => part !== '').join('\n');
  }).join('\n\n');
}

function newsAndSnapshots(): string {
  const days = newsDays(loadNews()).slice(0, 14);
  const news = days.length
    ? days.map(day => `- ${day.date}: ${abs('/news/' + day.date)} — ${day.items.map(item => item.headline).join('; ')}`).join('\n')
    : '- No news days on file.';
  const snaps = SNAPSHOTS.map(snap => `- ${snap.week} (${snap.isoWeek}): ${abs('/snapshots/' + snap.week)} — ${snapshotArchiveClause(snap)}`).join('\n');
  const briefs = BRIEFS.length
    ? BRIEFS.map(brief => `- ${brief.date}: ${brief.title} — ${abs('/briefs/' + brief.slug)}`).join('\n')
    : '- No briefs published yet.';
  return `## Recent news days

${news}

News index: ${abs('/news')}
News RSS: ${abs('/news/feed.xml')}

## Weekly snapshots

Frozen weekly copies of commodity-token readings. Each week lists XRPL, and Solana and Stellar when that week included them. Supplies are not added across ledgers. Labels stay as published. They are not rewritten later, and they are not audits.

${snaps}
Index: ${abs('/snapshots')}

## Briefs

${briefs}
Index: ${abs('/briefs')}`;
}

function apiSection(vaultsPublic = false): string {
  const spec = openApiDocument({ vaults: vaultsPublic ? 'mainnet' : null });
  const paths = spec.paths as Record<string, { get?: { summary?: string } }>;
  const listed = Object.entries(paths)
    .filter(([path]) => vaultsPublic || !path.includes('vaults'))
    .map(([path, ops]) => `- GET ${abs(path)} — ${ops.get?.summary ?? 'Public reading'}`);
  const pending = vaultsPublic ? '' : `\n- Vault reserves paths are documented in ${abs('/openapi.json')} and ${abs('/developers')} and return 404 until the XRPL lending amendments are enabled. Status: ${abs('/vaults')}.`;
  return `## API, OpenAPI, and MCP

The JSON API is free to cite. Attribute "${SITE_NAME}" and link the URL. Do not describe a reading as an audit, proof of reserves, a credit rating, or investment advice. Ledger volumes are not added together.

${listed.join('\n')}${pending}
- GET ${abs('/api/tokens?ledger=solana')} — Solana readings
- GET ${abs('/api/tokens?ledger=stellar')} — Stellar readings, including claimableBalances
- GET ${abs('/api/tokens?ledger=all')} — XRPL, Solana, Stellar, and Ethereum, each with its own marketActivity. Supplies are never added together.
- GET ${abs('/api/tokens?ledger=ethereum')} — Ethereum PAXG and XAUT readings, each with its issuer report facts
- GET ${abs('/api/corrections')} — dated corrections log
- GET ${abs('/openapi.json')} — OpenAPI 3.1 document
- POST ${abs('/mcp')} — public read-only MCP (no API key). Tools: list_commodity_tokens, get_token_reading, get_attestation_freshness, get_xrpl_escrow_readiness, get_stellar_claimable_balances, get_amendment_status${vaultsPublic ? ', and for XRPL Vault reserves: list_vaults, get_vault, get_broker, list_loans, get_payment_calendar, list_vault_snapshots, get_vault_snapshot' : ''}.
- Docs with curl examples, rate limits, licence and how to cite: ${abs('/developers')}

Per-token JSON is ${abs('/api/tokens/{id}')}. Cache responses. Acceptable use: ${abs('/terms')}`;
}

function pagesSection(pages: LlmsPage[]): string {
  if (!pages.length) return '';
  return pages.map(page => `# ${page.title}\n${abs(page.path)}\n\n${htmlToPlain(page.html)}`).join('\n\n');
}

/** Dynamic full-text file for AI crawlers. Facts from the same sources as the HTML pages. */
export function llmsFullTxt(input: LlmsFullInput): string {
  const asOf = (input.updatedAt ?? new Date().toISOString()).slice(0, 10);
  const solana = input.solanaLedger ?? solanaLedgerActivity();
  const stellar = input.stellarLedger ?? stellarLedgerActivity();
  const parts = [
    `# ${SITE_NAME}`,
    '',
    `> ${DEFAULT_DESCRIPTION}`,
    '',
    `${SITE_NAME} reads public ledger data for tokenized assets on the XRP Ledger (XRPL), Solana, and Stellar. It publishes supply, issuer controls, and trading readings. It does not verify vaults or audits. It does not assign grades or scores. The status labels below are the same labels the site shows. They are not investment advice, not credit ratings, and not proof that a commodity exists.`,
    '',
    `Short summary: ${abs('/llms.txt')}`,
    `Cite a reading as: ReserveWatch, ${asOf}, ${SITE_URL}/<page>.`,
    '',
    '## Ledgers covered',
    '',
    `- XRPL: ${abs('/')}. Trust lines, issuer account flags, AMM pools, and the legacy worst-check overall.`,
    `- Solana: ${abs('/ledger/solana')}. Mint supply and mint or freeze authority when the public endpoint returns them.`,
    `- Stellar: ${abs('/ledger/stellar')}. Classic assets and SEP-41 contracts. Claimable balances are Stellar only.`,
    `- All four, still listed separately: ${abs('/ledger/all')}. Supplies are never added across ledgers.`,
    `- Ethereum: ${abs('/ledger/ethereum')}. PAXG and XAUT totalSupply and contract-readable issuer controls, listed on their own.`,
    '',
    'A reading on one ledger does not change the others. Supplies and 7-day volumes are not summed across ledgers.',
    '',
    '## Tracked tokens',
    '',
    'Each token is one ledger record. A missing reading is Not measured. A missing dollar figure is not written as zero.',
    '',
    xrplTokensText(input.xrplTokens),
    '',
    chainTokensText(input.chainReadings),
    '',
    ethereumSection(input.ethReadings ?? []),
    '',
    volumeSection(input.xrplMarket, solana, stellar),
    '',
    escrowSection(input.xrplTokens, input.rlusdLock),
    '',
    claimableSection(),
    '',
    attestationSection(asOf),
    '',
    apiSection(input.vaultsPublic === true),
    '',
    newsAndSnapshots(),
    '',
    '## Commodity classes',
    '',
    commoditySection(),
    '',
    pagesSection(input.pages),
  ];
  return parts.filter(part => part !== '').join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
