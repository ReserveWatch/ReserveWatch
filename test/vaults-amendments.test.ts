import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { decorate, resetAmendmentCache } from '../src/vaults/amendments.ts';
import { dailyVoteChart, dailyVotesCsv, loadDailyVotes, recordDailyVotes } from '../src/vaults/daily-votes.ts';
import { cachedMajorityScan, resetMajorityScan } from '../src/vaults/majority-scan.ts';
import { noRelatedReading, resetRelatedCache, RELATED_CLEANUP, RELATED_V1_2 } from '../src/vaults/related.ts';
import { vaultsStatusPage } from '../src/vaults/status.ts';
import { parseValidatorRegistry, resetValidatorCache, tallyValidators, unavailableValidators, validatorYesCounts } from '../src/vaults/validators.ts';
import { amendmentStateDisclaimer, noReading, parseVotes } from '../src/vaults/votes.ts';
import { app } from '../src/server.ts';

const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;

function reading(enabled: boolean | null) {
  return decorate([
    { name: 'SingleAssetVault', enabled, majorityAt: null, source: 'test' },
    { name: 'LendingProtocol', enabled, majorityAt: null, source: 'test' },
    { name: 'LendingProtocolV1_1', enabled, majorityAt: null, source: 'test' },
  ], '2026-12-29T12:00:00.000Z', enabled === null ? 'fallback' : 'live', 'test');
}

test('related amendments use live cleanup status and the xrpl.org name LendingProtocolV1_2', () => {
  resetAmendmentCache();
  resetRelatedCache();
  resetValidatorCache();
  resetMajorityScan();
  const related = noRelatedReading();
  related.origin = 'live';
  related.asOf = '2026-12-29T15:00:00.000Z';
  related.featureSource = 'https://xrplcluster.com';
  related.votesSource = 'https://api.xrpscan.com/api/v1/amendments';
  related.amendments[0] = {
    name: RELATED_CLEANUP,
    development: false,
    enabled: true,
    majorityAt: null,
    votes: { name: RELATED_CLEANUP, yes: 33, validators: 35, needed: 29, xrpscanThresholdField: 28, short: 0, hasMajority: true, enabled: true },
  };
  const page = vaultsStatusPage(reading(false), '2026-12-29T15:01:00.000Z', noReading(), {
    related,
    daily: loadDailyVotes(null),
    validators: unavailableValidators(),
    scan: { checkedOn: '2026-12-29', throughLedger: 109325490, complete: true, events: [] },
  });
  const text = page.body.replace(/<[^>]+>/g, ' ');
  assert.match(text, /Related amendments/);
  assert.match(text, /fixCleanup3_5_0/);
  assert.match(text, /Enabled on mainnet/);
  assert.match(text, /33 of 35/);
  assert.match(text, /VaultWithdraw/);
  assert.match(text, /LoanBrokerDelete/);
  assert.match(page.body, /XLS-0066-lending-protocol\/66\.6-fix-cleanup-3_5_0/);
  assert.match(text, /LendingProtocolV1_2/);
  assert.match(text, /In development/);
  assert.equal(text.includes('fixLendingProtocolV1_2'), false);
  assert.match(text, /History checked 2026-12-29/);
  assert.match(text, /109,325,490/);
  assert.match(text, /validator vote table is unavailable/);
  assert.match(text, /No daily vote reading has been recorded yet/);
  assert.match(text, /not one of those ledger objects/);
  assert.equal(GRADE_WORDS.test(text), false);
  assert.equal(/collateralized|Peak Academic|OnchainAccord/i.test(text), false);

  const on = vaultsStatusPage(reading(true), '2026-12-29T15:01:00.000Z', noReading(), { related, validators: unavailableValidators() });
  assert.match(on.body, /are enabled on this reading/);
  assert.match(on.body, /not a native XLS-65 or XLS-66 vault/);
});

