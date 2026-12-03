// First-party page-view totals. No cookies, no client script, no raw IP, no full user agent.
// Daily aggregates live in memory and, in production, in DATA_DIR/analytics.json on the existing volume.
import { createHash, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RETAIN_DAYS = 120;
const PATH_CAP = 400;
const HOST_CAP = 40;
const NAMED_REFERRERS = new Set(['direct', 'google', 'bing', 'x', 'chatgpt', 'perplexity', 'claude', 'gemini', 'other']);

const AI_RE = /gptbot|chatgpt-user|oai-searchbot|claudebot|claude-user|claude-searchbot|anthropic-ai|perplexitybot|perplexity-user|google-extended|ccbot|amazonbot|bytespider|cohere-ai|\byoubot\b|meta-externalagent|meta-externalfetcher|diffbot|applebot-extended|omgili|imagesiftbot|timpibot/i;
// "bot" as its own token or a product token such as Googlebot/. A phone name like Cubot does not match.
const BOT_RE = /bot\/|\bbot\b|crawler|spider|\bslurp\b|wget\/|curl\/|python-requests|python-urllib|go-http-client|libwww|scrapy|headlesschrome|phantomjs|selenium|puppeteer|ahrefs|semrush|mj12|dotbot|petalbot|uptimerobot|pingdom|statuscake|betteruptime|better-uptime|site24x7|freshping|hetrix|kube-probe|fly-health|flyio-health|health-check|healthcheck|consul health|facebookexternalhit|ia_archiver|dataforseo|bytespider|yandex|baiduspider|duckduckbot|embedly/i;

const SELF_HOSTS = new Set([
  'thereservewatch.com',
  'www.thereservewatch.com',
  'reservewatch.fly.dev',
  'localhost',
  '127.0.0.1',
  '[::1]',
  '::1',
]);

const FILE_NOTE = 'Counts for this process are kept in memory and saved to analytics.json on this machine\'s data directory (the existing Fly volume when DATA_DIR=/data). They survive a restart of this process. They are not shared across machines. fly.toml sets min_machines_running = 1. If more than one machine is running, add the totals. Each response is one process: use machineId and startedAt.';
const MEMORY_NOTE = 'Counts are in memory for this process only and reset when the process exits. This response is one process (machineId and startedAt). If more than one machine is running, add the totals. Production (NODE_ENV=production) also saves analytics.json on the existing data volume so a restart of that machine keeps the totals.';

export interface ViewEvent {
  method: string;
  path: string;
  status: number;
  contentType: unknown;
  userAgent: string;
  referrer: string;
  ip: string;
  purpose?: string;
  at?: Date;
}

export interface DayRow {
  date: string;
  views: number;
  aiCrawlers: number;
  paths: Record<string, number>;
  referrers: Record<string, number>;
  locales: Record<string, number>;
  aiPaths: Record<string, number>;
}

export interface AnalyticsReport {
  version: 1;
  machineId: string;
  startedAt: string;
  persistence: 'file' | 'memory';
  dataFile: string | null;
  saved: boolean;
  days: number;
  from: string;
  to: string;
  totals: { views: number; aiCrawlers: number };
  series: DayRow[];
  note: string;
}

interface DayCounts {
  views: number;
  aiCrawlers: number;
  paths: Record<string, number>;
  referrers: Record<string, number>;
  locales: Record<string, number>;
  aiPaths: Record<string, number>;
}

interface StoreFile {
  version: 1;
  days: Record<string, DayCounts>;
}

interface Cidr { bytes: Uint8Array; bits: number }

export function tokensMatch(provided: string, expected: string): boolean {
  const a = createHash('sha256').update(provided, 'utf8').digest();
  const b = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(a, b);
}

/** True only when a non-empty expected token matches. Empty configuration is never authorized. */
export function analyticsAuthorized(provided: string, expected: string): boolean {
  const match = tokensMatch(provided, expected);
  return expected.length > 0 && match;
}

export function presentedToken(authorization: string | undefined, headerToken: string | undefined): string {
  const auth = authorization?.trim() ?? '';
  const bearer = /^Bearer\s+(\S.*)$/i.exec(auth);
  if (bearer) return bearer[1].trim();
  return (headerToken ?? '').trim();
}

/** Missing or blank query uses 7. A non-integer is null. Values above 120 are capped. */
export function parseDays(raw: unknown): number | null {
  if (raw == null) return 7;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value == null || value === '') return 7;
  if (typeof value !== 'string' || !/^[1-9]\d{0,3}$/.test(value)) return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return null;
  return Math.min(n, RETAIN_DAYS);
}

