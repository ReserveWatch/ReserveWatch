// Factual evidence row: issuer attestation, live proof-of-reserves feed, ledger flags, explorer links.
// Labels stay Enabled / Not enabled / Not read / Not available. No grades and no seals.

import { ATTESTATION_DISCLAIMER, presentAttestation, type FreshnessView } from './content/attestations.js';
import { TOKENS } from './config/tokens.js';
import type { ChainReading } from './ledgers/read.js';
import { CHAIN_TOKENS, type ChainToken } from './ledgers/registry.js';
import { ETH_TOKENS } from './ledgers/ethereum.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface ExplorerLink { name: string; href: string }

export function xrplExplorers(issuer: string): ExplorerLink[] {
  return [
    { name: 'XRPScan', href: `https://xrpscan.com/account/${issuer}` },
    { name: 'Bithomp', href: `https://bithomp.com/explorer/${issuer}` },
  ];
}

export function chainExplorers(token: ChainToken): ExplorerLink[] {
  if (token.ledger === 'solana') {
    const href = token.explorerUrl.includes('solscan.io')
      ? token.explorerUrl
      : `https://solscan.io/token/${token.address}`;
    return [{ name: 'Solscan', href }];
  }
  const href = token.explorerUrl.includes('stellar.expert')
    ? token.explorerUrl
    : `https://stellar.expert/explorer/public/account/${token.issuer || token.address}`;
  return [{ name: 'StellarExpert', href }];
}

function explorerHtml(links: ExplorerLink[]): string {
  const anchors = links.map(link => `<a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.name)}</a>`).join(' · ');
  return `External explorer: ${anchors}`;
}

export function attestationPhrase(view: FreshnessView): string {
  if (!view.reserveDate) return 'None found';
  return 'Yes (dated)';
}

export function porPhrase(view: FreshnessView): string {
  if (!view.livePorFeed) return 'No';
  const name = view.livePorName ? ` ${view.livePorName}` : '';
  return `Yes${name}`;
}

export function triState(value: boolean | null | undefined): string {
  if (value === true) return 'Enabled';
  if (value === false) return 'Not enabled';
  return 'Not read this run';
}

export function lockingLine(value: boolean | null | undefined): string {
  return `<p class="meter-cap">Trust line locking (XLS-85): ${esc(triState(value))}</p>`;
}

const shortHash = (hash: string) => `${hash.slice(0, 12)}…`;

/** Dated facts for one token's latest issuer report. Each line is a separate field. */
export function attestationFactsHtml(view: FreshnessView): string {
  if (!view.reserveDate) {
    const cadence = view.cadenceStatement ? `<li>Issuer cadence: ${esc(view.cadenceStatement)}</li>` : '';
    return `<ul class="flag-row" aria-label="Issuer report">
<li>Latest issuer report: Not published / none found</li>${cadence}
<li>Report covers today's supply: Not measured</li>
<li>Registry checked: ${esc(view.registryCheckedDate)}</li>
</ul>`;
  }
  const pdf = view.sourcePdfUrl
    ? `<a href="${esc(view.sourcePdfUrl)}" target="_blank" rel="noopener">Report PDF</a>${view.sourcePdfSha256 ? ` <span class="muted">SHA-256 <code title="${esc(view.sourcePdfSha256)}">${esc(shortHash(view.sourcePdfSha256))}</code></span>` : ''}`
    : 'Not on file';
  const page = view.reportPageUrl ? ` · <a href="${esc(view.reportPageUrl)}" target="_blank" rel="noopener">Issuer report page</a>` : '';
  const bars = view.barLookupUrl ? `<li>Bar or allocation lookup: <a href="${esc(view.barLookupUrl)}" target="_blank" rel="noopener">${esc(view.barLookupUrl.replace(/^https?:\/\//, ''))}</a></li>` : '';
  const next = view.nextReportExpectedBy
    ? `${esc(view.nextReportExpectedBy)}${view.overduePerStatedCadence ? ` · <span class="pill">Overdue per issuer's stated cadence</span>` : ''}`
    : 'Not computed: the issuer states no cadence';
  return `<ul class="flag-row" aria-label="Issuer report">
<li>Reserve date (as of): ${esc(view.reserveDate)}${view.reserveAsOfText ? ` <span class="muted">(${esc(view.reserveAsOfText)})</span>` : ''}</li>
<li>Report signed: ${esc(view.reportSignedDate ?? 'Not stated')}</li>
<li>Engagement, as the report states it: ${esc(view.engagementType ?? 'Not stated')}${view.engagementStandard ? ` <span class="muted">(${esc(view.engagementStandard)})</span>` : ''}</li>
<li>Independent firm: ${esc(view.independentFirm ?? 'None named')}</li>
<li>Source: ${pdf}${page}</li>
<li>Next report expected by: ${next}</li>
<li>Report covers today's supply: ${esc(view.coverage.label)}</li>
${bars}<li>Live PoR feed: ${esc(porPhrase(view))}</li>
<li>Registry checked: ${esc(view.registryCheckedDate)}</li>
</ul>`;
}

