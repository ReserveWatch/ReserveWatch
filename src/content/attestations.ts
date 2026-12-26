// Issuer-published report metadata. Every value below was read on the registry-checked date from
// the issuer's own page and the PDF named in sourcePdfUrl. The SHA-256 is of the PDF bytes as
// downloaded on that date. A null value means the issuer did not publish it or it was not found.
// Nothing here is a ReserveWatch vault inspection, and nothing here is a grade or a score.

import { TOKENS } from '../config/tokens.js';
import { CHAIN_TOKENS } from '../ledgers/registry.js';
import { ETH_TOKENS } from '../ledgers/ethereum.js';

/** Date the registry rows were last re-read against the issuer pages. */
export const ATTESTATION_CHECKED = '2026-12-25';
/**
 * Publication grace added after the issuer's next stated reserve date before a report is
 * "Overdue per issuer's stated cadence". On 2026-12-01 the latest reports were published 17 to 31
 * days after their reserve date (Paxos 26, Tether 30, Matrixdock 17, Gold Token SA 24), with one at 82
 * days (VNX). 45 days covers the usual lag without hiding a missed cycle for long.
 */
export const REPORT_GRACE_DAYS = 45;
/** @deprecated Kept for older imports. The rule now uses REPORT_GRACE_DAYS. */
export const FRESHNESS_GRACE_DAYS = REPORT_GRACE_DAYS;

export const ATTESTATION_DISCLAIMER = "Issuer's published report; ReserveWatch has not audited any vault.";
export const PUBLIC_RECORD_DISCLAIMER =
  'ReserveWatch publishes public ledger readings and links to issuer-published reports. ReserveWatch has not audited any vault. This is not investment, financial, legal, or tax advice.';
export const NEXT_REPORT_RULE =
  `Next report expected by = the report's reserve date + the issuer's own stated cadence + a ${REPORT_GRACE_DAYS}-day publication grace. ` +
  'When the issuer states no cadence, no date is computed. "Overdue per issuer\'s stated cadence" is shown only when the date of this reading is after that computed date. It is arithmetic on the issuer\'s own schedule, not a finding about the reserve.';
export const COVERAGE_RULE =
  "Report covers today's supply compares the token count the report gives for one network with that network's on-chain supply read today, each with its own date. " +
  'It is never summed across networks and never mixes unlike assets. Issuance or redemption after the reserve date is expected to move it. When a report gives no count for the network, or the supply was not read, it is Not measured. It is not a solvency finding.';

export type Freshness = 'WITHIN_STATED_CADENCE' | 'OVERDUE_PER_STATED_CADENCE' | 'NO_STATED_CADENCE' | 'UNPUBLISHED';

/** One network column from the report, worded as the report words it. */
export interface ReportNetworkCount {
  network: string;
  tokens: number;
  basis: string;
}

/** One issuer report. Several tracked tokens can point at the same report. */
export interface IssuerReport {
  issuer: string;
  /** Reserve "as of" date, YYYY-MM-DD. */
  reserveDate: string;
  /** The as-of wording in the report, including a time when the report gives one. */
  reserveAsOfText: string;
  /** Date the independent firm signed or issued the report, YYYY-MM-DD. */
  reportSignedDate: string | null;
  /** Engagement type exactly as the report states it. */
  engagementType: string;
  /** Standard named in the report, when it names one. */
  engagementStandard: string | null;
  independentFirm: string;
  /** Issuer page that lists the reports. */
  reportPageUrl: string;
  sourcePdfUrl: string | null;
  /** SHA-256 of the PDF bytes as downloaded on the registry-checked date. */
  sourcePdfSha256: string | null;
  /** Issuer-stated cadence in days, or null when the issuer does not state one. */
  cadenceDays: number | null;
  /** The issuer's own words about cadence, or why none is stored. */
  cadenceStatement: string;
  cadenceSourceUrl: string | null;
  /** Token counts per network as printed in the report. Null when the report gives no per-network count. */
  networkCounts: ReportNetworkCount[] | null;
  /** The report's own all-network figure, quoted as printed. Not computed by ReserveWatch. */
  reportStatedTotal: string | null;
  /** What the report counts on the metal side, quoted. */
  metalStated: string | null;
  barLookupUrl: string | null;
  livePorFeed: boolean;
  livePorName: string | null;
  livePorUrl: string | null;
  registryCheckedDate: string;
  /** Custodian documents on file. They do not replace the independent report above. */
  custodianDocuments?: CustodianDocument[];
  /** How this row was read, when a step could not be done (for example a page that blocked the fetch). */
  registryNote?: string | null;
  /** Factual sentence shown under the status on the calendar, when there is one. */
  statusDetail?: string | null;
}

