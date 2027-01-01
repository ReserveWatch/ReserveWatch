# Issuer report pages

Each commodity issuer report in the attestation registry has a stable page at `/attestations/reports/{slug}`. The slug is the issuer, the token, and the report month, for example `paxos-paxg-2026-11`.

The page shows the issuer-stated figures, the firm, the engagement type, the source PDF URL, the SHA-256, and the date ReserveWatch first found the report. If that first-seen date is not in the repository history, the page says it is not recorded.

## Add a new report

1. Read the issuer PDF. Copy only figures printed in that file. Do not estimate a missing figure.
2. Update the latest row in `src/content/attestations.ts`.
3. Add the new report to the archive in `src/content/issuer-report-archive.ts`:
   - a new slug,
   - the report month,
   - the token ids that have a `/token/{id}` page (registry-only ids such as `matrixdock-xagm` have no token page),
   - the PDF URL and SHA-256,
   - `firstSeenDate` set to the UTC day the report is first stored.
4. Leave every older archive row in place. A newer report does not delete an older page.
5. If the PDF hash is new, add that hash and the first-seen day to the `FIRST_SEEN` map, or set the date on the archive row.
6. Run `npm test` and `npm run build`.

The daily checker still flags a newer issuer report. A person reads the PDF before the registry or the archive changes.
