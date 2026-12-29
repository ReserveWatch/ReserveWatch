// One daily on-chain reading per (ledger, token), stored on DATA_DIR.
// Idempotent per UTC date. Supplies are never added across ledgers.
// A missing window is "Not measured" or "Collecting history", never a fabricated zero.

import fs from 'node:fs';
import path from 'node:path';
import { attestationFor } from './content/attestations.js';
import { localizedHref, type Locale } from './i18n/locales.js';
import { troyOz } from './ledgers/parse.js';
import { sparklineSvg, type SeriesPoint } from './sparklines.js';

export type DailyLedger = 'xrpl' | 'solana' | 'stellar' | 'ethereum' | 'kinesis';

export interface DailyAttestationMeta {
  reserveDate: string | null;
  reportSignedDate: string | null;
  independentFirm: string | null;
  registryCheckedDate: string | null;
}

export interface DailyReading {
  day: string;
  at: string;
  ledger: DailyLedger;
  tokenId: string;
  supply: number | null;
  supplyOz: number | null;
  holders: number | null;
  liquidityUsd: number | null;
  flags: Record<string, boolean | null>;
  attestation: DailyAttestationMeta | null;
}

export interface DailyDelta {
  window: '24h' | '7d' | '30d';
  days: 1 | 7 | 30;
  fromDay: string | null;
  toDay: string | null;
  fromSupply: number | null;
  toSupply: number | null;
  /** toSupply - fromSupply when both ends were measured. Null when the window is not measured. */
  change: number | null;
  status: 'measured' | 'collecting' | 'not-measured';
}

export interface DailyTokenHistory {
  ledger: DailyLedger;
  tokenId: string;
  firstDay: string | null;
  lastDay: string | null;
  days: DailyReading[];
  deltas: { h24: DailyDelta; d7: DailyDelta; d30: DailyDelta };
}

export interface DailyLogFile {
  version: 1;
  updatedAt: string | null;
  /** Keyed by `${ledger}:${tokenId}`. Never a cross-ledger total. */
  tokens: Record<string, DailyReading[]>;
}

const KEEP_DAYS = 400;
const FILE_NAME = 'daily-history.json';

const COPY: Record<Locale, {
  heading: string;
  classHeading: string;
  token: string;
  ledger: string;
  supply: string;
  h24: string;
  d7: string;
  d30: string;
  trend: string;
  collecting: string;
  notMeasured: string;
  note: string;
  json: string;
}> = {
  en: {
    heading: 'Daily supply history',
    classHeading: 'Daily supply change, per ledger',
    token: 'Token',
    ledger: 'Ledger',
    supply: 'Supply',
    h24: '24h',
    d7: '7d',
    d30: '30d',
    trend: 'Trend',
    collecting: 'Collecting history',
    notMeasured: 'Not measured',
    note: 'One stored reading per UTC day for this ledger and token. Supplies are not added across ledgers. A missing window stays Not measured. This is not a vault check.',
    json: 'JSON',
  },
  es: {
    heading: 'Historial diario de suministro',
    classHeading: 'Cambio diario de suministro, por libro',
    token: 'Token',
    ledger: 'Libro',
    supply: 'Suministro',
    h24: '24 h',
    d7: '7 d',
    d30: '30 d',
    trend: 'Tendencia',
    collecting: 'Reuniendo historial',
    notMeasured: 'No medido',
    note: 'Una lectura guardada por día UTC para este libro y este token. Los suministros no se suman entre libros. Una ventana ausente queda como No medido. No es una revisión de bóveda.',
    json: 'JSON',
  },
  ja: {
    heading: '日次の供給履歴',
    classHeading: '台帳ごとの日次供給変化',
    token: 'トークン',
    ledger: '台帳',
    supply: '供給',
    h24: '24時間',
    d7: '7日',
    d30: '30日',
    trend: '推移',
    collecting: '履歴を収集中',
    notMeasured: '測定されていない',
    note: 'この台帳とトークンについて、UTCの1日につき1件の読取りを保存します。供給は台帳をまたいで足しません。欠けた期間は測定されていない、のままです。保管庫の確認ではありません。',
    json: 'JSON',
  },
  ko: {
    heading: '일별 공급 이력',
    classHeading: '원장별 일별 공급 변화',
    token: '토큰',
    ledger: '원장',
    supply: '공급',
    h24: '24시간',
    d7: '7일',
    d30: '30일',
    trend: '추세',
    collecting: '이력 수집 중',
    notMeasured: '측정되지 않음',
    note: '이 원장과 토큰에 대해 UTC 하루당 판독 하나를 저장합니다. 공급은 원장을 가로질러 더하지 않습니다. 빠진 기간은 측정되지 않음으로 남습니다. 금고 확인이 아닙니다.',
    json: 'JSON',
  },
};

