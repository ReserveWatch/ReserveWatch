// Report calendar: for each token with an issuer report on file, the last report date and the next
// date a report is expected under the registry rule. The rule is arithmetic on the issuer's own stated
// cadence plus a per-network publication grace. It is not a finding about any reserve.
// Nothing here is a grade, a score, or a safety label. A missing date stays "Not computed".

import {
  addDays, ageDays, ATTESTATION_CHECKED, ATTESTATION_DISCLAIMER, PUBLIC_RECORD_DISCLAIMER, REGISTRY_ONLY_TOKENS, REPORT_GRACE_DAYS,
  presentAttestations, presentRegistryOnly, type FreshnessView,
} from './attestations.js';
import { tokenMeta } from './attestation-fields.js';

export const CALENDAR_PATH = '/attestations/calendar';
export const CALENDAR_ICS_PATH = '/attestations/calendar.ics';
export const CALENDAR_API_PATH = '/api/attestations/calendar';
export const CALENDAR_TITLE = 'Commodity token report calendar · ReserveWatch';
export const CALENDAR_H1 = 'Commodity token report calendar';
export const CALENDAR_DESCRIPTION =
  "Each tracked token's last issuer report date and the next report date expected under a per-network 45-day grace rule. Not advice.";

/** The rule in plain words. Shown on the page, in the JSON, and in each calendar event. */
export const CALENDAR_RULE_PLAIN =
  `For each token, ReserveWatch takes the reserve date of the issuer's latest published report, adds the number of days the issuer itself says it reports (its stated cadence), ` +
  `and then adds ${REPORT_GRACE_DAYS} days for the report to be signed and posted. The result is the "next report expected by" date. ` +
  'If the issuer states no cadence, no date is computed. The clock is per token and per network: a report that counts tokens on several networks gives each network its own row, and supply is never added across networks. ' +
  `"Overdue per issuer's stated cadence" appears only when today is after the computed date. It is arithmetic on the issuer's own schedule. It says nothing about the reserves.`;

export interface CalendarRow {
  tokenId: string;
  name: string;
  ledger: string;
  /** True when ReserveWatch does not read the token on-chain and has no token page. */
  registryOnly: boolean;
  issuer: string;
  lastReserveDate: string | null;
  lastReportSignedDate: string | null;
  statedCadenceDays: number | null;
  cadenceStatement: string | null;
  /** Reserve date + stated cadence. The date the issuer's own schedule points to for the next "as of". */
  nextReserveDate: string | null;
  graceDays: number;
  /** Next reserve date + grace. */
  nextReportExpectedBy: string | null;
  /** Whole days from today to nextReportExpectedBy. Negative when it has passed. */
  daysUntilExpectedBy: number | null;
  status: string;
  statusLabel: string;
  /** Factual sentence shown under the status, for example that no newer report is listed on the issuer's page. */
  statusDetail: string | null;
  sourcePdfUrl: string | null;
  sourcePdfSha256: string | null;
  reportPageUrl: string | null;
  /** How the row was read, when a step could not be done. */
  registryNote: string | null;
}

function rowOf(view: FreshnessView, registryOnly: boolean, asOf: string): CalendarRow {
  const meta = registryOnly
    ? (() => { const r = REGISTRY_ONLY_TOKENS.find(x => x.tokenId === view.tokenId)!; return { name: r.name, ledger: r.ledger }; })()
    : tokenMeta(view.tokenId);
  const nextReserve = view.reserveDate && view.cadenceDays && view.cadenceDays > 0 ? addDays(view.reserveDate, view.cadenceDays) : null;
  return {
    tokenId: view.tokenId,
    name: meta.name,
    ledger: meta.ledger,
    registryOnly,
    issuer: view.issuer,
    lastReserveDate: view.reserveDate,
    lastReportSignedDate: view.reportSignedDate,
    statedCadenceDays: view.cadenceDays,
    cadenceStatement: view.cadenceStatement,
    nextReserveDate: nextReserve,
    graceDays: REPORT_GRACE_DAYS,
    nextReportExpectedBy: view.nextReportExpectedBy,
    daysUntilExpectedBy: view.nextReportExpectedBy ? ageDays(asOf, view.nextReportExpectedBy) : null,
    status: view.status,
    statusLabel: view.label,
    statusDetail: view.statusDetail ?? null,
    sourcePdfUrl: view.sourcePdfUrl,
    sourcePdfSha256: view.sourcePdfSha256,
    reportPageUrl: view.reportPageUrl,
    registryNote: view.registryNote ?? null,
  };
}

