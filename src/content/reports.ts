// Monthly "State of tokenized commodity reserves" reports.
// Supply figures are frozen in generated JSON (one row per token per chain).
// Freshness is computed at request time from the attestation registry, with
// the report's period-end as the as-of date, so later registry fixes appear.
// Never sum supply across chains or unlike assets. Missing figures are
// "Not measured", never $0. This dataset uses the site reuse note, not CC BY 4.0.

import fs from 'node:fs';
import { ATTESTATION_DISCLAIMER, PUBLIC_RECORD_DISCLAIMER, presentAttestation } from './attestations.js';
import {
  coverageFact,
  dateOr,
  engagementType,
  firmName,
  livePorLabel,
  reportOrSignDate,
  reserveAsOf,
  statedOr,
  tokenMeta,
} from './attestation-fields.js';
import { breadcrumbLd, SITE_URL } from '../seo.js';

export const REPORTS_PATH = '/reports';
export const REPORTS_INDEX_TITLE = 'Tokenized commodity reserve reports · ReserveWatch';
export const REPORTS_INDEX_DESCRIPTION =
  'Monthly dated tables of tokenized commodity reserve facts: on-chain supply per chain, report freshness, and coverage. Not advice.';
export const REUSE_NOTE_URL = 'https://thereservewatch.com/license#reuse-note';
export const REUSE_NOTE_SHORT =
  'Cite and reuse with visible credit and a link back to https://thereservewatch.com. This is not vault data and is not licensed CC BY 4.0. Not investment advice, and ReserveWatch has not audited any vault.';

export interface ReportSupplyRow {
  tokenId: string;
  name: string;
  displayCode: string;
  ledger: string;
  commodity: string;
  /** Null means not measured. Never store 0 as a stand-in for missing data. */
  circulating: number | null;
  circulatingIsMeasuredZero?: boolean;
  asOf: string | null;
  source: string;
}

export interface MonthlyReport {
  id: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  reuse: 'reuse-note';
  notes: string[];
  supplies: ReportSupplyRow[];
}

export interface ReportListItem {
  id: string;
  periodLabel: string;
  periodEnd: string;
  path: string;
}

// An id is listed only when its JSON file exists (loadReport returns null otherwise), so the
// December 2026 issue appears when its file is generated on Jan 1.
const REPORT_IDS = ['2026-11', '2026-12'] as const;

export function reportPath(id: string): string {
  return `${REPORTS_PATH}/${id}`;
}

export function loadReport(id: string): MonthlyReport | null {
  if (!/^\d{4}-\d{2}$/.test(id)) return null;
  try {
    const raw = fs.readFileSync(new URL(`./reports/${id}.json`, import.meta.url), 'utf8');
    const doc = JSON.parse(raw) as MonthlyReport;
    if (doc.id !== id || !Array.isArray(doc.supplies)) return null;
    return doc;
  } catch {
    return null;
  }
}

export function listReports(): ReportListItem[] {
  return REPORT_IDS.map(id => loadReport(id)).filter((doc): doc is MonthlyReport => !!doc)
    .map(doc => ({ id: doc.id, periodLabel: doc.periodLabel, periodEnd: doc.periodEnd, path: reportPath(doc.id) }))
    .sort((a, b) => b.id.localeCompare(a.id));
}

