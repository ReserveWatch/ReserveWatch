// Citable daily snapshots of Vault reserves readings, plus a deterministic hash of the current reading.
// Files live in DATA_DIR (the existing data volume), next to the other vaults-*.json files. They never
// touch src/content/snapshots.ts (the weekly token snapshots).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { VaultsSnapshot } from './read.js';
import type { VaultsNetwork } from './parse.js';
import { rwaLoan } from './parse.js';
import { VAULTS_METHOD_VERSION } from './method.js';
import { copyrightLine, licenseField, noteField } from './licence.js';
import { signBytes, signingKeyFromEnv } from '../signing.js';

/**
 * /2 (2026-12): structured CC-BY-4.0 `license` object, `copyright`, and the compact no-reliance `note`.
 * Files already published under /1 are never rewritten; the hash chain links /1 and /2 files unchanged.
 */
export const DAILY_SCHEMA = 'reservewatch.vault-reserves.daily/2';
/** Daily files kept on disk. Older ones are removed so the volume does not fill up. */
export const DAILY_KEEP = 120;

/** JSON with object keys sorted at every level: the same data always gives the same bytes. */
export function canonicalJson(v: unknown): string {
  return JSON.stringify(sortKeys(v));
}
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(o).sort().filter(k => o[k] !== undefined).map(k => [k, sortKeys(o[k])]));
  }
  return v;
}
export const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/**
 * The reading body that is hashed: ledger facts only, sorted by id. Read time and errors are left
 * out, so two reads of the same ledger give the same hash.
 */
export function readingBody(s: VaultsSnapshot) {
  return {
    chain: 'xrpl',
    network: s.network,
    ledgerIndex: s.ledgerIndex,
    complete: s.complete,
    methodology: VAULTS_METHOD_VERSION,
    amendments: s.amendments.map(a => ({ name: a.name, enabled: a.enabled })),
    vaults: byId(s.vaults),
    brokers: byId(s.brokers),
    loans: byId(s.loans).map(l => ({ ...l, status: l.status })),
  };
}
/** Deterministic SHA-256 of the current reading (see readingBody). */
export const readingHash = (s: VaultsSnapshot) => sha256(canonicalJson(readingBody(s)));

export interface DailyIndexEntry { date: string; sha256: string; prevSha256: string | null; ledgerIndex: number | null; bytes: number }

const dailyDir = (dir: string, n: VaultsNetwork) => path.join(dir, `vaults-daily-${n}`);
const indexPath = (dir: string, n: VaultsNetwork) => path.join(dailyDir(dir, n), 'index.json');
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function listDaily(dir: string, n: VaultsNetwork): DailyIndexEntry[] {
  try { return JSON.parse(fs.readFileSync(indexPath(dir, n), 'utf8')) as DailyIndexEntry[]; } catch { return []; }
}
/** Exact bytes of a published daily file (the bytes the sha256 was computed over). */
export function readDaily(dir: string, n: VaultsNetwork, date: string): string | null {
  if (!DATE_RE.test(date)) return null;
  try { return fs.readFileSync(path.join(dailyDir(dir, n), `${date}.json`), 'utf8'); } catch { return null; }
}
/** Detached Ed25519 signature (Base64 line) of a published daily file, if one has been written. */
export function readDailySig(dir: string, n: VaultsNetwork, date: string): string | null {
  if (!DATE_RE.test(date)) return null;
  try { return fs.readFileSync(path.join(dailyDir(dir, n), `${date}.json.sig`), 'utf8'); } catch { return null; }
}
/** Write a detached signature over the exact bytes of an already-published daily file. Does not change the file or the hash chain. */
export function signDailyFile(dir: string, n: VaultsNetwork, date: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const key = signingKeyFromEnv(env);
  const text = readDaily(dir, n, date);
  if (!key || text == null) return false;
  const sig = signBytes(text, key);
  const file = path.join(dailyDir(dir, n), `${date}.json.sig`);
  fs.writeFileSync(file + '.tmp', sig + '\n');
  fs.renameSync(file + '.tmp', file);
  return true;
}
/** Sign any on-disk daily files that do not yet have a .sig, once a signing key is present. */
export function signMissingDaily(dir: string, n: VaultsNetwork, env: NodeJS.ProcessEnv = process.env): number {
  if (!signingKeyFromEnv(env)) return 0;
  let signed = 0;
  for (const e of listDaily(dir, n)) {
    if (readDaily(dir, n, e.date) == null) continue;
    if (readDailySig(dir, n, e.date) != null) continue;
    if (signDailyFile(dir, n, e.date, env)) signed++;
  }
  return signed;
}

