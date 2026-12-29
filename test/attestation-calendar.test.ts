import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { app } from '../src/server.ts';
import { sitemapXml } from '../src/seo.ts';
import {
  ATTESTATION_CHECKED, REGISTRY_ONLY_TOKENS, REPORT_GRACE_DAYS, ISSUER_REPORTS, allAttestations, attestationFor, coverageFor, presentRegistryOnly,
} from '../src/content/attestations.ts';
import {
  CALENDAR_ICS_PATH, CALENDAR_PATH, CALENDAR_RULE_PLAIN, CALENDAR_TITLE, calendarBodyHtml, calendarData, calendarIcs,
} from '../src/content/attestation-calendar.ts';

const FORBIDDEN = [/\bgrade [a-f]\b/i, /\bscore\b/i, /\bseal\b/i, /\bsafe\b/i, /\bunsafe\b/i, /reservewatch (has )?verifie[sd]/i, /we verif/i, /onchainaccord/i, /peak academic/i, /\bfully audited\b/i];

test('calendar title stays within 60 characters and keeps Commodity in the title', () => {
  assert.ok(CALENDAR_TITLE.length <= 60, CALENDAR_TITLE);
  assert.match(CALENDAR_TITLE, /Commodity/);
});

test('every report with a stated cadence gets reserve date + cadence + 45 days, per token', () => {
  const data = calendarData('2026-12-08');
  assert.equal(data.graceDays, 45);
  assert.equal(REPORT_GRACE_DAYS, 45);
  const byId = new Map([...data.dated, ...data.undatedWithReport, ...data.noReport].map(r => [r.tokenId, r]));
  // Paxos: 2026-11-30 + 30 days = 2026-12-30; + 45 = 2027-02-13.
  assert.equal(byId.get('ethereum-paxg')!.nextReserveDate, '2026-12-30');
  assert.equal(byId.get('ethereum-paxg')!.nextReportExpectedBy, '2027-02-13');
  assert.equal(byId.get('solana-paxg')!.nextReportExpectedBy, '2027-02-13');
  // Tether: 2026-09-30 + 90 + 45 = 2027-02-12.
  assert.equal(byId.get('ethereum-xaut')!.nextReportExpectedBy, '2027-02-12');
  // Matrixdock, VNX: no stated cadence, so no date is computed.
  for (const id of ['solana-xaum', 'stellar-xaum', 'solana-vnxau', 'matrixdock-xagm']) {
    assert.equal(byId.get(id)!.nextReportExpectedBy, null, id);
    assert.ok(data.undatedWithReport.some(r => r.tokenId === id), id);
  }
  // Kinesis states a twice-a-year cadence: 2026-10-26 + 182 + 45 = 2027-06-10.
  const kau = byId.get('kinesis-kau')!;
  assert.equal(kau.nextReportExpectedBy, '2027-06-10');
  assert.equal(kau.daysUntilExpectedBy, 184);
  assert.equal(byId.get('kinesis-kag')!.nextReportExpectedBy, '2027-06-10');
  assert.equal(kau.statusLabel, "Within issuer's stated cadence");
  // Dated rows are sorted soonest first.
  const dates = data.dated.map(r => r.nextReportExpectedBy!);
  assert.deepEqual(dates, [...dates].sort());
  // Tokens without a report are listed with no date.
  assert.ok(data.noReport.length > 0);
  assert.ok(data.noReport.every(r => r.nextReportExpectedBy == null && r.lastReserveDate == null));
});

test('registry-only rows stay out of the tracked-token list, have no token page link, and are Not measured', () => {
  const tracked = new Set(allAttestations().map(r => r.tokenId));
  for (const row of REGISTRY_ONLY_TOKENS) {
    assert.equal(tracked.has(row.tokenId), false, row.tokenId);
    const entry = attestationFor(row.tokenId);
    assert.equal(entry.registryOnly, true);
    assert.ok(entry.reserveDate && entry.reportSignedDate && entry.reportSignedDate >= entry.reserveDate);
    assert.ok(entry.engagementType && entry.independentFirm);
    const cov = coverageFor(entry, () => ({ supply: 123, asOf: '2026-12-08T00:00:00Z' }));
    assert.equal(cov.status, 'NOT_MEASURED');
    assert.match(cov.label, /^Not measured/);
    assert.equal(cov.supplyToday, null);
  }
  const html = calendarBodyHtml(calendarData('2026-12-08'));
  assert.equal(html.includes('/token/kinesis-kau'), false);
  assert.equal(html.includes('/token/matrixdock-xagm'), false);
  assert.ok(html.includes('/token/ethereum-paxg'));
});

