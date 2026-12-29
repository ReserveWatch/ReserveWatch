import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  amount, assetRef, currencyCode, eventsFromTx, isoToRipple, loanStatus, parseBroker, parseLoan, parseVault,
  rippleToIso, seriesFromTxs, tenthBpsToPct, totalsByAsset, usdEquivalent, vaultPhase,
  paymentCalendar, rwaLoan, scheduledPayments, settingsChangesFromTxs,
  LSF_LOAN_DEFAULT, LSF_LOAN_IMPAIRED,
} from '../src/vaults/parse.ts';
import { vaultsConfig, type VaultsSnapshot } from '../src/vaults/read.ts';
import {
  brokerDetailPage, coverGauge, homeTile, lineChart, overviewPage, recentCreditEvents, tokenVaultLine, vaultDetailPage,
  LEDGER_FACT, NOT_ADVICE, OVERVIEW_TITLE, VAULT_FAQ, brokerPath, chainTabs, plannedChainPage, vaultPath, type VaultsCtx,
  NO_COLLATERAL, PAGE_ROWS, dataAge, parseOverviewQuery, snapshotsIndexPage, vaultsMethodPage,
} from '../src/vaults/pages.ts';
import { adapters, PLANNED_CHAINS, xrplAdapter } from '../src/vaults/adapter.ts';
import { sitemapXml, llmsTxt } from '../src/seo.ts';
import { buildDaily, canonicalJson, DATE_RE, listDaily, publishDaily, readDaily, readingHash, sha256 } from '../src/vaults/snapshots.ts';
import { METHOD_CHANGELOG, NEUTRALITY, VAULTS_METHOD_VERSION } from '../src/vaults/method.ts';
import os from 'node:os';
import path from 'node:path';
import { app } from '../src/server.ts';

// Real XRPL Devnet objects read on 2026-11-30 (see fixture "source").
const F = JSON.parse(fs.readFileSync(new URL('./fixtures/vaults-devnet.json', import.meta.url), 'utf8'));
const NOW = isoToRipple('2026-11-30T23:00:00Z');
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;

const vault = parseVault(F.vault, NOW);
const broker = parseBroker(F.broker, vault.asset);
const loans = [parseLoan(F.loans.defaulted, vault.asset, NOW), parseLoan(F.loans.impaired, vault.asset, NOW), parseLoan(F.loans.active, vault.asset, NOW)];
const events = F.brokerTxs.flatMap((t: any) => eventsFromTx(t));

function fixtureSnap(over: Partial<VaultsSnapshot> = {}): VaultsSnapshot {
  return {
    network: 'devnet', updatedAt: '2026-11-30T23:00:00.000Z', ledgerIndex: 140000, complete: true,
    amendments: [{ name: 'SingleAssetVault', enabled: true, majorityAt: null, source: 'x' }, { name: 'LendingProtocol', enabled: true, majorityAt: null, source: 'x' }, { name: 'LendingProtocolV1_1', enabled: true, majorityAt: null, source: 'x' }],
    vaults: [vault], brokers: [broker], loans: [{ ...loans[0], brokerId: broker.id }], events, errors: [], ...over,
  };
}
const ctx = (over: Partial<VaultsCtx> = {}): VaultsCtx => ({ network: 'devnet', snap: fixtureSnap(), priceUsd: () => null, tokenLink: () => null, lastError: null, ...over });
const LD = { crumbs: {}, dataset: { '@type': 'Dataset' }, faq: { '@type': 'FAQPage' } };
const ldFn = () => [];

test('ripple time, rates, currency codes and asset refs', () => {
  assert.equal(rippleToIso(0), '2000-01-01T00:00:00.000Z');
  assert.equal(isoToRipple('2000-01-01T00:00:10Z'), 10);
  assert.equal(tenthBpsToPct(33333), 33.333);
  assert.equal(tenthBpsToPct(1), 0.001);
  assert.equal(currencyCode('524C555344000000000000000000000000000000'), 'RLUSD');
  assert.equal(assetRef({ currency: 'XRP' }).kind, 'xrp');
  assert.equal(amount('2500000', assetRef({ currency: 'XRP' })), 2.5, 'XRP vault amounts are drops');
  assert.equal(assetRef({ mpt_issuance_id: '0001DE1AF05BC3B2' }).kind, 'mpt');
  assert.equal(amount(undefined, assetRef({ currency: 'XRP' })), null, 'missing stays null, not 0');
});

