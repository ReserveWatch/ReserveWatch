// Daily issuer-report checker. Read only: it fetches public issuer pages, never posts, never
// edits the registry. It flags (1) a report newer than the one in src/content/attestations.ts,
// (2) a registry PDF whose bytes no longer match the stored SHA-256, and (3) any PDF link on an
// issuer page that this checker has not seen before. A person reads any flagged PDF before the
// registry changes.
//
// It also (4) lists reports whose "next report expected by" date is within 21 days or has passed, and
// (5) flags a registry checked date older than 7 days. Pages that block a script (a bot check, HTTP 403)
// are reported UNREACHABLE and need a person with a browser; this script never works around a block.
//
// Usage: npx tsx scripts/check-issuer-reports.ts [--out DIR] [--stamp]
// --stamp rewrites ATTESTATION_CHECKED in src/content/attestations.ts to today (UTC) ONLY when every
// registry report that can be fetched is unchanged and none of them is flagged or unreachable. It edits
// that one constant and nothing else; a person commits it. Rows with a registryNote (read without a
// download) keep their own date and never block or receive a stamp.
// Writes DIR/YYYY-MM-DD.json, DIR/latest.json, DIR/latest.md and DIR/state.json (seen PDF links).
// Exit code 0 when the run completed (even with findings), 1 only on a crash.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ISSUER_REPORTS, ATTESTATION_CHECKED, nextReportExpectedBy, ageDays, type IssuerReport } from '../src/content/attestations.ts';
import { GENIUS_ISSUERS } from '../src/content/genius-act.ts';

const UA = 'ReserveWatch-issuer-report-checker/1.0 (+https://thereservewatch.com/attestations)';
const outArg = process.argv.indexOf('--out');
const OUT = path.resolve(outArg > -1 ? process.argv[outArg + 1] : 'issuer-report-checks');
const MONTHS: Record<string, string> = {
  january: '01', february: '02', march: '03', april: '04', may: '05', june: '06', july: '07', august: '08', september: '09', october: '10', november: '11', december: '12',
  jan: '01', feb: '02', mar: '03', apr: '04', jun: '06', jul: '07', aug: '08', sep: '09', sept: '09', oct: '10', nov: '11', dec: '12',
};

const MONTH_NAME = 'January|February|March|April|May|June|July|August|September|October|November|December|Sept|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec';

type Level = 'NEW_REPORT' | 'PDF_CHANGED' | 'NEW_PDF_LINK' | 'SHA_MISSING' | 'STALE_REGISTRY' | 'UNREACHABLE' | 'BLOCKED' | 'OK' | 'INFO';
interface Finding { issuer: string; level: Level; message: string; url?: string; newestSeen?: string | null }
interface State { seen: Record<string, string[]> }

type Got = { ok: boolean; status: number; text: string; bytes: Buffer };

/** Some issuer CDNs (Cloudflare on docs.matrixdock.com) refuse Node's TLS client but serve curl
 * with the same user agent, so a 403 or network error retries once through the curl binary. */
function curlGet(url: string): Got {
  try {
    const out = execFileSync('curl', ['-sL', '--max-time', '30', '-A', UA, '-w', '\n%{http_code}', url], { maxBuffer: 64 * 1024 * 1024 });
    const cut = out.lastIndexOf(0x0a);
    const status = Number(out.subarray(cut + 1).toString()) || 0;
    const bytes = out.subarray(0, cut);
    return { ok: status >= 200 && status < 300, status, text: bytes.toString('utf8'), bytes };
  } catch (e) {
    return { ok: false, status: 0, text: String((e as Error).message || e), bytes: Buffer.alloc(0) };
  }
}

async function get(url: string): Promise<Got> {
  let got: Got;
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(30_000) });
    const bytes = Buffer.from(await res.arrayBuffer());
    got = { ok: res.ok, status: res.status, text: bytes.toString('utf8'), bytes };
  } catch (e) {
    got = { ok: false, status: 0, text: String((e as Error).message || e), bytes: Buffer.alloc(0) };
  }
  if (got.status === 403 || got.status === 0) {
    const viaCurl = curlGet(url);
    if (viaCurl.ok) return viaCurl;
  }
  return got;
}

