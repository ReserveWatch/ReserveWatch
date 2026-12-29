// Ethereum commodity token pages and JSON. Facts only: on-chain supply compared with the issuer's
// attested token count, and the issuer controls the contract exposes. No grade, score, or seal.

import { embedFoldHtml } from './embed.js';
import { numbersDifferFaq, numbersDifferHtml, type NumbersDifferLive } from './content/numbers-differ.js';
import { attestationBlock, cardEvidenceHtml, citeSummary } from './evidence.js';
import { presentAttestation, PUBLIC_RECORD_DISCLAIMER, NEXT_REPORT_RULE, COVERAGE_RULE } from './content/attestations.js';
import { endSentence } from './content/attestation-fields.js';
import { renderCardShell, type FaceFacts } from './face.js';
import { ETH_TOKENS, emptyEthReading, ethereumEndpoints, type EthReading, type EthToken } from './ledgers/ethereum.js';
import { PEG_CRIT_PCT } from './monitor.js';
import { presentationFromParts, type PresentItem } from './presentation.js';
import { abs, breadcrumbLd, faqPageLd, orgRef, tokenThingLd, SITE_URL, type FaqItem } from './seo.js';
import { formatReadingEt } from './i18n/ui.js';
import { historyCue, readingFactHtml } from './token-facts.js';
import { dailyTrendSection } from './daily-log.js';
import { directoryRows, hubLinks } from './directory.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const num = (n: number | null | undefined, d = 6) => n == null || !Number.isFinite(n) ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: d });
const GRAMS_PER_TROY_OZ = 31.1034768;

export const ETHEREUM_LEDGER_PATH = '/ledger/ethereum';

export interface PageParts {
  title: string;
  description: string;
  path: string;
  jsonLd: object[];
  body: string;
}

function citeLine(path: string, iso?: string): string {
  const day = (iso || new Date().toISOString()).slice(0, 10);
  return `<p class="cite">Cite as: ReserveWatch, ${esc(day)}, ${esc(SITE_URL + path)}</p>`;
}

const addrLink = (address: string | null) => address
  ? `<span class="scrollcode"><a href="https://etherscan.io/address/${esc(address)}" target="_blank" rel="noopener"><code>${esc(address)}</code></a></span>`
  : 'Not read this run';

/** Plain sentence: on-chain supply compared with the issuer's attested token count. */
export function supplyVsReport(token: EthToken, row: EthReading): string {
  const view = presentAttestation(token.id);
  const read = row.supply == null
    ? `Ethereum totalSupply was not read this run.`
    : `Ethereum totalSupply is ${num(row.supply)} ${token.displayCode}${row.blockNumber ? ` at block ${row.blockNumber}` : ''}.`;
  const count = view.networkCounts?.find(item => item.network === 'Ethereum');
  const report = !view.reserveDate
    ? 'No dated issuer report is on file.'
    : count
      ? `The issuer's report as of ${view.reserveDate} counts ${num(count.tokens)} ${token.displayCode} on Ethereum (${count.basis}).`
      : `The issuer's report as of ${view.reserveDate} gives one figure for all networks (${view.reportStatedTotal ?? 'not stated'}), not an Ethereum count, so the two are not compared.`;
  return `${read} ${report}`;
}

