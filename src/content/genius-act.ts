// GENIUS Act v1 Baseline Readiness Matrix. English-only curated snapshot.
// Every figure below was read from the issuer PDF or issuer page named in the row
// on GENIUS_ACT_CHECKED. A missing figure is "Not measured", never $0.
// Nothing here is a grade, a score, a seal, or a finding that an issuer is ready,
// late, safe, or unsafe. ReserveWatch has not audited any reserve.

export const GENIUS_ACT_PATH = '/genius-act';
export const GENIUS_ACT_CHECKED = '2026-12-29';
export const GENIUS_ACT_CSV_PATH = '/genius-act.csv';
export const GENIUS_ACT_API_PATH = '/api/genius-act';

export const FEDERAL_NON_AFFILIATION =
  'ReserveWatch is an independent private monitor. It is not affiliated with, endorsed by, or acting for the Office of the Comptroller of the Currency, the Federal Deposit Insurance Corporation, the Board of Governors of the Federal Reserve System, the National Credit Union Administration, or the U.S. Department of the Treasury. 18 U.S.C. § 709 and 12 C.F.R. Part 328 restrict the use of those agencies\' names, seals, and symbols.';

export const GENIUS_ACT_DISCLAIMER =
  'Issuer-published reports and issuer pages only. ReserveWatch has not audited any reserve. This page is not investment, financial, legal, or tax advice, and it is not a finding that any issuer is permitted, late, or ready under the GENIUS Act.';

export const COVERAGE_FROM_PDF_RULE =
  'PDF coverage divides the two figures printed in the same issuer report, on the same as-of date and in the same unit. It is never computed from ReserveWatch on-chain supply, and it is not a solvency finding.';

export const ONCHAIN_PARTIAL_LABEL = 'On-chain supply, partial (4 tracked ledgers: Ethereum, Solana, Stellar, XRPL)';

export const UNIT_TRAP_NOTE =
  'OCC Table 1 and FDIC Table 1 are labeled "in thousands of U.S. dollars". The issuer PDFs on this page print whole dollars. Do not multiply or divide a figure by 1,000 unless the source document itself says the unit is thousands.';

export const WEEKEND_DEADLINE_NOTE =
  'January 31, 2027 and February 28, 2027 are both Sundays. Neither the OCC noon rule nor the FDIC close-of-business rule moves a weekend deadline to the next business day. A Sunday date is not, by itself, a late filing.';

export const OCC_TABLE1_ROWS = [
  { id: 'outstanding', label: 'Total outstanding payment stablecoins' },
  { id: 'insured-deposits', label: 'Insured deposits' },
  { id: 'uninsured-deposits', label: 'Uninsured deposits' },
  { id: 'treasuries', label: 'Treasury bills, Treasury notes, or Treasury bonds' },
  { id: 'other-gov', label: 'Other similarly liquid Federal Government-issued assets approved by the OCC' },
  { id: 'repo', label: 'Money received under repurchase agreements' },
  { id: 'reverse-repo', label: 'Reverse repurchase agreements' },
  { id: 'mmf', label: 'Securities issued by an investment company solely invested in qualifying reserve assets' },
  { id: 'tokenized', label: 'Reserves in tokenized form' },
  { id: 'coins', label: 'Total face value of reserve assets comprising United States coins and currency' },
  { id: 'total-reserves', label: 'Total reserve assets' },
  { id: 'repo-liabilities', label: 'Outstanding repurchase agreement liabilities' },
  { id: 'reserve-asset-value', label: 'Reserve asset value' },
] as const;

export type Table1RowId = (typeof OCC_TABLE1_ROWS)[number]['id'];

export interface Table1Cell {
  rowId: Table1RowId;
  /** Issuer PDF wording, or "Not in latest PDF" / "Not measured". */
  issuerLine: string;
  amount: string;
  geographicLocation: string;
  averageTenor: string;
}

export interface GeniusContract {
  ledger: string;
  address: string;
  sourceUrl: string;
}

export interface GeniusReport {
  reserveDate: string;
  otherSnapshotDates: string[];
  reportSignedDate: string;
  engagementType: string;
  independentFirm: string;
  reportPageUrl: string;
  sourcePdfUrl: string;
  sourcePdfSha256: string;
  unitInPdf: 'whole US dollars';
  tokensLabel: string;
  tokensOutstanding: number;
  reservesLabel: string;
  reservesUsd: number;
  imageOnlyLetterhead: boolean;
  imageOnlyNotes: string[];
  pendingManualQa: string[];
}

export interface GeniusRedemption {
  policyUrl: string;
  feeUrl: string | null;
  observedDate: string;
  htmlSha256: string | null;
  feeHtmlSha256: string | null;
  standalone1512PageLive: boolean;
  policySummary: string;
  feeSummary: string;
}

export interface GeniusIssuer {
  id: string;
  ticker: string;
  displayName: string;
  legalEntity: string;
  regulator: string;
  regulatorNote: string;
  monthlyDeadline: string;
  tickerCollision: string | null;
  contracts: GeniusContract[];
  report: GeniusReport;
  table1: Table1Cell[];
  redemption: GeniusRedemption;
  stateCapWatch: string | null;
  notes: string[];
}

const CHECKED = GENIUS_ACT_CHECKED;
const NOT_IN_PDF = 'Not in latest PDF';
const NOT_MEASURED = 'Not measured';

function cell(rowId: Table1RowId, issuerLine: string, amount: string, geographicLocation = NOT_IN_PDF, averageTenor = NOT_IN_PDF): Table1Cell {
  return { rowId, issuerLine, amount, geographicLocation, averageTenor };
}

function missing(rowId: Table1RowId): Table1Cell {
  return cell(rowId, NOT_IN_PDF, NOT_MEASURED);
}

