// Factual evidence row: issuer attestation, live proof-of-reserves feed, ledger flags, explorer links.
// Labels stay Enabled / Not enabled / Not read / Not available. No grades and no seals.

import { ATTESTATION_DISCLAIMER, presentAttestation, type CustodianDocument, type FreshnessView } from './content/attestations.js';
import { localizedHref, type Locale } from './i18n/locales.js';
import { freshnessText, ui } from './i18n/ui.js';
import { TOKENS } from './config/tokens.js';
import type { ChainReading } from './ledgers/read.js';
import { CHAIN_TOKENS, type ChainToken } from './ledgers/registry.js';
import { ETH_TOKENS } from './ledgers/ethereum.js';
import { currentReportSlug, reportPath } from './content/issuer-report-archive.js';
import { evidenceFor } from './content/evidence-details.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface ExplorerLink { name: string; href: string }

export function xrplExplorers(issuer: string): ExplorerLink[] {
  return [
    { name: 'XRPScan', href: `https://xrpscan.com/account/${issuer}` },
    { name: 'Bithomp', href: `https://bithomp.com/explorer/${issuer}` },
  ];
}

export function chainExplorers(token: ChainToken): ExplorerLink[] {
  if (token.ledger === 'solana') {
    const href = token.explorerUrl.includes('solscan.io')
      ? token.explorerUrl
      : `https://solscan.io/token/${token.address}`;
    return [{ name: 'Solscan', href }];
  }
  const href = token.explorerUrl.includes('stellar.expert')
    ? token.explorerUrl
    : `https://stellar.expert/explorer/public/account/${token.issuer || token.address}`;
  return [{ name: 'StellarExpert', href }];
}

function explorerHtml(links: ExplorerLink[]): string {
  const anchors = links.map(link => `<a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.name)}</a>`).join(' · ');
  return `External explorer: ${anchors}`;
}

export function attestationPhrase(view: FreshnessView, locale: Locale = 'en'): string {
  if (locale !== 'en') {
    const u = ui(locale);
    return view.reserveDate ? u.yesDated : u.noneFound;
  }
  if (!view.reserveDate) return 'None found';
  return 'Yes (dated)';
}

export function porPhrase(view: FreshnessView, locale: Locale = 'en'): string {
  if (!view.livePorFeed) return locale === 'en' ? 'No' : ui(locale).no;
  const name = view.livePorName ? ` ${view.livePorName}` : '';
  return `${locale === 'en' ? 'Yes' : ui(locale).yes}${name}`;
}

export function triState(value: boolean | null | undefined, locale: Locale = 'en'): string {
  if (locale !== 'en') {
    const u = ui(locale);
    if (value === true) return u.enabled;
    if (value === false) return u.notEnabled;
    return u.notRead;
  }
  if (value === true) return 'Enabled';
  if (value === false) return 'Not enabled';
  return 'Not read this run';
}

export function lockingLine(value: boolean | null | undefined, locale: Locale = 'en'): string {
  const label = locale === 'en' ? 'Trust line locking (XLS-85)' : ui(locale).trustLineLocking;
  return `<p class="meter-cap">${esc(label)}: ${esc(triState(value, locale))}</p>`;
}

const shortHash = (hash: string) => `${hash.slice(0, 12)}…`;

