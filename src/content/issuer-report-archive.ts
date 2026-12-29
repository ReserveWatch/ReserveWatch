// Permanent archive of commodity issuer reports. The live registry in attestations.ts
// points at the latest report. This file keeps that report and every earlier report
// whose figures were stored in this repository. A newer report does not delete an older page.
//
// To add a report:
// 1. Read the issuer PDF. Enter only figures printed in that file.
// 2. Update the matching row in attestations.ts so the registry shows the new report.
// 3. Add one archive row below with a new slug, the report month, the PDF URL, the SHA-256,
//    and firstSeenDate set to the UTC day ReserveWatch first stored it.
// 4. Leave every older row in place.
// See docs/issuer-report-pages.md.

import { ISSUER_REPORTS, type IssuerReport, type ReportNetworkCount } from './attestations.js';

export interface ArchivedIssuerReport {
  /** Stable path segment: issuer, token, and report month. */
  slug: string;
  reportMonth: string;
  tokenIds: string[];
  report: IssuerReport;
  /** UTC day this report first appeared in the repository, or null when that day is not recorded. */
  firstSeenDate: string | null;
  firstSeenNote: string;
  current: boolean;
}

const FIRST_SEEN: Record<string, { date: string; note: string }> = {
  '9c9f62806090796d8aceb2f6fa5ffaf6d80dfe238de7d137831d14736addafdb': { date: '2026-12-25', note: 'First stored in commit be6b889 on 2026-12-25.' },
  'f78f7a96b8f05a6bc916b0e8ade6b9357546f555af3a6505da1a16901a3149f3': { date: '2026-12-01', note: 'First stored in commit c54d389 on 2026-12-01.' },
  'ee6eb7b6e2001d4997cf0bbcc2892a9eaa3c0e84d74d536a4d0a63c55004646b': { date: '2026-12-01', note: 'This PDF hash was first stored in commit c54d389 on 2026-12-01.' },
  'bde5559f75750f5c0259270a64dd4ee4bd37ceb7d822fe3b0855f99fcd03d262': { date: '2026-12-01', note: 'First stored in commit c54d389 on 2026-12-01.' },
  '1557e3257f63e769e1894be5a89c1ca31d4c058c069f082da5ed2a5098c58ed0': { date: '2026-12-01', note: 'First stored in commit c54d389 on 2026-12-01.' },
  'dae78f51621bccce6be8eb8759b60ba74fc5265fbe1fedfc52c5dddf989c5dfc': { date: '2026-12-25', note: 'First stored in commit be6b889 on 2026-12-25.' },
  'fa03d2a471dacd39cf42c64df0031260f6a9c8e383b686e5f5826b30a1d18087': { date: '2026-12-01', note: 'First stored in commit c54d389 on 2026-12-01.' },
};

const SLUGS: Record<string, { slug: string; tokenIds: string[] }> = {
  'Paxos|2026-11-30': { slug: 'paxos-paxg-2026-11', tokenIds: ['ethereum-paxg', 'solana-paxg'] },
  'Tether Gold (XAUT / XAUt0)|2026-09-30': { slug: 'tether-xaut-2026-09', tokenIds: ['ethereum-xaut', 'solana-xaut0'] },
  'Matrixdock|2026-06-30': { slug: 'matrixdock-xaum-2026-06', tokenIds: ['solana-xaum', 'stellar-xaum'] },
  'Gold Token SA|2026-09-28': { slug: 'gold-token-sa-dgld-2026-09', tokenIds: ['solana-dgld'] },
  'VNX Commodities AG|2025-12-31': { slug: 'vnx-vnxau-2025-12', tokenIds: ['solana-vnxau', 'stellar-vnxau'] },
  'Matrixdock (XAGm)|2026-06-30': { slug: 'matrixdock-xagm-2026-06', tokenIds: ['ethereum-xagm', 'matrixdock-xagm'] },
  'Kinesis Money (KAU)|2026-10-26': { slug: 'kinesis-kau-2026-10', tokenIds: ['kinesis-kau'] },
  'Kinesis Money (KAG)|2026-10-26': { slug: 'kinesis-kag-2026-10', tokenIds: ['kinesis-kag'] },
};

function monthOf(reserveDate: string): string {
  return reserveDate.slice(0, 7);
}

function seen(report: IssuerReport): { firstSeenDate: string | null; firstSeenNote: string } {
  const hit = report.sourcePdfSha256 ? FIRST_SEEN[report.sourcePdfSha256] : undefined;
  if (hit) return { firstSeenDate: hit.date, firstSeenNote: hit.note };
  return { firstSeenDate: null, firstSeenNote: 'Not recorded. The repository history does not show a first-seen day for this report.' };
}

