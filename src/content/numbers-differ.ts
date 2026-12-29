// "Why the numbers differ" — a dated, neutral explanation of why public trackers
// list different PAXG and XAUT supply figures and different next-report dates.
// Other trackers' methods are described in their own published words and linked.
// ReserveWatch figures come from the current reading when the caller has one.
// Third-party figures are copied from the source pages on NUMBERS_DIFFER_CHECKED.
// No grades, rankings, advice, or vault/reserve/audit claims.

import { productAttestation } from './attestation-fields.js';
import type { FaqItem } from '../seo.js';

/** Day the third-party source pages were re-read for this section. */
export const NUMBERS_DIFFER_CHECKED = '2026-12-29';

export const NUMBERS_DIFFER_SOURCES = {
  truesource: 'https://www.truesourcemetals.com/gmri/reserves/',
  migrationGold: 'https://themigration.org/gold',
  migrationXaut: 'https://themigration.org/assets/xaut/',
  migrationData: 'https://themigration.org/gold.json',
  chainlinkDirectory: 'https://docs.chain.link/data-feeds/smartdata/addresses',
  chainlinkFeeds: 'https://reference-data-directory.vercel.app/feeds-mainnet.json',
} as const;

export interface NumbersDifferLive {
  asOf: string;
  ethereumPaxg: number | null;
  solanaPaxg: number | null;
  ethereumXaut: number | null;
  solanaXaut0: number | null;
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const ext = (href: string, label: string) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

function nextReport(product: 'PAXG' | 'XAUT', asOf: string): string {
  return productAttestation(product, asOf)?.nextReport ?? 'Not measured';
}

function supplyText(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return 'Not measured';
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function liveLine(live?: NumbersDifferLive): string {
  if (!live) {
    return `<li><b>ReserveWatch on-chain supply:</b> each network is listed on its own token page. A missing reading is Not measured. Supplies are not added across networks. Open <a href="/token/ethereum-paxg">PAXG on Ethereum</a>, <a href="/token/solana-paxg">PAXG on Solana</a>, <a href="/token/ethereum-xaut">XAUT on Ethereum</a>, and <a href="/token/solana-xaut0">XAUt0 on Solana</a> for the current reading.</li>`;
  }
  return `<li><b>ReserveWatch, on-chain supply read ${esc(live.asOf)}, one figure per network:</b> <a href="/token/ethereum-paxg">PAXG on Ethereum</a> ${esc(supplyText(live.ethereumPaxg))} · <a href="/token/solana-paxg">PAXG on Solana</a> ${esc(supplyText(live.solanaPaxg))} · <a href="/token/ethereum-xaut">XAUT on Ethereum</a> ${esc(supplyText(live.ethereumXaut))} · <a href="/token/solana-xaut0">XAUt0 on Solana</a> ${esc(supplyText(live.solanaXaut0))} (labelled bridged).</li>`;
}

export function numbersDifferFaq(asOf = new Date().toISOString().slice(0, 10)): FaqItem {
  return {
    q: 'Why do trackers report different PAXG and XAUT supply figures?',
    a: `Trackers count different things. ReserveWatch reads the supply on each network separately and never adds networks together. `
      + `TrueSource (read ${NUMBERS_DIFFER_CHECKED}) reads tokens on every blockchain the issuer lists and shows one "Tokens today" figure per token, labelled by the number of networks; its PAXG row lists 434,512 on 4 networks on 29 Dec 2026, and its PAXG report date on that page is still 30 Oct 2026. `
      + `The Migration by Concrete (count as of Dec 29, 2026, 7:06 AM UTC) subtracts tokens the issuer reports holding in its own reserve; its data file lists XAUt on Ethereum as 827,417.63 on-chain, less 77,994.065468 held by the issuer, and gives 764.8K XAUt troy ounces across two chains. `
      + `Next-report dates also differ: ReserveWatch adds a 45-day publication grace to the reserve date plus the issuer's stated cadence counted in days (PAXG ${nextReport('PAXG', asOf)}), while TrueSource, read ${NUMBERS_DIFFER_CHECKED}, adds 60 days to publish and still lists PAXG 29 Jan 2027 from its 30 Oct 2026 report date. `
      + `These are different methods, not a ranking. ReserveWatch has not audited any vault. This is not investment advice.`,
  };
}

export function numbersDifferHtml(live?: NumbersDifferLive, asOf = live?.asOf ?? new Date().toISOString().slice(0, 10)): string {
  const S = NUMBERS_DIFFER_SOURCES;
  const paxgNext = nextReport('PAXG', asOf);
  const xautNext = nextReport('XAUT', asOf);
  const paxgReserve = productAttestation('PAXG', asOf)?.reserveDate ?? 'Not measured';
  return `<section id="why-the-numbers-differ">
<h2>Why the numbers differ</h2>
<p>Public trackers can list different supply figures, and different next-report dates, for PAXG and XAUT. The usual reasons are which networks a figure covers, whether tokens the issuer still holds are counted, and how the issuer's reporting schedule is counted. The table sets out each method in the tracker's own published terms. It does not rank trackers. Third-party figures below were read on ${NUMBERS_DIFFER_CHECKED}. ReserveWatch supply figures use the current reading when this page has one.</p>
<div class="table-wrap"><table>
<tr><th scope="col">Tracker</th><th scope="col">Which networks a supply figure covers</th><th scope="col">Tokens the issuer still holds</th><th scope="col">Next report expected by</th></tr>
<tr><th scope="row">ReserveWatch</th><td>Each network separately, on its own token page. Networks are never added together.</td><td>Shows the supply the ledger reports.</td><td>The report's reserve date + the issuer's stated cadence counted in days (monthly = 30 days, quarterly = 90 days) + a 45-day publication grace. PAXG: ${esc(paxgNext)}. XAUT: ${esc(xautNext)}. Computed on ${esc(asOf)}.</td></tr>
<tr><th scope="row">${ext(S.truesource, 'TrueSource')}</th><td>Its "Tokens today" column is one figure per token, and the page says those tokens "are read once a day directly from every blockchain the issuer lists." Its PAXG row is labelled "4 networks".</td><td>The page does not describe removing issuer-held tokens.</td><td>"Reserve date + the reporting interval the issuer states + 60 days to publish." PAXG: 29 Jan 2027. XAUT: 28 Feb 2027. Read ${NUMBERS_DIFFER_CHECKED}. The page still lists PAXG reserve date 30 Oct 2026.</td></tr>
<tr><th scope="row">${ext(S.migrationGold, 'The Migration')} (by Concrete)</th><td>Reads each blockchain the issuer lists. "Bridged copies (for example XAUt0) are not counted again."</td><td>"Ounces" is the supply each blockchain reports, less any tokens the issuer reports holding in its own reserve.</td><td>The page does not list a next-report date.</td></tr>
</table></div>
<h3>Supply figures, with the date each was read</h3>
<ul>
${liveLine(live)}
<li><b>${ext(S.truesource, 'TrueSource')}, read ${NUMBERS_DIFFER_CHECKED}:</b> PAXG "Tokens today" 434,512 on-chain, 4 networks, 29 Dec 2026. XAUT "Tokens today" 827,418 on-chain, 1 network, 29 Dec 2026. The page header says "Last updated: 1 December 2026".</li>
<li><b>${ext(S.migrationGold, 'The Migration')}, count as of Dec 29, 2026, 7:06 AM UTC:</b> PAXG Ethereum 428,355.780818 and Solana 4,957.956235 in its ${ext(S.migrationData, 'published data file')}. XAUt on Ethereum is listed as 827,417.63 on-chain, less 77,994.065468 held by the issuer, leaving 749,423.564532. The gold page lists 764.8K XAUt troy ounces across Ethereum and BNB Chain after that issuer-held amount is left out.</li>
</ul>
<h3>Next-report dates</h3>
<p>ReserveWatch starts from the PAXG report's reserve date on file, ${esc(paxgReserve)}. ReserveWatch adds a monthly cadence counted as 30 days and a 45-day publication grace, which gives ${esc(paxgNext)} when computed on ${esc(asOf)}. TrueSource, read ${NUMBERS_DIFFER_CHECKED}, still lists PAXG reserve date 30 Oct 2026 and next report 29 Jan 2027. The two dates now come from different reports, and the published rules also differ: the grace period is 45 days on ReserveWatch and 60 days on TrueSource, and ReserveWatch counts a monthly cadence as 30 days.</p>
<h3>Live Chainlink reserve feeds</h3>
<p>As of ${NUMBERS_DIFFER_CHECKED}, ${ext(S.chainlinkDirectory, "Chainlink's public feed directory")} and the ${ext(S.chainlinkFeeds, 'mainnet feed list')} list price feeds named "PAXG / USD" and "PAXGy / Gold Exchange Rate". They do not list a Proof of Reserve feed for PAXG or XAUT. The same directory lists Proof of Reserve feeds for Kinesis Gold and Kinesis Silver ("KAU Reserves" and "KAG Reserves") and a "Spiro Oil Reserves" feed.</p>
<p class="muted">Other trackers' figures are copied from their public pages on the date shown and can change when those pages update. ReserveWatch has not audited any vault. This is not investment advice.</p>
</section>`;
}
