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
- Adding the new report to the archive in `src/content/issuer-report-archive.ts` and leaving the previous report page in place. Steps: `docs/issuer-report-pages.md`.
- **Kinesis (KAU, KAG).** kinesis.money HTML pages often return HTTP 403 (a bot check) to scripts. The October 2026 PDF at
  https://kinesis.money/wp-content/uploads/2026/12/KM-Audit-Oct-2026.pdf is fetchable, so the checker hashes that file when the
  HTML stays blocked. On 2026-12-25 the audits archive listed October 2026 as the newest entry. The rows store the audit page
  https://kinesis.money/audit-october-2026/, that PDF URL, and the PDF SHA-256.
- Assetiko pages (gold, silver, platinum) did not answer from the box on 2026-12-08. They have no dated report on file.
- Issuers that state no cadence (Matrixdock, VNX): no date is computed. A cadence is stored only when the issuer states one.