test('XAGm uses the issuer silver report; Kinesis is read from the issuer October 2026 PDF', () => {
  const xagm = attestationFor('matrixdock-xagm');
  assert.match(xagm.sourcePdfUrl!, /Silver%20Bureau%20Veritas%20Audit%20Jul%202026\.pdf$/);
  assert.match(xagm.sourcePdfSha256!, /^[0-9a-f]{64}$/);
  assert.match(xagm.metalStated!, /Sixty-six \(66\)/);
  for (const id of ['kinesis-kau', 'kinesis-kag']) {
    const k = attestationFor(id);
    assert.equal(k.sourcePdfSha256, 'dae78f51621bccce6be8eb8759b60ba74fc5265fbe1fedfc52c5dddf989c5dfc');
    assert.match(k.registryNote!, /KM-Audit-Oct-2026\.pdf on 2026-12-25/);
    assert.equal(/search index/.test(k.registryNote!), false);
    assert.equal(k.reportSignedDate, '2026-12-03');
    assert.equal(k.reserveDate, '2026-10-26');
    assert.equal(k.sourcePdfUrl, 'https://kinesis.money/wp-content/uploads/2026/12/KM-Audit-Oct-2026.pdf');
    assert.equal(k.reportPageUrl, 'https://kinesis.money/audit-october-2026/');
    assert.match(k.independentFirm!, /Bureau Veritas Commodities UK Limited/);
    assert.equal(k.cadenceDays, 182);
    assert.equal(k.networkCounts!.length, 1);
    assert.equal(k.registryCheckedDate, ATTESTATION_CHECKED);
  }
  assert.equal(attestationFor('kinesis-kau').networkCounts![0].tokens, 2_738_630.092);
  assert.equal(attestationFor('kinesis-kag').networkCounts![0].tokens, 3_672_140.447);
  assert.ok(ISSUER_REPORTS.some(r => r.issuer === 'Kinesis Money (KAU)'));
  assert.equal(presentRegistryOnly('2026-12-08', () => null).length, 3);
});

test('calendar page, ICS, and sitemap are public, plain, and free of grades or claims', () => {
  const data = calendarData('2026-12-08');
  const html = calendarBodyHtml(data);
  for (const re of FORBIDDEN) assert.equal(re.test(html.replace(/ReserveWatch has not audited any vault/g, '')), false, `${re}`);
  assert.match(html, /id="rule"/);
  assert.match(html, /45 days/);
  assert.match(html, /Not computed/);
  assert.match(html, /2026-10-26/);
  assert.equal(/2026-05-28/.test(html), false);
  assert.equal(/2026-04-20/.test(html), false);
  assert.match(CALENDAR_RULE_PLAIN, /per token and per network/);
  assert.match(CALENDAR_RULE_PLAIN, /never added across networks/);
  const ics = calendarIcs(data, 'https://thereservewatch.com');
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, data.dated.length);
  assert.match(ics, /DTSTART;VALUE=DATE:20270213/);
  for (const re of FORBIDDEN) assert.equal(re.test(ics), false, `${re}`);
  const xml = sitemapXml('2026-12-08', '2026-11-22');
  assert.match(xml, new RegExp(`<loc>https://thereservewatch\\.com${CALENDAR_PATH.replace(/\//g, '\\/')}</loc><lastmod>${ATTESTATION_CHECKED}</lastmod>`));
  assert.equal(xml.includes('attestations/calendar.ics'), false);
});

test('HTTP: calendar page, ics, API, and the link from /attestations', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const res = await fetch(base + CALENDAR_PATH);
    assert.equal(res.status, 200);
    const page = await res.text();
    assert.match(page, /<title>Commodity token report calendar · ReserveWatch<\/title>/);
    assert.match(page, /rel="canonical" href="https:\/\/thereservewatch\.com\/attestations\/calendar"/);
    assert.equal(/noindex/.test(page), false);
    assert.match(page, /2027-02-13/);
    assert.match(page, /Kinesis/);
    const ics = await fetch(base + CALENDAR_ICS_PATH);
    assert.equal(ics.status, 200);
    assert.match(ics.headers.get('content-type') ?? '', /text\/calendar/);
    const api = await (await fetch(`${base}/api/attestations/calendar`)).json() as { graceDays: number; dated: { tokenId: string }[] };
    assert.equal(api.graceDays, 45);
    assert.ok(api.dated.some(r => r.tokenId === 'ethereum-paxg'));
    const att = await (await fetch(`${base}/attestations`)).text();
    assert.match(att, /href="\/attestations\/calendar"/);
    assert.match(att, /id="registry-only"/);
    assert.match(att, /Kinesis Gold \(KAU\)/);
    const apiAtt = await (await fetch(`${base}/api/attestations`)).json() as { entries: { tokenId: string }[]; registryOnlyEntries: { tokenId: string }[] };
    assert.equal(apiAtt.registryOnlyEntries.length, 3);
    assert.equal(apiAtt.entries.some(r => r.tokenId === 'kinesis-kau'), false);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
