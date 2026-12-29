// Live reserve feeds that an issuer or Chainlink publishes. Units are stored with
// the reading. Grams and troy ounces are never converted into each other here.
// A failed read is Not measured, not zero.

import { ethereumEndpoints, hexToBigInt, unitsToNumber, type EthFetch } from './ethereum.js';

export interface ReserveFeedReading {
  id: string;
  name: string;
  sourceUrl: string;
  unit: 'gram' | 'troy ounce' | 'fine troy ounce';
  value: number | null;
  updatedAt: string | null;
  readAt: string;
  note: string;
  error?: string;
}

const KAU_FEED = '0xaB5Dd7DD7669072a1Ef27c0ba241120A27A1aeC3';
const KAG_FEED = '0x3F0543aA057BcAeA152Fe9462Cb3ffaB305a6F8D';
const LATEST_ROUND = '0xfeaf968c';
const DECIMALS = '0x313ce567';

async function rpc(fetchImpl: EthFetch, url: string, to: string, data: string): Promise<string> {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json() as { result?: string; error?: { message?: string } };
  if (body.error || typeof body.result !== 'string') throw new Error(body.error?.message || 'no result');
  return body.result;
}

async function readChainlink(fetchImpl: EthFetch, env: NodeJS.ProcessEnv, address: string): Promise<{ value: number; updatedAt: string }> {
  let last = 'endpoint unreachable';
  for (const url of ethereumEndpoints(env)) {
    try {
      const [round, decHex] = await Promise.all([rpc(fetchImpl, url, address, LATEST_ROUND), rpc(fetchImpl, url, address, DECIMALS)]);
      const raw = round.replace(/^0x/, '').padStart(320, '0');
      const answer = hexToBigInt('0x' + raw.slice(64, 128));
      const updated = Number(hexToBigInt('0x' + raw.slice(192, 256)));
      const decimals = Number(hexToBigInt(decHex));
      if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36 || !updated) throw new Error('feed fields missing');
      return { value: unitsToNumber(answer, decimals), updatedAt: new Date(updated * 1000).toISOString() };
    } catch (e) {
      last = e instanceof Error ? e.message.split('\n')[0] : String(e);
    }
  }
  throw new Error(last);
}

function empty(id: string, name: string, sourceUrl: string, unit: ReserveFeedReading['unit'], note: string, readAt: string, error?: string): ReserveFeedReading {
  return { id, name, sourceUrl, unit, value: null, updatedAt: null, readAt, note, error };
}

export async function readKinesisReserveFeeds(opts: { fetchImpl?: EthFetch; env?: NodeJS.ProcessEnv } = {}): Promise<ReserveFeedReading[]> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const env = opts.env ?? process.env;
  const readAt = new Date().toISOString();
  const specs = [
    { id: 'kinesis-kau', name: 'Chainlink KAU Reserves', address: KAU_FEED, unit: 'gram' as const, sourceUrl: 'https://data.chain.link/feeds/ethereum/mainnet/kau-por', note: 'Chainlink KAU Reserves feed. The data page shows the answer in grams (g). Chainlink names Bureau Veritas as the data source. This is a reserve figure, not the Kinesis circulation reading.' },
    { id: 'kinesis-kag', name: 'Chainlink KAG Reserves', address: KAG_FEED, unit: 'troy ounce' as const, sourceUrl: 'https://data.chain.link/feeds/ethereum/mainnet/kag-por', note: 'Chainlink KAG Reserves feed. The data page shows the answer in troy ounces (ozt). Chainlink names Bureau Veritas as the data source. This is a reserve figure, not the Kinesis circulation reading.' },
  ];
  return Promise.all(specs.map(async spec => {
    try {
      const live = await readChainlink(fetchImpl, env, spec.address);
      return { id: spec.id, name: spec.name, sourceUrl: spec.sourceUrl, unit: spec.unit, value: live.value, updatedAt: live.updatedAt, readAt, note: spec.note };
    } catch (e) {
      return empty(spec.id, spec.name, spec.sourceUrl, spec.unit, spec.note, readAt, e instanceof Error ? e.message : String(e));
    }
  }));
}

function textOf(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function labeledNumber(text: string, pattern: RegExp): number | null {
  const match = pattern.exec(text);
  if (!match) return null;
  const n = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** Paxos Labs transparency page. Figures are fine troy ounces, as that page labels them. */
export async function readPaxgyFeed(opts: { fetchImpl?: EthFetch } = {}): Promise<ReserveFeedReading> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const readAt = new Date().toISOString();
  const sourceUrl = 'https://www.paxgy.com/transparency';
  const note = 'Paxos Labs transparency page. PAXGy is backed by PAXG. The page labels the PAXG reserve and total gold backing in fine troy ounces (oz). ReserveWatch does not add this figure to PAXG supply.';
  try {
    const res = await fetchImpl(sourceUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const text = textOf(html);
    const stamp = /dateTime="([^"]+)"/.exec(html)?.[1] ?? null;
    const paxg = labeledNumber(text, /PAXG reserve PAXG token ([0-9,.]+)/);
    const total = labeledNumber(text, /Total gold backing ([0-9,.]+)/);
    if (paxg == null && total == null) throw new Error('labeled figures not found');
    return {
      id: 'paxgy',
      name: 'PAXGy transparency',
      sourceUrl,
      unit: 'fine troy ounce',
      value: total,
      updatedAt: stamp,
      readAt,
      note: `${note} PAXG reserve on that page: ${paxg == null ? 'Not measured' : `${paxg} fine troy ounces`}.`,
    };
  } catch (e) {
    return empty('paxgy', 'PAXGy transparency', sourceUrl, 'fine troy ounce', note, readAt, e instanceof Error ? e.message : String(e));
  }
}

export function feedText(row: ReserveFeedReading | undefined): string {
  if (!row || row.value == null) return 'Not measured';
  const unit = row.unit === 'gram' ? 'grams' : row.unit === 'troy ounce' ? 'troy ounces' : 'fine troy ounces';
  const when = row.updatedAt ? row.updatedAt.slice(0, 10) : 'update time not returned';
  return `${row.value.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${unit}, last update ${when}`;
}