export function supplyCell(row: ReportSupplyRow): string {
  if (row.circulating == null) return 'Not measured';
  if (row.circulating === 0 && row.circulatingIsMeasuredZero) {
    return `0 ${row.displayCode}`;
  }
  if (row.circulating === 0) return 'Not measured';
  return `${row.circulating.toLocaleString('en-US')} ${row.displayCode}`;
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function supplyTablesHtml(report: MonthlyReport): string {
  const ledgers = [...new Set(report.supplies.map(row => row.ledger))];
  return ledgers.map(ledger => {
    const rows = report.supplies.filter(row => row.ledger === ledger);
    const body = rows.map(row => `<tr>
<td><a href="/token/${esc(row.tokenId)}">${esc(row.name)}</a></td>
<td>${esc(row.displayCode)}</td>
<td>${esc(row.commodity)}</td>
<td>${esc(supplyCell(row))}</td>
<td>${esc(row.asOf ?? 'Not measured')}</td>
<td>${esc(row.source)}</td>
</tr>`).join('');
    return `<h3>${esc(ledger)}</h3>
<p class="muted">Figures in this table are ${esc(ledger)} readings only. They are not added to other ledgers or to other asset classes.</p>
<div class="table-wrap"><table>
<tr><th>Token</th><th>Code</th><th>Commodity</th><th>On-chain supply</th><th>As of</th><th>Source</th></tr>
${body}
</table></div>`;
  }).join('');
}

export function freshnessTableHtml(report: MonthlyReport): string {
  const asOf = report.periodEnd;
  const seen = new Set<string>();
  const rows = report.supplies.filter(row => {
    if (seen.has(row.tokenId)) return false;
    seen.add(row.tokenId);
    return true;
  }).map(row => {
    const view = presentAttestation(row.tokenId, asOf);
    const meta = tokenMeta(row.tokenId);
    const reportLink = view.officialReportUrl
      ? `<a href="${esc(view.officialReportUrl)}" target="_blank" rel="noopener">Report</a>`
      : 'Not stated on file';
    return `<tr>
<td><a href="/token/${esc(row.tokenId)}">${esc(meta.name)}</a></td>
<td>${esc(meta.ledger)}</td>
<td>${esc(dateOr(reserveAsOf(view)))}</td>
<td>${esc(dateOr(reportOrSignDate(view)))}</td>
<td>${esc(statedOr(firmName(view)))}</td>
<td>${esc(statedOr(engagementType(view)))}</td>
<td>${esc(view.label)}</td>
<td>${esc(livePorLabel(view))}</td>
<td>${esc(coverageFact(view))}</td>
<td>${reportLink}</td>
</tr>`;
  }).join('');
  return `<h2>Report freshness and coverage as of ${esc(asOf)}</h2>
<p>Freshness is computed from the live attestation registry using ${esc(asOf)} as the as-of date, so later registry corrections appear here. Coverage is the registry's per-network reading and is never added across chains. ${esc(ATTESTATION_DISCLAIMER)}</p>
<div class="table-wrap"><table>
<tr><th>Token</th><th>Ledger</th><th>Reserve as-of date</th><th>Report or letter date</th><th>Independent firm</th><th>Engagement type</th><th>Freshness</th><th>Live PoR feed</th><th>Coverage</th><th>Source</th></tr>
${rows}
</table></div>`;
}

export function reportArticleHtml(report: MonthlyReport): string {
  return `<p class="notice"><b>Short version:</b> This is the ${esc(report.periodLabel)} issue of ReserveWatch's factual report on tokenized commodity reserves. On-chain supply is shown per chain and is never added across ledgers or unlike assets. A missing reading is shown as "Not measured", not as zero. ${esc(ATTESTATION_DISCLAIMER)} This is not investment advice.</p>
<p class="muted">Period ${esc(report.periodStart)} to ${esc(report.periodEnd)}. Generated ${esc(report.generatedAt.slice(0, 10))}. Reuse: ${esc(REUSE_NOTE_SHORT)}</p>
${report.notes.map(note => `<p>${esc(note)}</p>`).join('')}
<h2>On-chain supply by chain</h2>
${supplyTablesHtml(report)}
${freshnessTableHtml(report)}
<p>Download: <a href="${esc(reportPath(report.id) + '.csv')}">CSV</a> · <a href="${esc(reportPath(report.id) + '.json')}">JSON</a>. Both files use the site <a href="/license#reuse-note">reuse note</a>, not a Creative Commons licence.</p>
${report.id === '2026-11' ? '<p>Dataset: State of tokenized commodity reserves, November 2026. Zenodo. <a href="https://doi.org/10.5281/zenodo.24724230">doi:10.5281/zenodo.24724230</a> (CC BY 4.0)</p>' : ''}
<p>See also: <a href="/attestations">Attestation freshness</a> · <a href="/compare/paxg-vs-xaut">PAXG vs XAUT</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a>.</p>
<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p>`;
}

export function reportTitle(report: MonthlyReport): string {
  // "Nov 2026 commodity reserve report · ReserveWatch" is 48 characters.
  const [year, month] = report.id.split('-');
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1] ?? report.id;
  return `${mon} ${year} commodity reserve report · ReserveWatch`;
}

export function reportDescription(report: MonthlyReport): string {
  return `${report.periodLabel} dated tables of tokenized commodity supply per chain, report freshness, and coverage. Not a rating or a vault check.`;
}

