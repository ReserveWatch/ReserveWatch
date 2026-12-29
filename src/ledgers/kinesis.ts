// Kinesis KAU and KAG circulation. Kinesis operates these public endpoints.
// The reading uses the circulation field on the newest record. It does not use
// total_coins, and it does not add any Ethereum KAU or KAG figure.
// Kinesis is its own ledger. This supply is never added to another ledger.

export interface KinesisToken {
  id: 'kinesis-kau' | 'kinesis-kag';
  ledger: 'kinesis';
  name: string;
  displayCode: 'KAU' | 'KAG';
  /** KAU is one gram of gold. KAG is one troy ounce of silver. */
  unit: 'gram' | 'troy ounce';
  metal: 'gold' | 'silver';
  endpoint: string;
}

export const KINESIS_TOKENS: KinesisToken[] = [
  {
    id: 'kinesis-kau',
    ledger: 'kinesis',
    name: 'Kinesis Gold (KAU)',
    displayCode: 'KAU',
    unit: 'gram',
    metal: 'gold',
    endpoint: 'https://kau-mainnet.kinesisgroup.io/coin_in_circulation',
  },
  {
    id: 'kinesis-kag',
    ledger: 'kinesis',
    name: 'Kinesis Silver (KAG)',
    displayCode: 'KAG',
    unit: 'troy ounce',
    metal: 'silver',
    endpoint: 'https://kag-mainnet.kinesisgroup.io/coin_in_circulation',
  },
];

export const kinesisTokenById = (id: string) => KINESIS_TOKENS.find(token => token.id === id);

export interface KinesisReading {
  id: KinesisToken['id'];
  ledger: 'kinesis';
  name: string;
  displayCode: string;
  unit: KinesisToken['unit'];
  metal: KinesisToken['metal'];
  endpoint: string;
  /** circulation on the newest record. null means Not measured. */
  supply: number | null;
  recordDate: string | null;
  recordLedger: number | null;
  historyLatestLedger: number | null;
  historyLatestLedgerClosedAt: string | null;
  updatedAt: string;
  error?: string;
  note: string;
}

export type KinesisFetch = (url: string, init?: RequestInit) => Promise<Response>;

const NOTE = 'Kinesis operates this endpoint. The figure is the circulation field on the newest record. ReserveWatch does not use total_coins and does not add Ethereum KAU or KAG. This Kinesis reading is not added to any other ledger. The Bureau Veritas letter stays the dated comparison.';

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

/** Newest record by date, then by ledger. Uses circulation only. */
export function parseKinesisCirculation(body: unknown): { supply: number | null; recordDate: string | null; recordLedger: number | null; historyLatestLedger: number | null; historyLatestLedgerClosedAt: string | null } {
  const root = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const records = Array.isArray(root.records) ? root.records : [];
  let best: { supply: number; date: string; ledger: number | null } | null = null;
  for (const item of records) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const supply = num(row.circulation);
    const date = typeof row.date === 'string' ? row.date : '';
    if (supply == null || !date) continue;
    const ledger = num(row.ledger);
    if (!best || date > best.date || (date === best.date && (ledger ?? 0) > (best.ledger ?? 0))) {
      best = { supply, date, ledger };
    }
  }
  return {
    supply: best?.supply ?? null,
    recordDate: best?.date ?? null,
    recordLedger: best?.ledger ?? null,
    historyLatestLedger: num(root.history_latest_ledger),
    historyLatestLedgerClosedAt: typeof root.history_latest_ledger_closed_at === 'string' ? root.history_latest_ledger_closed_at : null,
  };
}

export function emptyKinesisReading(token: KinesisToken, now = ''): KinesisReading {
  return {
    id: token.id, ledger: 'kinesis', name: token.name, displayCode: token.displayCode,
    unit: token.unit, metal: token.metal, endpoint: token.endpoint,
    supply: null, recordDate: null, recordLedger: null,
    historyLatestLedger: null, historyLatestLedgerClosedAt: null,
    updatedAt: now, note: NOTE,
  };
}

export async function readKinesisToken(token: KinesisToken, opts: { fetchImpl?: KinesisFetch } = {}): Promise<KinesisReading> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = new Date().toISOString();
  try {
    const res = await fetchImpl(token.endpoint, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const parsed = parseKinesisCirculation(await res.json());
    if (parsed.supply == null) throw new Error('circulation field missing');
    return { ...emptyKinesisReading(token, now), ...parsed };
  } catch (e) {
    const message = e instanceof Error ? e.message.split('\n')[0] : String(e);
    return { ...emptyKinesisReading(token, now), error: message };
  }
}

export async function readKinesisLedger(opts: { fetchImpl?: KinesisFetch } = {}): Promise<KinesisReading[]> {
  return Promise.all(KINESIS_TOKENS.map(token => readKinesisToken(token, opts)));
}

export function kinesisSupplyText(row: KinesisReading): string {
  if (row.supply == null) return 'Not measured';
  const unit = row.unit === 'gram' ? 'grams' : 'troy ounces';
  const when = row.recordDate ? row.recordDate.slice(0, 10) : 'date not returned';
  return `${row.supply.toLocaleString('en-US', { maximumFractionDigits: 7 })} ${row.displayCode} (${unit}), record date ${when}`;
}
