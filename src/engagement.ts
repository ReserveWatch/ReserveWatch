// First-party engagement totals. No cookies, no localStorage, no fingerprint.
// The page script reports visible time, max scroll depth, and link/button clicks
// once when the page is hidden. The server stores daily aggregates per path.

export const TIME_CAP_MS = 30 * 60 * 1000;
/** Inclusive upper edges in milliseconds. The last bucket is capped at 30 minutes. */
export const TIME_BUCKET_EDGES_MS = [5_000, 10_000, 15_000, 30_000, 45_000, 60_000, 90_000, 120_000, 180_000, 300_000, 600_000, 900_000, 1_800_000] as const;
export const TIME_BUCKET_LABELS = ['0-5s', '5-10s', '10-15s', '15-30s', '30-45s', '45-60s', '60-90s', '90-120s', '2-3m', '3-5m', '5-10m', '10-15m', '15-30m'] as const;
export const SCROLL_BUCKETS = ['below25', 'd25', 'd50', 'd75', 'd100'] as const;
export const CLICK_KEY_CAP = 40;
export const CLICKS_PER_VIEW_CAP = 20;
export const ENGAGE_PAGE_CAP = 400;

export type ClickKind = 'internal' | 'external' | 'button';
export type ScrollBucket = typeof SCROLL_BUCKETS[number];

export interface ClickHit {
  kind: ClickKind;
  key: string;
  n: number;
}

export interface EngageSample {
  path: string;
  ms: number;
  scroll: number;
  clicks: ClickHit[];
}

export interface PageEngage {
  n: number;
  sumMs: number;
  buckets: number[];
  scroll: Record<ScrollBucket, number>;
  clicks: Record<string, number>;
}

export interface PageEngageReport {
  samples: number;
  sumMs: number;
  avgMs: number | null;
  medianMs: number | null;
  buckets: Record<string, number>;
  scroll: {
    below25: number;
    d25: number;
    d50: number;
    d75: number;
    d100: number;
    reached25: number;
    reached50: number;
    reached75: number;
    reached100: number;
  };
  clicks: Array<{ key: string; kind: ClickKind; id: string; count: number }>;
}

export const CAMPAIGN_SRCS = ['bsky', 'yt', 'email', 'x', 'li', 'other'] as const;
export type CampaignSrc = typeof CAMPAIGN_SRCS[number];
const CAMPAIGN_SRC_SET = new Set<string>(CAMPAIGN_SRCS);
export const CAMPAIGN_POST_CAP = 200;

export interface CampaignTag {
  src: CampaignSrc;
  post: string | null;
}

export type BeaconParse =
  | { kind: 'view'; path: string; referrer: string; src: string; post: string }
  | { kind: 'engage'; sample: EngageSample }
  | { kind: 'ignore' };

/** Allowlisted campaign source. Unknown values become other. Invalid post slugs are dropped. */
export function parseCampaign(srcRaw: unknown, postRaw: unknown): CampaignTag | null {
  if (typeof srcRaw !== 'string') return null;
  const srcIn = srcRaw.trim().toLowerCase().slice(0, 40);
  if (!srcIn) return null;
  const src: CampaignSrc = CAMPAIGN_SRC_SET.has(srcIn) ? srcIn as CampaignSrc : 'other';
  let post: string | null = null;
  if (typeof postRaw === 'string') {
    const slug = postRaw.trim().toLowerCase();
    if (/^[a-z0-9-]{1,24}$/.test(slug)) post = slug;
  }
  return { src, post };
}

export function campaignPostKey(src: string, post: string): string {
  return `${src}:${post}`;
}

export function emptyPageEngage(): PageEngage {
  return {
    n: 0,
    sumMs: 0,
    buckets: TIME_BUCKET_EDGES_MS.map(() => 0),
    scroll: { below25: 0, d25: 0, d50: 0, d75: 0, d100: 0 },
    clicks: {},
  };
}

export function timeBucketIndex(ms: number): number {
  const capped = capMs(ms);
  for (let i = 0; i < TIME_BUCKET_EDGES_MS.length; i++) {
    if (capped < TIME_BUCKET_EDGES_MS[i]!) return i;
  }
  return TIME_BUCKET_EDGES_MS.length - 1;
}

export function capMs(ms: number): number {
  if (!Number.isFinite(ms) || ms < 0) return 0;
  return Math.min(TIME_CAP_MS, Math.round(ms));
}

export function scrollBucket(depth: number): ScrollBucket {
  const n = Number.isFinite(depth) ? Math.max(0, Math.min(100, Math.round(depth))) : 0;
  if (n >= 100) return 'd100';
  if (n >= 75) return 'd75';
  if (n >= 50) return 'd50';
  if (n >= 25) return 'd25';
  return 'below25';
}