const PAXOS_OCTOBER: IssuerReport = {
  issuer: 'Paxos',
  reserveDate: '2026-10-30',
  reserveAsOfText: 'as of October 30, 2026 at 5:00 PM Eastern Time',
  reportSignedDate: '2026-11-25',
  engagementType: "Independent Accountants' Examination Report (examination of management's assertion)",
  engagementStandard: 'Attestation standards established by the American Institute of Certified Public Accountants',
  independentFirm: 'KPMG LLP',
  reportPageUrl: 'https://www.paxos.com/transparency/paxg',
  sourcePdfUrl: 'https://framerusercontent.com/assets/MYK9AZ20FCoqgvSxOMgztIRvaM.pdf',
  sourcePdfSha256: 'fa03d2a471dacd39cf42c64df0031260f6a9c8e383b686e5f5826b30a1d18087',
  cadenceDays: 30,
  cadenceStatement: 'Paxos: "We publish monthly reserve reports on Paxos-issued digital assets."',
  cadenceSourceUrl: 'https://www.paxos.com/transparency/paxg',
  networkCounts: [
    { network: 'Ethereum', tokens: 442_891, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Ethereum' },
    { network: 'Solana', tokens: 3_211, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Solana' },
    { network: 'Robinhood', tokens: 10, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Robinhood' },
    { network: 'Base', tokens: 440, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Base' },
  ],
  reportStatedTotal: 'Exhibit A line a, Total column: 446,552 PAXG natively minted tokens; line d: 444,601 PAXG redeemable tokens outstanding',
  metalStated: 'Exhibit B: 446,552 fine troy ounces of London Good Delivery gold',
  barLookupUrl: 'https://paxg.com',
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: '2026-12-01',
};

const KINESIS_APRIL_NOTE = 'Stored from the issuer audit page on 2026-12-08. No PDF hash was stored because that page showed no downloadable PDF.';

function kinesisApril(code: 'KAU' | 'KAG', tokens: number, basis: string, metal: string): IssuerReport {
  return {
    issuer: `Kinesis Money (${code})`,
    reserveDate: '2026-04-20',
    reserveAsOfText: 'Allocated Bullion Exchange inventory report of 20 April 2026; the letter says the independent audit was undertaken over 21 to 24 April 2026',
    reportSignedDate: '2026-06-03',
    engagementType: 'Kinesis letter of 3 June 2026 presenting the results of its "latest independent audit and holdings verification" (the letter names no engagement standard)',
    engagementStandard: null,
    independentFirm: 'Inspectorate International (the Kinesis letter); Bureau Veritas (the issuer\'s audits archive)',
    reportPageUrl: 'https://kinesis.money/audit-april-2026/',
    sourcePdfUrl: null,
    sourcePdfSha256: null,
    cadenceDays: 182,
    cadenceStatement: 'Kinesis audits page: "Independent third-party audits are conducted biannually" and "two times a year". Stored as 182 days.',
    cadenceSourceUrl: 'https://kinesis.money/audits/',
    networkCounts: [{ network: 'Kinesis', tokens, basis }],
    reportStatedTotal: null,
    metalStated: metal,
    barLookupUrl: null,
    livePorFeed: false,
    livePorName: null,
    livePorUrl: null,
    registryCheckedDate: '2026-12-08',
    registryNote: KINESIS_APRIL_NOTE,
  };
}

/** Reports that were in the registry and are no longer the latest row. Figures come from the stored registry text. */
const PAST_REPORTS: ArchivedIssuerReport[] = [
  {
    slug: 'paxos-paxg-2026-10',
    reportMonth: '2026-10',
    tokenIds: ['ethereum-paxg', 'solana-paxg'],
    report: PAXOS_OCTOBER,
    firstSeenDate: '2026-12-01',
    firstSeenNote: 'First stored in commit c54d389 on 2026-12-01. Replaced as the latest Paxos row on 2026-12-25.',
    current: false,
  },
  {
    slug: 'paxos-paxg-2026-09',
    reportMonth: '2026-09',
    tokenIds: ['solana-paxg'],
    report: {
      issuer: 'Paxos',
      reserveDate: '2026-09-30',
      reserveAsOfText: 'September 2026 report named on the Paxos page. The earlier registry stored the reserve date and did not store the PDF figures.',
      reportSignedDate: null,
      engagementType: 'Not recorded in the earlier registry row.',
      engagementStandard: null,
      independentFirm: 'KPMG LLP',
      reportPageUrl: 'https://www.paxos.com/transparency/paxg',
      sourcePdfUrl: null,
      sourcePdfSha256: null,
      cadenceDays: 30,
      cadenceStatement: 'The earlier registry stored a 30-day cadence.',
      cadenceSourceUrl: 'https://www.paxos.com/transparency/paxg',
      networkCounts: null,
      reportStatedTotal: null,
      metalStated: null,
      barLookupUrl: 'https://paxg.com',
      livePorFeed: false,
      livePorName: null,
      livePorUrl: null,
      registryCheckedDate: '2026-11-27',
    },
    firstSeenDate: '2026-11-27',
    firstSeenNote: 'The September 2026 reserve date was first stored in commit c256ffb on 2026-11-27. Token counts, the PDF URL, and the SHA-256 were not recorded in that row.',
    current: false,
  },
  {
    slug: 'kinesis-kau-2026-04',
    reportMonth: '2026-04',
    tokenIds: ['kinesis-kau'],
    report: kinesisApril('KAU', 2_565_133.465, 'Kinesis letter of 3 June 2026: KAU in circulation as of ledger number 43137668, 20 April 2026 (one KAU per gram of gold)', 'Kinesis letter of 3 June 2026: "Gold (9999 fine equivalent): 2,567,133.466g". The letter adds that Kinesis carries an additional 2 x 1kg 9999 gold bars as reserve.'),
    firstSeenDate: '2026-12-08',
    firstSeenNote: 'First stored in commit b31eb65 on 2026-12-08. Replaced as the latest Kinesis row on 2026-12-25.',
    current: false,
  },
  {
    slug: 'kinesis-kag-2026-04',
    reportMonth: '2026-04',
    tokenIds: ['kinesis-kag'],
    report: kinesisApril('KAG', 3_683_448.057, 'Kinesis letter of 3 June 2026: KAG in circulation as of ledger number 43174022, 20 April 2026 (one KAG per troy ounce of silver)', 'Kinesis letter of 3 June 2026: "Silver (999 fine equivalent): 3,688,827.985ozt". The letter adds that Kinesis carries an additional 5 x ~1000ozt 999 silver bars as reserve.'),
    firstSeenDate: '2026-12-08',
    firstSeenNote: 'First stored in commit b31eb65 on 2026-12-08. Replaced as the latest Kinesis row on 2026-12-25.',
    current: false,
  },
];

function currentRows(): ArchivedIssuerReport[] {
  return ISSUER_REPORTS.map(report => {
    const key = `${report.issuer}|${report.reserveDate}`;
    const meta = SLUGS[key];
    if (!meta) throw new Error(`No archive slug for ${key}`);
    const first = seen(report);
    const xagm = report.issuer === 'Matrixdock (XAGm)';
    return {
      slug: meta.slug,
      reportMonth: monthOf(report.reserveDate),
      tokenIds: meta.tokenIds,
      report,
      firstSeenDate: xagm ? '2026-12-08' : first.firstSeenDate,
      firstSeenNote: xagm ? 'The XAGm registry row was first stored in commit b31eb65 on 2026-12-08. The same PDF hash was already stored for the Matrixdock gold report on 2026-12-01.' : first.firstSeenNote,
      current: true,
    };
  });
}

export function archivedIssuerReports(): ArchivedIssuerReport[] {
  const rows = [...currentRows(), ...PAST_REPORTS];
  const slugs = new Set<string>();
  for (const row of rows) {
    if (slugs.has(row.slug)) throw new Error(`Duplicate report slug ${row.slug}`);
    slugs.add(row.slug);
  }
  return rows.sort((a, b) => b.reportMonth.localeCompare(a.reportMonth) || a.slug.localeCompare(b.slug));
}

export function archivedReportBySlug(slug: string): ArchivedIssuerReport | undefined {
  return archivedIssuerReports().find(row => row.slug === slug);
}

export function currentReportSlug(tokenId: string): string | null {
  return archivedIssuerReports().find(row => row.current && row.tokenIds.includes(tokenId))?.slug ?? null;
}

export function reportPath(slug: string): string {
  return `/attestations/reports/${slug}`;
}

export function networkCountText(counts: ReportNetworkCount[] | null): string {
  if (!counts?.length) return 'The report gives no per-network token count.';
  return counts.map(row => `${row.network}: ${row.tokens.toLocaleString('en-US', { maximumFractionDigits: 6 })} (${row.basis})`).join('; ');
}
