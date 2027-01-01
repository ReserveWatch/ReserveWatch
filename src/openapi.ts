// OpenAPI 3.1 description of the public read-only ReserveWatch endpoints.
import { PUBLIC_RECORD_DISCLAIMER } from './content/attestations.js';

const nullableString = { type: ['string', 'null'] };
/** One /api/attestations entry. Facts only; no grade or score field exists. */
const ATTESTATION_ENTRY = {
  type: 'object',
  additionalProperties: true,
  properties: {
    tokenId: { type: 'string' },
    issuer: { type: 'string' },
    network: { type: 'string', description: 'Network of this tracked token, as named in reports.' },
    reserveDate: { ...nullableString, description: 'Reserve "as of" date, YYYY-MM-DD.' },
    reserveAsOfText: nullableString,
    reportSignedDate: { ...nullableString, description: 'Date the firm signed or issued the report.' },
    engagementType: { ...nullableString, description: 'Engagement type exactly as the report states it.' },
    engagementStandard: nullableString,
    independentFirm: nullableString,
    reportPageUrl: nullableString,
    sourcePdfUrl: nullableString,
    sourcePdfSha256: { ...nullableString, description: 'SHA-256 of the PDF bytes on the registry-checked date.' },
    cadenceDays: { type: ['integer', 'null'], description: "Issuer's own stated cadence. Null when none is stated." },
    cadenceStatement: nullableString,
    cadenceSourceUrl: nullableString,
    networkCounts: { type: ['array', 'null'], items: { type: 'object', properties: { network: { type: 'string' }, tokens: { type: 'number' }, basis: { type: 'string' } } } },
    reportStatedTotal: { ...nullableString, description: "The report's own all-network figure, quoted. Not computed by ReserveWatch." },
    metalStated: nullableString,
    barLookupUrl: nullableString,
    livePorFeed: { type: 'boolean' },
    registryCheckedDate: { type: 'string' },
    status: { type: 'string', enum: ['WITHIN_STATED_CADENCE', 'OVERDUE_PER_STATED_CADENCE', 'NO_STATED_CADENCE', 'UNPUBLISHED'] },
    label: { type: 'string' },
    ageDays: { type: ['integer', 'null'] },
    nextReportExpectedBy: nullableString,
    overduePerStatedCadence: { type: ['boolean', 'null'] },
    coverage: {
      type: 'object',
      properties: {
        network: { type: 'string' },
        status: { type: 'string', enum: ['MEASURED', 'NOT_MEASURED'] },
        reportTokens: { type: ['number', 'null'] },
        reportTokensBasis: nullableString,
        reportReserveDate: nullableString,
        supplyToday: { type: ['number', 'null'] },
        supplyAsOf: nullableString,
        reportCoversPct: { type: ['number', 'null'], description: 'reportTokens / supplyToday x 100. Not a grade and not a solvency finding.' },
        label: { type: 'string' },
      },
    },
    reportDate: { ...nullableString, deprecated: true, description: 'Alias of reserveDate.' },
    accountingFirm: { ...nullableString, deprecated: true, description: 'Alias of independentFirm.' },
    officialReportUrl: { ...nullableString, deprecated: true, description: 'Alias of reportPageUrl.' },
    checkedDate: { type: 'string', deprecated: true, description: 'Alias of registryCheckedDate.' },
  },
};
import { SITE_URL } from './seo.js';
import type { VaultsNetwork } from './vaults/parse.js';
import { VAULTS_DISCLAIMER, CALENDAR_HORIZON_DAYS } from './vaults/tools.js';
import { RATE_LIMIT_PER_MIN } from './ratelimit.js';

const json = (schema: object, description: string) => ({
  description,
  content: { 'application/json': { schema } },
});

const err = (description: string) => json({ type: 'object', properties: { error: { type: 'string' } } }, description);
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const HEX64 = { type: 'string', pattern: '^[0-9A-Fa-f]{64}$' };

export interface OpenApiOptions {
  /** VAULTS_NETWORK. Vault paths are always described; they document 404 until the section is enabled. */
  vaults?: VaultsNetwork | null;
}

const RATE = RATE_LIMIT_PER_MIN > 0
  ? `Free, no API key. Fair use: ${RATE_LIMIT_PER_MIN} requests per minute per IP across /api/* and /mcp; over that the API answers 429 with Retry-After. RateLimit-Limit, RateLimit-Remaining and RateLimit-Reset headers are sent on every response. Please cache: readings refresh every few minutes.`
  : 'Free, no API key. Fair use: please cache; readings refresh every few minutes.';

