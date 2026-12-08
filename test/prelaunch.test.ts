import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPrivateKey, createPublicKey } from 'node:crypto';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { SNAPSHOTS } from '../src/content/snapshots.ts';
import {
  SNAPSHOT_KEY_KID, SNAPSHOT_KEY_PATH, SNAPSHOT_PUBLIC_KEY_PEM, SNAPSHOT_PUBLIC_KEY_X,
  generateSnapshotKeyPair, publicKeyFromPem, signBytes, snapshotPublicKeyDocument, verifyBytes,
} from '../src/signing.ts';
import { FALLBACK_AMENDMENTS, cachedAmendments, decorate, earliestActivationAt, resetAmendmentCache } from '../src/vaults/amendments.ts';
import { STATUS_DESCRIPTION, STATUS_TITLE, vaultsStatusPage } from '../src/vaults/status.ts';
import { buildDaily, publishDaily, readDaily, readDailySig, sha256, signDailyFile, signMissingDaily, verifyChain } from '../src/vaults/snapshots.ts';
import { isoToRipple, parseBroker, parseLoan, parseVault, type VaultsNetwork } from '../src/vaults/parse.ts';
import type { VaultsSnapshot } from '../src/vaults/read.ts';
import { snapshotsListPayload, type VaultsDataCtx } from '../src/vaults/tools.ts';
import { weeklySnapshotSha256, weeklySnapshotSig, weeklySnapshotText } from '../src/weekly-snapshots.ts';
import { openApiDocument } from '../src/openapi.ts';
import { developersPage } from '../src/developers.ts';
import { app } from '../src/server.ts';

const F = JSON.parse(fs.readFileSync(new URL('./fixtures/vaults-devnet.json', import.meta.url), 'utf8'));
const NOW = isoToRipple('2026-11-30T23:00:00Z');
const GRADE_WORDS = /\b(safe|unsafe|risky|grade [a-f]\b|score|rating:|recommend|buy|sell)\b/i;

function fixtureSnap(network: VaultsNetwork): VaultsSnapshot {
  const vault = parseVault(F.vault, NOW);
  const broker = parseBroker(F.broker, vault.asset);
  const loans = [parseLoan(F.loans.active, vault.asset, NOW)].map(l => ({ ...l, brokerId: broker.id }));
  return {
    network, updatedAt: '2026-11-30T23:00:00.000Z', ledgerIndex: 140000, complete: true,
    amendments: [{ name: 'SingleAssetVault', enabled: true, majorityAt: null, source: 'x' }, { name: 'LendingProtocol', enabled: true, majorityAt: null, source: 'x' }],
    vaults: [vault], brokers: [broker], loans, events: [], errors: [],
  };
}

test('status page title and description fit search limits and stay factual', () => {
  assert.ok(STATUS_TITLE.length <= 60, STATUS_TITLE);
  assert.ok(STATUS_DESCRIPTION.length <= 155, String(STATUS_DESCRIPTION.length));
  resetAmendmentCache();
  const reading = cachedAmendments(null);
  const page = vaultsStatusPage(reading, '2026-12-01T15:00:00.000Z');
  assert.equal(page.noindex, false);
  assert.equal(page.path, '/vaults');
  const text = page.body.replace(/<[^>]+>/g, ' ');
  assert.match(text, /SingleAssetVault/);
  assert.match(text, /LendingProtocolV1_1/);
  assert.match(text, /if the majority holds/);
  assert.match(text, /CC BY 4\.0/);
  assert.match(page.body, /\/learn\/xrpl-lending-loans-collateral/);
  assert.match(text, /not yet active on mainnet/i);
  assert.equal(GRADE_WORDS.test(text), false);
  assert.equal(/Peak Academic|OnchainAccord|Verified|safe to deposit/i.test(text), false);
  assert.equal(/collateralized/i.test(text), false);
});

test('earliest activation is majority plus 14 days, and is omitted once enabled', () => {
  assert.equal(earliestActivationAt(false, '2026-11-25T19:38:51.000Z'), '2026-12-09T19:38:51.000Z');
  assert.equal(earliestActivationAt(false, '2026-11-27T14:22:02.000Z'), '2026-12-11T14:22:02.000Z');
  assert.equal(earliestActivationAt(true, '2026-11-25T19:38:51.000Z'), null);
  assert.equal(earliestActivationAt(false, null), null);
  const live = decorate(
    [{ name: 'SingleAssetVault', enabled: false, majorityAt: '2026-11-25T19:38:51.000Z', source: 'https://xrplcluster.com' }],
    '2026-12-01T16:00:00.000Z',
    'live',
    'https://xrplcluster.com',
  );
  assert.equal(live.origin, 'live');
  assert.equal(live.amendments[0].earliestActivationAt, '2026-12-09T19:38:51.000Z');
  for (const row of FALLBACK_AMENDMENTS) {
    assert.equal(row.enabled, false);
    assert.equal(row.majorityAt, null);
    assert.equal(row.earliestActivationAt, null);
  }
});

