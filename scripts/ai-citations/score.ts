#!/usr/bin/env npx tsx
/**
 * Internal citation / search-visibility scorer (not published).
 *
 * The box cannot fetch real search-engine result pages: Bing answers the box
 * with HTTP 200 but unrelated organic results, and DuckDuckGo, Brave, Mojeek,
 * Startpage and Google answer with challenge / bot pages. So the weekly run
 * uses the Grok Bot web search tool (the Dec 4, 2026 baseline method):
 *
 *   1. The routine agent runs the web search tool once per question in
 *      panel-v1.json and saves the result list, in order, as a captures file:
 *        { "date": "YYYY-MM-DD", "backend": "grok-web-search",
 *          "captures": [ { "id": "...", "query": "...",
 *                          "results": [ { "title": "...", "url": "...", "snippet": "..." } ],
 *                          "error": "optional" } ] }
 *   2. npx tsx scripts/ai-citations/score.ts --captures <file> \
 *        --out-dir /workspace/reservewatch/analytics/ai-citations [--compare <previous run .json>]
 *
 * Writes YYYY-MM-DD.json (machine readable) and YYYY-MM-DD.md (report).
 * Measures search results, not ChatGPT / Perplexity / Gemini answers.
 */

import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Row, Result, domainOf, scoreResults, DEGRADED_BELOW, md } from './lib.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

type Panel = {
  panelVersion: string;
  panels: Record<string, { label: string; baseline?: { date: string; backend: string; cited: number; ran: number } }>;
  questions: { id: string; panel: string; n: number; query: string }[];
};

type Capture = {
  id: string;
  query?: string;
  results?: { title?: string; url?: string; snippet?: string }[];
  error?: string;
};

type CaptureFile = { date?: string; backend?: string; backendLabel?: string; captures: Capture[] };

type Run = {
  schema: 'rw-citation-run-v2';
  date: string;
  panelVersion: string;
  backend: string;
  backendLabel: string;
  measures: string;
  source?: string;
  transcribed?: boolean;
  rows: Row[];
  summary: Record<string, { cited: number; scored: number; degraded: number; error: number; missing: number }>;
  comparison?: unknown;
};

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return undefined;
}

