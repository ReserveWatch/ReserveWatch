// Builds and renders weekly commodity-token snapshots.
// XRPL, Solana, Stellar, and Ethereum stay in separate sections. This module never adds
// supplies or dollar figures across ledgers, tokens, or quote assets.
import { QUOTE_ASSETS } from './config/tokens.js';
import type { Locale } from './i18n/locales.js';
import type { EthReading } from './ledgers/ethereum.js';
import type { KinesisReading } from './ledgers/kinesis.js';
import type { ChainReading } from './ledgers/read.js';
import type { Snapshot, TokenReport } from './monitor.js';
import type { SnapChainSection, SnapChainToken, SnapToken, WeeklyLedgers, WeeklySnapshot } from './content/snapshots.js';
import { isoWeek } from './volume.js';

/** One Ethereum commodity token, frozen from the same ERC-20 reading the Ethereum token page shows.
 *  These types stay here so src/content/snapshots.ts can be swapped for the live file at deploy. */
export interface SnapEthToken {
  id: string;
  name: string;
  displayCode: string;
  metal: 'gold' | 'silver';
  /** ERC-20 totalSupply. null means Not measured. 0 is a measured zero. */
  supply: number | null;
  address: string;
  blockNumber: number | null;
  paused: boolean | null;
  notes: string[];
}

export interface SnapEthSection {
  ledger: 'ethereum';
  capturedAt: string;
  /** Ethereum block number. null when the RPC did not return one. */
  cursor: number | null;
  cursorKind: 'blockNumber';
  tokens: SnapEthToken[];
}

export interface SnapKinesisToken {
  id: string;
  name: string;
  displayCode: string;
  unit: 'gram' | 'troy ounce';
  supply: number | null;
  recordDate: string | null;
  endpoint: string;
}

export interface SnapKinesisSection {
  ledger: 'kinesis';
  capturedAt: string;
  tokens: SnapKinesisToken[];
}

export type WeeklyLedgersWithEth = WeeklyLedgers & { ethereum?: SnapEthSection; kinesis?: SnapKinesisSection };
export type WeeklySnapshotWithEth = Omit<WeeklySnapshot, 'ledgers'> & { ledgers?: WeeklyLedgersWithEth };

/** Read an Ethereum section from a snapshot whose declared type may omit ethereum. */
export function kinesisSnapshotSection(snap: WeeklySnapshot): SnapKinesisSection | null {
  const section = (snap.ledgers as WeeklyLedgersWithEth | undefined)?.kinesis;
  if (!section || !Array.isArray(section.tokens)) return null;
  if (section.ledger && section.ledger !== 'kinesis') return null;
  return section;
}

export function ethereumSnapshotSection(snap: WeeklySnapshot): SnapEthSection | null {
  const section = (snap.ledgers as WeeklyLedgersWithEth | undefined)?.ethereum;
  if (!section || !Array.isArray(section.tokens)) return null;
  if (section.ledger && section.ledger !== 'ethereum') return null;
  return section;
}

export const NOT_IN_SNAPSHOT = {
  solana: 'Solana was not part of this week\'s snapshot.',
  stellar: 'Stellar was not part of this week\'s snapshot.',
  ethereum: 'Ethereum was not part of this week\'s snapshot.',
  kinesis: 'Kinesis was not part of this week\'s snapshot.',
} as const;

export const LEDGER_SEPARATION = 'Supplies and dollar figures are listed per ledger and are not added together.';

const DEFAULT_NOTE = 'Solana, Stellar, Ethereum, and Kinesis sections use the same public readings as those ledger pages. The XRPL section repeats the top-level token list and is the same reading, not a second supply. Supplies and dollar figures are listed per ledger and are not added together. A missing figure is Not measured, not zero. A Stellar supply of 0 stays 0 issued on Stellar. Kinesis circulation comes from the endpoint Kinesis operates.';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function numOrNull(n: number | null | undefined): number | null {
  return n == null || !Number.isFinite(n) ? null : n;
}