function controlRows(token: EthToken, row: EthReading): string {
  const kv = (label: string, value: string) => `<div class="kv"><b>${esc(label)}</b>${value}</div>`;
  const c = row.controls;
  const paused = !token.controls.paused
    ? 'Not exposed by this contract<div class="muted">No paused() function answered.</div>'
    : c.paused == null ? 'Not read this run' : c.paused ? 'Paused' : 'Not paused<div class="muted">The contract has a pause function. An issuer control, not an event.</div>';
  const restriction = token.controls.restriction
    ? kv(token.controls.restriction.label, c.restrictionReadable == null
      ? 'Not read this run'
      : c.restrictionReadable
        ? `Present<div class="muted">${esc(token.controls.restriction.fn)} answers a call, so the issuer can restrict an address. An issuer control, not an event.</div>`
        : 'Not exposed by this contract')
    : '';
  const lock = token.controls.lockAddress
    ? kv(token.controls.lockAddress.heading ?? 'Held by the XAUt0 OFT Adapter', `${c.lockBalance == null ? 'Not measured' : `${num(c.lockBalance)} ${esc(token.displayCode)}`}<div class="muted">${esc(token.controls.lockAddress.label)}. Address from <a href="${esc(token.controls.lockAddress.sourceUrl)}" target="_blank" rel="noopener">${esc(token.controls.lockAddress.sourceName ?? "Tether's XAUt0 docs")}</a>. This is part of the Ethereum supply above. It is not added to any other network.</div>`)
    : '';
  return [
    kv('Contract', `<span class="scrollcode"><a href="${esc(token.explorerUrl)}" target="_blank" rel="noopener"><code>${esc(token.address)}</code></a></span>`),
    kv('Total supply (Ethereum)', row.supply == null ? 'Not read this run' : `${num(row.supply)} ${esc(token.displayCode)}<div class="muted">About ${num(row.supply * token.gramsPerToken / GRAMS_PER_TROY_OZ, 2)} troy oz by the issuer's unit. ${row.blockNumber ? `Block ${row.blockNumber}.` : ''}</div>`),
    kv('Decimals', row.decimals == null ? 'Not read this run' : String(row.decimals)),
    kv('Pause', paused),
    restriction,
    token.controls.owner ? kv('Owner / admin role (owner())', addrLink(c.owner)) : '',
    token.controls.supplyControl ? kv('Supply control contract (supplyControl())', addrLink(c.supplyControl)) : '',
    kv('Upgradeable proxy admin', `${addrLink(c.proxyAdmin)}<div class="muted">Read from the ${token.controls.proxy === 'eip1967' ? 'EIP-1967' : 'ZeppelinOS'} proxy admin slot. The admin can change the contract code.</div>`),
    kv('Implementation contract', addrLink(c.implementation)),
    lock,
  ].filter(Boolean).join('\n');
}

export function ethTokenFaqs(token: EthToken, asOf?: string): FaqItem[] {
  const view = presentAttestation(token.id);
  return [
    { q: `Is ${token.displayCode} on Ethereum backed?`, a: `${token.name} on Ethereum is a public ledger reading. ReserveWatch shows on-chain supply compared with the issuer's attested token count, and the issuer controls the contract exposes. It cannot show that the commodity is in a vault, and ReserveWatch has not checked any vault or audit. This is not a buy or sell rating.` },
    { q: `When was ${token.displayCode} last attested?`, a: view.reserveDate ? `The latest issuer report on file has a reserve date of ${view.reserveDate}${view.reportSignedDate ? `, signed ${view.reportSignedDate}` : ''}, by ${endSentence(view.independentFirm ?? 'a firm not named')} Engagement, as the report states it: ${view.engagementType ?? 'not stated'}. Registry checked ${view.registryCheckedDate}.` : 'No dated issuer report is on file.' },
    { q: `Does ${token.displayCode} have a live proof-of-reserves feed?`, a: view.livePorFeed ? `Yes. ${view.livePorName ?? 'The issuer'} publishes one.` : `No live proof-of-reserves feed from the issuer was on file when the registry was checked on ${view.registryCheckedDate}. The issuer publishes a bar or allocation lookup at ${token.barLookupUrl}.` },
    ...(token.displayCode === 'PAXG' || token.displayCode === 'XAUT' ? [numbersDifferFaq(asOf)] : []),
    { q: `Which issuer controls does the ${token.displayCode} contract expose?`, a: `The contract is an upgradeable proxy with an admin address${token.controls.owner ? ' and an owner role' : ''}${token.controls.paused ? ', a pause function' : ''}${token.controls.restriction ? `, and ${token.controls.restriction.fn}` : ''}. Those are issuer controls, not events.` },
  ];
}