function vaultPaths(network: VaultsNetwork | null): Record<string, unknown> {
  const pending = !network;
  const test = !!network && network !== 'mainnet';
  const tag = ['Vault reserves'];
  const pendingNote = ' These paths return 404 until the XRPL lending amendments are enabled and VAULTS_NETWORK is set; see /vaults for amendment status.';
  const note = pending ? pendingNote : (test ? ` This server reads XRPL ${network}: test-network data, labeled testNetwork: true, with no market value.` : '');
  const meta = (extra: Record<string, unknown>, description: string) => json({ allOf: [ref('VaultsMeta'), { type: 'object', additionalProperties: true, properties: extra }] }, description);
  return {
    '/api/vaults': {
      get: {
        operationId: 'listVaultReserves', tags: tag, summary: 'All XRPL lending vault readings',
        description: `Vaults (XLS-65), loan brokers and loans (XLS-66), amendment status and recent credit events.${note} ${VAULTS_DISCLAIMER}`,
        responses: { '200': meta({ amendments: { type: 'array', items: { type: 'object', additionalProperties: true } }, vaults: { type: 'array', items: ref('Vault') }, brokers: { type: 'array', items: { type: 'object', additionalProperties: true } }, loans: { type: 'array', items: { type: 'object', additionalProperties: true } }, events: { type: 'array', items: { type: 'object', additionalProperties: true } } }, 'Current reading.'), ...(pending ? { '404': err('Vault reserves are not enabled on this server yet.') } : {}) },
      },
    },
    '/api/vaults/xrpl/{vaultId}': {
      get: {
        operationId: 'getVault', tags: tag, summary: 'One vault with its brokers and loans',
        parameters: [{ name: 'vaultId', in: 'path', required: true, schema: HEX64 }],
        responses: { '200': meta({ vault: ref('Vault'), brokers: { type: 'array', items: { type: 'object', additionalProperties: true } }, loans: { type: 'array', items: { type: 'object', additionalProperties: true } }, loansRwa: { type: 'array', items: ref('RwaLoan') } }, 'One vault.'), '404': err(pending ? 'Vault reserves are not enabled, or unknown vault id.' : 'Unknown vault id.') },
      },
    },
    '/api/vaults/xrpl/broker/{brokerId}': {
      get: {
        operationId: 'getLoanBroker', tags: tag, summary: 'One loan broker with cover, loans and events',
        parameters: [{ name: 'brokerId', in: 'path', required: true, schema: HEX64 }],
        responses: { '200': meta({ broker: { type: 'object', additionalProperties: true }, loans: { type: 'array', items: { type: 'object', additionalProperties: true } }, loansRwa: { type: 'array', items: ref('RwaLoan') }, events: { type: 'array', items: { type: 'object', additionalProperties: true } } }, 'One loan broker.'), '404': err('Unknown broker id.') },
      },
    },
    '/api/vaults/v1/loans': {
      get: {
        operationId: 'listLoans', tags: tag, summary: 'Loans in rwa.xyz-aligned fields',
        description: `Field names follow the rwa.xyz loan schema. Fields XLS-66 does not carry are null, never 0. collateral_asset is always null: XRPL loans carry no on-ledger collateral.${note}`,
        parameters: [
          { name: 'broker', in: 'query', required: false, schema: HEX64, description: 'Only loans of this LoanBroker.' },
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['active', 'late', 'pastgrace', 'impaired', 'defaulted', 'repaid'] } },
        ],
        responses: { '200': meta({ schema: { type: 'string' }, loans: { type: 'array', items: ref('RwaLoan') } }, 'Loans.'), ...(pending ? { '404': err('Vault reserves are not enabled on this server yet.') } : {}) },
      },
    },
    '/api/vaults/v1/calendar': {
      get: {
        operationId: 'paymentCalendar', tags: tag, summary: `Scheduled loan payments, next ${CALENDAR_HORIZON_DAYS} days`,
        description: 'From NextPaymentDueDate + PaymentInterval × n while payments remain. A schedule, not a prediction that payments will be made. Buckets are per asset; different assets are never added together.',
        responses: { '200': meta({ generatedAt: { type: 'string' }, horizonDays: { type: 'integer' }, note: { type: 'string' }, buckets: { type: 'array', items: { type: 'object', additionalProperties: true } }, payments: { type: 'array', items: { type: 'object', additionalProperties: true } } }, 'Payment calendar.'), ...(pending ? { '404': err('Vault reserves are not enabled on this server yet.') } : {}) },
      },
    },
    '/api/vaults/v1/snapshots': {
      get: {
        operationId: 'listVaultSnapshots', tags: tag, summary: 'Index of daily hashed snapshots',
        description: 'Each entry has the permalink, the SHA-256 of the exact bytes served, and the previous day\'s SHA-256 (a hash chain).',
        responses: { '200': meta({ snapshots: { type: 'array', items: ref('DailySnapshotEntry') } }, 'Snapshot index, newest first.'), ...(pending ? { '404': err('Vault reserves are not enabled on this server yet.') } : {}) },
      },
    },
    '/vaults/snapshots/{date}.json': {
      get: {
        operationId: 'getVaultSnapshot', tags: tag, summary: 'One daily snapshot file (immutable)',
        description: 'Canonical JSON, never rewritten. The X-Content-SHA256 header repeats the hash. Check with: curl -s URL | sha256sum. A detached Ed25519 signature, when published, is at the same URL with .sig appended.',
        parameters: [{ name: 'date', in: 'path', required: true, schema: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } }],
        responses: { '200': json({ type: 'object', additionalProperties: true }, 'Snapshot file.'), '404': err(pending ? 'Vault reserves are not enabled, or no snapshot for that date.' : 'No snapshot for that date.') },
      },
    },
    '/vaults/snapshots/{date}.json.sig': {
      get: {
        operationId: 'getVaultSnapshotSignature', tags: tag, summary: 'Detached Ed25519 signature of one daily snapshot',
        description: 'One line of standard Base64 of the 64 raw Ed25519 signature bytes, over the exact snapshot file bytes. Public key: /.well-known/reservewatch-snapshot-key.',
        parameters: [{ name: 'date', in: 'path', required: true, schema: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } }],
        responses: { '200': { description: 'Detached signature (text/plain).' }, '404': err('No signature for that date.') },
      },
    },
  };
}

