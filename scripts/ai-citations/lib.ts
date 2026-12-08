/**
 * Shared helpers for the internal citation / search-visibility checker.
 * No network access here.
 */

export const CITE_RE = /reservewatch/i;
export const SITE_HOST_RE = /(^|\.)thereservewatch\.com$/i;

export type Result = { rank: number; title: string; url: string; snippet: string; domain: string };
export type Status = 'ok' | 'degraded' | 'error' | 'missing';

export type Row = {
  id: string;
  panel: string;
  query: string;
  status: Status;
  cited: boolean | null;
  citedIn?: string[];
  resultRank?: number | null;
  domainRank?: number | null;
  onTopicShare?: number | null;
  topDomains?: string[];
  results?: Result[];
  note?: string;
};

const STOP = new Set(
  'a an the of on in to for and or vs versus is are was were do does did how what when which who why between difference have has i my be can with at by from it its that this there as'.split(
    ' ',
  ),
);

export function stem(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  // Only drop a plural "es" after sibilants (boxes, watches); "reserves" -> "reserve".
  if (w.length > 4 && /(s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function queryTerms(q: string): string[] {
  const out: string[] = [];
  for (const t of q.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
    if (STOP.has(t) || t.length < 2) continue;
    const s = stem(t);
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Share of the top `k` results that contain at least min(2, #query terms)
 * distinct significant query terms (light stemming, substring match for
 * terms of 4+ chars so concatenated URLs still count).
 * Bing served to the box returns unrelated pages for topic queries; those
 * runs score near 0 here, while ordinary queries score near 1.
 */
export function onTopicShare(query: string, results: Result[], k = 10): number | null {
  const terms = queryTerms(query);
  const top = results.slice(0, k);
  if (terms.length === 0 || top.length === 0) return null;
  const need = Math.min(2, terms.length);
  let on = 0;
  for (const r of top) {
    let hay = `${r.title} ${r.snippet} ${r.url}`;
    try {
      hay += ' ' + decodeURIComponent(r.url);
    } catch {
      /* ignore */
    }
    hay = hay.toLowerCase();
    const words = new Set((hay.match(/[a-z0-9]+/g) ?? []).map(stem));
    const m = terms.filter((t) => words.has(t) || (t.length >= 4 && hay.includes(t))).length;
    if (m >= need) on += 1;
  }
  return on / top.length;
}

export const DEGRADED_BELOW = 0.3;

export function scoreResults(query: string, results: Result[]): {
  cited: boolean;
  citedIn: string[];
  resultRank: number | null;
  domainRank: number | null;
  onTopicShare: number | null;
  topDomains: string[];
} {
  const citedIn: string[] = [];
  let resultRank: number | null = null;
  results.forEach((r) => {
    const fields: string[] = [];
    if (CITE_RE.test(r.title)) fields.push('title');
    if (CITE_RE.test(r.url)) fields.push('url');
    if (CITE_RE.test(r.snippet)) fields.push('snippet');
    if (fields.length) {
      for (const f of fields) if (!citedIn.includes(f)) citedIn.push(f);
      if (resultRank === null) resultRank = r.rank;
    }
  });
  const domains: string[] = [];
  for (const r of results) if (r.domain && !domains.includes(r.domain)) domains.push(r.domain);
  let domainRank: number | null = null;
  domains.forEach((d, i) => {
    if (domainRank === null && SITE_HOST_RE.test(d)) domainRank = i + 1;
  });
  return {
    cited: citedIn.length > 0,
    citedIn,
    resultRank,
    domainRank,
    onTopicShare: onTopicShare(query, results),
    topDomains: domains.slice(0, 5),
  };
}

export function md(s: string): string {
  return s.replace(/\|/g, '/').replace(/\r?\n/g, ' ');
}
