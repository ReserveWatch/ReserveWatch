// /developers: the public API and MCP docs. Commodity endpoints always; Vault reserves are documented
// in every mode (live when the section is on, "available at activation" when it is off). Mainnet and
// unset modes are indexable; a test network is labeled and noindex.
import { PUBLIC_RECORD_DISCLAIMER } from './content/attestations.js';
import { TOOL_NAMES, VAULT_TOOLS } from './mcp.js';
import type { VaultsNetwork } from './vaults/parse.js';
import { isTestNetwork } from './vaults/read.js';
import type { DailyIndexEntry } from './vaults/snapshots.js';
import { howToCiteVaults } from './vaults/pages.js';
import { VAULTS_DISCLAIMER } from './vaults/tools.js';
import { developersLicenceHtml, NOTICE_PATH } from './vaults/licence.js';
import { howToVerifySnapshotsHtml, SNAPSHOT_KEY_PATH } from './signing.js';

export const DEVELOPERS_PATH = '/developers';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface DevelopersOpts {
  siteUrl: string;
  vaults: VaultsNetwork | null;
  daily: DailyIndexEntry[];
  rateLimitPerMin: number;
}

const VAULT_TOOL_NAMES = VAULT_TOOLS.map(t => t.name);
const COMMODITY_TOOL_NAMES = TOOL_NAMES.filter(n => !VAULT_TOOL_NAMES.includes(n));