const LEDGER_LABEL: Record<DailyLedger, string> = {
  xrpl: 'XRPL',
  solana: 'Solana',
  stellar: 'Stellar',
  ethereum: 'Ethereum',
  kinesis: 'Kinesis',
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function dirOf(dir?: string): string {
  return dir || process.env.DATA_DIR || path.resolve('data');
}

export function dailyLogPath(dir?: string): string {
  return path.join(dirOf(dir), FILE_NAME);
}

export function seriesKey(ledger: DailyLedger, tokenId: string): string {
  return `${ledger}:${tokenId}`;
}

export function utcDay(iso: string): string {
  const day = iso.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '';
}

export function shiftUtcDay(day: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return day;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + delta)).toISOString().slice(0, 10);
}

function emptyStore(): DailyLogFile {
  return { version: 1, updatedAt: null, tokens: {} };
}

function readJson(file: string): DailyLogFile {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as DailyLogFile;
    if (!raw || typeof raw !== 'object' || raw.version !== 1 || !raw.tokens || typeof raw.tokens !== 'object') return emptyStore();
    return raw;
  } catch {
    return emptyStore();
  }
}

function atomicWrite(file: string, data: string): void {
  const buf = Buffer.from(data);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`);
  let fd: number | null = null;
  try {
    fd = fs.openSync(tmp, 'w', 0o644);
    let off = 0;
    while (off < buf.length) {
      const n = fs.writeSync(fd, buf, off, buf.length - off);
      if (n <= 0) throw new Error(`short write to ${tmp}`);
      off += n;
    }
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, file);
  } catch (err) {
    if (fd != null) { try { fs.closeSync(fd); } catch { /* already closed */ } }
    try { fs.unlinkSync(tmp); } catch { /* temp was not created */ }
    throw err;
  }
}

function finiteOrNull(n: number | null | undefined): number | null {
  return n != null && Number.isFinite(n) ? n : null;
}

function cleanFlags(flags: Record<string, boolean | null | undefined> | undefined): Record<string, boolean | null> {
  const out: Record<string, boolean | null> = {};
  if (!flags) return out;
  for (const [key, value] of Object.entries(flags)) {
    if (value === true || value === false) out[key] = value;
    else out[key] = null;
  }
  return out;
}

function attestationMeta(tokenId: string): DailyAttestationMeta | null {
  try {
    const entry = attestationFor(tokenId);
    const reserveDate = entry.reserveDate && /^\d{4}-\d{2}-\d{2}$/.test(entry.reserveDate) ? entry.reserveDate : null;
    return {
      reserveDate,
      reportSignedDate: entry.reportSignedDate && /^\d{4}-\d{2}-\d{2}$/.test(entry.reportSignedDate) ? entry.reportSignedDate : null,
      independentFirm: entry.independentFirm || null,
      registryCheckedDate: entry.registryCheckedDate && /^\d{4}-\d{2}-\d{2}$/.test(entry.registryCheckedDate) ? entry.registryCheckedDate : null,
    };
  } catch {
    return null;
  }
}

function sortDays(rows: DailyReading[]): DailyReading[] {
  return rows.filter(row => row && typeof row.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.day))
    .sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : 0);
}

function upsertDay(series: DailyReading[], point: DailyReading): DailyReading[] {
  const next = series.filter(item => item.day !== point.day);
  next.push(point);
  return sortDays(next).slice(-KEEP_DAYS);
}

export function loadDailyLog(dir?: string): DailyLogFile {
  return readJson(dailyLogPath(dir));
}

function emptyDelta(window: DailyDelta['window'], days: DailyDelta['days'], toDay: string | null): DailyDelta {
  return { window, days, fromDay: null, toDay, fromSupply: null, toSupply: null, change: null, status: 'collecting' };
}

function deltaFor(series: DailyReading[], days: DailyDelta['days'], window: DailyDelta['window']): DailyDelta {
  const rows = sortDays(series);
  const latest = rows.at(-1);
  if (!latest) return emptyDelta(window, days, null);
  const fromDay = shiftUtcDay(latest.day, -days);
  const prior = rows.find(row => row.day === fromDay);
  if (!prior) {
    const span = rows.length;
    return {
      window, days, fromDay, toDay: latest.day,
      fromSupply: null, toSupply: latest.supply, change: null,
      status: span < days + 1 ? 'collecting' : 'not-measured',
    };
  }
  const fromSupply = finiteOrNull(prior.supply);
  const toSupply = finiteOrNull(latest.supply);
  if (fromSupply == null || toSupply == null) {
    return { window, days, fromDay, toDay: latest.day, fromSupply, toSupply, change: null, status: 'not-measured' };
  }
  return { window, days, fromDay, toDay: latest.day, fromSupply, toSupply, change: toSupply - fromSupply, status: 'measured' };
}

export function deltasFor(series: DailyReading[]): DailyTokenHistory['deltas'] {
  return {
    h24: deltaFor(series, 1, '24h'),
    d7: deltaFor(series, 7, '7d'),
    d30: deltaFor(series, 30, '30d'),
  };
}

export function dailyHistory(tokenId: string, ledger?: DailyLedger, dir?: string): DailyTokenHistory | null {
  const store = loadDailyLog(dir);
  const keys = Object.keys(store.tokens).filter(key => {
    const [rowLedger, rowId] = key.split(':');
    return rowId === tokenId && (!ledger || rowLedger === ledger);
  });
  if (!keys.length) {
    if (!ledger) return null;
    return { ledger, tokenId, firstDay: null, lastDay: null, days: [], deltas: deltasFor([]) };
  }
  const key = ledger ? seriesKey(ledger, tokenId) : keys[0];
  if (ledger && !store.tokens[key]) {
    return { ledger, tokenId, firstDay: null, lastDay: null, days: [], deltas: deltasFor([]) };
  }
  const days = sortDays(Array.isArray(store.tokens[key]) ? store.tokens[key] : []);
  const rowLedger = (days[0]?.ledger ?? key.split(':')[0]) as DailyLedger;
  return {
    ledger: rowLedger,
    tokenId,
    firstDay: days[0]?.day ?? null,
    lastDay: days.at(-1)?.day ?? null,
    days,
    deltas: deltasFor(days),
  };
}

export function dailyHistoryPayload(dir?: string): {
  updatedAt: string | null;
  note: string;
  tokens: DailyTokenHistory[];
} {
  const store = loadDailyLog(dir);
  const tokens = Object.keys(store.tokens).sort().map(key => {
    const days = sortDays(store.tokens[key] ?? []);
    const [ledger, tokenId] = key.split(':') as [DailyLedger, string];
    return {
      ledger: days[0]?.ledger ?? ledger,
      tokenId: days[0]?.tokenId ?? tokenId,
      firstDay: days[0]?.day ?? null,
      lastDay: days.at(-1)?.day ?? null,
      days,
      deltas: deltasFor(days),
    };
  });
  return {
    updatedAt: store.updatedAt,
    note: 'One daily reading per ledger and token. Supplies are never added across ledgers. A missing window is Not measured.',
    tokens,
  };
}

function pointFrom(row: DailyReading, now: string): DailyReading | null {
  if (!row.tokenId || !row.ledger) return null;
  const at = row.at && !Number.isNaN(Date.parse(row.at)) ? row.at : now;
  const day = utcDay(at);
  if (!day) return null;
  return {
    day,
    at,
    ledger: row.ledger,
    tokenId: row.tokenId,
    supply: finiteOrNull(row.supply),
    supplyOz: finiteOrNull(row.supplyOz),
    holders: finiteOrNull(row.holders),
    liquidityUsd: finiteOrNull(row.liquidityUsd),
    flags: cleanFlags(row.flags),
    attestation: row.attestation ?? attestationMeta(row.tokenId),
  };
}

/** Record one reading per (ledger, token) for the UTC date of each row. Same day replaces the earlier entry. */
export function recordDailyLog(readings: DailyReading[], opts: { dir?: string; now?: string } = {}): { recorded: number; day: string | null } {
  try {
    const now = opts.now ?? new Date().toISOString();
    const store = loadDailyLog(opts.dir);
    let recorded = 0;
    let day: string | null = null;
    for (const raw of readings) {
      const point = pointFrom(raw, now);
      if (!point) continue;
      const key = seriesKey(point.ledger, point.tokenId);
      const prior = Array.isArray(store.tokens[key]) ? store.tokens[key] : [];
      store.tokens[key] = upsertDay(prior, point);
      recorded += 1;
      day = point.day;
    }
    if (!recorded) return { recorded: 0, day: null };
    store.version = 1;
    store.updatedAt = now;
    atomicWrite(dailyLogPath(opts.dir), JSON.stringify(store));
    return { recorded, day };
  } catch (err) {
    console.warn(`[daily-log] record skipped: ${(err as Error).message}`);
    return { recorded: 0, day: null };
  }
}

export function dailyFromXrpl(t: {
  id: string; updatedAt: string; gramsPerToken: number;
  flags: Record<string, boolean | undefined>;
  supply: { circulating: number | null };
  holders: { nonZero: number };
  liquidity?: { totalUsd: number } | null;
  peg?: { liquidityUsd: number | null };
}): DailyReading {
  const supply = finiteOrNull(t.supply.circulating);
  return {
    day: utcDay(t.updatedAt), at: t.updatedAt, ledger: 'xrpl', tokenId: t.id,
    supply, supplyOz: supply != null && t.gramsPerToken > 0 ? troyOz(supply, t.gramsPerToken) : null,
    holders: finiteOrNull(t.holders.nonZero),
    liquidityUsd: finiteOrNull(t.liquidity?.totalUsd ?? t.peg?.liquidityUsd ?? null),
    flags: {
      freeze: t.flags.globalFreeze ?? null,
      freezeable: t.flags.noFreeze == null ? null : t.flags.noFreeze === false,
      clawback: t.flags.allowTrustLineClawback ?? null,
    },
    attestation: attestationMeta(t.id),
  };
}

export function dailyFromChain(row: {
  id: string; ledger: 'solana' | 'stellar'; updatedAt: string; gramsPerToken: number;
  supply: number | null; holders: number | null; liquidityUsd: number | null;
  mintAuthority: string | null; freezeAuthority: string | null;
  revocable: boolean | null; clawback: boolean | null;
  controls: { permanentDelegate: boolean; pausable: boolean; paused: boolean } | null;
}): DailyReading {
  const flags: Record<string, boolean | null> = {};
  if (row.ledger === 'solana') {
    flags.mintAuthority = row.mintAuthority != null;
    flags.freeze = row.freezeAuthority != null;
    flags.permanentDelegate = row.controls ? !!row.controls.permanentDelegate : null;
    flags.pause = row.controls ? !!row.controls.pausable : null;
    flags.paused = row.controls ? !!row.controls.paused : null;
  } else {
    flags.freeze = row.revocable;
    flags.clawback = row.clawback;
  }
  const supply = finiteOrNull(row.supply);
  return {
    day: utcDay(row.updatedAt), at: row.updatedAt, ledger: row.ledger, tokenId: row.id,
    supply, supplyOz: supply != null && row.gramsPerToken > 0 ? troyOz(supply, row.gramsPerToken) : null,
    holders: finiteOrNull(row.holders), liquidityUsd: finiteOrNull(row.liquidityUsd),
    flags, attestation: attestationMeta(row.id),
  };
}

export function dailyFromKinesis(row: { id: string; updatedAt: string; supply: number | null }): DailyReading {
  return {
    day: utcDay(row.updatedAt), at: row.updatedAt, ledger: 'kinesis', tokenId: row.id,
    supply: finiteOrNull(row.supply), supplyOz: null,
    holders: null, liquidityUsd: null,
    flags: {},
    attestation: attestationMeta(row.id),
  };
}

export function dailyFromEth(row: {
  id: string; updatedAt: string; supply: number | null;
  controls: { paused: boolean | null };
}): DailyReading {
  return {
    day: utcDay(row.updatedAt), at: row.updatedAt, ledger: 'ethereum', tokenId: row.id,
    supply: finiteOrNull(row.supply), supplyOz: null,
    holders: null, liquidityUsd: null,
    flags: { paused: row.controls.paused },
    attestation: attestationMeta(row.id),
  };
}

function fmtChange(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (n > 0) return `+${abs}`;
  if (n < 0) return `-${abs}`;
  return '0';
}

export function deltaLabel(delta: DailyDelta, locale: Locale = 'en'): string {
  const copy = COPY[locale] ?? COPY.en;
  if (delta.status === 'measured' && delta.change != null) return fmtChange(delta.change);
  if (delta.status === 'collecting') return copy.collecting;
  return copy.notMeasured;
}

function supplySeries(days: DailyReading[]): SeriesPoint[] {
  return days.flatMap(point => point.supply != null && Number.isFinite(point.supply) ? [{ date: point.day, value: point.supply }] : []);
}

function sparkHtml(days: DailyReading[], locale: Locale, label: string): string {
  const copy = COPY[locale] ?? COPY.en;
  const series = supplySeries(days);
  if (series.length < 2) return `<p class="muted">${esc(copy.collecting)}</p>`;
  return sparklineSvg(series, label);
}

export function dailyTrendSection(tokenId: string, ledger: DailyLedger, locale: Locale = 'en', dir?: string): string {
  const copy = COPY[locale] ?? COPY.en;
  const history = dailyHistory(tokenId, ledger, dir) ?? { ledger, tokenId, firstDay: null, lastDay: null, days: [], deltas: deltasFor([]) };
  const latest = history.days.at(-1);
  const supply = latest?.supply == null ? copy.notMeasured : latest.supply.toLocaleString('en-US', { maximumFractionDigits: 4 });
  const jsonHref = `/api/daily-history/${encodeURIComponent(tokenId)}`;
  return `<section class="daily-trend" aria-label="${esc(copy.heading)}">
<h2>${esc(copy.heading)}</h2>
<p class="muted">${esc(copy.note)}</p>
<div class="table-wrap"><table>
<tr><th>${esc(copy.ledger)}</th><th>${esc(copy.supply)}</th><th>${esc(copy.h24)}</th><th>${esc(copy.d7)}</th><th>${esc(copy.d30)}</th><th>${esc(copy.trend)}</th></tr>
<tr>
<td>${esc(LEDGER_LABEL[ledger])}</td>
<td>${esc(supply)}</td>
<td>${esc(deltaLabel(history.deltas.h24, locale))}</td>
<td>${esc(deltaLabel(history.deltas.d7, locale))}</td>
<td>${esc(deltaLabel(history.deltas.d30, locale))}</td>
<td>${sparkHtml(history.days, locale, copy.heading)}</td>
</tr>
</table></div>
<p class="muted">${esc(copy.json)}: <a href="${esc(jsonHref)}">${esc(jsonHref)}</a></p>
</section>`;
}

export interface ClassTrendToken { id: string; name: string; ledger: DailyLedger }

export function classDailyTrendSection(tokens: ClassTrendToken[], locale: Locale = 'en', dir?: string): string {
  if (!tokens.length) return '';
  const copy = COPY[locale] ?? COPY.en;
  const rows = tokens.map(token => {
    const history = dailyHistory(token.id, token.ledger, dir) ?? { ledger: token.ledger, tokenId: token.id, firstDay: null, lastDay: null, days: [], deltas: deltasFor([]) };
    const latest = history.days.at(-1);
    const supply = latest?.supply == null ? copy.notMeasured : latest.supply.toLocaleString('en-US', { maximumFractionDigits: 4 });
    const href = locale === 'en' ? `/token/${token.id}` : localizedHref(locale, `/token/${token.id}`);
    return `<tr>
<td><a href="${esc(href)}">${esc(token.name)}</a></td>
<td>${esc(LEDGER_LABEL[token.ledger])}</td>
<td>${esc(supply)}</td>
<td>${esc(deltaLabel(history.deltas.h24, locale))}</td>
<td>${esc(deltaLabel(history.deltas.d7, locale))}</td>
<td>${esc(deltaLabel(history.deltas.d30, locale))}</td>
<td>${sparkHtml(history.days, locale, `${token.name} ${LEDGER_LABEL[token.ledger]}`)}</td>
</tr>`;
  }).join('');
  return `<section class="daily-trend" aria-label="${esc(copy.classHeading)}">
<h2>${esc(copy.classHeading)}</h2>
<p class="muted">${esc(copy.note)}</p>
<div class="table-wrap"><table>
<tr><th>${esc(copy.token)}</th><th>${esc(copy.ledger)}</th><th>${esc(copy.supply)}</th><th>${esc(copy.h24)}</th><th>${esc(copy.d7)}</th><th>${esc(copy.d30)}</th><th>${esc(copy.trend)}</th></tr>
${rows}
</table></div>
<p class="muted">${esc(copy.json)}: <a href="/api/daily-history">/api/daily-history</a></p>
</section>`;
}
