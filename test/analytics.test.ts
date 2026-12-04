import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  analyticsAuthorized,
  beaconSameOrigin,
  classifyAgent,
  classifyView,
  createAnalytics,
  ipExcluded,
  normalizePath,
  parseDays,
  parseExcludeList,
  presentedToken,
  referrerBucket,
  resetAnalyticsForTests,
  selfOptOut,
  tokensMatch,
  visitorHash,
  type ViewEvent,
} from '../src/analytics.ts';
import { robotsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const CUBOT = 'Mozilla/5.0 (Linux; Android 10; CUBOT Note 20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36';

function view(over: Partial<ViewEvent> = {}): ViewEvent {
  return {
    method: 'GET',
    path: '/methodology',
    status: 200,
    contentType: 'text/html; charset=utf-8',
    userAgent: CHROME,
    referrer: '',
    ip: '198.51.100.20',
    acceptLanguage: 'en-US,en;q=0.9',
    ...over,
  };
}

test('paths drop the query string and a trailing slash', () => {
  assert.equal(normalizePath('/methodology?utm_source=newsletter&ref=secret'), '/methodology');
  assert.equal(normalizePath('/methodology/'), '/methodology');
  assert.equal(normalizePath('/es/'), '/es');
  assert.equal(normalizePath('//about'), '/about');
  assert.equal(normalizePath('/ja/about?x=1'), '/ja/about');
  assert.equal(normalizePath('/%2e%2e/etc/passwd'), null);
  assert.equal(normalizePath('/methodology#section'), '/methodology');
});

test('user agents: humans count, crawlers and uptime checks do not, AI crawlers are separate', () => {
  assert.equal(classifyAgent(CHROME), 'human');
  assert.equal(classifyAgent(CUBOT), 'human');
  assert.equal(classifyAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0'), 'human');
  assert.equal(classifyAgent(''), 'bot');
  assert.equal(classifyAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), 'bot');
  assert.equal(classifyAgent('Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'), 'bot');
  assert.equal(classifyAgent('UptimeRobot/2.0'), 'bot');
  assert.equal(classifyAgent('Fly-Health-Check/1'), 'bot');
  assert.equal(classifyAgent('Go-http-client/1.1'), 'bot');
  assert.equal(classifyAgent('curl/8.6.0'), 'bot');
  assert.equal(classifyAgent('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot'), 'ai');
  assert.equal(classifyAgent('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com'), 'ai');
  assert.equal(classifyAgent('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot'), 'ai');
  assert.equal(classifyAgent('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot'), 'ai');
  assert.equal(classifyAgent('Mozilla/5.0 (compatible; Google-Extended; +http://www.google.com)'), 'ai');
  assert.equal(classifyAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15; Applebot-Extended'), 'ai');
  assert.equal(classifyAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 (Applebot/0.1)'), 'bot');
  assert.equal(classifyAgent('CCBot/2.0'), 'ai');
  assert.equal(classifyAgent('Mozilla/5.0 (compatible; Bytespider; https://zhanzhang.toutiao.com/)'), 'ai');
  assert.equal(classifyAgent('python-requests/2.32.3'), 'bot');
  assert.equal(classifyAgent('axios/1.6.2'), 'bot');
  assert.equal(classifyAgent('node-fetch/1.0 (+https://github.com/node-fetch/node-fetch)'), 'bot');
  assert.equal(classifyAgent('Java/17.0.9'), 'bot');
  assert.equal(classifyAgent('Apache-HttpClient/4.5.13 (Java/17.0.9)'), 'bot');
  assert.equal(classifyAgent('Wget/1.21.4'), 'bot');
  assert.equal(classifyAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36'), 'bot');
  assert.equal(classifyAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Playwright'), 'bot');
  assert.equal(classifyAgent('Mozilla/5.0'), 'bot');
  assert.equal(classifyAgent('Checkly/1.0 (monitor)'), 'bot');
  assert.equal(classifyAgent('Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)'), 'bot');
  assert.equal(classifyAgent('Mozilla/5.0 (compatible; preview)'), 'bot');
});

test('only a successful HTML page view is counted', () => {
  assert.equal(classifyView(view(), undefined).kind, 'human');
  assert.equal(classifyView(view({ path: '/logo.png', contentType: 'image/png' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/api/tokens', contentType: 'application/json' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/api/tokens', contentType: 'text/html' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/mcp', contentType: 'text/html' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/healthz', contentType: 'text/html' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/robots.txt', contentType: 'text/plain' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/sitemap.xml', contentType: 'text/xml' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/llms.txt', contentType: 'text/plain' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/4c969379bf6d570edce49e3e43cfdae8.txt', contentType: 'text/plain' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/internal/analytics', contentType: 'application/json' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/embed/stellar-xaum' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ path: '/embed' }), undefined).kind, 'human');
  assert.equal(classifyView(view({ path: '/.well-known/reservewatch-snapshot-key', contentType: 'application/json' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ status: 404 }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ status: 301 }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ status: 503 }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ method: 'HEAD' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ purpose: 'prefetch' }), undefined).kind, 'skip');
  assert.equal(classifyView(view({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }), undefined).kind, 'filtered');
  assert.equal(classifyView(view({ acceptLanguage: '' }), undefined).kind, 'filtered');
  assert.equal(classifyView(view({ acceptLanguage: '   ' }), undefined).kind, 'filtered');
  assert.equal(classifyView(view({ userAgent: 'axios/1.6.2' }), undefined).kind, 'filtered');
  assert.equal(classifyView(view({ selfHeader: 'monitor-secret' }), undefined, 'monitor-secret').kind, 'skip');
  assert.equal(classifyView(view({ selfHeader: 'wrong' }), undefined, 'monitor-secret').kind, 'human');
  assert.equal(selfOptOut('monitor-secret', ''), false);
  assert.equal(selfOptOut('', 'monitor-secret'), false);
  assert.equal(selfOptOut('monitor-secret', 'monitor-secret'), true);
  assert.equal(beaconSameOrigin({ site: 'same-origin', referrer: '', host: '127.0.0.1' }), true);
  assert.equal(beaconSameOrigin({ site: 'cross-site', referrer: 'https://thereservewatch.com/', host: '127.0.0.1' }), false);
  assert.equal(beaconSameOrigin({ site: '', referrer: '', host: '127.0.0.1' }), false);
  const ai = classifyView(view({ userAgent: 'GPTBot/1.2', path: '/learn' }), undefined);
  assert.equal(ai.kind, 'ai');
  assert.equal(ai.path, '/learn');
});

test('referrers collapse to a host bucket and locales come from the path prefix', () => {
  assert.equal(referrerBucket(''), 'direct');
  assert.equal(referrerBucket('https://thereservewatch.com/token/x'), 'direct');
  assert.equal(referrerBucket('https://www.google.com/search?q=gold'), 'google');
  assert.equal(referrerBucket('https://google.co.uk/search?q=gold'), 'google');
  assert.equal(referrerBucket('https://news.google.com/articles'), 'google');
  assert.equal(referrerBucket('https://gemini.google.com/app'), 'gemini');
  assert.equal(referrerBucket('https://copilot.microsoft.com/chats'), 'gemini');
  assert.equal(referrerBucket('https://www.bing.com/search?q=gold'), 'bing');
  assert.equal(referrerBucket('https://t.co/abc'), 'x');
  assert.equal(referrerBucket('https://x.com/someone/status/1'), 'x');
  assert.equal(referrerBucket('https://twitter.com/i/web'), 'x');
  assert.equal(referrerBucket('https://chatgpt.com/c/1'), 'chatgpt');
  assert.equal(referrerBucket('https://chat.openai.com/c/1'), 'chatgpt');
  assert.equal(referrerBucket('https://www.perplexity.ai/search?q=1'), 'perplexity');
  assert.equal(referrerBucket('https://claude.ai/chat'), 'claude');
  assert.equal(referrerBucket('https://news.ycombinator.com/item?id=1'), 'news.ycombinator.com');
  assert.equal(referrerBucket('https://203.0.113.9/secret'), 'other');
  const es = classifyView(view({ path: '/es/about', referrer: 'https://chatgpt.com/c/1' }), undefined);
  assert.equal(es.locale, 'es');
  assert.equal(es.referrer, 'chatgpt');
  assert.equal(classifyView(view({ path: '/ja/learn' }), undefined).locale, 'ja');
  assert.equal(classifyView(view({ path: '/ko' }), undefined).locale, 'ko');
  assert.equal(classifyView(view({ path: '/essential' }), undefined).locale, 'en');
  assert.equal(classifyView(view({ path: '/' }), undefined).locale, 'en');
});

test('IP exclusion supports IPv4, IPv6, and CIDR, and an empty list excludes nothing', () => {
  const rules = parseExcludeList('203.0.113.0/24, 2001:db8:abcd::/48, 192.0.2.10, ::1');
  assert.equal(ipExcluded('203.0.113.9', rules), true);
  assert.equal(ipExcluded('203.0.113.255', rules), true);
  assert.equal(ipExcluded('203.0.114.1', rules), false);
  assert.equal(ipExcluded('192.0.2.10', rules), true);
  assert.equal(ipExcluded('192.0.2.11', rules), false);
  assert.equal(ipExcluded('2001:db8:abcd:1::99', rules), true);
  assert.equal(ipExcluded('2001:DB8:ABCD:1::99', rules), true);
  assert.equal(ipExcluded('2001:db8:abce::1', rules), false);
  assert.equal(ipExcluded('::1', rules), true);
  assert.equal(ipExcluded('::2', rules), false);
  assert.equal(ipExcluded('::ffff:203.0.113.9', rules), true);
  assert.equal(ipExcluded('203.0.113.9', parseExcludeList('::ffff:203.0.113.0/120')), true);
  assert.equal(ipExcluded('198.51.100.10', parseExcludeList(undefined)), false);
  assert.equal(ipExcluded('198.51.100.10', parseExcludeList('')), false);
  assert.equal(ipExcluded('10.1.2.3', parseExcludeList('not-an-ip, 10.0.0.0/8')), true);
  const home = parseExcludeList('2001:db8:1111:2222::/64');
  assert.equal(ipExcluded('2001:db8:1111:2222:aaaa:bbbb:cccc:dddd', home), true);
  assert.equal(ipExcluded('2001:db8:1111:2223::1', home), false);
  assert.equal(classifyView(view({ ip: '203.0.113.9' }), '203.0.113.0/24').kind, 'skip');
  assert.equal(classifyView(view({ ip: '203.0.113.9', userAgent: 'GPTBot/1.0' }), '203.0.113.9').kind, 'skip');
  assert.equal(classifyView(view({ ip: '198.51.100.8' }), undefined).kind, 'human');
});

test('daily totals keep humans and AI crawlers apart and do not store the IP or user agent', () => {
  const clock = new Date('2026-12-03T23:30:00Z');
  const counter = createAnalytics({
    now: () => clock,
    machineId: 'test-machine',
    startedAt: new Date('2026-12-01T00:00:00Z'),
    excludeIps: () => '203.0.113.0/24',
  });
  counter.confirm(view({ path: '/methodology?utm=secret-token', at: new Date('2026-12-03T23:30:00Z'), referrer: 'https://www.google.co.uk/search?q=1' }));
  counter.confirm(view({ path: '/methodology/', at: new Date('2026-12-04T00:10:00Z'), referrer: 'https://thereservewatch.com/' }));
  counter.confirm(view({ path: '/es', at: new Date('2026-12-04T01:00:00Z'), referrer: 'https://t.co/abc' }));
  counter.note(view({ path: '/logo.png', contentType: 'image/png', at: new Date('2026-12-04T01:00:00Z') }));
  counter.note(view({ path: '/api/news', contentType: 'application/json', at: new Date('2026-12-04T01:00:00Z') }));
  counter.note(view({ userAgent: 'Googlebot/2.1', at: new Date('2026-12-04T01:00:00Z') }));
  counter.note(view({ userAgent: 'GPTBot/1.2', path: '/learn', at: new Date('2026-12-04T01:00:00Z') }));
  counter.note(view({ ip: '203.0.113.8', at: new Date('2026-12-04T01:00:00Z') }));
  counter.note(view({ path: '/about', at: new Date('2026-12-04T01:00:00Z') }));
  const excluded = createAnalytics({ excludeIps: () => '203.0.113.0/24' });
  excluded.confirm(view({ ip: '203.0.113.8' }));
  assert.equal(excluded.report(1).totals.views, 0);

  const report = counter.report(2, new Date('2026-12-04T12:00:00Z'));
  assert.equal(report.days, 2);
  assert.equal(report.from, '2026-12-03');
  assert.equal(report.to, '2026-12-04');
  assert.equal(report.series[0]?.date, '2026-12-03');
  assert.equal(report.series[0]?.views, 1);
  assert.equal(report.series[0]?.paths['/methodology'], 1);
  assert.equal(report.series[0]?.referrers.google, 1);
  assert.equal(report.series[0]?.locales.en, 1);
  assert.equal(report.series[1]?.views, 2);
  assert.equal(report.series[1]?.paths['/methodology'], 1);
  assert.equal(report.series[1]?.paths['/es'], 1);
  assert.equal(report.series[1]?.referrers.direct, 1);
  assert.equal(report.series[1]?.referrers.x, 1);
  assert.equal(report.series[1]?.locales.es, 1);
  assert.equal(report.series[0]?.uniques, 1);
  assert.equal(report.series[1]?.aiCrawlers, 1);
  assert.equal(report.series[1]?.aiPaths['/learn'], 1);
  assert.equal(report.series[1]?.paths['/learn'], undefined);
  assert.equal(report.series[1]?.paths['/about'], undefined);
  assert.equal(report.series[1]?.filtered, 1);
  assert.equal(report.series[1]?.filteredPaths['/methodology'], 1);
  assert.equal(report.series[1]?.uniques, 1);
  assert.equal(report.totals.views, 3);
  assert.equal(report.totals.aiCrawlers, 1);
  assert.equal(report.totals.filtered, 1);
  assert.equal(report.totals.uniques, 2);
  assert.equal(report.persistence, 'memory');
  assert.equal(report.machineId, 'test-machine');
  assert.equal(report.startedAt, '2026-12-01T00:00:00.000Z');
  const raw = JSON.stringify(report);
  assert.equal(raw.includes('198.51.100.20'), false);
  assert.equal(raw.includes('203.0.113.8'), false);
  assert.equal(raw.includes('secret-token'), false);
  assert.equal(raw.includes('Chrome/120'), false);
  assert.equal(raw.includes('GPTBot'), false);
});

test('unknown referrer hosts are capped and the file keeps aggregates only', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-analytics-'));
  const counter = createAnalytics({ dir, persist: true, machineId: 'machine-a', startedAt: new Date('2026-12-01T00:00:00Z') });
  for (let i = 0; i < 45; i++) counter.confirm(view({ referrer: `https://host${i}.example/page` }));
  const refs = counter.report(1).series.at(-1)!.referrers;
  const custom = Object.keys(refs).filter(key => key.endsWith('.example'));
  assert.equal(custom.length, 40);
  assert.equal(refs.other, 5);
  counter.flush();
  const file = path.join(dir, 'analytics.json');
  const text = fs.readFileSync(file, 'utf8');
  assert.equal(text.includes('198.51.100.20'), false);
  assert.equal(text.includes('Chrome'), false);
  const again = createAnalytics({ dir, persist: true, machineId: 'machine-b', startedAt: new Date('2026-12-02T00:00:00Z') });
  const loaded = again.report(1);
  assert.equal(loaded.persistence, 'file');
  assert.equal(loaded.dataFile, 'analytics.json');
  assert.equal(loaded.totals.views, 45);
  assert.equal(loaded.totals.uniques, 1);
  assert.equal(text.includes(visitorHash('198.51.100.20', CHROME, 'x', 'salt')), false);
  assert.equal(loaded.machineId, 'machine-b');
  fs.writeFileSync(file, '{');
  const broken = createAnalytics({ dir, persist: true });
  assert.equal(broken.report(1).totals.views, 0);
});

test('a daily visitor hash rotates with the day and does not contain the IP', () => {
  const one = visitorHash('198.51.100.20', CHROME, '2026-12-04', 'salt-a');
  const same = visitorHash('198.51.100.20', CHROME, '2026-12-04', 'salt-a');
  const next = visitorHash('198.51.100.20', CHROME, '2026-12-05', 'salt-a');
  const other = visitorHash('198.51.100.21', CHROME, '2026-12-04', 'salt-a');
  assert.equal(one, same);
  assert.notEqual(one, next);
  assert.notEqual(one, other);
  assert.equal(one.includes('198.51.100.20'), false);
  assert.equal(one.length, 16);
});

test('an older analytics file without filtered or unique fields still loads its view totals', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-analytics-old-'));
  const file = path.join(dir, 'analytics.json');
  fs.writeFileSync(file, JSON.stringify({
    version: 1,
    days: { '2026-12-04': { views: 12, aiCrawlers: 3, paths: { '/about': 12 }, referrers: { direct: 12 }, locales: { en: 12 }, aiPaths: { '/learn': 3 } } },
  }));
  const loaded = createAnalytics({ dir, persist: true, now: () => new Date('2026-12-04T12:00:00Z') });
  const report = loaded.report(1);
  assert.equal(report.totals.views, 12);
  assert.equal(report.totals.aiCrawlers, 3);
  assert.equal(report.totals.filtered, 0);
  assert.equal(report.totals.uniques, 0);
  assert.equal(report.series[0]?.paths['/about'], 12);
  loaded.confirm(view({ at: new Date('2026-12-04T13:00:00Z') }));
  const after = loaded.report(1);
  assert.equal(after.totals.views, 13);
  assert.equal(after.totals.uniques, 1);
});