export function ethTokenPage(token: EthToken, live?: EthReading, differ?: NumbersDifferLive): PageParts {
  const row = live ?? emptyEthReading(token);
  const day = row.updatedAt ? row.updatedAt.slice(0, 10) : '';
  const faqs = ethTokenFaqs(token, differ?.asOf || day || undefined);
  const metalWord = token.classSlug === 'silver' ? 'silver' : 'gold';
  const description = `${token.displayCode} ${metalWord} commodity token on Ethereum: on-chain supply compared with the issuer's attested token count, and issuer controls. Not a vault check.`;
  const path = `/token/${token.id}`;
  const siblings = ETH_TOKENS.filter(item => item.id !== token.id).map(item => `<a href="/token/${esc(item.id)}">${esc(item.displayCode)} on Ethereum</a>`).join(', ');
  const twin = token.displayCode === 'PAXG'
    ? '<a href="/token/solana-paxg">PAXG on Solana</a>, <a href="/token/axelar-paxg">PAXG on XRPL</a>'
    : token.displayCode === 'XAUT'
      ? '<a href="/token/solana-xaut0">XAUt0 on Solana</a>'
      : '';
  return {
    title: `${token.displayCode} ${metalWord} commodity token on Ethereum · ReserveWatch`,
    description,
    path,
    jsonLd: [
      breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Ethereum', path: ETHEREUM_LEDGER_PATH }, { name: token.classSlug === 'silver' ? 'Silver' : 'Gold', path: token.classSlug === 'silver' ? '/silver' : '/gold' }, { name: token.name, path }]),
      faqPageLd(faqs),
      tokenThingLd({
        id: token.id, name: `${token.name} on Ethereum`, description,
        properties: [
          { name: 'Ethereum total supply', value: row.supply == null ? 'not read' : `${num(row.supply)} ${token.displayCode}` },
          { name: 'Contract', value: token.address },
          { name: 'Latest issuer reserve date', value: presentAttestation(token.id).reserveDate ?? 'none on file' },
        ],
      }),
    ],
    body: `<h1>${esc(token.name)} on Ethereum</h1>
${row.updatedAt ? `<p class="asof">Reading as of <time datetime="${esc(row.updatedAt)}">${esc(formatReadingEt(row.updatedAt))}</time> · <a href="">Refresh</a></p>` : '<p class="asof">Reading as of Not measured · <a href="">Refresh</a></p>'}
${readingFactHtml({ locale: 'en', name: token.name, code: token.displayCode, ledger: 'Ethereum', metal: token.classSlug === 'silver' ? 'XAG' : 'XAU', supply: row.supply, holders: null, asOf: day || null, ...historyCue(token.id, process.env.DATA_DIR), volume: 'not-measured' })}
${citeSummary([
      `${day ? `As of ${day}, ` : ''}${token.name} is a ${token.classSlug === 'silver' ? 'silver' : 'gold'} commodity token on Ethereum. This page shows on-chain supply compared with the issuer's attested token count.`,
      'ReserveWatch has not verified any vault, reserve, or audit, and the reading is not a buy or sell rating.',
    ])}
<p class="answer">${esc(supplyVsReport(token, row))}</p>
${row.error ? `<p class="muted">Reading note: ${esc(row.error)}.</p>` : ''}
${attestationBlock(token.id)}
<h2>Issuer controls readable from the contract</h2>
<div class="card stats grid">
${controlRows(token, row)}
</div>
${token.displayCode === 'PAXG' || token.displayCode === 'XAUT' ? numbersDifferHtml(differ, differ?.asOf || day || undefined) : ''}
<h2>Short answers</h2>${faqs.map(item => `<h3>${esc(item.q)}</h3><p>${esc(item.a)}</p>`).join('')}
${embedFoldHtml(token.id)}
<details class="fold"><summary>Notes and sources</summary><div class="fold-body"><ul>${token.notes.map(n => `<li>${esc(n)}</li>`).join('')}<li>Address source: <a href="${esc(token.sourceUrl)}" target="_blank" rel="noopener">${esc(token.sourceUrl)}</a>. ${esc(token.sourceQuote)}</li><li>Bar or allocation lookup: <a href="${esc(token.barLookupUrl)}" target="_blank" rel="noopener">${esc(token.barLookupUrl)}</a></li><li>Read through public Ethereum JSON-RPC${row.rpcHost ? ` (${esc(row.rpcHost)} this run)` : ''}. Endpoints tried in order: ${esc(ethereumEndpoints().map(u => new URL(u).host).join(', '))}.</li><li>Issuer site: <a href="${esc(token.website)}" target="_blank" rel="noopener">${esc(token.website)}</a></li></ul></div></details>
${dailyTrendSection(token.id, 'ethereum', 'en')}
<p class="muted">JSON: <a href="/api/tokens/${esc(token.id)}">/api/tokens/${esc(token.id)}</a> · <a href="${ETHEREUM_LEDGER_PATH}">Ethereum commodity tokens</a>${siblings ? ` · Also on Ethereum: ${siblings}` : ''} · Other ledger: ${twin} · <a href="/attestations">Attestations</a> · <a href="/disclaimer">Not investment advice and not an audit.</a></p>
<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p>
${citeLine(path, row.updatedAt || undefined)}`,
  };
}

export function ethLedgerFaqs(): FaqItem[] {
  return [
    { q: 'Which gold commodity tokens does ReserveWatch track on Ethereum?', a: `${ETH_TOKENS.map(t => `${t.name} (${t.address})`).join(' and ')}. Each address comes from the issuer's own published list.` },
    { q: 'Are Ethereum supplies added to Solana, Stellar, or XRPL supplies?', a: 'No. Each network is read and shown on its own. ReserveWatch does not add supplies across networks into one total.' },
    { q: 'Does ReserveWatch verify PAXG or XAUT reserves?', a: "No. ReserveWatch shows on-chain supply compared with the issuer's attested token count, the dates on the issuer's latest report, and the issuer controls the contract exposes. It has not verified any vault, reserve, or audit." },
  ];
}