export function pdfCoveragePct(reservesUsd: number | null, tokens: number | null): number | null {
  if (reservesUsd == null || tokens == null || !(tokens > 0) || !(reservesUsd >= 0)) return null;
  return (reservesUsd / tokens) * 100;
}

export function formatTokens(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function formatUsdWhole(n: number): string {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
}

export const GENIUS_EXCLUDED = [
  { ticker: 'USDT', reason: 'Foreign-issued. The GENIUS Act platform restriction for non-permitted issuers is dated about July 18, 2028. Cut from v1.' },
  { ticker: 'USDG', reason: 'Issued by Paxos Digital Singapore and Paxos Issuance Europe, not a U.S. issuer. Cut from v1.' },
  { ticker: 'AUSD', reason: 'Bermuda Monetary Authority issuer. Cut from v1.' },
  { ticker: 'FIUSD', reason: 'Fiserv pivoted in October 2026 and retired the launch target. Cut from v1.' },
] as const;

export const GENIUS_WATCHLIST = [
  { ticker: 'USDtb', note: 'Anchorage Digital Bank. v1.5 watchlist, not in the v1 matrix.' },
  { ticker: 'FIDD', note: 'Fidelity Digital Assets, N.A. Public report page is behind a login as of this snapshot. v1.5 watchlist.' },
  { ticker: 'USDPT', note: 'Western Union / Anchorage. v1.5 watchlist, not in the v1 matrix.' },
] as const;

export const OCC_STATUS_CHECKED = CHECKED;
export const OCC_STATUS_URL = 'https://www.occ.gov/topics/charters-and-licensing/genius-act/index-genius-act.html';
export const OCC_STATUS_SHA256 = '22a124b7d110d64e7a7723bf3ac96dedf8a4e375707bed0daa2da89acc1698d6';

export const OCC_WAIVER_ROWS = [
  { dateReceived: '2026-12-18', applicant: 'Anzens, Inc.', status: 'Pending' },
  { dateReceived: '2026-12-16', applicant: '1MONEY USA, INC.', status: 'Pending' },
] as const;

export const OCC_APPLICATION_ROWS = [
  { dateReceived: '2026-12-18', applicant: 'Anzens, Inc.', applicationType: 'License', status: 'Pending' },
  { dateReceived: '2026-12-16', applicant: '1MONEY USA, INC.', applicationType: 'License', status: 'Pending' },
] as const;

export const TREASURY_SAFE_HARBOR = {
  date: '2026-12-23',
  sourceUrl: 'https://home.treasury.gov/news/press-releases/sb0721',
  rulePdfUrl: 'https://home.treasury.gov/system/files/136/TreasuryStateSimilarityFinalRule.pdf',
  rulePdfSha256: 'c35920be8e6616cfa2fe288e6b00fcc13ef561bf09bcfc9321c2ede70019b53c',
  summary:
    'Treasury published a final rule on state-level regulatory regimes. Issuers with consolidated outstanding issuance of up to $10 billion may use a state regime if that regime is certified as substantially similar. A 12-month transitional window, starting January 18, 2027, covers certain state-licensed issuers that were issuing before December 1, 2026. Under 12 C.F.R. § 1523.4(d)(3)(iv), new issuance under that window may not exceed 200 percent of the issuer\'s own new issuance from December 1, 2025 through November 30, 2026. This page does not decide whether any issuer qualifies.',
};

export const GENIUS_CORRECTIONS: { date: string; path: string; field: string; was: string; now: string; sourceUrl: string; note: string }[] = [
  {
    date: '2026-12-29',
    path: '/genius-act/rlusd',
    field: 'RLUSD November 2026 report',
    was: 'October 30, 2026 PDF: 2,431,297,558 outstanding units and $2,563,810,766 reserves',
    now: 'November 30, 2026 PDF: 2,723,179,293 outstanding units and $2,869,471,047 reserves',
    sourceUrl: 'https://cdn.sanity.io/files/ior4a5y3/production/d64cae000667fdbce0e5777528cd99f7fde08cb4.pdf/RLUSD%20Attestation%20Report%20-%20Nov%2726_Final.pdf',
    note: 'Figures read from the November 2026 RLUSD attestation PDF listed on the issuer transparency page.',
  },
  {
    date: '2026-12-29',
    path: '/genius-act/usat',
    field: 'USAT November 2026 report',
    was: 'October 31, 2026 PDF: 174,700,789 redeemable tokens and $175,379,872 reserves',
    now: 'November 30, 2026 PDF: 174,644,408 redeemable tokens and $175,340,157 reserves',
    sourceUrl: 'https://learn.anchorage.com/11.30.26_USAT-Stablecoin-Attestation-Report.pdf',
    note: 'Figures read from the November 30, 2026 USAT attestation PDF listed on the issuer attestations page.',
  },
  {
    date: '2026-12-29',
    path: '/genius-act/gusd',
    field: 'GUSD November 2026 report',
    was: 'October 30, 2026 PDF: 35,602,333.53 GUSD issued and in circulation and $35,602,333.53 Total Reserve',
    now: 'November 30, 2026 PDF: 33,800,888.00 GUSD issued and in circulation and $33,800,888.00 Total Reserve',
    sourceUrl: 'https://assets.ctfassets.net/jg6lo9a2ukvr/5oPozLW1EEW8f6MS9e9UCj/6906c41dc33271aa7aae910e8088a7eb/GUSD_Reserves_Report__November_2026.pdf',
    note: 'Figures read from the November 30, 2026 GUSD reserves report PDF listed in Gemini\'s public report feed.',
  },
];

export const GENIUS_ISSUERS: GeniusIssuer[] = [
  {
    id: 'usdc',
    ticker: 'USDC',
    displayName: 'USD Coin',
    legalEntity: 'Circle Internet Financial, LLC',
    regulator: 'State money-transmitter licenses and NYDFS',
    regulatorNote: 'The November 2026 examination report is addressed to Circle Internet Group, Inc. USDC is issued and redeemed by Circle Internet Financial, LLC and Circle Internet Financial Europe SAS. The report covers global USDC in circulation, not a U.S.-only slice. Circle National Trust / First National Digital Currency Bank, N.A. is a separate OCC charter and is not the issuer named on this report.',
    monthlyDeadline: 'Not an OCC noon filer on this snapshot. Current reports follow Circle\'s own monthly examination cadence. NYDFS 23 NYCRR Part 202 adoption is unconfirmed.',
    tickerCollision: null,
    contracts: [
      { ledger: 'Ethereum', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', sourceUrl: 'https://developers.circle.com/stablecoins/usdc-contract-addresses' },
      { ledger: 'Solana', address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', sourceUrl: 'https://developers.circle.com/stablecoins/usdc-contract-addresses' },
      { ledger: 'Stellar', address: 'USDC-GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN', sourceUrl: 'https://developers.circle.com/stablecoins/usdc-contract-addresses' },
      { ledger: 'XRPL', address: '5553444300000000000000000000000000000000.rGm7WCVp9gb4jZHWTEtGUr4dd74z2XuWhE', sourceUrl: 'https://developers.circle.com/stablecoins/usdc-contract-addresses' },
    ],
    report: {
      reserveDate: '2026-11-30',
      otherSnapshotDates: ['2026-11-13'],
      reportSignedDate: '2026-12-22',
      engagementType: 'Examination of management\'s assertion under AICPA attestation standards',
      independentFirm: 'Deloitte & Touche LLP',
      reportPageUrl: 'https://www.circle.com/transparency',
      sourcePdfUrl: 'https://6778953.fs1.hubspotusercontent-na1.net/hubfs/6778953/USDCAttestationReports/2026/2026%20USDC_Examination%20Report%20November%2026.pdf',
      sourcePdfSha256: 'd8bd33e9f23c1ec576170fd639fe612752f741df9334dae75c82f40de21f96d3',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'USDC in Circulation',
      tokensOutstanding: 68019310326,
      reservesLabel: 'Fair Value of Assets Held in USDC Reserve',
      reservesUsd: 68097666030,
      imageOnlyLetterhead: true,
      imageOnlyNotes: ['Page 1 embeds the Deloitte & Touche LLP letterhead as a raster image. The firm name on this snapshot was read from that image on 2026-12-26. A later month still needs page-1 OCR plus human QA before it is published.'],
      pendingManualQa: [],
    },
    table1: [
      cell('outstanding', 'USDC in Circulation', '68,019,310,326'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash held at regulated financial institutions (insured vs uninsured not split)', '$8,900,649,957'),
      cell('treasuries', 'Circle Reserve Fund TOTAL U.S. TREASURY SECURITIES $18,860,436,964 plus OTHER USDC RESERVE ASSETS TOTAL U.S. TREASURY SECURITIES $2,228,157,584', '$21,088,594,548'),
      missing('other-gov'),
      cell('repo', 'U.S. Treasury Repurchase Agreements', '$36,353,000,000'),
      missing('reverse-repo'),
      cell('mmf', 'Circle Reserve Fund is a Rule 2a-7 government money market fund; the PDF lists the fund\'s underlying assets rather than one NAV line', 'See fund asset lines'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'TOTAL USDC RESERVE ASSETS AS OF NOVEMBER 30, 2026', '$68,097,666,030'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://www.circle.com/legal/usdc-terms',
      feeUrl: 'https://www.circle.com/legal/usdc-terms',
      observedDate: CHECKED,
      htmlSha256: '1d29826da796eac00edc183b1329032e062cc45dc5fd3349ae3e3bf054802f6f',
      feeHtmlSha256: '1d29826da796eac00edc183b1329032e062cc45dc5fd3349ae3e3bf054802f6f',
      standalone1512PageLive: false,
      policySummary: 'USDC Terms, last updated October 15, 2026: Circle commits to redeem 1 USDC for 1 USD, subject to the terms, applicable law, and any fees where applicable. Direct redemption requires a Circle Mint account.',
      feeSummary: 'The terms point to the Circle Product Fee Schedule and say Circle will not charge fees for tokenizing USD for USDC or receiving USDC, except as disclosed. A standalone GENIUS Act § 15.12 fee page was not observed.',
    },
    stateCapWatch: 'Latest PDF USDC in circulation is above $10 billion. The Treasury state-regime option is written for issuers at or under $10 billion. This page does not decide Circle\'s path.',
    notes: [
      'Circle and Paxos PDFs carry two snapshot dates. Figures on this page use November 30, 2026 unless a line says otherwise.',
      'USDC circulates on many networks. ReserveWatch tracks four ledgers. Those four readings are not a total supply and are not compared with attested reserves.',
    ],
  },
  {
    id: 'rlusd',
    ticker: 'RLUSD',
    displayName: 'Ripple USD',
    legalEntity: 'Standard Custody & Trust Company, LLC',
    regulator: 'NYDFS limited purpose trust company',
    regulatorNote: 'The November 2026 report names Standard Custody & Trust Company, LLC d/b/a Ripple Custody & Trust Co. Ripple National Trust Bank is named in the user terms as collateral trustee. That charter does not issue RLUSD on this snapshot.',
    monthlyDeadline: 'NYDFS issuer. OCC noon and FDIC close-of-business rules do not apply to this charter on this snapshot. NYDFS 23 NYCRR Part 202 adoption is unconfirmed.',
    tickerCollision: null,
    contracts: [
      { ledger: 'XRPL', address: 'rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De', sourceUrl: 'https://docs.ripple.com/products/stablecoin/overview/token-addresses' },
      { ledger: 'Ethereum', address: '0x8292bb45bf1ee4d140127049757c2e0ff06317ed', sourceUrl: 'https://docs.ripple.com/products/stablecoin/overview/token-addresses' },
    ],
    report: {
      reserveDate: '2026-11-30',
      otherSnapshotDates: ['2026-11-09'],
      reportSignedDate: '2026-12-18',
      engagementType: 'Examination of management\'s assertion under AICPA attestation standards',
      independentFirm: 'Deloitte & Touche LLP',
      reportPageUrl: 'https://ripple.com/products/stablecoin/transparency/',
      sourcePdfUrl: 'https://cdn.sanity.io/files/ior4a5y3/production/d64cae000667fdbce0e5777528cd99f7fde08cb4.pdf/RLUSD%20Attestation%20Report%20-%20Nov%2726_Final.pdf',
      sourcePdfSha256: 'f87c64d55cbda2f8f6976e84bffbbad102ec04d4c04ab64b4f23d7419410281a',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'Outstanding Stablecoin Units',
      tokensOutstanding: 2723179293,
      reservesLabel: 'Market value of the Reserves',
      reservesUsd: 2869471047,
      imageOnlyLetterhead: true,
      imageOnlyNotes: [
        'The Deloitte & Touche LLP letterhead is a raster image. The firm name on this snapshot was read from that image on 2026-12-29.',
        'The asset-class breakdown is printed as an image without a text layer. Composition figures on this snapshot were read from that image on 2026-12-29.',
      ],
      pendingManualQa: [],
    },
    table1: [
      cell('outstanding', 'Outstanding Stablecoin Units', '2,723,179,293'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash deposits held at U.S. regulated financial institutions (insured vs uninsured not split)', '$376,464,825'),
      cell('treasuries', 'U.S. Treasury bills: Subtotal', '$1,938,368,999'),
      missing('other-gov'),
      missing('repo'),
      missing('reverse-repo'),
      cell('mmf', 'Government money-market funds', '$559,637,223'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'Total Market Value of the Reserve', '$2,869,471,047'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://ripple.com/legal/stablecoin/',
      feeUrl: 'https://ripple.com/products/stablecoin/features/',
      observedDate: CHECKED,
      htmlSha256: 'fe1ca124f1af166034ba65aa8a51c860e74cebeffb07694ec52a212371606f0b',
      feeHtmlSha256: '5f9cc6cf0b381ee0d18a9498539331eb3a168b68de2232586075ba8e690ee21f',
      standalone1512PageLive: false,
      policySummary: 'RLUSD User Terms, last updated November 16, 2026: each RLUSD can be redeemed by Customers for one U.S. dollar with Ripple, subject to the RLUSD Customer Agreement. Users without a customer account do not redeem directly.',
      feeSummary: 'Ripple Mint features page: "Ripple Mint charges no mint or redeem fees." The user terms also say redemption is less Fees, and Fees is defined in the Customer Agreement. A standalone § 15.12 page was not observed.',
    },
    stateCapWatch: 'Latest PDF outstanding units are under $10 billion. NYDFS issuers are on the Treasury $10 billion / 200% state transitional-window watch. This page does not decide eligibility.',
    notes: [
      'Ripple robots.txt disallows /files/ and /reports/. This snapshot uses the content-server PDF link from the transparency page.',
      'Outstanding units include Frozen Units. The November 30 footnote prints 40,884,708 Frozen Units.',
      'The November 30 asset-class image also prints an adjustments-due-to-timing line of ($5,000,000). That line is part of the PDF total and is not a separate Table 1 row.',
    ],
  },
  {
    id: 'pyusd',
    ticker: 'PYUSD',
    displayName: 'PayPal USD',
    legalEntity: 'Paxos Trust Company, National Association',
    regulator: 'OCC national trust bank',
    regulatorNote: 'The November 2026 report says Paxos Trust Company, LLC converted to Paxos Trust Company, National Association on December 12, 2025 and is supervised by the OCC. The report splits natively minted tokens from redeemable tokens.',
    monthlyDeadline: 'OCC 12 C.F.R. § 15.11(e): publish by noon on the last day of each month, as of noon on the last day of the previous month, once the GENIUS Act rules apply.',
    tickerCollision: null,
    contracts: [
      { ledger: 'Ethereum', address: '0x6c3ea9036406852006290770BEdFcAbA0e23A0e8', sourceUrl: 'https://docs.paxos.com/guides/stablecoin/pyusd/mainnet' },
      { ledger: 'Solana', address: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', sourceUrl: 'https://docs.paxos.com/guides/stablecoin/pyusd/mainnet' },
      { ledger: 'Stellar', address: 'GDQE7IXJ4HUHV6RQHIUPRJSEZE4DRS5WY577O2FY6YQ5LVWZ7JZTU2V5', sourceUrl: 'https://framerusercontent.com/assets/a6gPmqlTHzJPJwIGBUfLe5Nl9x0.pdf' },
    ],
    report: {
      reserveDate: '2026-11-30',
      otherSnapshotDates: ['2026-11-12'],
      reportSignedDate: '2026-12-21',
      engagementType: 'Independent Accountants\' Examination Report under AICPA attestation standards',
      independentFirm: 'KPMG LLP',
      reportPageUrl: 'https://www.paxos.com/transparency/pyusd',
      sourcePdfUrl: 'https://framerusercontent.com/assets/a6gPmqlTHzJPJwIGBUfLe5Nl9x0.pdf',
      sourcePdfSha256: 'b126ab292a3222a351f89639972ab40ba6c5493861b1ebb42c76659fa338803d',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'Total PYUSD redeemable tokens outstanding (Exhibit A line d)',
      tokensOutstanding: 2311579132,
      reservesLabel: 'Total redemption assets in United States Dollar (Exhibit B)',
      reservesUsd: 2319550078,
      imageOnlyLetterhead: false,
      imageOnlyNotes: [],
      pendingManualQa: ['Paxos PDF link hashes name only the month. The date inside this PDF is November 12 and November 30, 2026.'],
    },
    table1: [
      cell('outstanding', 'Total PYUSD redeemable tokens outstanding', '2,311,579,132'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash; uninsured FDIC demand deposits printed as $121,812,461', '$122,315,745'),
      cell('treasuries', 'Obligations of U.S. Treasury, at fair value', '$249,783,333'),
      missing('other-gov'),
      cell('repo', 'Repurchase agreements, at fair value', '$1,947,451,000'),
      missing('reverse-repo'),
      cell('mmf', 'Government money market funds, at net asset value: the PDF prints a dash and says the Company held none', 'None held'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'Total redemption assets in United States Dollar', '$2,319,550,078'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://www.paxos.com/terms-and-conditions/stablecoin-terms-conditions',
      feeUrl: 'https://www.paxos.com/terms-and-conditions/stablecoin-terms-conditions',
      observedDate: CHECKED,
      htmlSha256: 'e120688276a1deb59f6e1d74aeb0cb7625f5cbdfb83fce9aed0ccfa23fff7b54',
      feeHtmlSha256: 'e120688276a1deb59f6e1d74aeb0cb7625f5cbdfb83fce9aed0ccfa23fff7b54',
      standalone1512PageLive: false,
      policySummary: 'Paxos USD Stablecoin Terms, last modified December 7, 2026: only Customers may redeem. Redemptions are one-for-one. PayPal\'s PYUSD page returned HTTP 403 to a scripted fetch; this snapshot uses the Paxos terms and transparency pages.',
      feeSummary: 'The same terms say "Paxos will not charge you fees for redeeming USD Stablecoins." Banks and wallets may still charge. A standalone § 15.12 page was not observed.',
    },
    stateCapWatch: null,
    notes: [
      'PayPal PYUSD marketing pages are not the source for this row.',
      'Natively minted PYUSD on November 30, 2026 is 2,311,861,258. Redeemable outstanding is 2,311,579,132 after 282,126 temporarily access-restricted tokens.',
    ],
  },
  {
    id: 'usd1',
    ticker: 'USD1',
    displayName: 'USD1',
    legalEntity: 'BitGo Bank & Trust, N.A.',
    regulator: 'OCC national trust bank',
    regulatorNote: 'The November 2026 report names BitGo Bank & Trust, N.A. as issuer. The USD1 brand is owned by World Liberty Financial, Inc. and SC Financial Technologies, LLC. BitGo is the redemption obligor named in the report.',
    monthlyDeadline: 'OCC 12 C.F.R. § 15.11(e): publish by noon on the last day of each month, as of noon on the last day of the previous month, once the GENIUS Act rules apply.',
    tickerCollision: null,
    contracts: [
      { ledger: 'Ethereum', address: '0x8d0d000ee44948fc98c9b98a4fa4921476f08b0d', sourceUrl: 'https://docs.worldlibertyfinancial.com/usd1-token/contract-addresses' },
      { ledger: 'Solana', address: 'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB', sourceUrl: 'https://docs.worldlibertyfinancial.com/usd1-token/contract-addresses' },
    ],
    report: {
      reserveDate: '2026-11-30',
      otherSnapshotDates: ['2026-11-11'],
      reportSignedDate: '2026-12-23',
      engagementType: 'Independent Accountants\' Examination Report under AICPA attestation standards',
      independentFirm: 'KPMG LLP',
      reportPageUrl: 'https://www.bitgo.com/usd1/attestations/',
      sourcePdfUrl: 'https://landing.bitgo.com/rs/552-OGK-141/images/USD1_Reserve_Attestation_Report_November_2026.pdf?version=0',
      sourcePdfSha256: '6550bed3b3a8cb0aaa6a18dfe5aa335060f10417d972c03149d825f61a1a5309',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'Total USD1 redeemable tokens outstanding',
      tokensOutstanding: 2414774216,
      reservesLabel: 'Total redemption assets available for USD1 redeemable tokens outstanding',
      reservesUsd: 2449129601,
      imageOnlyLetterhead: false,
      imageOnlyNotes: [],
      pendingManualQa: [],
    },
    table1: [
      cell('outstanding', 'Total USD1 redeemable tokens outstanding', '2,414,774,216'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash and cash equivalents, at par (Demand Deposit Accounts)', '$867,369,440'),
      missing('treasuries'),
      missing('other-gov'),
      missing('repo'),
      missing('reverse-repo'),
      cell('mmf', 'Government Money Market funds, at net asset value (CUSIP: 31607A703)', '$1,581,760,161'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'Total redemption assets available', '$2,449,129,601'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://www.bitgo.com/legal/bitgo-coin-minting-services-terms',
      feeUrl: 'https://www.bitgo.com/legal/bitgo-additional-terms/',
      observedDate: CHECKED,
      htmlSha256: null,
      feeHtmlSha256: '7e33739f85fe326bec8b66de835fc19fb926a56e72efbff3c5b8881131126c5b',
      standalone1512PageLive: false,
      policySummary: 'The November 2026 report says minting and redemption rights are available only to registered BitGo clients in Good Standing. Holders without a Company account do not have direct redemption rights.',
      feeSummary: 'BitGo Additional Terms, last updated December 18, 2026: effective December 21, 2026, the standard USD1 redemption fee is 30 bps of the amount redeemed. A standalone § 15.12 page was not observed.',
    },
    stateCapWatch: null,
    notes: [
      'The report excludes 27,824,040 temporary access-restricted tokens from redeemable supply on both November dates.',
      'USD1 is minted on Ethereum, BNB Smart Chain, Solana, Tron, Aptos, Tempo, and Canton. The 4-ledger on-chain column cannot cover that set.',
    ],
  },
  {
    id: 'sofid',
    ticker: 'SOFID',
    displayName: 'SoFiUSD',
    legalEntity: 'SoFi Bank, N.A.',
    regulator: 'OCC commercial national bank',
    regulatorNote: 'The October 2026 report names SoFi Bank, National Association as issuer of SoFiUSD (SOFID). This is an OCC-supervised national bank, not an FDIC Table 1 filer on this snapshot.',
    monthlyDeadline: 'OCC 12 C.F.R. § 15.11(e): publish by noon on the last day of each month, as of noon on the last day of the previous month, once the GENIUS Act rules apply.',
    tickerCollision: null,
    contracts: [
      { ledger: 'Ethereum', address: '0x0CB6d03B0aC88A463F67B7Ad99f9f3ec4678092E', sourceUrl: 'https://www.sofi.com/crypto/sofiusd/' },
      { ledger: 'Solana', address: 'APhcqtzE73es3KAGiVksZFMLGwJDiAey5qZKUrQHEHfS', sourceUrl: 'https://www.sofi.com/crypto/sofiusd/' },
    ],
    report: {
      reserveDate: '2026-10-31',
      otherSnapshotDates: [],
      reportSignedDate: '2026-11-20',
      engagementType: 'Independent Accountant\'s Report under AICPA attestation standards',
      independentFirm: 'Deloitte & Touche LLP',
      reportPageUrl: 'https://www.sofi.com/crypto/sofiusd/',
      sourcePdfUrl: 'https://d32ijn7u0aqfv4.cloudfront.net/wp/wp-content/uploads/raw/SoFiUSD-October-Stablecoin-Attestation-Report.pdf',
      sourcePdfSha256: '85d1165c5d03a03a06cce9f52e5bb99a5d236149740ea5d86aef0ab1ecbc7587',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'Total SoFiUSD redeemable tokens outstanding in circulation',
      tokensOutstanding: 271760868,
      reservesLabel: 'Total reserve assets in United States Dollar',
      reservesUsd: 300692204,
      imageOnlyLetterhead: false,
      imageOnlyNotes: [],
      pendingManualQa: ['A November 2026 SoFiUSD report was not listed on the product page HTML on 2026-12-26. Guessed November filenames returned HTTP 403 and were not treated as stale.'],
    },
    table1: [
      cell('outstanding', 'Total SoFiUSD redeemable tokens outstanding in circulation', '271,760,868'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash held at the Federal Reserve $281,355,338 plus cash for the benefit of the Company $19,336,866; uninsured FDIC demand deposits printed as $19,086,866', '$300,692,204', 'United States'),
      missing('treasuries'),
      missing('other-gov'),
      missing('repo'),
      missing('reverse-repo'),
      missing('mmf'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'Total reserve assets', '$300,692,204'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://d32ijn7u0aqfv4.cloudfront.net/wp/wp-content/uploads/raw/SOFID-Terms-of-Use-6.22.26.pdf',
      feeUrl: 'https://d32ijn7u0aqfv4.cloudfront.net/wp/wp-content/uploads/raw/SOFID-Terms-of-Use-6.22.26.pdf',
      observedDate: CHECKED,
      htmlSha256: null,
      feeHtmlSha256: null,
      standalone1512PageLive: false,
      policySummary: 'SOFID Terms of Use, effective June 22, 2026: SoFi Bank issues and redeems SOFID only with approved SoFi Customers under separate agreements, at par, net of disclosed fees. Holding the token alone does not create a direct redemption right.',
      feeSummary: 'The terms say SoFi may impose issuance and redemption fees and will disclose applicable fees in a commercially reasonable manner. A public numeric fee schedule was not found. PDF SHA-256 0e9997d3b845ec398f03dda0548ffaa5b9573da8c80a959853175cb788a4823e.',
    },
    stateCapWatch: null,
    notes: [
      'Live market-cap tickers near $760 million are not the October 31 attested redeemable supply. This page uses the PDF figures only.',
      'The October PDF lists Ethereum, Solana, and Canton. Canton is outside the 4 tracked ledgers.',
    ],
  },
  {
    id: 'usat',
    ticker: 'USAT',
    displayName: 'USAT',
    legalEntity: 'Anchorage Digital Bank, National Association',
    regulator: 'OCC national trust bank',
    regulatorNote: 'The November 2026 report names Anchorage Digital Bank, National Association as issuer. Anchorage\'s product page says USAT is issued in collaboration with Tether. The report places the redemption obligation on Anchorage, not on Tether.',
    monthlyDeadline: 'OCC 12 C.F.R. § 15.11(e): publish by noon on the last day of each month, as of noon on the last day of the previous month, once the GENIUS Act rules apply.',
    tickerCollision: null,
    contracts: [
      { ledger: 'Ethereum', address: '0x07041776f5007ACa2A54844F50503a18A72A8b68', sourceUrl: 'https://docs.anchorage.com/knowledge-base/platform/users/stablecoins' },
    ],
    report: {
      reserveDate: '2026-11-30',
      otherSnapshotDates: [],
      reportSignedDate: '2026-12-18',
      engagementType: 'Independent Accountant\'s Report under AICPA attestation standards',
      independentFirm: 'Deloitte & Touche LLP',
      reportPageUrl: 'https://www.anchorage.com/platform/usat-reserve-attestations',
      sourcePdfUrl: 'https://learn.anchorage.com/11.30.26_USAT-Stablecoin-Attestation-Report.pdf',
      sourcePdfSha256: '14f1a1d203677b3c2201eff676f1e9f5d059f8d905b848f0ec46f8a4a844c853',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'Total USAT redeemable tokens outstanding',
      tokensOutstanding: 174644408,
      reservesLabel: 'Total reserve assets in United States Dollar',
      reservesUsd: 175340157,
      imageOnlyLetterhead: true,
      imageOnlyNotes: ['Page 1 is a raster of the Deloitte & Touche LLP report. The firm name on this snapshot was read from that image on 2026-12-29.'],
      pendingManualQa: [],
    },
    table1: [
      cell('outstanding', 'Total USAT redeemable tokens outstanding', '174,644,408'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash in demand deposit accounts at FDIC-insured depository institutions; uninsured FDIC demand deposits printed as $16,675,157', '$16,925,157', 'United States'),
      missing('treasuries'),
      missing('other-gov'),
      missing('repo'),
      cell('reverse-repo', 'Reverse repurchase agreements collateralized by U.S. Treasury securities, at fair value', '$158,415,000'),
      missing('mmf'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'Total reserve assets', '$175,340,157'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://www.anchorage.com/usat-policies-disclosures',
      feeUrl: 'https://www.anchorage.com/usat-fee-schedule-anchorage-digital',
      observedDate: CHECKED,
      htmlSha256: 'a4caee12267df012d777815c7aa5857d39874c712f30e48bf0d6813013517ff5',
      feeHtmlSha256: '60befea34030dd5e86284e97a3ada84577d38b8f9193e45465db51818bc321da',
      standalone1512PageLive: false,
      policySummary: 'Statement of USAT Policies and Disclosures: Anchorage issues and redeems USAT only with Clients, one-to-one, net of fees in the fee schedule. Non-Clients cannot redeem directly.',
      feeSummary: 'USAT Fee Schedule, effective October 9, 2026: issuance no fee; redemption 10 bps of the amount redeemed. A standalone § 15.12 page was not observed; the fee schedule is a separate issuer page.',
    },
    stateCapWatch: null,
    notes: [
      'The November PDF lists Ethereum, Celo, and Avalanche. Celo and Avalanche are outside the 4 tracked ledgers.',
    ],
  },
  {
    id: 'gusd',
    ticker: 'GUSD',
    displayName: 'Gemini Dollar',
    legalEntity: 'Gemini Trust Company, LLC',
    regulator: 'NYDFS limited purpose trust company',
    regulatorNote: 'The November 2026 report is Gemini Trust Company, LLC\'s GUSD reserves report, examined by BPM LLP against NYDFS item 3(a).',
    monthlyDeadline: 'NYDFS issuer. OCC noon and FDIC close-of-business rules do not apply to this charter on this snapshot. NYDFS 23 NYCRR Part 202 adoption is unconfirmed.',
    tickerCollision: 'GUSD is also used by Gate USD. This row is Gemini Trust Company, LLC only, keyed by that legal entity and the Ethereum contract 0x056Fd409E1d7A124BD7017459dFEa2F387b6d5Cd.',
    contracts: [
      { ledger: 'Ethereum', address: '0x056Fd409E1d7A124BD7017459dFEa2F387b6d5Cd', sourceUrl: 'https://github.com/gemini/dollar' },
    ],
    report: {
      reserveDate: '2026-11-30',
      otherSnapshotDates: ['2026-11-06'],
      reportSignedDate: '2026-12-18',
      engagementType: 'Independent Accountants\' Report on compliance with NYDFS item 3(a)',
      independentFirm: 'BPM LLP',

      reportPageUrl: 'https://www.gemini.com/dollar',
      sourcePdfUrl: 'https://assets.ctfassets.net/jg6lo9a2ukvr/5oPozLW1EEW8f6MS9e9UCj/6906c41dc33271aa7aae910e8088a7eb/GUSD_Reserves_Report__November_2026.pdf',
      sourcePdfSha256: '4b7e929c08844d588b7e18214e2336c7beb364757fc2028f310f0ebc52a8321b',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'GUSD issued and in circulation',
      tokensOutstanding: 33800888.00,
      reservesLabel: 'Total Reserve',
      reservesUsd: 33800888.00,
      imageOnlyLetterhead: true,
      imageOnlyNotes: ['Page 1 is a cover with the bpm logo. Page 2 prints bpm.com in the text layer and a handwritten BPM LLP signature. The firm name BPM LLP on this snapshot was read from that signature on 2026-12-29.'],
      pendingManualQa: [
        'gemini.com/dollar is JavaScript-rendered. The static HTML snapshot did not include the PDF href. The PDF bytes were downloaded from Gemini\'s Contentful host and hashed.',
      ],
    },
    table1: [
      cell('outstanding', 'GUSD issued and in circulation', '33,800,888.00'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash deposits held at U.S. regulated financial institutions $35,236,270.24, less net cash payable $1,435,382.24', '$33,800,888.00'),
      missing('treasuries'),
      missing('other-gov'),
      missing('repo'),
      missing('reverse-repo'),
      missing('mmf'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'Total Reserve', '$33,800,888.00'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://www.gemini.com/legal/gemini-trust-user-agreement/',
      feeUrl: 'https://www.gemini.com/legal/gemini-trust-user-agreement/',
      observedDate: CHECKED,
      htmlSha256: '3d6e05109e4c6b629e655fe336e4da2f94b8860e208ff1eae4da557676ce61e3',
      feeHtmlSha256: '3d6e05109e4c6b629e655fe336e4da2f94b8860e208ff1eae4da557676ce61e3',
      standalone1512PageLive: false,
      policySummary: 'Gemini Trust User Agreement, December 18, 2026: only Gemini Customers may exchange GUSD for U.S. dollars on Gemini. The Gemini Dollar page says customers can redeem 1 GUSD for $1.',
      feeSummary: 'The user agreement says Gemini does not currently charge fees for buying GUSD with U.S. dollars or selling GUSD for U.S. dollars. Mining fees may apply to transfers. A standalone § 15.12 page was not observed.',
    },
    stateCapWatch: 'Latest PDF GUSD in circulation is under $10 billion. NYDFS issuers are on the Treasury $10 billion / 200% state transitional-window watch. This page does not decide eligibility.',
    notes: [
      'GUSD uses 2 decimal places. The PDF prints 33,800,888.00 for November 30, 2026, not a whole-token count.',
      'The same PDF also prints November 6, 2026 figures: 34,550,407.44 GUSD issued and in circulation and $34,550,407.44 Total Reserve. This snapshot uses the November 30, 2026 column.',
    ],
  },
  {
    id: 'usdp',
    ticker: 'USDP',
    displayName: 'Pax Dollar',
    legalEntity: 'Paxos Trust Company, National Association',
    regulator: 'OCC national trust bank',
    regulatorNote: 'The November 2026 report names Paxos Trust Company, National Association, supervised by the OCC after the December 12, 2025 conversion.',
    monthlyDeadline: 'OCC 12 C.F.R. § 15.11(e): publish by noon on the last day of each month, as of noon on the last day of the previous month, once the GENIUS Act rules apply.',
    tickerCollision: 'USDP collides with Parallel USDp. This row is Paxos Trust Company, National Association only, keyed by that legal entity and the Ethereum contract 0x8E870D67F660D95d5be530380D0eC0bd388289E1.',
    contracts: [
      { ledger: 'Ethereum', address: '0x8E870D67F660D95d5be530380D0eC0bd388289E1', sourceUrl: 'https://docs.paxos.com/guides/stablecoin/usdp/mainnet' },
      { ledger: 'Solana', address: 'HVbpJAQGNpkgBaYBZQBR1t7yFdvaYVp2vCQQfKKEN4tM', sourceUrl: 'https://docs.paxos.com/guides/stablecoin/usdp/mainnet' },
    ],
    report: {
      reserveDate: '2026-11-30',
      otherSnapshotDates: ['2026-11-12'],
      reportSignedDate: '2026-12-21',
      engagementType: 'Independent Accountants\' Examination Report under AICPA attestation standards',
      independentFirm: 'KPMG LLP',
      reportPageUrl: 'https://www.paxos.com/transparency/usdp',
      sourcePdfUrl: 'https://framerusercontent.com/assets/VxDuqOd6jBMsdZGIdRv1rP3Hqss.pdf',
      sourcePdfSha256: 'a1f0d415ef5fc921add64c01e4456ea7041e96a2fd5e4bb001693b9a7908eadb',
      unitInPdf: 'whole US dollars',
      tokensLabel: 'Total USDP redeemable tokens outstanding',
      tokensOutstanding: 22268503,
      reservesLabel: 'Total redemption assets in United States Dollar',
      reservesUsd: 22322847,
      imageOnlyLetterhead: false,
      imageOnlyNotes: [],
      pendingManualQa: ['Paxos PDF link hashes name only the month. The date inside this PDF is November 12 and November 30, 2026.'],
    },
    table1: [
      cell('outstanding', 'Total USDP redeemable tokens outstanding', '22,268,503'),
      missing('insured-deposits'),
      cell('uninsured-deposits', 'Cash; uninsured FDIC demand deposits printed as $798,353', '$10,619,847'),
      cell('treasuries', 'Obligations of U.S. Treasury: the PDF says the Company held none', 'None held'),
      missing('other-gov'),
      cell('repo', 'Repurchase agreements, at fair value', '$11,703,000'),
      missing('reverse-repo'),
      cell('mmf', 'Government money market funds: the PDF says the Company held none', 'None held'),
      missing('tokenized'),
      missing('coins'),
      cell('total-reserves', 'Total redemption assets in United States Dollar', '$22,322,847'),
      missing('repo-liabilities'),
      missing('reserve-asset-value'),
    ],
    redemption: {
      policyUrl: 'https://www.paxos.com/terms-and-conditions/stablecoin-terms-conditions',
      feeUrl: 'https://www.paxos.com/terms-and-conditions/stablecoin-terms-conditions',
      observedDate: CHECKED,
      htmlSha256: 'e120688276a1deb59f6e1d74aeb0cb7625f5cbdfb83fce9aed0ccfa23fff7b54',
      feeHtmlSha256: 'e120688276a1deb59f6e1d74aeb0cb7625f5cbdfb83fce9aed0ccfa23fff7b54',
      standalone1512PageLive: false,
      policySummary: 'Same Paxos USD Stablecoin Terms as PYUSD. Only Customers may redeem. Redemptions are one-for-one.',
      feeSummary: 'The terms say Paxos will not charge fees for redeeming USD Stablecoins. A standalone § 15.12 page was not observed.',
    },
    stateCapWatch: null,
    notes: [
      'USDP natively minted on November 30, 2026 is 22,282,837. Redeemable outstanding is 22,268,503 after 14,334 temporarily access-restricted tokens.',
    ],
  },
];

export function geniusIssuerById(id: string): GeniusIssuer | undefined {
  return GENIUS_ISSUERS.find(row => row.id === id);
}

export function geniusIssuerPath(id: string): string {
  return `${GENIUS_ACT_PATH}/${id}`;
}