/** Build one day's file. prevSha256 links it to the day before (a hash chain). */
export function buildDaily(s: VaultsSnapshot, date: string, prevSha256: string | null, env: NodeJS.ProcessEnv = process.env): { text: string; sha256: string } {
  const body = {
    schema: DAILY_SCHEMA,
    date,
    readAt: s.updatedAt,
    prevSha256,
    readingSha256: readingHash(s),
    license: licenseField(date.slice(0, 4), env),
    copyright: copyrightLine(date.slice(0, 4), env),
    note: noteField(),
    ...readingBody(s),
    loansRwa: byId(s.loans).map(l => rwaLoan(l, s.network)),
    events: s.events.slice(0, 500),
  };
  const text = canonicalJson(body);
  return { text, sha256: sha256(text) };
}

/**
 * Publish today's file (UTC date) once, from a complete reading only (quality gate). Returns the new
 * index entry, or null when today's file already exists or the reading is incomplete. A published file
 * is never rewritten or backfilled.
 */
export function publishDaily(dir: string, s: VaultsSnapshot): DailyIndexEntry | null {
  if (!s.complete || s.ledgerIndex == null) return null;
  const date = s.updatedAt.slice(0, 10);
  const idx = listDaily(dir, s.network);
  if (idx.some(e => e.date === date)) return null;
  const prev = idx.length ? idx[idx.length - 1] : null;
  if (prev && prev.date > date) return null;
  const { text, sha256: h } = buildDaily(s, date, prev?.sha256 ?? null);
  const d = dailyDir(dir, s.network);
  fs.mkdirSync(d, { recursive: true });
  const file = path.join(d, `${date}.json`);
  fs.writeFileSync(file + '.tmp', text);
  fs.renameSync(file + '.tmp', file);
  try { signDailyFile(dir, s.network, date); } catch { /* signing is optional; the hash chain does not depend on it */ }
  const entry: DailyIndexEntry = { date, sha256: h, prevSha256: prev?.sha256 ?? null, ledgerIndex: s.ledgerIndex, bytes: Buffer.byteLength(text) };
  const next = [...idx, entry];
  // Retention: the oldest files are removed; their index rows stay so the chain remains checkable.
  for (const old of next.slice(0, Math.max(0, next.length - DAILY_KEEP))) {
    try { fs.unlinkSync(path.join(d, `${old.date}.json`)); } catch { /* already gone */ }
  }
  fs.writeFileSync(indexPath(dir, s.network) + '.tmp', JSON.stringify(next));
  fs.renameSync(indexPath(dir, s.network) + '.tmp', indexPath(dir, s.network));
  return entry;
}

/**
 * Check the published hash chain: each index row links to the row before, and each file still on disk
 * hashes to its row and carries the same prevSha256. Works across schema versions (/1 and /2 files):
 * the chain only uses the bytes of each file, never its field layout.
 */
export function verifyChain(dir: string, n: VaultsNetwork): { ok: boolean; checked: number; problems: string[] } {
  const idx = listDaily(dir, n);
  const problems: string[] = [];
  let checked = 0;
  idx.forEach((e, i) => {
    const prev = i ? idx[i - 1].sha256 : null;
    if (e.prevSha256 !== prev) problems.push(`${e.date}: prevSha256 does not match ${i ? idx[i - 1].date : 'start'}`);
    const text = readDaily(dir, n, e.date);
    if (text == null) return;
    checked++;
    if (sha256(text) !== e.sha256) problems.push(`${e.date}: file bytes do not match sha256`);
    try {
      const body = JSON.parse(text) as { prevSha256?: string | null; date?: string };
      if ((body.prevSha256 ?? null) !== e.prevSha256) problems.push(`${e.date}: file prevSha256 differs from index`);
      if (body.date !== e.date) problems.push(`${e.date}: file date differs`);
    } catch { problems.push(`${e.date}: not JSON`); }
  });
  return { ok: problems.length === 0, checked, problems };
}
