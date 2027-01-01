// English-only /genius-act pages, JSON, and CSV. Isolated from es/ja/ko hreflang.
import {
  COVERAGE_FROM_PDF_RULE,
  FEDERAL_NON_AFFILIATION,
  GENIUS_ACT_API_PATH,
  GENIUS_ACT_CHECKED,
  GENIUS_ACT_CSV_PATH,
  GENIUS_ACT_DISCLAIMER,
  GENIUS_ACT_PATH,
  GENIUS_CORRECTIONS,
  GENIUS_EXCLUDED,
  GENIUS_ISSUERS,
  GENIUS_WATCHLIST,
  OCC_APPLICATION_ROWS,
  OCC_STATUS_CHECKED,
  OCC_STATUS_SHA256,
  OCC_STATUS_URL,
  OCC_TABLE1_ROWS,
  OCC_WAIVER_ROWS,
  ONCHAIN_PARTIAL_LABEL,
  TREASURY_SAFE_HARBOR,
  UNIT_TRAP_NOTE,
  WEEKEND_DEADLINE_NOTE,
  formatTokens,
  formatUsdWhole,
  geniusIssuerById,
  geniusIssuerPath,
  pdfCoveragePct,
  type GeniusIssuer,
} from './content/genius-act.js';
import { breadcrumbLd, SITE_URL } from './seo.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const GENIUS_HUB_TITLE = 'GENIUS Act baseline readiness · ReserveWatch';
export const GENIUS_HUB_DESCRIPTION =
  'Baseline readiness matrix for eight U.S. stablecoin issuers. Figures come from issuer PDFs. Not a grade and not investment advice.';

function cite(path: string): string {
  return `<p class="cite">Cite as: ReserveWatch, ${esc(GENIUS_ACT_CHECKED)}, ${esc(SITE_URL + path)}</p>`;
}

function notices(): string {
  return `<p class="notice">${esc(GENIUS_ACT_DISCLAIMER)}</p>
<p class="notice">${esc(FEDERAL_NON_AFFILIATION)}</p>`;
}

function coverageLabel(issuer: GeniusIssuer): string {
  const pct = pdfCoveragePct(issuer.report.reservesUsd, issuer.report.tokensOutstanding);
  if (pct == null) return 'Not measured';
  return `${pct.toFixed(4)}% from the two PDF figures on ${issuer.report.reserveDate}`;
}

function hubTable(): string {
  const rows = GENIUS_ISSUERS.map(issuer => `<tr>
<td><a href="${esc(geniusIssuerPath(issuer.id))}">${esc(issuer.ticker)}</a></td>
<td>${esc(issuer.legalEntity)}</td>
<td>${esc(issuer.regulator)}</td>
<td>${esc(issuer.report.reserveDate)}</td>
<td>${esc(formatTokens(issuer.report.tokensOutstanding))}</td>
<td>${esc(formatUsdWhole(issuer.report.reservesUsd))}</td>
<td>${esc(coverageLabel(issuer))}</td>
<td>Not measured</td>
</tr>`).join('');
  return `<div class="table-wrap"><table>
<thead><tr><th>Ticker</th><th>Legal entity</th><th>Regulator</th><th>PDF as-of</th><th>PDF tokens</th><th>PDF reserves</th><th>PDF coverage</th><th>${esc(ONCHAIN_PARTIAL_LABEL)}</th></tr></thead>
<tbody>${rows}</tbody></table></div>`;
}

function occTables(): string {
  const waivers = OCC_WAIVER_ROWS.map(r => `<tr><td>${esc(r.dateReceived)}</td><td>${esc(r.applicant)}</td><td>${esc(r.status)}</td></tr>`).join('');
  const apps = OCC_APPLICATION_ROWS.map(r => `<tr><td>${esc(r.dateReceived)}</td><td>${esc(r.applicant)}</td><td>${esc(r.applicationType)}</td><td>${esc(r.status)}</td></tr>`).join('');
  return `<h2 id="occ-status">OCC application and waiver status</h2>
<p>Mirrored from the OCC GENIUS Act page on ${esc(OCC_STATUS_CHECKED)}. Source: <a href="${esc(OCC_STATUS_URL)}">${esc(OCC_STATUS_URL)}</a>. Page SHA-256 ${esc(OCC_STATUS_SHA256)}. Status words are the OCC's, not a ReserveWatch finding.</p>
<h3>Waiver requests</h3>
<div class="table-wrap"><table><thead><tr><th>Date received</th><th>Applicant</th><th>Status</th></tr></thead><tbody>${waivers}</tbody></table></div>
<h3>Payment stablecoin applications</h3>
<div class="table-wrap"><table><thead><tr><th>Date received</th><th>Applicant</th><th>Application type</th><th>Status</th></tr></thead><tbody>${apps}</tbody></table></div>`;
}

