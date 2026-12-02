// Keyless MCP server for Glama and other local clients. Speaks newline-delimited JSON-RPC on
// stdin/stdout. It does not open a ledger connection, read secrets, or start the website.
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { commodityMeta, TOKENS } from './config/tokens.js';
import { ETH_TOKENS } from './ledgers/ethereum.js';
import { CHAIN_TOKENS } from './ledgers/registry.js';
import { handleMcpMessage, type JsonRpc, type McpContext } from './mcp.js';
import { SITE_URL } from './seo.js';

/** Catalog only. Live supply, flags, and balances stay "Not measured" until a ledger is read. */
export function catalogContext(): McpContext {
  return {
    listTokens: () => ({
      tokens: [
        ...TOKENS.map(token => ({
          id: token.id, name: token.name, ledger: 'xrpl', commodity: commodityMeta(token.metal).name,
          url: `${SITE_URL}/token/${token.id}`,
        })),
        ...CHAIN_TOKENS.map(token => ({
          id: token.id, name: token.name, ledger: token.ledger, commodity: 'gold',
          url: `${SITE_URL}/token/${token.id}`,
        })),
        ...ETH_TOKENS.map(token => ({
          id: token.id, name: token.name, ledger: token.ledger, commodity: 'gold',
          url: `${SITE_URL}/token/${token.id}`,
        })),
      ],
    }),
    tokenReading: () => null,
    escrow: async () => ({ label: 'Not measured' }),
    claimableBalances: (tokenId?: string) => {
      if (!tokenId) return { label: 'Not measured' };
      const token = CHAIN_TOKENS.find(item => item.id === tokenId);
      if (!token || token.ledger !== 'stellar') return { error: 'Unknown token id.', tokenId };
      return { label: 'Not measured', tokenId };
    },
  };
}

/** One JSON-RPC line in, one JSON line out. Notifications and blank lines produce no output. */
export async function respondLine(line: string, ctx: McpContext = catalogContext()): Promise<string | null> {
  const trimmed = line.trim();
  if (!trimmed) return null;
  let message: JsonRpc;
  try { message = JSON.parse(trimmed) as JsonRpc; }
  catch { return JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  const handled = await handleMcpMessage(message, ctx);
  if (handled.body == null) return null;
  return JSON.stringify(handled.body);
}

async function main(): Promise<void> {
  const ctx = catalogContext();
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    const out = await respondLine(line, ctx);
    if (out) process.stdout.write(out + '\n');
  }
}

const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    console.error('[mcp]', (err as Error).message);
    process.exit(1);
  });
}
