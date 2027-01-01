// English pages for the issuer-report archive. Each report keeps its own URL.

import { TOKENS } from './config/tokens.js';
import { ATTESTATION_DISCLAIMER, PUBLIC_RECORD_DISCLAIMER } from './content/attestations.js';
import { archivedIssuerReports, archivedReportBySlug, networkCountText, reportPath, type ArchivedIssuerReport } from './content/issuer-report-archive.js';
import { evidenceFor } from './content/evidence-details.js';
import { ETH_TOKENS } from './ledgers/ethereum.js';
import { KINESIS_TOKENS } from './ledgers/kinesis.js';
import { CHAIN_TOKENS } from './ledgers/registry.js';
import { feedText, type ReserveFeedReading } from './ledgers/reserve-feeds.js';
import { breadcrumbLd, SITE_URL } from './seo.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Token ids that have a public /token/{id} page. Registry-only ids stay off this list. */
const TOKEN_PAGE_IDS = new Set([
  ...TOKENS.map(token => token.id),
  ...CHAIN_TOKENS.map(token => token.id),
  ...ETH_TOKENS.map(token => token.id),
  ...KINESIS_TOKENS.map(token => token.id),
]);

export const REPORTS_ARCHIVE_PATH = '/attestations/reports';

const REPORT_TITLE_NAME: Record<string, string> = {
  'paxos-paxg': 'PAXG',
  'tether-xaut': 'XAUT',
  'matrixdock-xaum': 'XAUm',
  'gold-token-sa-dgld': 'DGLD',
  'vnx-vnxau': 'VNXAU',
  'matrixdock-xagm': 'XAGm',
  'kinesis-kau': 'KAU',
  'kinesis-kag': 'KAG',
};

function titleFor(row: ArchivedIssuerReport): string {
  const key = row.slug.replace(/-\d{4}-\d{2}$/, '');
  const name = REPORT_TITLE_NAME[key] ?? row.report.issuer;
  const title = `${name} ${row.reportMonth} commodity report · ReserveWatch`;
  return title.length <= 60 ? title : `${name} commodity report · ReserveWatch`;
}

function firstSeen(row: ArchivedIssuerReport): string {
  return row.firstSeenDate ? `${row.firstSeenDate}. ${row.firstSeenNote}` : `Not recorded. ${row.firstSeenNote}`;
}

function feedBeside(row: ArchivedIssuerReport, feeds: ReserveFeedReading[]): string {
  const tokenId = row.tokenIds.find(id => evidenceFor(id)?.liveFeedUrl);
  const detail = tokenId ? evidenceFor(tokenId) : null;
  if (!tokenId || !detail?.liveFeedUrl) return '<p>Live reserve feed: none on file for this report.</p>';
  const live = feeds.find(feed => feed.id === tokenId);
  const unit = detail.liveFeedUnit === 'gram' ? 'grams' : detail.liveFeedUnit === 'troy ounce' ? 'troy ounces' : 'fine troy ounces';
  return `<p>Live reserve feed, shown beside this report: <a href="${esc(detail.liveFeedUrl)}" target="_blank" rel="noopener">${esc(detail.liveFeedName)}</a>. Unit on file: ${esc(unit)}. Latest reading: ${esc(feedText(live))}. ${esc(detail.note)}</p>`;
}

