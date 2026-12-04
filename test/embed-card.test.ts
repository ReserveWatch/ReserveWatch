import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { DGLD_CUSTODIAN_LIST, presentAttestation } from '../src/content/attestations.ts';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import { embedDescription, embedDocument, embedTitle, type EmbedReading } from '../src/embed.ts';
import { app } from '../src/server.ts';

const BANNED = /\b(verified|safe|unsafe|grade|score|seal)\b/i;

test('the embed card is a supply figure and a credit link', () => {
  const reading: EmbedReading = {
    id: 'stellar-xaum', name: 'Matrixdock Gold (XAUm)', code: 'XAUm', ledger: 'Stellar',
    supply: 12.5, supplyKind: 'on-chain', asOf: '2026-12-04T18:00:00.000Z',
  };
  const html = embedDocument(reading);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  assert.equal(title, embedTitle('Stellar', 'XAUm'));
  assert.ok(title.length <= 60, title);
  assert.ok(embedDescription(reading.name, reading.ledger).length <= 155);
  assert.match(html, /Data from ReserveWatch/);
  assert.match(html, /href="https:\/\/thereservewatch\.com\/token\/stellar-xaum"/);
  assert.match(html, /On-chain supply: 12\.5 XAUm/);
  assert.equal(BANNED.test(html), false, html.match(BANNED)?.[0]);
  const empty = embedDocument({ ...reading, supply: null, asOf: '' });
  assert.match(empty, /Supply was not in this reading/);
  assert.equal(empty.includes('>0<'), false);
});

test('the Gold Token SA inventory list is a custodian note and does not replace the report', () => {
  const row = presentAttestation('solana-dgld', '2026-12-04', () => null);
  assert.equal(row.reserveDate, '2026-09-28');
  assert.equal(row.independentFirm, 'Grant Thornton AG');
  assert.match(row.engagementType!, /Agreed-upon procedures/);
  assert.equal(row.metalStated, '2,411.955 fine troy ounces across 6 bars');
  assert.equal(row.sourcePdfSha256, 'bde5559f75750f5c0259270a64dd4ee4bd37ceb7d822fe3b0855f99fcd03d262');
  const note = row.custodianDocuments?.[0];
  assert.deepEqual(note, DGLD_CUSTODIAN_LIST);
  assert.equal(note?.role, 'custodian-document');
  assert.match(note!.limit, /does not replace the Grant Thornton AG/);
  assert.match(note!.limit, /names no token, ledger, or circulation figure/);
  assert.match(note!.limit, /no conclusion about reserves/);
  assert.match(note!.stated, /7 PAMP 400 oz bars at 999\.9/);
  assert.match(note!.stated, /2,817\.189 oz/);
});

test('new learn pages stay within the title limit and do not call XRPL loans collateralized', () => {
  for (const slug of ['stellar-gold-supply', 'xrpl-freeze-clawback-escrow', 'xrpl-lending-vault-glossary']) {
    const guide = LEARN_GUIDES.find(g => g.slug === slug);
    assert.ok(guide, slug);
    assert.ok(guide!.title.length <= 60, guide!.title);
    assert.ok(guide!.description.length <= 155, guide!.description);
  }
  const vault = LEARN_GUIDES.find(g => g.slug === 'xrpl-lending-vault-glossary')!;
  const ctx = { lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' };
  const html = vault.body(ctx);
  assert.match(html, /no on-ledger collateral|no collateral on the ledger/);
  assert.equal(/\bare collateralized\b|\bis collateralized\b/i.test(html), false);
  assert.match(html, /SingleAssetVault/);
  assert.match(html, /LendingProtocol/);
  const escrow = LEARN_GUIDES.find(g => g.slug === 'xrpl-freeze-clawback-escrow')!;
  const escrowHtml = escrow.body(ctx);
  assert.match(escrowHtml, /https:\/\/xrpl\.org\/docs\/concepts\/payment-types\/escrow/);
  assert.match(escrowHtml, /XLS-85/);
  const stellar = LEARN_GUIDES.find(g => g.slug === 'stellar-gold-supply')!;
  assert.match(stellar.body(ctx), /https:\/\/developers\.stellar\.org\/docs\/data\/horizon\/api-reference\/resources\/assets/);
});

test('embed and learn routes render', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, html: await res.text() };
  };
  try {
    const how = await get('/embed');
    assert.equal(how.status, 200);
    const title = how.html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.ok(title.length <= 60, title);
    assert.match(how.html, /HowTo/);
    assert.match(how.html, /iframe/);
    assert.match(how.html, /\/internal\/beacon/);
    const card = await get('/embed/stellar-vnxau');
    assert.equal(card.status, 200);
    assert.match(card.html, /Data from ReserveWatch/);
    assert.match(card.html, /\/token\/stellar-vnxau/);
    assert.equal(card.html.includes('/internal/beacon'), false);
    assert.equal(BANNED.test(card.html), false);
    const dgld = await get('/token/solana-dgld');
    assert.match(dgld.html, /Custodian document/);
    assert.match(dgld.html, /47cb95a9653c740e4c32826f05c77233ac5ca26149b190289f7470cbedb31b16/);
    assert.match(dgld.html, /Grant Thornton AG/);
    const learn = await get('/learn/stellar-gold-supply');
    assert.equal(learn.status, 200);
    assert.match(learn.html, /FAQPage/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