export function clickStoreKey(kind: ClickKind, key: string): string {
  const prefix = kind === 'internal' ? 'i' : kind === 'external' ? 'e' : 'b';
  return `${prefix}:${key}`;
}

export function parseClickStoreKey(stored: string): { kind: ClickKind; id: string } | null {
  if (stored.startsWith('i:')) return { kind: 'internal', id: stored.slice(2) };
  if (stored.startsWith('e:')) return { kind: 'external', id: stored.slice(2) };
  if (stored.startsWith('b:')) return { kind: 'button', id: stored.slice(2) };
  return null;
}

function clickKindOf(raw: unknown): ClickKind | null {
  if (raw === 'i' || raw === 'internal' || raw === 0) return 'internal';
  if (raw === 'e' || raw === 'external' || raw === 1) return 'external';
  if (raw === 'b' || raw === 'button' || raw === 2) return 'button';
  return null;
}

/** Keep a stable, non-personal click id. Drop typed values, emails, and query strings. */
export function sanitizeClick(kindRaw: unknown, keyRaw: unknown): { kind: ClickKind; key: string } | null {
  const kind = clickKindOf(kindRaw);
  if (!kind || typeof keyRaw !== 'string') return null;
  const raw = keyRaw.trim().slice(0, 180);
  if (!raw) return null;
  if (kind === 'internal') {
    const path = normalizeEngagePath(raw.startsWith('/') ? raw : `/${raw}`);
    if (!path) return null;
    return { kind, key: path };
  }
  if (kind === 'external') {
    const host = raw.toLowerCase().replace(/\.$/, '');
    if (host === 'mailto' || host === 'tel') return { kind, key: host };
    if (!/^[a-z0-9.-]{1,253}$/.test(host) || host.includes('..') || !host.includes('.')) return null;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(':')) return null;
    return { kind, key: host.startsWith('www.') ? host.slice(4) : host };
  }
  let label = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!label) return null;
  if (/@/.test(label) || /https?:/i.test(label) || label.length > 40) label = 'button';
  label = label.replace(/[^\p{L}\p{N} .,'’:+#/&()_-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!label) label = 'button';
  return { kind, key: label };
}

function parseClicks(raw: unknown): ClickHit[] {
  if (!Array.isArray(raw)) return [];
  const merged = new Map<string, ClickHit>();
  for (const item of raw) {
    let kindRaw: unknown;
    let keyRaw: unknown;
    let nRaw: unknown = 1;
    if (Array.isArray(item)) {
      kindRaw = item[0];
      keyRaw = item[1];
      nRaw = item[2] ?? 1;
    } else if (item && typeof item === 'object') {
      const row = item as { k?: unknown; key?: unknown; x?: unknown; kind?: unknown; n?: unknown };
      kindRaw = row.kind ?? row.x;
      keyRaw = row.key ?? row.k;
      nRaw = row.n ?? 1;
    } else continue;
    const clean = sanitizeClick(kindRaw, keyRaw);
    if (!clean) continue;
    const n = typeof nRaw === 'number' && Number.isFinite(nRaw) ? Math.max(1, Math.min(50, Math.floor(nRaw))) : 1;
    const store = clickStoreKey(clean.kind, clean.key);
    const prev = merged.get(store);
    if (prev) prev.n = Math.min(50, prev.n + n);
    else if (merged.size < CLICKS_PER_VIEW_CAP) merged.set(store, { kind: clean.kind, key: clean.key, n });
    else {
      const other = clickStoreKey(clean.kind, 'other');
      const bucket = merged.get(other);
      if (bucket) bucket.n = Math.min(50, bucket.n + n);
      else merged.set(other, { kind: clean.kind, key: 'other', n });
    }
  }
  return [...merged.values()];
}

export function parseBeaconBody(raw: string): BeaconParse {
  const text = raw.trim();
  if (!text) return { kind: 'ignore' };
  try {
    const parsed = JSON.parse(text) as { p?: unknown; r?: unknown; e?: unknown; ms?: unknown; s?: unknown; c?: unknown; src?: unknown; post?: unknown };
    if (!parsed || typeof parsed !== 'object') return { kind: 'ignore' };
    const pathName = typeof parsed.p === 'string' ? parsed.p : '';
    if (parsed.e === 1 || parsed.e === true) {
      const path = normalizeEngagePath(pathName);
      if (!path) return { kind: 'ignore' };
      const ms = typeof parsed.ms === 'number' ? capMs(parsed.ms) : null;
      const scroll = typeof parsed.s === 'number' && Number.isFinite(parsed.s) ? Math.max(0, Math.min(100, Math.round(parsed.s))) : null;
      if (ms == null || scroll == null) return { kind: 'ignore' };
      return { kind: 'engage', sample: { path, ms, scroll, clicks: parseClicks(parsed.c) } };
    }
    return {
      kind: 'view',
      path: pathName,
      referrer: typeof parsed.r === 'string' ? parsed.r.slice(0, 500) : '',
      src: typeof parsed.src === 'string' ? parsed.src.slice(0, 40) : '',
      post: typeof parsed.post === 'string' ? parsed.post.slice(0, 40) : '',
    };
  } catch {
    return { kind: 'view', path: text, referrer: '', src: '', post: '' };
  }
}

export function addEngageSample(row: PageEngage, sample: EngageSample): void {
  const ms = capMs(sample.ms);
  row.n += 1;
  row.sumMs += ms;
  const idx = timeBucketIndex(ms);
  row.buckets[idx] = (row.buckets[idx] ?? 0) + 1;
  const bucket = scrollBucket(sample.scroll);
  row.scroll[bucket] += 1;
  for (const click of sample.clicks) {
    let key = clickStoreKey(click.kind, click.key);
    if (row.clicks[key] == null && Object.keys(row.clicks).length >= CLICK_KEY_CAP) key = clickStoreKey(click.kind, 'other');
    row.clicks[key] = (row.clicks[key] ?? 0) + click.n;
  }
}

export function mergePageEngage(into: PageEngage, from: PageEngage): void {
  into.n += from.n;
  into.sumMs += from.sumMs;
  for (let i = 0; i < TIME_BUCKET_EDGES_MS.length; i++) into.buckets[i] = (into.buckets[i] ?? 0) + (from.buckets[i] ?? 0);
  for (const bucket of SCROLL_BUCKETS) into.scroll[bucket] += from.scroll[bucket] ?? 0;
  for (const [key, n] of Object.entries(from.clicks)) {
    if (into.clicks[key] == null && Object.keys(into.clicks).length >= CLICK_KEY_CAP) {
      const parsed = parseClickStoreKey(key);
      const other = parsed ? clickStoreKey(parsed.kind, 'other') : 'b:other';
      into.clicks[other] = (into.clicks[other] ?? 0) + n;
    } else {
      into.clicks[key] = (into.clicks[key] ?? 0) + n;
    }
  }
}

export function medianFromBuckets(buckets: number[]): number | null {
  const n = buckets.reduce((sum, value) => sum + value, 0);
  if (!n) return null;
  const target = Math.ceil(n / 2);
  let seen = 0;
  let prev = 0;
  for (let i = 0; i < TIME_BUCKET_EDGES_MS.length; i++) {
    seen += buckets[i] ?? 0;
    const hi = TIME_BUCKET_EDGES_MS[i]!;
    if (seen >= target) return Math.round((prev + hi) / 2);
    prev = hi;
  }
  return TIME_CAP_MS;
}

export function reportPageEngage(row: PageEngage): PageEngageReport {
  const buckets: Record<string, number> = {};
  for (let i = 0; i < TIME_BUCKET_LABELS.length; i++) buckets[TIME_BUCKET_LABELS[i]!] = row.buckets[i] ?? 0;
  const reached25 = row.scroll.d25 + row.scroll.d50 + row.scroll.d75 + row.scroll.d100;
  const reached50 = row.scroll.d50 + row.scroll.d75 + row.scroll.d100;
  const reached75 = row.scroll.d75 + row.scroll.d100;
  const clicks = Object.entries(row.clicks)
    .map(([stored, count]) => {
      const parsed = parseClickStoreKey(stored);
      return parsed ? { key: stored, kind: parsed.kind, id: parsed.id, count } : null;
    })
    .filter((row): row is { key: string; kind: ClickKind; id: string; count: number } => !!row && row.count > 0)
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  return {
    samples: row.n,
    sumMs: row.sumMs,
    avgMs: row.n ? Math.round(row.sumMs / row.n) : null,
    medianMs: medianFromBuckets(row.buckets),
    buckets,
    scroll: {
      below25: row.scroll.below25,
      d25: row.scroll.d25,
      d50: row.scroll.d50,
      d75: row.scroll.d75,
      d100: row.scroll.d100,
      reached25,
      reached50,
      reached75,
      reached100: row.scroll.d100,
    },
    clicks,
  };
}

export function loadPageEngage(value: unknown): PageEngage | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Partial<PageEngage>;
  const out = emptyPageEngage();
  out.n = num(row.n);
  out.sumMs = num(row.sumMs);
  if (Array.isArray(row.buckets)) {
    for (let i = 0; i < TIME_BUCKET_EDGES_MS.length; i++) out.buckets[i] = num(row.buckets[i]);
  }
  if (row.scroll && typeof row.scroll === 'object') {
    for (const bucket of SCROLL_BUCKETS) out.scroll[bucket] = num((row.scroll as Record<string, unknown>)[bucket]);
  }
  if (row.clicks && typeof row.clicks === 'object' && !Array.isArray(row.clicks)) {
    for (const [key, n] of Object.entries(row.clicks as Record<string, unknown>)) {
      if (!parseClickStoreKey(key) || key.length > 180) continue;
      const count = num(n);
      if (count > 0) out.clicks[key] = count;
    }
  }
  if (out.n === 0 && out.sumMs === 0 && Object.keys(out.clicks).length === 0) return null;
  return out;
}

