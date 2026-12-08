// Keyless, read-only MCP endpoint (Streamable HTTP, JSON-RPC 2.0).
// Every tool result carries the factual payload, a canonical page URL, and the disclaimer.

import { isTrackedToken, presentAttestation, presentAttestations, PUBLIC_RECORD_DISCLAIMER, ATTESTATION_CHECKED, COVERAGE_RULE, NEXT_REPORT_RULE } from './content/attestations.js';
import { SITE_URL } from './seo.js';
import {
  brokerPayload, calendarPayload, citeSnapshot, loansPayload, NOT_ENABLED, snapshotPayload, snapshotsListPayload, vaultPayload,
  vaultsMeta, VAULTS_DISCLAIMER, CALENDAR_HORIZON_DAYS, type VaultsDataCtx,
} from './vaults/tools.js';
import { CC_BY_URL, LICENSE_SPDX, NOTICE_URL } from './vaults/licence.js';
import { amendmentStatusPayload, noReading, VOTES_DISCLAIMER } from './vaults/votes.js';
import type { AmendmentReading } from './vaults/amendments.js';

export const MCP_PROTOCOL = '2025-06-18';
const SUPPORTED = new Set(['2025-06-18', '2025-03-26']);

export interface JsonRpc {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: unknown;
}

export interface McpToolText {
  type: 'text';
  text: string;
}

export interface McpToolResult {
  content: McpToolText[];
  structuredContent: {
    data: unknown;
    canonicalUrl: string;
    disclaimer: string;
    /** Vault tools only: SPDX licence id, licence URL, and the no-reliance notice URL. */
    license?: string;
    licenseUrl?: string;
    notice?: string;
  };
  isError?: boolean;
}

export interface McpContext {
  listTokens: () => unknown;
  tokenReading: (id: string) => unknown | null;
  escrow: () => Promise<unknown>;
  /** Open Stellar claimable balances. Optional so older callers still type-check. */
  claimableBalances?: (tokenId?: string) => unknown;
  /** Vault reserves data (same source as /api/vaults/v1/*). Optional; absent means the section is not enabled. */
  vaults?: () => VaultsDataCtx;
  /** XRPL lending amendment votes (vote counts and rippled feature state). Absent means counts are Not measured. */
  amendmentStatus?: () => { votes: import('./vaults/votes.js').VotesReading; amendments: AmendmentReading | null };
}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const noArgs = { type: 'object', properties: {}, additionalProperties: false } as const;
const HEX64 = { type: 'string', pattern: '^[0-9A-Fa-f]{64}$' } as const;
const VAULT_NOTE = 'XRPL Vault reserves (XLS-65 / XLS-66). Read only. Returns "section not enabled" when the server has no VAULTS_NETWORK; test-network data is labeled testNetwork: true. Ledger facts, not a safety rating; loans carry no on-ledger collateral.';

