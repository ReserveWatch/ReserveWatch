#!/usr/bin/env npx tsx
/**
 * LEGACY Bing-HTML backend for the internal citation check (not published).
 *
 * WARNING (diagnosed 2026-12-08): Bing answers requests from the box with
 * HTTP 200 and real-looking <li class="b_algo"> blocks, but for topic queries
 * the organic results are unrelated pages (dictionary entries, a vape brand,
 * adult subreddits). The parser is fine; the result list Bing serves is not.
 * The Dec 1 and Dec 7 runs (0/47) are therefore invalid. This script now
 * flags such result lists as "degraded" and leaves them unscored instead of
 * counting them as "not cited". Use the Grok Bot web search tool plus
 * score.ts (panel-v1.json) for the weekly check. See ROUTINE-PROMPT.md.
 *
 * Runs the brand-free query set through a web search backend and records
 * whether ReserveWatch or thereservewatch.com appears in the result list.
 * This is a search-result proxy, not a direct ChatGPT / Perplexity / Gemini
 * answer-engine API. A routine can swap backends later if one is available.
 *
 * Command:
 *   npx tsx scripts/ai-citations/check.ts
 *   npx tsx scripts/ai-citations/check.ts --out /path/to/YYYY-MM-DD.md
 *
 * Default output: ./ai-citations-YYYY-MM-DD.md in the current working directory.
 * Baseline and weekly reports live at /workspace/reservewatch/analytics/ai-citations/
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onTopicShare, DEGRADED_BELOW, domainOf, type Result } from './lib.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_QUERIES = join(HERE, 'queries-v1.json');
const CITE_RE = /reservewatch|thereservewatch\.com/i;
const DELAY_MS = Number(process.env.AI_CITATIONS_DELAY_MS ?? 1500);

type Query = { id: string; topic: string; query: string };
type Hit = { title: string; url: string; snippet: string; cites: boolean };
type Row = {
  id: string;
  topic: string;
  query: string;
  cited: boolean | null;
  degraded?: boolean;
  onTopicShare?: number | null;
  error?: string;
  hits: Hit[];
};

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
    return process.argv[i + 1];
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function todayStamp(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function unwrapBingUrl(href: string): string {
  try {
    const u = new URL(href, 'https://www.bing.com');
    const raw = u.searchParams.get('u');
    if (raw && raw.startsWith('a1')) {
      const b64 = raw.slice(2).replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      return Buffer.from(pad, 'base64').toString('utf8');
    }
    if (href.startsWith('http') && !href.includes('bing.com/ck/')) return href;
  } catch {
    /* keep href */
  }
  return href;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBing(html: string): Hit[] {
  const blocks = html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) ?? [];
  const hits: Hit[] = [];
  for (const block of blocks) {
    const hrefM = block.match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"/i);
    const titleM = block.match(/<h2[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/i);
    const citeM = block.match(/<cite[^>]*>([\s\S]*?)<\/cite>/i);
    const snipM =
      block.match(/<p class="b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/i) ||
      block.match(/class="b_caption"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i);
    const title = stripTags(titleM?.[1] ?? '');
    const url = unwrapBingUrl((hrefM?.[1] ?? '').replace(/&amp;/g, '&'));
    const snippet = stripTags(snipM?.[1] ?? citeM?.[1] ?? '');
    if (!title && !url) continue;
    const hay = `${title} ${url} ${snippet} ${stripTags(block)}`;
    hits.push({ title, url, snippet, cites: CITE_RE.test(hay) });
  }
  return hits;
}

async function searchBing(query: string): Promise<Hit[]> {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&mkt=en-US&cc=US&setlang=en-US`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
      Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from Bing`);
  }
  const html = await res.text();
  if (/anomaly-modal|captcha|Our systems have detected unusual/i.test(html) && !/b_algo/.test(html)) {
    throw new Error('Search backend returned a challenge page, not results');
  }
  const hits = parseBing(html);
  if (hits.length === 0) {
    throw new Error('No organic results parsed from Bing HTML');
  }
  return hits;
}

