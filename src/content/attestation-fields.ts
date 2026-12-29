// Resilient readers for attestation registry rows. The registry module is the
// source of truth. Newer fields (split reserve/report dates, engagement type,
// next-report, coverage, extra chains) are used when present and otherwise
// left as "Not measured" or "Not stated on file". Nothing here invents a date
// or a coverage ratio.

import { TOKENS } from '../config/tokens.js';
import {
  ATTESTATION_CHECKED,
  attestationFor,
  presentAttestation,
  type AttestationEntry,
  type FreshnessView,
} from './attestations.js';
import { CHAIN_TOKENS } from '../ledgers/registry.js';
import { ETH_TOKENS } from '../ledgers/ethereum.js';

export type LooseEntry = AttestationEntry & Record<string, unknown>;

function strField(entry: object, keys: string[]): string | null {
  const rec = entry as Record<string, unknown>;
  for (const key of keys) {
    const value = rec[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function boolField(entry: object, keys: string[]): boolean | null {
  const rec = entry as Record<string, unknown>;
  for (const key of keys) {
    const value = rec[key];
    if (typeof value === 'boolean') return value;
  }
  return null;
}

/** Reserve as-of date on the issuer's report. `reserveDate` is the registry field. */
export function reserveAsOf(entry: AttestationEntry): string | null {
  const split = strField(entry, ['reserveDate', 'reserveAsOf', 'reserve_date']);
  if (split) return split;
  return entry.reportDate;
}

/**
 * Report or letter date (when the firm signed or the issuer posted the report).
 * Only returned when the registry has a distinct field, or when reserveDate and
 * reportDate are both present and differ.
 */
export function reportOrSignDate(entry: AttestationEntry): string | null {
  const explicit = strField(entry, [
    'reportSignedDate', 'reportSignDate', 'signedDate', 'letterDate', 'reportIssuedDate',
    'publicationDate', 'reportPostedDate', 'signDate',
  ]);
  if (explicit) return explicit;
  const reserve = strField(entry, ['reserveDate', 'reserveAsOf', 'reserve_date']);
  if (reserve && entry.reportDate && reserve !== entry.reportDate) return entry.reportDate;
  return null;
}

export function engagementType(entry: AttestationEntry): string | null {
  return strField(entry, ['engagementType', 'engagement', 'assuranceType', 'engagement_type']);
}

export function nextReportExpected(entry: AttestationEntry): string | null {
  return strField(entry, ['nextReportExpectedBy', 'nextReportExpected', 'nextReportDate', 'next_report_expected_by']);
}

/** Independent firm named on the report. `independentFirm` is the registry field. */
export function firmName(entry: AttestationEntry): string | null {
  return strField(entry, ['independentFirm', 'accountingFirm']);
}

export function sourcePdfSha(entry: AttestationEntry): string | null {
  return strField(entry, ['sourcePdfSha256', 'pdfSha256']);
}

/** Coverage of today's supply by the last report, if the registry publishes it. */
export function coverageFact(entry: AttestationEntry): string {
  const rec = entry as LooseEntry;
  const coverage = rec.coverage;
  if (coverage && typeof coverage === 'object') {
    const label = (coverage as { label?: unknown }).label;
    if (typeof label === 'string' && label.trim()) return label.trim();
  }
  const text = strField(entry, ['coverageLabel', 'coversTodayLabel']);
  if (text) return text;
  const ratio = rec.coverageRatio ?? rec.reportCoversTodaysSupply ?? rec.coversToday;
  if (typeof ratio === 'number' && Number.isFinite(ratio)) return String(ratio);
  if (typeof ratio === 'string' && ratio.trim()) return ratio.trim();
  const flag = boolField(entry, ['reportCoversToday', 'coversToday']);
  if (flag === true) return 'Yes';
  if (flag === false) return 'No';
  return 'Not measured';
}

export function cadenceLabel(days: number | null): string {
  if (days == null || days <= 0) return 'Not stated on file';
  if (days === 30) return 'Monthly (30 days)';
  if (days === 90) return 'Quarterly (90 days)';
  if (days === 182 || days === 180 || days === 183) return `Semi-annual (${days} days)`;
  if (days === 365) return 'Annual (365 days)';
  return `${days} days`;
}

export type GoldProduct = 'PAXG' | 'XAUT';

export function goldProductOf(tokenId: string, displayCode?: string): GoldProduct | null {
  const id = tokenId.toLowerCase();
  const code = (displayCode ?? tokenCode(tokenId) ?? '').toUpperCase();
  if (code === 'PAXG' || /(^|-)paxg$/.test(id)) return 'PAXG';
  if (code === 'XAUT' || code === 'XAUT0' || /(^|-)xaut0?$/.test(id)) return 'XAUT';
  return null;
}

export function tokenMeta(tokenId: string): { name: string; displayCode: string; ledger: string } {
  const xrpl = TOKENS.find(token => token.id === tokenId);
  if (xrpl) return { name: xrpl.name, displayCode: xrpl.displayCode, ledger: 'XRPL' };
  const chain = CHAIN_TOKENS.find(token => token.id === tokenId);
  if (chain) {
    const ledger = chain.ledger === 'solana' ? 'Solana'
      : chain.ledger === 'stellar' ? 'Stellar'
      : labelLedger(chain.ledger);
    return { name: chain.name, displayCode: chain.displayCode, ledger };
  }
  const eth = ETH_TOKENS.find(token => token.id === tokenId);
  if (eth) return { name: eth.name, displayCode: eth.displayCode, ledger: 'Ethereum' };
  if (tokenId === 'kinesis-kau') return { name: 'Kinesis Gold (KAU)', displayCode: 'KAU', ledger: 'Kinesis' };
  if (tokenId === 'kinesis-kag') return { name: 'Kinesis Silver (KAG)', displayCode: 'KAG', ledger: 'Kinesis' };
  return { name: tokenId, displayCode: tokenCode(tokenId) ?? tokenId, ledger: labelLedger(tokenId.split('-')[0] ?? '') };
}

function tokenCode(tokenId: string): string | undefined {
  return TOKENS.find(token => token.id === tokenId)?.displayCode
    ?? CHAIN_TOKENS.find(token => token.id === tokenId)?.displayCode
    ?? ETH_TOKENS.find(token => token.id === tokenId)?.displayCode;
}

function labelLedger(raw: string): string {
  if (!raw) return 'Not measured';
  if (raw === 'xrpl') return 'XRPL';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export interface ProductAttestation {
  product: GoldProduct;
  /** Short public name, e.g. PAXG or XAUT. */
  displayName: string;
  issuer: string;
  tokenIds: string[];
  chains: string[];
  tokenLinks: { id: string; name: string; ledger: string }[];
  view: FreshnessView;
  reserveDate: string | null;
  reportDate: string | null;
  firm: string | null;
  engagement: string | null;
  cadence: string;
  cadenceDays: number | null;
  livePorFeed: boolean;
  livePorName: string | null;
  livePorUrl: string | null;
  barLookupUrl: string | null;
  officialReportUrl: string | null;
  sourcePdfSha256: string | null;
  /** One label per tracked chain. Counts are never added across chains. */
  coverage: string;
  nextReport: string | null;
  checkedDate: string;
}

function productDisplayName(product: GoldProduct, views: FreshnessView[]): string {
  if (product === 'PAXG') return 'PAXG';
  const codes = new Set(views.map(view => tokenMeta(view.tokenId).displayCode));
  if (codes.has('XAUT') && !codes.has('XAUT0')) return 'XAUT';
  if (codes.has('XAUT0') && !codes.has('XAUT')) return 'XAUT0';
  return 'XAUT';
}

/** Group PAXG or XAUT rows across every ledger the registry tracks. */
export function productAttestation(product: GoldProduct, asOf: string): ProductAttestation | null {
  const ids = [
    ...TOKENS.map(token => token.id),
    ...CHAIN_TOKENS.map(token => token.id),
    ...ETH_TOKENS.map(token => token.id),
  ].filter((id, index, all) => all.indexOf(id) === index)
    .filter(id => goldProductOf(id) === product);
  if (!ids.length) return null;
  const views = ids.map(id => presentAttestation(id, asOf));
  // Issuer-level fields are taken from the first dated row, else the first row.
  const dated = views.find(view => reserveAsOf(view) || view.reportDate) ?? views[0];
  const links = ids.map(id => {
    const meta = tokenMeta(id);
    return { id, name: meta.name, ledger: meta.ledger };
  });
  const chains = [...new Set(links.map(link => link.ledger))];
  return {
    product,
    displayName: productDisplayName(product, views),
    issuer: dated.issuer,
    tokenIds: ids,
    chains,
    tokenLinks: links,
    view: dated,
    reserveDate: reserveAsOf(dated),
    reportDate: reportOrSignDate(dated),
    firm: firmName(dated),
    engagement: engagementType(dated),
    cadence: cadenceLabel(dated.cadenceDays),
    cadenceDays: dated.cadenceDays,
    livePorFeed: dated.livePorFeed,
    livePorName: dated.livePorName,
    livePorUrl: dated.livePorUrl,
    barLookupUrl: dated.barLookupUrl,
    officialReportUrl: dated.reportPageUrl ?? dated.officialReportUrl,
    sourcePdfSha256: sourcePdfSha(dated),
    coverage: views.map(view => {
      const meta = tokenMeta(view.tokenId);
      return `${meta.ledger}: ${coverageFact(view)}`;
    }).join(' | '),
    nextReport: nextReportExpected(dated),
    checkedDate: dated.checkedDate ?? ATTESTATION_CHECKED,
  };
}

export function statedOr(value: string | null | undefined, empty = 'Not stated on file'): string {
  return value && value.trim() ? value : empty;
}

/** Finish a sentence after a name that may already end in punctuation, such as "S.r.l." */
export function endSentence(value: string): string {
  const text = value.trimEnd();
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

export function dateOr(value: string | null | undefined, empty = 'Not stated on file'): string {
  return value && value.trim() ? value : empty;
}

export function livePorLabel(row: Pick<ProductAttestation, 'livePorFeed' | 'livePorName'>): string {
  if (!row.livePorFeed) return 'No';
  return row.livePorName ? `Yes (${row.livePorName})` : 'Yes';
}

export function allProductAttestations(asOf: string): ProductAttestation[] {
  return (['PAXG', 'XAUT'] as const).map(product => productAttestation(product, asOf)).filter((row): row is ProductAttestation => !!row);
}

/** Re-export so pages can date-check from one module. */
export { attestationFor, presentAttestation };