export function ethLedgerPage(readings: EthReading[], tabs: string): PageParts {
  const path = ETHEREUM_LEDGER_PATH;
  const faqs = ethLedgerFaqs();
  const when = readings.map(r => r.updatedAt).filter(Boolean).sort().at(-1);
  const cards = ETH_TOKENS.map(token => {
    const row = readings.find(r => r.id === token.id) ?? emptyEthReading(token);
    const view = presentAttestation(token.id);
    const cover = view.coverage.status === 'MEASURED' && view.coverage.reportCoversPct != null
      ? `${view.coverage.reportCoversPct.toFixed(2)}% (report ${num(view.coverage.reportTokens)} vs on-chain ${num(view.coverage.supplyToday)})`
      : 'Not measured';
    return `<article class="token-card"><h2><a href="/token/${esc(token.id)}">${esc(token.name)}</a></h2>
<p class="muted">${esc(token.project)} · Ethereum · <code>${esc(token.address.slice(0, 10))}…</code></p>
<ul class="flag-row">
<li>Ethereum total supply: ${row.supply == null ? 'Not read this run' : `${esc(num(row.supply))} ${esc(token.displayCode)}`}</li>
<li>Latest issuer report: ${view.reserveDate ? `reserve date ${esc(view.reserveDate)}${view.reportSignedDate ? `, signed ${esc(view.reportSignedDate)}` : ''}, ${esc(view.independentFirm ?? '')}` : 'none on file'}</li>
<li>Next report expected by: ${esc(view.nextReportExpectedBy ?? 'Not computed')}${view.overduePerStatedCadence ? " · Overdue per issuer's stated cadence" : ''}</li>
<li>Report covers today's Ethereum supply: ${esc(cover)}</li>
<li>Live PoR feed: ${view.livePorFeed ? 'Yes' : 'No'} · <a href="${esc(token.barLookupUrl)}" target="_blank" rel="noopener">Issuer bar lookup</a></li>
</ul></article>`;
  }).join('');
  return {
    title: 'Ethereum gold commodity token reserve health · ReserveWatch',
    description: "PAXG and XAUT gold tokens on Ethereum: supply compared with the issuer's attested token count, plus report dates and issuer controls. Not a vault check.",
    path,
    jsonLd: [
      breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Ethereum commodity tokens', path }]),
      faqPageLd(faqs),
      {
        '@context': 'https://schema.org', '@type': 'Dataset', '@id': abs(path) + '#dataset',
        name: 'ReserveWatch Ethereum gold commodity token readings',
        description: "Ethereum totalSupply and contract-readable issuer controls for PAXG and XAUT, with the issuer's latest report dates. Not an audit and not proof of reserves.",
        url: abs(path), isAccessibleForFree: true, inLanguage: 'en', license: abs('/license'), creator: orgRef(), publisher: orgRef(),
        ...(when ? { dateModified: when } : {}),
        distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: abs('/api/tokens?ledger=ethereum') }],
      },
    ],
    body: `<div class="mast"><h1>On-chain reserve health for Ethereum gold commodity tokens</h1>
<p class="lede">Public readings for gold commodity tokens on Ethereum: on-chain supply compared with the issuer's attested token count, report dates, and issuer controls. Not a buy or sell list.</p>
${tabs}
<p class="answer">ReserveWatch reads ${ETH_TOKENS.map(t => esc(t.displayCode)).join(' and ')} on Ethereum through public JSON-RPC. Each network is shown on its own and is not added to Solana, Stellar, or XRPL supplies. ReserveWatch has not verified any vault, reserve, or audit.</p>
<div class="board">${cards}</div>
<h2>Short answers</h2>${faqs.map(item => `<h3>${esc(item.q)}</h3><p>${esc(item.a)}</p>`).join('')}
<details class="fold"><summary>How report dates and coverage are computed</summary><div class="fold-body"><p>${esc(NEXT_REPORT_RULE)}</p><p>${esc(COVERAGE_RULE)}</p><p><a href="/attestations#method">Full method</a> · <a href="/corrections">Corrections log</a></p></div></details>
<nav class="commodities" aria-label="Commodities"><a href="/gold">Gold</a></nav>
${hubLinks('en', directoryRows().filter(row => row.ledger === 'ethereum'))}
${citeLine(path, when)}</div>`,
  };
}

