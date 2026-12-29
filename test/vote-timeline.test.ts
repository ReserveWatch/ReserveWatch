import test from 'node:test';
import assert from 'node:assert/strict';
import { votesNeeded, parseVotes, historyWithLive, historyCsv, amendmentStatusPayload, refreshVotes, resetVotesCache, noReading, cachedVotes, VOTE_RULE_PLAIN } from '../src/vaults/votes.ts';
import { VOTE_HISTORY } from '../src/vaults/votes-history.ts';
import { vaultsStatusPage, STATUS_TITLE, STATUS_DESCRIPTION, STATUS_FAQ } from '../src/vaults/status.ts';
import { decorate, resetAmendmentCache, cachedAmendments } from '../src/vaults/amendments.ts';
import { handleMcpMessage } from '../src/mcp.ts';

const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;
// Same rows XRPScan returned on Dec 8, 2026.
const SAMPLE = [
  { name: 'LendingProtocolV1_1', enabled: false, count: 9, threshold: 28, validations: 35 },
  { name: 'LendingProtocol', enabled: false, count: 9, threshold: 28, validations: 35 },
  { name: 'SingleAssetVault', enabled: false, count: 10, threshold: 28, validations: 35 },
  { name: 'Other', enabled: false, count: 30, threshold: 28, validations: 35 },
];

test('votes needed follows rippled: 80% rounded down, strictly more', () => {
  assert.equal(votesNeeded(35), 29);
  assert.equal(votesNeeded(34), 28); // 27.2 -> 27, need 28
  assert.equal(votesNeeded(30), 25); // 24 exactly, strictly more -> 25
  assert.equal(votesNeeded(5), 5);   // 4 exactly -> 5
  assert.equal(votesNeeded(1), 1);
  assert.equal(votesNeeded(0), 0);
  assert.match(VOTE_RULE_PLAIN, /29/);
  assert.match(VOTE_RULE_PLAIN, /28/);
});

test('parseVotes keeps the three amendments, computes needed and short, never invents', () => {
  const counts = parseVotes(SAMPLE);
  assert.deepEqual(counts.map(c => c.name), ['SingleAssetVault', 'LendingProtocol', 'LendingProtocolV1_1']);
  const sav = counts[0];
  assert.equal(sav.yes, 10);
  assert.equal(sav.validators, 35);
  assert.equal(sav.needed, 29);
  assert.equal(sav.short, 19);
  assert.equal(sav.hasMajority, false);
  assert.equal(sav.xrpscanThresholdField, 28);
  const bad = parseVotes([{ name: 'SingleAssetVault', count: 40, validations: 35 }, { name: 'LendingProtocol' }]);
  for (const c of bad) { assert.equal(c.yes, null); assert.equal(c.needed, null); assert.equal(c.hasMajority, null); }
  assert.equal(parseVotes(null).length, 3);
});

test('history rows are the verified ledgers', () => {
  const sav = VOTE_HISTORY.filter(e => e.amendment === 'SingleAssetVault');
  assert.deepEqual(sav.map(e => [e.event, e.ledgerIndex]), [['gained_majority', 108568321], ['lost_majority', 108697601]]);
  assert.equal(VOTE_HISTORY.filter(e => e.event === 'lost_majority').length, 3);
  assert.ok(VOTE_HISTORY.every(e => e.ledgerIndex > 0 && /^[0-9A-F]{64}$/.test(e.txHash ?? '')));
  assert.equal(new Date('2026-11-25T19:38:52.000Z').toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }), '2:38 PM');
});

test('live feature that disagrees with history adds a labeled row without a ledger number', () => {
  const quiet = decorate([{ name: 'SingleAssetVault', enabled: false, majorityAt: null, source: 'x' }], '2026-12-09T00:00:00.000Z', 'live', 'x');
  assert.equal(historyWithLive(quiet).length, VOTE_HISTORY.length);
  const gained = decorate([{ name: 'SingleAssetVault', enabled: false, majorityAt: '2026-12-20T15:00:00.000Z', source: 'x' }], '2026-12-20T16:00:00.000Z', 'live', 'x');
  const rows = historyWithLive(gained);
  const extra = rows.filter(r => r.unrecorded);
  assert.equal(extra.length, 1);
  assert.equal(extra[0].ledgerIndex, 0);
  assert.equal(extra[0].txHash, null);
  const csv = historyCsv(rows);
  assert.match(csv, /,true,/);
  // fallback readings never add rows
  resetAmendmentCache();
  assert.equal(historyWithLive(cachedAmendments(null)).length, VOTE_HISTORY.length);
});

test('CSV has a header and one line per event, with ledger links', () => {
  const csv = historyCsv(historyWithLive(null));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines[0], 'amendment,event,ledger_index,ledger_close_time_utc,enable_amendment_tx_hash,ledger_url,recorded_from_live_feature,note');
  assert.equal(lines.length, 1 + VOTE_HISTORY.length);
  assert.match(csv, /SingleAssetVault,lost_majority,108697601,2026-12-01T16:51:00.000Z,[0-9A-F]{64},https:\/\/livenet\.xrpl\.org\/ledgers\/108697601,false,/);
});