test('daily vote history records only measured readings and does not invent missing days', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-votes-'));
  const first = recordDailyVotes(parseVotes([
    { name: 'SingleAssetVault', enabled: false, count: 10, threshold: 28, validations: 35 },
    { name: 'LendingProtocol', enabled: false, count: 9, threshold: 28, validations: 35 },
    { name: 'LendingProtocolV1_1', enabled: false, count: 9, threshold: 28, validations: 35 },
  ]), { dir, now: '2026-12-28T01:00:00.000Z' });
  assert.equal(first.recordingStarted, '2026-12-28');
  assert.equal(first.points.length, 3);
  recordDailyVotes(parseVotes([{ name: 'SingleAssetVault', count: 40, validations: 35 }]), { dir, now: '2026-12-29T01:00:00.000Z' });
  const stored = loadDailyVotes(dir);
  assert.equal(stored.points.filter(p => p.day === '2026-12-29').length, 0);
  assert.equal(stored.points.find(p => p.amendment === 'SingleAssetVault')?.yes, 10);
  const csv = dailyVotesCsv(stored);
  assert.match(csv, /2026-12-28,SingleAssetVault,10,35,29/);
  assert.equal(csv.includes('2026-12-27'), false);
  const chart = dailyVoteChart(stored, ['SingleAssetVault']);
  assert.match(chart, /History building/);
  assert.match(chart, /recording started on 2026-12-28/);
  recordDailyVotes(parseVotes([
    { name: 'SingleAssetVault', enabled: false, count: 11, threshold: 28, validations: 35 },
  ]), { dir, now: '2026-12-29T02:00:00.000Z' });
  const two = dailyVoteChart(loadDailyVotes(dir), ['SingleAssetVault']);
  assert.match(two, /<svg /);
  assert.match(two, /2026-12-28 10, 2026-12-29 11/);
});

test('validator registry rows keep source order keys and do not guess a missing vote list', () => {
  const rows = parseValidatorRegistry([
    { master_key: 'nB', domain: 'zeta.example', unl: ['vl.ripple.com'], votes: { amendments: ['81BD2619B6B3C8625AC5D0BC01DE17F06C3F0AB95C7C87C93715B87A4FD240D8'] } },
    { master_key: 'nA', domain: 'alpha.example', unl: [], votes: {} },
  ], ['SingleAssetVault', 'LendingProtocol']);
  assert.deepEqual(rows.map(r => r.domain), ['alpha.example', 'zeta.example']);
  assert.equal(rows[0].votes.SingleAssetVault, null);
  assert.equal(rows[1].votes.SingleAssetVault, 'yes');
  assert.equal(rows[1].votes.LendingProtocol, 'no');
});

test('UNL-listed validator Yes counts equal the amendment tally in the fixture', () => {
  const sav = '81BD2619B6B3C8625AC5D0BC01DE17F06C3F0AB95C7C87C93715B87A4FD240D8';
  const lp = '565B90CA1AB2B9D42208ED10884188C64F9E19083DECB9634AAF06EB03299509';
  const fixture = [
    { master_key: 'nUnlYes', domain: 'unl-yes.example', unl: ['unl.xrplf.org', 'vl.ripple.com'], votes: { amendments: [sav, lp] } },
    { master_key: 'nUnlNo', domain: 'unl-no.example', unl: ['vl.ripple.com'], votes: { amendments: [sav] } },
    { master_key: 'nOutside', domain: 'outside.example', unl: [], votes: { amendments: [sav, lp] } },
    { master_key: 'nMissing', domain: 'missing.example', votes: { amendments: [sav, lp] } },
  ];
  const tally = { SingleAssetVault: 2, LendingProtocol: 1 };
  const rows = tallyValidators(fixture, ['SingleAssetVault', 'LendingProtocol']);
  assert.ok(rows);
  assert.equal(rows.length, 2);
  assert.deepEqual(validatorYesCounts(rows, ['SingleAssetVault', 'LendingProtocol']), tally);
  assert.equal(tallyValidators(fixture.map(({ unl, ...rest }) => rest), ['SingleAssetVault']), null);

  const related = noRelatedReading();
  const page = vaultsStatusPage(reading(false), '2026-12-29T15:01:00.000Z', noReading(), {
    related,
    validators: {
      asOf: '2026-12-29T15:00:00.000Z',
      origin: 'live',
      source: 'https://api.xrpscan.com/api/v1/validatorregistry',
      amendments: ['SingleAssetVault', 'LendingProtocol'],
      rows,
      yesCounts: validatorYesCounts(rows, ['SingleAssetVault', 'LendingProtocol']),
    },
  });
  assert.match(page.body, /UNL-listed validators whose votes make up the tally/);
  assert.match(page.body, /SingleAssetVault 2/);
  assert.match(page.body, /LendingProtocol 1/);
  assert.equal(page.body.includes('outside.example'), false);
  assert.equal(page.body.includes('missing.example'), false);
});

