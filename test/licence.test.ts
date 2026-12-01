// Vault data licence: CC BY 4.0 scoping, SPDX field, no-reliance notice anchor, credit as a request,
// and hash-chain continuity across daily files written before (/1) and after (/2) the licence change.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { isoToRipple, parseBroker, parseLoan, parseVault, rwaLoan, type VaultsNetwork } from '../src/vaults/parse.ts';
import type { VaultsSnapshot } from '../src/vaults/read.ts';
import { buildDaily, canonicalJson, DAILY_SCHEMA, listDaily, publishDaily, readDaily, readingBody, readingHash, sha256, verifyChain } from '../src/vaults/snapshots.ts';
import {
  attribution, CC_BY_LEGALCODE, CC_BY_URL, copyrightLine, developersLicenceHtml, licenceMeta, licencePageVaultsHtml, licenseField,
  NOTICE_URL, noteField, scopeLineHtml,
} from '../src/vaults/licence.ts';
import { ATTRIBUTION_FULL, ATTRIBUTION_SHORT, NOTE_COMPACT, NOTICE_MD } from '../src/vaults/licence-text.ts';
import { VAULTS_METHOD_VERSION } from '../src/vaults/method.ts';
import { howToCiteVaults, snapshotsIndexPage, vaultsMethodPage } from '../src/vaults/pages.ts';
import { developersPage } from '../src/developers.ts';
import { citeSnapshot, vaultsMeta, type VaultsDataCtx } from '../src/vaults/tools.ts';
import { handleMcpMessage } from '../src/mcp.ts';
import { openApiDocument } from '../src/openapi.ts';
import { llmsTxt } from '../src/seo.ts';

const F = JSON.parse(fs.readFileSync(new URL('./fixtures/vaults-devnet.json', import.meta.url), 'utf8'));
const NOW = isoToRipple('2026-11-30T23:00:00Z');
const SITE = 'https://thereservewatch.com';
// Blocked licensor names, base64 so the names themselves stay out of the repo text.
const BLOCKED_NAMES = ['UGVhayBBY2FkZW1pYyBDb2FjaGluZyBMTEM=', 'T25jaGFpbkFjY29yZCBJbmM=', 'b25jaGFpbiBhY2NvcmQ='].map(b => Buffer.from(b, 'base64').toString('utf8'));