test('the read token is compared in full and is absent when unset', () => {
  assert.equal(tokensMatch('secret', 'secret'), true);
  assert.equal(tokensMatch('secret', 'secret2'), false);
  assert.equal(tokensMatch('a', 'ab'), false);
  assert.equal(analyticsAuthorized('secret', ''), false);
  assert.equal(analyticsAuthorized('', ''), false);
  assert.equal(analyticsAuthorized('secret', 'secret'), true);
  assert.equal(presentedToken('Bearer secret', 'other'), 'secret');
  assert.equal(presentedToken('bearer secret', undefined), 'secret');
  assert.equal(presentedToken('Basic secret', 'header-token'), 'header-token');
  assert.equal(presentedToken(undefined, ' header-token '), 'header-token');
  assert.equal(parseDays(undefined), 7);
  assert.equal(parseDays(''), 7);
  assert.equal(parseDays('7'), 7);
  assert.equal(parseDays('121'), 120);
  assert.equal(parseDays('0'), null);
  assert.equal(parseDays('01'), null);
  assert.equal(parseDays('nope'), null);
  assert.equal(parseDays(['3']), 3);
  const xml = sitemapXml('2026-12-03', '2026-11-22');
  assert.equal(xml.includes('/internal/'), false);
  assert.match(robotsTxt(), /Disallow: \/internal\//);
});

test('GET /internal/analytics is token-gated, noindex, and counts only human HTML pages', async () => {
  const previousToken = process.env.ANALYTICS_TOKEN;
  const previousExclude = process.env.ANALYTICS_EXCLUDE_IPS;
  delete process.env.ANALYTICS_TOKEN;
  process.env.ANALYTICS_EXCLUDE_IPS = '203.0.113.0/24, 2001:db8:abcd::/48';
  resetAnalyticsForTests();
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const origin = `http://127.0.0.1:${port}`;
  const human = {
    'user-agent': CHROME,
    'accept-language': 'en-US,en;q=0.9',
    'fly-client-ip': '198.51.100.20',
  };
  const beacon = (p: string, referrer: string, headers: Record<string, string> = {}) => fetch(origin + '/internal/beacon', {
    method: 'POST',
    headers: {
      'content-type': 'text/plain',
      'user-agent': CHROME,
      'accept-language': 'en-US,en;q=0.9',
      'sec-fetch-site': 'same-origin',
      'fly-client-ip': '198.51.100.20',
      ...headers,
    },
    body: JSON.stringify({ p, r: referrer }),
  });
  const get = (p: string, headers: Record<string, string> = human, redirect: RequestRedirect = 'follow') =>
    fetch(origin + p, { headers, redirect });
  try {
    const hidden = await get('/internal/analytics');
    assert.equal(hidden.status, 404);
    assert.equal(hidden.headers.get('x-robots-tag'), 'noindex');
    assert.equal(await hidden.text(), 'Not found');
    assert.equal(hidden.headers.get('set-cookie'), null);

    process.env.ANALYTICS_TOKEN = 'weekly-report-token';
    const wrong = await get('/internal/analytics', { authorization: 'Bearer wrong-token' });
    assert.equal(wrong.status, 404);
    assert.equal(await wrong.text(), 'Not found');
    const wrongHeader = await get('/internal/analytics', { 'x-analytics-token': 'nope' });
    assert.equal(wrongHeader.status, 404);

    const pages: Array<[string, Record<string, string>]> = [
      ['/methodology?utm_source=newsletter', { ...human, referer: 'https://www.google.com/search?q=gold' }],
      ['/methodology/', { ...human, referer: 'https://thereservewatch.com/about' }],
      ['/es', { ...human, referer: 'https://chatgpt.com/c/1' }],
      ['/ja/about', { ...human, referer: 'https://www.perplexity.ai/search?q=1' }],
      ['/ko', { ...human, referer: 'https://claude.ai/chat' }],
      ['/about', { ...human, referer: 'https://analytics-fixture.example/item?user=secret-token' }],
      ['/diamonds', { ...human, referer: 'https://t.co/abc' }],
    ];
    for (const [p, headers] of pages) {
      const res = await get(p, headers);
      assert.equal(res.status, 200, p);
      await res.text();
    }
    const privacy = await get('/privacy', { ...human, referer: 'https://copilot.microsoft.com/chats' });
    assert.equal(privacy.status, 200);
    const privacyHtml = await privacy.text();
    assert.match(privacyHtml, /December 4, 2026/);
    assert.match(privacyHtml, /The site counts page views without cookies or personal data/);
    assert.match(privacyHtml, /without storing IP addresses or full browser identifiers/);
    assert.equal(privacyHtml.includes('Website analytics are'), false);
    assert.equal(privacyHtml.includes('plausible.io'), false);
    assert.equal(privacy.headers.get('set-cookie'), null);
    const description = privacyHtml.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    assert.ok(description.length > 0 && description.length <= 155, description);
    assert.match(privacyHtml, /\/internal\/beacon/);
    assert.equal(privacyHtml.includes('document.cookie'), false);

    const logo = await get('/logo.png');
    assert.equal(logo.status, 200);
    await logo.arrayBuffer();
    const api = await get('/api/tokens');
    assert.equal(api.headers.get('content-type')?.includes('json'), true);
    await api.text();
    const robots = await get('/robots.txt');
    const robotsBody = await robots.text();
    assert.match(robotsBody, /Disallow: \/internal\//);
    const sitemap = await get('/sitemap.xml');
    const sitemapBody = await sitemap.text();
    assert.equal(sitemapBody.includes('/internal/'), false);
    await (await get('/healthz')).text();
    await (await get('/llms.txt')).text();
    const indexKey = process.env.INDEXNOW_KEY;
    process.env.INDEXNOW_KEY = 'indexnowanalytics1';
    const keyFile = await get('/indexnowanalytics1.txt');
    assert.equal(keyFile.status, 200);
    await keyFile.text();
    if (indexKey == null) delete process.env.INDEXNOW_KEY;
    else process.env.INDEXNOW_KEY = indexKey;

    const redir = await get('/ledger/xrpl', human, 'manual');
    assert.equal(redir.status, 301);
    await redir.text();
    const missing = await get('/no-such-analytics-page');
    assert.equal(missing.status, 404);
    await missing.text();
    await (await get('/faq', { ...human, 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' })).text();
    await (await get('/learn', { ...human, 'user-agent': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot' })).text();
    await (await get('/contact', { ...human, 'fly-client-ip': '203.0.113.50' })).text();
    await (await get('/contact', { ...human, 'fly-client-ip': '2001:db8:abcd:9::1' })).text();
    await (await get('/terms', { ...human, 'user-agent': 'curl/8.6.0' })).text();
    await (await get('/briefs', { ...human, 'user-agent': '' })).text();
    await (await get('/alerts', { ...human, 'user-agent': 'Fly-Health-Check/1' })).text();
    const head = await fetch(origin + '/methodology', { method: 'HEAD', headers: human });
    assert.equal(head.status, 200);
    await head.text();

    const confirmed: Array<[string, string]> = [
      ['/methodology', 'https://www.google.com/search?q=gold'],
      ['/methodology', ''],
      ['/es', 'https://chatgpt.com/c/1'],
      ['/ja/about', 'https://www.perplexity.ai/search?q=1'],
      ['/ko', 'https://claude.ai/chat'],
      ['/about', 'https://analytics-fixture.example/item?user=secret-token'],
      ['/diamonds', 'https://t.co/abc'],
      ['/privacy', 'https://copilot.microsoft.com/chats'],
    ];
    for (const [p, referrer] of confirmed) {
      const res = await beacon(p, referrer);
      assert.equal(res.status, 204, p);
      assert.equal(res.headers.get('set-cookie'), null);
      await res.text();
    }
    const ignored = await beacon('/methodology', 'https://www.google.com/search?q=gold', { 'sec-fetch-site': 'cross-site' });
    assert.equal(ignored.status, 204);
    await ignored.text();
    const scripted = await beacon('/terms', '', { 'user-agent': 'axios/1.6.2' });
    assert.equal(scripted.status, 204);
    await scripted.text();
    const previousSelf = process.env.ANALYTICS_SELF_HEADER;
    process.env.ANALYTICS_SELF_HEADER = 'monitor-secret';
    const opted = await get('/state', { ...human, 'x-rw-self': 'monitor-secret' });
    const optedHtml = await opted.text();
    assert.equal(opted.status, 200);
    assert.equal(optedHtml.includes('/internal/beacon'), false);
    const optedBeacon = await beacon('/state', 'https://www.google.com/', { 'x-rw-self': 'monitor-secret' });
    assert.equal(optedBeacon.status, 204);
    await optedBeacon.text();
    if (previousSelf == null) delete process.env.ANALYTICS_SELF_HEADER;
    else process.env.ANALYTICS_SELF_HEADER = previousSelf;

    const badDays = await get('/internal/analytics?days=nope', { authorization: 'Bearer weekly-report-token' });
    assert.equal(badDays.status, 400);
    await badDays.text();
    const ok = await get('/internal/analytics?days=7', { authorization: 'Bearer weekly-report-token' });
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('x-robots-tag'), 'noindex');
    assert.match(ok.headers.get('cache-control') ?? '', /no-store/);
    assert.equal(ok.headers.get('set-cookie'), null);
    const body = await ok.json() as {
      persistence: string;
      machineId: string;
      startedAt: string;
      days: number;
      totals: { views: number; aiCrawlers: number; filtered: number; uniques: number };
      series: Array<{ paths: Record<string, number>; referrers: Record<string, number>; locales: Record<string, number>; aiPaths: Record<string, number>; filteredPaths: Record<string, number>; aiCrawlers: number; filtered: number; uniques: number }>;
      note: string;
    };
    assert.equal(body.persistence, 'memory');
    assert.ok(body.machineId.length > 0);
    assert.match(body.startedAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(body.days, 7);
    assert.match(body.note, /in memory/i);
    const today = body.series[body.series.length - 1]!;
    assert.equal(body.totals.views, 8);
    assert.equal(body.totals.aiCrawlers, 1);
    assert.equal(body.totals.filtered, 4);
    assert.equal(body.totals.uniques, 1);
    assert.equal(today.paths['/methodology'], 2);
    assert.equal(today.paths['/es'], 1);
    assert.equal(today.paths['/ja/about'], 1);
    assert.equal(today.paths['/ko'], 1);
    assert.equal(today.paths['/about'], 1);
    assert.equal(today.paths['/privacy'], 1);
    assert.equal(today.paths['/diamonds'], 1);
    assert.equal(today.paths['/contact'], undefined);
    assert.equal(today.paths['/learn'], undefined);
    assert.equal(today.paths['/faq'], undefined);
    assert.equal(today.paths['/logo.png'], undefined);
    assert.equal(today.referrers.google, 1);
    assert.equal(today.referrers.direct, 1);
    assert.equal(today.referrers.chatgpt, 1);
    assert.equal(today.referrers.perplexity, 1);
    assert.equal(today.referrers.claude, 1);
    assert.equal(today.referrers['analytics-fixture.example'], 1);
    assert.equal(today.referrers.gemini, 1);
    assert.equal(today.referrers.x, 1);
    assert.equal(today.locales.en, 5);
    assert.equal(today.locales.es, 1);
    assert.equal(today.locales.ja, 1);
    assert.equal(today.locales.ko, 1);
    assert.equal(today.aiCrawlers, 1);
    assert.equal(today.aiPaths['/learn'], 1);
    assert.equal(today.filtered, 4);
    assert.equal(today.uniques, 1);
    assert.equal(today.filteredPaths['/faq'], 1);
    assert.equal(today.filteredPaths['/terms'], 1);
    assert.equal(today.filteredPaths['/briefs'], 1);
    assert.equal(today.filteredPaths['/alerts'], 1);
    assert.equal(today.paths['/state'], undefined);
    const encoded = JSON.stringify(body);
    assert.equal(encoded.includes('secret-token'), false);
    assert.equal(encoded.includes('203.0.113'), false);
    assert.equal(encoded.includes('2001:db8'), false);
    assert.equal(encoded.includes('198.51.100'), false);
    assert.equal(encoded.includes('Googlebot'), false);
    assert.equal(encoded.includes('GPTBot'), false);
    assert.equal(encoded.includes(CHROME), false);

    const byHeader = await get('/internal/analytics?days=1', { 'x-analytics-token': 'weekly-report-token' });
    assert.equal(byHeader.status, 200);
    const one = await byHeader.json() as { days: number };
    assert.equal(one.days, 1);
  } finally {
    if (previousToken == null) delete process.env.ANALYTICS_TOKEN;
    else process.env.ANALYTICS_TOKEN = previousToken;
    if (previousExclude == null) delete process.env.ANALYTICS_EXCLUDE_IPS;
    else process.env.ANALYTICS_EXCLUDE_IPS = previousExclude;
    resetAnalyticsForTests();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