test('vault phase follows XLS-65.4.4 boundaries', () => {
  assert.equal(vaultPhase(undefined, undefined, undefined, 5), 'No phase');
  assert.equal(vaultPhase(1, 100, 300, 100), 'Subscription');
  assert.equal(vaultPhase(1, 100, 300, 101), 'Investment');
  assert.equal(vaultPhase(1, 100, 300, 300), 'Redemption');
});

test('devnet vault parses into reserve readings', () => {
  assert.equal(vault.id, 'EAA864EB611F39CE6A170A16EF41AA5F34C576A70798AD85286BE6C3C6D9AA5E');
  assert.equal(vault.kind, 'closed-ended');
  assert.equal(vault.phase, 'Redemption');
  assert.equal(vault.assetsTotal, 9111.1088889);
  assert.equal(vault.deployed, 0);
  assert.equal(vault.assetsMaximum, null, 'no cap is null, not 0');
});

test('devnet broker: cover, minimum, debt limit', () => {
  assert.equal(broker.vaultId, vault.id);
  assert.equal(broker.coverAvailable, 388.8911111);
  assert.equal(broker.coverRateMinimumPct, 33.333);
  assert.equal(broker.debtMaximum, null, 'DebtMaximum 0 means no limit');
  assert.equal(broker.coverVsMinimumPct, null, 'no debt, no minimum ratio');
  const b2 = parseBroker({ ...F.broker, DebtTotal: '1000', DebtMaximum: '5000' }, vault.asset);
  assert.ok(Math.abs(b2.coverRequired! - 333.33) < 1e-9);
  assert.ok(Math.abs(b2.coverVsMinimumPct! - (388.8911111 / 333.33) * 100) < 1e-6);
  assert.equal(b2.debtHeadroom, 4000);
  assert.match(coverGauge(b2), /of minimum/);
});

test('loan status words come from ledger flags and dates', () => {
  assert.equal(loans[0].status, 'Defaulted');
  assert.equal(loans[1].status, 'Impaired');
  assert.equal(loanStatus(0, 3, 100, 50), 'Active');
  assert.equal(loanStatus(0, 3, 100, 101), 'Past grace', 'no grace period: straight past grace');
  assert.equal(loanStatus(0, 3, 100, 101, 60), 'Late, in grace');
  assert.equal(loanStatus(0, 3, 100, 160, 60), 'Late, in grace', 'grace end is inclusive');
  assert.equal(loanStatus(0, 3, 100, 161, 60), 'Past grace');
  assert.equal(loanStatus(0, 0, null, 101), 'Repaid');
  assert.equal(loanStatus(LSF_LOAN_DEFAULT | LSF_LOAN_IMPAIRED, 3, 100, 50), 'Defaulted');
});

test('credit events and series come from transaction metadata', () => {
  const kinds = events.map((e: any) => e.kind);
  assert.ok(kinds.includes('Defaulted'));
  assert.ok(kinds.includes('Loan created'));
  const def = events.find((e: any) => e.kind === 'Defaulted');
  assert.equal(def.tx, 'A89355753C777B536C0A020C2E4D895EA0A4B958E5C35BF9AB97B26208B570A2');
  assert.equal(def.at, '2026-11-27T11:22:00Z');
  const vs = seriesFromTxs(F.vaultTxs, vault.id, 'Vault', vault.asset);
  assert.deepEqual(vs.map(p => p.b), [0, 10000, 9000, 9111.1088889]);
  const bs = seriesFromTxs(F.brokerTxs, broker.id, 'LoanBroker', vault.asset);
  assert.deepEqual(bs.map(p => p.a), [0, 0, 1000, 0]);
  assert.equal(eventsFromTx({ tx_json: { TransactionType: 'LoanManage', Flags: 0x10000 }, meta: { TransactionResult: 'tecNO_PERMISSION', AffectedNodes: [] } }).length, 0, 'failed tx is not an event');
  assert.equal(recentCreditEvents(events, 30, Date.parse('2026-11-30T23:00:00Z')).length, 1);
  assert.equal(recentCreditEvents(events, 1, Date.parse('2026-11-30T23:00:00Z')).length, 0);
});