export function moneyText(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return 'Not measured';
  if (n === 0) return '$0. Measured zero.';
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function countText(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return 'Not measured';
  if (n === 0) return '0. Measured zero.';
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export function supplyText(token: SnapChainToken, ledger: 'solana' | 'stellar'): string {
  if (token.supply == null) return 'Not measured';
  if (token.supply === 0 && ledger === 'stellar') return '0 issued on Stellar';
  if (token.supply === 0) return '0. Measured zero.';
  return token.supply.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function snapTokenFromReport(t: TokenReport): SnapToken {
  return {
    id: t.id,
    name: t.name,
    displayCode: t.displayCode,
    metal: t.metal,
    status: t.status,
    label: t.label ?? null,
    circulating: numOrNull(t.supply.circulating),
    holders: numOrNull(t.holders.nonZero),
    trustlines: numOrNull(t.holders.trustlines),
    frozenLines: numOrNull(t.holders.frozenLines),
    globalFreeze: !!t.flags.globalFreeze,
    noFreeze: !!t.flags.noFreeze,
    clawback: !!t.flags.allowTrustLineClawback,
    requireAuth: !!t.flags.requireAuthorization,
    hasPool: t.pools.some(p => p.exists),
    ammTvlUsd: numOrNull(t.liquidity.totalUsd) ?? 0,
    spotUsdPerToken: numOrNull(t.spot.usdPerToken),
    pegReliable: t.peg.reliable,
    pegRawPct: numOrNull(t.peg.deviationPct),
    domain: t.domain ?? null,
    domainVerified: t.domainVerified,
    checks: t.checks.map(c => ({ severity: c.severity, key: c.key, message: c.message })),
  };
}

function chainLabel(row: ChainReading): string | null {
  const parts: string[] = [];
  if (row.bridged) parts.push('bridged');
  if (row.ledger === 'stellar' && row.supply === 0) parts.push('0 issued on Stellar');
  return parts.length ? parts.join('; ') : null;
}

function chainQuoteAssets(row: ChainReading): string[] {
  if (row.ledger === 'stellar') return ['USDC'];
  if (row.priceUsd != null || row.liquidityUsd != null) return ['USD'];
  return [];
}

export function snapEthTokenFromReading(row: EthReading): SnapEthToken {
  return {
    id: row.id,
    name: row.name,
    displayCode: row.displayCode,
    metal: row.id === 'ethereum-xagm' ? 'silver' : 'gold',
    supply: numOrNull(row.supply),
    address: row.address,
    blockNumber: numOrNull(row.blockNumber),
    paused: row.controls.paused,
    notes: ['ReserveWatch has not checked any vault.'],
  };
}

export function snapChainTokenFromReading(row: ChainReading): SnapChainToken {
  return {
    id: row.id,
    name: row.name,
    displayCode: row.displayCode,
    metal: 'gold',
    label: chainLabel(row),
    supply: numOrNull(row.supply),
    holders: numOrNull(row.holders),
    address: row.address,
    issuer: row.issuer ?? null,
    kind: row.kind,
    bridged: row.bridged,
    mintAuthority: row.mintAuthority,
    freezeAuthority: row.freezeAuthority,
    authRequired: row.authRequired,
    revocable: row.revocable,
    clawback: row.clawback,
    priceUsd: numOrNull(row.priceUsd),
    pricePerOz: numOrNull(row.pricePerOz),
    liquidityUsd: numOrNull(row.liquidityUsd),
    quoteAssets: chainQuoteAssets(row),
    pegNote: row.pegNote,
    spotUsd: numOrNull(row.spotUsd),
    spotSource: row.spotSource,
    notes: row.notes.slice(),
  };
}

export function xrplLedgerIndex(snapshot: Snapshot): number {
  const values = snapshot.tokens
    .map(t => t.ledgerIndex)
    .filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
  if (!values.length) throw new Error('XRPL reading has no ledger index');
  return Math.max(...values);
}

function latestAt(rows: ChainReading[], fallback: string): string {
  const times = rows.map(row => row.updatedAt).filter(Boolean).sort();
  return times.at(-1) || fallback;
}

function sectionSpot(tokens: SnapChainToken[]): { spotUsd: number | null; spotSource: string } {
  const hit = tokens.find(token => token.spotUsd != null);
  return { spotUsd: hit?.spotUsd ?? null, spotSource: hit?.spotSource ?? '' };
}

function unionQuotes(tokens: SnapChainToken[]): string[] {
  const out: string[] = [];
  for (const token of tokens) for (const quote of token.quoteAssets) if (!out.includes(quote)) out.push(quote);
  return out;
}

export interface WeeklyBuildInput {
  week: string;
  xrpl: Snapshot;
  chain: ChainReading[];
  /** Solana slot from the same RPC the site uses. null when getSlot did not return one. */
  solanaSlot: number | null;
  /** Stellar ledger sequence from Horizon. null when Horizon did not return one. */
  stellarLedger: number | null;
  /** Ethereum readings from the same pass as /ledger/ethereum. Omitted only in older tests. */
  ethereum?: EthReading[];
  /** Kinesis circulation readings. Omitted only in older tests. */
  kinesis?: KinesisReading[];
  /** Extra factual notes. The measurement note is always included. */
  notes?: string[];
  /** Validated ledger index, when a direct ledger call returned one. Otherwise the token readings' index is used. */
  ledgerIndex?: number;
}

export function buildWeeklySnapshot(input: WeeklyBuildInput): WeeklySnapshotWithEth {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.week)) throw new Error(`Week must be YYYY-MM-DD, got ${input.week}`);
  const tokens = input.xrpl.tokens.map(snapTokenFromReport);
  const ledgerIndex = input.ledgerIndex != null && Number.isFinite(input.ledgerIndex)
    ? input.ledgerIndex
    : xrplLedgerIndex(input.xrpl);
  const capturedAt = input.xrpl.updatedAt;
  const quoteAssets = [...QUOTE_ASSETS];
  const solanaRows = input.chain.filter(row => row.ledger === 'solana');
  const stellarRows = input.chain.filter(row => row.ledger === 'stellar');
  const ethereumRows = input.ethereum ?? [];
  const kinesisRows = input.kinesis ?? [];
  const solanaTokens = solanaRows.map(snapChainTokenFromReading);
  const stellarTokens = stellarRows.map(snapChainTokenFromReading);
  const ethereumTokens = ethereumRows.map(snapEthTokenFromReading);
  const solanaSpot = sectionSpot(solanaTokens);
  const stellarSpot = sectionSpot(stellarTokens);
  const notes = [DEFAULT_NOTE, ...(input.notes ?? []).filter(note => note && note !== DEFAULT_NOTE)];
  const snapshot: WeeklySnapshotWithEth = {
    week: input.week,
    isoWeek: isoWeek(new Date(`${input.week}T12:00:00Z`)),
    capturedAt,
    ledgerIndex,
    xrpUsd: numOrNull(input.xrpl.xrpUsd),
    quoteAssets,
    notes,
    tokens,
    ledgers: {
      xrpl: { ledger: 'xrpl', capturedAt, ledgerIndex, xrpUsd: numOrNull(input.xrpl.xrpUsd), quoteAssets, tokens },
      solana: {
        ledger: 'solana',
        capturedAt: latestAt(solanaRows, capturedAt),
        cursor: numOrNull(input.solanaSlot),
        cursorKind: 'slot',
        spotUsd: solanaSpot.spotUsd,
        spotSource: solanaSpot.spotSource,
        quoteAssets: unionQuotes(solanaTokens),
        tokens: solanaTokens,
      },
      stellar: {
        ledger: 'stellar',
        capturedAt: latestAt(stellarRows, capturedAt),
        cursor: numOrNull(input.stellarLedger),
        cursorKind: 'ledgerSequence',
        spotUsd: stellarSpot.spotUsd,
        spotSource: stellarSpot.spotSource,
        quoteAssets: unionQuotes(stellarTokens),
        tokens: stellarTokens,
      },
      ...(ethereumRows.length ? {
        ethereum: {
          ledger: 'ethereum' as const,
          capturedAt: ethereumRows.map(row => row.updatedAt).filter(Boolean).sort().at(-1) || capturedAt,
          cursor: ethereumTokens.map(token => token.blockNumber).filter((n): n is number => n != null).sort((a, b) => a - b).at(-1) ?? null,
          cursorKind: 'blockNumber' as const,
          tokens: ethereumTokens,
        } satisfies SnapEthSection,
      } : {}),
      ...(kinesisRows.length ? {
        kinesis: {
          ledger: 'kinesis' as const,
          capturedAt: kinesisRows.map(row => row.updatedAt).filter(Boolean).sort().at(-1) || capturedAt,
          tokens: kinesisRows.map(row => ({
            id: row.id,
            name: row.name,
            displayCode: row.displayCode,
            unit: row.unit,
            supply: numOrNull(row.supply),
            recordDate: row.recordDate,
            endpoint: row.endpoint,
          })),
        } satisfies SnapKinesisSection,
      } : {}),
    },
  };
  const problems = builtSnapshotProblems(snapshot);
  if (problems.length) throw new Error(`Snapshot ${input.week} failed checks: ${problems.join('; ')}`);
  return snapshot;
}

export function builtSnapshotProblems(s: WeeklySnapshot): string[] {
  const problems: string[] = [];
  const record = s as unknown as Record<string, unknown>;
  for (const key of ['crossChainTotal', 'combinedUsd', 'totalSupply', 'totalUsd']) {
    if (key in record) problems.push(key);
  }
  if (!s.ledgers?.solana) problems.push('missing solana section');
  if (!s.ledgers?.stellar) problems.push('missing stellar section');
  const ethereum = ethereumSnapshotSection(s);
  if (ethereum && !ethereum.tokens.length) problems.push('empty ethereum section');
  if (s.ledgers && s.ledgers.xrpl.tokens.length !== s.tokens.length) problems.push('xrpl section length');
  if (s.ledgers && s.ledgers.xrpl.tokens.some((token, i) => token.id !== s.tokens[i]?.id)) problems.push('xrpl section does not match top-level tokens');
  for (const section of [s.ledgers?.solana, s.ledgers?.stellar]) {
    if (!section) continue;
    if (section.ledger === 'stellar') {
      for (const token of section.tokens) {
        if (token.supply === 0 && !token.label?.includes('0 issued on Stellar')) problems.push(`${token.id} measured zero is unlabeled`);
      }
    }
  }
  return problems;
}

export function snapshotLedgerIntro(): string {
  return `<p>${esc(LEDGER_SEPARATION)} A missing figure is shown as Not measured, not as zero.</p>`;
}

export function snapshotIndexClause(s: WeeklySnapshot, counts: { critical: number; warn: number; ok: number }): string {
  const xrpl = `XRPL: ${s.tokens.length} tokens (${counts.critical} CRITICAL, ${counts.warn} WARN, ${counts.ok} OK)`;
  const solana = s.ledgers?.solana ? `Solana: ${s.ledgers.solana.tokens.length} tokens` : NOT_IN_SNAPSHOT.solana.replace(/\.$/, '');
  const stellar = s.ledgers?.stellar ? `Stellar: ${s.ledgers.stellar.tokens.length} tokens` : NOT_IN_SNAPSHOT.stellar.replace(/\.$/, '');
  const ethSection = ethereumSnapshotSection(s);
  const ethereum = ethSection ? `Ethereum: ${ethSection.tokens.length} tokens` : NOT_IN_SNAPSHOT.ethereum.replace(/\.$/, '');
  const kinesisSection = kinesisSnapshotSection(s);
  const kinesis = kinesisSection ? `Kinesis: ${kinesisSection.tokens.length} tokens` : NOT_IN_SNAPSHOT.kinesis.replace(/\.$/, '');
  return `${xrpl}. ${solana}. ${stellar}. ${ethereum}. ${kinesis}. ${LEDGER_SEPARATION}`;
}

export function snapshotArchiveClause(s: WeeklySnapshot): string {
  const solana = s.ledgers?.solana ? `Solana: ${s.ledgers.solana.tokens.length} tokens` : NOT_IN_SNAPSHOT.solana.replace(/\.$/, '');
  const stellar = s.ledgers?.stellar ? `Stellar: ${s.ledgers.stellar.tokens.length} tokens` : NOT_IN_SNAPSHOT.stellar.replace(/\.$/, '');
  const ethSection = ethereumSnapshotSection(s);
  const ethereum = ethSection ? `Ethereum: ${ethSection.tokens.length} tokens` : NOT_IN_SNAPSHOT.ethereum.replace(/\.$/, '');
  const kinesisSection = kinesisSnapshotSection(s);
  const kinesis = kinesisSection ? `Kinesis: ${kinesisSection.tokens.length} tokens` : NOT_IN_SNAPSHOT.kinesis.replace(/\.$/, '');
  return `XRPL: ${s.tokens.length} tokens. ${solana}. ${stellar}. ${ethereum}. ${kinesis}. ${LEDGER_SEPARATION}`;
}

const READING: Record<Locale, { captured: string; xrpl: string; solana: string; stellar: string; ethereum: string; notMeasured: string }> = {
  en: { captured: 'readings captured', xrpl: 'XRPL ledger', solana: 'Solana slot', stellar: 'Stellar ledger sequence', ethereum: 'Ethereum block', notMeasured: 'Not measured' },
  es: { captured: 'lecturas capturadas', xrpl: 'libro XRPL', solana: 'ranura de Solana', stellar: 'secuencia del libro de Stellar', ethereum: 'bloque de Ethereum', notMeasured: 'No medido' },
  ja: { captured: '取得した読取り', xrpl: 'XRPL台帳', solana: 'Solanaスロット', stellar: 'Stellar台帳番号', ethereum: 'Ethereumブロック', notMeasured: '測定されていない' },
  ko: { captured: '가져온 판독', xrpl: 'XRPL 원장', solana: 'Solana 슬롯', stellar: 'Stellar 원장 시퀀스', ethereum: 'Ethereum 블록', notMeasured: '측정되지 않음' },
};

/** Eastern Time clock, same shape as the XRPL line on the English snapshot page. */
function etClock(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const tag = locale === 'en' ? 'en-US' : locale;
  return d.toLocaleString(tag, { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }) + ' ET';
}

/**
 * One ledger's reading point and capture time.
 * English matches the page header: "readings captured {iso} ({ET}) · XRPL ledger ~{index}".
 */
export function ledgerReadingLine(kind: 'xrpl' | 'solana' | 'stellar' | 'ethereum', capturedAt: string, point: number | null, locale: Locale = 'en'): string {
  const copy = READING[locale];
  const label = kind === 'xrpl' ? copy.xrpl : kind === 'solana' ? copy.solana : kind === 'stellar' ? copy.stellar : copy.ethereum;
  const pointText = point == null || !Number.isFinite(point) ? `${label}: ${copy.notMeasured}` : `${label} ~${point}`;
  return `${copy.captured} ${capturedAt} (${etClock(capturedAt, locale)}) · ${pointText}`;
}

function spotLine(section: SnapChainSection): string {
  const spot = section.spotUsd == null ? 'Gold spot: Not measured' : `Gold spot ${moneyText(section.spotUsd)}/troy oz`;
  const source = section.spotSource ? ` (${section.spotSource})` : '';
  const quotes = section.quoteAssets.length ? section.quoteAssets.join(', ') : 'Not measured';
  return `${spot}${source}. Quote asset: ${quotes}.`;
}

function flagText(value: boolean | null, on: string, off: string): string {
  if (value == null) return 'Not measured';
  return value ? on : off;
}

function controlsCell(token: SnapChainToken): string {
  if (token.kind === 'mint') {
    const mint = token.mintAuthority ? `<code>${esc(token.mintAuthority)}</code>` : 'Not measured';
    const freeze = token.freezeAuthority ? `<code>${esc(token.freezeAuthority)}</code>` : 'Not measured';
    return `<div class="muted">Mint <code>${esc(token.address)}</code></div><div class="muted">Mint authority: ${mint}</div><div class="muted">Freeze authority: ${freeze}</div>`;
  }
  if (token.kind === 'sep41') return `<div class="muted">Contract <code>${esc(token.address)}</code></div>`;
  const flags = [
    `AUTH_REQUIRED: ${flagText(token.authRequired, 'on', 'off')}`,
    `Authorization revocable: ${flagText(token.revocable, 'yes', 'no')}`,
    `Clawback: ${flagText(token.clawback, 'on', 'off')}`,
  ];
  const issuer = token.issuer ? `<div class="muted">Issuer <code>${esc(token.issuer)}</code></div>` : '';
  return `<div class="muted">Asset <code>${esc(token.address)}</code></div>${issuer}<div class="muted">${esc(flags.join(' · '))}</div>`;
}

function chainChanges(current: SnapChainSection, previous: SnapChainSection | null): string {
  const name = current.ledger === 'solana' ? 'Solana' : 'Stellar';
  if (!previous) return `<p>No earlier snapshot in this archive includes ${name}, so this section is not compared with an earlier ${name} section.</p>`;
  const lines: string[] = [];
  for (const token of current.tokens) {
    const prior = previous.tokens.find(item => item.id === token.id);
    if (!prior) {
      lines.push(`<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a> is new in this ${name} section. Supply ${esc(supplyText(token, current.ledger))}.</li>`);
      continue;
    }
    if (prior.supply === token.supply && prior.holders === token.holders && prior.label === token.label) continue;
    const bits: string[] = [];
    if (prior.supply !== token.supply) bits.push(`supply ${supplyText(prior, current.ledger)} → ${supplyText(token, current.ledger)}`);
    if (prior.holders !== token.holders) bits.push(`holders ${countText(prior.holders)} → ${countText(token.holders)}`);
    if (prior.label !== token.label) bits.push(`label ${prior.label ?? 'none'} → ${token.label ?? 'none'}`);
    if (bits.length) lines.push(`<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a>: ${esc(bits.join('; '))}.</li>`);
  }
  for (const prior of previous.tokens) {
    if (!current.tokens.some(token => token.id === prior.id)) lines.push(`<li><a href="/token/${esc(prior.id)}">${esc(prior.name)}</a> is not in this ${name} section.</li>`);
  }
  if (!lines.length) return `<p>No supply, holder, or label change on ${name} since the previous ${name} section.</p>`;
  return `<ul>${lines.join('')}</ul>`;
}

function chainSectionHtml(section: SnapChainSection, previous: SnapChainSection | null, locale: Locale): string {
  const name = section.ledger === 'solana' ? 'Solana' : 'Stellar';
  const href = `/ledger/${section.ledger}`;
  const rows = section.tokens.map(token => `<tr>
<td><a href="/token/${esc(token.id)}">${esc(token.name)}</a>${token.label ? ` <span class="pill">${esc(token.label)}</span>` : ''}</td>
<td>${esc(supplyText(token, section.ledger))}</td>
<td>${esc(countText(token.holders))}</td>
<td>${controlsCell(token)}</td>
<td>${esc(moneyText(token.liquidityUsd))}</td>
<td>${token.priceUsd == null ? 'Not measured' : esc(moneyText(token.priceUsd))}</td>
<td>${esc(token.pegNote)}</td>
</tr>`).join('');
  const notes = section.tokens.some(token => token.notes.length)
    ? `<details class="fold"><summary>Notes for this ${name} section</summary><div class="fold-body">${section.tokens.map(token => token.notes.length ? `<p><b>${esc(token.name)}</b></p><ul>${token.notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>` : '').join('')}</div></details>`
    : '';
  return `<h2>${name}</h2>
<p class="muted">${esc(ledgerReadingLine(section.ledger, section.capturedAt, section.cursor, locale))}</p>
<p class="muted">${esc(spotLine(section))}</p>
<p>${name} commodity-token readings from the same public fields as <a href="${href}">${href}</a>. AMM pool tables are not available on this ledger. These figures are not added to any other ledger. A missing mint or freeze authority is Not measured. It is not proof the authority is gone.</p>
<table><tr><th>Token</th><th>Supply</th><th>Holders</th><th>Issuer, mint, or contract</th><th>Quoted liquidity</th><th>Quoted price</th><th>Price note</th></tr>${rows}</table>
${chainChanges(section, previous)}
${notes}`;
}

function ethSupplyText(token: SnapEthToken): string {
  if (token.supply == null) return 'Not measured';
  if (token.supply === 0) return '0. Measured zero.';
  return token.supply.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function ethereumSectionHtml(section: SnapEthSection, previous: SnapEthSection | null, locale: Locale): string {
  const rows = section.tokens.map(token => `<tr>
<td><a href="/token/${esc(token.id)}">${esc(token.name)}</a></td>
<td>${esc(ethSupplyText(token))}</td>
<td><div class="muted">Contract <code>${esc(token.address)}</code></div><div class="muted">Pause: ${token.paused == null ? 'Not measured' : token.paused ? 'Paused' : 'Not paused'}</div></td>
<td>${token.blockNumber == null ? 'Not measured' : esc(String(token.blockNumber))}</td>
</tr>`).join('');
  let changes = `<p>No earlier snapshot in this archive includes Ethereum, so this section is not compared with an earlier Ethereum section.</p>`;
  if (previous) {
    const lines: string[] = [];
    for (const token of section.tokens) {
      const prior = previous.tokens.find(item => item.id === token.id);
      if (!prior) {
        lines.push(`<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a> is new in this Ethereum section. Supply ${esc(ethSupplyText(token))}.</li>`);
        continue;
      }
      if (prior.supply !== token.supply) lines.push(`<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a>: supply ${esc(ethSupplyText(prior))} → ${esc(ethSupplyText(token))}.</li>`);
    }
    changes = lines.length ? `<ul>${lines.join('')}</ul>` : '<p>No supply change on Ethereum since the previous Ethereum section.</p>';
  }
  return `<h2>Ethereum</h2>
<p class="muted">${esc(ledgerReadingLine('ethereum', section.capturedAt, section.cursor, locale))}</p>
<p>Ethereum commodity-token readings from the same public ERC-20 fields as <a href="/ledger/ethereum">/ledger/ethereum</a>. These figures are not added to any other ledger. A missing supply is Not measured. It is not zero.</p>
<table><tr><th>Token</th><th>Supply</th><th>Contract and pause</th><th>Block</th></tr>${rows}</table>
${changes}`;
}

export function chainBlocksHtml(current: WeeklySnapshot, previous?: WeeklySnapshot, locale: Locale = 'en'): string {
  const blocks = (['solana', 'stellar'] as const).map(ledger => {
    const section = current.ledgers?.[ledger];
    if (!section) return `<h2>${ledger === 'solana' ? 'Solana' : 'Stellar'}</h2><p>${esc(NOT_IN_SNAPSHOT[ledger])}</p>`;
    return chainSectionHtml(section, previous?.ledgers?.[ledger] ?? null, locale);
  });
  const currentEth = ethereumSnapshotSection(current);
  const ethereum = currentEth
    ? ethereumSectionHtml(currentEth, previous ? ethereumSnapshotSection(previous) : null, locale)
    : `<h2>Ethereum</h2><p>${esc(NOT_IN_SNAPSHOT.ethereum)}</p>`;
  const currentKinesis = kinesisSnapshotSection(current);
  const kinesis = currentKinesis
    ? kinesisSectionHtml(currentKinesis, previous ? kinesisSnapshotSection(previous) : null)
    : `<h2>Kinesis</h2><p>${esc(NOT_IN_SNAPSHOT.kinesis)}</p>`;
  return [...blocks, ethereum, kinesis].join('');
}

function kinesisSupplyText(token: SnapKinesisToken): string {
  if (token.supply == null) return 'Not measured';
  const unit = token.unit === 'gram' ? 'grams' : 'troy ounces';
  const when = token.recordDate ? `, record date ${token.recordDate.slice(0, 10)}` : '';
  return `${token.supply.toLocaleString('en-US', { maximumFractionDigits: 7 })} ${token.displayCode} (${unit})${when}`;
}

function kinesisSectionHtml(section: SnapKinesisSection, previous: SnapKinesisSection | null): string {
  const rows = section.tokens.map(token => `<tr>
<td><a href="/token/${esc(token.id)}">${esc(token.name)}</a></td>
<td>${esc(kinesisSupplyText(token))}</td>
<td><div class="muted">${esc(token.endpoint)}</div></td>
</tr>`).join('');
  let changes = '<p>No earlier snapshot in this archive includes Kinesis, so this section is not compared with an earlier Kinesis section.</p>';
  if (previous) {
    const lines: string[] = [];
    for (const token of section.tokens) {
      const prior = previous.tokens.find(item => item.id === token.id);
      if (!prior) {
        lines.push(`<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a> is new in this Kinesis section. Supply ${esc(kinesisSupplyText(token))}.</li>`);
        continue;
      }
      if (prior.supply !== token.supply) lines.push(`<li><a href="/token/${esc(token.id)}">${esc(token.name)}</a>: supply ${esc(kinesisSupplyText(prior))} → ${esc(kinesisSupplyText(token))}.</li>`);
    }
    changes = lines.length ? `<ul>${lines.join('')}</ul>` : '<p>No supply change on Kinesis since the previous Kinesis section.</p>';
  }
  return `<h2>Kinesis</h2>
<p class="muted">readings captured ${esc(section.capturedAt)}</p>
<p>Kinesis circulation from the endpoint Kinesis operates, the same reading as <a href="/ledger/kinesis">/ledger/kinesis</a>. The figure is the circulation field. These figures are not added to any other ledger. A missing supply is Not measured. It is not zero.</p>
<table><tr><th>Token</th><th>Circulation</th><th>Endpoint</th></tr>${rows}</table>
${changes}`;
}

const MARK = 'export const SNAPSHOTS: WeeklySnapshot[] = [';

const SNAPSHOT_LEDGER_TYPES = `/** Ethereum and Kinesis sections written by the weekly snapshot builder.
 *  Kept optional so older weeks without those sections still type-check. */
export interface SnapEthToken {
  id: string;
  name: string;
  displayCode: string;
  metal: 'gold' | 'silver';
  supply: number | null;
  address: string;
  blockNumber: number | null;
  paused: boolean | null;
  notes: string[];
}

export interface SnapEthSection {
  ledger: 'ethereum';
  capturedAt: string;
  cursor: number | null;
  cursorKind: 'blockNumber';
  tokens: SnapEthToken[];
}

export interface SnapKinesisToken {
  id: string;
  name: string;
  displayCode: string;
  unit: 'gram' | 'troy ounce';
  supply: number | null;
  recordDate: string | null;
  endpoint: string;
}

export interface SnapKinesisSection {
  ledger: 'kinesis';
  capturedAt: string;
  tokens: SnapKinesisToken[];
}

`;

/** Add optional Ethereum and Kinesis fields to a snapshots file header when they are missing. */
export function ensureSnapshotFileTypes(source: string): string {
  let out = source;
  if (!out.includes('export interface WeeklyLedgers {')) return out;
  if (!out.includes('export interface SnapEthSection')) {
    const at = out.indexOf('export interface WeeklyLedgers {');
    out = out.slice(0, at) + SNAPSHOT_LEDGER_TYPES + out.slice(at);
  } else if (!out.includes('export interface SnapKinesisSection')) {
    const at = out.indexOf('export interface WeeklyLedgers {');
    if (at < 0) throw new Error('snapshots file has no WeeklyLedgers interface');
    const kinesisTypes = SNAPSHOT_LEDGER_TYPES.slice(SNAPSHOT_LEDGER_TYPES.indexOf('export interface SnapKinesisToken'));
    out = out.slice(0, at) + kinesisTypes + out.slice(at);
  }
  if (!/ethereum\?: SnapEthSection/.test(out) || !/kinesis\?: SnapKinesisSection/.test(out)) {
    const block = /export interface WeeklyLedgers \{[\s\S]*?\n\}/.exec(out);
    if (!block) throw new Error('snapshots file has no WeeklyLedgers block');
    let next = block[0];
    if (!/ethereum\?: SnapEthSection/.test(next)) next = next.replace(/\n\}$/, '\n  ethereum?: SnapEthSection;\n}');
    if (!/kinesis\?: SnapKinesisSection/.test(next)) next = next.replace(/\n\}$/, '\n  kinesis?: SnapKinesisSection;\n}');
    out = out.replace(block[0], next);
  }
  return out;
}

/** Insert a new week at the top of a snapshots.ts source file. Refuses to rewrite a week that is already there. */
export function insertSnapshotEntry(source: string, entry: WeeklySnapshotWithEth): string {
  source = ensureSnapshotFileTypes(source);
  const at = source.indexOf(MARK);
  if (at < 0) throw new Error('snapshots file has no SNAPSHOTS array');
  const weekRe = new RegExp(`"week": "${entry.week}"`);
  if (weekRe.test(source)) throw new Error(`snapshot ${entry.week} is already in the file; refusing to rewrite a published week`);
  const body = JSON.stringify(entry, null, 1);
  const insertAt = at + MARK.length;
  return source.slice(0, insertAt) + `\n${body},` + source.slice(insertAt);
}