export function attestationBlock(tokenId: string, asOf?: string): string {
  const view = presentAttestation(tokenId, asOf);
  return `<section aria-label="Issuer report"><p class="flag-row"><span class="pill">${esc(view.label)}</span>${view.reserveDate ? ` Reserve date ${esc(view.reserveDate)}` : ''}${view.independentFirm ? ` · <span class="muted">Independent firm: ${esc(view.independentFirm)}</span>` : ''}</p>
${attestationFactsHtml(view)}
<p class="meter-cap">${esc(ATTESTATION_DISCLAIMER)} <a href="/attestations#method">How these dates are computed</a></p></section>`;
}

export function cardEvidenceHtml(tokenId: string, asOf?: string): string {
  const view = presentAttestation(tokenId, asOf);
  const report = view.sourcePdfUrl ?? view.reportPageUrl;
  const link = report ? `<a href="${esc(report)}" target="_blank" rel="noopener">Issuer report</a>` : '';
  const date = view.reserveDate ? esc(view.reserveDate) : '';
  return `<p class="flag-row"><span class="pill">${esc(view.label)}</span> ${date} ${link} <span class="pill">Public attestation: ${esc(attestationPhrase(view))}</span> <span class="pill">Live PoR: ${esc(porPhrase(view))}</span></p>
<p class="meter-cap">${esc(ATTESTATION_DISCLAIMER)}</p>`;
}

export interface FlagFacts {
  freeze: string;
  clawback: string;
  requireAuth: string;
  locking: string;
}

export function xrplFlags(flags: Record<string, boolean> | null | undefined): FlagFacts {
  if (!flags || !Object.keys(flags).length) {
    const missing = 'Not read this run';
    return { freeze: missing, clawback: missing, requireAuth: missing, locking: missing };
  }
  const freeze = flags.globalFreeze === true
    ? 'Enabled'
    : flags.noFreeze === true
      ? 'Not enabled'
      : flags.noFreeze === false || flags.globalFreeze === false
        ? 'Enabled'
        : 'Not read this run';
  return {
    freeze: flags.globalFreeze === true ? 'Enabled' : freeze,
    clawback: triState(flags.allowTrustLineClawback),
    requireAuth: triState(flags.requireAuthorization),
    locking: triState(flags.allowTrustLineLocking),
  };
}

export function chainFlags(row: ChainReading | null): FlagFacts {
  const offLedger = 'Not available on this ledger';
  // XLS-85 trust-line locking is an XRPL flag. Solana and Stellar omit that line.
  if (!row) return { freeze: 'Not read this run', clawback: offLedger, requireAuth: offLedger, locking: '' };
  if (row.ledger === 'solana') {
    return {
      freeze: row.freezeAuthority ? 'Enabled' : 'Not read this run',
      clawback: offLedger,
      requireAuth: offLedger,
      locking: '',
    };
  }
  return {
    freeze: triState(row.revocable),
    clawback: triState(row.clawback),
    requireAuth: triState(row.authRequired),
    locking: '',
  };
}