/** Dated facts for one token's latest issuer report. Each line is a separate field. */
export function attestationFactsHtml(view: FreshnessView): string {
  if (!view.reserveDate) {
    const cadence = view.cadenceStatement ? `<li>Issuer cadence: ${esc(view.cadenceStatement)}</li>` : '';
    return `<ul class="flag-row" aria-label="Issuer report">
<li>Latest issuer report: Not published / none found</li>${cadence}
<li>Report covers today's supply: Not measured</li>
<li>Registry checked: ${esc(view.registryCheckedDate)}</li>
</ul>`;
  }
  const pdf = view.sourcePdfUrl
    ? `<a href="${esc(view.sourcePdfUrl)}" target="_blank" rel="noopener">Report PDF</a>${view.sourcePdfSha256 ? ` <span class="muted">SHA-256 <code title="${esc(view.sourcePdfSha256)}">${esc(shortHash(view.sourcePdfSha256))}</code></span>` : ''}`
    : 'Not on file';
  const page = view.reportPageUrl ? ` · <a href="${esc(view.reportPageUrl)}" target="_blank" rel="noopener">Issuer report page</a>` : '';
  const bars = view.barLookupUrl ? `<li>Bar or allocation lookup: <a href="${esc(view.barLookupUrl)}" target="_blank" rel="noopener">${esc(view.barLookupUrl.replace(/^https?:\/\//, ''))}</a></li>` : '';
  const next = view.nextReportExpectedBy
    ? `${esc(view.nextReportExpectedBy)}${view.overduePerStatedCadence ? ` · <span class="pill">Overdue per issuer's stated cadence</span>` : ''}`
    : 'Not computed: the issuer states no cadence';
  return `<ul class="flag-row" aria-label="Issuer report">
<li>Reserve date (as of): ${esc(view.reserveDate)}${view.reserveAsOfText ? ` <span class="muted">(${esc(view.reserveAsOfText)})</span>` : ''}</li>
<li>Report signed: ${esc(view.reportSignedDate ?? 'Not stated')}</li>
<li>Engagement, as the report states it: ${esc(view.engagementType ?? 'Not stated')}${view.engagementStandard ? ` <span class="muted">(${esc(view.engagementStandard)})</span>` : ''}</li>
<li>Independent firm: ${esc(view.independentFirm ?? 'None named')}</li>
<li>Source: ${pdf}${page}</li>
<li>Next report expected by: ${next}</li>
<li>Report covers today's supply: ${esc(view.coverage.label)}</li>
${bars}<li>Live PoR feed: ${esc(porPhrase(view))}</li>
<li>Registry checked: ${esc(view.registryCheckedDate)}</li>
${custodianFactsHtml(view.custodianDocuments)}
</ul>`;
}

function custodianFactsHtml(docs: CustodianDocument[] | undefined): string {
  if (!docs?.length) return '';
  return docs.map(doc => `<li>Custodian document (does not replace the report above): ${esc(doc.publisher)}, document date ${esc(doc.documentDate)}. <a href="${esc(doc.url)}" target="_blank" rel="noopener">PDF</a> <span class="muted">SHA-256 <code title="${esc(doc.sha256)}">${esc(shortHash(doc.sha256))}</code></span>. ${esc(doc.stated)} ${esc(doc.limit)}</li>`).join('');
}

/** Registry note for the attestations page. The Grant Thornton report stays the independent report. */
export function dgldCustodianNoteHtml(locale: Locale = 'en'): string {
  const doc = presentAttestation('solana-dgld').custodianDocuments?.[0];
  if (!doc) return '';
  const link = `<a href="${esc(doc.url)}" target="_blank" rel="noopener">PDF</a> <span class="muted">SHA-256 <code>${esc(doc.sha256)}</code></span>`;
  if (locale === 'es') {
    return `<h2 id="dgld-custodian">Documento del custodio: Gold Token SA</h2>
<p>MKS PAMP SA, lista de inventario con fecha ${esc(doc.documentDate)}. ${link}. La lista indica 7 barras PAMP de 400 oz a 999.9, con un peso fino total de 2817.189 oz. Es un documento del custodio. No sustituye el informe de procedimientos convenidos de Grant Thornton AG (fecha de reserva 2026-09-28, 2411.955 oz finas). La lista no nombra token, libro ni cifra de circulación. ReserveWatch no saca ninguna conclusión sobre reservas.</p>`;
  }
  if (locale === 'ja') {
    return `<h2 id="dgld-custodian">保管者の文書: Gold Token SA</h2>
<p>MKS PAMP SA、在庫一覧、文書の日付 ${esc(doc.documentDate)}。${link}。一覧は999.9のPAMP 400 ozバー7本、総純重量2817.189 ozと述べています。これは保管者の文書です。Grant Thornton AGの合意された手続の報告（準備金の基準日2026-09-28、2411.955純オンス）に代わるものではありません。一覧はトークン、台帳、流通の数字を名指ししません。ReserveWatchは準備金について結論を出しません。</p>`;
  }
  if (locale === 'ko') {
    return `<h2 id="dgld-custodian">수탁자 문서: Gold Token SA</h2>
<p>MKS PAMP SA, 재고 목록, 문서 날짜 ${esc(doc.documentDate)}. ${link}. 목록은 999.9의 PAMP 400 oz 바 7개, 총 순중량 2817.189 oz라고 적습니다. 이것은 수탁자 문서입니다. Grant Thornton AG의 합의된 절차 보고(준비금 기준일 2026-09-28, 2411.955 순온스)를 대체하지 않습니다. 목록은 토큰, 원장, 유통 수치를 지목하지 않습니다. ReserveWatch는 준비금에 대해 결론을 내리지 않습니다.</p>`;
  }
  return `<h2 id="dgld-custodian">Custodian document: Gold Token SA</h2>
<p>MKS PAMP SA inventory list, document date ${esc(doc.documentDate)}. ${link}. ${esc(doc.stated)} ${esc(doc.limit)}</p>`;
}