const ethGap = (code: string, label: string, detail: string): PresentItem =>
  ({ code, tone: 'gap', gapKind: 'not-measurable', label, detail });
const ethFeature = (code: string, label: string, detail: string): PresentItem =>
  ({ code, tone: 'feature', kicker: 'Noted', label, detail });

/** One Ethereum card for the combined /ledger/all board. Unmeasured XRPL fields stay "Not measured", never $0. */
export function ethereumBoardCard(token: EthToken, live?: EthReading): string {
  const row = live ?? emptyEthReading(token);
  const known = row.supply != null && Number.isFinite(row.supply);
  const oz = known ? row.supply! * token.gramsPerToken / GRAMS_PER_TROY_OZ : null;
  const market: PresentItem[] = [
    known
      ? { code: 'eth-supply', tone: 'measured', label: `${num(row.supply)} ${token.displayCode}`, detail: `Ethereum totalSupply is ${num(row.supply)} ${token.displayCode}${oz != null ? `, about ${num(oz, 2)} troy oz` : ''}. This count is tokens on Ethereum only. It is not added to any other ledger, and it is not a vault check.` }
      : ethGap('eth-supply', 'Supply: Not measured', 'Ethereum totalSupply was not read this run. A missing reading is not zero.'),
    ethGap('eth-liq', 'AMM and DEX liquidity: Not measured', 'XRPL AMM pools and DEX order books are not read for Ethereum. Missing liquidity is not $0.'),
    ethGap('eth-peg', 'Peg vs spot: Not measured', 'No Ethereum trading price versus spot is read for this card. A missing price is not a peg of zero.'),
    ethGap('eth-volume', '7-day volume: Not measured', 'No 7-day Ethereum volume is read. It is not zero and it is not added to any other ledger.'),
    ethGap('eth-holders', 'Holders: Not measured', 'Holder count is not read on Ethereum. It is not zero.'),
  ];
  const controls: PresentItem[] = [];
  if (!token.controls.paused) {
    controls.push(ethGap('eth-pause', 'Pause: Not measured', 'This contract does not expose paused(). That is not proof the token cannot be paused, and it is not zero.'));
  } else if (row.controls.paused == null) {
    controls.push(ethGap('eth-pause', 'Pause: Not measured', 'paused() was not read this run. A missing reading is not a finding that transfers are open.'));
  } else {
    controls.push(ethFeature('eth-pause', row.controls.paused ? 'Transfers paused' : 'Pause function, not paused', 'The contract exposes paused(). That is an issuer control, not an event.'));
  }
  if (token.controls.owner) {
    controls.push(row.controls.owner
      ? ethFeature('eth-owner', 'Owner role', `owner() returned ${row.controls.owner}. An issuer control, not an event.`)
      : ethGap('eth-owner', 'Owner: Not measured', 'owner() was not read this run.'));
  }
  if (token.controls.restriction) {
    controls.push(row.controls.restrictionReadable == null
      ? ethGap('eth-restrict', `${token.controls.restriction.label}: Not measured`, `${token.controls.restriction.fn} was not read this run.`)
      : ethFeature('eth-restrict', token.controls.restriction.label, `${token.controls.restriction.fn} answered a call, so the issuer can restrict an address. An issuer control, not an event.`));
  }
  controls.push(ethGap('eth-xrpl-flags', 'XRPL freeze and trust lines: Not measured', 'XRPL freeze flags, clawback, and trust lines are not on this Ethereum contract. They are not shown as zero.'));
  const identity: PresentItem[] = [
    ethFeature('eth-contract', 'Contract address', `Contract ${token.address}. Explorer: ${token.explorerUrl}. This identifies the listed record. It is not a backing check.`),
    ethGap('eth-domain', 'Domain check: Not measured', 'xrp-ledger.toml is not read for Ethereum. That is not a failed verification and not a zero.'),
  ];
  const facts: FaceFacts = {
    liquidityUsd: 0, hasPool: false, deviationPct: null, pegReliable: false, topHolderPct: null,
    quoteAssets: [], lowLiqUsd: 1, pegCritPct: PEG_CRIT_PCT,
  };
  return renderCardShell({
    tokenHref: `/token/${token.id}`,
    name: token.name,
    ledgerBadge: 'Ethereum',
    project: token.project,
    subHref: '/gold',
    subName: 'Gold',
    supplyPrimary: known ? num(row.supply) : 'Not measured',
    supplyUnit: token.displayCode,
    search: `${token.name} ${token.displayCode} gold ethereum ${token.project}`,
    presentation: presentationFromParts({
      legacyOverall: null,
      legacyNote: 'Not measured. Ethereum readings do not use the XRPL worst-check aggregate (OK, WARN, or CRITICAL).',
      marketFigures: known
        ? `Ethereum totalSupply ${num(row.supply)} ${token.displayCode}. AMM liquidity, peg vs spot, holders, and 7-day volume are Not measured. This supply is not added to any other ledger.`
        : 'Ethereum totalSupply, AMM liquidity, peg vs spot, holders, and 7-day volume are Not measured. A missing reading is not zero.',
      market, controls, identity,
    }),
    facts,
    volumeHtml: '<p class="volume">7-day volume: Not measured.</p>',
    evidenceHtml: cardEvidenceHtml(token.id),
    meterVoice: 'quote',
  });
}

