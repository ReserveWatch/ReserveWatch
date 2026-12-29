// "Cite this day": one dated, signed reading per token and UTC day, built from the saved daily history.
// Facts only. Every figure is a public ledger reading. No grade, score, seal, tick or safe/unsafe wording,
// no claim about a vault, a reserve or an audit, and supply is never summed across ledgers.
// A missing figure is "Not measured". Signatures reuse the weekly snapshot key (src/signing.ts).
import { createHash } from 'node:crypto';
import { nameWithCode } from './ledgers/registry.js';
import { canonicalJson } from './vaults/snapshots.js';
import { signBytes, signingKeyFromEnv } from './signing.js';
import type { DailyPoint } from './history.js';
import type { DailyReading } from './daily-log.js';

export const TOKEN_DAY_SCHEMA = 'reservewatch.token-day/1';
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TOKEN_DAY_NOTICE = 'Public ledger reading. ReserveWatch has not audited any vault. Not proof of reserves, not investment, financial, legal, or tax advice.';

export type DayLedger = 'xrpl' | 'solana' | 'stellar' | 'ethereum';
export const LEDGER_NAME: Record<DayLedger, string> = { xrpl: 'XRPL', solana: 'Solana', stellar: 'Stellar', ethereum: 'Ethereum' };

export interface DayTokenInfo { id: string; name: string; displayCode: string; ledger: DayLedger }