test('amendment API disclaimer follows enabled and majority state', () => {
  const off = amendmentStateDisclaimer(reading(false));
  assert.match(off, /not enabled and no activation date exists/);
  const held = reading(false);
  held.amendments[0] = { ...held.amendments[0], majorityAt: '2026-12-17T20:28:00.000Z' };
  assert.match(amendmentStateDisclaimer(held), /majority is held for SingleAssetVault/);
  assert.equal(/no activation date exists/.test(amendmentStateDisclaimer(held)), false);
  const on = amendmentStateDisclaimer(reading(true));
  assert.match(on, /are enabled on mainnet/);
  assert.equal(/not enabled and no activation date exists/.test(on), false);
  assert.match(amendmentStateDisclaimer(reading(null)), /was not measured/);
});

test('glossary ties the new terms to ledger fields, and amendment APIs stay noindex', async () => {
  const guide = LEARN_GUIDES.find(g => g.slug === 'xrpl-lending-vault-glossary')!;
  const html = guide.body();
  for (const phrase of ['AssetsTotal', 'AssetsAvailable', 'lsfLoanImpaired', 'NextPaymentDueDate', 'LEVersion', 'cash-basis']) {
    assert.match(html, new RegExp(phrase));
  }
  assert.match(html, /no collateral on the ledger/);
  assert.equal(cachedMajorityScan(null).checkedOn.length, 10);

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    for (const p of ['/api/amendments/daily-votes', '/api/amendments/votes.csv', '/api/amendments/validators', '/api/amendments']) {
      const res = await fetch(`http://127.0.0.1:${port}${p}`);
      assert.equal(res.headers.get('x-robots-tag'), 'noindex', p);
    }
    const daily = await (await fetch(`http://127.0.0.1:${port}/api/amendments/daily-votes`)).json() as { recordingStarted: string | null; points: unknown[] };
    assert.equal(Array.isArray(daily.points), true);
    const csv = await fetch(`http://127.0.0.1:${port}/api/amendments/votes.csv`);
    assert.match(csv.headers.get('content-type') ?? '', /csv/);
    const validators = await fetch(`http://127.0.0.1:${port}/api/amendments/validators`);
    assert.equal(validators.status, 503);
    const body = await validators.json() as { available: boolean };
    assert.equal(body.available, false);
    const page = await (await fetch(`http://127.0.0.1:${port}/vaults`)).text();
    assert.match(page, /Related amendments/);
    assert.match(page, /LendingProtocolV1_2/);
    const es = await fetch(`http://127.0.0.1:${port}/es/vaults`);
    assert.equal(es.status, 200);
    const glossary = await (await fetch(`http://127.0.0.1:${port}/es/learn/xrpl-lending-vault-glossary`)).text();
    assert.match(glossary, /AssetsTotal/);
    assert.match(glossary, /NextPaymentDueDate/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