/** Not measured 7-day volume. Not zero, and not added to any other ledger. */
export function ethereumVolumeMarket() {
  return {
    ledger: 'ethereum' as const,
    windowDays: 7,
    usdTotal: null,
    measured: false,
    method: 'Not measured. ReserveWatch does not read a 7-day Ethereum volume for this board.',
    source: 'not-measured',
    asOf: null,
    label: 'Not measured',
    note: '7-day volume is not measured on Ethereum. It is not zero, and it is not added to any other ledger.',
  };
}

/** JSON for /api/tokens/:id and /api/tokens?ledger=ethereum. Includes the issuer report facts. */
export function publicEth(token: EthToken, live?: EthReading) {
  const row = live ?? emptyEthReading(token);
  return {
    ...row,
    project: token.project,
    commodity: 'gold',
    gramsPerToken: token.gramsPerToken,
    explorerUrl: token.explorerUrl,
    addressSource: token.sourceUrl,
    barLookupUrl: token.barLookupUrl,
    restrictionFunction: token.controls.restriction?.fn ?? null,
    lockAddress: token.controls.lockAddress ?? null,
    attestation: presentAttestation(token.id),
    url: abs(`/token/${token.id}`),
    disclaimer: PUBLIC_RECORD_DISCLAIMER,
  };
}

/** Lines for llms.txt and llms-full.txt. */
export function ethereumLlmsLines(readings: EthReading[] = []): string[] {
  return ETH_TOKENS.map(token => {
    const row = readings.find(r => r.id === token.id);
    const view = presentAttestation(token.id);
    const supply = row?.supply == null ? 'Ethereum supply: Not measured this run' : `Ethereum supply ${num(row.supply)} ${token.displayCode} (read ${row.updatedAt.slice(0, 16).replace('T', ' ')} UTC)`;
    const lock = token.controls.lockAddress
      ? ` Ethereum lock ${token.controls.lockAddress.address}: ${row?.controls.lockBalance == null ? 'Not measured' : `${num(row.controls.lockBalance)} ${token.displayCode}`}. Not added to any other network.`
      : '';
    const cover = view.coverage.status === 'MEASURED' && view.coverage.reportCoversPct != null ? `report's Ethereum count is ${view.coverage.reportCoversPct.toFixed(2)}% of today's Ethereum supply` : "report covers today's supply: Not measured";
    return `- ${token.name} on Ethereum (${abs('/token/' + token.id)}): contract ${token.address}. ${supply}.${lock} Latest issuer report reserve date ${view.reserveDate ?? 'none'}${view.reportSignedDate ? `, signed ${view.reportSignedDate}` : ''}, ${view.independentFirm ?? 'no firm named'}; ${cover}. Live PoR feed: ${view.livePorFeed ? 'yes' : 'no'}. Bar lookup: ${token.barLookupUrl}.`;
  });
}
