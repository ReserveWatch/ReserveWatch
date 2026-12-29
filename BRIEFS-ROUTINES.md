# Briefs — routine wiring (parent owns UpdateRoutine)

Content sink: `src/content/briefs.ts` (`BRIEFS` array, newest first). Routes: `/briefs`, `/briefs/{slug}`. Sitemap + nav/footer already include them.

New briefs must be committed to the repo in `src/content/briefs.ts`. A brief that is only written on a deploy host and never committed will disappear on the next clean checkout. The 24 December 2026 measurement brief was deployed and later missing from the repo for that reason; it is restored here.

## Monday issuer-scan
1. Diff live `/api/tokens` (and any new issuer research) against `TOKENS` / prior week snapshot.
2. If a **new commodity issuer** is added to the registry, or a material soft-label appears, prepend a Brief (`kind: 'new-issuer' | 'soft-label'`) with ledger facts only — no invented addresses, no buy/sell language.
3. Commit the new brief in `src/content/briefs.ts`. A brief that is only deployed and never committed is lost on the next clean checkout. Then redeploy. Do not rotate Fly secrets.

## CRITICAL / peg-break / flag-change (on event)
1. When alert log or live status hits CRITICAL (or peg flips to reliable CRITICAL / Global Freeze / unverified), prepend a Brief (`kind: 'critical' | 'flag-change' | 'measurement'`).
2. Cite `asOf` from the `/api/tokens` timestamp used. Link `/token/{id}` + `/methodology`.
3. Redeploy. Request GSC URL inspection for `/briefs/{slug}` after first publish if indexing is slow.

## Thursday cadence
Build that Thursday's commodity snapshot from the live readings (XRPL, Solana, Stellar, and Ethereum stay in separate sections). Do not commit the live `src/content/snapshots.ts`. From the repo root:

`npx tsx scripts/build-weekly-snapshot.ts --date YYYY-MM-DD --out src/content/snapshots.ts`

`YYYY-MM-DD` is the Thursday UTC day. The next one after 2026-12-03 is 2026-12-10. Omitting `--date` uses today's UTC date. A week already in the file is refused.

Optional: if Monday scan found nothing but a weekly snapshot notes a material measurement change (e.g. new quote asset depth), publish a short `measurement` brief pointing at that week's `/snapshots/{date}`.

Empty state: if `BRIEFS` is `[]`, `/briefs` shows an honest empty notice (pipeline still live).
