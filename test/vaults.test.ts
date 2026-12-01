import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  amount, assetRef, currencyCode, eventsFromTx, isoToRipple, loanStatus, parseBroker, parseLoan, parseVault,
  rippleToIso, seriesFromTxs, tenthBpsToPct, totalsByAsset, usdEquivalent, vaultPhase,
  LSF_LOAN_DEFAULT, LSF_LOAN_IMPAIRED,
} from '../src/vaults/parse.ts';
import { vaultsConfig, type VaultsSnapshot } from '../src/vaults/read.ts';
import {
  brokerDetailPage, coverGauge, homeTile, lineChart, overviewPage, recentCreditEvents, tokenVaultLine, vaultDetailPage,
  LEDGER_FACT, NOT_ADVICE, OVERVIEW_TITLE, VAULT_FAQ, brokerPath, chainTabs, plannedChainPage, vaultPath, type VaultsCtx,
} from '../src/vaults/pages.ts';
import { adapters, PLANNED_CHAINS, xrplAdapter } from '../src/vaults/adapter.ts';
import { sitemapXml, llmsTxt } from '../src/seo.ts';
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
  assert.equal(loanStatus(0, 3, 100, 101), 'Late');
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
  const hist = { series: seriesFromTxs(F.vaultTxs, vault.id, 'Vault', vault.asset), events, fetchedAt: '', truncated: false };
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

test('server: with VAULTS_NETWORK unset the section is invisible', { skip: !!process.env.VAULTS_NETWORK }, async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/vaults`);
    assert.equal(res.status, 404);
    const api = await fetch(`http://127.0.0.1:${port}/api/vaults`);
    assert.equal(api.status, 404);
    const home = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.equal(home.includes('Vault reserves'), false);
    const sm = await (await fetch(`http://127.0.0.1:${port}/sitemap.xml`)).text();
    assert.equal(sm.includes('/vaults'), false);
    const meth = await (await fetch(`http://127.0.0.1:${port}/methodology`)).text();
    assert.equal(meth.includes('id="vaults"'), false);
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
