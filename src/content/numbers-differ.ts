// "Why the numbers differ" — a dated, neutral explanation of why public trackers
// list different PAXG and XAUT supply figures and different next-report dates.
// Other trackers' methods are described in their own published words and linked.
// Figures are fixed readings, each labelled with the date it was read.
// No grades, rankings, advice, or vault/reserve/audit claims.

import { productAttestation } from './attestation-fields.js';
import type { FaqItem } from '../seo.js';

/** Day the third-party source pages were re-read for this section. */
export const NUMBERS_DIFFER_CHECKED = '2026-12-08';

export const NUMBERS_DIFFER_SOURCES = {
  truesource: 'https://www.truesourcemetals.com/gmri/reserves/',
  migrationGold: 'https://themigration.org/gold',
  migrationXaut: 'https://themigration.org/assets/xaut/',
  migrationData: 'https://themigration.org/gold.json',
  chainlinkDirectory: 'https://docs.chain.link/data-feeds/smartdata/addresses',
} as const;

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const ext = (href: string, label: string) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

function nextReport(product: 'PAXG' | 'XAUT'): string {
  return productAttestation(product, NUMBERS_DIFFER_CHECKED)?.nextReport ?? 'Not measured';
}

export function numbersDifferFaq(): FaqItem {
  return {
    q: 'Why do trackers report different PAXG and XAUT supply figures?',
    a: `Trackers count different things. ReserveWatch reads the supply on each network separately and never adds networks together. `
      + `TrueSource (read ${NUMBERS_DIFFER_CHECKED}) reads tokens on every blockchain the issuer lists and shows one "Tokens today" figure per token, labelled by the number of networks; its PAXG row lists 448,141 on 4 networks. `
      + `The Migration by Concrete (count as of Dec 8, 2026, 1:59 AM UTC) subtracts tokens the issuer reports holding in its own reserve; its data file lists XAUt on Ethereum as 827,417.63 on-chain, less 77,994.065468 held by the issuer, and gives 764,372 XAUt troy ounces across two chains. `
      + `Next-report dates also differ: ReserveWatch adds a 45-day publication grace to the reserve date plus the issuer's stated cadence counted in days (PAXG ${nextReport('PAXG')}), while TrueSource adds 60 days to publish (PAXG 29 Jan 2027). `
      + `These are different methods, not a ranking. ReserveWatch has not audited any vault. This is not investment advice.`,
  };
}

export function numbersDifferHtml(): string {
  const S = NUMBERS_DIFFER_SOURCES;
  const paxgNext = nextReport('PAXG');
  const xautNext = nextReport('XAUT');
  return `<section id="why-the-numbers-differ">
<h2>Why the numbers differ</h2>
<p>Public trackers can list different supply figures, and different next-report dates, for PAXG and XAUT. The usual reasons are which networks a figure covers, whether tokens the issuer still holds are counted, and how the issuer's reporting schedule is counted. The table sets out each method in the tracker's own published terms. It does not rank trackers.</p>
<div class="table-wrap"><table>
<tr><th scope="col">Tracker</th><th scope="col">Which networks a supply figure covers</th><th scope="col">Tokens the issuer still holds</th><th scope="col">Next report expected by</th></tr>
<tr><th scope="row">ReserveWatch</th><td>Each network separately, on its own token page. Networks are never added together.</td><td>Shows the supply the ledger reports.</td><td>The report's reserve date + the issuer's stated cadence counted in days (monthly = 30 days, quarterly = 90 days) + a 45-day publication grace. PAXG: ${esc(paxgNext)}. XAUT: ${esc(xautNext)}.</td></tr>
<tr><th scope="row">${ext(S.truesource, 'TrueSource')}</th><td>Its "Tokens today" column is one figure per token, and the page says those tokens "are read once a day directly from every blockchain the issuer lists." Its PAXG row is labelled "4 networks".</td><td>The page does not describe removing issuer-held tokens.</td><td>"Reserve date + the reporting interval the issuer states + 60 days to publish." PAXG: 29 Jan 2027. XAUT: 28 Feb 2027. Read ${NUMBERS_DIFFER_CHECKED}.</td></tr>
<tr><th scope="row">${ext(S.migrationGold, 'The Migration')} (by Concrete)</th><td>Reads each blockchain the issuer lists. "Bridged copies (for example XAUt0) are not counted again."</td><td>"Ounces" is the supply each blockchain reports, less any tokens the issuer reports holding in its own reserve.</td><td>The page does not list a next-report date.</td></tr>
</table></div>
<h3>Supply figures, with the date each was read</h3>
<ul>
<li><b>ReserveWatch, on-chain supply read 2026-12-08 at 16:05 UTC, one figure per network:</b> <a href="/token/ethereum-paxg">PAXG on Ethereum</a> 436,701.970803 · <a href="/token/solana-paxg">PAXG on Solana</a> 4,926.865882 · <a href="/token/ethereum-xaut">XAUT on Ethereum</a> 827,417.63 · <a href="/token/solana-xaut0">XAUt0 on Solana</a> 2,328.058385 (labelled bridged).</li>
<li><b>${ext(S.truesource, 'TrueSource')}, read ${NUMBERS_DIFFER_CHECKED}:</b> PAXG "Tokens today" 448,141 on-chain, 4 networks, 8 Dec 2026. XAUT "Tokens today" 827,418 on-chain, 1 network, 8 Dec 2026.</li>
<li><b>${ext(S.migrationXaut, 'The Migration, XAUt')}, count as of Dec 8, 2026, 1:59 AM UTC:</b> 764,372 XAUt troy ounces across two chains (Ethereum 749.4K, BNB Chain 14.9K), with tokens held in the issuer's own reserve left out. Its ${ext(S.migrationData, 'published data file')} lists XAUt on Ethereum as 827,417.63 on-chain, less 77,994.065468 held by the issuer, leaving 749,423.564532.</li>
</ul>
<h3>Next-report dates</h3>
<p>ReserveWatch starts from the PAXG report's reserve date, 2026-11-30. ReserveWatch adds a monthly cadence counted as 30 days and a 45-day publication grace, which gives ${esc(paxgNext)}. TrueSource, read ${NUMBERS_DIFFER_CHECKED}, adds "the reporting interval the issuer states" and "60 days to publish", and lists 29 Jan 2027. The published rules differ in two ways: the grace period is 45 days on ReserveWatch and 60 days on TrueSource, and ReserveWatch counts a monthly cadence as 30 days.</p>
<h3>Live Chainlink reserve feeds</h3>
<p>As of ${NUMBERS_DIFFER_CHECKED}, ${ext(S.chainlinkDirectory, "Chainlink's public feed directory")} lists no Proof of Reserve feed for PAXG and none for XAUT. The PAXG and XAUT entries in that directory are price feeds (for example "PAXG / USD" and "XAUT / USD"). The same directory lists Proof of Reserve feeds for Kinesis Gold and Kinesis Silver ("KAU Reserves" and "KAG Reserves").</p>
<p class="muted">Other trackers' figures are copied from their public pages on the date shown and can change when those pages update. ReserveWatch has not audited any vault. This is not investment advice.</p>
</section>`;
}