/** A custodian inventory list or similar file. Not an independent report and not a ReserveWatch finding. */
export interface CustodianDocument {
  role: 'custodian-document';
  publisher: string;
  documentDate: string;
  url: string;
  sha256: string;
  /** What the document states, in its own terms. */
  stated: string;
  /** What the document does not do. No conclusion about reserves. */
  limit: string;
}

/** MKS PAMP SA inventory list for Gold Token SA. Does not replace the Grant Thornton report. */
export const DGLD_CUSTODIAN_LIST: CustodianDocument = {
  role: 'custodian-document',
  publisher: 'MKS PAMP SA',
  documentDate: '2026-11-30',
  url: 'https://files.dgld.ch/reports/2026-11-30-GTSA-Inventory-List.pdf',
  sha256: '47cb95a9653c740e4c32826f05c77233ac5ca26149b190289f7470cbedb31b16',
  stated: 'The list states 7 PAMP 400 oz bars at 999.9, with a total fine weight of 2,817.189 oz.',
  limit: 'This is a custodian document. It does not replace the Grant Thornton AG agreed-upon procedures report (reserve date 2026-09-28, 2,411.955 fine oz). The list names no token, ledger, or circulation figure. ReserveWatch draws no conclusion about reserves from it.',
};

export interface AttestationEntry {
  /** Publishing organization. Not an on-ledger account address. */
  issuer: string;
  tokenId: string;
  /** Network of this tracked token, as named in reports. */
  network: string;
  reserveDate: string | null;
  reserveAsOfText: string | null;
  reportSignedDate: string | null;
  engagementType: string | null;
  engagementStandard: string | null;
  independentFirm: string | null;
  reportPageUrl: string | null;
  sourcePdfUrl: string | null;
  sourcePdfSha256: string | null;
  cadenceDays: number | null;
  cadenceStatement: string | null;
  cadenceSourceUrl: string | null;
  networkCounts: ReportNetworkCount[] | null;
  reportStatedTotal: string | null;
  metalStated: string | null;
  /** Official bar or allocation lookup, where the issuer publishes one. */
  barLookupUrl: string | null;
  /** True only when the issuer publishes a continuous proof-of-reserves feed. */
  livePorFeed: boolean;
  livePorName: string | null;
  livePorUrl: string | null;
  registryCheckedDate: string;
  /** @deprecated Same value as reserveDate. Kept so older API readers do not break. */
  reportDate: string | null;
  /** @deprecated Same value as independentFirm. */
  accountingFirm: string | null;
  /** @deprecated Same value as reportPageUrl. */
  officialReportUrl: string | null;
  /** @deprecated Same value as registryCheckedDate. */
  checkedDate: string;
  custodianDocuments?: CustodianDocument[];
  /** How this row was read, when a step could not be done. Null when every step was done. */
  registryNote?: string | null;
  /** True for a row whose token ReserveWatch does not read on-chain. It has no token page. */
  registryOnly?: boolean;
  /** Factual sentence shown under the status on the calendar, when there is one. */
  statusDetail?: string | null;
}

export interface CoverageFact {
  network: string;
  status: 'MEASURED' | 'NOT_MEASURED';
  /** Tokens the report gives for this network. */
  reportTokens: number | null;
  reportTokensBasis: string | null;
  reportReserveDate: string | null;
  /** On-chain supply for this network, read by ReserveWatch. */
  supplyToday: number | null;
  supplyAsOf: string | null;
  /** reportTokens / supplyToday × 100, two decimals. Not a grade. */
  reportCoversPct: number | null;
  label: string;
}

export interface FreshnessView extends AttestationEntry {
  status: Freshness;
  /** Plain label. Not a letter grade and not a 0–100 score. */
  label: string;
  /** Whole days from the reserve date to asOf. */
  ageDays: number | null;
  asOf: string;
  nextReportExpectedBy: string | null;
  overduePerStatedCadence: boolean | null;
  coverage: CoverageFact;
}

