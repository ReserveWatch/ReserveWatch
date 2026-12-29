// Issuer-stated redemption and custody facts for the major published gold and silver tokens.
// Every figure below was read from the issuer's own page or report on ISSUER_TERMS_CHECKED.
// A missing fee or minimum is "Not published". Nothing here is a grade, a ranking, or a vault check.

export const ISSUER_TERMS_CHECKED = '2026-12-26';

export interface IssuerTermsRow {
  id: string;
  token: string;
  metal: 'gold' | 'silver';
  redemptionMinimum: string;
  redemptionFee: string;
  custody: string;
  sourceUrl: string;
  sourceLabel: string;
  checkedDate: string;
}

const CHECKED = ISSUER_TERMS_CHECKED;

export const ISSUER_TERMS: IssuerTermsRow[] = [
  {
    id: 'paxg',
    token: 'PAXG',
    metal: 'gold',
    redemptionMinimum: 'Allocated gold: minimum of 430 PAXG plus the fee in the Paxos User Guide, per London Good Delivery bar. Cash and unallocated conversion are separate paths in the same terms.',
    redemptionFee: 'Effective 1 September 2026, redemption fees follow each account\'s rolling 30-day net redemption: 0.125% on the first $2 million, 0.250% from $2 million to $10 million, 0.350% from $10 million to $20 million, and 0.500% over $20 million. In-kind conversion from PAXG into unallocated or allocated gold: 0.05%.',
    custody: 'London Good Delivery gold held by Paxos Trust on a segregated basis in Qualifying Vaults. The terms define a Qualifying Vault as a vault at The Brink\'s Company, ICBC Standard Bank, or a similar institution chosen by Paxos. Paxos docs say the gold is held in LBMA-accredited vaults in London.',
    sourceUrl: 'https://www.paxos.com/terms-and-conditions/pax-gold-terms-conditions',
    sourceLabel: 'PAX Gold Terms and Conditions; Paxos help center overview; Paxos PAXG docs',
    checkedDate: CHECKED,
  },
  {
    id: 'xaut',
    token: 'XAUT / XAUT0',
    metal: 'gold',
    redemptionMinimum: 'Physical redemption is in whole gold bars. The FAQ says Tether Gold normally advises depositing 430 XAU₮ so the balance can cover a bar of up to 430 fine troy ounces. Purchase minimum on the Tether Gold platform is 50 XAU₮; that is a purchase minimum, not the physical-redemption size.',
    redemptionFee: '25 basis points on the Swiss gold price at redemption, plus the cost of delivery. Cash proceeds after a requested sale on the Swiss gold market are paid less a 25 basis point fee. The FAQ says there are no custody fees.',
    custody: 'Tether Gold\'s Relevant Information Document says the Gold Reserves are held by the custodian in a vault in Switzerland. Physical delivery, if requested, goes to an address in Switzerland.',
    sourceUrl: 'https://gold.tether.to/faq',
    sourceLabel: 'Tether Gold FAQ; Relevant Information Document',
    checkedDate: CHECKED,
  },
  {
    id: 'kau',
    token: 'KAU',
    metal: 'gold',
    redemptionMinimum: 'Physical redemption minimum: 100g gold (100 KAU).',
    redemptionFee: '0.45% + $100 + delivery fee. Delivery fees vary by country.',
    custody: 'Kinesis says bullion is held in vaults across its vaulting network: Dubai, Hong Kong, Istanbul, Vaduz, London, New York, Singapore, Sydney, Toronto, Zurich, Panama City, Batam and Brisbane. These are issuer-stated locations. ReserveWatch reads KAU and KAG circulation from the endpoints Kinesis operates. That reading is separate from this vault statement.',
    sourceUrl: 'https://kinesis.money/about-us/fees/',
    sourceLabel: 'Kinesis fees page; Kinesis support article on holding and audits',
    checkedDate: CHECKED,
  },
  {
    id: 'kag',
    token: 'KAG',
    metal: 'silver',
    redemptionMinimum: 'Physical redemption minimum: 200oz silver (200 KAG).',
    redemptionFee: '0.45% + $100 + delivery fee. Delivery fees vary by country.',
    custody: 'Kinesis says bullion is held in vaults across its vaulting network: Dubai, Hong Kong, Istanbul, Vaduz, London, New York, Singapore, Sydney, Toronto, Zurich, Panama City, Batam and Brisbane. These are issuer-stated locations. ReserveWatch reads KAU and KAG circulation from the endpoints Kinesis operates. That reading is separate from this vault statement.',
    sourceUrl: 'https://kinesis.money/about-us/fees/',
    sourceLabel: 'Kinesis fees page; Kinesis support article on holding and audits',
    checkedDate: CHECKED,
  },
  {
    id: 'xaum',
    token: 'XAUM',
    metal: 'gold',
    redemptionMinimum: 'Physical redemption: at least 32.148 XAUm, equal to one 1 kg LBMA gold bar, for verified users. Requests at least T+3 days in advance. Available in Singapore and Hong Kong, as stated on the issuer blog.',
    redemptionFee: 'The issuer\'s April 2025 redemption note records a 0.25% redemption fee on that physical redemption. The product page does not publish a separate current fee schedule.',
    custody: 'Matrixdock says it partners with Brinks and Malca-Amit. The January 2026 audit note names Brink\'s Hong Kong, Brink\'s Singapore, and Malca-Amit Singapore. Physical redemption is offered in Hong Kong and Singapore.',
    sourceUrl: 'https://www.matrixdock.com/xaum',
    sourceLabel: 'Matrixdock XAUm product page; Matrixdock redemption and audit notes',
    checkedDate: CHECKED,
  },
  {
    id: 'dgld',
    token: 'DGLD',
    metal: 'gold',
    redemptionMinimum: 'Physical delivery from as little as 1 gram of PAMP gold through approved retail partners. On-chain purchases have no set minimum.',
    redemptionFee: 'Burning Fee, initially 0.25% of the DGLD burned, plus third-party delivery costs (vault handling, transport, insurance, customs) quoted before delivery.',
    custody: 'MKS PAMP SA custody in segregated, secured and insured vaults at PAMP SA, Via Alle Zocche 1, 6874 Castel San Pietro, Switzerland.',
    sourceUrl: 'https://dgld.ch/about-faq',
    sourceLabel: 'DGLD FAQ; DGLD General Terms',
    checkedDate: CHECKED,
  },
  {
    id: 'vnxau',
    token: 'VNXAU',
    metal: 'gold',
    redemptionMinimum: 'Issuer notes in the 31 December 2025 gold reserve report: a holder may obtain a physical gold bar in the Liechtenstein vault, or request delivery with a minimum weight of 1 kg.',
    redemptionFee: 'Not published',
    custody: 'VNX says vault storage is in Liechtenstein and Switzerland with an independent custodian. The 31 December 2025 reserve report names Philoro Edelmetallhandel AG in Eschen, Liechtenstein.',
    sourceUrl: 'https://vnx.li/vnxau',
    sourceLabel: 'VNXAU case study; VNXAU transparency page; 31 December 2025 gold reserve report',
    checkedDate: CHECKED,
  },
];

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function sourceCell(row: IssuerTermsRow): string {
  return `<a href="${esc(row.sourceUrl)}" target="_blank" rel="noopener">${esc(row.sourceLabel)}</a><div class="muted">Checked ${esc(row.checkedDate)}</div>`;
}

