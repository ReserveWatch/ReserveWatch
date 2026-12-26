// Public, dated corrections log. An entry is added whenever a published ReserveWatch figure,
// date, or name is found to be wrong or out of date. Entries are never edited or removed.

export interface Correction {
  /** Date the correction was published, YYYY-MM-DD. */
  date: string;
  /** Page that showed the old value. */
  path: string;
  tokenIds: string[];
  field: string;
  was: string;
  now: string;
  /** Primary source for the new value. */
  sourceUrl: string;
  note: string;
}

export const CORRECTIONS_PATH = '/corrections';

export const CORRECTIONS: Correction[] = [
  {
    date: '2026-12-25',
    path: '/attestations',
    tokenIds: ['solana-paxg', 'ethereum-paxg'],
    field: 'PAXG latest report',
    was: 'Reserve date 2026-10-30, KPMG LLP examination report signed 2026-11-25.',
    now: 'Reserve date 2026-11-30 (as of 5:00 PM Eastern Time), KPMG LLP examination report signed 2026-12-21.',
    sourceUrl: 'https://framerusercontent.com/assets/l9DYLigrfO3kNBvpX7ECGtlYBXE.pdf',
    note: 'Paxos posted the November 2026 report on its PAXG transparency page. The registry now stores that report: 448,141 natively minted PAXG, 447,727 redeemable, and 448,142 fine troy ounces of gold redemption assets.',
  },
  {
    date: '2026-12-25',
    path: '/attestations',
    tokenIds: ['kinesis-kau', 'kinesis-kag'],
    field: 'Kinesis latest report',
    was: 'Reserve date 2026-04-20, Kinesis letter dated 2026-06-03, no PDF hash on file.',
    now: 'Reserve date 2026-10-26, Bureau Veritas Commodities UK Limited letter dated 2026-12-03, PDF SHA-256 dae78f51621bccce6be8eb8759b60ba74fc5265fbe1fedfc52c5dddf989c5dfc.',
    sourceUrl: 'https://kinesis.money/wp-content/uploads/2026/12/KM-Audit-Oct-2026.pdf',
    note: 'Kinesis listed an October 2026 audit on its audits archive. The issuer PDF gives KAU 2,738,630.092 and KAG 3,672,140.447 as of 26 October 2026, gold 2,741,630.092g, and silver 3,677,235.278ozt.',
  },
  {
    date: '2026-12-01',
    path: '/attestations',
    tokenIds: ['solana-paxg'],
    field: 'PAXG latest report',
    was: 'Reserve date 2026-09-30, labeled "Significantly past cadence".',
    now: 'Reserve date 2026-10-30 (as of 5:00 PM Eastern Time), KPMG LLP examination report signed 2026-11-25.',
    sourceUrl: 'https://framerusercontent.com/assets/MYK9AZ20FCoqgvSxOMgztIRvaM.pdf',
    note: 'Paxos had posted the October 2026 report before our Dec 1 check, and the registry still showed September. The old label also came from a ReserveWatch age rule, which has been replaced by the issuer-cadence rule on /attestations.',
  },
  {
    date: '2026-12-01',
    path: '/attestations',
    tokenIds: ['solana-xaum', 'stellar-xaum'],
    field: 'XAUm reserve date',
    was: '2026-07-15.',
    now: "2026-06-30, the date of the 'Parcel Ownership List' the bars were checked against. Bureau Veritas attended on 3, 8 and 15 July 2026 and dated the report 17 July 2026.",
    sourceUrl: 'https://docs.matrixdock.com/english/assets/Matrixdock%20Gold%20Bureau%20Veritas%20Audit%20Jul%202026.pdf',
    note: 'We had stored the last attendance day as the reserve date. Reserve date and report date are now separate fields.',
  },
  {
    date: '2026-12-01',
    path: '/attestations',
    tokenIds: ['solana-xaum', 'stellar-xaum'],
    field: 'XAUm cadence',
    was: '182 days (semi-annual).',
    now: 'No stated cadence. No next-report date is computed.',
    sourceUrl: 'https://www.matrixdock.com/xaum',
    note: 'Matrixdock lists January and July reports but we did not find a stated interval on Dec 1. We only use a cadence the issuer states.',
  },
  {
    date: '2026-12-01',
    path: '/attestations',
    tokenIds: ['solana-xaut0'],
    field: 'Tether Gold independent firm',
    was: 'BDO Italia S.p.A.',
    now: 'BDO Advisory Services S.r.l., the firm that signed the ISAE 3000R report as at 30 September 2026.',
    sourceUrl: 'https://gold.tether.to/docs/reports/attestations/ISAE_3000R_-_Opinion_TGRR_30.09.2026_RC187322026DV0235.pdf',
    note: 'Tether\'s reports page says "BDO Italia". We now record the firm named on the signed report.',
  },
  {
    date: '2026-12-01',
    path: '/attestations',
    tokenIds: ['solana-dgld'],
    field: 'DGLD cadence',
    was: 'No stated cadence.',
    now: 'Quarterly (90 days).',
    sourceUrl: 'https://dgld.ch/news/dgld-first-independent-inventory-report',
    note: 'Gold Token SA wrote on 2026-11-20: "The plan is to publish an inventory report every quarter."',
  },
  {
    date: '2026-12-01',
    path: '/attestations',
    tokenIds: ['solana-vnxau', 'stellar-vnxau'],
    field: 'VNX report page',
    was: 'Registry linked straight to the PDF. VNX\'s former transparency page (vnx.li/transparency/) now returns 404.',
    now: 'Report page https://vnx.li/vnxau-transparency. The latest report listed there is still as per December 31, 2025.',
    sourceUrl: 'https://vnx.li/vnxau-transparency',
    note: 'Same PDF, new issuer page. The report is an agreed-upon procedures report under ISRS 4400 (Revised); the file name says "Examination on Management Assertions".',
  },
];

export function correctionsNewestFirst(): Correction[] {
  return [...CORRECTIONS].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
