import assert from 'node:assert/strict';
import test from 'node:test';
import { archivedIssuerReports, archivedReportBySlug } from '../src/content/issuer-report-archive.ts';
import { parseKinesisCirculation } from '../src/ledgers/kinesis.ts';
import { ISSUER_REPORTS } from '../src/content/attestations.ts';

test('every current registry report has an archive page, and older reports stay listed', () => {
  const rows = archivedIssuerReports();
  for (const report of ISSUER_REPORTS) {
    assert.ok(rows.some(row => row.current && row.report.sourcePdfSha256 === report.sourcePdfSha256 && row.report.reserveDate === report.reserveDate), report.issuer);
  }
  assert.ok(archivedReportBySlug('paxos-paxg-2026-10'));
  assert.ok(archivedReportBySlug('kinesis-kau-2026-04'));
  assert.equal(archivedReportBySlug('paxos-paxg-2026-09')?.firstSeenDate, '2026-11-27');
  assert.equal(archivedReportBySlug('paxos-paxg-2026-09')?.report.networkCounts, null);
  const slugs = rows.map(row => row.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test('Kinesis parser uses circulation on the newest record and ignores a missing field', () => {
  const parsed = parseKinesisCirculation({
    history_latest_ledger: 10,
    records: [
      { circulation: '1.5', date: '2026-12-01T00:00:00Z', ledger: 1, mint: '9' },
      { circulation: '2.5', date: '2026-12-09T00:00:00Z', ledger: 2, total_coins: '99' },
    ],
  });
  assert.equal(parsed.supply, 2.5);
  assert.equal(parsed.recordDate, '2026-12-09T00:00:00Z');
  assert.equal(parseKinesisCirculation({ records: [{ total_coins: '4', date: '2026-12-09T00:00:00Z' }] }).supply, null);
});