const PAXOS_REPORT: IssuerReport = {
  issuer: 'Paxos',
  reserveDate: '2026-11-30',
  reserveAsOfText: 'as of November 30, 2026 at 5:00 PM Eastern Time',
  reportSignedDate: '2026-12-21',
  engagementType: "Independent Accountants' Examination Report (examination of management's assertion)",
  engagementStandard: 'Attestation standards established by the American Institute of Certified Public Accountants',
  independentFirm: 'KPMG LLP',
  reportPageUrl: 'https://www.paxos.com/transparency/paxg',
  sourcePdfUrl: 'https://framerusercontent.com/assets/l9DYLigrfO3kNBvpX7ECGtlYBXE.pdf',
  sourcePdfSha256: '9c9f62806090796d8aceb2f6fa5ffaf6d80dfe238de7d137831d14736addafdb',
  cadenceDays: 30,
  cadenceStatement: 'Paxos: "We publish monthly reserve reports on Paxos-issued digital assets."',
  cadenceSourceUrl: 'https://www.paxos.com/transparency/paxg',
  networkCounts: [
    { network: 'Ethereum', tokens: 442_851, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Ethereum' },
    { network: 'Solana', tokens: 4_435, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Solana' },
    { network: 'Robinhood', tokens: 10, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Robinhood' },
    { network: 'Base', tokens: 845, basis: 'Exhibit A line a, Total PAXG natively minted tokens, Blockchain Base' },
  ],
  reportStatedTotal: 'Exhibit A line a, Total column: 448,141 PAXG natively minted tokens; line d: 447,727 PAXG redeemable tokens outstanding (414 temporarily access-restricted nonredeemable)',
  metalStated: 'Exhibit B: 448,142 fine troy ounces of London Good Delivery gold',
  barLookupUrl: 'https://paxg.com',
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: ATTESTATION_CHECKED,
};

const TETHER_GOLD_REPORT: IssuerReport = {
  issuer: 'Tether Gold (XAUT / XAUt0)',
  reserveDate: '2026-09-30',
  reserveAsOfText: 'as of 30 September 2026 at 11:59 PM UTC',
  reportSignedDate: '2026-10-30',
  engagementType: 'Assurance report according to ISAE 3000R (reasonable assurance engagement)',
  engagementStandard: 'ISAE 3000 Revised, issued by the IAASB',
  independentFirm: 'BDO Advisory Services S.r.l.',
  reportPageUrl: 'https://gold.tether.to/reports/',
  sourcePdfUrl: 'https://gold.tether.to/docs/reports/attestations/ISAE_3000R_-_Opinion_TGRR_30.09.2026_RC187322026DV0235.pdf',
  sourcePdfSha256: 'f78f7a96b8f05a6bc916b0e8ade6b9357546f555af3a6505da1a16901a3149f3',
  cadenceDays: 90,
  cadenceStatement: 'Tether Gold reports page: "Explore our quarterly Gold Reserves reports."',
  cadenceSourceUrl: 'https://gold.tether.to/reports/',
  networkCounts: null,
  reportStatedTotal: '827,417.630000 XAU₮ tokens in circulation (one figure for all networks; the report gives no per-network count)',
  metalStated: '827,417.630 fine troy ounces of gold held by the Custodian',
  barLookupUrl: 'https://gold.tether.to/en/transparency',
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: ATTESTATION_CHECKED,
};

const MATRIXDOCK_REPORT: IssuerReport = {
  issuer: 'Matrixdock',
  reserveDate: '2026-06-30',
  reserveAsOfText: "'Parcel Ownership List' as of 30 June 2026 (bars attended on 03, 08 and 15 July 2026)",
  reportSignedDate: '2026-07-17',
  engagementType: 'Audit report: 100% physical audit of the bar inventory (physical inspection)',
  engagementStandard: null,
  independentFirm: 'Bureau Veritas (Shanghai) Limited / Bureau Veritas (S) Pte Ltd',
  reportPageUrl: 'https://docs.matrixdock.com/#/english/gold-token-xaum/physical-gold-vault-audit.md',
  sourcePdfUrl: 'https://docs.matrixdock.com/english/assets/Matrixdock%20Gold%20Bureau%20Veritas%20Audit%20Jul%202026.pdf',
  sourcePdfSha256: 'ee6eb7b6e2001d4997cf0bbcc2892a9eaa3c0e84d74d536a4d0a63c55004646b',
  cadenceDays: null,
  cadenceStatement: 'Matrixdock lists January and July reports and says audits are "regular". No day count was found on 2026-12-01 or on 2026-12-08, so no next-report date is computed.',
  cadenceSourceUrl: 'https://www.matrixdock.com/xaum',
  networkCounts: null,
  reportStatedTotal: null,
  metalStated: 'Five hundred and eight (508) LBMA gold kilo bars (the report counts bars; it gives no token count and no fine-ounce total)',
  barLookupUrl: null,
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: ATTESTATION_CHECKED,
};

const DGLD_REPORT: IssuerReport = {
  issuer: 'Gold Token SA',
  reserveDate: '2026-09-28',
  reserveAsOfText: 'as of September 28, 2026 at 10:51 (Europe/Zurich); tokens read at 11:04',
  reportSignedDate: '2026-10-22',
  engagementType: 'Agreed-upon procedures engagement',
  engagementStandard: 'Swiss Auditing Standard 920 (PS 920)',
  independentFirm: 'Grant Thornton AG',
  reportPageUrl: 'https://dgld.ch/audits',
  sourcePdfUrl: 'https://files.dgld.ch/reports/2026-Q3-GTSA-Grant_Thornton-Physical_Gold_Inventory_Report.pdf',
  sourcePdfSha256: 'bde5559f75750f5c0259270a64dd4ee4bd37ceb7d822fe3b0855f99fcd03d262',
  cadenceDays: 90,
  cadenceStatement: 'Gold Token SA, 2026-11-20: "The plan is to publish an inventory report every quarter."',
  cadenceSourceUrl: 'https://dgld.ch/news/dgld-first-independent-inventory-report',
  networkCounts: [
    { network: 'Ethereum', tokens: 1_603.687, basis: 'Procedure 3, tokens in circulation, Ethereum' },
    { network: 'Base', tokens: 401.159, basis: 'Procedure 3, tokens in circulation, Base' },
    { network: 'Solana', tokens: 407.109, basis: 'Procedure 3, tokens in circulation, Solana' },
  ],
  reportStatedTotal: 'Procedure 3, Total: 2,411.955 DGLD tokens in circulation',
  metalStated: '2,411.955 fine troy ounces across 6 bars',
  barLookupUrl: 'https://explorer.dgld.ch',
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: ATTESTATION_CHECKED,
  custodianDocuments: [DGLD_CUSTODIAN_LIST],
};

const VNX_REPORT: IssuerReport = {
  issuer: 'VNX Commodities AG',
  reserveDate: '2025-12-31',
  reserveAsOfText: 'as per December 31, 2025 at 23:59:59',
  reportSignedDate: '2026-03-23',
  engagementType: 'Agreed-upon procedures report (the file name says "Examination on Management Assertions")',
  engagementStandard: 'ISRS 4400 (Revised), Agreed-Upon Procedures Engagements',
  independentFirm: 'AREVA General Auditing and Trust Company Limited',
  reportPageUrl: 'https://vnx.li/vnxau-transparency',
  sourcePdfUrl: 'https://vnx.li/uploads/2026/03/VNX_Examination_on_Management_Assertions_VNXAU_31_12_2025_signiert.pdf',
  sourcePdfSha256: '1557e3257f63e769e1894be5a89c1ca31d4c058c069f082da5ed2a5098c58ed0',
  cadenceDays: null,
  cadenceStatement: 'VNX says auditors report "on a regular basis" and states no day count, so no next-report date is computed.',
  cadenceSourceUrl: 'https://vnx.li/vnxau-transparency',
  networkCounts: [
    { network: 'Ethereum', tokens: 4_770.83, basis: 'Ad 1, issued VNXAU-ETH tokens in the Reserve Report' },
    { network: 'Q', tokens: 690.51, basis: 'Ad 2, issued VNXAU-Q tokens in the Reserve Report' },
    { network: 'Polygon', tokens: 120.59, basis: 'Ad 3, issued VNXAU-MATIC tokens in the Reserve Report' },
    { network: 'Solana', tokens: 6_449.13, basis: 'Ad 4, issued VNXAU-SOL tokens in the Reserve Report (Solscan showed 6,448.00; the report says holders can burn small amounts)' },
    { network: 'Base', tokens: 1_068.94, basis: 'Ad 5, issued VNXAU-BASE tokens in the Reserve Report' },
  ],
  reportStatedTotal: 'Ad 8: total supply of 13,100.00 VNXAU tokens',
  metalStated: '13,100.00 brutto grams of gold at Philoro (custodian statement; the procedures did not include observing the gold)',
  barLookupUrl: null,
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: ATTESTATION_CHECKED,
};

/**
 * Matrixdock XAGm (silver). Matrixdock publishes one Bureau Veritas report for gold and silver, so the
 * file is the same PDF as the XAUm report (same SHA-256). The silver lines of the report are used here.
 * The docs page lists only the July 2026 silver report, and no cadence is stated for silver.
 */
const MATRIXDOCK_XAGM_REPORT: IssuerReport = {
  issuer: 'Matrixdock (XAGm)',
  reserveDate: '2026-06-30',
  reserveAsOfText: "'Parcel Ownership List' as of 30 June 2026 (bars attended on 03, 08 and 15 July 2026)",
  reportSignedDate: '2026-07-17',
  engagementType: 'Audit report: 100% physical audit of the bar inventory (physical inspection)',
  engagementStandard: null,
  independentFirm: 'Bureau Veritas (Shanghai) Limited / Bureau Veritas (S) Pte Ltd',
  reportPageUrl: 'https://docs.matrixdock.com/#/english/silver-token-xagm/physical-silver-vault-audit.md',
  sourcePdfUrl: 'https://docs.matrixdock.com/english/assets/Matrixdock%20Silver%20Bureau%20Veritas%20Audit%20Jul%202026.pdf',
  sourcePdfSha256: 'ee6eb7b6e2001d4997cf0bbcc2892a9eaa3c0e84d74d536a4d0a63c55004646b',
  cadenceDays: null,
  cadenceStatement: 'Matrixdock lists one silver report (July 2026) and says audits are provided. No day count was found on 2026-12-08, so no next-report date is computed.',
  cadenceSourceUrl: 'https://www.matrixdock.com/xagm',
  networkCounts: null,
  reportStatedTotal: null,
  metalStated: 'Sixty-six (66) Good Delivery silver bars of 1000 troy oz (the report counts bars; it gives no token count and no fine-ounce total). The same PDF also covers 508 gold kilo bars.',
  barLookupUrl: null,
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: ATTESTATION_CHECKED,
};

const KINESIS_AUDIT_PAGE = 'https://kinesis.money/audit-october-2026/';
const KINESIS_ARCHIVE = 'https://kinesis.money/audits/';
const KINESIS_PDF = 'https://kinesis.money/wp-content/uploads/2026/12/KM-Audit-Oct-2026.pdf';
const KINESIS_NOTE =
  'Read from the issuer PDF https://kinesis.money/wp-content/uploads/2026/12/KM-Audit-Oct-2026.pdf on 2026-12-25. ' +
  'The audits archive https://kinesis.money/audits/ lists October 2026 as the newest entry, audited by Bureau Veritas, gold and silver. ' +
  'kinesis.money HTML pages returned HTTP 403 to scripts; the PDF and the five page images linked from https://kinesis.money/audit-october-2026/ were fetched from the issuer host. ' +
  'The Kinesis Money letter in the PDF is dated 7 December 2026. The Bureau Veritas Commodities UK Limited letter is dated 3 December 2026; that firm date is stored as the report signed date. ' +
  'The Kinesis letter gives inventory and circulation figures as of 26 October 2026. Bureau Veritas names 28 October 2026 as the Audit Reference Date and attendance from 28 October to 3 November 2026. ' +
  'The Kinesis letter says the audit was conducted by Inspectorate International; the ABX letter says Inspectorate International is a Bureau Veritas company.';

/** Kinesis KAU (gold). Issuer: Kinesis Money. */
const KINESIS_KAU_REPORT: IssuerReport = {
  issuer: 'Kinesis Money (KAU)',
  reserveDate: '2026-10-26',
  reserveAsOfText: 'Allocated Bullion Exchange inventory report of 26 October 2026; the Kinesis letter gives circulation as of ledger number 46115280, Mon, 26 Oct 2026. Bureau Veritas names 28 October 2026 as the Audit Reference Date; attendance 28 October to 3 November 2026',
  reportSignedDate: '2026-12-03',
  engagementType: 'Bureau Veritas Commodities UK Limited metal audit letter of 3 December 2026, "in accordance with the agreed procedures for the Audit Reference Date of 28 October 2026" (the letter names no engagement standard). Kinesis letter of 7 December 2026 presents the results of its "latest independent audit and holdings verification"',
  engagementStandard: null,
  independentFirm: 'Bureau Veritas Commodities UK Limited (the signed report); Inspectorate International, a Bureau Veritas company (the Kinesis and ABX letters of 7 December 2026)',
  reportPageUrl: KINESIS_AUDIT_PAGE,
  sourcePdfUrl: KINESIS_PDF,
  sourcePdfSha256: 'dae78f51621bccce6be8eb8759b60ba74fc5265fbe1fedfc52c5dddf989c5dfc',
  cadenceDays: 182,
  cadenceStatement: 'Kinesis audits page: "Independent third-party audits are conducted biannually" and "two times a year". Stored as 182 days.',
  cadenceSourceUrl: KINESIS_ARCHIVE,
  networkCounts: [
    { network: 'Kinesis', tokens: 2_738_630.092, basis: 'Kinesis letter of 7 December 2026: KAU in circulation as of ledger number 46115280, Mon, 26 Oct 2026 (one KAU per gram of gold)' },
  ],
  reportStatedTotal: null,
  metalStated: 'Kinesis letter of 7 December 2026: "Gold (9999 fine equivalent): 2,741,630.092g". The letter adds that Kinesis carries an additional 3 x 1kg 9999 gold bars as reserve. Bureau Veritas letter of 3 December 2026: reconciled 2,741,630.092g fine gold.',
  barLookupUrl: null,
  livePorFeed: false,
  livePorName: null,
  livePorUrl: null,
  registryCheckedDate: ATTESTATION_CHECKED,
  registryNote: KINESIS_NOTE,
};

/** Kinesis KAG (silver). Same PDF as KAU. */
const KINESIS_KAG_REPORT: IssuerReport = {
  ...KINESIS_KAU_REPORT,
  issuer: 'Kinesis Money (KAG)',
  reserveAsOfText: 'Allocated Bullion Exchange inventory report of 26 October 2026; the Kinesis letter gives circulation as of ledger number 46138190, Mon, 26 Oct 2026. Bureau Veritas names 28 October 2026 as the Audit Reference Date; attendance 28 October to 3 November 2026',
  networkCounts: [
    { network: 'Kinesis', tokens: 3_672_140.447, basis: 'Kinesis letter of 7 December 2026: KAG in circulation as of ledger number 46138190, Mon, 26 Oct 2026 (one KAG per troy ounce of silver)' },
  ],
  metalStated: 'Kinesis letter of 7 December 2026: "Silver (999 fine equivalent): 3,677,235.278ozt". The letter adds that Kinesis carries an additional 5 x ~1000ozt 999 silver bars as reserve. Bureau Veritas letter of 3 December 2026: reconciled 3,677,235.278ozt fine silver.',
};

/** Which report each tracked token points at, and the network name the report uses for it. */
const TOKEN_REPORTS: Record<string, { report: IssuerReport; network: string }> = {
  'solana-paxg': { report: PAXOS_REPORT, network: 'Solana' },
  'ethereum-paxg': { report: PAXOS_REPORT, network: 'Ethereum' },
  'solana-xaut0': { report: TETHER_GOLD_REPORT, network: 'Solana' },
  'ethereum-xaut': { report: TETHER_GOLD_REPORT, network: 'Ethereum' },
  'solana-xaum': { report: MATRIXDOCK_REPORT, network: 'Solana' },
  'stellar-xaum': { report: MATRIXDOCK_REPORT, network: 'Stellar' },
  'solana-dgld': { report: DGLD_REPORT, network: 'Solana' },
  'solana-vnxau': { report: VNX_REPORT, network: 'Solana' },
  'stellar-vnxau': { report: VNX_REPORT, network: 'Stellar' },
  'matrixdock-xagm': { report: MATRIXDOCK_XAGM_REPORT, network: 'Not read by ReserveWatch' },
  'kinesis-kau': { report: KINESIS_KAU_REPORT, network: 'Kinesis' },
  'kinesis-kag': { report: KINESIS_KAG_REPORT, network: 'Kinesis' },
};

/**
 * Tokens with an issuer report on file that ReserveWatch does not read on-chain. They have no token page,
 * no supply reading, and are not in the tracked-token list. Their rows say so.
 */
export const REGISTRY_ONLY_TOKENS: { tokenId: string; name: string; metal: string; ledger: string }[] = [
  { tokenId: 'matrixdock-xagm', name: 'Matrixdock Silver (XAGm)', metal: 'Silver', ledger: 'Not read by ReserveWatch' },
  { tokenId: 'kinesis-kau', name: 'Kinesis Gold (KAU)', metal: 'Gold', ledger: 'Kinesis (not read by ReserveWatch)' },
  { tokenId: 'kinesis-kag', name: 'Kinesis Silver (KAG)', metal: 'Silver', ledger: 'Kinesis (not read by ReserveWatch)' },
];

/** Every distinct issuer report on file. The daily checker reads this list. */
export const ISSUER_REPORTS: IssuerReport[] = [PAXOS_REPORT, TETHER_GOLD_REPORT, MATRIXDOCK_REPORT, DGLD_REPORT, VNX_REPORT, MATRIXDOCK_XAGM_REPORT, KINESIS_KAU_REPORT, KINESIS_KAG_REPORT];

const STATED_CADENCE: Record<string, { days: number; statement: string; url: string }> = {
  'assetiko-xaua': { days: 90, statement: "Assetiko's gold page says independent reports are quarterly and will be posted once issued.", url: 'https://gold.assetiko.com' },
};

function ledgerOf(tokenId: string): string {
  if (TOKENS.some(token => token.id === tokenId)) return 'XRPL';
  const chain = CHAIN_TOKENS.find(token => token.id === tokenId);
  if (chain) return chain.ledger === 'solana' ? 'Solana' : 'Stellar';
  if (ETH_TOKENS.some(token => token.id === tokenId)) return 'Ethereum';
  return '';
}

function issuerName(tokenId: string): string {
  return TOKENS.find(token => token.id === tokenId)?.project
    ?? CHAIN_TOKENS.find(token => token.id === tokenId)?.project
    ?? ETH_TOKENS.find(token => token.id === tokenId)?.project
    ?? tokenId;
}

function fromReport(tokenId: string, report: IssuerReport, network: string): AttestationEntry {
  return {
    issuer: report.issuer,
    tokenId,
    network,
    reserveDate: report.reserveDate,
    reserveAsOfText: report.reserveAsOfText,
    reportSignedDate: report.reportSignedDate,
    engagementType: report.engagementType,
    engagementStandard: report.engagementStandard,
    independentFirm: report.independentFirm,
    reportPageUrl: report.reportPageUrl,
    sourcePdfUrl: report.sourcePdfUrl,
    sourcePdfSha256: report.sourcePdfSha256,
    cadenceDays: report.cadenceDays,
    cadenceStatement: report.cadenceStatement,
    cadenceSourceUrl: report.cadenceSourceUrl,
    networkCounts: report.networkCounts,
    reportStatedTotal: report.reportStatedTotal,
    metalStated: report.metalStated,
    barLookupUrl: report.barLookupUrl,
    livePorFeed: report.livePorFeed,
    livePorName: report.livePorName,
    livePorUrl: report.livePorUrl,
    registryCheckedDate: report.registryCheckedDate,
    reportDate: report.reserveDate,
    accountingFirm: report.independentFirm,
    officialReportUrl: report.reportPageUrl,
    checkedDate: report.registryCheckedDate,
    custodianDocuments: report.custodianDocuments,
    registryNote: report.registryNote ?? null,
    registryOnly: REGISTRY_ONLY_TOKENS.some(row => row.tokenId === tokenId),
    statusDetail: report.statusDetail ?? null,
  };
}

export function custodianDocumentText(doc: CustodianDocument): string {
  return `Custodian document from ${doc.publisher}, document date ${doc.documentDate}. ${doc.stated} ${doc.limit} PDF: ${doc.url}. SHA-256 ${doc.sha256}.`;
}

function unpublished(tokenId: string): AttestationEntry {
  const stated = STATED_CADENCE[tokenId];
  return {
    issuer: issuerName(tokenId),
    tokenId,
    network: ledgerOf(tokenId),
    reserveDate: null,
    reserveAsOfText: null,
    reportSignedDate: null,
    engagementType: null,
    engagementStandard: null,
    independentFirm: null,
    reportPageUrl: null,
    sourcePdfUrl: null,
    sourcePdfSha256: null,
    cadenceDays: stated?.days ?? null,
    cadenceStatement: stated?.statement ?? null,
    cadenceSourceUrl: stated?.url ?? null,
    networkCounts: null,
    reportStatedTotal: null,
    metalStated: null,
    barLookupUrl: null,
    livePorFeed: false,
    livePorName: null,
    livePorUrl: null,
    registryCheckedDate: ATTESTATION_CHECKED,
    reportDate: null,
    accountingFirm: null,
    officialReportUrl: null,
    checkedDate: ATTESTATION_CHECKED,
  };
}

export function attestationFor(tokenId: string): AttestationEntry {
  const link = TOKEN_REPORTS[tokenId];
  return link ? fromReport(tokenId, link.report, link.network) : unpublished(tokenId);
}

export function trackedTokenIds(): string[] {
  return [...TOKENS.map(token => token.id), ...CHAIN_TOKENS.map(token => token.id), ...ETH_TOKENS.map(token => token.id)];
}

/** Issuer reports for tokens ReserveWatch does not read on-chain. Kept apart from allAttestations(). */
export function registryOnlyAttestations(): AttestationEntry[] {
  return REGISTRY_ONLY_TOKENS.map(row => attestationFor(row.tokenId));
}

export function allAttestations(): AttestationEntry[] {
  return trackedTokenIds().map(attestationFor);
}

export function isTrackedToken(tokenId: string): boolean {
  return trackedTokenIds().includes(tokenId);
}

/** Whole UTC days from `from` to `to`. Negative when `from` is after `to`. */
export function ageDays(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Reserve date + issuer-stated cadence + REPORT_GRACE_DAYS. Null without a reserve date or a stated cadence. */
export function nextReportExpectedBy(entry: Pick<AttestationEntry, 'reserveDate' | 'cadenceDays'>): string | null {
  if (!entry.reserveDate || entry.cadenceDays == null || entry.cadenceDays <= 0) return null;
  return addDays(entry.reserveDate, entry.cadenceDays + REPORT_GRACE_DAYS);
}

export function freshnessStatus(entry: Pick<AttestationEntry, 'reserveDate' | 'cadenceDays'>, asOf: string): Freshness {
  if (!entry.reserveDate) return 'UNPUBLISHED';
  const due = nextReportExpectedBy(entry);
  if (!due) return 'NO_STATED_CADENCE';
  return asOf > due ? 'OVERDUE_PER_STATED_CADENCE' : 'WITHIN_STATED_CADENCE';
}

export function freshnessLabel(status: Freshness): string {
  if (status === 'UNPUBLISHED') return 'Not published / none found';
  if (status === 'NO_STATED_CADENCE') return 'Dated report on file; issuer states no cadence';
  if (status === 'OVERDUE_PER_STATED_CADENCE') return "Overdue per issuer's stated cadence";
  return "Within issuer's stated cadence";
}

/** On-chain supply for one tracked token on its own network, with the time it was read. */
export interface SupplyFact { supply: number | null; asOf: string | null }
export type SupplyLookup = (tokenId: string) => SupplyFact | null;

let supplyLookup: SupplyLookup = () => null;
/** The server sets this once so the page, the JSON API, and the MCP tool share the same reading. */
export function setAttestationSupplyLookup(fn: SupplyLookup | null): void {
  supplyLookup = fn ?? (() => null);
}

export function coverageFor(entry: AttestationEntry, lookup: SupplyLookup = supplyLookup): CoverageFact {
  const base = { network: entry.network, reportReserveDate: entry.reserveDate };
  const notMeasured = (label: string, extra: Partial<CoverageFact> = {}): CoverageFact => ({
    ...base, status: 'NOT_MEASURED', reportTokens: null, reportTokensBasis: null, supplyToday: null, supplyAsOf: null, reportCoversPct: null,
    label, ...extra,
  });
  if (!entry.reserveDate) return notMeasured('Not measured: no dated report on file.');
  const count = entry.networkCounts?.find(row => row.network === entry.network) ?? null;
  if (!count) {
    const why = entry.networkCounts == null
      ? entry.reportStatedTotal
        ? 'Not measured: the report gives one figure for all networks, not a count for this network.'
        : 'Not measured: the report gives no token count.'
      : `Not measured: the report gives no count for ${entry.network}.`;
    return notMeasured(why);
  }
  const live = lookup(entry.tokenId);
  const reportPart = { reportTokens: count.tokens, reportTokensBasis: count.basis };
  if (entry.registryOnly) {
    return notMeasured(`Not measured: ReserveWatch does not read ${entry.network} supply. The report counts ${fmtCount(count.tokens)} tokens on ${entry.network} as of ${entry.reserveDate}.`, reportPart);
  }
  if (!live || live.supply == null || !(live.supply > 0)) {
    return notMeasured(`Not measured: ${entry.network} supply was not read this run. The report counts ${fmtCount(count.tokens)} tokens on ${entry.network}.`, reportPart);
  }
  const pct = Math.round((count.tokens / live.supply) * 10_000) / 100;
  return {
    ...base, ...reportPart, status: 'MEASURED', supplyToday: live.supply, supplyAsOf: live.asOf, reportCoversPct: pct,
    label: `The report counts ${fmtCount(count.tokens)} tokens on ${entry.network} as of ${entry.reserveDate}. On-chain supply read ${live.asOf ? live.asOf.slice(0, 16).replace('T', ' ') + ' UTC' : 'this run'} is ${fmtCount(live.supply)}. The report's count is ${pct.toFixed(2)}% of today's supply.`,
  };
}

function fmtCount(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export function presentAttestation(tokenId: string, asOf = new Date().toISOString().slice(0, 10), lookup: SupplyLookup = supplyLookup): FreshnessView {
  const entry = attestationFor(tokenId);
  const status = freshnessStatus(entry, asOf);
  const due = nextReportExpectedBy(entry);
  return {
    ...entry,
    status,
    label: freshnessLabel(status),
    ageDays: entry.reserveDate ? ageDays(entry.reserveDate, asOf) : null,
    asOf,
    nextReportExpectedBy: due,
    overduePerStatedCadence: due ? asOf > due : null,
    coverage: coverageFor(entry, lookup),
  };
}

export function presentRegistryOnly(asOf = new Date().toISOString().slice(0, 10), lookup: SupplyLookup = supplyLookup): FreshnessView[] {
  return REGISTRY_ONLY_TOKENS.map(row => presentAttestation(row.tokenId, asOf, lookup));
}

export function presentAttestations(asOf = new Date().toISOString().slice(0, 10), lookup: SupplyLookup = supplyLookup): FreshnessView[] {
  return allAttestations().map(entry => presentAttestation(entry.tokenId, asOf, lookup));
}