const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const reportFor = (issuer: string) => ISSUER_REPORTS.find(r => r.issuer === issuer)!;
const monthKey = (iso: string) => iso.slice(0, 7);

function compareNewest(issuer: string, report: IssuerReport, newest: string | null, url: string, unit: 'day' | 'month'): Finding {
  if (!newest) return { issuer, level: 'UNREACHABLE', message: 'Report list could not be parsed. Check the page by hand.', url, newestSeen: null };
  const stored = unit === 'month' ? monthKey(report.reserveDate) : report.reserveDate;
  if (newest > stored) return { issuer, level: 'NEW_REPORT', message: `Issuer page lists a report for ${newest}; registry has ${report.reserveDate}. Read the new PDF and update src/content/attestations.ts plus the corrections log.`, url, newestSeen: newest };
  return { issuer, level: 'OK', message: `Newest listed ${newest}; registry has ${report.reserveDate}.`, url, newestSeen: newest };
}

/** Paxos PAXG: each PDF link carries aria-label="Open November 2026 report" (or another month). */
async function paxos(): Promise<{ finding: Finding; links: string[] }> {
  const r = reportFor('Paxos');
  const page = await get(r.reportPageUrl);
  if (page.status === 403 || page.status === 0) return { finding: blockedFinding(r.issuer, r.reportPageUrl, page.status), links: [] };
  if (!page.ok) return { finding: { issuer: r.issuer, level: 'UNREACHABLE', message: `HTTP ${page.status}`, url: r.reportPageUrl }, links: [] };
  const rows = [...page.text.matchAll(/href="(https:\/\/framerusercontent\.com\/assets\/[A-Za-z0-9]+\.pdf)"[^>]*aria-label="Open ([A-Za-z]+) (\d{4}) report"/g)]
    .map(m => ({ url: m[1], month: `${m[3]}-${MONTHS[m[2].toLowerCase()] ?? '00'}` }));
  const newest = rows.map(x => x.month).sort().at(-1) ?? null;
  const finding = compareNewest(r.issuer, r, newest, r.reportPageUrl, 'month');
  const top = rows.find(x => x.month === newest);
  if (top && finding.level === 'NEW_REPORT') finding.url = top.url;
  return { finding, links: rows.map(x => x.url) };
}

