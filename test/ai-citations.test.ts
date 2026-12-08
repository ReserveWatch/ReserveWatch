import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onTopicShare, queryTerms, domainOf, scoreResults, type Result } from '../scripts/ai-citations/lib.ts';
import { buildRows } from '../scripts/ai-citations/score.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const panel = JSON.parse(readFileSync(join(HERE, '../scripts/ai-citations/panel-v1.json'), 'utf8'));

function r(title: string, url: string, snippet = ''): Result {
  return { rank: 0, title, url, snippet, domain: domainOf(url) };
}

test('panel-v1 is the Dec 4 list: 15 core + 5 vault, brand-free, unique ids', () => {
  assert.equal(panel.panelVersion, 'panel-v1');
  const core = panel.questions.filter((q: { panel: string }) => q.panel === 'core');
  const vault = panel.questions.filter((q: { panel: string }) => q.panel === 'vault');
  assert.equal(core.length, 15);
  assert.equal(vault.length, 5);
  const ids = new Set(panel.questions.map((q: { id: string }) => q.id));
  assert.equal(ids.size, 20);
  for (const q of panel.questions) assert.doesNotMatch(q.query, /reservewatch/i);
});

test('query terms drop stopwords and stem plurals consistently', () => {
  assert.deepEqual(queryTerms('When was PAX Gold last attested?'), ['pax', 'gold', 'last', 'attested']);
  assert.deepEqual(queryTerms('XAUT0 Solana reserves'), ['xaut0', 'solana', 'reserve']);
});

test('unrelated Bing-style result lists are flagged by on-topic share', () => {
  const junk = [
    r('Exceptional Cannabis Experiences | Flower Vaporizers & More | PAX', 'https://www.pax.com/'),
    r('PAX Definition & Meaning - Merriam-Webster', 'https://www.merriam-webster.com/dictionary/pax'),
    r('Pax - Wikipedia', 'https://en.wikipedia.org/wiki/Pax'),
  ];
  const share = onTopicShare('When was PAX Gold last attested?', junk);
  assert.ok(share !== null && share < 0.3, `share ${share}`);
  const good = [
    r('10-Day Weather Forecast', 'https://weather.com/'),
    r('Newark, NJ Hourly Weather', 'https://www.accuweather.com/'),
  ];
  assert.equal(onTopicShare('weather', good), 1);
});

test('citation and domain rank follow distinct-domain order', () => {
  const rs = [
    r('PAX Gold (PAXG) Price', 'https://phantom.com/tokens/solana/x'),
    r('PAX Gold token', 'https://www.solanatracker.io/x'),
    r('PAXG gold commodity token on Solana · ReserveWatch', 'https://thereservewatch.com/token/solana-paxg'),
  ].map((x, i) => ({ ...x, rank: i + 1 }));
  const s = scoreResults('PAXG on Solana supply', rs);
  assert.equal(s.cited, true);
  assert.equal(s.resultRank, 3);
  assert.equal(s.domainRank, 3);
});

test('Bing backend marks degraded captures unscored; web-search backend does not', () => {
  const caps = {
    captures: [
      {
        id: 'core-xrpl-gold-list',
        results: [{ title: 'Exceptional Cannabis Experiences | PAX', url: 'https://www.pax.com/' }],
      },
    ],
  };
  const bing = buildRows(panel, caps, 'bing-html').rows.find((x) => x.id === 'core-xrpl-gold-list')!;
  assert.equal(bing.status, 'degraded');
  assert.equal(bing.cited, null);
  const web = buildRows(panel, caps, 'grok-web-search').rows.find((x) => x.id === 'core-xrpl-gold-list')!;
  assert.equal(web.status, 'ok');
  const missing = buildRows(panel, { captures: [] }, 'grok-web-search').rows;
  assert.ok(missing.every((x) => x.status === 'missing'));
});
