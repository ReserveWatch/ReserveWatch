import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, verify } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { BADGE_HEIGHT, BADGE_WIDTH, badgePageBody, factBadgeSvg } from '../src/badge.ts';
import { dayBodyHtml, dayTitle, tokenDayRecord, tokenDayText, validDay } from '../src/cite-day.ts';
import type { DailyPoint } from '../src/history.ts';
import { TOKENS, commodityMeta } from '../src/config/tokens.ts';
import { ETH_TOKENS } from '../src/ledgers/ethereum.ts';
import { CHAIN_TOKENS, chainTokenById, nameWithCode } from '../src/ledgers/registry.ts';
import { hasLocaleRoute } from '../src/i18n/locales.ts';
import { llmsFullTxt } from '../src/llms-full.ts';
import { llmsTxt } from '../src/seo.ts';

// A throwaway key and data dir, set before the server module reads them. The real key is never used here.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-cite-'));
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
process.env.DATA_DIR = dataDir;
process.env.SNAPSHOT_SIGNING_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

const today = new Date().toISOString().slice(0, 10);
const point = (day: string, supply: number | null): DailyPoint => ({
  day, at: `${day}T10:30:00.000Z`, supply, supplyOz: supply, holders: 12, trustlines: null,
  flags: { freeze: false, mintAuthority: true }, pegPct: 1.5, liquidityUsd: 0, pegGrade: 'warn', topHolderPct: null,
});
fs.mkdirSync(path.join(dataDir, 'history'), { recursive: true });
fs.writeFileSync(path.join(dataDir, 'history', 'daily.json'), JSON.stringify({
  tokens: { 'solana-paxg': [point('2026-12-01', 1000), point('2026-12-02', null), point(today, 1500.5)] },
}));
// XRPL token pages render the currency-code row only when a snapshot is loaded.
fs.writeFileSync(path.join(dataDir, 'latest.json'), JSON.stringify({
  updatedAt: '2026-12-10T15:00:00.000Z', xrpUsd: 1, xrpUsdSource: 'test', durationMs: 1,
  tokens: TOKENS.map(token => ({
    id: token.id, name: token.name, project: token.project, issuer: token.issuer,
    currency: token.currency, displayCode: token.displayCode, ledger: 'xrpl', metal: token.metal,
    gramsPerToken: token.gramsPerToken, notes: token.notes, website: token.website, label: token.label,
    commodityClass: commodityMeta(token.metal).slug, unitText: token.unitText, tokenization: token.tokenization,
    knownStatus: token.knownStatus, ledgerIndex: 1, issuerExists: true, domainVerified: null, flags: {},
    transferFeePct: 0,
    supply: { rawObligations: 1, treasury: 0, circulating: 1 },
    holders: { trustlines: 1, nonZero: 1, frozenLines: 0, frozenBalance: 0, deepFrozenLines: 0, topHolders: [] },
    pools: [], books: [],
    spot: { usdPerOz: null, usdPerToken: null, source: '', unsupported: true },
    peg: { referenceUsd: null, source: null, deviationPct: null, liquidityUsd: null, reliable: false },
    liquidity: { totalUsd: 0, quoteAssets: [], pools: 0 },
    checks: [], status: 'warn', updatedAt: '2026-12-10T15:00:00.000Z', errors: [],
  })),
}));

const { app } = await import('../src/server.ts');

async function withServer<T>(fn: (get: (p: string) => Promise<{ status: number; html: string; type: string; headers: http.IncomingHttpHeaders }>) => Promise<T>): Promise<T> {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const get = (p: string) => new Promise<{ status: number; html: string; type: string; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: p }, res => {
      let html = '';
      res.on('data', c => { html += c; });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, html, type: String(res.headers['content-type'] ?? ''), headers: res.headers }));
    }).on('error', reject);
  });
  try { return await fn(get); } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
}

const FORBIDDEN = /\b(grade|score|scored|verified|safe|unsafe|rating|audited by|guarantee)\b|[✓✔✅]/i;
/** Page content only, without the site header, footer and CSS. */
const mainOf = (html: string) => html.slice(html.indexOf('<h1'), html.indexOf('</main>') > 0 ? html.indexOf('</main>') : undefined);
const title = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';

