# Attestation registry refresh

Registry: `src/content/attestations.ts`. Calendar: `/attestations/calendar` (`src/content/attestation-calendar.ts`).

## What runs without a person

`npx tsx scripts/check-issuer-reports.ts --out DIR` (read only, daily):

- re-reads each issuer's report page and flags a newer report (`NEW_REPORT`),
- re-downloads each registry PDF and flags a changed SHA-256 (`PDF_CHANGED`) or a missing stored one (`SHA_MISSING`),
- flags PDF links it has not seen (`NEW_PDF_LINK`),
- lists reports whose "next report expected by" date is within 21 days or has passed (`INFO`),
- flags a registry checked date older than 7 days (`STALE_REGISTRY`).

`--stamp` rewrites only the `ATTESTATION_CHECKED` constant to today (UTC), and only when every fetchable
registry report is unchanged and none is flagged or unreachable. A person reviews and commits the one-line diff.

## What still needs a person

- Reading any new PDF and entering its dates, engagement type, firm, counts, and SHA-256. The script never edits a report row.
- **Kinesis (KAU, KAG).** kinesis.money returns HTTP 403 (a bot check) to scripts, so the checker reports it as `UNREACHABLE`
  and a person checks it in a browser. On 2026-12-08 a browser read of https://kinesis.money/audits/ found April 2026 as the newest
  archive entry. The rows store the issuer's audit page https://kinesis.money/audit-april-2026/ as their source and no PDF hash,
  because the issuer page shows no downloadable PDF.
- Assetiko pages (gold, silver, platinum) did not answer from the box on 2026-12-08. They have no dated report on file.
- Issuers that state no cadence (Matrixdock, VNX): no date is computed. A cadence is stored only when the issuer states one.