function reportLinkHtml(tokenId: string): string {
  const slug = currentReportSlug(tokenId);
  const detail = evidenceFor(tokenId);
  const report = slug ? `<p>Permanent report page: <a href="${esc(reportPath(slug))}">${esc(reportPath(slug))}</a>.</p>` : '';
  if (!detail) return report;
  const backing = detail.backedBy.map(link => `<a href="${esc(link.href)}">${esc(link.name)}</a>`).join(', ');
  return `${report}<p>Evidence type: ${esc(detail.evidenceTypes.join(', '))}. Ledgers the report covers: ${esc(detail.coveredLedgers.join(', '))}. ${esc(detail.note)}${backing ? ` Backed by: ${backing}.` : ''}</p>`;
}

export function attestationBlock(tokenId: string, asOf?: string): string {
  const view = presentAttestation(tokenId, asOf);
  return `<section aria-label="Issuer report"><p class="flag-row"><span class="pill">${esc(view.label)}</span>${view.reserveDate ? ` Reserve date ${esc(view.reserveDate)}` : ''}${view.independentFirm ? ` · <span class="muted">Independent firm: ${esc(view.independentFirm)}</span>` : ''}</p>
${attestationFactsHtml(view)}
${reportLinkHtml(tokenId)}
<p class="meter-cap">${esc(ATTESTATION_DISCLAIMER)} <a href="/attestations#method">How these dates are computed</a></p></section>`;
}

export function cardEvidenceHtml(tokenId: string, asOf?: string, locale: Locale = 'en'): string {
  const view = presentAttestation(tokenId, asOf);
  const report = view.sourcePdfUrl ?? view.reportPageUrl;
  const linkWord = locale === 'en' ? 'Issuer report' : ui(locale).reportPage;
  const link = report ? `<a href="${esc(report)}" target="_blank" rel="noopener">${esc(linkWord)}</a>` : '';
  const date = view.reserveDate ? esc(view.reserveDate) : '';
  const att = locale === 'en' ? 'Public attestation' : ui(locale).publicAttestation;
  const por = locale === 'en' ? 'Live PoR' : ui(locale).livePor;
  const disclaimer = locale === 'en' ? ATTESTATION_DISCLAIMER : ui(locale).issuerReportDisclaimer;
  return `<p class="flag-row"><span class="pill">${esc(freshnessText(view.label, locale))}</span> ${date} ${link} <span class="pill">${esc(att)}: ${esc(attestationPhrase(view, locale))}</span> <span class="pill">${esc(por)}: ${esc(porPhrase(view, locale))}</span></p>
<p class="meter-cap">${esc(disclaimer)}</p>`;
}

export interface FlagFacts {
  freeze: string;
  clawback: string;
  requireAuth: string;
  locking: string;
}

export function xrplFlags(flags: Record<string, boolean> | null | undefined): FlagFacts {
  if (!flags || !Object.keys(flags).length) {
    const missing = 'Not read this run';
    return { freeze: missing, clawback: missing, requireAuth: missing, locking: missing };
  }
  const freeze = flags.globalFreeze === true
    ? 'Enabled'
    : flags.noFreeze === true
      ? 'Not enabled'
      : flags.noFreeze === false || flags.globalFreeze === false
        ? 'Enabled'
        : 'Not read this run';
  return {
    freeze: flags.globalFreeze === true ? 'Enabled' : freeze,
    clawback: triState(flags.allowTrustLineClawback),
    requireAuth: triState(flags.requireAuthorization),
    locking: triState(flags.allowTrustLineLocking),
  };
}