function redemptionTable(): string {
  const rows = GENIUS_ISSUERS.map(issuer => `<tr>
<td><a href="${esc(geniusIssuerPath(issuer.id))}">${esc(issuer.ticker)}</a></td>
<td><a href="${esc(issuer.redemption.policyUrl)}">Policy</a></td>
<td>${issuer.redemption.feeUrl ? `<a href="${esc(issuer.redemption.feeUrl)}">Fee page</a>` : 'Not published'}</td>
<td>${esc(issuer.redemption.observedDate)}</td>
<td>${esc(issuer.redemption.htmlSha256 ?? 'Not measured')}</td>
<td>${issuer.redemption.standalone1512PageLive ? 'Observed' : 'Not observed'}</td>
</tr>`).join('');
  return `<h2 id="redemption">Redemption policy and fee snapshot</h2>
<p>Curated snapshot observed ${esc(GENIUS_ACT_CHECKED)}. This is not a daily HTML diff. A missing fee page is Not published. SHA-256 is of the fetched HTML or PDF bytes when a plain document was available.</p>
<div class="table-wrap"><table><thead><tr><th>Ticker</th><th>Policy</th><th>Fees</th><th>Observed</th><th>Policy SHA-256</th><th>Standalone § 15.12 page</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function geniusActHubHtml(): string {
  const excluded = GENIUS_EXCLUDED.map(row => `<li><b>${esc(row.ticker)}</b> — ${esc(row.reason)}</li>`).join('');
  const watch = GENIUS_WATCHLIST.map(row => `<li><b>${esc(row.ticker)}</b> — ${esc(row.note)}</li>`).join('');
  const pending = GENIUS_ISSUERS.flatMap(issuer => issuer.report.pendingManualQa.map(note => `<li>${esc(issuer.ticker)}: ${esc(note)}</li>`)).join('');
  const corrections = GENIUS_CORRECTIONS.length
    ? `<ul>${GENIUS_CORRECTIONS.map(c => `<li>${esc(c.date)} · ${esc(c.field)}: ${esc(c.was)} → ${esc(c.now)}</li>`).join('')}</ul>`
    : '<p>No corrections on this snapshot. Later fixes will be listed here and on the site corrections log.</p>';
  return `<div class="legal legal-wide">
<h1>GENIUS Act baseline readiness matrix</h1>
<p class="cite-summary">Eight U.S. issuers, keyed by legal entity and contract. Each row quotes the latest issuer PDF on file as of ${esc(GENIUS_ACT_CHECKED)}. ${esc(COVERAGE_FROM_PDF_RULE)}</p>
${notices()}
<p>JSON: <a href="${esc(GENIUS_ACT_API_PATH)}">${esc(GENIUS_ACT_API_PATH)}</a> · CSV: <a href="${esc(GENIUS_ACT_CSV_PATH)}">${esc(GENIUS_ACT_CSV_PATH)}</a> · Corrections: <a href="/corrections">/corrections</a></p>
${hubTable()}
<p>${esc(ONCHAIN_PARTIAL_LABEL)} is Not measured on this v1 snapshot. ReserveWatch does not add supplies across ledgers, and it does not compare a partial on-chain sum with total attested reserves.</p>
<p>${esc(UNIT_TRAP_NOTE)}</p>
<p>${esc(WEEKEND_DEADLINE_NOTE)}</p>
<p>FDIC 12 C.F.R. § 350.4(h) uses close of business, not noon, and the FDIC rule has no OCC 5% daily liquidity floor. Each issuer row names its own regulator and deadline. No issuer on this v1 roster is tagged as an FDIC Table 1 filer.</p>
<h2 id="treasury-cap">Treasury $10 billion / 200% state transitional-window watch</h2>
<p>${esc(TREASURY_SAFE_HARBOR.summary)} Press release: <a href="${esc(TREASURY_SAFE_HARBOR.sourceUrl)}">${esc(TREASURY_SAFE_HARBOR.sourceUrl)}</a> (${esc(TREASURY_SAFE_HARBOR.date)}). Rule PDF: <a href="${esc(TREASURY_SAFE_HARBOR.rulePdfUrl)}">${esc(TREASURY_SAFE_HARBOR.rulePdfUrl)}</a>. PDF SHA-256 ${esc(TREASURY_SAFE_HARBOR.rulePdfSha256)}.</p>
${redemptionTable()}
${occTables()}
<h2 id="cut">Cut from v1</h2>
<ul>${excluded}</ul>
<h2 id="watchlist">v1.5 watchlist</h2>
<ul>${watch}</ul>
<h2 id="qa">Pending manual QA</h2>
<ul>${pending || '<li>None listed.</li>'}</ul>
<h2 id="corrections">Corrections</h2>
${corrections}
${cite(GENIUS_ACT_PATH)}
</div>`;
}

function table1Html(issuer: GeniusIssuer): string {
  const rows = OCC_TABLE1_ROWS.map(meta => {
    const cell = issuer.table1.find(row => row.rowId === meta.id);
    return `<tr><td>${esc(meta.label)}</td><td>${esc(cell?.issuerLine ?? 'Not in latest PDF')}</td><td>${esc(cell?.amount ?? 'Not measured')}</td><td>${esc(cell?.geographicLocation ?? 'Not in latest PDF')}</td><td>${esc(cell?.averageTenor ?? 'Not in latest PDF')}</td></tr>`;
  }).join('');
  return `<div class="table-wrap"><table><thead><tr><th>OCC Table 1 row</th><th>Issuer PDF line</th><th>Amount</th><th>Geographic location</th><th>Average tenor</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function geniusActIssuerHtml(id: string): string | null {
  const issuer = geniusIssuerById(id);
  if (!issuer) return null;
  const contracts = issuer.contracts.map(c => {
    const source = /^https?:\/\//i.test(c.sourceUrl)
      ? `<a href="${esc(c.sourceUrl)}">source</a>`
      : esc(c.sourceUrl);
    return `<li>${esc(c.ledger)}: <code>${esc(c.address)}</code> · ${source}</li>`;
  }).join('');
  const notes = issuer.notes.map(n => `<li>${esc(n)}</li>`).join('');
  const qa = issuer.report.pendingManualQa.map(n => `<li>${esc(n)}</li>`).join('');
  const images = issuer.report.imageOnlyNotes.map(n => `<li>${esc(n)}</li>`).join('');
  return `<div class="legal legal-wide">
<h1>${esc(issuer.displayName)} (${esc(issuer.ticker)})</h1>
<p class="cite-summary">${esc(issuer.legalEntity)}. Keyed by legal entity and contract, not by ticker alone. Snapshot ${esc(GENIUS_ACT_CHECKED)}.</p>
${notices()}
<p><a href="${esc(GENIUS_ACT_PATH)}">All eight issuers</a> · JSON: <a href="${esc(GENIUS_ACT_API_PATH)}/${esc(issuer.id)}">${esc(GENIUS_ACT_API_PATH)}/${esc(issuer.id)}</a></p>
${issuer.tickerCollision ? `<p class="notice">${esc(issuer.tickerCollision)}</p>` : ''}
<h2>Issuer and regulator</h2>
<ul>
<li>Legal entity: ${esc(issuer.legalEntity)}</li>
<li>Regulator: ${esc(issuer.regulator)}</li>
<li>${esc(issuer.regulatorNote)}</li>
<li>Monthly deadline on this snapshot: ${esc(issuer.monthlyDeadline)}</li>
</ul>
<h2>Contracts on the four tracked ledgers</h2>
<ul>${contracts}</ul>
<p>${esc(ONCHAIN_PARTIAL_LABEL)}: Not measured. A missing reading is never shown as zero.</p>
<h2>Latest issuer PDF</h2>
<ul>
<li>Reserve as-of date: ${esc(issuer.report.reserveDate)}${issuer.report.otherSnapshotDates.length ? ` (also ${esc(issuer.report.otherSnapshotDates.join(', '))})` : ''}</li>
<li>Report signed: ${esc(issuer.report.reportSignedDate)}</li>
<li>Engagement: ${esc(issuer.report.engagementType)}</li>
<li>Firm: ${esc(issuer.report.independentFirm)}</li>
<li>Unit in the PDF: ${esc(issuer.report.unitInPdf)}</li>
<li>${esc(issuer.report.tokensLabel)}: ${esc(formatTokens(issuer.report.tokensOutstanding))}</li>
<li>${esc(issuer.report.reservesLabel)}: ${esc(formatUsdWhole(issuer.report.reservesUsd))}</li>
<li>PDF coverage: ${esc(coverageLabel(issuer))}</li>
<li>Report page: <a href="${esc(issuer.report.reportPageUrl)}">${esc(issuer.report.reportPageUrl)}</a></li>
<li>PDF: <a href="${esc(issuer.report.sourcePdfUrl)}">${esc(issuer.report.sourcePdfUrl)}</a></li>
<li>PDF SHA-256: <code>${esc(issuer.report.sourcePdfSha256)}</code></li>
</ul>
<p>${esc(COVERAGE_FROM_PDF_RULE)}</p>
<p>${esc(UNIT_TRAP_NOTE)}</p>
${issuer.report.imageOnlyLetterhead ? `<h2>Image-only pages</h2><ul>${images}</ul>` : ''}
<h2>OCC Table 1 baseline mapping</h2>
<p>Each row maps the latest issuer PDF against 12 C.F.R. § 15.11(e) Table 1. A missing row is Not measured or Not in latest PDF. This is a mapping, not a compliance finding. Geographic location and average tenor stay as printed; most current PDFs do not use the OCC template.</p>
${table1Html(issuer)}
<h2>Redemption and fees</h2>
<ul>
<li>Policy: <a href="${esc(issuer.redemption.policyUrl)}">${esc(issuer.redemption.policyUrl)}</a></li>
<li>${esc(issuer.redemption.policySummary)}</li>
<li>Fees: ${esc(issuer.redemption.feeSummary)}</li>
<li>Observed: ${esc(issuer.redemption.observedDate)}</li>
<li>Standalone § 15.12(b)/(e) page live: ${issuer.redemption.standalone1512PageLive ? 'Observed' : 'Not observed'}</li>
</ul>
${issuer.stateCapWatch ? `<h2>State transitional-window watch</h2><p>${esc(issuer.stateCapWatch)}</p>` : ''}
${notes ? `<h2>Notes</h2><ul>${notes}</ul>` : ''}
${qa ? `<h2>Pending manual QA</h2><ul>${qa}</ul>` : ''}
${cite(geniusIssuerPath(issuer.id))}
</div>`;
}

export function geniusActHubPage() {
  return {
    title: GENIUS_HUB_TITLE,
    description: GENIUS_HUB_DESCRIPTION,
    path: GENIUS_ACT_PATH,
    jsonLd: [breadcrumbLd([{ name: 'ReserveWatch', path: '/' }, { name: 'GENIUS Act baseline', path: GENIUS_ACT_PATH }])],
    body: geniusActHubHtml(),
  };
}

export function geniusActIssuerPage(id: string) {
  const issuer = geniusIssuerById(id);
  const body = geniusActIssuerHtml(id);
  if (!issuer || !body) return null;
  const title = `${issuer.ticker} GENIUS Act baseline · ReserveWatch`;
  const description = `${issuer.legalEntity} ${issuer.ticker} baseline from the issuer PDF as of ${issuer.report.reserveDate}. Not a grade and not investment advice.`.slice(0, 155);
  return {
    title,
    description,
    path: geniusIssuerPath(issuer.id),
    jsonLd: [breadcrumbLd([
      { name: 'ReserveWatch', path: '/' },
      { name: 'GENIUS Act baseline', path: GENIUS_ACT_PATH },
      { name: issuer.ticker, path: geniusIssuerPath(issuer.id) },
    ])],
    body,
  };
}

function publicIssuer(issuer: GeniusIssuer) {
  const pct = pdfCoveragePct(issuer.report.reservesUsd, issuer.report.tokensOutstanding);
  return {
    id: issuer.id,
    ticker: issuer.ticker,
    displayName: issuer.displayName,
    legalEntity: issuer.legalEntity,
    regulator: issuer.regulator,
    regulatorNote: issuer.regulatorNote,
    monthlyDeadline: issuer.monthlyDeadline,
    tickerCollision: issuer.tickerCollision,
    contracts: issuer.contracts,
    report: issuer.report,
    pdfCoveragePct: pct,
    pdfCoverageLabel: coverageLabel(issuer),
    onchainSupplyPartial4Ledgers: null,
    onchainSupplyLabel: 'Not measured',
    onchainScope: ONCHAIN_PARTIAL_LABEL,
    table1: issuer.table1,
    redemption: issuer.redemption,
    stateCapWatch: issuer.stateCapWatch,
    notes: issuer.notes,
    canonicalUrl: `${SITE_URL}${geniusIssuerPath(issuer.id)}`,
  };
}

export function geniusActPayload() {
  return {
    checkedDate: GENIUS_ACT_CHECKED,
    canonicalUrl: `${SITE_URL}${GENIUS_ACT_PATH}`,
    csvUrl: `${SITE_URL}${GENIUS_ACT_CSV_PATH}`,
    disclaimer: GENIUS_ACT_DISCLAIMER,
    federalNonAffiliation: FEDERAL_NON_AFFILIATION,
    coverageRule: COVERAGE_FROM_PDF_RULE,
    unitTrapNote: UNIT_TRAP_NOTE,
    weekendDeadlineNote: WEEKEND_DEADLINE_NOTE,
    onchainScope: ONCHAIN_PARTIAL_LABEL,
    excluded: GENIUS_EXCLUDED,
    watchlist: GENIUS_WATCHLIST,
    treasurySafeHarbor: TREASURY_SAFE_HARBOR,
    occ: {
      checkedDate: OCC_STATUS_CHECKED,
      sourceUrl: OCC_STATUS_URL,
      pageSha256: OCC_STATUS_SHA256,
      waivers: OCC_WAIVER_ROWS,
      applications: OCC_APPLICATION_ROWS,
    },
    corrections: GENIUS_CORRECTIONS,
    issuers: GENIUS_ISSUERS.map(publicIssuer),
  };
}

export function geniusActIssuerPayload(id: string) {
  const issuer = geniusIssuerById(id);
  if (!issuer) return null;
  return {
    checkedDate: GENIUS_ACT_CHECKED,
    disclaimer: GENIUS_ACT_DISCLAIMER,
    federalNonAffiliation: FEDERAL_NON_AFFILIATION,
    coverageRule: COVERAGE_FROM_PDF_RULE,
    issuer: publicIssuer(issuer),
  };
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function geniusActCsv(): string {
  const header = ['id', 'ticker', 'legal_entity', 'regulator', 'pdf_as_of', 'pdf_tokens', 'pdf_reserves_usd', 'pdf_coverage_pct', 'onchain_partial_4_ledgers', 'pdf_sha256', 'pdf_url'];
  const lines = [header.join(',')];
  for (const issuer of GENIUS_ISSUERS) {
    const pct = pdfCoveragePct(issuer.report.reservesUsd, issuer.report.tokensOutstanding);
    lines.push([
      issuer.id,
      issuer.ticker,
      issuer.legalEntity,
      issuer.regulator,
      issuer.report.reserveDate,
      String(issuer.report.tokensOutstanding),
      String(issuer.report.reservesUsd),
      pct == null ? 'Not measured' : pct.toFixed(4),
      'Not measured',
      issuer.report.sourcePdfSha256,
      issuer.report.sourcePdfUrl,
    ].map(csvEscape).join(','));
  }
  return lines.join('\n') + '\n';
}