test('totals stay per asset; USD only when every asset is priced', () => {
  const xrp = parseVault({ index: 'A', Asset: { currency: 'XRP' }, AssetsTotal: '5000000', AssetsAvailable: '1000000' }, NOW);
  const rows = totalsByAsset([vault, xrp, { ...xrp, id: 'B' }]);
  assert.equal(rows.length, 2);
  assert.equal(rows.find(r => r.asset.key === 'XRP')!.assetsTotal, 10);
  const partial = usdEquivalent(rows, a => (a.kind === 'xrp' ? 2 : null), r => r.assetsTotal);
  assert.equal(partial.usd, null, 'a partial sum is never presented as a total');
  assert.deepEqual(partial.unpriced, ['USD']);
  assert.equal(usdEquivalent(rows, () => 1, r => r.assetsTotal).usd, 10 + 9111.1088889);
});

test('line chart draws only real points', () => {
  assert.match(lineChart([], ['a', 'b'], 'USD', '2026-11-30T00:00:00Z'), /History building/);
  const svg = lineChart(seriesFromTxs(F.vaultTxs, vault.id, 'Vault', vault.asset), ['Total assets', 'Still in vault'], 'USD', '2026-11-30T23:00:00Z');
  assert.match(svg, /<svg/);
  assert.match(svg, /from transaction metadata/);
});