export interface CalendarData {
  asOf: string;
  registryCheckedDate: string;
  graceDays: number;
  rule: string;
  /** Rows with a computed date, soonest first. */
  dated: CalendarRow[];
  /** Rows with a report on file but no stated cadence, so no date is computed. */
  undatedWithReport: CalendarRow[];
  /** Tracked tokens with no dated report on file. */
  noReport: CalendarRow[];
}

export function calendarData(asOf = new Date().toISOString().slice(0, 10), views = presentAttestations(asOf), only = presentRegistryOnly(asOf)): CalendarData {
  const rows = [...views.map(v => rowOf(v, false, asOf)), ...only.map(v => rowOf(v, true, asOf))];
  const dated = rows.filter(r => r.nextReportExpectedBy).sort((a, b) => a.nextReportExpectedBy!.localeCompare(b.nextReportExpectedBy!) || a.name.localeCompare(b.name));
  const undatedWithReport = rows.filter(r => !r.nextReportExpectedBy && r.lastReserveDate);
  const noReport = rows.filter(r => !r.lastReserveDate);
  return { asOf, registryCheckedDate: ATTESTATION_CHECKED, graceDays: REPORT_GRACE_DAYS, rule: CALENDAR_RULE_PLAIN, dated, undatedWithReport, noReport };
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const shortHash = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

function untilText(days: number | null): string {
  if (days == null) return 'Not computed';
  if (days === 0) return 'Today';
  return days > 0 ? `In ${days} day${days === 1 ? '' : 's'}` : `${-days} day${days === -1 ? '' : 's'} ago`;
}

function nameCell(r: CalendarRow): string {
  return r.registryOnly ? esc(r.name) : `<a href="/token/${esc(r.tokenId)}">${esc(r.name)}</a>`;
}

function sourceCell(r: { sourcePdfUrl: string | null; sourcePdfSha256: string | null; reportPageUrl: string | null }): string {
  const isPdf = /\.pdf($|\?)/i.test(r.sourcePdfUrl ?? '');
  const pdf = r.sourcePdfUrl ? `<a href="${esc(r.sourcePdfUrl)}" target="_blank" rel="noopener">${isPdf ? 'PDF' : 'Source'}</a>${isPdf ? (r.sourcePdfSha256 ? `<div class="muted"><code title="${esc(r.sourcePdfSha256)}">${esc(shortHash(r.sourcePdfSha256))}</code></div>` : '<div class="muted">SHA-256 not stored</div>') : ''}` : '';
  const page = r.reportPageUrl && r.reportPageUrl !== r.sourcePdfUrl ? `<div><a href="${esc(r.reportPageUrl)}" target="_blank" rel="noopener">Issuer page</a></div>` : '';
  return pdf || page ? `${pdf}${page}` : '—';
}

export function calendarBodyHtml(data: CalendarData): string {
  const head = ['Token', 'Ledger', 'Issuer', 'Last reserve date (as of)', 'Last report signed', 'Stated cadence, days', 'Next reserve date', `Next report expected by (+${data.graceDays} days)`, `From ${data.asOf}`, 'Status', 'Source'];
  const datedRows = data.dated.map(r => `<tr><td>${nameCell(r)}</td><td>${esc(r.ledger)}</td><td>${esc(r.issuer)}</td><td>${esc(r.lastReserveDate)}</td><td>${esc(r.lastReportSignedDate ?? '—')}</td><td>${esc(r.statedCadenceDays)}</td><td>${esc(r.nextReserveDate ?? 'Not computed')}</td><td><b>${esc(r.nextReportExpectedBy)}</b></td><td>${esc(untilText(r.daysUntilExpectedBy))}</td><td>${esc(r.statusLabel)}${r.statusDetail ? `<div class="muted">${esc(r.statusDetail)}</div>` : ''}</td><td>${sourceCell(r)}</td></tr>`).join('');
  const undatedRows = data.undatedWithReport.map(r => `<tr><td>${nameCell(r)}</td><td>${esc(r.ledger)}</td><td>${esc(r.issuer)}</td><td>${esc(r.lastReserveDate)}</td><td>${esc(r.lastReportSignedDate ?? '—')}</td><td>Not stated</td><td>Not computed</td><td>Not computed</td><td>—</td><td>${esc(r.statusLabel)}${r.statusDetail ? `<div class="muted">${esc(r.statusDetail)}</div>` : ''}</td><td>${sourceCell(r)}</td></tr>`).join('');
  const none = data.noReport.map(r => `<li>${nameCell(r)} <span class="muted">· ${esc(r.ledger)} · ${esc(r.issuer)}${r.statedCadenceDays ? ` · issuer says reports are every ${esc(r.statedCadenceDays)} days, but no dated report is on file` : ''}</span></li>`).join('');
  const notes = [...data.dated, ...data.undatedWithReport].filter(r => r.registryNote);
  const noteHtml = notes.length
    ? `<h2 id="notes">Notes on how some rows were read</h2><ul>${[...new Map(notes.map(r => [r.issuer.replace(/ \((KAU|KAG)\)$/, ''), r])).values()].map(r => `<li><b>${esc(r.issuer.replace(/ \((KAU|KAG)\)$/, ''))}.</b> ${esc(r.registryNote)}</li>`).join('')}</ul>`
    : '';
  const pax = data.dated.find(r => r.tokenId === 'ethereum-paxg');
  const example = pax && pax.statedCadenceDays && pax.nextReserveDate
    ? `<p><b>Worked example.</b> Paxos' latest PAXG report has a reserve date of ${esc(pax.lastReserveDate)}. Paxos says it publishes monthly, which is stored as ${esc(pax.statedCadenceDays)} days, so the next reserve date is ${esc(pax.nextReserveDate)}. Adding the ${data.graceDays}-day grace gives ${esc(pax.nextReportExpectedBy)}.</p>`
    : '';
  return `<p class="cite-summary">For each token with an issuer report on file, this page lists the date of the last report and the date the next one is expected under one published rule. The dates come from the issuer's own pages and PDFs. ${esc(ATTESTATION_DISCLAIMER)}</p>
<p class="muted">Registry checked ${esc(data.registryCheckedDate)}. Day counts are computed on ${esc(data.asOf)}. Subscribe: <a href="${CALENDAR_ICS_PATH}">calendar file (.ics)</a> · JSON: <a href="${CALENDAR_API_PATH}">${CALENDAR_API_PATH}</a></p>
<h2 id="rule">How the next date is computed</h2>
<p>${esc(CALENDAR_RULE_PLAIN)}</p>
${example}
<ul>
<li><b>Why 45 days.</b> On 2026-12-01 four issuers' latest reports were signed 17 to 30 days after their reserve date, Kinesis' latest letter is dated 44 days after its reserve date, and VNX's was signed 82 days after. Forty-five days covers the usual lag without hiding a missed cycle for long.</li>
<li><b>Per network.</b> Each network is its own row with its own dates. A report that gives one figure for all networks is shown as the issuer states it and is not split or added up by ReserveWatch.</li>
<li><b>Other trackers.</b> Some trackers use a longer grace, such as 60 days, and add networks together. Their dates can differ from these. The rule on this page is the one ReserveWatch uses everywhere.</li>
<li><b>What a past date means.</b> If the date has passed, the row says "Overdue per issuer's stated cadence". Either no newer report was found on the issuer's pages at the last check, or the check could not read the page (see the notes below). A newer report is added only after a person reads the PDF.</li>
</ul>
<h2 id="calendar">Next report dates</h2>
<div class="table-wrap"><table><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${datedRows}${undatedRows}</table></div>
<p class="muted">Rows are sorted by the next expected date. Rows without a stated cadence have no computed date. Tokens marked as not read on-chain have an issuer report on file but no ReserveWatch token page or supply reading.</p>
${noteHtml}
<h2 id="no-report">No dated report on file</h2>
<p>These tracked tokens have no issuer-published reserve report that ReserveWatch has found, so no date is computed. Not published or not found is shown as "Not measured", never as zero.</p>
<ul>${none}</ul>
<p>See also: <a href="/attestations">Attestation registry</a> · <a href="/corrections">Corrections log</a> · <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/methodology">Methodology</a>.</p>
<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p>`;
}

/** iCalendar feed. One all-day event per computed "next report expected by" date. */
export function calendarIcs(data: CalendarData, siteUrl: string): string {
  const fold = (line: string) => line.length <= 73 ? line : line.match(/.{1,73}/g)!.join('\r\n ');
  const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const stamp = `${data.registryCheckedDate.replace(/-/g, '')}T000000Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ReserveWatch//Report calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:ReserveWatch issuer report dates'];
  for (const r of data.dated) {
    const day = r.nextReportExpectedBy!.replace(/-/g, '');
    const end = addDays(r.nextReportExpectedBy!, 1).replace(/-/g, '');
    const desc = `${r.issuer} latest report: reserve date ${r.lastReserveDate}. Stated cadence ${r.statedCadenceDays} days plus a ${data.graceDays}-day publication grace gives ${r.nextReportExpectedBy}. This is arithmetic on the issuer's own schedule, not a finding about any reserve. ${siteUrl}${CALENDAR_PATH}`;
    lines.push('BEGIN:VEVENT', `UID:${r.tokenId}-${r.nextReportExpectedBy}@thereservewatch.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${end}`,
      fold(`SUMMARY:${text(`Report expected by: ${r.name} (${r.issuer})`)}`), fold(`DESCRIPTION:${text(desc)}`), fold(`URL:${siteUrl}${CALENDAR_PATH}`), 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** Table of issuer reports for tokens ReserveWatch does not read on-chain. English only. */
export function registryOnlyTableHtml(asOf: string, views = presentRegistryOnly(asOf)): string {
  const rows = views.map(v => {
    const meta = REGISTRY_ONLY_TOKENS.find(x => x.tokenId === v.tokenId)!;
    const src = sourceCell(v);
    return `<tr><td>${esc(meta.name)}</td><td>${esc(meta.ledger)}</td><td>${esc(v.issuer)}</td><td>${esc(v.reserveDate ?? '—')}</td><td>${esc(v.reportSignedDate ?? '—')}</td><td>${esc(v.engagementType ?? '—')}</td><td>${esc(v.independentFirm ?? '—')}</td><td>${esc(v.cadenceDays ?? '—')}</td><td>${esc(v.nextReportExpectedBy ?? '—')}</td><td>${esc(v.label)}${v.statusDetail ? `<div class="muted">${esc(v.statusDetail)}</div>` : ''}</td><td>${src}</td></tr>`;
  }).join('');
  const heads = ['Token', 'Ledger', 'Issuer', 'Reserve date (as of)', 'Report signed', 'Engagement, as stated', 'Independent firm', 'Stated cadence, days', 'Next report expected by', 'Status', 'Source'];
  const notes = [...new Set(views.map(v => v.registryNote).filter((n): n is string => !!n))];
  return `<h2 id="registry-only">Issuer reports for tokens ReserveWatch does not read on-chain</h2>
<p>These tokens have an issuer report on file, but ReserveWatch has no token page or supply reading for them yet. Each row is the issuer's report as the issuer states it, with no coverage figure ("Not measured"). Dates for all rows are on the <a href="${CALENDAR_PATH}">report calendar</a>.</p>
<div class="table-wrap"><table><tr>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows}</table></div>
${notes.map(n => `<p class="muted">${esc(n)}</p>`).join('')}`;
}