test('the no-majority fallback shows No majority and no activation date', () => {
  resetAmendmentCache();
  const reading = cachedAmendments(null);
  assert.equal(reading.origin, 'fallback');
  assert.equal(reading.amendments.length, 3);
  for (const row of reading.amendments) {
    assert.equal(row.enabled, false);
    assert.equal(row.majorityAt, null);
    assert.equal(row.earliestActivationAt, null);
  }
  const page = vaultsStatusPage(reading, '2026-12-02T15:00:00.000Z');
  const text = page.body.replace(/<[^>]+>/g, ' ');
  assert.match(text, /No majority/);
  assert.equal(text.includes('Dec 9'), false);
  assert.equal(text.includes('Dec 11'), false);
  assert.equal(text.includes('2026-12-09'), false);
  assert.equal(text.includes('2026-12-11'), false);
  assert.equal(/December 9|December 11/.test(text), false);
});

test('learn explainer is dated, sourced, and does not treat loans as collateralized', () => {
  const g = LEARN_GUIDES.find(x => x.slug === 'xrpl-lending-loans-collateral');
  assert.ok(g);
  assert.ok(g!.title.length <= 60, g!.title);
  assert.ok(g!.description.length <= 155, g!.description);
  const html = g!.body({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' });
  const text = html.replace(/<[^>]+>/g, ' ');
  assert.match(html, /xls\.xrpl\.org\/xls\/XLS-0066-lending-protocol\.html/);
  assert.match(html, /xrpl\.org\/docs\/concepts\/tokens\/lending-protocol/);
  assert.match(html, /66\.4\.2-closed-ended-loan-gates/);
  assert.match(text, /Sources read 1 December 2026/);
  assert.match(text, /uncollateralized/);
  assert.match(text, /First-loss cover is not collateral/i);
  assert.match(text, /new\s+loan broker can be created only against a closed-ended vault/i);
  assert.match(text, /60-second buffer/);
  assert.equal(GRADE_WORDS.test(text), false);
  assert.equal(/Peak Academic|OnchainAccord|TrueSource|xrpldashboard/i.test(text), false);
  const faq = g!.faq?.({ lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' }) ?? [];
  assert.ok(faq.length >= 3);
  assert.equal(faq.some(f => /collateral/i.test(f.q) && /No/.test(f.a)), true);
});

test('Ed25519 detached signatures cover exact bytes and do not change the hash chain', () => {
  const { privateKeyPem, publicKeyPem } = generateSnapshotKeyPair();
  const data = Buffer.from('{"hello":"reserve"}');
  const key = createPrivateKey(privateKeyPem);
  const pub = publicKeyFromPem(publicKeyPem);
  const sig = signBytes(data, key);
  assert.equal(Buffer.from(sig, 'base64').length, 64);
  assert.equal(verifyBytes(data, sig, pub), true);
  assert.equal(verifyBytes(Buffer.from('{"hello":"other"}'), sig, pub), false);
  const committed = publicKeyFromPem(SNAPSHOT_PUBLIC_KEY_PEM);
  assert.equal(committed.asymmetricKeyType, 'ed25519');
  const doc = snapshotPublicKeyDocument();
  assert.equal(doc.kid, SNAPSHOT_KEY_KID);
  assert.equal(doc.x, SNAPSHOT_PUBLIC_KEY_X);
  assert.match(doc.publicKeyPem, /BEGIN PUBLIC KEY/);
  createPublicKey(doc.publicKeyPem);
});

test('vault daily files can be signed without rewriting bytes or the hash chain', () => {
  const { privateKeyPem, publicKeyPem } = generateSnapshotKeyPair();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-sign-'));
  const prev = process.env.SNAPSHOT_SIGNING_KEY;
  process.env.SNAPSHOT_SIGNING_KEY = privateKeyPem;
  try {
    const snap = fixtureSnap('mainnet');
    const entry = publishDaily(dir, snap);
    assert.ok(entry);
    const text = readDaily(dir, 'mainnet', entry!.date)!;
    assert.equal(sha256(text), entry!.sha256);
    const sig = readDailySig(dir, 'mainnet', entry!.date);
    assert.ok(sig);
    assert.equal(verifyBytes(text, sig!, publicKeyFromPem(publicKeyPem)), true);
    const chain = verifyChain(dir, 'mainnet');
    assert.equal(chain.ok, true);
    assert.equal(signMissingDaily(dir, 'mainnet'), 0, 'already signed');
    const ctx: VaultsDataCtx = {
      network: 'mainnet', snap, readingSha: 'abc', daily: [entry!],
      readDaily: d => readDaily(dir, 'mainnet', d),
      readDailySig: d => readDailySig(dir, 'mainnet', d),
      nowIso: snap.updatedAt,
    };
    const list = snapshotsListPayload(ctx, 'https://thereservewatch.com');
    assert.equal(list.snapshots[0].signatureUrl, `https://thereservewatch.com/vaults/snapshots/${entry!.date}.json.sig`);
    assert.equal((list.snapshots[0] as { sha256: string }).sha256, entry!.sha256);
  } finally {
    if (prev == null) delete process.env.SNAPSHOT_SIGNING_KEY;
    else process.env.SNAPSHOT_SIGNING_KEY = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('weekly snapshot signatures are over canonical JSON and leave snapshots.ts untouched', () => {
  const { privateKeyPem, publicKeyPem } = generateSnapshotKeyPair();
  const prev = process.env.SNAPSHOT_SIGNING_KEY;
  process.env.SNAPSHOT_SIGNING_KEY = privateKeyPem;
  try {
    const s = SNAPSHOTS[0];
    assert.ok(s);
    const text = weeklySnapshotText(s);
    assert.equal(text.includes('schema'), false);
    assert.equal(JSON.parse(text).week, s.week);
    const sig = weeklySnapshotSig(s);
    assert.ok(sig);
    assert.equal(verifyBytes(text, sig!, publicKeyFromPem(publicKeyPem)), true);
    assert.equal(weeklySnapshotSha256(s), sha256(text));
  } finally {
    if (prev == null) delete process.env.SNAPSHOT_SIGNING_KEY;
    else process.env.SNAPSHOT_SIGNING_KEY = prev;
  }
});

test('well-known snapshot key, weekly JSON, and /developers history example are served', { skip: !!process.env.VAULTS_NETWORK }, async () => {
  const server = http.createServer(app);
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()));
  const port = (server.address() as AddressInfo).port;
  try {
    const key = await fetch(`http://127.0.0.1:${port}${SNAPSHOT_KEY_PATH}`);
    assert.equal(key.status, 200);
    const doc = await key.json() as { kid: string; x: string; publicKeyPem: string };
    assert.equal(doc.kid, SNAPSHOT_KEY_KID);
    assert.equal(doc.x, SNAPSHOT_PUBLIC_KEY_X);
    assert.match(doc.publicKeyPem, /BEGIN PUBLIC KEY/);
    const week = SNAPSHOTS[0].week;
    const file = await fetch(`http://127.0.0.1:${port}/snapshots/${week}.json`);
    assert.equal(file.status, 200);
    assert.ok(file.headers.get('x-content-sha256'));
    const body = JSON.parse(await file.text());
    assert.equal(body.week, week);
    const sig = await fetch(`http://127.0.0.1:${port}/snapshots/${week}.json.sig`);
    assert.equal(sig.status, 404, 'no signature until SNAPSHOT_SIGNING_KEY is set');
    const docs = await (await fetch(`http://127.0.0.1:${port}/developers`)).text();
    assert.match(docs, /href="\/api\/history\/solana-paxg"/);
    assert.equal(docs.includes('href="/api/history/"'), false);
    const spec = await (await fetch(`http://127.0.0.1:${port}/openapi.json`)).json() as { components: { schemas: { Vault: { properties: { phase: unknown; private: unknown } } } } };
    assert.ok(spec.components.schemas.Vault.properties.phase);
    assert.ok(spec.components.schemas.Vault.properties.private);
  } finally {
    await new Promise<void>(r => server.close(() => r()));
  }
});

test('OpenAPI Vault schema is additive documentation of existing fields', () => {
  const doc = openApiDocument({ vaults: 'mainnet' }) as any;
  const vault = doc.components.schemas.Vault.properties;
  assert.deepEqual(vault.kind.enum, ['open-ended', 'closed-ended']);
  assert.ok(vault.phase.enum.includes('Investment'));
  assert.equal(vault.private.type, 'boolean');
  assert.match(vault.private.description, /permissioned domain/);
  const unset = openApiDocument();
  assert.ok((unset.paths as any)['/vaults/snapshots/{date}.json.sig']);
  assert.ok((unset.paths as any)['/snapshots/{week}.json']);
});

test('developers page lists all 12 MCP tools in every mode', () => {
  const names = ['list_commodity_tokens', 'get_token_reading', 'get_attestation_freshness', 'get_xrpl_escrow_readiness', 'get_stellar_claimable_balances', 'get_amendment_status', 'list_vaults', 'get_vault', 'get_broker', 'list_loans', 'get_payment_calendar', 'list_vault_snapshots', 'get_vault_snapshot'];
  for (const mode of [null, 'mainnet', 'devnet'] as const) {
    const html = developersPage({ siteUrl: 'https://thereservewatch.com', vaults: mode, daily: [], rateLimitPerMin: 120 }).body;
    for (const n of names) assert.match(html, new RegExp(`<code>${n}</code>`), `${mode} ${n}`);
    if (!mode) assert.match(html, /available at activation/);
  }
});
