import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  ATTESTATION_CHECKED, COVERAGE_RULE, coverageFor, attestationFor, NEXT_REPORT_RULE, presentAttestation, presentAttestations, REPORT_GRACE_DAYS,
} from '../src/content/attestations.ts';
import { CORRECTIONS, correctionsNewestFirst } from '../src/content/corrections.ts';
import { ethLedgerPage, ethTokenPage, ethereumLlmsLines } from '../src/ethereum-pages.ts';
import {
  ETH_TOKENS, ethereumEndpoints, ethTokenById, hexToAddress, hexToBigInt, readEthereumToken, resetEthereumMemoryForTests, unitsToNumber, type EthFetch,
} from '../src/ledgers/ethereum.ts';
import { llmsFullTxt } from '../src/llms-full.ts';
import { llmsTxt, sitemapXml } from '../src/seo.ts';
import { app } from '../src/server.ts';

const FORBIDDEN = [/\bgrade [a-f]\b/i, /\bscore\b/i, /\bseal\b/i, /\bsafe\b/i, /\bunsafe\b/i, /reservewatch (has )?verifie[sd]/i, /we verif/i, /onchainaccord/i, /peak academic/i];

function clean(raw: string, where: string) {
  // Negated disclaimers are allowed; labels and claims are not.
  const text = raw.replace(/Measured does not mean safe\./g, '').replace(/&#39;/g, "'");
  for (const re of FORBIDDEN) assert.equal(re.test(text), false, `${where} must not match ${re}`);
}

test('next-report rule and coverage rule are published and use the 45-day grace', () => {
  assert.equal(REPORT_GRACE_DAYS, 45);
  assert.match(NEXT_REPORT_RULE, /45/);
  assert.match(NEXT_REPORT_RULE, /stated cadence/);
  assert.match(COVERAGE_RULE, /never/i);
});

test('coverage is per network, measured only with a per-network count and a live supply, never summed', () => {
  const pax = attestationFor('ethereum-paxg');
  const measured = coverageFor(pax, () => ({ supply: 442_849.432868, asOf: '2026-12-01T15:00:00.000Z' }));
  assert.equal(measured.status, 'MEASURED');
  assert.equal(measured.network, 'Ethereum');
  assert.equal(measured.reportTokens, 442_851);
  assert.equal(measured.reportCoversPct, 100);
  assert.equal(measured.supplyAsOf, '2026-12-01T15:00:00.000Z');
  // The Ethereum line is used, not the 448,141 all-network total.
  assert.equal(measured.label.includes('448,141'), false);
  const unread = coverageFor(pax, () => null);
  assert.equal(unread.status, 'NOT_MEASURED');
  assert.equal(unread.reportCoversPct, null);
  assert.match(unread.label, /^Not measured/);
  const zero = coverageFor(pax, () => ({ supply: 0, asOf: null }));
  assert.equal(zero.status, 'NOT_MEASURED');
  // Tether gives one figure for all networks: no per-network coverage.
  const xaut = coverageFor(attestationFor('ethereum-xaut'), () => ({ supply: 827_417.63, asOf: '2026-12-01T15:00:00.000Z' }));
  assert.equal(xaut.status, 'NOT_MEASURED');
  assert.match(xaut.label, /one figure for all networks/);
  // Matrixdock counts bars, not tokens.
  const xaum = coverageFor(attestationFor('solana-xaum'), () => ({ supply: 1000, asOf: '2026-12-01T15:00:00.000Z' }));
  assert.equal(xaum.status, 'NOT_MEASURED');
  // Every row carries exactly one network; no row reports a cross-chain sum.
  for (const row of presentAttestations('2026-12-01', () => null)) {
    assert.equal(typeof row.coverage.network === 'string' || row.coverage.network === null, true);
    assert.equal(/combined|all chains total|cross-chain total/i.test(row.coverage.label), false);
  }
});

test('Ethereum contracts come from issuer docs and hex helpers parse exactly', () => {
  assert.deepEqual(ETH_TOKENS.map(t => t.id), ['ethereum-paxg', 'ethereum-xaut', 'ethereum-xagm']);
  assert.equal(ethTokenById('ethereum-paxg')!.address, '0x45804880De22913dAFE09f4980848ECE6EcbAf78');
  assert.equal(ethTokenById('ethereum-xaut')!.address, '0x68749665FF8D2d112Fa859AA293F07A622782F38');
  assert.equal(ethTokenById('ethereum-xagm')!.address, '0x123ffe0a3C62878dcbee2742227dc8990058d9E1');
  for (const t of ETH_TOKENS) assert.match(t.sourceUrl, /^https:\/\/(docs\.paxos\.com|tether\.to|www\.matrixdock\.com)\//);
  assert.equal(hexToBigInt('0x'), 0n);
  assert.equal(hexToBigInt('0x0de0b6b3a7640000'), 10n ** 18n);
  assert.equal(hexToAddress('0x0000000000000000000000006d8bf5a2fd6ab4ad7a9f9b2a3c1b4f6e0c1f3acc'), '0x6d8bf5a2fd6ab4ad7a9f9b2a3c1b4f6e0c1f3acc');
  assert.equal(hexToAddress('0x' + '0'.repeat(64)), null);
  assert.equal(unitsToNumber(442_849_432_868_000_000_000_000n, 18), 442_849.432868);
  assert.equal(unitsToNumber(827_417_630_000n, 6), 827_417.63);
  assert.deepEqual(ethereumEndpoints({ ETHEREUM_RPC_URL: 'https://example.invalid/rpc' }).slice(0, 2), ['https://example.invalid/rpc', 'https://ethereum-rpc.publicnode.com']);
  assert.equal(ethereumEndpoints({}).length >= 3, true);
});

function mockRpc(failHosts: string[]): { fetchImpl: EthFetch; hosts: string[] } {
  const hosts: string[] = [];
  const word = (n: bigint) => '0x' + n.toString(16).padStart(64, '0');
  const fetchImpl: EthFetch = async (url, init) => {
    const host = new URL(url).host;
    hosts.push(host);
    if (failHosts.includes(host)) return new Response('busy', { status: 503 });
    const body = JSON.parse(String(init?.body)) as { method: string; params: [{ data: string }] | unknown[] };
    let result: string;
    if (body.method === 'eth_blockNumber') result = '0x16e3600';
    else if (body.method === 'eth_getStorageAt') result = word(0xabcdefn);
    else {
      const data = (body.params[0] as { data: string }).data.slice(0, 10);
      if (data === '0x18160ddd') result = word(442_849_432_868_000_000_000_000n);
      else if (data === '0x313ce567') result = word(18n);
      else if (data === '0x5c975abb') result = word(0n);
      else if (data === '0x4a254dfe') return Response.json({ jsonrpc: '2.0', id: 1, error: { message: 'execution reverted' } });
      else result = word(0x1234n);
    }
    return Response.json({ jsonrpc: '2.0', id: 1, result });
  };
  return { fetchImpl, hosts };
}

test('the Ethereum reader falls back across endpoints, treats a revert as absent, and keeps the last good reading', async () => {
  resetEthereumMemoryForTests();
  const pax = ethTokenById('ethereum-paxg')!;
  const one = mockRpc(['ethereum-rpc.publicnode.com']);
  const row = await readEthereumToken(pax, { fetchImpl: one.fetchImpl, env: {} });
  assert.equal(row.rpcHost, 'eth.drpc.org');
  assert.equal(row.supply, 442_849.432868);
  assert.equal(row.decimals, 18);
  assert.equal(row.blockNumber, 0x16e3600);
  assert.equal(row.controls.paused, false);
  assert.equal(row.controls.supplyControl, null);
  assert.equal(row.error, undefined);
  const down = mockRpc(['ethereum-rpc.publicnode.com', 'eth.drpc.org', '1rpc.io']);
  const kept = await readEthereumToken(pax, { fetchImpl: down.fetchImpl, env: {} });
  assert.equal(kept.supply, 442_849.432868);
  assert.match(kept.error!, /last good reading/);
  resetEthereumMemoryForTests();
  const none = await readEthereumToken(pax, { fetchImpl: down.fetchImpl, env: {} });
  assert.equal(none.supply, null);
  assert.match(none.error!, /unreachable/);
});

test('Ethereum pages stay commodity-first and compare supply with the attested count without claiming verification', () => {
  for (const token of ETH_TOKENS) {
    const page = ethTokenPage(token);
    assert.match(page.title, /commodity token on Ethereum/);
    assert.match(page.body.replace(/&#39;/g, "'"), /on-chain supply compared with the issuer's attested token count/i);
    assert.match(page.body, /Not read this run|Not measured/);
    clean(page.title + page.description + page.body, token.id);
  }
  const ledger = ethLedgerPage([], '<nav></nav>');
  assert.equal(ledger.path, '/ledger/ethereum');
  assert.match(ledger.title, /commodity token/);
  clean(ledger.title + ledger.description + ledger.body, 'ledger');
  const lines = ethereumLlmsLines([]).join('\n');
  assert.match(lines, /ethereum-paxg/);
  assert.match(lines, /ethereum-xaut/);
});

test('corrections log is dated, public, and starts with PAXG', () => {
  assert.equal(CORRECTIONS[0].tokenIds.includes('solana-paxg'), true);
  assert.match(CORRECTIONS[0].field, /report|reserve date/i);
  for (const c of CORRECTIONS) {
    assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(c.sourceUrl, /^https:\/\//);
    clean(JSON.stringify(c), 'correction');
  }
  const newest = correctionsNewestFirst();
  assert.equal(newest.length, CORRECTIONS.length);
});

test('sitemap, llms.txt and llms-full.txt list the registry, Ethereum and corrections', () => {
  const xml = sitemapXml('2026-12-01', '2026-11-22');
  for (const p of ['/ledger/ethereum', '/token/ethereum-paxg', '/token/ethereum-xaut', '/corrections']) {
    assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com${p.replace(/\//g, '\\/')}</loc>`));
  }
  assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com/attestations</loc><lastmod>${ATTESTATION_CHECKED}</lastmod><changefreq>daily</changefreq>`));
  assert.equal(xml.includes('/news/ledger'), false);
  assert.equal(xml.includes('/news/tag'), false);
  const llms = llmsTxt();
  assert.match(llms, /\/ledger\/ethereum/);
  assert.match(llms, /\/corrections/);
  assert.match(llms, /get_attestation_freshness/);
  clean(llms.replace(/ReserveWatch has not audited any vault/g, ''), 'llms.txt');
  const full = llmsFullTxt({ updatedAt: '2026-12-01T00:00:00.000Z', xrplTokens: [], chainReadings: [], rlusdLock: null, xrplMarket: null, pages: [], ethReadings: [] });
  assert.match(full, /Next report expected by/);
  assert.match(full, /Corrections log/i);
  assert.match(full, /9c9f62806090796d8aceb2f6fa5ffaf6d80dfe238de7d137831d14736addafdb/);
  assert.match(full, /ethereum-paxg/);
});

test('HTTP: registry, corrections, Ethereum pages and APIs', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const attest = await (await fetch(`${base}/api/attestations`)).json() as Record<string, unknown> & { entries?: Record<string, unknown>[]; tokens?: Record<string, unknown>[] };
    assert.equal(attest.registryCheckedDate, ATTESTATION_CHECKED);
    assert.equal(attest.reportGraceDays, 45);
    assert.equal(typeof attest.nextReportRule, 'string');
    assert.equal(typeof attest.coverageRule, 'string');
    assert.match(String(attest.correctionsUrl), /\/corrections$/);
    const rows = (attest.entries ?? attest.tokens ?? attest.attestations ?? []) as Record<string, unknown>[];
    const pax = rows.find(r => r.tokenId === 'ethereum-paxg')!;
    for (const key of ['reserveDate', 'reportSignedDate', 'engagementType', 'independentFirm', 'sourcePdfUrl', 'sourcePdfSha256', 'registryCheckedDate', 'nextReportExpectedBy', 'coverage']) {
      assert.ok(key in pax, `ethereum-paxg has ${key}`);
    }
    const page = await (await fetch(`${base}/attestations`)).text();
    assert.match(page, /id="method"/);
    assert.match(page, /Next report expected by/);
    assert.match(page, /\/corrections/);
    clean(page.replace(/ReserveWatch has not audited any vault/g, ''), '/attestations');
    const corr = await fetch(`${base}/corrections`);
    assert.equal(corr.status, 200);
    assert.match(await corr.text(), /PAXG/);
    const corrApi = await (await fetch(`${base}/api/corrections`)).json() as { corrections: unknown[] };
    assert.equal(corrApi.corrections.length, CORRECTIONS.length);
    for (const p of ['/ledger/ethereum', '/token/ethereum-paxg', '/token/ethereum-xaut']) {
      const res = await fetch(base + p);
      assert.equal(res.status, 200, p);
      assert.equal(res.headers.get('x-robots-tag'), null, `${p} is indexable`);
      const html = await res.text();
      assert.match(html, /commodity/i);
    }
    const eth = await (await fetch(`${base}/api/tokens?ledger=ethereum`)).json() as { tokens: { id: string }[] };
    assert.deepEqual(eth.tokens.map(t => t.id), ['ethereum-paxg', 'ethereum-xaut', 'ethereum-xagm']);
    const one = await fetch(`${base}/api/tokens/ethereum-xaut`);
    assert.equal(one.status, 200);
    const home = await (await fetch(`${base}/`)).text();
    assert.match(home, /\/ledger\/ethereum/);
  } finally {
    server.close();
  }
});