export function loadEngageMap(value: unknown): Record<string, PageEngage> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, PageEngage> = {};
  for (const [path, row] of Object.entries(value as Record<string, unknown>)) {
    if (typeof path !== 'string' || path.length > 180) continue;
    const loaded = loadPageEngage(row);
    if (loaded) out[path] = loaded;
    if (Object.keys(out).length >= ENGAGE_PAGE_CAP) break;
  }
  return out;
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

/** Same path rules as the page-view counter: no query, no traversal, length-capped. */
export function normalizeEngagePath(raw: string): string | null {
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

/** Cookieless page script: confirm the view, then send engagement once on hide. */
export const BEACON_SNIPPET = `<script>(function(){try{var p=location.pathname,sent=0,hid=document.hidden?1:0,vis=0,mark=Date.now(),maxS=0,clicks={},nC=0;function post(o){var b=JSON.stringify(o);if(navigator.sendBeacon)navigator.sendBeacon("/internal/beacon",new Blob([b],{type:"text/plain"}));else if(window.fetch)fetch("/internal/beacon",{method:"POST",body:b,keepalive:true,headers:{"content-type":"text/plain"}});}var q=new URLSearchParams(location.search),src=q.get("src")||"",slug=q.get("post")||"",view={p:p,r:document.referrer||""};if(src){view.src=src;if(slug)view.post=slug;}post(view);if(src||slug){q.delete("src");q.delete("post");var qs=q.toString();if(history.replaceState)history.replaceState(null,"",p+(qs?"?"+qs:"")+location.hash);}function depth(){var d=document.documentElement,b=document.body,h=Math.max(d.scrollHeight||0,b?b.scrollHeight:0,d.clientHeight||0),y=window.scrollY||d.scrollTop||0,v=window.innerHeight||d.clientHeight||0,pct=h<=v+2?100:Math.round((y+v)/h*100);if(pct>100)pct=100;if(pct>maxS)maxS=pct;}function pause(){if(!hid){vis+=Date.now()-mark;hid=1;}}function resume(){if(hid){mark=Date.now();hid=0;}}function elapsed(){var t=vis+(hid?0:Date.now()-mark);if(t<0)t=0;if(t>1800000)t=1800000;return t;}function info(el){while(el&&el!==document){var tag=el.tagName;if(tag==="A"){var href=el.getAttribute("href");if(href){try{var u=new URL(el.href,location.href);if(u.protocol==="http:"||u.protocol==="https:"){if(u.hostname===location.hostname)return["i",(u.pathname||"/").slice(0,180)];return["e",u.hostname.slice(0,80)];}return["e",String(u.protocol||"").replace(":","")];}catch(e){return null;}}}if(tag==="BUTTON"||tag==="SUMMARY"||(tag==="INPUT"&&/^(button|submit|reset)$/i.test(el.type||""))||(el.getAttribute&&el.getAttribute("role")==="button")){var lab=el.getAttribute("data-rw")||el.getAttribute("aria-label")||"";if(!lab&&tag!=="INPUT")lab=el.textContent||"";if(!lab&&tag==="INPUT")lab=el.getAttribute("name")||el.type||"button";lab=String(lab).replace(/\\s+/g," ").trim().slice(0,40);if(!lab)lab="button";return["b",lab];}el=el.parentNode;}return null;}depth();var tick=0;window.addEventListener("scroll",function(){if(tick)return;tick=1;requestAnimationFrame(function(){tick=0;depth();});},{passive:true});document.addEventListener("click",function(ev){var hit=info(ev.target);if(!hit)return;var id=hit[0]+":"+hit[1];if(!clicks[id]&&nC>=20)id=hit[0]+":other";if(!clicks[id]){clicks[id]=[hit[0],hit[1],0];nC++;}clicks[id][2]++;},true);document.addEventListener("visibilitychange",function(){if(document.hidden)pause();else resume();});function flush(){if(sent)return;sent=1;pause();depth();var c=[],k;for(k in clicks)c.push(clicks[k]);post({p:p,e:1,ms:elapsed(),s:maxS,c:c});}window.addEventListener("pagehide",flush);}catch(e){}})();</script>`;
