import assert from 'node:assert/strict';
import test from 'node:test';
import { newestGeniusReportDate } from '../scripts/check-issuer-reports.ts';

test('GENIUS page parsers see November RLUSD and USAT reports', () => {
  const rlusd = 'href="https://cdn.sanity.io/files/x.pdf/RLUSD Attestation Report - Nov\'26_Final.pdf">Nov</a> 2026-Nov';
  const usat = 'https://learn.anchorage.com/10.31.26_USAT-Stablecoin-Attestation-Report.pdf https://learn.anchorage.com/11.30.26_USAT-Stablecoin-Attestation-Report.pdf';
  assert.equal(newestGeniusReportDate('RLUSD', rlusd), '2026-11');
  assert.equal(newestGeniusReportDate('USAT', usat), '2026-11-30');
});