export function parseIpv4(input: string): Uint8Array | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(input.trim());
  if (!m) return null;
  const bytes = new Uint8Array(4);
  for (let i = 0; i < 4; i++) {
    const n = Number(m[i + 1]);
    if (n > 255) return null;
    bytes[i] = n;
  }
  return bytes;
}

export function parseIpv6(input: string): Uint8Array | null {
  let s = input.trim().toLowerCase();
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  const zone = s.indexOf('%');
  if (zone !== -1) s = s.slice(0, zone);
  if (!s.includes(':')) return null;
  const v4tail = /^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(s);
  if (v4tail) {
    const v4 = parseIpv4(v4tail[2]);
    if (!v4) return null;
    const hi = ((v4[0] << 8) | v4[1]).toString(16);
    const lo = ((v4[2] << 8) | v4[3]).toString(16);
    s = `${v4tail[1]}${hi}:${lo}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const parseGroups = (side: string): string[] | null => {
    if (!side) return [];
    const groups = side.split(':');
    if (groups.some(g => !/^[0-9a-f]{1,4}$/.test(g))) return null;
    return groups;
  };
  const left = parseGroups(halves[0]);
  if (!left) return null;
  if (halves.length === 1) {
    if (left.length !== 8) return null;
    return groupsToBytes(left);
  }
  const right = parseGroups(halves[1]);
  if (!right) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;
  return groupsToBytes([...left, ...Array(missing).fill('0'), ...right]);
}

function groupsToBytes(groups: string[]): Uint8Array {
  const out = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    const n = parseInt(groups[i], 16);
    out[i * 2] = (n >> 8) & 0xff;
    out[i * 2 + 1] = n & 0xff;
  }
  return out;
}

function prefixMatch(ip: Uint8Array, network: Uint8Array, bits: number): boolean {
  if (ip.length !== network.length || bits < 0 || bits > ip.length * 8) return false;
  const full = Math.floor(bits / 8);
  const rem = bits % 8;
  for (let i = 0; i < full; i++) if (ip[i] !== network[i]) return false;
  if (rem === 0) return true;
  const mask = (0xff << (8 - rem)) & 0xff;
  return (ip[full] & mask) === (network[full] & mask);
}

function v4Mapped(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length !== 16) return null;
  for (let i = 0; i < 10; i++) if (bytes[i] !== 0) return null;
  if (bytes[10] !== 0xff || bytes[11] !== 0xff) return null;
  return bytes.subarray(12, 16);
}

function toMapped(v4: Uint8Array): Uint8Array {
  const out = new Uint8Array(16);
  out[10] = 0xff;
  out[11] = 0xff;
  out.set(v4, 12);
  return out;
}

export function parseExcludeList(raw: string | undefined | null): Cidr[] {
  if (!raw) return [];
  const out: Cidr[] = [];
  for (const part of raw.split(',')) {
    const rule = part.trim();
    if (!rule) continue;
    const slash = rule.lastIndexOf('/');
    let addr = rule;
    let bits: number | null = null;
    if (slash > 0) {
      const bitsText = rule.slice(slash + 1);
      if (!/^\d{1,3}$/.test(bitsText)) continue;
      addr = rule.slice(0, slash).trim();
      bits = Number(bitsText);
    }
    const v4 = parseIpv4(addr);
    if (v4) {
      const b = bits ?? 32;
      if (b > 32) continue;
      out.push({ bytes: v4, bits: b });
      continue;
    }
    const v6 = parseIpv6(addr);
    if (!v6) continue;
    const b = bits ?? 128;
    if (b > 128) continue;
    out.push({ bytes: v6, bits: b });
  }
  return out;
}

export function ipExcluded(ip: string, rules: Cidr[]): boolean {
  if (!rules.length) return false;
  const raw = ip.trim();
  if (!raw) return false;
  const v4 = parseIpv4(raw);
  const v6 = v4 ? null : parseIpv6(raw);
  if (!v4 && !v6) return false;
  for (const rule of rules) {
    if (v4 && rule.bytes.length === 4 && prefixMatch(v4, rule.bytes, rule.bits)) return true;
    if (v6 && rule.bytes.length === 16 && prefixMatch(v6, rule.bytes, rule.bits)) return true;
    if (v6 && rule.bytes.length === 4) {
      const asV4 = v4Mapped(v6);
      if (asV4 && prefixMatch(asV4, rule.bytes, rule.bits)) return true;
    }
    if (v4 && rule.bytes.length === 16 && prefixMatch(toMapped(v4), rule.bytes, rule.bits)) return true;
  }
  return false;
}

export function isHtmlContentType(contentType: unknown): boolean {
  const value = Array.isArray(contentType) ? contentType.join(',') : String(contentType ?? '');
  return /^\s*text\/html\b/i.test(value);
}

/** Drop the query string, decode once, and collapse a trailing slash. Null means "do not count". */
export function normalizePath(raw: string): string | null {
  const cut = raw.split('?')[0]?.split('#')[0] ?? '';
  let p = cut;
  try { p = decodeURIComponent(cut); } catch { return null; }
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.replace(/\/{2,}/g, '/');
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  if (p.length > 180) p = p.slice(0, 180);
  if (p.includes('\\') || p.includes('\0') || p.split('/').some(seg => seg === '.' || seg === '..')) return null;
  if (!/^\/[A-Za-z0-9._~/-]*$/.test(p)) return null;
  return p;
}

function excludedPath(p: string): boolean {
  if (p === '/healthz' || p === '/robots.txt' || p === '/sitemap.xml' || p === '/llms.txt' || p === '/llms-full.txt' || p === '/openapi.json') return true;
  if (p === '/api' || p.startsWith('/api/')) return true;
  if (p === '/mcp' || p.startsWith('/mcp/')) return true;
  if (p === '/internal' || p.startsWith('/internal/')) return true;
  if (p.startsWith('/.well-known/')) return true;
  if (p.startsWith('/badge/')) return true;
  if (p.startsWith('/alerts/feed') || p.startsWith('/news/feed')) return true;
  if (/\.(?:png|jpe?g|gif|webp|svg|ico|css|js|map|txt|xml|json|csv|gz|woff2?|webmanifest)$/i.test(p)) return true;
  return false;
}

export function classifyAgent(userAgent: string): 'human' | 'ai' | 'bot' {
  const ua = userAgent.trim();
  if (!ua) return 'bot';
  if (AI_RE.test(ua)) return 'ai';
  if (BOT_RE.test(ua)) return 'bot';
  return 'human';
}

export function localeOf(p: string): 'en' | 'es' | 'ja' | 'ko' {
  const m = /^\/(es|ja|ko)(?:\/|$)/.exec(p);
  if (m?.[1] === 'es' || m?.[1] === 'ja' || m?.[1] === 'ko') return m[1];
  return 'en';
}

function bareHost(host: string): string {
  return host.startsWith('www.') ? host.slice(4) : host;
}

function isGoogleHost(host: string): boolean {
  return host === 'google.com' || host.endsWith('.google.com') || /^google\.(?:co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/.test(host);
}

/** Landing referrer, host only. Same-site and empty are direct. Unknown hosts stay as the hostname. */
export function referrerBucket(referrer: string): string {
  const raw = referrer.trim();
  if (!raw) return 'direct';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let host = '';
  try { host = new URL(withScheme).hostname.toLowerCase().replace(/\.$/, ''); } catch { return 'direct'; }
  if (!host || SELF_HOSTS.has(host)) return 'direct';
  const bare = bareHost(host);
  if (bare === 'gemini.google.com' || bare === 'bard.google.com' || bare === 'copilot.microsoft.com' || bare.endsWith('.copilot.microsoft.com')) return 'gemini';
  if (isGoogleHost(bare)) return 'google';
  if (bare === 'bing.com' || bare.endsWith('.bing.com')) return 'bing';
  if (bare === 'x.com' || bare.endsWith('.x.com') || bare === 't.co' || bare === 'twitter.com' || bare.endsWith('.twitter.com')) return 'x';
  if (bare === 'chatgpt.com' || bare.endsWith('.chatgpt.com') || bare === 'openai.com' || bare.endsWith('.openai.com')) return 'chatgpt';
  if (bare === 'perplexity.ai' || bare.endsWith('.perplexity.ai')) return 'perplexity';
  if (bare === 'claude.ai' || bare.endsWith('.claude.ai') || bare === 'anthropic.com' || bare.endsWith('.anthropic.com')) return 'claude';
  if (parseIpv4(bare) || bare.includes(':') || !/^[a-z0-9.-]{1,253}$/.test(bare) || !bare.includes('.')) return 'other';
  return bare;
}

export interface ClassifiedView {
  kind: 'human' | 'ai' | 'skip';
  path?: string;
  referrer?: string;
  locale?: 'en' | 'es' | 'ja' | 'ko';
}

export function classifyView(event: ViewEvent, excludeRaw: string | undefined): ClassifiedView {
  if (event.method.toUpperCase() !== 'GET') return { kind: 'skip' };
  if (event.status !== 200) return { kind: 'skip' };
  if (!isHtmlContentType(event.contentType)) return { kind: 'skip' };
  if (/prefetch/i.test(event.purpose ?? '')) return { kind: 'skip' };
  const p = normalizePath(event.path);
  if (!p || excludedPath(p)) return { kind: 'skip' };
  const agent = classifyAgent(event.userAgent);
  if (agent === 'bot') return { kind: 'skip' };
  if (ipExcluded(event.ip, parseExcludeList(excludeRaw))) return { kind: 'skip' };
  if (agent === 'ai') return { kind: 'ai', path: p };
  return { kind: 'human', path: p, referrer: referrerBucket(event.referrer), locale: localeOf(p) };
}

function utcDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function shiftDay(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000).toISOString().slice(0, 10);
}

function emptyCounts(): DayCounts {
  return { views: 0, aiCrawlers: 0, paths: {}, referrers: {}, locales: {}, aiPaths: {} };
}

function bump(map: Record<string, number>, key: string, cap: number) {
  if (map[key] == null && Object.keys(map).length >= cap) key = 'other';
  map[key] = (map[key] ?? 0) + 1;
}

function bumpReferrer(map: Record<string, number>, key: string) {
  if (!NAMED_REFERRERS.has(key) && map[key] == null) {
    let custom = 0;
    for (const k of Object.keys(map)) if (!NAMED_REFERRERS.has(k)) custom++;
    if (custom >= HOST_CAP) key = 'other';
  }
  map[key] = (map[key] ?? 0) + 1;
}

function copyRow(date: string, day: DayCounts | undefined): DayRow {
  const src = day ?? emptyCounts();
  return {
    date,
    views: src.views,
    aiCrawlers: src.aiCrawlers,
    paths: { ...src.paths },
    referrers: { ...src.referrers },
    locales: { ...src.locales },
    aiPaths: { ...src.aiPaths },
  };
}

export interface AnalyticsOptions {
  dir?: string;
  persist?: boolean;
  now?: () => Date;
  excludeIps?: () => string | undefined;
  machineId?: string;
  startedAt?: Date;
}

export interface AnalyticsCounter {
  note(event: ViewEvent): void;
  report(days: number, now?: Date): AnalyticsReport;
  flush(): void;
  reset(): void;
  filePath(): string | null;
}

export function createAnalytics(options: AnalyticsOptions = {}): AnalyticsCounter {
  const persist = options.persist === true && !!options.dir;
  const file = persist && options.dir ? path.join(options.dir, 'analytics.json') : null;
  const now = options.now ?? (() => new Date());
  const machineId = options.machineId || process.env.FLY_MACHINE_ID || os.hostname();
  const startedAt = (options.startedAt ?? now()).toISOString();
  const days = new Map<string, DayCounts>();
  let saved = false;
  let timer: NodeJS.Timeout | null = null;

  function prune(today: string) {
    const cutoff = shiftDay(today, -(RETAIN_DAYS - 1));
    for (const key of days.keys()) if (key < cutoff) days.delete(key);
  }

  function load() {
    if (!file) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<StoreFile>;
      if (parsed.version !== 1 || !parsed.days || typeof parsed.days !== 'object') return;
      for (const [date, row] of Object.entries(parsed.days)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !row || typeof row !== 'object') continue;
        days.set(date, {
          views: num(row.views),
          aiCrawlers: num(row.aiCrawlers),
          paths: countMap(row.paths),
          referrers: countMap(row.referrers),
          locales: countMap(row.locales),
          aiPaths: countMap(row.aiPaths),
        });
      }
      saved = true;
    } catch { /* missing or unreadable: start from empty memory */ }
  }

  function schedule() {
    if (!file) return;
    if (timer) return;
    timer = setTimeout(() => { timer = null; flush(); }, 30_000);
    timer.unref?.();
  }

  function flush() {
    if (!file || !options.dir) return;
    const body: StoreFile = { version: 1, days: Object.fromEntries([...days.entries()].sort(([a], [b]) => a < b ? -1 : 1)) };
    const text = JSON.stringify(body);
    try {
      fs.mkdirSync(options.dir, { recursive: true });
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, text);
      fs.renameSync(tmp, file);
      saved = true;
    } catch (e) {
      saved = false;
      console.warn('[analytics] save failed', (e as Error).message);
    }
  }

  function note(event: ViewEvent) {
    const kind = classifyView(event, options.excludeIps?.());
    if (kind.kind === 'skip' || !kind.path) return;
    const at = event.at ?? now();
    const date = utcDay(at);
    let row = days.get(date);
    if (!row) { row = emptyCounts(); days.set(date, row); }
    if (kind.kind === 'ai') {
      row.aiCrawlers += 1;
      bump(row.aiPaths, kind.path, PATH_CAP);
    } else {
      row.views += 1;
      bump(row.paths, kind.path, PATH_CAP);
      bumpReferrer(row.referrers, kind.referrer ?? 'direct');
      row.locales[kind.locale ?? 'en'] = (row.locales[kind.locale ?? 'en'] ?? 0) + 1;
    }
    prune(date);
    schedule();
  }

  function report(window: number, at?: Date): AnalyticsReport {
    const end = utcDay(at ?? now());
    const n = Math.min(Math.max(1, window), RETAIN_DAYS);
    const start = shiftDay(end, -(n - 1));
    const series: DayRow[] = [];
    let views = 0;
    let aiCrawlers = 0;
    for (let i = 0; i < n; i++) {
      const date = shiftDay(start, i);
      const row = copyRow(date, days.get(date));
      views += row.views;
      aiCrawlers += row.aiCrawlers;
      series.push(row);
    }
    return {
      version: 1,
      machineId,
      startedAt,
      persistence: file ? 'file' : 'memory',
      dataFile: file ? 'analytics.json' : null,
      saved: file ? saved : false,
      days: n,
      from: start,
      to: end,
      totals: { views, aiCrawlers },
      series,
      note: file ? FILE_NOTE : MEMORY_NOTE,
    };
  }

  function reset() {
    days.clear();
    saved = false;
    if (timer) { clearTimeout(timer); timer = null; }
  }

  load();
  return { note, report, flush, reset, filePath: () => file };
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function countMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [key, n] of Object.entries(value as Record<string, unknown>)) {
    if (typeof key !== 'string' || key.length > 180) continue;
    const count = num(n);
    if (count > 0) out[key] = count;
  }
  return out;
}

let active: AnalyticsCounter | null = null;

export function shouldPersistAnalytics(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.ANALYTICS_PERSIST === '1';
}

/** Bind the process counter to the app data directory. The first call wins. */
export function useAnalyticsDir(dir: string): void {
  if (active) return;
  active = createAnalytics({
    dir,
    persist: shouldPersistAnalytics(),
    excludeIps: () => process.env.ANALYTICS_EXCLUDE_IPS,
  });
}

function current(): AnalyticsCounter {
  if (!active) useAnalyticsDir(process.env.DATA_DIR || path.resolve('data'));
  return active!;
}

export function notePageView(event: ViewEvent): void {
  try { current().note(event); } catch { /* a counting failure must not surface on the request */ }
}

export function analyticsReport(days: number): AnalyticsReport {
  return current().report(days);
}

export function flushAnalytics(): void {
  try { current().flush(); } catch { /* shutdown still proceeds */ }
}

export function resetAnalyticsForTests(): void {
  current().reset();
}