export function chainFlags(row: ChainReading | null): FlagFacts {
  const offLedger = 'Not available on this ledger';
  // XLS-85 trust-line locking is an XRPL flag. Solana and Stellar omit that line.
  if (!row) return { freeze: 'Not read this run', clawback: offLedger, requireAuth: offLedger, locking: '' };
  if (row.ledger === 'solana') {
    return {
      freeze: row.freezeAuthority ? 'Enabled' : 'Not read this run',
      clawback: offLedger,
      requireAuth: offLedger,
      locking: '',
    };
  }
  return {
    freeze: triState(row.revocable),
    clawback: triState(row.clawback),
    requireAuth: triState(row.authRequired),
    locking: '',
  };
}

export function evidenceRowHtml(tokenId: string, flags: FlagFacts, explorers: ExplorerLink[], asOf?: string): string {
  const view = presentAttestation(tokenId, asOf);
  const dated = view.reserveDate ? ` · reserve date ${esc(view.reserveDate)}` : '';
  const por = view.livePorFeed && view.livePorUrl
    ? `<a href="${esc(view.livePorUrl)}" target="_blank" rel="noopener">${esc(view.livePorName || 'Issuer feed')}</a>`
    : esc(porPhrase(view));
  const locking = flags.locking ? `<li>Trust line locking (XLS-85): ${esc(flags.locking)}</li>` : '';
  return `<ul class="flag-row" aria-label="Evidence flags">
<li>Public attestation: ${esc(attestationPhrase(view))}${dated}</li>
<li>Live PoR feed: ${por}</li>
<li>Freeze: ${esc(flags.freeze)}</li>
<li>Clawback: ${esc(flags.clawback)}</li>
<li>RequireAuth: ${esc(flags.requireAuth)}</li>
${locking}
<li>${explorerHtml(explorers)}</li>
</ul>
<p class="meter-cap">${esc(ATTESTATION_DISCLAIMER)}</p>`;
}

export function citeSummary(sentences: [string, string]): string {
  return `<p class="cite-summary">${esc(sentences[0])} ${esc(sentences[1])}</p>`;
}

function tokenLabel(id: string): { name: string; ledger: string } {
  const xrpl = TOKENS.find(token => token.id === id);
  if (xrpl) return { name: xrpl.name, ledger: 'XRPL' };
  const chain = CHAIN_TOKENS.find(token => token.id === id);
  if (chain) return { name: chain.name, ledger: chain.ledger === 'solana' ? 'Solana' : 'Stellar' };
  const eth = ETH_TOKENS.find(token => token.id === id);
  if (eth) return { name: eth.name, ledger: 'Ethereum' };
  if (id === 'kinesis-kau') return { name: 'Kinesis Gold (KAU)', ledger: 'Kinesis' };
  if (id === 'kinesis-kag') return { name: 'Kinesis Silver (KAG)', ledger: 'Kinesis' };
  return { name: id, ledger: '' };
}

const PUBLISHED_REPORT = new Set(['WITHIN_STATED_CADENCE', 'NO_STATED_CADENCE', 'OVERDUE_PER_STATED_CADENCE']);

export const COVERAGE_DATE_GAP_NOTE =
  'Supply read {supplyDate} vs. report as of {reserveDate}; issuance or redemption after the reserve date moves this ratio — not a solvency finding';

function coverageDateGapNote(reserveDate: string | null, supplyAsOf: string | null): string {
  const supplyDate = (supplyAsOf ?? '').slice(0, 10) || 'Not measured';
  const reportDate = reserveDate || 'Not published';
  return COVERAGE_DATE_GAP_NOTE.replace('{supplyDate}', supplyDate).replace('{reserveDate}', reportDate);
}