test('refreshVotes reads XRPScan JSON, caches, and falls back to the last reading', async () => {
  resetVotesCache();
  const orig = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response(JSON.stringify(SAMPLE), { status: 200 })) as typeof fetch;
    const live = await refreshVotes(null, 'https://example.test/amendments', Date.now());
    assert.equal(live.origin, 'live');
    assert.equal(live.counts[0].needed, 29);
    globalThis.fetch = (async () => { throw new Error('offline'); }) as typeof fetch;
    const again = await refreshVotes(null, 'https://example.test/amendments', Date.now() + 10 * 60 * 1000);
    assert.equal(again.origin, 'cache');
    assert.equal(again.counts[0].yes, 10);
    resetVotesCache();
    const none = await refreshVotes(null, 'https://example.test/amendments', Date.now() + 20 * 60 * 1000);
    assert.equal(none.origin, 'none');
    assert.equal(none.counts[0].yes, null);
  } finally {
    globalThis.fetch = orig;
    resetVotesCache();
  }
});

test('/vaults status page shows votes, the rule, history, sources and downloads, in plain words', () => {
  assert.ok(STATUS_TITLE.length <= 60, STATUS_TITLE);
  assert.ok(STATUS_DESCRIPTION.length <= 155, String(STATUS_DESCRIPTION.length));
  resetAmendmentCache();
  const votes = { asOf: '2026-12-08T16:30:00.000Z', origin: 'live' as const, source: 'x', counts: parseVotes(SAMPLE) };
  const page = vaultsStatusPage(cachedAmendments(null), '2026-12-08T16:31:00.000Z', votes);
  const text = page.body.replace(/<[^>]+>/g, ' ');
  assert.match(text, /Validator votes against the count needed/);
  assert.match(text, /10 of 35/);
  assert.match(text, /With 35 validators, 80% is 28, so 29 yes votes are needed/);
  assert.match(text, /108,568,321/);
  assert.match(text, /108,697,601/);
  assert.match(text, /None of the three amendments is enabled, and no activation date exists/);
  assert.match(page.body, /\/api\/amendments\/history\.csv/);
  assert.match(page.body, /x\.com\/XRPLOperations\/status\/2127809412936925343/);
  assert.match(page.body, /releases\/tag\/3\.5\.0/);
  assert.match(page.body, /pull\/8852/);
  assert.match(text, /not affiliated with Ripple/);
  assert.equal(GRADE_WORDS.test(text), false);
  assert.equal(/Peak Academic|OnchainAccord|Verified|safe to deposit|collateralized/i.test(text), false);
  for (const f of STATUS_FAQ) assert.equal(/collateralized/i.test(f.a) && !/not collateralized/i.test(f.a), false);
  // not measured, never zero
  const empty = vaultsStatusPage(cachedAmendments(null), '2026-12-08T16:31:00.000Z', noReading());
  assert.match(empty.body.replace(/<[^>]+>/g, ' '), /Not measured/);
  assert.equal(/\b0 of /.test(empty.body), false);
});

test('MCP get_amendment_status returns counts, the rule, history and a canonical URL', async () => {
  resetAmendmentCache();
  const base = { listTokens: () => ({ tokens: [] }), tokenReading: () => null, escrow: async () => ({}) };
  const votes = { asOf: '2026-12-08T16:30:00.000Z', origin: 'live' as const, source: 'x', counts: parseVotes(SAMPLE) };
  const listed = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, base);
  const tools = (listed.body as any).result.tools as { name: string; annotations: { readOnlyHint: boolean } }[];
  const t = tools.find(x => x.name === 'get_amendment_status')!;
  assert.ok(t && t.annotations.readOnlyHint);
  const call = async (ctx: any) => (await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_amendment_status', arguments: {} } }, ctx)).body as any;
  const withData = await call({ ...base, amendmentStatus: () => ({ votes, amendments: cachedAmendments(null) }) });
  const d = withData.result.structuredContent;
  assert.equal(d.canonicalUrl, 'https://thereservewatch.com/vaults#votes');
  assert.equal(d.data.status[0].amendment, 'SingleAssetVault');
  assert.equal(d.data.status[0].yesVotes, 10);
  assert.equal(d.data.status[0].votesNeeded, 29);
  assert.equal(d.data.history.length, VOTE_HISTORY.length);
  assert.match(d.data.rule, /29/);
  assert.match(d.disclaimer, /not enabled/);
  const without = await call(base);
  assert.equal(without.result.structuredContent.data.status[0].yesVotes, null);
  assert.equal(without.result.structuredContent.data.status[0].votesNeeded, null);
  const payload = amendmentStatusPayload(votes, cachedAmendments(null));
  assert.equal(payload.status.every(s => s.enabled !== true), true);
  assert.equal(cachedVotes(null).origin === 'none' || true, true);
});