export const VAULT_TOOLS = [
  {
    name: 'list_vaults',
    description: `List XRPL lending vaults (Single Asset Vaults) with assets in vault and lent out per asset, plus loan brokers. Amounts in different assets are never added together. ${VAULT_NOTE}`,
    inputSchema: { type: 'object', properties: { asset: { type: 'string', description: 'Optional asset code filter, for example RLUSD or XRP.' } }, additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: 'get_vault',
    description: `One XRPL lending vault by its 64-hex ledger entry id, with its loan brokers and loans (rwa.xyz-aligned fields in loansRwa). ${VAULT_NOTE}`,
    inputSchema: { type: 'object', properties: { vaultId: { ...HEX64, description: 'Vault ledger entry id (64 hex characters).' } }, required: ['vaultId'], additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: 'get_broker',
    description: `One XLS-66 loan broker by its 64-hex ledger entry id: first-loss cover versus the on-ledger minimum, debt, loans and credit events. ${VAULT_NOTE}`,
    inputSchema: { type: 'object', properties: { brokerId: { ...HEX64, description: 'LoanBroker ledger entry id (64 hex characters).' } }, required: ['brokerId'], additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: 'list_loans',
    description: `Loans in rwa.xyz-aligned fields (collateral_asset is always null on XRPL). Optional filters by broker and status. ${VAULT_NOTE}`,
    inputSchema: {
      type: 'object',
      properties: {
        brokerId: { ...HEX64, description: 'Optional LoanBroker id.' },
        status: { type: 'string', enum: ['active', 'late', 'pastgrace', 'impaired', 'defaulted', 'repaid'], description: 'Optional status word slug.' },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: 'get_payment_calendar',
    description: `Scheduled loan payments from NextPaymentDueDate and PaymentInterval, up to ${CALENDAR_HORIZON_DAYS} days ahead. A schedule, not a prediction that payments will be made. ${VAULT_NOTE}`,
    inputSchema: { type: 'object', properties: { horizonDays: { type: 'integer', minimum: 1, maximum: CALENDAR_HORIZON_DAYS, description: `Days ahead, 1 to ${CALENDAR_HORIZON_DAYS}. Default ${CALENDAR_HORIZON_DAYS}.` } }, additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: 'list_vault_snapshots',
    description: `Published daily snapshot files with permalinks, SHA-256 and the previous day's SHA-256 (a hash chain), plus a ready-made citation for the newest one. ${VAULT_NOTE}`,
    inputSchema: noArgs,
    annotations: READ_ONLY,
  },
  {
    name: 'get_vault_snapshot',
    description: `One published daily snapshot (YYYY-MM-DD, UTC) with its permalink, SHA-256 and citation text. ${VAULT_NOTE}`,
    inputSchema: { type: 'object', properties: { date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'UTC date, YYYY-MM-DD.' } }, required: ['date'], additionalProperties: false },
    annotations: READ_ONLY,
  },
];

const TOOLS = [
  {
    name: 'list_commodity_tokens',
    description: 'List tracked commodity tokens and the canonical ReserveWatch page for each. Read only.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_token_reading',
    description: 'Return the cached public reading for one commodity token id, including that ledger\'s marketActivity (7-day volume, method, source, asOf), plus its canonical page URL. Ledger volumes are not added together. Read only. Not a vault audit.',
    inputSchema: {
      type: 'object',
      properties: { tokenId: { type: 'string', description: 'ReserveWatch token id, for example solana-paxg, ethereum-paxg, or meld-gld.' } },
      required: ['tokenId'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_attestation_freshness',
    description: "Issuer report facts for one token or the full registry: reserve date (as of), report signed date, engagement type as the report states it, independent firm, source PDF URL and SHA-256, issuer-stated cadence, next report expected by, and whether the report's count for that network covers today's on-chain supply (never summed across networks). Read only. ReserveWatch has not audited any vault.",
    inputSchema: {
      type: 'object',
      properties: { tokenId: { type: 'string', description: 'Optional token id. Omit for every tracked token.' } },
      additionalProperties: false,
    },
  },
  {
    name: 'get_xrpl_escrow_readiness',
    description: 'allowTrustLineLocking (XLS-85) for tracked XRPL commodity tokens, plus RLUSD as a reference settlement asset, not a commodity token. XRP Ledger only. Stellar claimable balances are a separate tool. Read only.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_stellar_claimable_balances',
    description: 'Open Stellar claimable balances for tracked classic assets: count and amount held. Claimable balances are Stellar\'s built-in way to lock tokens for a named recipient, optionally with time conditions. Not XRPL trust-line locking and not a vault check. Read only.',
    inputSchema: {
      type: 'object',
      properties: { tokenId: { type: 'string', description: 'Optional Stellar token id. Omit for every tracked Stellar asset.' } },
      additionalProperties: false,
    },
  },
  {
    name: 'get_amendment_status',
    description: 'XRPL lending amendments SingleAssetVault (XLS-65), LendingProtocol and LendingProtocolV1_1 (XLS-66): validator yes votes against the votes needed (more than 80% of validators heard, which is 29 of 35), whether a majority is held on the ledger, whether the amendment is enabled, and a dated history of gaining and losing a majority with mainnet ledger numbers. Counts are Not measured when the server has no live reading. Read only. The amendments are not enabled and no activation date exists. XRPL lending loans carry no on-ledger collateral. Not advice.',
    inputSchema: noArgs,
  },
].map(tool => ({ ...tool, annotations: READ_ONLY }));
const ALL_TOOLS = [...TOOLS, ...VAULT_TOOLS];
export const TOOL_NAMES = ALL_TOOLS.map(t => t.name);

function toolResult(data: unknown, canonicalUrl: string, isError = false, disclaimer: string = PUBLIC_RECORD_DISCLAIMER): McpToolResult {
  const text = `${JSON.stringify(data)}\n\nCanonical URL: ${canonicalUrl}\n${disclaimer}`;
  return {
    content: [{ type: 'text', text }],
    structuredContent: { data, canonicalUrl, disclaimer },
    ...(isError ? { isError: true } : {}),
  };
}

/** Vault tool result: same shape, plus the CC BY 4.0 licence and the no-reliance notice link. */
function vaultResult(data: unknown, canonicalUrl: string, isError = false): McpToolResult {
  const base = toolResult(data, canonicalUrl, isError, VAULTS_DISCLAIMER);
  base.content[0].text += `\nLicence: CC BY 4.0 (${CC_BY_URL}). Notice, not advice, no reliance: ${NOTICE_URL}`;
  base.structuredContent = { ...base.structuredContent, license: LICENSE_SPDX, licenseUrl: CC_BY_URL, notice: NOTICE_URL };
  return base;
}

function rpcResult(id: JsonRpc['id'], result: unknown) {
  return { jsonrpc: '2.0' as const, id: id ?? null, result };
}

function rpcError(id: JsonRpc['id'], code: number, message: string) {
  return { jsonrpc: '2.0' as const, id: id ?? null, error: { code, message } };
}

function argsOf(params: unknown): Record<string, unknown> {
  if (!params || typeof params !== 'object') return {};
  const record = params as { arguments?: unknown; name?: unknown };
  if (record.arguments && typeof record.arguments === 'object') return record.arguments as Record<string, unknown>;
  return {};
}

function callVaultTool(name: string, args: Record<string, unknown>, ctx: McpContext): McpToolResult {
  const home = `${SITE_URL}/vaults`;
  const c = ctx.vaults?.();
  if (!c || !c.network) {
    return toolResult({ status: NOT_ENABLED, message: 'Vault reserves are not enabled on this server yet. Nothing is read or shown until the XRPL lending amendments are live on the configured network.' }, home, true, VAULTS_DISCLAIMER);
  }
  const ok = (data: unknown, url: string) => vaultResult(data, url);
  const bad = (data: unknown, url = home) => vaultResult({ ...vaultsMeta(c), ...(data as object) }, url, true);
  const str = (k: string) => (typeof args[k] === 'string' ? (args[k] as string).trim() : '');
  if (name === 'list_vaults') {
    const asset = str('asset').toUpperCase();
    const vaults = (c.snap?.vaults ?? []).filter(v => !asset || v.asset.code.toUpperCase() === asset);
    return ok({
      ...vaultsMeta(c),
      vaults: vaults.map(v => ({ ...v, url: `${SITE_URL}/vaults/xrpl/${v.id}` })),
      brokers: (c.snap?.brokers ?? []).filter(b => vaults.some(v => v.id === b.vaultId)).map(b => ({ ...b, url: `${SITE_URL}/vaults/xrpl/broker/${b.id}` })),
    }, home);
  }
  if (name === 'get_vault') {
    const id = str('vaultId');
    const data = vaultPayload(c, id);
    return data ? ok(data, `${SITE_URL}/vaults/xrpl/${data.vault.id}`) : bad({ error: 'Unknown vault id.', vaultId: id });
  }
  if (name === 'get_broker') {
    const id = str('brokerId');
    const data = brokerPayload(c, id);
    return data ? ok(data, `${SITE_URL}/vaults/xrpl/broker/${data.broker.id}`) : bad({ error: 'Unknown loan broker id.', brokerId: id });
  }
  if (name === 'list_loans') {
    const broker = str('brokerId');
    return ok(loansPayload(c, broker || null, str('status') || null), broker ? `${SITE_URL}/vaults/xrpl/broker/${broker.toUpperCase()}` : home);
  }
  if (name === 'get_payment_calendar') {
    const h = typeof args.horizonDays === 'number' ? args.horizonDays : CALENDAR_HORIZON_DAYS;
    return ok(calendarPayload(c, h), `${home}#calendar`);
  }
  if (name === 'list_vault_snapshots') {
    const data = snapshotsListPayload(c, SITE_URL);
    const newest = c.daily.at(-1);
    return ok({ ...data, citeNewest: newest ? citeSnapshot(SITE_URL, newest) : null }, `${home}/snapshots`);
  }
  if (name === 'get_vault_snapshot') {
    const date = str('date');
    const data = snapshotPayload(c, SITE_URL, date);
    return data ? ok({ ...data, cite: citeSnapshot(SITE_URL, data) }, data.url) : bad({ error: 'No published snapshot for that date.', date }, `${home}/snapshots`);
  }
  return bad({ error: 'Unknown tool.', name });
}

async function callTool(name: string, args: Record<string, unknown>, ctx: McpContext): Promise<McpToolResult> {
  if (VAULT_TOOLS.some(t => t.name === name)) return callVaultTool(name, args, ctx);
  if (name === 'list_commodity_tokens') {
    return toolResult(ctx.listTokens(), `${SITE_URL}/`);
  }
  if (name === 'get_token_reading') {
    const tokenId = typeof args.tokenId === 'string' ? args.tokenId : '';
    if (!tokenId || !isTrackedToken(tokenId)) {
      return toolResult({ error: 'Unknown token id.', tokenId }, `${SITE_URL}/`, true);
    }
    const reading = ctx.tokenReading(tokenId);
    return toolResult(
      reading ?? { tokenId, reading: 'not loaded' },
      `${SITE_URL}/token/${tokenId}`,
    );
  }
  if (name === 'get_attestation_freshness') {
    const tokenId = typeof args.tokenId === 'string' ? args.tokenId : '';
    if (tokenId && !isTrackedToken(tokenId)) {
      return toolResult({ error: 'Unknown token id.', tokenId }, `${SITE_URL}/attestations`, true);
    }
    const data = tokenId
      ? presentAttestation(tokenId)
      : { registryCheckedDate: ATTESTATION_CHECKED, checkedDate: ATTESTATION_CHECKED, nextReportRule: NEXT_REPORT_RULE, coverageRule: COVERAGE_RULE, entries: presentAttestations() };
    const url = tokenId ? `${SITE_URL}/token/${tokenId}` : `${SITE_URL}/attestations`;
    return toolResult(data, url);
  }
  if (name === 'get_amendment_status') {
    const live = ctx.amendmentStatus?.();
    const data = amendmentStatusPayload(live?.votes ?? noReading(), live?.amendments ?? null);
    return toolResult(data, `${SITE_URL}/vaults#votes`, false, VOTES_DISCLAIMER);
  }
  if (name === 'get_xrpl_escrow_readiness') {
    return toolResult(await ctx.escrow(), `${SITE_URL}/#token-escrow`);
  }
  if (name === 'get_stellar_claimable_balances') {
    const tokenId = typeof args.tokenId === 'string' ? args.tokenId : '';
    const data = ctx.claimableBalances ? ctx.claimableBalances(tokenId || undefined) : { label: 'Not measured' };
    const url = tokenId ? `${SITE_URL}/token/${tokenId}` : `${SITE_URL}/ledger/stellar`;
    return toolResult(data, url);
  }
  return toolResult({ error: 'Unknown tool.', name }, `${SITE_URL}/`, true);
}

export async function handleMcpMessage(message: JsonRpc, ctx: McpContext): Promise<{ status: number; body: unknown | null }> {
  if (!message || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return { status: 400, body: rpcError(message?.id ?? null, -32600, 'Invalid Request') };
  }
  const { method } = message;
  const notification = message.id === undefined;
  if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return { status: 202, body: null };
  }
  if (method === 'initialize') {
    const requested = (message.params as { protocolVersion?: string } | undefined)?.protocolVersion;
    const protocolVersion = requested && SUPPORTED.has(requested) ? requested : MCP_PROTOCOL;
    return {
      status: 200,
      body: rpcResult(message.id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'ReserveWatch', version: '1.0.0' },
        instructions: `Read-only public ledger readings: commodity tokens on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together. XRPL lending Vault reserves are included when that section is on. No keys, no writes, no signing. Cite results with the canonicalUrl each tool returns. ${PUBLIC_RECORD_DISCLAIMER}`,
      }),
    };
  }
  if (method === 'ping') return { status: 200, body: rpcResult(message.id, {}) };
  if (method === 'tools/list') return { status: 200, body: rpcResult(message.id, { tools: ALL_TOOLS }) };
  if (method === 'tools/call') {
    const params = message.params as { name?: unknown } | undefined;
    const name = typeof params?.name === 'string' ? params.name : '';
    if (!name) return { status: 200, body: rpcError(message.id, -32602, 'Invalid params') };
    const known = ALL_TOOLS.some(tool => tool.name === name);
    if (!known) return { status: 200, body: rpcError(message.id, -32602, 'Unknown tool') };
    const result = await callTool(name, argsOf(message.params), ctx);
    return { status: 200, body: rpcResult(message.id, result) };
  }
  if (notification) return { status: 202, body: null };
  return { status: 200, body: rpcError(message.id, -32601, 'Method not found') };
}

export function wantsEventStream(accept: string | undefined): boolean {
  const header = accept || '';
  return header.includes('text/event-stream') && !header.includes('application/json');
}