function attestationRowHtml(view: FreshnessView, locale: Locale): string {
  const meta = tokenLabel(view.tokenId);
  const src = view.sourcePdfUrl
    ? `<a href="${esc(view.sourcePdfUrl)}" target="_blank" rel="noopener">PDF</a>${view.sourcePdfSha256 ? `<div class="muted"><code title="${esc(view.sourcePdfSha256)}">${esc(shortHash(view.sourcePdfSha256))}</code></div>` : ''}`
    : '—';
  const cadence = view.cadenceDays == null ? '—' : String(view.cadenceDays);
  const next = view.nextReportExpectedBy ?? '—';
  const cover = view.coverage.status === 'MEASURED' && view.coverage.reportCoversPct != null
    ? `${view.coverage.reportCoversPct.toFixed(2)}%<div class="muted">${esc(fmtTokens(view.coverage.reportTokens))} in report · ${esc(fmtTokens(view.coverage.supplyToday))} on-chain ${esc((view.coverage.supplyAsOf ?? '').slice(0, 10))}</div><div class="muted">Report as of ${esc(view.reserveDate ?? view.coverage.reportReserveDate ?? 'Not published')}. Live supply read ${esc((view.coverage.supplyAsOf ?? '').slice(0, 10) || 'Not measured')}.</div><div class="muted">${esc(coverageDateGapNote(view.reserveDate ?? view.coverage.reportReserveDate, view.coverage.supplyAsOf))}</div>`
    : (locale === 'en' ? 'Not measured' : ui(locale).notMeasured);
  const yesNo = view.livePorFeed ? (locale === 'en' ? 'Yes' : ui(locale).yes) : (locale === 'en' ? 'No' : ui(locale).no);
  return `<tr><td><a href="${esc(localizedHref(locale, `/token/${view.tokenId}`))}">${esc(meta.name)}</a></td><td>${esc(meta.ledger)}</td><td>${esc(view.issuer)}</td><td>${esc(view.reserveDate ?? '—')}</td><td>${esc(view.reportSignedDate ?? '—')}</td><td>${esc(view.engagementType ?? '—')}</td><td>${esc(view.independentFirm ?? '—')}</td><td>${cadence}</td><td>${esc(next)}</td><td>${esc(freshnessText(view.label, locale))}</td><td>${cover}</td><td>${esc(yesNo)}</td><td>${src}</td></tr>`;
}

function attestationsTableHtml(views: FreshnessView[], locale: Locale): string {
  const rows = views.map(view => attestationRowHtml(view, locale)).join('');
  const h = locale === 'en' ? null : ui(locale);
  const heads = h
    ? [h.thToken, h.thLedger, h.thIssuer, h.thReserveDate, h.thReportSigned, h.thEngagement, h.thFirm, h.thCadenceDays, h.thNextReport, h.thStatus, h.thCoverage, h.thLivePor, h.thSource]
    : ['Token', 'Ledger', 'Issuer', 'Reserve date (as of)', 'Report signed', 'Engagement, as stated', 'Independent firm', 'Stated cadence, days', 'Next report expected by', 'Status', "Report covers today's supply (this network)", 'Live PoR feed', 'Source PDF and SHA-256'];
  return `<div class="table-wrap"><table><tr>${heads.map(label => `<th>${esc(label)}</th>`).join('')}</tr>${rows}</table></div>`;
}

/** Comparison table for /attestations. Published reports first. Unpublished rows sit in a labeled fold. */
export function attestationsOverviewHtml(views: FreshnessView[], locale: Locale = 'en'): string {
  const published = views.filter(view => PUBLISHED_REPORT.has(view.status));
  const unpublished = views.filter(view => view.status === 'UNPUBLISHED');
  const publishedHtml = attestationsTableHtml(published, locale);
  if (!unpublished.length) return publishedHtml;
  const summary = locale === 'en'
    ? `Tokens with no public reserve report (${unpublished.length})`
    : `Tokens with no public reserve report (${unpublished.length})`;
  return `${publishedHtml}
<details class="fold" id="unpublished-reports"><summary>${esc(summary)}</summary><div class="fold-body">
<p>These tracked tokens have no public reserve report on file. The rows stay listed. A missing report is not a finding about backing.</p>
${attestationsTableHtml(unpublished, locale)}
</div></details>`;
}

function fmtTokens(n: number | null | undefined): string {
  return n == null ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}
