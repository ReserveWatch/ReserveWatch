// Cross-ledger homepage summary. One row per (token, ledger). Supplies and market-cap
// figures are never added across ledgers. A missing metric is "Not measured", never $0.

import { TOKENS } from '../config/tokens.js';
import { presentAttestation } from './attestations.js';
import { CHAIN_TOKENS } from '../ledgers/registry.js';
import { ETH_TOKENS } from '../ledgers/ethereum.js';
import type { Snapshot } from '../monitor.js';
import type { ChainReading } from '../ledgers/read.js';
import type { EthReading } from '../ledgers/ethereum.js';
import { kinesisSupplyText, type KinesisReading } from '../ledgers/kinesis.js';

const GRAMS_PER_TROY_OZ = 31.1034768;
const NOT_MEASURED = 'Not measured';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface HomeSummaryInput {
  snap: Snapshot | null;
  chainReadings: ChainReading[];
  ethReadings: EthReading[];
  kinesisReadings?: KinesisReading[];
  goldSpotUsd: number | null;
  silverSpotUsd: number | null;
}

export interface HomeSummaryRow {
  key: string;
  token: string;
  ledger: string;
  href: string | null;
  supply: string;
  marketCap: string;
  note: string;
}

function fmtSupply(n: number, code: string): string {
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${code}`;
}

function fmtUsd(n: number): string {
  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/** Implied value from a live supply and a public spot. Missing inputs stay Not measured. Measured zero stays $0 only when supply was read as zero. */
export function impliedMarketCap(supply: number | null | undefined, gramsPerToken: number, spotUsdPerOz: number | null | undefined): string {
  if (supply == null || !Number.isFinite(supply)) return NOT_MEASURED;
  if (!(gramsPerToken > 0) || spotUsdPerOz == null || !Number.isFinite(spotUsdPerOz)) return NOT_MEASURED;
  const value = supply * spotUsdPerOz * gramsPerToken / GRAMS_PER_TROY_OZ;
  if (!Number.isFinite(value)) return NOT_MEASURED;
  if (value === 0) return 'Measured zero';
  return fmtUsd(value);
}

function liveSupply(n: number | null | undefined, code: string): string {
  if (n == null || !Number.isFinite(n)) return NOT_MEASURED;
  if (n === 0) return `Measured zero (0 ${code})`;
  return fmtSupply(n, code);
}

const FLAGSHIP_IDS = [
  'ethereum-paxg',
  'solana-paxg',
  'ethereum-xaut',
  'solana-xaut0',
  'kinesis-kau',
  'kinesis-kag',
  'solana-xaum',
  'stellar-xaum',
] as const;

function kinesisRow(tokenId: 'kinesis-kau' | 'kinesis-kag', live?: KinesisReading): HomeSummaryRow {
  const view = presentAttestation(tokenId);
  const count = view.networkCounts?.[0];
  const code = tokenId === 'kinesis-kau' ? 'KAU' : 'KAG';
  const name = tokenId === 'kinesis-kau' ? 'Kinesis Gold (KAU)' : 'Kinesis Silver (KAG)';
  const stated = count
    ? `Issuer-stated ${fmtSupply(count.tokens, code)} as of ${view.reserveDate ?? 'the report date'}`
    : NOT_MEASURED;
  const circulation = live ? kinesisSupplyText(live) : NOT_MEASURED;
  return {
    key: tokenId,
    token: name,
    ledger: 'Kinesis',
    href: `/token/${tokenId}`,
    supply: `${stated}. Live circulation: ${circulation}`,
    marketCap: NOT_MEASURED,
    note: 'Kinesis operates the circulation endpoint. The Bureau Veritas letter is the dated comparison. This Kinesis figure is not added to any other ledger.',
  };
}

export function homeSummaryRows(input: HomeSummaryInput): HomeSummaryRow[] {
  const rows: HomeSummaryRow[] = [];
  const seen = new Set<string>();
  const push = (row: HomeSummaryRow) => {
    if (seen.has(row.key)) return;
    seen.add(row.key);
    rows.push(row);
  };

  for (const id of FLAGSHIP_IDS) {
    if (id === 'kinesis-kau' || id === 'kinesis-kag') {
      push(kinesisRow(id, input.kinesisReadings?.find(row => row.id === id)));
      continue;
    }
    const eth = ETH_TOKENS.find(token => token.id === id);
    if (eth) {
      const live = input.ethReadings.find(row => row.id === eth.id);
      push({
        key: eth.id,
        token: eth.name,
        ledger: 'Ethereum',
        href: `/token/${eth.id}`,
        supply: liveSupply(live?.supply, eth.displayCode),
        marketCap: impliedMarketCap(live?.supply, eth.gramsPerToken, input.goldSpotUsd),
        note: '',
      });
      continue;
    }
    const chain = CHAIN_TOKENS.find(token => token.id === id);
    if (chain) {
      const live = input.chainReadings.find(row => row.id === chain.id);
      const spot = chain.metal === 'XAG' ? input.silverSpotUsd : chain.metal === 'XAU' ? (live?.spotUsd ?? input.goldSpotUsd) : live?.spotUsd ?? null;
      push({
        key: chain.id,
        token: chain.name,
        ledger: chain.ledger === 'solana' ? 'Solana' : 'Stellar',
        href: `/token/${chain.id}`,
        supply: liveSupply(live?.supply, chain.displayCode),
        marketCap: impliedMarketCap(live?.supply, chain.gramsPerToken, spot),
        note: chain.bridged ? 'Bridged representation. Not added to any other ledger.' : '',
      });
    }
  }

  for (const token of TOKENS) {
    const live = input.snap?.tokens.find(row => row.id === token.id);
    const supply = live?.supply.circulating ?? null;
    const spotOz = live?.spot.unsupported ? null : live?.spot.usdPerOz ?? null;
    push({
      key: token.id,
      token: token.name,
      ledger: 'XRPL',
      href: `/token/${token.id}`,
      supply: liveSupply(supply, token.displayCode),
      marketCap: impliedMarketCap(supply, token.gramsPerToken, spotOz),
      note: token.metal === 'DIAMOND' ? 'No public diamond spot price is used. Market cap is Not measured.' : '',
    });
  }

  for (const token of CHAIN_TOKENS.filter(item => item.ledger === 'stellar')) {
    const live = input.chainReadings.find(row => row.id === token.id);
    const spot = token.metal === 'XAG' ? (live?.spotUsd ?? input.silverSpotUsd) : token.metal === 'XAU' ? (live?.spotUsd ?? input.goldSpotUsd) : live?.spotUsd ?? null;
    push({
      key: token.id,
      token: token.name,
      ledger: 'Stellar',
      href: `/token/${token.id}`,
      supply: liveSupply(live?.supply, token.displayCode),
      marketCap: impliedMarketCap(live?.supply, token.gramsPerToken, spot),
      note: '',
    });
  }

  for (const token of CHAIN_TOKENS.filter(item => item.ledger === 'solana')) {
    const live = input.chainReadings.find(row => row.id === token.id);
    const spot = token.metal === 'XAU' ? (live?.spotUsd ?? input.goldSpotUsd) : live?.spotUsd ?? null;
    push({
      key: token.id,
      token: token.name,
      ledger: 'Solana',
      href: `/token/${token.id}`,
      supply: liveSupply(live?.supply, token.displayCode),
      marketCap: impliedMarketCap(live?.supply, token.gramsPerToken, spot),
      note: token.bridged ? 'Bridged representation. Not added to any other ledger.' : '',
    });
  }

  return rows;
}

export function homeSummaryHtml(input: HomeSummaryInput, heading = 'Cross-ledger commodity summary'): string {
  const rows = homeSummaryRows(input);
  const body = rows.map(row => {
    const name = row.href ? `<a href="${esc(row.href)}">${esc(row.token)}</a>` : esc(row.token);
    const note = row.note ? `<div class="muted">${esc(row.note)}</div>` : '';
    return `<tr><td>${name}${note}</td><td>${esc(row.ledger)}</td><td>${esc(row.supply)}</td><td>${esc(row.marketCap)}</td></tr>`;
  }).join('');
  return `<section class="home-summary" aria-label="${esc(heading)}">
<h2>${esc(heading)}</h2>
<p>One row per token and ledger. Supplies and market-cap figures are never added across ledgers. A missing reading is <b>Not measured</b>. Kinesis KAU and KAG show the issuer-stated Bureau Veritas figures beside the circulation figure from the endpoint Kinesis operates. XRPL token cards, including the Ctrl Alt diamond collections, are below.</p>
<div class="table-wrap"><table>
<tr><th>Token</th><th>Ledger</th><th>Supply</th><th>Market cap</th></tr>
${body}
</table></div>
</section>`;
}

export function kinesisHubHtml(metal: 'gold' | 'silver'): string {
  const tokenId = metal === 'gold' ? 'kinesis-kau' : 'kinesis-kag';
  const code = metal === 'gold' ? 'KAU' : 'KAG';
  const view = presentAttestation(tokenId);
  const count = view.networkCounts?.[0];
  const metalLine = view.metalStated ? esc(view.metalStated) : NOT_MEASURED;
  const circulation = count
    ? `Issuer-stated circulation: ${fmtSupply(count.tokens, code)} as of ${esc(view.reserveDate ?? 'the report date')}.`
    : `Issuer-stated circulation: ${NOT_MEASURED}.`;
  return `<h2 id="kinesis-${code.toLowerCase()}">Kinesis ${esc(code)}</h2>
<p>Kinesis ${esc(code)} is listed here from the issuer's published Bureau Veritas attestation. Live circulation is read from the endpoint Kinesis operates. The Bureau Veritas letter stays the dated comparison. Market cap is <b>Not measured</b>. These figures are not a vault check by ReserveWatch, and the Kinesis figure is not added to any other ledger.</p>
<p>${circulation} ${metalLine}</p>
<p>Reserve date ${esc(view.reserveDate ?? 'Not published')}. Report signed ${esc(view.reportSignedDate ?? 'Not published')}. Firm named on the report: ${esc(view.independentFirm ?? 'Not published')}. Source: <a href="${esc(view.sourcePdfUrl ?? view.reportPageUrl ?? '/attestations')}" target="_blank" rel="noopener">issuer report</a> · <a href="/token/${esc(tokenId)}">Kinesis ${esc(code)} reading</a> · <a href="/attestations">attestations registry</a>.</p>`;
}