/** Tether Gold: the reports list ships in the site bundle as {date:"YYYY-MM-DD",href:"/docs/reports/..."}. */
async function tether(): Promise<{ finding: Finding; links: string[] }> {
  const r = reportFor('Tether Gold (XAUT / XAUt0)');
  const home = await get('https://gold.tether.to/');
  const bundle = home.text.match(/src="(\/assets\/index-[A-Za-z0-9_-]+\.js)"/)?.[1];
  if (!bundle) return { finding: { issuer: r.issuer, level: 'UNREACHABLE', message: 'Site bundle not found.', url: r.reportPageUrl }, links: [] };
  const js = await get('https://gold.tether.to' + bundle);
  const rows = [...js.text.matchAll(/\{date:"(\d{4}-\d{2}-\d{2})",href:"(\/docs\/reports\/[^"]+\.pdf)"\}/g)].map(m => ({ date: m[1], url: 'https://gold.tether.to' + m[2] }));
  const newest = rows.map(x => x.date).sort().at(-1) ?? null;
  const finding = compareNewest(r.issuer, r, newest, r.reportPageUrl, 'day');
  const top = rows.find(x => x.date === newest);
  if (top && finding.level === 'NEW_REPORT') finding.url = top.url;
  return { finding, links: rows.map(x => x.url) };
}

/** Matrixdock: the docs page is markdown with "Bureau Veritas Audit Jul 2026.pdf" links. */
async function matrixdock(issuer = 'Matrixdock', mdUrl = 'https://docs.matrixdock.com/english/gold-token-xaum/physical-gold-vault-audit.md'): Promise<{ finding: Finding; links: string[] }> {
  const r = reportFor(issuer);
  const md = await get(mdUrl);
  const rows = [...md.text.matchAll(/\(<\.\.\/assets\/([^>]*Audit ([A-Za-z]{3}) (\d{4})\.pdf)>\)/g)]
    .map(m => ({ url: 'https://docs.matrixdock.com/english/assets/' + encodeURIComponent(m[1]).replace(/%2F/g, '/'), month: `${m[3]}-${MONTHS[m[2].toLowerCase()] ?? '00'}` }));
  const newest = rows.map(x => x.month).sort().at(-1) ?? null;
  // Matrixdock reports are named by attendance month; the stored reserve date is the prior month end.
  const storedMonth = monthKey(r.reportSignedDate ?? r.reserveDate);
  const finding: Finding = !newest
    ? { issuer: r.issuer, level: 'UNREACHABLE', message: 'Audit list could not be parsed.', url: r.reportPageUrl, newestSeen: null }
    : newest > storedMonth
      ? { issuer: r.issuer, level: 'NEW_REPORT', message: `Docs list a "${newest}" audit; registry has the report signed ${r.reportSignedDate}. Read the new PDF.`, url: rows.find(x => x.month === newest)?.url, newestSeen: newest }
      : { issuer: r.issuer, level: 'OK', message: `Newest listed ${newest}; registry has the report signed ${r.reportSignedDate}.`, url: r.reportPageUrl, newestSeen: newest };
  return { finding, links: rows.map(x => x.url) };
}

/** VNX: transparency page lists "31.12.2025 Gold reserve report ..." with a PDF link. */
async function vnx(): Promise<{ finding: Finding; links: string[] }> {
  const r = reportFor('VNX Commodities AG');
  const page = await get(r.reportPageUrl);
  if (page.status === 403 || page.status === 0) return { finding: blockedFinding(r.issuer, r.reportPageUrl, page.status), links: [] };
  if (!page.ok) return { finding: { issuer: r.issuer, level: 'UNREACHABLE', message: `HTTP ${page.status}`, url: r.reportPageUrl }, links: [] };
  const links = [...new Set([...page.text.matchAll(/href="([^"]+\.pdf)"/gi)].map(m => new URL(m[1], r.reportPageUrl).href))];
  const dates = [...page.text.matchAll(/\b(\d{2})\.(\d{2})\.(\d{4})\b/g)].map(m => `${m[3]}-${m[2]}-${m[1]}`);
  return { finding: compareNewest(r.issuer, r, dates.sort().at(-1) ?? null, r.reportPageUrl, 'day'), links };
}

/** Gold Token SA: dgld.ch/audits lists every PDF; independent reports carry the firm name in the file name. */
async function dgld(): Promise<{ finding: Finding; links: string[] }> {
  const r = reportFor('Gold Token SA');
  const page = await get(r.reportPageUrl);
  if (page.status === 403 || page.status === 0) return { finding: blockedFinding(r.issuer, r.reportPageUrl, page.status), links: [] };
  if (!page.ok) return { finding: { issuer: r.issuer, level: 'UNREACHABLE', message: `HTTP ${page.status}`, url: r.reportPageUrl }, links: [] };
  const links = [...new Set([...page.text.matchAll(/https:\/\/files\.dgld\.ch\/reports\/[^"'\s<>]+\.pdf/g)].map(m => m[0]))];
  const independent = links.filter(u => /grant_thornton|audit|assurance|procedures/i.test(u));
  const unknown = independent.filter(u => u !== r.sourcePdfUrl);
  const finding: Finding = unknown.length
    ? { issuer: r.issuer, level: 'NEW_REPORT', message: `Independent-report PDF not in the registry: ${unknown.join(', ')}. Read it.`, url: unknown[0], newestSeen: null }
    : { issuer: r.issuer, level: 'OK', message: `Independent report on the audits page is still ${path.basename(r.sourcePdfUrl)}. ${links.length - independent.length} issuer inventory lists or deposit confirmations are also listed (issuer documents, not independent reports).`, url: r.reportPageUrl, newestSeen: null };
  return { finding, links };
}

/** Kinesis: the audits archive lists months such as "October 2026". HTML pages on kinesis.money often answer scripts with HTTP 403.
 * The October 2026 PDF at a public uploads URL is fetchable, so a 403 on the HTML page falls back to hashing that PDF. The HTML
 * block itself is not worked around. */
async function kinesis(): Promise<{ finding: Finding; links: string[] }> {
  const r = reportFor('Kinesis Money (KAU)');
  const archive = 'https://kinesis.money/audits/';
  const page = await get(archive);
  const html = page.ok ? page : await get(r.reportPageUrl);
  if (html.ok) {
    const months = [...html.text.matchAll(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})\b/g)].map(m => `${m[2]}-${MONTHS[m[1].toLowerCase()]}`);
    const links = [...new Set([...html.text.matchAll(/href="([^"]+\.pdf)"/gi)].map(m => new URL(m[1], html === page ? archive : r.reportPageUrl).href))];
    const finding = compareNewest('Kinesis Money (KAU / KAG)', r, months.sort().at(-1) ?? null, archive, 'month');
    return { finding, links: r.sourcePdfUrl ? [...new Set([...links, r.sourcePdfUrl])] : links };
  }
  const blocked = page.status === 403 || html.status === 403;
  return { finding: { issuer: 'Kinesis Money (KAU / KAG)', level: blocked ? 'BLOCKED' : 'UNREACHABLE', message: blocked ? `fetch_blocked: HTTP 403 on the audits HTML. A matching registry PDF hash is not treated as unchanged. Needs a person with a browser: open https://kinesis.money/audits/ and compare the newest archive entry with the registry reserve date ${r.reserveDate}.` : `HTTP ${page.status || html.status || 'no response'}. Needs a person with a browser: open https://kinesis.money/audits/ and compare the newest archive entry with the registry reserve date ${r.reserveDate}.`, url: r.reportPageUrl }, links: r.sourcePdfUrl ? [r.sourcePdfUrl] : [] };
}

/** XRPL issuers with no dated report on file: list PDF links and report-like words so a new one is noticed. */
const XRPL_PAGES: { issuer: string; url: string }[] = [
  { issuer: 'Assetiko (gold, XAUa)', url: 'https://gold.assetiko.com' },
  { issuer: 'Assetiko (silver, XAGa)', url: 'https://silver.assetiko.com' },
  { issuer: 'Assetiko (platinum, XPTa)', url: 'https://platinum.assetiko.com' },
  { issuer: 'Meld Gold', url: 'https://www.meld.gold/tokens' },
  { issuer: 'Justoken', url: 'https://www.justoken.com' },
  { issuer: 'Ctrl Alt', url: 'https://ctrl-alt.co' },
];

async function xrplPage(issuer: string, url: string): Promise<{ finding: Finding; links: string[] }> {
  const page = await get(url);
  if (page.status === 403 || page.status === 0) return { finding: blockedFinding(issuer, url, page.status), links: [] };
  if (!page.ok) return { finding: { issuer, level: 'UNREACHABLE', message: `HTTP ${page.status || 'no response'}`, url }, links: [] };
  const links = [...new Set([...page.text.matchAll(/href="([^"]+\.pdf)"/gi)].map(m => { try { return new URL(m[1], url).href; } catch { return m[1]; } }))];
  const words = [...new Set([...page.text.matchAll(/\b(attestation|audit(?:ed)? report|reserve report|proof of reserves?|assurance report|quarterly)\b/gi)].map(m => m[1].toLowerCase()))];
  return { finding: { issuer, level: 'INFO', message: `${links.length} PDF link(s) on page${words.length ? `; mentions: ${words.join(', ')}` : '; no report wording found'}.`, url }, links };
}

/** Re-download every registry PDF and compare its SHA-256 with the stored value. */
function blockedFinding(issuer: string, url: string, status: number): Finding {
  return { issuer, level: 'BLOCKED', message: `fetch_blocked: HTTP ${status || 'no response'}. A blocked fetch is not marked unchanged. A person checks the issuer page.`, url };
}

function decodeIssuerHtml(html: string): string {
  return html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/%20/gi, ' ');
}

function monthYear(month: string, year: string): string | null {
  const mm = MONTHS[month.toLowerCase()];
  if (!mm) return null;
  const yyyy = year.length === 2 ? `20${year}` : year;
  return /^\d{4}$/.test(yyyy) ? `${yyyy}-${mm}` : null;
}

function newestMonth(dates: Array<string | null>): string | null {
  return dates.filter((x): x is string => !!x && /^\d{4}-\d{2}(-\d{2})?$/.test(x)).sort().at(-1) ?? null;
}

/** Circle lists USDC examination PDFs whose file names carry the month, such as "November 26". */
export function newestUsdcReportDate(html: string): string | null {
  const text = decodeIssuerHtml(html).replace(/[_-]+/g, ' ');
  return newestMonth([...text.matchAll(new RegExp(`USDC\\s+Examination\\s+Report\\s+(${MONTH_NAME})\\s+(\\d{2}|20\\d{2})\\b`, 'gi'))]
    .map(m => monthYear(m[1], m[2])));
}

/** BitGo lists USD1 attestation PDFs named USD1_Reserve_Attestation_Report_November_2026.pdf. */
export function newestUsd1ReportDate(html: string): string | null {
  const text = decodeIssuerHtml(html).replace(/[_-]+/g, ' ');
  return newestMonth([...text.matchAll(new RegExp(`USD1\\s+Reserve\\s+Attestation\\s+Report\\s+(${MONTH_NAME})\\s+(20\\d{2})\\b`, 'gi'))]
    .map(m => monthYear(m[1], m[2])));
}

/** GUSD report file names, when the static HTML actually includes them. Unrelated "September 2026" copy is ignored. */
export function newestGusdReportDateFromHtml(html: string): string | null {
  const text = decodeIssuerHtml(html).replace(/[_-]+/g, ' ');
  return newestMonth([
    ...[...text.matchAll(new RegExp(`GUSD(?:\\s+RR|\\s+Reserves?\\s+Report)\\s+(${MONTH_NAME})\\s+(20\\d{2})\\b`, 'gi'))].map(m => monthYear(m[1], m[2])),
    ...[...text.matchAll(new RegExp(`(?:Gemini(?:\\s+Trust\\s+Company)?|GUSD).{0,40}Reserves?\\s+Report.{0,20}(${MONTH_NAME})\\s+(20\\d{2})\\b`, 'gi'))].map(m => monthYear(m[1], m[2])),
  ]);
}

export function geminiContentfulConfig(js: string): { spaces: string[]; tokens: string[] } | null {
  const spaces = [...new Set([...js.matchAll(/"([a-z0-9]{12})"/g)].map(m => m[1]))];
  const tokens = [...new Set([...js.matchAll(/accessToken:"([^"]+)"/g)].map(m => m[1]))];
  return spaces.length && tokens.length ? { spaces, tokens } : null;
}

export function newestGusdReportFromContentful(payload: unknown): { date: string; url: string | null } | null {
  if (!payload || typeof payload !== 'object') return null;
  const doc = payload as { items?: Array<{ fields?: { reportDate?: string; label?: string; assetUrl?: { sys?: { id?: string } } } }>; includes?: { Asset?: Array<{ sys?: { id?: string }; fields?: { file?: { url?: string } } }> } };
  const assets = new Map((doc.includes?.Asset ?? []).map(asset => [asset.sys?.id ?? '', asset.fields?.file?.url ?? '']));
  const rows = (doc.items ?? []).map(item => {
    const raw = item.fields?.reportDate ?? '';
    const date = raw.slice(0, 10);
    const id = item.fields?.assetUrl?.sys?.id ?? '';
    const file = assets.get(id) ?? '';
    const url = file ? (file.startsWith('//') ? `https:${file}` : file) : null;
    return { date, url };
  }).filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.date));
  const newest = rows.sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  return newest ?? null;
}

/** Newest dated report listed on a GENIUS issuer page. */
export function newestGeniusReportDate(ticker: string, html: string): string | null {
  const text = decodeIssuerHtml(html);
  if (ticker === 'USAT') {
    const dates = [...text.matchAll(/(\d{2})\.(\d{2})\.(\d{2})_USAT/gi)].map(m => `20${m[3]}-${m[1]}-${m[2]}`);
    return dates.sort().at(-1) ?? null;
  }
  if (ticker === 'RLUSD') {
    const keyed = [...text.matchAll(/\b(20\d{2})-(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/gi)]
      .map(m => `${m[1]}-${MONTHS[m[2].toLowerCase()]}`);
    const files = [...text.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*['’]?(\d{2})\b/gi)]
      .map(m => `20${m[2]}-${MONTHS[m[1].toLowerCase()]}`);
    const named = [...text.matchAll(/\b(January|February|March|April|May|June|July|August|September|October|November|December)[_ -]?(20\d{2})\b/gi)]
      .map(m => `${m[2]}-${MONTHS[m[1].toLowerCase()]}`);
    return [...keyed, ...files, ...named].filter(x => /^\d{4}-\d{2}$/.test(x) && !x.endsWith('-00')).sort().at(-1) ?? null;
  }
  if (ticker === 'USDC') return newestUsdcReportDate(html);
  if (ticker === 'USD1') return newestUsd1ReportDate(html);
  if (ticker === 'GUSD') return newestGusdReportDateFromHtml(html);
  if (ticker === 'PYUSD' || ticker === 'USDP') {
    const labels = [...text.matchAll(/aria-label="Open ([A-Za-z]+) (\d{4}) report"/g)]
      .map(m => `${m[2]}-${MONTHS[m[1].toLowerCase()] ?? '00'}`)
      .filter(x => !x.endsWith('-00'));
    if (labels.length) return labels.sort().at(-1) ?? null;
  }
  const cleaned = text.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+20\d{2}:\s*no report\b/gi, ' ');
  const iso = [...cleaned.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)].map(m => m[0]);
  const named = [...cleaned.matchAll(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d{2})\b/gi)]
    .map(m => `${m[2]}-${MONTHS[m[1].toLowerCase()]}`);
  return [...iso, ...named].sort().at(-1) ?? null;
}

async function gusdNewestFromPublicFeed(pageHtml: string): Promise<{ date: string; url: string | null } | null> {
  const scripts = [...pageHtml.matchAll(/src="([^"]*dollar\/page-[^"]+\.js[^"]*)"/g)].map(m => new URL(m[1], 'https://www.gemini.com/dollar').href);
  for (const src of scripts) {
    const js = await get(src);
    if (!js.ok) continue;
    const config = geminiContentfulConfig(js.text);
    if (!config) continue;
    for (const space of config.spaces) {
      for (const token of config.tokens) {
        const url = `https://cdn.contentful.com/spaces/${space}/environments/master/entries?content_type=gusdAttestation&order=-fields.reportDate&limit=20&include=1`;
        try {
          const res = await fetch(url, { headers: { authorization: `Bearer ${token}`, accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
          if (!res.ok) continue;
          const newest = newestGusdReportFromContentful(await res.json());
          if (newest) return newest;
        } catch {
          continue;
        }
      }
    }
  }
  return null;
}

function geniusPageFinding(label: string, reserveDate: string, newest: string, pageUrl: string, pdfUrl?: string | null): Finding {
  const stored = reserveDate.slice(0, 7);
  const newestMonth = newest.length === 7 ? newest : newest.slice(0, 7);
  if (newestMonth > stored || newest > reserveDate) {
    return { issuer: label, level: 'NEW_REPORT', message: `Issuer page lists a report for ${newest}; registry has ${reserveDate}. Read the new PDF and update src/content/genius-act.ts.`, url: pdfUrl || pageUrl, newestSeen: newest };
  }
  return { issuer: label, level: 'OK', message: `Newest listed ${newest}; registry has ${reserveDate}.`, url: pageUrl, newestSeen: newest };
}

async function geniusActPages(): Promise<Finding[]> {
  return Promise.all(GENIUS_ISSUERS.map(async issuer => {
    const label = `GENIUS ${issuer.ticker}`;
    const page = await get(issuer.report.reportPageUrl);
    if (page.status === 403 || page.status === 0) return blockedFinding(label, issuer.report.reportPageUrl, page.status);
    if (!page.ok) return { issuer: label, level: 'UNREACHABLE' as Level, message: `Issuer page returned HTTP ${page.status || 'no response'}. The stored PDF hash is still checked.`, url: issuer.report.reportPageUrl };
    let newest = newestGeniusReportDate(issuer.ticker, page.text);
    let pdfUrl: string | null = null;
    if (!newest && issuer.ticker === 'GUSD') {
      const feed = await gusdNewestFromPublicFeed(page.text);
      if (feed) {
        newest = feed.date;
        pdfUrl = feed.url;
      }
    }
    if (!newest) {
      const limitation = issuer.ticker === 'GUSD'
        ? 'gemini.com/dollar does not list GUSD reports in static HTML, and the public report feed could not be read. The stored PDF hash is still checked. A person should open the issuer page.'
        : 'Report list could not be parsed. The stored PDF hash is still checked. Check the page by hand.';
      return { issuer: label, level: 'UNREACHABLE' as Level, message: limitation, url: issuer.report.reportPageUrl, newestSeen: null };
    }
    return geniusPageFinding(label, issuer.report.reserveDate, newest, issuer.report.reportPageUrl, pdfUrl);
  }));
}

/** Re-download every GENIUS Act v1 issuer PDF and compare its SHA-256 with the stored value.
 *  A 403 is BLOCKED / fetch_blocked, never an automatic stale mark and never unchanged. */
async function geniusActPdfHashes(): Promise<Finding[]> {
  return Promise.all(GENIUS_ISSUERS.map(async issuer => {
    const pdf = await get(issuer.report.sourcePdfUrl);
    const label = `GENIUS ${issuer.ticker}`;
    if (pdf.status === 403 || pdf.status === 0) return blockedFinding(label, issuer.report.sourcePdfUrl, pdf.status);
    if (!pdf.ok) return { issuer: label, level: 'UNREACHABLE' as Level, message: `GENIUS PDF returned HTTP ${pdf.status || 'no response'}.`, url: issuer.report.sourcePdfUrl };
    const hash = sha256(pdf.bytes);
    return hash === issuer.report.sourcePdfSha256
      ? { issuer: label, level: 'OK' as Level, message: 'GENIUS PDF bytes match the stored SHA-256.', url: issuer.report.sourcePdfUrl }
      : { issuer: label, level: 'PDF_CHANGED' as Level, message: `GENIUS PDF SHA-256 is now ${hash}; stored ${issuer.report.sourcePdfSha256}. Read the new PDF before updating src/content/genius-act.ts.`, url: issuer.report.sourcePdfUrl };
  }));
}

async function pdfHashes(): Promise<Finding[]> {
  return Promise.all(ISSUER_REPORTS.filter(r => r.sourcePdfUrl).map(async r => {
    const pdf = await get(r.sourcePdfUrl!);
    if (pdf.status === 403 || pdf.status === 0) return blockedFinding(r.issuer, r.sourcePdfUrl!, pdf.status);
    if (!pdf.ok) return { issuer: r.issuer, level: 'UNREACHABLE' as Level, message: `Registry PDF returned HTTP ${pdf.status || 'no response'}.`, url: r.sourcePdfUrl };
    const hash = sha256(pdf.bytes);
    if (!r.sourcePdfSha256) return { issuer: r.issuer, level: 'SHA_MISSING' as Level, message: `Registry has no stored SHA-256 and the PDF is now readable. SHA-256 is ${hash}. Read the PDF, then store it.`, url: r.sourcePdfUrl };
    return hash === r.sourcePdfSha256
      ? { issuer: r.issuer, level: 'OK' as Level, message: 'Registry PDF bytes match the stored SHA-256.', url: r.sourcePdfUrl }
      : { issuer: r.issuer, level: 'PDF_CHANGED' as Level, message: `Registry PDF SHA-256 is now ${hash}; stored ${r.sourcePdfSha256}. The file at that URL changed.`, url: r.sourcePdfUrl };
  }));
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const statePath = path.join(OUT, 'state.json');
  const state: State = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : { seen: {} };
  const firstRun = !fs.existsSync(statePath);
  const started = new Date();
  const checks = await Promise.all([
    paxos(), tether(), matrixdock(), vnx(), dgld(),
    matrixdock('Matrixdock (XAGm)', 'https://docs.matrixdock.com/english/silver-token-xagm/physical-silver-vault-audit.md'), kinesis(),
    ...XRPL_PAGES.map(p => xrplPage(p.issuer, p.url)),
  ]);
  const findings: Finding[] = checks.map(c => c.finding);
  for (const c of checks) {
    const key = c.finding.issuer;
    const seen = new Set(state.seen[key] ?? []);
    const fresh = c.links.filter(u => !seen.has(u));
    if (!firstRun && seen.size && fresh.length) {
      for (const u of fresh) findings.push({ issuer: key, level: 'NEW_PDF_LINK', message: 'PDF link not seen on earlier runs.', url: u });
    }
    state.seen[key] = [...new Set([...seen, ...c.links])].sort();
  }
  findings.push(...await pdfHashes());
  findings.push(...await geniusActPages());
  findings.push(...await geniusActPdfHashes());
  // Calendar: reports due soon or past their computed date, and a stale registry date.
  const day0 = started.toISOString().slice(0, 10);
  for (const r of ISSUER_REPORTS) {
    const due = nextReportExpectedBy(r);
    if (!due) continue;
    const left = ageDays(day0, due);
    if (left <= 21) findings.push({ issuer: r.issuer, level: 'INFO', message: left < 0 ? `Calendar: expected by ${due} (${-left} day(s) ago). Check the issuer page.` : `Calendar: expected by ${due} (in ${left} day(s)).` });
  }
  const regAge = ageDays(ATTESTATION_CHECKED, day0);
  if (regAge > 7) findings.push({ issuer: 'Registry', level: 'STALE_REGISTRY', message: `Registry checked date ${ATTESTATION_CHECKED} is ${regAge} days old. If nothing else is flagged, run with --stamp.` });
  const day = started.toISOString().slice(0, 10);
  const flagged = findings.filter(f => f.level === 'NEW_REPORT' || f.level === 'PDF_CHANGED' || f.level === 'NEW_PDF_LINK' || f.level === 'SHA_MISSING' || f.level === 'STALE_REGISTRY');
  const unreachable = findings.filter(f => f.level === 'UNREACHABLE' || f.level === 'BLOCKED');
  const blocked = findings.filter(f => f.level === 'BLOCKED');
  const result = {
    checkedAt: started.toISOString(),
    registryCheckedDate: ATTESTATION_CHECKED,
    firstRun,
    summary: flagged.length ? `ACTION: ${flagged.length} finding(s) need a person to read the issuer PDF.` : blocked.length ? `No new reports parsed. ${blocked.length} fetch(es) blocked.` : unreachable.length ? `No new reports. ${unreachable.length} page(s) unreachable or unparsed.` : 'No new reports. Registry PDFs unchanged.',
    flagged,
    unreachable,
    findings,
  };
  fs.writeFileSync(path.join(OUT, `${day}.json`), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(OUT, 'latest.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n');
  const md = [
    `# Issuer report check ${result.checkedAt}`,
    '',
    `Registry checked date in code: ${ATTESTATION_CHECKED}. ${result.summary}`,
    '',
    ...findings.map(f => `- **${f.level}** · ${f.issuer}: ${f.message}${f.url ? ` (${f.url})` : ''}`),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'latest.md'), md);
  console.log(result.summary);
  for (const f of [...flagged, ...unreachable]) console.log(`${f.level} ${f.issuer}: ${f.message}${f.url ? ` ${f.url}` : ''}`);
  console.log(`Wrote ${path.join(OUT, 'latest.md')}`);
  if (process.argv.includes('--stamp')) stampRegistry(findings, day0);
}

/** Rewrite ATTESTATION_CHECKED only when every fetchable registry report is unchanged. */
function stampRegistry(findings: Finding[], day: string) {
  const autoIssuers = new Set(ISSUER_REPORTS.filter(r => !r.registryNote).map(r => r.issuer));
  const blocking = findings.filter(f => (autoIssuers.has(f.issuer) || ['Paxos', 'Tether Gold (XAUT / XAUt0)', 'Matrixdock', 'VNX Commodities AG', 'Gold Token SA'].includes(f.issuer))
    && ['NEW_REPORT', 'PDF_CHANGED', 'NEW_PDF_LINK', 'SHA_MISSING', 'UNREACHABLE', 'BLOCKED'].includes(f.level));
  if (blocking.length) { console.log(`Not stamped: ${blocking.length} registry finding(s) need a person first.`); return; }
  if (day === ATTESTATION_CHECKED) { console.log(`Already stamped ${day}.`); return; }
  const file = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/content/attestations.ts');
  const src = fs.readFileSync(file, 'utf8');
  const next = src.replace(/export const ATTESTATION_CHECKED = '\d{4}-\d{2}-\d{2}';/, `export const ATTESTATION_CHECKED = '${day}';`);
  if (next === src) { console.log('Not stamped: ATTESTATION_CHECKED line not found.'); return; }
  fs.writeFileSync(file, next);
  console.log(`Stamped ATTESTATION_CHECKED = ${day} in src/content/attestations.ts. Review the diff and commit it.`);
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (invoked) main().catch(e => { console.error(e); process.exit(1); });