test('overview: preview banner, notice, per-asset totals, no grades, noindex on test networks', () => {
  const out = overviewPage(ctx(), LD);
  assert.equal(out.title, OVERVIEW_TITLE);
  assert.ok(out.title.length <= 60 && out.description.length <= 155);
  assert.equal(out.noindex, true);
  assert.match(out.body, /Test network preview/);
  assert.ok(out.body.includes(NOT_ADVICE));
  assert.ok(out.body.includes('On-chain reserve health for XRPL lending vaults.'));
  assert.match(out.body, /USD-equivalent: Not measured/);
  assert.equal(/\$0\b/.test(out.body), false, 'never $0');
  assert.equal(GRADE_WORDS.test(out.body.replace(/<[^>]+>/g, ' ')), false);
  for (const f of VAULT_FAQ) assert.ok(out.body.includes(f.q.replace(/'/g, '&#39;')), f.q);
  assert.match(out.body, /<details class="fold vfaq">/);
  assert.match(out.body, /Defaulted/);
  assert.match(out.body, /devnet\.xrpl\.org\/transactions\/A89355753C77/);
});

test('overview on mainnet before activation says Not yet active, not $0', () => {
  const s = fixtureSnap({ network: 'mainnet', vaults: [], brokers: [], loans: [], events: [], amendments: [{ name: 'SingleAssetVault', enabled: false, majorityAt: '2026-11-25T19:38:00Z', source: 'x' }] });
  const out = overviewPage(ctx({ network: 'mainnet', snap: s }), LD);
  assert.equal(out.noindex, false);
  assert.equal(out.body.includes('Test network preview'), false);
  assert.match(out.body, /Not yet active on mainnet/);
  assert.equal(/\$0\b/.test(out.body), false);
  assert.match(homeTile(s), /Vault reserves: XRPL lending vaults/);
  assert.match(homeTile(fixtureSnap()), /Vault reserves: 1 XRPL lending vault</);
});

test('vault and broker pages: Market, Controls, Identity, Readings; unique titles', () => {
  const hist = { series: seriesFromTxs(F.vaultTxs, vault.id, 'Vault', vault.asset), events, changes: [], fetchedAt: '', truncated: false };
  const v = vaultDetailPage(ctx(), vault, hist, ldFn);
  const b = brokerDetailPage(ctx(), broker, { ...hist, series: seriesFromTxs(F.brokerTxs, broker.id, 'LoanBroker', vault.asset) }, ldFn);
  for (const out of [v, b]) {
    for (const h of ['Market', 'Controls', 'Identity', 'Readings']) assert.match(out.body, new RegExp(`<h2>${h}</h2>`));
    assert.ok(out.body.includes(NOT_ADVICE));
    assert.ok(out.body.includes(LEDGER_FACT));
    assert.match(out.title, /XRPL vault reserves/);
    assert.ok(out.title.length <= 60, out.title);
    assert.ok(out.description.length <= 155, out.description);
    assert.equal(GRADE_WORDS.test(out.body.replace(/<[^>]+>/g, ' ')), false);
    assert.match(out.body, /<svg/);
  }
  assert.notEqual(v.title, b.title);
  assert.match(v.body, /Redemption opens/);
  assert.match(b.body, /First-loss cover vs minimum/);
});

test('token cross-link only when a vault holds that token', () => {
  assert.equal(tokenVaultLine(fixtureSnap(), 'rNope', 'USD'), '');
  assert.match(tokenVaultLine(fixtureSnap(), vault.asset.issuer!, 'USD'), /Lending vaults holding this token/);
});

test('config: off by default; mainnet follows ledgers; test networks scan', () => {
  assert.equal(vaultsConfig({}).network, null);
  assert.equal(vaultsConfig({ VAULTS_NETWORK: 'mainnet' }).discovery, 'ledgers');
  assert.equal(vaultsConfig({ VAULTS_NETWORK: 'devnet' }).discovery, 'scan');
  assert.equal(vaultsConfig({ VAULTS_NETWORK: 'bogus' }).network, null);
});

test('sitemap and llms are additive and unchanged without vault input', () => {
  const base = sitemapXml('2026-11-20', '2026-10-31');
  assert.equal(base.includes('/vaults'), false);
  const plus = sitemapXml('2026-11-20', '2026-10-31', undefined, [{ path: '/vaults', lastmod: '2026-11-20', changefreq: 'hourly', priority: '0.7' }]);
  assert.ok(plus.startsWith(base.slice(0, base.indexOf('</urlset>') - 1)), 'existing entries unchanged');
  assert.match(plus, /\/vaults<\/loc>/);
  assert.equal(llmsTxt('x').includes('/vaults'), false);
  assert.match(llmsTxt('x', { url: 'https://thereservewatch.com/vaults', plain: 'p' }), /Vault reserves/);
});

test('server: with VAULTS_NETWORK unset, /vaults is the public status page; live vault routes stay 404', { skip: !!process.env.VAULTS_NETWORK }, async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/vaults`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-robots-tag'), null);
    const html = await res.text();
    assert.match(html, /SingleAssetVault/);
    assert.match(html, /LendingProtocolV1_1/);
    assert.match(html, /if the majority holds/);
    assert.match(html, /CC BY 4\.0/);
    assert.match(html, /\/learn\/xrpl-lending-loans-collateral/);
    assert.equal(/Peak Academic|OnchainAccord/i.test(html), false);
    const api = await fetch(`http://127.0.0.1:${port}/api/vaults`);
    assert.equal(api.status, 404);
    for (const p of ['/vaults/method', '/vaults/snapshots', '/vaults/snapshots/2026-12-01.json', '/api/vaults/v1/loans', '/api/vaults/v1/calendar']) {
      assert.equal((await fetch(`http://127.0.0.1:${port}${p}`)).status, 404, p);
    }
    const home = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.match(home, /Vault reserves/);
    const sm = await (await fetch(`http://127.0.0.1:${port}/sitemap.xml`)).text();
    assert.match(sm, /\/vaults<\/loc>/);
    assert.equal(sm.includes('/vaults/method'), false);
    const meth = await (await fetch(`http://127.0.0.1:${port}/methodology`)).text();
    assert.match(meth, /id="vaults"/);
    const learn = await fetch(`http://127.0.0.1:${port}/learn/xrpl-lending-loans-collateral`);
    assert.equal(learn.status, 200);
    const learnHtml = await learn.text();
    assert.match(learnHtml, /no on-ledger collateral/i);
    assert.match(learnHtml, /LendingProtocolV1_1/);
    assert.equal(/Peak Academic|OnchainAccord|xrpldashboard|TrueSource/i.test(learnHtml), false);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

test('chain adapters: XRPL is the only implemented adapter; planned chains show Not measured yet', () => {
  assert.equal(adapters(vaultsConfig({})).length, 0);
  const a = xrplAdapter(vaultsConfig({ VAULTS_NETWORK: 'devnet' }))!;
  assert.equal(a.chain, 'xrpl');
  assert.equal(a.testNetwork, true);
  assert.match(a.explorerTx('AB'), /devnet\.xrpl\.org\/transactions\/AB/);
  assert.equal(xrplAdapter(vaultsConfig({ VAULTS_NETWORK: 'mainnet' }))!.testNetwork, false);
  assert.deepEqual(PLANNED_CHAINS.map(c => c.chain), ['stellar', 'hedera', 'plume', 'canton']);
  assert.equal(vaultPath('AB'), '/vaults/xrpl/AB');
  assert.equal(brokerPath('CD'), '/vaults/xrpl/broker/CD');
  const tabs = chainTabs('xrpl', [{ chain: 'xrpl', label: 'XRPL' }, { chain: 'stellar', label: 'Stellar' }]);
  assert.match(tabs, /href="\/vaults" aria-current="page"/);
  assert.match(tabs, /href="\/vaults\/stellar"/);
  const p = plannedChainPage(PLANNED_CHAINS[0], tabs);
  assert.equal(p.noindex, true);
  assert.match(p.body, /Not measured yet/);
  assert.equal(/<table/.test(p.body), false, 'no empty tables');
  assert.equal(/\$0\b/.test(p.body), false);
  assert.ok(p.title.length <= 60 && p.description.length <= 155);
});

// ---------- Foundation additions ----------
const NOW_ISO = '2026-11-30T23:00:00.000Z';
/** A loan whose next payment is due `dueInSec` after NOW, with a 1-day interval and 1-hour grace. */
function loanDue(dueInSec: number, remaining = 3, extra: Record<string, unknown> = {}) {
  return parseLoan({ ...F.loans.active, index: 'L' + dueInSec, Flags: 0, NextPaymentDueDate: NOW + dueInSec, PaymentInterval: 86400, GracePeriod: 3600, PaymentRemaining: remaining, PeriodicPayment: '100', ...extra }, vault.asset, NOW);
}

test('late within grace is its own status before impairment', () => {
  assert.equal(loanDue(-60).status, 'Late, in grace');
  assert.equal(loanDue(-7200).status, 'Past grace');
  assert.equal(loanDue(60).status, 'Active');
  assert.equal(loanDue(-7200, 3, { Flags: LSF_LOAN_IMPAIRED }).status, 'Impaired', 'flags win over dates');
  const absent = parseLoan({ ...F.loans.active, GracePeriod: undefined, NextPaymentDueDate: NOW - 1 }, vault.asset, NOW);
  assert.equal(absent.gracePeriodSec, 0, 'absent GracePeriod is 0');
  assert.equal(absent.status, 'Past grace');
});

test('payment calendar comes from ledger fields, per asset, never summed across assets', () => {
  const l = loanDue(3600, 3);
  const pays = scheduledPayments(l, '2027-01-30T00:00:00Z', 24, NOW_ISO);
  assert.equal(pays.length, 3, 'stops at PaymentRemaining');
  assert.equal(pays[1].due, new Date(Date.parse(pays[0].due) + 86400_000).toISOString());
  assert.equal(pays[0].graceEnds, new Date(Date.parse(pays[0].due) + 3600_000).toISOString());
  assert.equal(scheduledPayments(loans[0], '2027-01-30T00:00:00Z', 24, NOW_ISO).length, 0, 'defaulted loans have no schedule');
  const xrpAsset = assetRef({ currency: 'XRP' });
  const xrpLoan = { ...loanDue(7200, 1), asset: xrpAsset, id: 'X1' };
  const cal = paymentCalendar([l, loanDue(-60, 2), loanDue(-7200, 1), xrpLoan], NOW_ISO);
  const buckets = cal.map(r => `${r.bucket}|${r.asset.code}|${r.payments}`);
  assert.ok(buckets.includes('Overdue, in grace|USD|1'));
  assert.ok(buckets.includes('Overdue, past grace|USD|1'));
  assert.ok(buckets.includes('Next 24 hours|USD|2'), buckets.join(','));
  assert.ok(buckets.includes('Next 24 hours|XRP|1'), 'XRP gets its own row');
  assert.equal(cal.find(r => r.bucket === 'Next 24 hours' && r.asset.code === 'USD')!.amount, 200);
});

test('settings change log from VaultCreate, LoanBrokerSet, cover deposit and cover used on default', () => {
  const bc = settingsChangesFromTxs(F.brokerTxs, broker.id, 'LoanBroker', vault.asset);
  const kinds = bc.map(c => c.kind);
  assert.deepEqual(kinds, ['Cover used on default', 'Cover deposited', 'Broker created']);
  const created = bc.find(c => c.kind === 'Broker created')!;
  assert.ok(created.changes.some(c => c.label === 'Minimum cover rate' && c.after === '33.333%'));
  const dep = bc.find(c => c.kind === 'Cover deposited')!;
  assert.ok(dep.changes.some(c => c.field === 'Amount' && c.after === '500 USD'));
  const used = bc.find(c => c.kind === 'Cover used on default')!;
  assert.deepEqual(used.changes.map(c => [c.before, c.after]), [['500 USD', '388.8911111 USD']]);
  assert.equal(used.tx, 'A89355753C777B536C0A020C2E4D895EA0A4B958E5C35BF9AB97B26208B570A2');
  const vc = settingsChangesFromTxs(F.vaultTxs, vault.id, 'Vault', vault.asset);
  assert.deepEqual(vc.map(c => c.kind), ['Vault created']);
  assert.ok(vc[0].changes.some(c => c.label === 'Redemption opens'));
  const failed = settingsChangesFromTxs([{ ...F.brokerTxs[0], meta: { ...F.brokerTxs[0].meta, TransactionResult: 'tecFAILED' } }], broker.id, 'LoanBroker', vault.asset);
  assert.equal(failed.length, 0, 'only successful transactions');
});

test('JSON loans use rwa.xyz-aligned field names; no invented values', () => {
  const r = rwaLoan(loans[1], 'devnet');
  assert.equal(r.status, 'late', 'impaired maps to late; native word kept');
  assert.equal(r.xrpl_status, 'Impaired');
  assert.equal(r.term_type, 'CLOSED_TERM');
  assert.equal(r.collateral_asset, null, 'no on-ledger collateral');
  assert.equal(r.interest_rate, 0.5, '50000 tenth-bps = 50% = 0.5');
  assert.equal(r.payment_interval_days, Math.round((400 / 86400) * 10000) / 10000);
  assert.equal(r.initial_principal_amount, null);
  assert.equal(r.written_off_principal_token, null);
  assert.equal(r.outstanding_principal_token, 750.00237822184);
  assert.equal(r.network, 'XRP Ledger devnet');
  assert.equal(rwaLoan(loans[0], 'mainnet').status, 'defaulted');
  assert.equal(rwaLoan(loans[0], 'mainnet').next_payment_due_date, null);
  for (const k of ['id', 'status', 'term_type', 'term_start_date', 'term_end_date', 'base_asset', 'payment_interval_days', 'interest_rate', 'late_fee_rate', 'onchain_address', 'outstanding_principal_token']) assert.ok(k in r, k);
});

test('snapshots: canonical bytes, deterministic reading hash, daily hash chain, never rewritten', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 1, e: 0 }] } }), '{"a":{"c":[3,{"e":0,"f":1}],"d":2},"b":1}');
  const s1 = fixtureSnap({ loans: [loans[1], loans[2]] });
  const s2 = fixtureSnap({ loans: [loans[2], loans[1]], updatedAt: '2026-11-30T23:05:00.000Z', errors: ['x'] });
  assert.equal(readingHash(s1), readingHash(s2), 'order, read time and errors do not change the reading hash');
  assert.notEqual(readingHash(s1), readingHash(fixtureSnap()), 'different facts, different hash');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwdaily-'));
  try {
    assert.equal(publishDaily(dir, { ...s1, complete: false }), null, 'quality gate: incomplete readings are not published');
    const e1 = publishDaily(dir, s1)!;
    assert.equal(e1.date, '2026-11-30');
    assert.equal(e1.prevSha256, null);
    const text = readDaily(dir, 'devnet', '2026-11-30')!;
    assert.equal(sha256(text), e1.sha256, 'hash is over the exact bytes served');
    assert.equal(publishDaily(dir, s2), null, 'one file per UTC day; never rewritten');
    assert.equal(readDaily(dir, 'devnet', '2026-11-30'), text);
    const e2 = publishDaily(dir, { ...s1, updatedAt: '2026-12-01T01:00:00.000Z' })!;
    assert.equal(e2.prevSha256, e1.sha256, 'hash chain');
    assert.equal(listDaily(dir, 'devnet').length, 2);
    assert.equal(JSON.parse(readDaily(dir, 'devnet', '2026-12-01')!).prevSha256, e1.sha256);
    assert.equal(readDaily(dir, 'devnet', '../../etc/passwd'), null);
    assert.equal(DATE_RE.test('2026-12-01'), true);
    assert.ok(buildDaily(s1, '2026-11-30', null).text.includes('"loansRwa"'));
    const idx = snapshotsIndexPage('devnet', listDaily(dir, 'devnet'));
    assert.ok(idx.body.includes(e2.sha256) && idx.body.includes(e1.sha256));
    assert.equal(idx.noindex, true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('overview: filters, groups, show more, calendar, cite hash, neutrality link; filtered views noindex', () => {
  assert.deepEqual(parseOverviewQuery({}), { asset: null, status: 'all', limit: PAGE_ROWS, blimit: PAGE_ROWS });
  assert.equal(parseOverviewQuery({ limit: '99999', status: 'bogus' }).limit, 500);
  assert.equal(parseOverviewQuery({ status: 'bogus' }).status, 'all');
  const snap = fixtureSnap({ loans: [{ ...loanDue(-60), brokerId: broker.id }, { ...loans[0], brokerId: broker.id }] });
  const c = ctx({ snap, network: 'mainnet', nowIso: NOW_ISO, readingSha: readingHash(snap), daily: [] });
  const out = overviewPage(c, LD);
  assert.equal(out.noindex, false);
  assert.match(out.body, /<form id="vfilter"/);
  assert.match(out.body, /<details class="vgroup" open>/);
  assert.match(out.body, /Upcoming payments/);
  assert.match(out.body, /Overdue, in grace/);
  assert.match(out.body, /late, in grace/);
  assert.ok(out.body.includes(readingHash(snap)), 'reading hash shown');
  assert.match(out.body, /href="\/vaults\/method#neutrality"/);
  assert.ok(out.body.includes(NO_COLLATERAL));
  assert.match(out.body, /Ledger 140000 · under 1 min old/);
  const f = overviewPage(c, LD, parseOverviewQuery({ asset: vault.asset.key }));
  assert.equal(f.noindex, true, 'filtered views are not indexed');
  assert.match(f.body, /largest first by total assets/);
  const none = overviewPage(c, LD, parseOverviewQuery({ status: 'noloans' }));
  assert.match(none.body, /No vaults match these filters/);
  const def = overviewPage(c, LD, parseOverviewQuery({ status: 'defaulted' }));
  assert.ok(def.body.includes(vaultPath(vault.id)));
  assert.equal(GRADE_WORDS.test(out.body.replace(/<[^>]+>/g, ' ')), false);
  assert.equal(/\$0\b/.test(out.body), false);
});

test('overview groups vaults by asset and caps rows with show more', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ ...vault, id: `V${String(i).padStart(3, '0')}`, assetsTotal: 1000 + i }));
  const snap = fixtureSnap({ vaults: many, brokers: [], loans: [] });
  const grouped = overviewPage(ctx({ snap }), LD);
  assert.match(grouped.body, /Top 10 by total assets/);
  assert.equal((grouped.body.match(/href="\/vaults\/xrpl\/V\d{3}"/g) ?? []).length, 10);
  assert.ok(grouped.body.indexOf('/vaults/xrpl/V029') < grouped.body.indexOf('/vaults/xrpl/V028'), 'largest first within one asset');
  const flat = overviewPage(ctx({ snap }), LD, parseOverviewQuery({ asset: vault.asset.key }));
  assert.equal((flat.body.match(/href="\/vaults\/xrpl\/V\d{3}"/g) ?? []).length, 25);
  assert.match(flat.body, /Show 5 more/);
  const more = overviewPage(ctx({ snap }), LD, parseOverviewQuery({ asset: vault.asset.key, limit: '50' }));
  assert.equal((more.body.match(/href="\/vaults\/xrpl\/V\d{3}"/g) ?? []).length, 30);
});