export function reportPageModel(report: MonthlyReport) {
  const path = reportPath(report.id);
  return {
    title: reportTitle(report),
    description: reportDescription(report),
    path,
    ogType: 'article' as const,
    jsonLd: [
      breadcrumbLd([
        { name: 'ReserveWatch', path: '/' },
        { name: 'Reports', path: REPORTS_PATH },
        { name: report.periodLabel, path },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'Dataset',
        name: `State of tokenized commodity reserves, ${report.periodLabel}`,
        description: reportDescription(report),
        url: SITE_URL + path,
        license: SITE_URL + '/license',
        creator: { '@id': SITE_URL + '/#organization' },
        isAccessibleForFree: true,
        inLanguage: 'en',
        datePublished: report.generatedAt.slice(0, 10),
        temporalCoverage: `${report.periodStart}/${report.periodEnd}`,
        distribution: [
          { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE_URL + path + '.csv' },
          { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + path + '.json' },
        ],
        ...(report.id === '2026-11' ? {
          sameAs: 'https://doi.org/10.5281/zenodo.24724230',
          citation: 'State of tokenized commodity reserves, November 2026. Zenodo. https://doi.org/10.5281/zenodo.24724230',
        } : {}),
      },
    ],
    h1: `State of tokenized commodity reserves, ${report.periodLabel}`,
    bodyInner: reportArticleHtml(report),
  };
}

export function reportsIndexHtml(items = listReports()): string {
  const list = items.length
    ? `<ul>${items.map(item => `<li><a href="${esc(item.path)}"><b>${esc(item.periodLabel)}</b></a> — period ended ${esc(item.periodEnd)}</li>`).join('')}</ul>`
    : '<p>No monthly reports have been generated yet.</p>';
  return `<p class="notice">These reports are dated factual tables of tokenized commodity reserves. Supply is listed per chain and is never added across ledgers or unlike assets. Missing readings are "Not measured". ${esc(ATTESTATION_DISCLAIMER)} Not investment advice.</p>
${list}
<p>Reuse follows the site <a href="/license#reuse-note">reuse note</a>, not a Creative Commons licence. Vault data, when published, is licensed separately.</p>`;
}

export function reportJsonPayload(report: MonthlyReport) {
  const asOf = report.periodEnd;
  const freshness = report.supplies.map(row => {
    const view = presentAttestation(row.tokenId, asOf);
    return {
      tokenId: row.tokenId,
      ledger: tokenMeta(row.tokenId).ledger,
      reserveDate: reserveAsOf(view),
      reportDate: reportOrSignDate(view),
      reportSignedDate: reportOrSignDate(view),
      independentFirm: firmName(view),
      accountingFirm: firmName(view),
      engagementType: engagementType(view),
      freshness: view.label,
      livePorFeed: view.livePorFeed,
      coverage: coverageFact(view),
      officialReportUrl: view.officialReportUrl,
    };
  });
  return {
    id: report.id,
    periodLabel: report.periodLabel,
    periodStart: report.periodStart,
    periodEnd: report.periodEnd,
    generatedAt: report.generatedAt,
    license: 'ReserveWatch reuse note',
    licenseUrl: REUSE_NOTE_URL,
    reuseNote: REUSE_NOTE_SHORT,
    disclaimer: PUBLIC_RECORD_DISCLAIMER,
    supplies: report.supplies.map(row => ({
      ...row,
      circulatingDisplay: supplyCell(row),
    })),
    freshness,
  };
}

export function reportCsv(report: MonthlyReport): string {
  const asOf = report.periodEnd;
  const header = [
    'section', 'tokenId', 'name', 'displayCode', 'ledger', 'commodity',
    'circulating', 'circulatingDisplay', 'supplyAsOf', 'supplySource',
    'reserveDate', 'reportDate', 'accountingFirm', 'engagementType',
    'freshness', 'livePorFeed', 'coverage', 'officialReportUrl',
  ];
  const lines = [
    `# State of tokenized commodity reserves, ${report.periodLabel}`,
    `# ReserveWatch reuse note. ${REUSE_NOTE_SHORT}`,
    `# Period ${report.periodStart} to ${report.periodEnd}. Freshness as of ${asOf}.`,
    header.join(','),
  ];
  const q = (value: unknown) => {
    const text = value == null ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  for (const row of report.supplies) {
    const view = presentAttestation(row.tokenId, asOf);
    lines.push([
      'supply-and-freshness',
      row.tokenId,
      row.name,
      row.displayCode,
      row.ledger,
      row.commodity,
      row.circulating == null ? '' : String(row.circulating),
      supplyCell(row),
      row.asOf ?? '',
      row.source,
      reserveAsOf(view) ?? '',
      reportOrSignDate(view) ?? '',
      firmName(view) ?? '',
      engagementType(view) ?? '',
      view.label,
      view.livePorFeed ? 'Yes' : 'No',
      coverageFact(view),
      view.officialReportUrl ?? '',
    ].map(q).join(','));
  }
  return lines.join('\n') + '\n';
}