function renderMarkdown(rows: Row[], meta: { date: string; backend: string; queriesFile: string }): string {
  const cited = rows.filter((r) => r.cited === true).length;
  const errors = rows.filter((r) => r.error).length;
  const degraded = rows.filter((r) => r.degraded).length;
  const ran = rows.filter((r) => !r.error && !r.degraded).length;
  const byTopic = new Map<string, { n: number; cited: number }>();
  for (const r of rows) {
    const t = byTopic.get(r.topic) ?? { n: 0, cited: 0 };
    if (!r.error && !r.degraded) {
      t.n += 1;
      if (r.cited) t.cited += 1;
    }
    byTopic.set(r.topic, t);
  }
  const lines: string[] = [];
  lines.push(`# AI citation check — ${meta.date}`);
  lines.push('');
  lines.push('Internal only. Not published. Brand-free queries; ReserveWatch is scored only in the results, never added to the query text.');
  lines.push('');
  lines.push(`- Date (America/New_York calendar): ${meta.date}`);
  lines.push(`- Backend: ${meta.backend} (web search result pages, not an answer-engine API)`);
  lines.push(`- Query set: ${meta.queriesFile}`);
  lines.push(`- Queries: ${rows.length} (${ran} scored, ${degraded} degraded, ${errors} errors)`);
  lines.push(`- ReserveWatch cited: **${cited} / ${ran}** of scored queries`);
  if (degraded > 0) {
    lines.push(`- **Warning:** ${degraded} result list(s) look unrelated to their query (on-topic share < ${DEGRADED_BELOW}). Bing serves unrelated organic results to the box; treat this run as invalid, not as a zero.`);
  }
  lines.push('');
  lines.push('## By topic');
  lines.push('');
  lines.push('| Topic | Cited | Ran |');
  lines.push('|---|---:|---:|');
  for (const [topic, t] of byTopic) {
    lines.push(`| ${topic} | ${t.cited} | ${t.n} |`);
  }
  lines.push('');
  lines.push('## Results');
  lines.push('');
  lines.push('| Cited | Id | Topic | Query | Top matching or first result |');
  lines.push('|---|---|---|---|---|');
  for (const r of rows) {
    const mark = r.error ? 'error' : r.degraded ? 'degraded' : r.cited ? 'yes' : 'no';
    const match = r.hits.find((h) => h.cites) ?? r.hits[0];
    const cell = r.error
      ? r.error.replace(/\|/g, '/')
      : match
        ? `${match.title} (${match.url})`.replace(/\|/g, '/')
        : '';
    lines.push(`| ${mark} | ${r.id} | ${r.topic} | ${r.query.replace(/\|/g, '/')} | ${cell} |`);
  }
  lines.push('');
  lines.push('## Cited queries (detail)');
  lines.push('');
  const yes = rows.filter((r) => r.cited === true);
  if (yes.length === 0) {
    lines.push('None in this run.');
    lines.push('');
  } else {
    for (const r of yes) {
      lines.push(`### ${r.id}`);
      lines.push('');
      lines.push(`Query: ${r.query}`);
      lines.push('');
      for (const h of r.hits.filter((x) => x.cites)) {
        lines.push(`- ${h.title} — ${h.url}`);
        if (h.snippet) lines.push(`  - ${h.snippet}`);
      }
      lines.push('');
    }
  }
  lines.push('## Notes');
  lines.push('');
  lines.push('- A “yes” means ReserveWatch or thereservewatch.com appeared in an organic search result title, URL, or snippet. It is not proof that an answer engine would cite the site.');
  lines.push('- New compare, explainer, report, and locale pages are only countable after they are deployed.');
  lines.push('- Compare a later run against this file by cited id lists, not only by the headline ratio.');
  lines.push('');
  return lines.join('\n');
}

async function main(): Promise<void> {
  const queriesPath = resolve(argValue('--queries') ?? DEFAULT_QUERIES);
  const raw = JSON.parse(await readFile(queriesPath, 'utf8')) as { version?: string; queries: Query[] };
  const queries = raw.queries;
  if (!Array.isArray(queries) || queries.length === 0) {
    throw new Error('No queries in ' + queriesPath);
  }

  const date = todayStamp();
  const outArg = argValue('--out');
  const outPath = resolve(
    outArg
      ? isAbsolute(outArg) || outArg.startsWith('/')
        ? outArg
        : outArg
      : `ai-citations-${date}.md`,
  );

  const rows: Row[] = [];
  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    process.stderr.write(`[${i + 1}/${queries.length}] ${q.id} … `);
    try {
      const hits = await searchBing(q.query);
      const asResults: Result[] = hits.map((h, i) => ({ rank: i + 1, title: h.title, url: h.url, snippet: h.snippet, domain: domainOf(h.url) }));
      const share = onTopicShare(q.query, asResults);
      const degraded = share !== null && share < DEGRADED_BELOW;
      const cited = degraded ? null : hits.some((h) => h.cites);
      rows.push({ id: q.id, topic: q.topic, query: q.query, cited, degraded, onTopicShare: share, hits });
      process.stderr.write(degraded ? `degraded (on-topic ${share!.toFixed(2)})\n` : cited ? 'yes\n' : 'no\n');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      rows.push({ id: q.id, topic: q.topic, query: q.query, cited: false, error: message, hits: [] });
      process.stderr.write(`error: ${message}\n`);
    }
    if (i < queries.length - 1) await sleep(DELAY_MS);
  }

  const md = renderMarkdown(rows, {
    date,
    backend: 'Bing HTML search (scripts/ai-citations/check.ts)',
    queriesFile: queriesPath,
  });
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, md);
  const cited = rows.filter((r) => r.cited).length;
  const errors = rows.filter((r) => r.error).length;
  process.stderr.write(`Wrote ${outPath} (${cited} cited, ${errors} errors, ${queries.length} queries)\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