test('detail pages: payment calendar, change log, provenance on every block, no collateral claims', () => {
  const snap = fixtureSnap({ loans: [{ ...loanDue(3600), brokerId: broker.id }, { ...loans[0], brokerId: broker.id }] });
  const c = ctx({ snap, nowIso: NOW_ISO });
  const bh = { series: seriesFromTxs(F.brokerTxs, broker.id, 'LoanBroker', vault.asset), events, changes: settingsChangesFromTxs(F.brokerTxs, broker.id, 'LoanBroker', vault.asset), fetchedAt: NOW_ISO, truncated: false };
  const vh = { series: seriesFromTxs(F.vaultTxs, vault.id, 'Vault', vault.asset), events, changes: settingsChangesFromTxs(F.vaultTxs, vault.id, 'Vault', vault.asset), fetchedAt: NOW_ISO, truncated: false };
  const b = brokerDetailPage(c, broker, bh, ldFn);
  const v = vaultDetailPage(c, vault, vh, ldFn);
  for (const out of [b, v]) {
    assert.match(out.body, /Upcoming payments/);
    assert.match(out.body, /1 of 3/);
    assert.ok((out.body.match(/Ledger 140000 · /g) ?? []).length >= 5, 'provenance on each block');
    assert.match(out.body, /From account_tx history/);
    assert.ok(out.body.includes(NO_COLLATERAL));
    assert.equal(/against collateral|collateralized loan|secured by collateral|backed by collateral/i.test(out.body), false);
    assert.match(out.body, /method lending-v1\.0/);
  }
  assert.match(b.body, /Settings and cover change log/);
  assert.match(b.body, /Cover used on default/);
  assert.match(b.body, /500 USD → <b>388\.8911111 USD<\/b>/);
  assert.match(v.body, /Vault created/);
  assert.equal(dataAge('2026-11-30T22:00:00Z', NOW_ISO), '1 h old');
});