function vaultSchemas(): Record<string, unknown> {
  return {
    Vault: {
      type: 'object', additionalProperties: true,
      properties: {
        id: HEX64, account: { type: 'string' }, owner: { type: 'string' },
        asset: { type: 'object', additionalProperties: true },
        assetsTotal: { type: ['number', 'null'] }, assetsAvailable: { type: ['number', 'null'] },
        deployed: { type: ['number', 'null'] }, utilizationPct: { type: ['number', 'null'] },
        assetsMaximum: { type: ['number', 'null'] },
        kind: { type: 'string', enum: ['open-ended', 'closed-ended'] },
        phase: { type: 'string', enum: ['No phase', 'Subscription', 'Investment', 'Redemption'], description: 'Closed-ended phase from SubscriptionDate and RedemptionDate (XLS-65.4.4). Open-ended vaults are "No phase".' },
        subscriptionDate: { type: ['string', 'null'] }, redemptionDate: { type: ['string', 'null'] },
        private: { type: 'boolean', description: 'True when deposits are gated by a permissioned domain (XLS-80). Additive documentation of a field the API already returns.' },
      },
    },
    VaultsMeta: {
      type: 'object', required: ['chain', 'network', 'testNetwork', 'disclaimer'],
      properties: {
        chain: { const: 'xrpl' }, methodology: { type: 'string' }, readingSha256: { type: ['string', 'null'] },
        network: { type: 'string', enum: ['mainnet', 'testnet', 'devnet'] }, testNetwork: { type: 'boolean' }, networkLabel: { type: 'string' },
        updatedAt: { type: ['string', 'null'] }, ledgerIndex: { type: ['integer', 'null'] }, complete: { type: 'boolean' }, disclaimer: { type: 'string' },
        license: { const: 'CC-BY-4.0', description: 'SPDX id. Vault reserves data is licensed CC BY 4.0.' },
        licenseUrl: { const: 'https://creativecommons.org/licenses/by/4.0/' },
        notice: { type: 'string', description: 'No-reliance notice (information, not a condition of use).' },
      },
    },
    RwaLoan: {
      type: 'object', additionalProperties: true, required: ['id', 'status', 'collateral_asset'],
      properties: {
        id: { type: 'string' }, status: { type: 'string', enum: ['active', 'repaid', 'late', 'defaulted'] },
        base_asset: { type: 'object', additionalProperties: true },
        collateral_asset: { type: 'null', description: 'Always null. XRPL loans carry no on-ledger collateral.' },
        outstanding_principal_token: { type: ['number', 'null'] }, next_payment_due_date: { type: ['string', 'null'] },
        grace_period_end_date: { type: ['string', 'null'] }, xrpl_status: { type: 'string' }, xrpl_loan_broker_id: { type: 'string' },
      },
    },
    DailySnapshotEntry: {
      type: 'object', required: ['date', 'sha256', 'url'],
      properties: { date: { type: 'string' }, sha256: { type: 'string' }, prevSha256: { type: ['string', 'null'] }, ledgerIndex: { type: ['integer', 'null'] }, bytes: { type: 'integer' }, url: { type: 'string' }, signatureUrl: { type: 'string', description: 'URL of the detached Ed25519 .sig, when a signature has been published. Additive.' } },
    },
  };
}