test('the facts badge states what was read and when, and nothing else', () => {
  const svg = factBadgeSvg({ name: 'PAX Gold', code: 'PAXG', ledger: 'Solana', supply: 1234.5, issuerReportDate: '2026-09-30', readAt: '2026-12-08T14:05:00.000Z' });
  assert.match(svg, new RegExp(`width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}"`));
  assert.match(svg, /PAXG · Solana/);
  assert.match(svg, /1,234.5 PAXG/);
  assert.match(svg, /2026-09-30/);
  assert.match(svg, /2026-12-08 14:05 UTC/);
  assert.equal(svg.includes('<script'), false);
  assert.equal(FORBIDDEN.test(svg), false);
  const gap = factBadgeSvg({ name: 'X', code: 'X', ledger: 'XRPL', supply: null, issuerReportDate: null, readAt: null });
  assert.match(gap, /Not measured/);
  assert.match(gap, /Not on file/);
  assert.equal(/\$0|\b0 X\b/.test(gap), false);
  const zero = factBadgeSvg({ name: 'X', code: 'X', ledger: 'Stellar', supply: 0, issuerReportDate: null, readAt: '2026-12-08T00:00:00Z' });
  assert.match(zero, /0 X/);
  assert.equal(/<[^>]*>[^<]*&[^a-z#]/.test(factBadgeSvg({ name: 'A&B <x>', code: 'A&B', ledger: 'XRPL', supply: 1, issuerReportDate: null, readAt: null })), false);
});

test('the badge route renders the live reading, is cached, and unknown ids are 404', async () => {
  await withServer(async get => {
    const ok = await get('/badge/solana-paxg.svg');
    assert.equal(ok.status, 200);
    assert.match(ok.type, /image\/svg\+xml/);
    assert.match(String(ok.headers['cache-control']), /max-age=300/);
    assert.match(ok.html, /PAXG · Solana/);
    assert.equal(FORBIDDEN.test(ok.html), false);
    const missing = await get('/badge/not-a-token.svg');
    assert.equal(missing.status, 404);
    assert.match(String(missing.headers['cache-control']), /max-age=60/);
  });
});

test('/badge explains the embed with HTML and Markdown, is indexable, and is in the sitemap', async () => {
  await withServer(async get => {
    const res = await get('/badge');
    assert.equal(res.status, 200);
    assert.ok(title(res.html).length <= 60, title(res.html));
    assert.match(res.html, /<meta name="robots" content="index,follow/);
    assert.match(res.html, /rel="canonical" href="https:\/\/thereservewatch\.com\/badge"/);
    assert.match(res.html, /&lt;a href=&quot;https:\/\/thereservewatch\.com\/token\/[a-z-]*paxg&quot;&gt;&lt;img src=/);
    assert.match(res.html, /\[!\[PAXG on /);
    assert.match(res.html, /<code>solana-paxg<\/code>/);
    // The page says what the badge does not carry, so that one sentence is left out of the word check.
    assert.match(res.html, /no grade, score, seal, tick or safe or unsafe label/);
    assert.equal(FORBIDDEN.test(mainOf(res.html).replace(/<p>The badge has no grade[^<]*<\/p>/, '')), false);
    const map = await get('/sitemap.xml');
    assert.match(map.html, /<loc>https:\/\/thereservewatch\.com\/badge<\/loc>/);
    assert.equal(/\/on\/\d{4}-\d{2}-\d{2}/.test(map.html), false);
  });
});

test('cite-day pages are noindex, self-canonical, signed, and the signature verifies', async () => {
  await withServer(async get => {
    const day = '2026-12-01';
    const page = await get(`/token/solana-paxg/on/${day}`);
    assert.equal(page.status, 200);
    assert.ok(title(page.html).length <= 60, title(page.html));
    assert.match(page.html, /<meta name="robots" content="noindex,follow"/);
    assert.match(page.html, new RegExp(`rel="canonical" href="https://thereservewatch\\.com/token/solana-paxg/on/${day}"`));
    assert.match(page.html, /How to cite/);
    assert.match(page.html, /1,000 PAXG/);
    assert.match(page.html, /Ed25519 signature/);
    assert.match(String(page.headers['x-robots-tag']), /noindex/);
    assert.match(String(page.headers['cache-control']), /max-age=86400/);
    assert.equal(FORBIDDEN.test(mainOf(page.html)), false);
    assert.equal(/\$0\b/.test(page.html), false);

    const json = await get(`/token/solana-paxg/on/${day}.json`);
    assert.equal(json.status, 200);
    const rec = JSON.parse(json.html);
    assert.equal(rec.circulatingSupply, 1000);
    assert.equal(rec.ledger, 'solana');
    assert.equal('pegGrade' in rec || 'pegPct' in rec || 'liquidityUsd' in rec, false);
    assert.equal(json.headers['x-content-sha256'], createHash('sha256').update(json.html).digest('hex'));
    assert.match(page.html, new RegExp(String(json.headers['x-content-sha256'])));

    const sig = await get(`/token/solana-paxg/on/${day}.json.sig`);
    assert.equal(sig.status, 200);
    assert.ok(verify(null, Buffer.from(json.html), publicKey, Buffer.from(sig.html.trim(), 'base64')));
    assert.equal(verify(null, Buffer.from(json.html + ' '), publicKey, Buffer.from(sig.html.trim(), 'base64')), false);
    assert.match(page.html, new RegExp(sig.html.trim().replace(/[+/=]/g, m => '\\' + m)));
  });
});

test('a day with no figure says Not measured, and unknown days, tokens and dates are 404 noindex', async () => {
  await withServer(async get => {
    const gap = await get('/token/solana-paxg/on/2026-12-02');
    assert.equal(gap.status, 200);
    assert.match(gap.html, /Not measured/);
    assert.match(gap.html, /Earlier: 2026-12-01/);
    const open = await get(`/token/solana-paxg/on/${today}`);
    assert.equal(open.status, 200);
    assert.match(open.html, /still open/);
    assert.match(String(open.headers['cache-control']), /max-age=300/);
    for (const bad of ['/token/solana-paxg/on/2026-11-01', '/token/solana-paxg/on/2026-13-40', '/token/solana-paxg/on/latest', '/token/nope/on/2026-12-01', '/token/solana-paxg/on/2026-11-01.json', '/token/solana-paxg/on/2026-11-01.json.sig']) {
      const res = await get(bad);
      assert.equal(res.status, 404, bad);
      assert.match(String(res.headers['x-robots-tag']), /noindex/);
    }
  });
});

test('without a signing key the page still shows the hash and the .sig is 404', async () => {
  const saved = process.env.SNAPSHOT_SIGNING_KEY;
  delete process.env.SNAPSHOT_SIGNING_KEY;
  try {
    await withServer(async get => {
      const page = await get('/token/solana-paxg/on/2026-12-01');
      assert.equal(page.status, 200);
      assert.match(page.html, /no signature for this day right now/);
      assert.match(page.html, /SHA-256 of the JSON bytes/);
      assert.equal((await get('/token/solana-paxg/on/2026-12-01.json.sig')).status, 404);
    });
  } finally { process.env.SNAPSHOT_SIGNING_KEY = saved; }
});

test('nameWithCode keeps a code that is already a whole word', () => {
  assert.equal(nameWithCode('PAX Gold (PAXG)', 'PAXG'), 'PAX Gold (PAXG)');
  assert.equal(nameWithCode('Assetiko XAUa', 'XAUa'), 'Assetiko XAUa');
  assert.equal(nameWithCode('Meld Gold GLD', 'GLD'), 'Meld Gold GLD');
  assert.equal(nameWithCode('DGLD', 'DGLD'), 'DGLD');
  assert.equal(nameWithCode('BPG XAU (GateHub)', 'XAU'), 'BPG XAU (GateHub)');
  assert.equal(nameWithCode('Tether Gold (XAUT0)', 'XAUT0'), 'Tether Gold (XAUT0)');
  assert.equal(nameWithCode('Assetiko Gold', 'XAUa'), 'Assetiko Gold (XAUa)');
  assert.equal(nameWithCode('Ctrl Alt Diamonds: AD Collection 1', 'DIA-AD-COL1'), 'Ctrl Alt Diamonds: AD Collection 1 (DIA-AD-COL1)');
  assert.equal(nameWithCode('Matrixdock Gold (XAUm)', 'XAU'), 'Matrixdock Gold (XAUm) (XAU)');
});

test('/badge and every token page show each code once in the name', async () => {
  const tokens = [
    ...TOKENS.map(token => ({ id: token.id, name: token.name, code: token.displayCode })),
    ...CHAIN_TOKENS.map(token => ({ id: token.id, name: token.name, code: token.displayCode })),
    ...ETH_TOKENS.map(token => ({ id: token.id, name: token.name, code: token.displayCode })),
  ];
  const plain = (html: string) => html.replace(/<[^>]+>/g, '');
  const doubled = (html: string, code: string) => {
    const texts = [html, plain(html)];
    return [
      `(${code}) (${code})`,
      `${code} (${code})`,
      `${code}) (${code}`,
    ].filter(pattern => texts.some(text => text.includes(pattern)));
  };
  const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  await withServer(async get => {
    const badge = await get('/badge');
    assert.equal(badge.status, 200);
    for (const token of tokens) {
      const label = nameWithCode(token.name, token.code);
      const cell = badge.html.match(new RegExp(`<code>${token.id}</code></td><td>([^<]*)</td>`))?.[1];
      assert.equal(cell, esc(label), token.id);
      assert.deepEqual(doubled(badge.html, token.code), [], `${token.id} on /badge`);
      let english = '';
      const paths = [`/token/${token.id}`, ...(['es', 'ja', 'ko'] as const).filter(() => hasLocaleRoute(`/token/${token.id}`)).map(lang => `/${lang}/token/${token.id}`)];
      for (const path of paths) {
        const page = await get(path);
        assert.ok(page.status === 200 || page.status === 503, `${path} ${page.status}`);
        assert.deepEqual(doubled(page.html, token.code), [], path);
        if (path === `/token/${token.id}`) english = page.html;
      }
      if (token.id === 'meld-gld' || token.id === 'meld-slv' || token.id === 'bpg-xau') {
        assert.equal(english.includes(`</code> (${token.code})`), false, token.id);
        assert.match(english, new RegExp(`<code>${token.code}</code>`));
      }
      if (token.id === 'assetiko-xaua') assert.match(english, /<\/code> \(XAUa\)/);
      const svg = await get(`/badge/${token.id}.svg`);
      assert.equal(svg.status, 200, token.id);
      assert.deepEqual(doubled(svg.html, token.code), [], `${token.id} badge svg`);
    }
  });
});

test('Assetiko Gold shows the XAUa code once on the token page, badge, cite-day page, and llms files', async () => {
  const token = chainTokenById('stellar-assetiko-xaua');
  assert.ok(token);
  assert.equal(token.name, 'Assetiko Gold');
  const once = 'Assetiko Gold (XAUa)';
  const doubled = '(XAUa) (XAUa)';
  const count = (text: string, needle: string) => text.split(needle).length - 1;

  await withServer(async get => {
    const page = await get('/token/stellar-assetiko-xaua');
    assert.equal(page.status, 200);
    assert.equal(page.html.includes(doubled), false);
    const fact = page.html.match(/<p class="reading-fact">([^<]*)<\/p>/)?.[1] ?? '';
    assert.equal(count(fact, once), 1, fact);

    const badge = await get('/badge');
    assert.equal(badge.status, 200);
    assert.equal(badge.html.includes(doubled), false);
    const row = badge.html.match(/<tr><td><code>stellar-assetiko-xaua<\/code><\/td><td>([^<]*)<\/td>/)?.[1] ?? '';
    assert.equal(row, once);

    const svg = await get('/badge/stellar-assetiko-xaua.svg');
    assert.equal(svg.status, 200);
    assert.equal(svg.html.includes(doubled), false);
    const title = svg.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.equal(count(title, once), 1, title);
    assert.match(svg.html, new RegExp(`aria-label="${once.replace(/[()]/g, '\\$&')}`));
  });

  const record = tokenDayRecord(
    { id: token.id, name: token.name, displayCode: token.displayCode, ledger: 'stellar' },
    point('2026-12-01', 10),
    'https://thereservewatch.com',
  );
  const cite = dayBodyHtml({ record, sha256: 'a'.repeat(64), signature: null, siteUrl: 'https://thereservewatch.com', openDay: false, prev: null, next: null });
  assert.equal(cite.includes(doubled), false);
  assert.ok(count(cite, once) >= 1);

  for (const text of [llmsTxt(), llmsFullTxt({ updatedAt: '2026-12-08T00:00:00.000Z', xrplTokens: [], chainReadings: [], rlusdLock: null, xrplMarket: null, pages: [] })]) {
    assert.equal(text.includes(doubled), false);
    assert.equal(count(text, once) >= 1, true);
  }
});

test('record bytes are canonical and titles stay within 60 characters', () => {
  const token = { id: 'x', name: 'Very Long Token Name', displayCode: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ledger: 'ethereum' as const };
  const rec = tokenDayRecord(token, point('2026-12-01', 5), 'https://thereservewatch.com');
  const text = tokenDayText(rec);
  assert.equal(text, JSON.stringify(JSON.parse(text)));
  assert.ok(Object.keys(JSON.parse(text)).join() === Object.keys(JSON.parse(text)).sort().join());
  assert.ok(dayTitle(token.displayCode, token.ledger, '2026-12-01').length <= 60);
  assert.equal(validDay('2026-02-30'), false);
  assert.equal(validDay('2026-12-08'), true);
  const html = dayBodyHtml({ record: rec, sha256: 'a'.repeat(64), signature: null, siteUrl: 'https://thereservewatch.com', openDay: false, prev: null, next: null });
  assert.match(html, /retrieved \[date you retrieved it\]/);
  assert.match(badgePageBody([], 'https://thereservewatch.com'), /Token ids/);
});
