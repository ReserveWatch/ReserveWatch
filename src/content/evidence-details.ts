// Evidence notes for registry entries. These record what kind of document or feed
// is on file, which ledgers a report covers, and when one token is backed by another.
// Nothing here is a vault check.

export type EvidenceType = 'independent report' | 'issuer inventory' | 'live feed';

export interface BackingLink {
  tokenId: string;
  name: string;
  href: string;
  statement: string;
  sourceUrl: string;
}

export interface EvidenceDetail {
  tokenId: string;
  evidenceTypes: EvidenceType[];
  coveredLedgers: string[];
  liveFeedName: string | null;
  liveFeedUrl: string | null;
  liveFeedUnit: 'gram' | 'troy ounce' | 'fine troy ounce' | null;
  backedBy: BackingLink[];
  note: string;
}

const PAXG_BACKING: BackingLink = {
  tokenId: 'ethereum-paxg',
  name: 'PAX Gold (PAXG)',
  href: '/token/ethereum-paxg',
  statement: 'Paxos Labs says PAXGy is backed by PAXG. PAXG is the Paxos gold token. This link does not add PAXGy figures to PAXG supply.',
  sourceUrl: 'https://developers.paxoslabs.com/v1.0.0/intro/products/paxgy/overview',
};

export const EVIDENCE_DETAILS: EvidenceDetail[] = [
  { tokenId: 'ethereum-paxg', evidenceTypes: ['independent report'], coveredLedgers: ['Ethereum', 'Solana', 'Robinhood', 'Base'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Paxos KPMG examination report. No live reserve feed was on file.' },
  { tokenId: 'solana-paxg', evidenceTypes: ['independent report'], coveredLedgers: ['Ethereum', 'Solana', 'Robinhood', 'Base'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Same Paxos report as Ethereum PAXG. The Solana count is the report line for Solana.' },
  { tokenId: 'ethereum-xaut', evidenceTypes: ['independent report'], coveredLedgers: ['All networks, one circulation figure'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Tether Gold ISAE 3000 report. The report gives one circulation figure for all networks.' },
  { tokenId: 'solana-xaut0', evidenceTypes: ['independent report'], coveredLedgers: ['All networks, one circulation figure'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Same Tether Gold report. XAUt0 is the bridged form. Supplies are not added.' },
  { tokenId: 'solana-xaum', evidenceTypes: ['independent report'], coveredLedgers: ['Report counts bars, not a per-ledger token total'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Matrixdock Bureau Veritas gold bar audit.' },
  { tokenId: 'stellar-xaum', evidenceTypes: ['independent report'], coveredLedgers: ['Report counts bars, not a per-ledger token total'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Same Matrixdock gold report.' },
  { tokenId: 'solana-dgld', evidenceTypes: ['independent report', 'issuer inventory'], coveredLedgers: ['Ethereum', 'Base', 'Solana'], liveFeedName: 'DGLD Gold Mapper', liveFeedUrl: 'https://explorer.dgld.ch', liveFeedUnit: 'fine troy ounce', backedBy: [], note: 'Grant Thornton agreed-upon procedures report. Gold Token SA also publishes the Gold Mapper and an MKS PAMP inventory list. The Gold Mapper is an issuer page. ReserveWatch does not read a numeric reserve total from it, so the live feed figure is Not measured.' },
  { tokenId: 'solana-vnxau', evidenceTypes: ['independent report'], coveredLedgers: ['Ethereum', 'Q', 'Polygon', 'Solana', 'Base'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'VNX agreed-upon procedures report.' },
  { tokenId: 'stellar-vnxau', evidenceTypes: ['independent report'], coveredLedgers: ['Ethereum', 'Q', 'Polygon', 'Solana', 'Base'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Same VNX report. The report count used for Stellar is the issuer statement already stored on the token page when Horizon returns 0.' },
  { tokenId: 'ethereum-xagm', evidenceTypes: ['independent report'], coveredLedgers: ['Report counts silver bars. Ethereum supply is read separately. Sui is not read.'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Matrixdock Bureau Veritas silver bar audit. The report gives no token count.' },
  { tokenId: 'matrixdock-xagm', evidenceTypes: ['independent report'], coveredLedgers: ['Report counts silver bars. Ethereum supply is read separately. Sui is not read.'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [], note: 'Same Matrixdock silver report.' },
  { tokenId: 'kinesis-kau', evidenceTypes: ['independent report', 'live feed'], coveredLedgers: ['Kinesis'], liveFeedName: 'Chainlink KAU Reserves', liveFeedUrl: 'https://data.chain.link/feeds/ethereum/mainnet/kau-por', liveFeedUnit: 'gram', backedBy: [], note: 'Bureau Veritas letter, with Kinesis circulation as the dated comparison. The Chainlink feed reports gold reserves in grams. KAU circulation is also in grams. The two figures stay separate.' },
  { tokenId: 'kinesis-kag', evidenceTypes: ['independent report', 'live feed'], coveredLedgers: ['Kinesis'], liveFeedName: 'Chainlink KAG Reserves', liveFeedUrl: 'https://data.chain.link/feeds/ethereum/mainnet/kag-por', liveFeedUnit: 'troy ounce', backedBy: [], note: 'Bureau Veritas letter, with Kinesis circulation as the dated comparison. The Chainlink feed reports silver reserves in troy ounces. KAG circulation is also in troy ounces. Grams are not used for KAG.' },
  { tokenId: 'paxgy', evidenceTypes: ['live feed'], coveredLedgers: ['Ethereum'], liveFeedName: 'PAXGy transparency', liveFeedUrl: 'https://www.paxgy.com/transparency', liveFeedUnit: 'fine troy ounce', backedBy: [PAXG_BACKING], note: 'Paxos Labs publishes a transparency page for PAXGy. The page labels reserves in fine troy ounces. PAXGy is not given its own supply page in this change.' },
  { tokenId: 'stellar-zeam-xauz', evidenceTypes: ['issuer inventory'], coveredLedgers: ['Stellar'], liveFeedName: null, liveFeedUrl: null, liveFeedUnit: null, backedBy: [
    { tokenId: 'ethereum-paxg', name: 'PAX Gold (PAXG)', href: '/token/ethereum-paxg', statement: 'Zeam says Zeam Gold is backed by Pax Gold (PAXG) and Tether Gold (XAUT). That is the issuer statement already stored on the Zeam page.', sourceUrl: 'https://zeam.money/.well-known/stellar.toml' },
    { tokenId: 'ethereum-xaut', name: 'Tether Gold (XAUT)', href: '/token/ethereum-xaut', statement: 'Zeam says Zeam Gold is backed by Pax Gold (PAXG) and Tether Gold (XAUT).', sourceUrl: 'https://zeam.money/.well-known/stellar.toml' },
  ], note: 'No independent report is on file for Zeam Gold.' },
];

export function evidenceFor(tokenId: string): EvidenceDetail | null {
  return EVIDENCE_DETAILS.find(row => row.tokenId === tokenId) ?? null;
}
