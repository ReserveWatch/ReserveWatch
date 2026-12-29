import assert from 'node:assert/strict';
import test from 'node:test';
import {
  geminiContentfulConfig,
  newestGeniusReportDate,
  newestGusdReportFromContentful,
} from '../scripts/check-issuer-reports.ts';

test('GENIUS page parsers see November RLUSD and USAT reports', () => {
  const rlusd = 'href="https://cdn.sanity.io/files/x.pdf/RLUSD Attestation Report - Nov\'26_Final.pdf">Nov</a> 2026-Nov';
  const usat = 'https://learn.anchorage.com/10.31.26_USAT-Stablecoin-Attestation-Report.pdf https://learn.anchorage.com/11.30.26_USAT-Stablecoin-Attestation-Report.pdf';
  assert.equal(newestGeniusReportDate('RLUSD', rlusd), '2026-11');
  assert.equal(newestGeniusReportDate('USAT', usat), '2026-11-30');
});

test('Circle and BitGo report lists parse from the PDF file names on those pages', () => {
  const circle = [
    'https://example.test/USDCAttestationReports/2026/2026%20USDC_Examination%20Report%20October%2026.pdf',
    'https://example.test/USDCAttestationReports/2026/2026%20USDC_Examination%20Report%20November%2026.pdf',
    'https://example.test/USDCAttestationReports/2025/2025-USDC_Examination-Report-January-25.pdf',
  ].join(' ');
  const bitgo = [
    'https://landing.bitgo.com/rs/x/images/USD1_Reserve_Attestation_Report_Sept_2026.pdf?version=0',
    'https://landing.bitgo.com/rs/x/images/USD1_Reserve_Attestation_Report_November_2026.pdf?version=0',
    'https://landing.bitgo.com/rs/x/images/USD1_Reserve_Attestation_Report_%20October_2025.pdf?version=0',
  ].join(' ');
  assert.equal(newestGeniusReportDate('USDC', circle), '2026-11');
  assert.equal(newestGeniusReportDate('USD1', bitgo), '2026-11');
});

test('GUSD ignores unrelated September copy and reads the public report feed', () => {
  const html = 'Gemini mobile app showing a September 2026 wins and losses calendar. Attestations of GUSD reserves are published monthly.';
  assert.equal(newestGeniusReportDate('GUSD', html), null);
  const feed = newestGusdReportFromContentful({
    items: [
      { fields: { reportDate: '2026-10-31T05:00:00Z', assetUrl: { sys: { id: 'oct' } } } },
      { fields: { reportDate: '2026-11-30T05:00:00Z', assetUrl: { sys: { id: 'nov' } } } },
    ],
    includes: {
      Asset: [
        { sys: { id: 'nov' }, fields: { file: { url: '//assets.ctfassets.net/space/nov/hash/GUSD_Reserves_Report_November_2026.pdf' } } },
      ],
    },
  });
  assert.equal(feed?.date, '2026-11-30');
  assert.equal(feed?.url, 'https://assets.ctfassets.net/space/nov/hash/GUSD_Reserves_Report_November_2026.pdf');
  assert.deepEqual(geminiContentfulConfig('a="abcdefghijkl",c={accessToken:"public-token",space:o.gx}'), {
    spaces: ['abcdefghijkl'],
    tokens: ['public-token'],
  });
});