function todayStamp(d = new Date()): string {
  // America/New_York calendar date
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

const BACKEND_LABELS: Record<string, string> = {
  'grok-web-search': 'Grok Bot web search tool (search-result list plus its synthesis; not a signed-in answer engine)',
  'bing-html': 'Bing HTML search fetched from the box (known to return unrelated results; diagnostic only)',
};

async function findPrevious(outDir: string, date: string, panelVersion: string, backend: string): Promise<Run | undefined> {
  let files: string[] = [];
  try {
    files = (await readdir(outDir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.slice(0, 10) < date).sort();
  } catch {
    return undefined;
  }
  for (const f of files.reverse()) {
    try {
      const r = JSON.parse(await readFile(join(outDir, f), 'utf8')) as Run;
      if (r.schema === 'rw-citation-run-v2' && r.panelVersion === panelVersion && r.backend === backend) return r;
    } catch {
      /* skip */
    }
  }
  return undefined;
}

function summarize(rows: Row[], panels: string[]) {
  const s: Run['summary'] = {};
  for (const p of panels) s[p] = { cited: 0, scored: 0, degraded: 0, error: 0, missing: 0 };
  for (const r of rows) {
    const t = (s[r.panel] ??= { cited: 0, scored: 0, degraded: 0, error: 0, missing: 0 });
    if (r.status === 'ok') {
      t.scored += 1;
      if (r.cited) t.cited += 1;
    } else t[r.status] += 1;
  }
  return s;
}

export function buildRows(panel: Panel, caps: CaptureFile, backend = 'grok-web-search'): { rows: Row[]; problems: string[] } {
  const problems: string[] = [];
  const byId = new Map(caps.captures.map((c) => [c.id, c]));
  const rows: Row[] = [];
  for (const q of panel.questions) {
    if (/reservewatch/i.test(q.query)) problems.push(`Panel question ${q.id} contains the brand name`);
    const c = byId.get(q.id);
    if (!c) {
      rows.push({ id: q.id, panel: q.panel, query: q.query, status: 'missing', cited: null, note: 'No capture for this question' });
      continue;
    }
    if (c.query && c.query.trim().toLowerCase() !== q.query.trim().toLowerCase()) {
      problems.push(`Capture ${q.id} query text differs from panel: "${c.query}"`);
    }
    if (c.error) {
      rows.push({ id: q.id, panel: q.panel, query: q.query, status: 'error', cited: null, note: c.error });
      continue;
    }
    const results: Result[] = (c.results ?? [])
      .filter((r) => r && (r.url || r.title))
      .map((r, i) => ({
        rank: i + 1,
        title: (r.title ?? '').trim(),
        url: (r.url ?? '').trim(),
        snippet: (r.snippet ?? '').trim(),
        domain: domainOf((r.url ?? '').trim()),
      }));
    if (results.length === 0) {
      rows.push({ id: q.id, panel: q.panel, query: q.query, status: 'error', cited: null, note: 'No results recorded' });
      continue;
    }
    const sc = scoreResults(q.query, results);
    // The relevance guard catches search engines that serve unrelated result
    // lists (Bing HTML from the box). The Grok Bot web search tool returns
    // relevant pages whose titles can be generic ("Token", "README.md"), so
    // the guard is not applied to that backend.
    const degraded = backend === 'bing-html' && sc.onTopicShare !== null && sc.onTopicShare < DEGRADED_BELOW;
    rows.push({
      id: q.id,
      panel: q.panel,
      query: q.query,
      status: degraded ? 'degraded' : 'ok',
      cited: degraded ? null : sc.cited,
      citedIn: sc.citedIn,
      resultRank: sc.resultRank,
      domainRank: sc.domainRank,
      onTopicShare: sc.onTopicShare === null ? null : Math.round(sc.onTopicShare * 100) / 100,
      topDomains: sc.topDomains,
      results,
      ...(degraded ? { note: `Results look unrelated to the question (on-topic share ${sc.onTopicShare!.toFixed(2)} < ${DEGRADED_BELOW}); not scored` } : {}),
    });
  }
  for (const c of caps.captures) {
    if (!panel.questions.some((q) => q.id === c.id)) problems.push(`Capture id ${c.id} is not in ${panel.panelVersion}`);
  }
  return { rows, problems };
}

function compare(cur: Run, prev: Run | undefined) {
  if (!prev) return undefined;
  const prevById = new Map(prev.rows.map((r) => [r.id, r]));
  const gained: string[] = [];
  const lost: string[] = [];
  const unchangedCited: string[] = [];
  const notComparable: string[] = [];
  for (const r of cur.rows) {
    const p = prevById.get(r.id);
    if (!p || r.status !== 'ok' || p.status !== 'ok') {
      notComparable.push(r.id);
      continue;
    }
    if (r.cited && !p.cited) gained.push(r.id);
    else if (!r.cited && p.cited) lost.push(r.id);
    else if (r.cited && p.cited) unchangedCited.push(r.id);
  }
  return { previousDate: prev.date, previousBackend: prev.backend, gained, lost, unchangedCited, notComparable };
}

function fmtRank(r: Row): string {
  if (r.status !== 'ok') return '-';
  if (!r.cited) return '-';
  return r.domainRank ? String(r.domainRank) : 'mention only';
}

export function renderMarkdown(run: Run, panel: Panel, problems: string[]): string {
  const L: string[] = [];
  L.push(`# Search-visibility / citation check — ${run.date}`);
  L.push('');
  L.push('Internal only. Not published. Brand-free question panel; ReserveWatch is scored only in the results, never added to the question text.');
  L.push('');
  L.push(`**What this measures:** ${run.measures}`);
  L.push('');
  L.push(`- Date (America/New_York calendar): ${run.date}`);
  L.push(`- Panel: ${run.panelVersion} (${panel.questions.length} questions)`);
  L.push(`- Backend: ${run.backendLabel}`);
  if (run.source) L.push(`- Source: ${run.source}`);
  L.push('');
  L.push('## Counts per panel');
  L.push('');
  L.push('| Panel | Cited | Scored | Degraded | Errors | Missing |');
  L.push('|---|---:|---:|---:|---:|---:|');
  for (const [p, t] of Object.entries(run.summary)) {
    const label = panel.panels[p]?.label ?? p;
    L.push(`| ${label} | ${t.cited} | ${t.scored} | ${t.degraded} | ${t.error} | ${t.missing} |`);
  }
  L.push('');
  const cmp = run.comparison as ReturnType<typeof compare> | undefined;
  L.push('## Compared with the previous comparable run');
  L.push('');
  if (!cmp) {
    L.push('No earlier run with the same panel version and backend was found.');
  } else {
    L.push(`Previous comparable run: ${cmp.previousDate} (${cmp.previousBackend}, ${run.panelVersion}).`);
    L.push('');
    L.push(`- Newly cited: ${cmp.gained.length ? cmp.gained.join(', ') : 'none'}`);
    L.push(`- Cited before, not now: ${cmp.lost.length ? cmp.lost.join(', ') : 'none'}`);
    L.push(`- Cited both times: ${cmp.unchangedCited.length ? cmp.unchangedCited.join(', ') : 'none'}`);
    if (cmp.notComparable.length) L.push(`- Not comparable (degraded/error/missing in one run): ${cmp.notComparable.join(', ')}`);
  }
  L.push('');
  L.push('## Results');
  L.push('');
  L.push('| Cited | Domain rank | Id | Panel | Question | Top domains |');
  L.push('|---|---|---|---|---|---|');
  for (const r of run.rows) {
    const mark = r.status === 'ok' ? (r.cited ? 'yes' : 'no') : r.status;
    L.push(`| ${mark} | ${fmtRank(r)} | ${r.id} | ${r.panel} | ${md(r.query)} | ${md((r.topDomains ?? []).join(', '))} |`);
  }
  L.push('');
  L.push('## Questions that cite ReserveWatch');
  L.push('');
  const yes = run.rows.filter((r) => r.status === 'ok' && r.cited);
  if (!yes.length) L.push('None in this run.');
  for (const r of yes) {
    const hit = (r.results ?? []).find((x) => x.rank === r.resultRank);
    L.push(`- **${r.id}** (${r.panel}) — "${r.query}" — result #${r.resultRank ?? '?'}${r.domainRank ? `, domain rank ${r.domainRank}` : ''}${hit ? `: ${hit.title} (${hit.url})` : ''}${r.citedIn?.length ? ` [matched in ${r.citedIn.join(', ')}]` : ''}`);
  }
  L.push('');
  const bad = run.rows.filter((r) => r.status !== 'ok');
  if (bad.length) {
    L.push('## Not scored');
    L.push('');
    for (const r of bad) L.push(`- ${r.id}: ${r.status}${r.note ? ` — ${r.note}` : ''}`);
    L.push('');
  }
  if (problems.length) {
    L.push('## Problems');
    L.push('');
    for (const p of problems) L.push(`- ${p}`);
    L.push('');
  }
  L.push('## Notes');
  L.push('');
  L.push('- "Cited" = ReserveWatch or thereservewatch.com appears in a result title, URL or snippet. Domain rank = position of thereservewatch.com among distinct result domains, in order (same as the Dec 4 table).');
  L.push('- Compare runs only within the same panel version and backend. The Dec 1 and Dec 7 Bing-HTML 47-query runs (0/47) are invalid: Bing returned unrelated pages to the box.');
  L.push('- Undeployed pages cannot appear in results yet.');
  L.push('');
  return L.join('\n');
}

async function main() {
  const panelPath = resolve(arg('--panel') ?? join(HERE, 'panel-v1.json'));
  const capPath = arg('--captures');
  if (!capPath) throw new Error('Pass --captures <file.json>');
  const outDir = resolve(arg('--out-dir') ?? '/workspace/reservewatch/analytics/ai-citations');
  const panel = JSON.parse(await readFile(panelPath, 'utf8')) as Panel;
  const caps = JSON.parse(await readFile(resolve(capPath), 'utf8')) as CaptureFile;
  const date = arg('--date') ?? caps.date ?? todayStamp();
  const backend = caps.backend ?? 'grok-web-search';

  const { rows, problems } = buildRows(panel, caps, backend);
  const run: Run = {
    schema: 'rw-citation-run-v2',
    date,
    panelVersion: panel.panelVersion,
    backend,
    backendLabel: caps.backendLabel ?? BACKEND_LABELS[backend] ?? backend,
    measures: 'Search results returned by a web-search tool. Not ChatGPT, Perplexity or Gemini answers.',
    rows,
    summary: summarize(rows, Object.keys(panel.panels)),
  };
  const cmpPath = arg('--compare');
  const prev = cmpPath
    ? (JSON.parse(await readFile(resolve(cmpPath), 'utf8')) as Run)
    : await findPrevious(outDir, date, panel.panelVersion, backend);
  if (prev && (prev.panelVersion !== panel.panelVersion || prev.backend !== backend)) {
    problems.push(`Comparison file ${prev.date} uses ${prev.panelVersion}/${prev.backend}; not comparable with ${panel.panelVersion}/${backend}`);
  } else {
    const c = compare(run, prev);
    if (c) run.comparison = c;
  }

  await mkdir(outDir, { recursive: true });
  const jsonPath = join(outDir, `${date}.json`);
  const mdPath = join(outDir, `${date}.md`);
  await writeFile(jsonPath, JSON.stringify(run, null, 2) + '\n');
  await writeFile(mdPath, renderMarkdown(run, panel, problems));
  for (const [p, t] of Object.entries(run.summary)) {
    process.stderr.write(`${p}: cited ${t.cited}/${t.scored} scored (degraded ${t.degraded}, errors ${t.error}, missing ${t.missing})\n`);
  }
  process.stderr.write(`Wrote ${jsonPath} and ${mdPath}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