test('method page: version, dated changelog, neutrality covenants, corrections policy, rwa mapping', () => {
  const m = vaultsMethodPage('mainnet');
  assert.equal(m.path, '/vaults/method');
  assert.equal(m.noindex, false);
  assert.ok(m.title.length <= 70);
  assert.ok(m.body.includes(VAULTS_METHOD_VERSION));
  assert.ok(m.body.includes(METHOD_CHANGELOG[0].date));
  for (const k of ['No paid inclusion', 'No backfill', 'No takedowns', 'No positions held']) assert.ok(NEUTRALITY.some(n => n.k === k) && m.body.includes(k), k);
  assert.match(m.body, /id="neutrality"/);
  assert.match(m.body, /id="corrections"/);
  assert.match(m.body, /id="changelog"/);
  assert.match(m.body, /rwa\.xyz/);
  assert.match(m.body, /collateral_asset/);
  assert.ok(m.body.includes(NO_COLLATERAL));
  assert.equal(vaultsMethodPage('devnet').noindex, true);
});

test('copy audit: no page or FAQ implies loans are collateralized', () => {
  const bodies = [overviewPage(ctx(), LD).body, vaultsMethodPage('mainnet').body, homeTile(fixtureSnap()), VAULT_FAQ.map(f => f.a).join(' ')];
  for (const b of bodies) assert.equal(/against collateral|collateralized loans|secured by collateral|backed by collateral|collateral ratio/i.test(b), false);
  assert.ok(VAULT_FAQ.some(f => /no on-ledger collateral/.test(f.a)));
});
