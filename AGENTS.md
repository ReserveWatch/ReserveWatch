# ReserveWatch standing rules

These rules apply to every change in this public repository.

- Stay issuer-neutral and write in plain Clear Money Voice. Do not add grades, scores, "Verified" seals, checkmarks, or safe/unsafe labels. Do not give investment advice. Do not make vault, reserve, or audit claims beyond the issuer's own statements. Never imply that XRPL loans are collateralized.
- Do not mention other businesses owned by the operator. Never claim affiliation with Ripple, the XRPL Foundation, SDF, OCC, or FDIC.
- Never invent numbers. Never sum figures across ledgers. Show "Not measured", never $0, when a figure was not read.
- Keep "Commodity" in core `<title>` tags, 60 characters or fewer. Japanese titles use コモディティ. Korean titles use 원자재.
- `/news/ledger/*` and `/news/tag/*` stay noindex. `/api/*` stays noindex but crawlable. Do not add third-party trackers. `CONTACT_EMAIL` stays env-driven.
- Do not add new es/ja/ko routes. Keep existing translated pages intact. News days after 2026-12-29 are English-only.
- New briefs must be committed to `src/content/briefs.ts`. A brief that is only deployed and never committed is lost.
- Locked files: `public/logo.png` md5 `e953ac89b2f8726090e69f08f6048f1b`; `public/og-share.png` md5 `3689e260e859f50f8be82bb667de9f7c`.
- Never commit `src/content/snapshots.ts`. Never put secrets in the repo.
