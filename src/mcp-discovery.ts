// Public MCP discovery documents. PulseMCP reads /.well-known/ai-catalog.json.
// The Official MCP Registry listing is com.thereservewatch/reservewatch.
import { SITE_URL } from './seo.js';

export const MCP_SERVER_VERSION = '1.0.1';
export const MCP_SERVER_NAME = 'com.thereservewatch/reservewatch';

export function mcpServerCard() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: MCP_SERVER_NAME,
    title: 'ReserveWatch',
    description: 'Read-only public ledger readings for tokenized commodity tokens on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together. Not a vault check.',
    version: MCP_SERVER_VERSION,
    websiteUrl: `${SITE_URL}/developers`,
    remotes: [{ type: 'streamable-http', url: `${SITE_URL}/mcp` }],
  };
}

export function mcpDiscoveryDocument() {
  return {
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
    description: 'ReserveWatch MCP server. Keyless, read-only commodity-token readings.',
    websiteUrl: `${SITE_URL}/developers`,
    endpoint: `${SITE_URL}/mcp`,
    transport: 'streamable-http',
    serverCard: `${SITE_URL}/.well-known/mcp/server-card.json`,
  };
}

export function aiCatalogDocument() {
  return {
    specVersion: '1.0',
    host: {
      displayName: 'ReserveWatch',
      identifier: SITE_URL,
      documentationUrl: `${SITE_URL}/developers`,
    },
    entries: [
      {
        identifier: 'urn:air:thereservewatch.com:mcp:reservewatch',
        type: 'application/mcp-server-card+json',
        url: `${SITE_URL}/.well-known/mcp/server-card.json`,
        displayName: 'ReserveWatch',
        description: 'Read-only commodity-token readings on XRPL, Solana, Stellar, and Ethereum. Supplies are never added across ledgers.',
      },
    ],
  };
}