export function evidenceRowHtml(tokenId: string, flags: FlagFacts, explorers: ExplorerLink[], asOf?: string): string {
  const view = presentAttestation(tokenId, asOf);
  const dated = view.reserveDate ? ` · reserve date ${esc(view.reserveDate)}` : '';
  const por = view.livePorFeed && view.livePorUrl
    ? `<a href="${esc(view.livePorUrl)}" target="_blank" rel="noopener">${esc(view.livePorName || 'Issuer feed')}</a>`
    : esc(porPhrase(view));
  const locking = flags.locking ? `<li>Trust line locking (XLS-85): ${esc(flags.locking)}</li>` : '';
  return `<ul class="flag-row" aria-label="Evidence flags">
<li>Public attestation: ${esc(attestationPhrase(view))}${dated}</li>
<li>Live PoR feed: ${por}</li>
<li>Freeze: ${esc(flags.freeze)}</li>
<li>Clawback: ${esc(flags.clawback)}</li>
<li>RequireAuth: ${esc(flags.requireAuth)}</li>
${locking}
<li>${explorerHtml(explorers)}</li>
</ul>
<p class="meter-cap">${esc(ATTESTATION_DISCLAIMER)}</p>`;
}

export function citeSummary(sentences: [string, string]): string {
  return `<p class="cite-summary">${esc(sentences[0])} ${esc(sentences[1])}</p>`;
}

function tokenLabel(id: string): { name: string; ledger: string } {
  const xrpl = TOKENS.find(token => token.id === id);
  if (xrpl) return { name: xrpl.name, ledger: 'XRPL' };
  const chain = CHAIN_TOKENS.find(token => token.id === id);
  if (chain) return { name: chain.name, ledger: chain.ledger === 'solana' ? 'Solana' : 'Stellar' };
  const eth = ETH_TOKENS.find(token => token.id === id);
  if (eth) return { name: eth.name, ledger: 'Ethereum' };
  return { name: id, ledger: '' };
}

/** Comparison table for /attestations. One row per tracked token. Dates and firms are separate columns. */
export function attestationsOverviewHtml(views: FreshnessView[]): string {
  const rows = views.map(view => {
    const meta = tokenLabel(view.tokenId);
    const src = view.sourcePdfUrl
      ? `<a href="${esc(view.sourcePdfUrl)}" target="_blank" rel="noopener">PDF</a>${view.sourcePdfSha256 ? `<div class="muted"><code title="${esc(view.sourcePdfSha256)}">${esc(shortHash(view.sourcePdfSha256))}</code></div>` : ''}`
      : '—';
    const cadence = view.cadenceDays == null ? '—' : String(view.cadenceDays);
    const next = view.nextReportExpectedBy ?? '—';
    const cover = view.coverage.status === 'MEASURED' && view.coverage.reportCoversPct != null
      ? `${view.coverage.reportCoversPct.toFixed(2)}%<div class="muted">${esc(fmtTokens(view.coverage.reportTokens))} in report · ${esc(fmtTokens(view.coverage.supplyToday))} on-chain ${esc((view.coverage.supplyAsOf ?? '').slice(0, 10))}</div>`
      : 'Not measured';
    return `<tr><td><a href="/token/${esc(view.tokenId)}">${esc(meta.name)}</a></td><td>${esc(meta.ledger)}</td><td>${esc(view.issuer)}</td><td>${esc(view.reserveDate ?? '—')}</td><td>${esc(view.reportSignedDate ?? '—')}</td><td>${esc(view.engagementType ?? '—')}</td><td>${esc(view.independentFirm ?? '—')}</td><td>${cadence}</td><td>${esc(next)}</td><td>${esc(view.label)}</td><td>${cover}</td><td>${view.livePorFeed ? 'Yes' : 'No'}</td><td>${src}</td></tr>`;
  }).join('');
  return `<div class="table-wrap"><table><tr><th>Token</th><th>Ledger</th><th>Issuer</th><th>Reserve date (as of)</th><th>Report signed</th><th>Engagement, as stated</th><th>Independent firm</th><th>Stated cadence, days</th><th>Next report expected by</th><th>Status</th><th>Report covers today's supply (this network)</th><th>Live PoR feed</th><th>Source PDF and SHA-256</th></tr>${rows}</table></div>`;
}

function fmtTokens(n: number | null | undefined): string {
  return n == null ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}