export function developersPage(o: DevelopersOpts) {
  const u = o.siteUrl;
  const v = o.vaults;
  const test = isTestNetwork(v);
  const live = !!v;
  const title = v ? 'Commodity token and XRPL vault API and MCP · ReserveWatch' : 'Commodity token API and MCP · ReserveWatch';
  const description = v
    ? 'Keyless JSON API and MCP for commodity tokens on XRPL, Solana, Stellar, and Ethereum, plus XRPL vaults. Supplies are never added across ledgers.'
    : 'Free keyless JSON API and MCP for commodity tokens on XRPL, Solana, Stellar, and Ethereum. Supplies stay per ledger and are never added together.';
  const rate = o.rateLimitPerMin > 0
    ? `<p><b>${o.rateLimitPerMin} requests per minute per IP</b>, counted across <code>/api/*</code> and <code>/mcp</code>. Over that, the API answers <code>429</code> with a <code>Retry-After</code> header. Every response carries <code>RateLimit-Limit</code>, <code>RateLimit-Remaining</code> and <code>RateLimit-Reset</code>. Readings refresh every few minutes, so please cache.</p>`
    : '<p>No hard limit is enforced. Fair use: please cache, readings refresh every few minutes.</p>';
  const row = (method: string, path: string, what: string, href?: string | null) => {
    const pathHtml = href
      ? `<a href="${esc(href)}">${esc(path)}</a>`
      : href === null
        ? `<code>${esc(path)}</code>`
        : `<a href="${esc(path.replace(/\{[^}]+\}/g, ''))}">${esc(path)}</a>`;
    return `<tr><td><code>${method}</code></td><td>${pathHtml}</td><td>${esc(what)}</td></tr>`;
  };
  const mcpConfig = JSON.stringify({ mcpServers: { reservewatch: { type: 'http', url: `${u}/mcp` } } }, null, 2);
  const vaultToolList = VAULT_TOOL_NAMES.map(t => `<code>${esc(t)}</code>`).join(', ');
  const vaultRows = [
    row('GET', '/api/vaults', 'All vaults, loan brokers, loans, amendment status and recent credit events', live ? '/api/vaults' : null),
    row('GET', '/api/vaults/xrpl/{vaultId}', 'One vault with its brokers and loans (kind, phase, private / permissioned-domain flag, dates)', live ? null : null),
    row('GET', '/api/vaults/xrpl/broker/{brokerId}', 'One loan broker: cover vs the on-ledger minimum, loans, events', null),
    row('GET', '/api/vaults/v1/loans', 'Loans in rwa.xyz-aligned fields; ?broker= and ?status= filters. collateral_asset is always null', live ? '/api/vaults/v1/loans' : null),
    row('GET', '/api/vaults/v1/calendar', 'Scheduled payments for the next 90 days, per asset', live ? '/api/vaults/v1/calendar' : null),
    row('GET', '/api/vaults/v1/snapshots', 'Daily snapshot index with permalinks, SHA-256 hash chain and signature URLs when present', live ? '/api/vaults/v1/snapshots' : null),
    row('GET', '/vaults/snapshots/{date}.json', 'One immutable daily snapshot file', live ? null : null),
    row('GET', '/vaults/snapshots/{date}.json.sig', 'Detached Ed25519 signature of that file, when signed', live ? null : null),
  ].join('\n');
  const vaultLive = `<h2 id="vaults">Vault reserves (XRPL lending vaults)</h2>
${test ? `<p class="notice"><b>Test network.</b> This server reads XRPL ${esc(v)}. Responses carry <code>testNetwork: true</code>. Test assets have no market value and are never shown as mainnet data.</p>` : ''}
<p>Single Asset Vaults (XLS-65) and the Lending Protocol (XLS-66). ${esc(VAULTS_DISCLAIMER)} Every response carries <code>network</code>, <code>testNetwork</code>, <code>ledgerIndex</code>, <code>readingSha256</code>, the methodology version, <code>license</code> (<code>CC-BY-4.0</code>), <code>licenseUrl</code> and <code>notice</code>. Vault objects include <code>kind</code>, <code>phase</code>, <code>private</code> (deposits gated by a permissioned domain), <code>subscriptionDate</code> and <code>redemptionDate</code>. <a href="${NOTICE_PATH}">Notice: not advice, not an audit, no reliance</a> (information, not a condition of use).</p>
<div class="table-wrap"><table><thead><tr><th>Method</th><th>Path</th><th>What it returns</th></tr></thead><tbody>
${vaultRows}
</tbody></table></div>
<pre class="scrollcode">curl -s ${esc(u)}/api/vaults/v1/loans?status=late
curl -s ${esc(u)}/api/vaults/v1/calendar
curl -s ${esc(u)}/api/vaults/v1/snapshots
curl -s ${esc(u)}/vaults/snapshots/YYYY-MM-DD.json | sha256sum</pre>
<p>Method, neutrality policy and field mapping: <a href="/vaults/method">/vaults/method</a>. XRPL loans carry no on-ledger collateral: <a href="/learn/xrpl-lending-loans-collateral">explainer</a>.</p>
${howToCiteVaults(u, o.daily, 'cite-vaults')}`;
  const vaultPending = `<h2 id="vaults">Vault reserves (available at activation)</h2>
<p>When the XRPL Single Asset Vault and Lending Protocol amendments are enabled on mainnet, the endpoints below and the vault MCP tools will return live readings, licensed <code>CC-BY-4.0</code>. Until then the HTTP paths answer <code>404</code> and each vault MCP tool answers <code>section not enabled</code>. Current amendment status: <a href="/vaults">/vaults</a>. ${esc(VAULTS_DISCLAIMER)}</p>
<div class="table-wrap"><table><thead><tr><th>Method</th><th>Path</th><th>What it returns</th></tr></thead><tbody>
${vaultRows}
</tbody></table></div>
<p>MCP tools available at activation: ${vaultToolList}. Loan field <code>collateral_asset</code> will always be <code>null</code>. See the <a href="/learn/xrpl-lending-loans-collateral">explainer on XRPL lending loans and collateral</a>.</p>`;
  const body = `<div class="legal legal-wide doc"><h1>ReserveWatch API and MCP</h1>
<p class="cite-summary">A free, read-only JSON API and a keyless MCP server for AI agents, with the same readings as the pages: commodity tokens on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together${live ? '. XRPL lending vault reserves are included' : '. XRPL lending vault reserves are included once those amendments are active'}. No sign-up and no API key. ${esc(PUBLIC_RECORD_DISCLAIMER)}</p>
<p>OpenAPI 3.1: <a href="/openapi.json">${esc(u)}/openapi.json</a> · MCP: <code>${esc(u)}/mcp</code> · Snapshot signing key: <a href="${SNAPSHOT_KEY_PATH}">${esc(u)}${SNAPSHOT_KEY_PATH}</a> · Full text for AI crawlers: <a href="/llms-full.txt">/llms-full.txt</a></p>
<h2 id="commodity">Commodity token readings</h2>
<div class="table-wrap"><table><thead><tr><th>Method</th><th>Path</th><th>What it returns</th></tr></thead><tbody>
${row('GET', '/api/tokens', 'XRPL readings; ?ledger=solana, stellar, ethereum, kinesis or all. Volumes are per ledger, never added together. A missing reading is Not measured.', '/api/tokens')}
${row('GET', '/api/tokens/{id}', 'One token reading. A known id is not 404 before the reading loads; a missing figure is Not measured.', '/api/tokens/solana-paxg')}
${row('GET', '/api/attestations', 'Issuer report registry: reserve date, signed date, engagement, firm, PDF SHA-256, next report expected by, report coverage per network', '/api/attestations')}
${row('GET', '/api/genius-act', 'GENIUS Act v1 baseline matrix for eight U.S. issuers. PDF figures only. On-chain supply is Not measured.', '/api/genius-act')}
${row('GET', '/api/genius-act/{issuerId}', 'One GENIUS Act issuer row, keyed by legal entity and contract', '/api/genius-act/usdc')}
${row('GET', '/api/corrections', 'Dated corrections log', '/api/corrections')}
${row('GET', '/api/escrow-readiness', 'XRPL allowTrustLineLocking (XLS-85) per tracked token', '/api/escrow-readiness')}
${row('GET', '/api/commodities', 'Commodity classes and tracked token ids', '/api/commodities')}
${row('GET', '/api/history/{tokenId}', 'Stored reading changes for one token', '/api/history/solana-paxg')}
${row('GET', '/api/daily-history', 'Daily supply history per ledger and token, with 24h, 7d, and 30d deltas. Missing windows are Not measured. Supplies are never added across ledgers', '/api/daily-history')}
${row('GET', '/api/daily-history/{tokenId}', 'Daily supply history and deltas for one token on its own ledger', '/api/daily-history/solana-paxg')}
${row('GET', '/api/news', 'News summaries with source links', '/api/news')}
${row('GET', '/api/amendments', 'XRPL lending amendments: validator yes votes against the votes needed, plus dated majority history', '/api/amendments')}
${row('GET', '/api/amendments/history.csv', 'Majority gained and lost history as CSV (also history.json)', '/api/amendments/history.csv')}
${row('GET', '/api/amendments/daily-votes', 'Recorded daily yes-vote counts. Missing days are omitted. Nothing is backfilled', '/api/amendments/daily-votes')}
${row('GET', '/api/amendments/votes.csv', 'Recorded daily yes-vote counts as CSV', '/api/amendments/votes.csv')}
${row('GET', '/api/amendments/validators', 'Per-validator votes from the public XRPScan registry. Unavailable if that source fails', '/api/amendments/validators')}
${row('GET', '/snapshots/{week}.json', 'One frozen weekly commodity-token snapshot (canonical JSON)', '/snapshots')}
${row('GET', '/snapshots/{week}.json.sig', 'Detached Ed25519 signature of that file, when signed', null)}
</tbody></table></div>
<pre class="scrollcode">curl -s ${esc(u)}/api/tokens
curl -s "${esc(u)}/api/tokens?ledger=all"
curl -s ${esc(u)}/api/tokens/solana-paxg
curl -s ${esc(u)}/api/history/solana-paxg
curl -s ${esc(u)}/api/daily-history/solana-paxg</pre>
${live ? vaultLive : vaultPending}
<h2 id="mcp">MCP server for AI agents</h2>
<p>Streamable HTTP, JSON-RPC 2.0, at <code>${esc(u)}/mcp</code>. No key, no login. Every tool is read only: no tool writes, signs, holds funds or moves anything. Each result carries the data, the canonical page URL to cite, and the disclaimer. The server lists all ${TOOL_NAMES.length} tools in every mode.</p>
<p><a href="https://glama.ai/mcp/connectors/com.thereservewatch/reserve-watch"><img src="https://glama.ai/mcp/connectors/com.thereservewatch/reserve-watch/badges/score.svg" alt="ReserveWatch MCP connector – tool definition quality and endpoint health on Glama"></a> <a href="https://glama.ai/mcp/connectors/com.thereservewatch/reserve-watch">ReserveWatch on Glama</a></p>
<p>Commodity tools: ${COMMODITY_TOOL_NAMES.map(t => `<code>${esc(t)}</code>`).join(', ')}.</p>
<p>Vault tools${live ? '' : ' (available at activation; each call returns <code>section not enabled</code> until then)'}: ${vaultToolList}.</p>
<p>Client config:</p><pre class="scrollcode">${esc(mcpConfig)}</pre>
<p>Raw call:</p><pre class="scrollcode">curl -s ${esc(u)}/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"${live ? 'list_vaults' : 'list_commodity_tokens'}","arguments":{}}}'</pre>
<h2 id="rate-limits">Rate limits</h2>
${rate}
${howToVerifySnapshotsHtml(u)}
<h2 id="license">Licence</h2>
${developersLicenceHtml(live)}
<h2 id="cite">How to cite ReserveWatch</h2>
<p>Name ReserveWatch, the reading date (UTC) and the canonical URL from the page or the tool result, for example: <code>ReserveWatch, 2026-12-01, ${esc(u)}/token/solana-paxg</code>. Weekly commodity-token snapshots have fixed URLs at <a href="/snapshots">/snapshots</a>, and a signed JSON form at <code>/snapshots/YYYY-MM-DD.json</code>. Each file lists XRPL, and Solana and Stellar when that week included them. Supplies are not added across ledgers.${live ? ` For Vault reserves we ask that you credit a daily snapshot file with its permalink and SHA-256 (<a href="#cite-vaults">see above</a>); that is a request, not a licence condition.` : ''}</p>
<p class="meter-cap">Corrections and data questions: <a href="/contact">contact</a>.</p></div>`;
  return { title, description, noindex: test, body, path: DEVELOPERS_PATH };
}