export function reportArchiveIndexPage(): { title: string; description: string; path: string; jsonLd: object[]; body: string } {
  const rows = archivedIssuerReports();
  const items = rows.map(row => `<li><a href="${esc(reportPath(row.slug))}">${esc(row.report.issuer)} · ${esc(row.reportMonth)}</a> · reserve date ${esc(row.report.reserveDate)} · first found ${esc(row.firstSeenDate ?? 'not recorded')}${row.current ? ' · latest on file' : ''}</li>`).join('');
  return {
    title: 'Commodity issuer report archive · ReserveWatch',
    description: 'Dated pages for commodity issuer reports on file. Each page keeps the issuer figures, firm, PDF, and SHA-256. Not a vault check.',
    path: REPORTS_ARCHIVE_PATH,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Attestations', path: '/attestations' }, { name: 'Report archive', path: REPORTS_ARCHIVE_PATH }])],
    body: `<div class="legal legal-wide"><h1>Commodity issuer report archive</h1>
<p class="cite-summary">Each commodity issuer report on file has its own page. A newer report does not remove an older page. ${esc(ATTESTATION_DISCLAIMER)}</p>
<ul>${items}</ul>
<p><a href="/attestations">Attestation registry</a> · How to add a report: the steps are in the repository note docs/issuer-report-pages.md.</p>
<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p></div>`,
  };
}

export function reportArchivePage(slug: string, feeds: ReserveFeedReading[] = []): { title: string; description: string; path: string; jsonLd: object[]; body: string } | null {
  const row = archivedReportBySlug(slug);
  if (!row) return null;
  const report = row.report;
  const path = reportPath(row.slug);
  const tokens = row.tokenIds.filter(id => TOKEN_PAGE_IDS.has(id)).map(id => `<a href="/token/${esc(id)}">${esc(id)}</a>`).join(', ');
  const sha = report.sourcePdfSha256 ?? 'Not recorded';
  const pdf = report.sourcePdfUrl ? `<a href="${esc(report.sourcePdfUrl)}" target="_blank" rel="noopener">${esc(report.sourcePdfUrl)}</a>` : 'Not recorded';
  return {
    title: titleFor(row),
    description: `${report.issuer} commodity report for ${row.reportMonth}: issuer figures, firm, PDF, and SHA-256. Not a vault check.`.slice(0, 155),
    path,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'Attestations', path: '/attestations' }, { name: 'Report archive', path: REPORTS_ARCHIVE_PATH }, { name: row.slug, path }])],
    body: `<div class="legal legal-wide"><h1>${esc(report.issuer)} report, ${esc(row.reportMonth)}</h1>
<p class="cite-summary">Issuer-stated figures from the report on file. ${esc(ATTESTATION_DISCLAIMER)}</p>
<ul>
<li>Reserve date: ${esc(report.reserveDate)}. ${esc(report.reserveAsOfText)}</li>
<li>Report signed: ${esc(report.reportSignedDate ?? 'Not recorded')}</li>
<li>Independent firm: ${esc(report.independentFirm)}</li>
<li>Engagement type: ${esc(report.engagementType)}</li>
<li>Issuer-stated token counts: ${esc(networkCountText(report.networkCounts))}</li>
<li>Report total, as printed: ${esc(report.reportStatedTotal ?? 'Not stated')}</li>
<li>Metal or commodity figure, as printed: ${esc(report.metalStated ?? 'Not stated')}</li>
<li>Source PDF: ${pdf}</li>
<li>SHA-256: <code>${esc(sha)}</code></li>
<li>Date ReserveWatch first found this report: ${esc(firstSeen(row))}</li>
<li>Token pages: ${tokens || 'None'}</li>
</ul>
${feedBeside(row, feeds)}
<p><a href="${REPORTS_ARCHIVE_PATH}">All archived reports</a> · <a href="/attestations">Attestation registry</a></p>
<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p>
<p class="cite">Cite as: ReserveWatch, ${esc(report.reserveDate)}, ${esc(SITE_URL + path)}</p></div>`,
  };
}

export function reportArchiveLinksHtml(): string {
  const rows = archivedIssuerReports();
  return `<h2 id="report-archive">Report archive</h2>
<p>Each report has a stable page. Older reports stay listed when a newer one arrives.</p>
<ul>${rows.map(row => `<li><a href="${esc(reportPath(row.slug))}">${esc(row.report.issuer)}, ${esc(row.reportMonth)}</a></li>`).join('')}</ul>`;
}