function snapAt(network: VaultsNetwork, iso: string): VaultsSnapshot {
  const vault = parseVault(F.vault, NOW);
  const broker = parseBroker(F.broker, vault.asset);
  const loans = [parseLoan(F.loans.active, vault.asset, NOW)].map(l => ({ ...l, brokerId: broker.id }));
  return { network, updatedAt: iso, ledgerIndex: 140000, complete: true, amendments: [], vaults: [vault], brokers: [broker], loans, events: [], errors: [] };
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rw-lic-'));

/** A daily file exactly as the previous code (schema /1) wrote it. */
function legacyDaily(s: VaultsSnapshot, date: string, prev: string | null) {
  const text = canonicalJson({
    schema: 'reservewatch.vault-reserves.daily/1', date, readAt: s.updatedAt, prevSha256: prev, readingSha256: readingHash(s),
    license: 'CC BY 4.0, cite ReserveWatch',
    note: 'Ledger facts, not a default prediction or a safety rating. Informational only, not investment advice. Amounts in different assets are never added together. Loans carry no on-ledger collateral.',
    ...readingBody(s), loansRwa: s.loans.map(l => rwaLoan(l, s.network)), events: [],
  });
  return { text, sha256: sha256(text) };
}
function writeLegacy(dir: string, n: VaultsNetwork, days: string[]) {
  const d = path.join(dir, `vaults-daily-${n}`);
  fs.mkdirSync(d, { recursive: true });
  const idx: { date: string; sha256: string; prevSha256: string | null; ledgerIndex: number; bytes: number }[] = [];
  for (const date of days) {
    const prev = idx.at(-1)?.sha256 ?? null;
    const f = legacyDaily(snapAt(n, `${date}T12:00:00.000Z`), date, prev);
    fs.writeFileSync(path.join(d, `${date}.json`), f.text);
    idx.push({ date, sha256: f.sha256, prevSha256: prev, ledgerIndex: 140000, bytes: Buffer.byteLength(f.text) });
  }
  fs.writeFileSync(path.join(d, 'index.json'), JSON.stringify(idx));
  return idx;
}

test('licence page: vault data scoped to CC BY 4.0 (full name, deed, legal code), the rest to the reuse note', () => {
  const html = licencePageVaultsHtml(2026, {});
  assert.match(html, /<h2 id="vaults">Vault reserves data: CC BY 4.0<\/h2>/);
  assert.match(html, /Creative Commons Attribution 4\.0 International licence \(CC BY 4\.0\)/);
  assert.ok(html.includes(`href="${CC_BY_URL}"`) && html.includes(`href="${CC_BY_LEGALCODE}"`));
  assert.match(html, /daily snapshot files at <code>\/vaults\/snapshots\/YYYY-MM-DD\.json<\/code>/);
  assert.match(html, /free vault JSON API \(<code>\/api\/vaults\/\.\.\.<\/code>\) and the vault MCP tools/);
  assert.match(html, /The rest of this website is not licensed under CC BY 4\.0/);
  assert.match(html, /The ReserveWatch name and logo are not licensed/);
  assert.match(html, /is a request that helps others verify the exact file\. It is not an extra licence condition/);
  assert.match(html, /© 2026 ReserveWatch/);
  assert.equal(/same terms|cite ReserveWatch|ledger facts/i.test(html), false);
  const scope = scopeLineHtml();
  assert.match(scope, /Vault reserves data:<\/b> <a href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/" rel="license">CC BY 4\.0<\/a>/);
  assert.match(scope, /Other readings:<\/b> <a href="\/license#reuse-note">ReserveWatch reuse note<\/a>/);
  const dev = developersLicenceHtml(true);
  for (const needle of ['Vault reserves data:', 'Other readings:', 'Creative Commons Attribution 4.0 International licence (CC BY 4.0)', 'CC-BY-4.0', CC_BY_URL, CC_BY_LEGALCODE, 'daily vault snapshot files', 'free vault JSON API', 'vault MCP tools', 'ReserveWatch name and logo, which are not licensed', '/license#reuse-note', '/license#vaults-notice', 'readings of public XRPL data with derived fields']) assert.ok(dev.includes(needle), needle);
  assert.equal(/ledger facts/i.test(dev), false);
  assert.equal(developersLicenceHtml(false).includes('CC BY'), false, 'no vault licence text while the section is off');
});

test('no-reliance notice: full memo text at /license#vaults-notice, as information, linked everywhere', async () => {
  const html = licencePageVaultsHtml(2026, {});
  const at = html.indexOf('id="vaults-notice"');
  assert.ok(at > 0);
  const notice = html.slice(at);
  assert.match(notice, /Notice: not advice, not an audit, no reliance\./);
  for (const p of NOTICE_MD.split(/\n\s*\n/)) {
    const words = p.replace(/\*\*/g, '').split(/\s+/).slice(0, 6).join(' ');
    assert.ok(notice.replace(/<[^>]+>/g, '').includes(words), words);
  }
  assert.match(notice, /This notice describes the data\. It does not restrict your rights under CC BY 4\.0\./);
  assert.equal(/you may not/i.test(notice), false, 'never worded as a use condition');
  assert.equal(html.includes('[see section 6]'), false);
  assert.equal(NOTICE_URL, `${SITE}/license#vaults-notice`);
  const list = [{ date: '2026-12-01', sha256: 'a'.repeat(64), prevSha256: null, ledgerIndex: 1, bytes: 10 }];
  for (const body of [vaultsMethodPage('mainnet', list, SITE).body, snapshotsIndexPage('mainnet', list, SITE).body, developersPage({ siteUrl: SITE, vaults: 'mainnet', daily: list, rateLimitPerMin: 120 }).body]) {
    assert.ok(body.includes('/license#vaults-notice'));
  }
  const ctx: VaultsDataCtx = { network: 'mainnet', snap: snapAt('mainnet', '2026-12-01T00:00:00Z'), readingSha: null, daily: [], readDaily: () => null, nowIso: '2026-12-01T00:00:00Z' };
  const meta = vaultsMeta(ctx);
  assert.equal(meta.notice, NOTICE_URL);
  assert.equal(meta.license, 'CC-BY-4.0');
  assert.equal(meta.licenseUrl, CC_BY_URL);
  const out = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_loans', arguments: {} } }, { listTokens: () => ({}), tokenReading: () => null, escrow: async () => ({}), vaults: () => ctx });
  const r = (out.body as any).result;
  assert.equal(r.structuredContent.notice, NOTICE_URL);
  assert.equal(r.structuredContent.license, 'CC-BY-4.0');
  assert.match(r.content[0].text, /license#vaults-notice/);
  const spec = openApiDocument({ vaults: 'mainnet' }) as any;
  assert.match(spec.info.description, /CC BY 4\.0 .*reuse note/);
  assert.equal(spec.components.schemas.VaultsMeta.properties.license.const, 'CC-BY-4.0');
  assert.match(llmsTxt('x', { url: `${SITE}/vaults`, plain: 'p' }), /license#vaults-notice/);
});

test('daily file: SPDX CC-BY-4.0 licence object, compact note, copyright from LICENSOR_NAME', () => {
  const s = snapAt('mainnet', '2026-12-09T12:00:00.000Z');
  const body = JSON.parse(buildDaily(s, '2026-12-09', null, {}).text);
  assert.equal(body.schema, DAILY_SCHEMA);
  assert.equal(DAILY_SCHEMA, 'reservewatch.vault-reserves.daily/2');
  assert.deepEqual(body.license, {
    spdx: 'CC-BY-4.0', name: 'Creative Commons Attribution 4.0 International', url: CC_BY_URL, legalcode: CC_BY_LEGALCODE,
    attribution: 'ReserveWatch (https://thereservewatch.com)', copyright: '© 2026 ReserveWatch', notice: NOTICE_URL, terms: `${SITE}/license#vaults`,
  });
  assert.equal(body.copyright, '© 2026 ReserveWatch');
  assert.equal(/cite ReserveWatch/i.test(JSON.stringify(body.license)), false);
  assert.equal(body.note, NOTE_COMPACT.replace('method vN', `method ${VAULTS_METHOD_VERSION}`));
  assert.equal(body.note, noteField());
  assert.equal(/ledger facts/i.test(body.note), false);
  const named = JSON.parse(buildDaily(s, '2026-12-09', null, { LICENSOR_NAME: 'Example Data LLC' }).text);
  assert.equal(named.copyright, '© 2026 Example Data LLC d/b/a ReserveWatch');
  assert.equal(named.license.copyright, '© 2026 Example Data LLC d/b/a ReserveWatch');
  for (const bad of BLOCKED_NAMES) {
    assert.equal(copyrightLine(2026, { LICENSOR_NAME: bad }), '© 2026 ReserveWatch');
    assert.equal(JSON.stringify(licenseField(2026, { LICENSOR_NAME: bad })).includes(bad), false);
  }
  assert.equal(copyrightLine(2027, {}), '© 2027 ReserveWatch');
  assert.deepEqual(licenceMeta(), { license: 'CC-BY-4.0', licenseUrl: CC_BY_URL, notice: NOTICE_URL });
});

test('hash chain: /1 files written before the change and /2 files after verify as one chain', () => {
  for (const n of ['devnet', 'testnet', 'mainnet'] as const) {
    const dir = tmp();
    try {
      const legacy = writeLegacy(dir, n, ['2026-11-28', '2026-11-29']);
      const before = legacy.map(e => fs.readFileSync(path.join(dir, `vaults-daily-${n}`, `${e.date}.json`)));
      assert.deepEqual(verifyChain(dir, n), { ok: true, checked: 2, problems: [] });
      const e3 = publishDaily(dir, snapAt(n, '2026-11-30T12:00:00.000Z'))!;
      const e4 = publishDaily(dir, snapAt(n, '2026-12-01T12:00:00.000Z'))!;
      assert.equal(e3.prevSha256, legacy[1].sha256, 'first /2 file links to the last /1 file');
      assert.equal(e4.prevSha256, e3.sha256);
      const f3 = JSON.parse(readDaily(dir, n, '2026-11-30')!);
      assert.equal(f3.schema, 'reservewatch.vault-reserves.daily/2');
      assert.equal(f3.prevSha256, legacy[1].sha256);
      assert.equal(f3.license.spdx, 'CC-BY-4.0');
      legacy.forEach((e, i) => assert.ok(fs.readFileSync(path.join(dir, `vaults-daily-${n}`, `${e.date}.json`)).equals(before[i]), 'old files are never rewritten'));
      assert.equal(JSON.parse(readDaily(dir, n, '2026-11-28')!).license, 'CC BY 4.0, cite ReserveWatch');
      const v = verifyChain(dir, n);
      assert.deepEqual(v, { ok: true, checked: 4, problems: [] });
      assert.deepEqual(listDaily(dir, n).map(e => e.date), ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01']);
      // Tampering with an old file is detected.
      const p = path.join(dir, `vaults-daily-${n}`, '2026-11-29.json');
      fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('cite ReserveWatch', 'cite ReserveWatch.'));
      assert.equal(verifyChain(dir, n).ok, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('credit: memo full and short attribution strings; citing by permalink and SHA-256 is a request', () => {
  const sha = 'b'.repeat(64);
  const c = citeSnapshot(SITE, { date: '2026-12-09', sha256: sha });
  assert.equal(c.text, ATTRIBUTION_FULL.split('YYYY-MM-DD').join('2026-12-09').split('<hash>').join(sha));
  assert.match(c.text, /^ReserveWatch, "XRPL lending vault reserve readings," daily snapshot 2026-12-09, https:\/\/thereservewatch\.com\/vaults\/snapshots\/2026-12-09\.json, SHA-256 b{64}\. CC BY 4\.0/);
  assert.equal(c.short, ATTRIBUTION_SHORT);
  assert.equal(c.short, 'Data: ReserveWatch (CC BY 4.0), thereservewatch.com/vaults/snapshots');
  assert.match(c.request, /is a request.*not an extra licence condition/);
  assert.equal(attribution().full, ATTRIBUTION_FULL);
  const block = howToCiteVaults(SITE, [{ date: '2026-12-09', sha256: sha, prevSha256: null, ledgerIndex: 1, bytes: 1 }]);
  assert.match(block, /We ask that you credit a fixed daily snapshot/);
  assert.match(block, /It is not an extra licence condition/);
  assert.ok(block.includes('Data: ReserveWatch (CC BY 4.0), thereservewatch.com/vaults/snapshots'));
  assert.equal(/ledger facts|Cite a fixed daily snapshot|Cite a file by/i.test(block), false);
  const empty = howToCiteVaults(SITE, []);
  assert.match(empty, /reasonable credit/);
  assert.equal(/Until then cite/i.test(empty), false);
});