export function openApiDocument(opts: OpenApiOptions = {}): Record<string, unknown> {
  const vaults = opts.vaults ?? null;
  const pendingVaults = !vaults;
  return {
    openapi: '3.1.0',
    info: {
      title: 'ReserveWatch public readings',
      version: vaults ? '1.1.0' : '1.0.1',
      summary: vaults ? 'Public ledger readings for commodity tokens and XRPL lending vault reserves.' : 'Public ledger readings for commodity tokens, plus forthcoming XRPL vault-reserve paths.',
      description: `Machine-readable readings for commodity tokens on XRPL, Solana, Stellar, and Ethereum. Supplies are listed per ledger and never added together${vaults ? '. XRPL lending vault reserves (XLS-65, XLS-66) are included' : pendingVaults ? '. Vault reserves paths are documented and return 404 until the XRPL lending amendments are enabled (see /vaults)' : ''}. ${RATE} Cite as: ReserveWatch, the reading date, and the canonical URL. ${'Licences per path: Vault reserves paths (/api/vaults*, /vaults/snapshots/*) and the vault MCP tools are CC BY 4.0 (CC-BY-4.0, https://creativecommons.org/licenses/by/4.0/; notice https://thereservewatch.com/license#vaults-notice) when those paths are served. All other paths are under the ReserveWatch reuse note (https://thereservewatch.com/license#reuse-note). '}${PUBLIC_RECORD_DISCLAIMER}`,
      license: { name: 'ReserveWatch data license', url: `${SITE_URL}/license` },
      contact: { name: 'ReserveWatch corrections and data questions', url: `${SITE_URL}/contact` },
      termsOfService: `${SITE_URL}/terms`,
    },
    externalDocs: { description: 'API and MCP docs with examples', url: `${SITE_URL}/developers` },
    servers: [{ url: SITE_URL }],
    components: { schemas: vaultSchemas() },
    paths: {
      ...vaultPaths(vaults),
      '/snapshots/{week}.json': {
        get: {
          operationId: 'getWeeklySnapshot',
          summary: 'One weekly commodity-token snapshot (canonical JSON)',
          description: 'Frozen weekly copy of commodity-token readings. XRPL is always included. Solana, Stellar, and Ethereum sections are included when that week recorded them; older files omit those sections. Supplies are not added across ledgers. A missing figure is null (Not measured), not zero. Canonical JSON (sorted keys). A detached Ed25519 signature, when published, is at the same URL with .sig appended. Public key: /.well-known/reservewatch-snapshot-key.',
          parameters: [{ name: 'week', in: 'path', required: true, schema: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } }],
          responses: { '200': json({ type: 'object', additionalProperties: true }, 'Weekly snapshot.'), '404': err('No weekly snapshot for that date.') },
        },
      },
      '/snapshots/{week}.json.sig': {
        get: {
          operationId: 'getWeeklySnapshotSignature',
          summary: 'Detached Ed25519 signature of one weekly snapshot',
          description: 'One line of standard Base64 of the 64 raw Ed25519 signature bytes, over the exact weekly snapshot JSON bytes.',
          parameters: [{ name: 'week', in: 'path', required: true, schema: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } }],
          responses: { '200': { description: 'Detached signature (text/plain).' }, '404': err('No signature for that week.') },
        },
      },
      '/api/tokens': {
        get: {
          operationId: 'listTokens',
          summary: 'List commodity-token readings',
          description: 'XRPL is the default. ledger=solana, stellar, ethereum, kinesis, or all selects the other public readings. ledger=ethereum lists PAXG and XAUT on Ethereum on their own (totalSupply, contract-readable issuer controls, and the issuer report facts). ledger=kinesis lists KAU and KAG circulation from the endpoints Kinesis operates. ledger=all keeps the XRPL, Solana, and Stellar rows and adds Ethereum and Kinesis rows on their own ledgers. status on XRPL rows is the legacy worst raw check, not a rating. marketActivity is that ledger\'s 7-day volume, with method, source, and asOf. ledger=all returns marketActivity.xrpl, marketActivity.solana, marketActivity.stellar, and marketActivity.ethereum (Not measured, not zero). Those totals are not added together. Stellar token rows include claimableBalances (count and amount held). A missing read is not measured, not zero. Known token ids stay listed before the background read finishes.',
          parameters: [{
            name: 'ledger', in: 'query', required: false,
            schema: { type: 'string', enum: ['xrpl', 'solana', 'stellar', 'ethereum', 'kinesis', 'all'] },
          }],
          responses: {
            '200': json({
              type: 'object',
              additionalProperties: true,
              properties: {
                ledger: { type: 'string' },
                marketActivity: {
                  description: 'One ledger, or xrpl/solana/stellar/ethereum when ledger=all. No combined cross-chain total. ethereum 7-day volume is Not measured.',
                  type: 'object',
                  additionalProperties: true,
                  properties: {
                    ledger: { type: 'string', enum: ['xrpl', 'solana', 'stellar'] },
                    windowDays: { type: 'integer' },
                    usdTotal: { type: ['number', 'null'], description: 'Null when not measured. Not a sum across ledgers.' },
                    volumeUsd: { type: ['number', 'null'] },
                    measured: { type: 'boolean' },
                    method: { type: 'string' },
                    source: { type: 'string', description: 'xrplmeta-exchanges, geckoterminal, or horizon-trade-aggregations.' },
                    asOf: { type: ['string', 'null'] },
                    label: { type: 'string', description: 'Not measured, Partial: N of M tokens measured, Measured zero, or No market / 0 issued. A partial Solana label is not a summed total.' },
                  },
                },
                tokens: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: true,
                    properties: {
                      id: { type: 'string' },
                      ledger: { type: 'string' },
                      marketActivity: { type: 'object', additionalProperties: true },
                      claimableBalances: {
                        description: 'Stellar classic assets only. Claimable balances lock tokens for a named recipient, optionally with time conditions.',
                        type: 'object',
                        additionalProperties: true,
                        properties: {
                          explanation: { type: 'string' },
                          measured: { type: 'boolean' },
                          count: { type: ['integer', 'null'] },
                          amount: { type: ['number', 'null'] },
                          label: { type: 'string' },
                          source: { type: 'string' },
                          method: { type: 'string' },
                          asOf: { type: ['string', 'null'] },
                          authClawbackEnabled: { type: 'boolean', description: 'Present only when the issuer flag was already read.' },
                        },
                      },
                    },
                  },
                },
              },
            }, 'Token readings. Fields vary by ledger. Volumes are per ledger.'),
            '400': json({ type: 'object', properties: { error: { type: 'string' } } }, 'Unknown ledger query.'),
            '503': json({ type: 'object', properties: { error: { type: 'string' } } }, 'XRPL snapshot is not loaded yet.'),
          },
        },
      },
      '/api/tokens/{id}': {
        get: {
          operationId: 'getToken',
          summary: 'One commodity-token reading',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            '200': json({ type: 'object', additionalProperties: true }, 'One token reading. A known id with no reading yet still returns 200, with supply null (Not measured), not zero.'),
            '404': json({ type: 'object', properties: { error: { type: 'string' } } }, 'Unknown token id.'),
            '503': json({ type: 'object', properties: { error: { type: 'string' } } }, 'Known XRPL token whose snapshot is not loaded yet.'),
          },
        },
      },
      '/api/genius-act': {
        get: {
          operationId: 'listGeniusActIssuers',
          summary: 'GENIUS Act v1 baseline matrix for eight U.S. issuers',
          description: 'English-only curated snapshot. Figures come from issuer PDFs. PDF coverage uses two figures from the same report and date. On-chain supply is Not measured. Not a grade and not investment advice.',
          responses: { '200': json({ type: 'object', additionalProperties: true }, 'Baseline matrix.') },
        },
      },
      '/api/genius-act/{issuerId}': {
        get: {
          operationId: 'getGeniusActIssuer',
          summary: 'One GENIUS Act issuer row',
          parameters: [{ name: 'issuerId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': json({ type: 'object', additionalProperties: true }, 'One issuer.'), '404': err('Unknown issuer id.') },
        },
      },
      '/api/attestations': {
        get: {
          operationId: 'listAttestations',
          summary: 'Issuer attestation registry: report dates, engagement, firm, source PDF hash, next-report date and supply coverage',
          description: "One entry per tracked token. reserveDate (as of), reportSignedDate, engagementType (as the report states it), independentFirm, sourcePdfUrl and sourcePdfSha256 are separate fields. nextReportExpectedBy = reserveDate + the issuer's stated cadenceDays + reportGraceDays; null when the issuer states no cadence. coverage compares the report's token count for the token's own network with that network's on-chain supply, each with its date; it is never summed across networks and is NOT_MEASURED when either side is missing. reportDate, accountingFirm, officialReportUrl and checkedDate are deprecated aliases. ReserveWatch has not audited any vault.",
          responses: {
            '200': json({
              type: 'object',
              required: ['disclaimer', 'canonicalUrl', 'entries'],
              properties: {
                asOf: { type: 'string' },
                registryCheckedDate: { type: 'string' },
                checkedDate: { type: 'string', deprecated: true },
                disclaimer: { type: 'string' },
                canonicalUrl: { type: 'string' },
                nextReportRule: { type: 'string' },
                reportGraceDays: { type: 'integer' },
                coverageRule: { type: 'string' },
                correctionsUrl: { type: 'string' },
                entries: { type: 'array', items: ATTESTATION_ENTRY },
              },
            }, 'Attestation registry with computed next-report dates and coverage facts.'),
          },
        },
      },
      '/api/corrections': {
        get: {
          operationId: 'listCorrections',
          summary: 'Dated corrections log',
          description: 'Every correction to a published ReserveWatch figure, date, or name, newest first, with the old value, the new value, and the source.',
          responses: {
            '200': json({ type: 'object', additionalProperties: true, properties: { canonicalUrl: { type: 'string' }, corrections: { type: 'array', items: { type: 'object', additionalProperties: true } } } }, 'Corrections log.'),
          },
        },
      },
      '/api/amendments': {
        get: {
          operationId: 'getAmendmentStatus',
          summary: 'XRPL lending amendment votes and majority history',
          description: 'Yes votes for SingleAssetVault (XLS-65), LendingProtocol and LendingProtocolV1_1 (XLS-66) against the votes needed, read from the public XRPScan amendments API, plus a dated history of each amendment gaining and losing a majority with mainnet ledger numbers. votesNeeded is more than 80% of the validators heard, rounded as rippled does: 29 of 35. xrpscanThresholdField is XRPScan\'s raw threshold (28), the number a count must beat. Values are null when not measured. The amendments are not enabled; no activation date exists. Not advice.',
          responses: { '200': json({ type: 'object', additionalProperties: true }, 'Status, rule, history and sources.') },
        },
      },
      '/api/amendments/history.json': {
        get: {
          operationId: 'getAmendmentHistory',
          summary: 'Majority gained and lost history (JSON)',
          responses: { '200': json({ type: 'object', additionalProperties: true }, 'History rows with ledger index, close time and EnableAmendment transaction hash.') },
        },
      },
      '/api/amendments/daily-votes': {
        get: {
          operationId: 'getAmendmentDailyVotes',
          summary: 'Daily recorded amendment vote counts (JSON)',
          description: 'One recorded yes-vote count per UTC day per tracked amendment. Only real readings are stored. Missing days are omitted. recordingStarted is null until the first reading is written.',
          responses: { '200': json({ type: 'object', additionalProperties: true }, 'Recorded daily vote counts.') },
        },
      },
      '/api/amendments/votes.csv': {
        get: {
          operationId: 'getAmendmentDailyVotesCsv',
          summary: 'Daily recorded amendment vote counts (CSV)',
          responses: { '200': { description: 'CSV with day, amendment, yes_votes, validators_heard, votes_needed, recorded_at_utc.', content: { 'text/csv': { schema: { type: 'string' } } } } },
        },
      },
      '/api/amendments/validators': {
        get: {
          operationId: 'getAmendmentValidatorVotes',
          summary: 'Per-validator votes on tracked amendments',
          description: 'Each validator returned by the public XRPScan validator registry, and whether that validator\'s published vote list includes each tracked amendment. No ranking. If the source fails, the response is 503 and available is false.',
          responses: { '200': json({ type: 'object', additionalProperties: true }, 'Validator rows and reading time.'), '503': err('The validator vote source did not answer.') },
        },
      },
      '/api/amendments/history.csv': {
        get: {
          operationId: 'getAmendmentHistoryCsv',
          summary: 'Majority gained and lost history (CSV)',
          responses: { '200': { description: 'CSV with amendment, event, ledger_index, ledger_close_time_utc, enable_amendment_tx_hash, ledger_url, recorded_from_live_feature, note.', content: { 'text/csv': { schema: { type: 'string' } } } } },
        },
      },
      '/api/escrow-readiness': {
        get: {
          operationId: 'escrowReadiness',
          summary: 'XRPL allowTrustLineLocking matrix',
          description: 'Trust line locking (XLS-85) for each tracked XRPL commodity token, plus RLUSD as a reference settlement asset, not a commodity token. A null flag means the account_info read was not available.',
          responses: {
            '200': json({
              type: 'object',
              required: ['disclaimer', 'canonicalUrl', 'rows'],
              properties: {
                disclaimer: { type: 'string' },
                canonicalUrl: { type: 'string' },
                rows: {
                  type: 'array',
                  items: {
                    type: 'object',
                    required: ['id', 'issuer', 'role', 'allowTrustLineLocking'],
                    properties: {
                      id: { type: 'string' },
                      name: { type: 'string' },
                      issuer: { type: 'string' },
                      role: { type: 'string', enum: ['commodity', 'reference-settlement'] },
                      allowTrustLineLocking: { type: ['boolean', 'null'] },
                      note: { type: 'string' },
                    },
                  },
                },
              },
            }, 'Escrow-readiness rows.'),
          },
        },
      },
      '/api/commodities': {
        get: { operationId: 'listCommodities', summary: 'Commodity classes and tracked token ids', responses: { '200': json({ type: 'object', additionalProperties: true }, 'Commodity classes.') } },
      },
      '/api/commodities/{slug}': {
        get: { operationId: 'getCommodity', summary: 'One commodity class', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': json({ type: 'object', additionalProperties: true }, 'One class.'), '404': err('Unknown class.') } },
      },
      '/api/history/{tokenId}': {
        get: { operationId: 'tokenHistory', summary: 'Stored reading changes for one token', parameters: [{ name: 'tokenId', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': json({ type: 'object', additionalProperties: true }, 'History.') } },
      },
      '/api/daily-history': {
        get: { operationId: 'dailyHistory', summary: 'Daily supply history per ledger and token, with 24h, 7d, and 30d deltas', description: 'One stored reading per UTC day. Supplies are never added across ledgers. A missing window is Not measured.', responses: { '200': json({ type: 'object', additionalProperties: true }, 'Daily history.') } },
      },
      '/api/daily-history/{tokenId}': {
        get: { operationId: 'tokenDailyHistory', summary: 'Daily supply history and deltas for one token on its own ledger', parameters: [{ name: 'tokenId', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': json({ type: 'object', additionalProperties: true }, 'Daily history.'), '404': err('Unknown token id.') } },
      },
      '/api/news': {
        get: { operationId: 'news', summary: 'News JSON (summaries with source links)', responses: { '200': json({ type: 'object', additionalProperties: true }, 'News file.') } },
      },
      '/healthz': {
        get: {
          operationId: 'healthz',
          summary: 'Process health',
          description: '200 when the cached XRPL snapshot is fresh enough. 503 while it is missing or old.',
          responses: {
            '200': json({ type: 'object', properties: { ok: { type: 'boolean' }, updatedAt: { type: ['string', 'null'] } } }, 'Snapshot is fresh.'),
            '503': json({ type: 'object', properties: { ok: { type: 'boolean' } } }, 'Snapshot is missing or old.'),
          },
        },
      },
    },
  };
}
