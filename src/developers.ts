// /developers: the public API and MCP docs. Commodity endpoints always; Vault reserves only when that
// section is enabled (mainnet is indexable, a test network is labeled and noindex).
import { PUBLIC_RECORD_DISCLAIMER } from './content/attestations.js';
import { TOOL_NAMES, VAULT_TOOLS } from './mcp.js';
import type { VaultsNetwork } from './vaults/parse.js';
import { isTestNetwork } from './vaults/read.js';
import type { DailyIndexEntry } from './vaults/snapshots.js';
import { howToCiteVaults } from './vaults/pages.js';
import { VAULTS_DISCLAIMER } from './vaults/tools.js';
import { developersLicenceHtml, NOTICE_PATH } from './vaults/licence.js';

export const DEVELOPERS_PATH = '/developers';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface DevelopersOpts {
  siteUrl: string;
  vaults: VaultsNetwork | null;
  daily: DailyIndexEntry[];
  rateLimitPerMin: number;
}

export function developersPage(o: DevelopersOpts) {
  const u = o.siteUrl;
  const v = o.vaults;
  const test = isTestNetwork(v);
  const vaultToolNames = new Set(VAULT_TOOLS.map(t => t.name));
  const tools = TOOL_NAMES.filter(n => v || !vaultToolNames.has(n));
  const title = v ? 'Commodity token and XRPL vault API and MCP · ReserveWatch' : 'Commodity token API and MCP · ReserveWatch';
  const description = v
    ? 'Free, keyless JSON API, OpenAPI 3.1 and MCP server for commodity token readings and XRPL lending vault reserves. Rate limits, licence, how to cite.'
    : 'Free, keyless JSON API, OpenAPI 3.1 and MCP server for commodity token readings on XRPL, Solana and Stellar. Rate limits, licence, how to cite.';
  const rate = o.rateLimitPerMin > 0
    ? `<p><b>${o.rateLimitPerMin} requests per minute per IP</b>, counted across <code>/api/*</code> and <code>/mcp</code>. Over that, the API answers <code>429</code> with a <code>Retry-After</code> header. Every response carries <code>RateLimit-Limit</code>, <code>RateLimit-Remaining</code> and <code>RateLimit-Reset</code>. Readings refresh every few minutes, so please cache.</p>`
    : '<p>No hard limit is enforced. Fair use: please cache, readings refresh every few minutes.</p>';
  const row = (method: string, path: string, what: string) => `<tr><td><code>${method}</code></td><td><a href="${esc(path.replace(/\{[^}]+\}/g, ''))}">${esc(path)}</a></td><td>${esc(what)}</td></tr>`;
  const mcpConfig = JSON.stringify({ mcpServers: { reservewatch: { type: 'http', url: `${u}/mcp` } } }, null, 2);
  const vaultSection = !v ? '' : `<h2 id="vaults">Vault reserves (XRPL lending vaults)</h2>
${test ? `<p class="notice"><b>Test network.</b> This server reads XRPL ${esc(v)}. Responses carry <code>testNetwork: true</code>. Test assets have no market value and are never shown as mainnet data.</p>` : ''}
<p>Single Asset Vaults (XLS-65) and the Lending Protocol (XLS-66). ${esc(VAULTS_DISCLAIMER)} Every response carries <code>network</code>, <code>testNetwork</code>, <code>ledgerIndex</code>, <code>readingSha256</code>, the methodology version, <code>license</code> (<code>CC-BY-4.0</code>), <code>licenseUrl</code> and <code>notice</code>. <a href="${NOTICE_PATH}">Notice: not advice, not an audit, no reliance</a> (information, not a condition of use).</p>
<div class="table-wrap"><table><thead><tr><th>Method</th><th>Path</th><th>What it returns</th></tr></thead><tbody>
${row('GET', '/api/vaults', 'All vaults, loan brokers, loans, amendment status and recent credit events')}
${row('GET', '/api/vaults/xrpl/{vaultId}', 'One vault with its brokers and loans')}
${row('GET', '/api/vaults/xrpl/broker/{brokerId}', 'One loan broker: cover vs the on-ledger minimum, loans, events')}
${row('GET', '/api/vaults/v1/loans', 'Loans in rwa.xyz-aligned fields; ?broker= and ?status= filters. collateral_asset is always null')}
${row('GET', '/api/vaults/v1/calendar', 'Scheduled payments for the next 90 days, per asset')}
${row('GET', '/api/vaults/v1/snapshots', 'Daily snapshot index with permalinks and SHA-256 hash chain')}
${row('GET', '/vaults/snapshots/{date}.json', 'One immutable daily snapshot file')}
</tbody></table></div>
<pre class="scrollcode">curl -s ${esc(u)}/api/vaults/v1/loans?status=late
curl -s ${esc(u)}/api/vaults/v1/calendar
curl -s ${esc(u)}/api/vaults/v1/snapshots
curl -s ${esc(u)}/vaults/snapshots/YYYY-MM-DD.json | sha256sum</pre>
<p>Method, neutrality policy and field mapping: <a href="/vaults/method">/vaults/method</a>.</p>
${howToCiteVaults(u, o.daily, 'cite-vaults')}`;
  const body = `<div class="legal legal-wide"><h1>ReserveWatch API and MCP</h1>
<p class="cite-summary">A free, read-only JSON API and a keyless MCP server for AI agents, with the same readings as the pages: commodity tokens on XRPL, Solana and Stellar${v ? ', and XRPL lending vault reserves' : ''}. No sign-up and no API key. ${esc(PUBLIC_RECORD_DISCLAIMER)}</p>
<p>OpenAPI 3.1: <a href="/openapi.json">${esc(u)}/openapi.json</a> · MCP: <code>${esc(u)}/mcp</code> · Full text for AI crawlers: <a href="/llms-full.txt">/llms-full.txt</a></p>
<h2 id="commodity">Commodity token readings</h2>
<div class="table-wrap"><table><thead><tr><th>Method</th><th>Path</th><th>What it returns</th></tr></thead><tbody>
${row('GET', '/api/tokens', 'XRPL readings; ?ledger=solana, stellar or all. Volumes are per ledger, never added together')}
${row('GET', '/api/tokens/{id}', 'One token reading')}
${row('GET', '/api/attestations', 'Issuer-published attestation dates and freshness')}
${row('GET', '/api/escrow-readiness', 'XRPL allowTrustLineLocking (XLS-85) per tracked token')}
${row('GET', '/api/commodities', 'Commodity classes and tracked token ids')}
${row('GET', '/api/history/{tokenId}', 'Stored reading changes for one token')}
${row('GET', '/api/news', 'News summaries with source links')}
</tbody></table></div>
<pre class="scrollcode">curl -s ${esc(u)}/api/tokens
curl -s "${esc(u)}/api/tokens?ledger=all"
curl -s ${esc(u)}/api/tokens/solana-paxg</pre>
${vaultSection}
<h2 id="mcp">MCP server for AI agents</h2>
<p>Streamable HTTP, JSON-RPC 2.0, at <code>${esc(u)}/mcp</code>. No key, no login. Every tool is read only: no tool writes, signs, holds funds or moves anything. Each result carries the data, the canonical page URL to cite, and the disclaimer.</p>
<p>Tools: ${tools.map(t => `<code>${esc(t)}</code>`).join(', ')}.</p>
<p>Client config:</p><pre class="scrollcode">${esc(mcpConfig)}</pre>
<p>Raw call:</p><pre class="scrollcode">curl -s ${esc(u)}/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"${v ? 'list_vaults' : 'list_commodity_tokens'}","arguments":{}}}'</pre>
<h2 id="rate-limits">Rate limits</h2>
${rate}
<h2 id="license">Licence</h2>
${developersLicenceHtml(!!v)}
<h2 id="cite">How to cite ReserveWatch</h2>
<p>Name ReserveWatch, the reading date (UTC) and the canonical URL from the page or the tool result, for example: <code>ReserveWatch, 2026-12-01, ${esc(u)}/token/solana-paxg</code>. Weekly token snapshots have fixed URLs at <a href="/snapshots">/snapshots</a>.${v ? ` For Vault reserves we ask that you credit a daily snapshot file with its permalink and SHA-256 (<a href="#cite-vaults">see above</a>); that is a request, not a licence condition.` : ''}</p>
<p class="meter-cap">Corrections and data questions: <a href="/contact">contact</a>.</p></div>`;
  return { title, description, noindex: test, body, path: DEVELOPERS_PATH };
}