/** Factual issuer-stated table. Tokens as rows. No grades, scores, or ranking labels. */
export function issuerTermsTableHtml(metal: 'gold' | 'silver' | 'all' = 'all'): string {
  const rows = ISSUER_TERMS.filter(row => metal === 'all' || row.metal === metal);
  const body = rows.map(row =>
    `<tr><td>${esc(row.token)}</td><td>${esc(row.redemptionMinimum)}</td><td>${esc(row.redemptionFee)}</td><td>${esc(row.custody)}</td><td>${sourceCell(row)}</td></tr>`,
  ).join('');
  return `<h2 id="issuer-terms">Issuer-stated redemption and custody</h2>
<p>These columns quote each issuer's own published terms. A missing fee or minimum is <b>Not published</b>. The figures are not a ranking, not a vault check, and not investment advice. Checked ${esc(CHECKED)}.</p>
<div class="table-wrap"><table>
<tr><th>Token</th><th>Redemption minimum</th><th>Redemption fee</th><th>Custody / vault location</th><th>Official source</th></tr>
${body}
</table></div>`;
}

export function issuerTermsFor(id: string): IssuerTermsRow | undefined {
  return ISSUER_TERMS.find(row => row.id === id);
}

/** Extra compare-table rows for PAXG and XAUT. */
export function compareIssuerTermRows(labels: Record<string, string> = {}): string {
  const L = (key: string, fallback: string) => labels[key] ?? fallback;
  const paxg = issuerTermsFor('paxg')!;
  const xaut = issuerTermsFor('xaut')!;
  const cell = (row: IssuerTermsRow, field: 'redemptionMinimum' | 'redemptionFee' | 'custody') =>
    `${esc(row[field])}<div class="muted"><a href="${esc(row.sourceUrl)}" target="_blank" rel="noopener">${esc(row.sourceLabel)}</a> · checked ${esc(row.checkedDate)}</div>`;
  return `${`<tr><th scope="row">${esc(L('redeemMin', 'Redemption minimum'))}</th><td>${cell(paxg, 'redemptionMinimum')}</td><td>${cell(xaut, 'redemptionMinimum')}</td></tr>`}
<tr><th scope="row">${esc(L('redeemFee', 'Redemption fee'))}</th><td>${cell(paxg, 'redemptionFee')}</td><td>${cell(xaut, 'redemptionFee')}</td></tr>
<tr><th scope="row">${esc(L('custody', 'Custody / vault location'))}</th><td>${cell(paxg, 'custody')}</td><td>${cell(xaut, 'custody')}</td></tr>`;
}
