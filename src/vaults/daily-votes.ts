// One daily yes-vote count per tracked XRPL amendment, stored on DATA_DIR.
// A day is written only from a real reading. Missing days are left blank. Nothing is backfilled.
import fs from 'node:fs';
import path from 'node:path';
import type { VoteCount } from './votes.js';

export interface DailyVotePoint {
  day: string;
  at: string;
  amendment: string;
  yes: number;
  validators: number;
  needed: number;
}

export interface DailyVoteFile {
  version: 1;
  /** UTC date of the first reading written to this file. Null until a reading is stored. */
  recordingStarted: string | null;
  updatedAt: string | null;
  points: DailyVotePoint[];
}

const FILE = 'vaults-daily-votes.json';
const fileOf = (dir: string) => path.join(dir, FILE);

const empty = (): DailyVoteFile => ({ version: 1, recordingStarted: null, updatedAt: null, points: [] });

export function loadDailyVotes(dir: string | null | undefined): DailyVoteFile {
  if (!dir) return empty();
  try {
    const raw = JSON.parse(fs.readFileSync(fileOf(dir), 'utf8')) as DailyVoteFile;
    if (!raw || raw.version !== 1 || !Array.isArray(raw.points)) return empty();
    return {
      version: 1,
      recordingStarted: typeof raw.recordingStarted === 'string' ? raw.recordingStarted : null,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
      points: raw.points.filter(p => p && typeof p.day === 'string' && typeof p.amendment === 'string' && Number.isInteger(p.yes)),
    };
  } catch {
    return empty();
  }
}

function save(dir: string, file: DailyVoteFile) {
  fs.mkdirSync(dir, { recursive: true });
  const tmp = fileOf(dir) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(file));
  fs.renameSync(tmp, fileOf(dir));
}

/** Record today's measured counts. A later reading on the same UTC day replaces that day's row. Unmeasured counts are skipped. */
export function recordDailyVotes(counts: VoteCount[], opts: { dir?: string | null; now?: string } = {}): DailyVoteFile {
  const dir = opts.dir;
  const store = loadDailyVotes(dir);
  if (!dir) return store;
  const now = opts.now ?? new Date().toISOString();
  const day = now.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return store;
  let wrote = false;
  for (const c of counts) {
    if (c.yes === null || c.validators === null || c.needed === null) continue;
    const point: DailyVotePoint = { day, at: now, amendment: c.name, yes: c.yes, validators: c.validators, needed: c.needed };
    const idx = store.points.findIndex(p => p.day === day && p.amendment === c.name);
    if (idx >= 0) store.points[idx] = point;
    else store.points.push(point);
    wrote = true;
  }
  if (!wrote) return store;
  store.points.sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.amendment.localeCompare(b.amendment));
  if (!store.recordingStarted) store.recordingStarted = day;
  store.updatedAt = now;
  try { save(dir, store); } catch { /* read-only volume */ }
  return store;
}

export function dailyVotesCsv(file: DailyVoteFile): string {
  const lines = ['day,amendment,yes_votes,validators_heard,votes_needed,recorded_at_utc'];
  for (const p of file.points) {
    lines.push([p.day, p.amendment, p.yes, p.validators, p.needed, p.at].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Server-rendered chart. Fewer than two recorded days for an amendment is stated, not drawn as a guessed line. */
export function dailyVoteChart(file: DailyVoteFile, amendments: string[]): string {
  if (!file.points.length) {
    return '<p>No daily vote reading has been recorded yet. The first real reading will start the series. Earlier days are not filled in.</p>';
  }
  const started = file.recordingStarted ? ` Daily vote recording started on ${esc(file.recordingStarted)}.` : '';
  const blocks = amendments.map(name => {
    const pts = file.points.filter(p => p.amendment === name).sort((a, b) => a.day < b.day ? -1 : 1);
    if (pts.length < 2) {
      const only = pts[0] ? ` One reading is on file for ${esc(pts[0].day)}: ${pts[0].yes} yes votes.` : ' No reading is on file yet.';
      return `<figure><figcaption><code>${esc(name)}</code></figcaption><p class="muted">History building.${only} A line is drawn only after two recorded days.</p></figure>`;
    }
    const w = 320;
    const h = 72;
    const pad = 4;
    const values = pts.map(p => p.yes);
    const min = Math.min(...values, 0);
    const max = Math.max(...values, ...pts.map(p => p.needed));
    const span = max - min || 1;
    const coords = pts.map((p, i) => {
      const x = pad + (i / (pts.length - 1)) * (w - pad * 2);
      const y = pad + (1 - (p.yes - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const caption = pts.map(p => `${p.day} ${p.yes}`).join(', ');
    return `<figure><figcaption><code>${esc(name)}</code> yes votes</figcaption><svg class="spark" role="img" aria-label="${esc(name)} yes votes: ${esc(caption)}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><polyline fill="none" stroke="currentColor" points="${coords}"></polyline></svg><p class="meter-cap">${esc(caption)}</p></figure>`;
  }).join('');
  return `<p>Each point is a recorded yes-vote count for that UTC day. Days without a reading are omitted.${started}</p>${blocks}`;
}