const FLAG_LABEL: Record<string, string> = {
  freeze: 'Freeze',
  freezeable: 'Freeze ability',
  clawback: 'Clawback',
  mintAuthority: 'Mint authority',
  permanentDelegate: 'Permanent delegate',
  pause: 'Pause ability',
  paused: 'Paused',
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const num = (n: number | null | undefined, d = 4) => n == null || !Number.isFinite(n) ? 'Not measured' : n.toLocaleString('en-US', { maximumFractionDigits: d });

/** True only for a real calendar date written YYYY-MM-DD. */
export function validDay(day: string): boolean {
  if (!DAY_RE.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

/** The saved point for one day, or undefined. Only days in the saved daily series have a page. */
export function pointForDay(days: DailyPoint[], day: string): DailyPoint | undefined {
  return days.find(point => point.day === day);
}

/** Convert a recorded daily-history row into the cite-this-day point. Missing figures stay null. */
export function pointFromDailyReading(row: DailyReading): DailyPoint {
  const flags: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(row.flags ?? {})) {
    if (typeof value === 'boolean') flags[key] = value;
  }
  return {
    day: row.day,
    at: row.at,
    supply: row.supply,
    supplyOz: row.supplyOz,
    holders: row.holders,
    trustlines: null,
    flags,
    pegPct: null,
    liquidityUsd: row.liquidityUsd,
    pegGrade: 'na',
  };
}

export function neighbourDays(days: DailyPoint[], day: string): { prev: string | null; next: string | null; latest: string | null } {
  const list = days.map(point => point.day).filter(validDay).sort();
  const i = list.indexOf(day);
  return { prev: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null, latest: list.at(-1) ?? null };
}

export interface TokenDayRecord {
  schema: string;
  tokenId: string;
  tokenName: string;
  displayCode: string;
  ledger: DayLedger;
  day: string;
  /** ISO time of the last ledger reading saved for this UTC day. */
  readAt: string;
  /** Circulating supply in token units, one ledger only. null is Not measured. */
  circulatingSupply: number | null;
  supplyUnit: string;
  /** Troy ounces the token count stands for at the issuer's stated unit, when the unit is known. */
  supplyTroyOz: number | null;
  holders: number | null;
  trustlines: number | null;
  /** On-ledger issuer control flags that were read that day. Each is true or false as read. */
  issuerControlFlags: Record<string, boolean>;
  source: string;
  notice: string;
}

export function tokenDayRecord(token: DayTokenInfo, point: DailyPoint, siteUrl: string): TokenDayRecord {
  return {
    schema: TOKEN_DAY_SCHEMA,
    tokenId: token.id,
    tokenName: token.name,
    displayCode: token.displayCode,
    ledger: token.ledger,
    day: point.day,
    readAt: point.at,
    circulatingSupply: point.supply ?? null,
    supplyUnit: token.displayCode,
    supplyTroyOz: point.supplyOz ?? null,
    holders: point.holders ?? null,
    trustlines: point.trustlines ?? null,
    issuerControlFlags: Object.fromEntries(Object.entries(point.flags ?? {}).filter(([, v]) => typeof v === 'boolean')) as Record<string, boolean>,
    source: `${siteUrl}/token/${token.id}/on/${point.day}`,
    notice: TOKEN_DAY_NOTICE,
  };
}

/** The exact bytes that are hashed and signed: canonical JSON, keys sorted at every level. */
export function tokenDayText(record: TokenDayRecord): string { return canonicalJson(record); }
export const tokenDaySha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

/** Detached Ed25519 signature, one line of Base64. null when SNAPSHOT_SIGNING_KEY is not set on this host. */
export function tokenDaySig(text: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const key = signingKeyFromEnv(env);
  return key ? signBytes(text, key) + '\n' : null;
}

export function dayPath(tokenId: string, day: string): string { return `/token/${tokenId}/on/${day}`; }

export function dayTitle(code: string, ledger: DayLedger, day: string): string {
  const title = `${code.slice(0, 16)} on ${LEDGER_NAME[ledger]}, ${day} · ReserveWatch`;
  return title.length <= 60 ? title : `${code.slice(0, 10)} reading, ${day} · ReserveWatch`;
}

export function dayDescription(record: TokenDayRecord): string {
  return `${record.displayCode} on ${LEDGER_NAME[record.ledger]}: circulating supply ${record.circulatingSupply == null ? 'not measured' : num(record.circulatingSupply, 2)} on ${record.day}, signed and dated. Not a vault check.`.slice(0, 200);
}

export function citationText(record: TokenDayRecord, siteUrl: string): string {
  const label = nameWithCode(record.tokenName, record.displayCode);
  return `ReserveWatch, "${label} on ${LEDGER_NAME[record.ledger]}: reading for ${record.day}", ${siteUrl}${dayPath(record.tokenId, record.day)}, retrieved [date you retrieved it].`;
}

export interface DayPageInput {
  record: TokenDayRecord;
  sha256: string;
  /** Base64 signature without the newline, or null when this host has no signing key. */
  signature: string | null;
  siteUrl: string;
  /** True when this UTC day has not ended, so the reading can still change. */
  openDay: boolean;
  prev: string | null;
  next: string | null;
  /** When set, the page says this reading came from the daily-history log, not a weekly snapshot. */
  dailyHistory?: boolean;
}

/** Page body. The caller wraps it in the site chrome with noindex and a self canonical. */
export function dayBodyHtml(i: DayPageInput): string {
  const r = i.record;
  const ledger = LEDGER_NAME[r.ledger];
  const label = esc(nameWithCode(r.tokenName, r.displayCode));
  const base = `${i.siteUrl}${dayPath(r.tokenId, r.day)}`;
  const flags = Object.entries(r.issuerControlFlags);
  const flagRows = flags.length
    ? flags.map(([k, v]) => `<tr><td>${esc(FLAG_LABEL[k] ?? k)}</td><td>${v ? 'Yes' : 'No'}</td></tr>`).join('')
    : '<tr><td colspan="2">Not measured</td></tr>';
  const cite = citationText(r, i.siteUrl);
  const md = `[${r.displayCode} on ${ledger}, ${r.day}](${base})`;
  const html = `<a href="${base}">${r.displayCode} on ${ledger}, ${r.day} (ReserveWatch)</a>`;
  const nav = [
    i.prev ? `<a href="${dayPath(r.tokenId, i.prev)}">Earlier: ${esc(i.prev)}</a>` : '',
    i.next ? `<a href="${dayPath(r.tokenId, i.next)}">Later: ${esc(i.next)}</a>` : '',
    `<a href="/token/${esc(r.tokenId)}">Current reading</a>`,
    `<a href="/api/history/${esc(r.tokenId)}">History JSON</a>`,
  ].filter(Boolean).join(' · ');
  const sigBlock = i.signature
    ? `<p>SHA-256 of the JSON bytes: <code>${esc(i.sha256)}</code></p>
<p>Ed25519 signature (Base64): <code class="scrollcode">${esc(i.signature)}</code></p>
<p>Files: <a href="${dayPath(r.tokenId, r.day)}.json">${esc(dayPath(r.tokenId, r.day))}.json</a> · <a href="${dayPath(r.tokenId, r.day)}.json.sig">.sig</a> · public key <a href="/.well-known/reservewatch-snapshot-key">/.well-known/reservewatch-snapshot-key</a> · <a href="/developers#verify-signatures">how to verify</a>. The signature covers the exact bytes of the .json file.</p>`
    : `<p>SHA-256 of the JSON bytes: <code>${esc(i.sha256)}</code></p>
<p>This host has no signature for this day right now. The hash still identifies the file: <a href="${dayPath(r.tokenId, r.day)}.json">${esc(dayPath(r.tokenId, r.day))}.json</a>.</p>`;
  return `<div class="legal legal-wide"><h1>${label} on ${esc(ledger)}: reading for ${esc(r.day)}</h1>
<p class="answer">On ${esc(r.day)} the last saved ${esc(ledger)} reading shows circulating supply of ${r.circulatingSupply == null ? 'Not measured' : esc(num(r.circulatingSupply, 2)) + ' ' + esc(r.displayCode)}. It was read at ${esc(r.readAt)}. This ledger is not added to any other.</p>
${i.dailyHistory ? '<p class="notice">This page is a recorded daily-history reading for this UTC day. It is not a weekly snapshot, and it is not a reconstructed or backfilled figure.</p>' : ''}
${i.openDay ? '<p class="muted">This UTC day is still open. The reading can change until 00:00 UTC. Cite it after the day ends.</p>' : ''}
<div class="table-wrap"><table>
<tr><th>Fact</th><th>Reading</th></tr>
<tr><td>Token</td><td>${label}</td></tr>
<tr><td>Ledger</td><td>${esc(ledger)}</td></tr>
<tr><td>UTC day</td><td>${esc(r.day)}</td></tr>
<tr><td>Read at</td><td>${esc(r.readAt)}</td></tr>
<tr><td>Circulating supply</td><td>${r.circulatingSupply == null ? 'Not measured' : esc(num(r.circulatingSupply)) + ' ' + esc(r.displayCode)}</td></tr>
<tr><td>Troy ounces at the issuer's stated unit</td><td>${r.supplyTroyOz == null ? 'Not measured' : esc(num(r.supplyTroyOz))}</td></tr>
<tr><td>Holders</td><td>${r.holders == null ? 'Not measured' : esc(num(r.holders, 0))}</td></tr>
<tr><td>Trust lines</td><td>${r.trustlines == null ? 'Not measured' : esc(num(r.trustlines, 0))}</td></tr>
</table></div>
<h2>Issuer controls read that day</h2>
<div class="table-wrap"><table><tr><th>Control</th><th>Present on the ledger</th></tr>${flagRows}</table></div>
<h2>Signed record</h2>
${sigBlock}
<h2>How to cite</h2>
<p>Cite the date, the ledger and this link. Use the signed JSON file when the exact bytes matter.</p>
<p><b>Text</b></p><pre class="scrollcode"><code>${esc(cite)}</code></pre>
<p><b>Markdown</b></p><pre class="scrollcode"><code>${esc(md)}</code></pre>
<p><b>HTML</b></p><pre class="scrollcode"><code>${esc(html)}</code></pre>
<p class="muted">${nav}</p>
<p class="muted">${esc(TOKEN_DAY_NOTICE)} A figure that was not read is shown as Not measured. <a href="/license">Data license</a> · <a href="/methodology">Methodology</a></p></div>`;
}
