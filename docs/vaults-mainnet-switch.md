# Vault reserves: mainnet switch checklist

Section: **Vault reserves** — "On-chain reserve health for XRPL lending vaults." Routes `/vaults` (XRPL default tab), `/vaults/xrpl/<vaultId>`, `/vaults/xrpl/broker/<brokerId>`, planned chains `/vaults/stellar` etc. ("Not measured yet", noindex). JSON `/api/vaults`, `/api/vaults/xrpl/<vaultId>`, `/api/vaults/xrpl/broker/<brokerId>` (JSON is always noindex). Chain adapters: `src/vaults/adapter.ts`; see chain-rollout-plan.md.

Feature flag: `VAULTS_NETWORK` (unset = off; `devnet` / `testnet` = noindex preview; `mainnet` = public).

| `VAULTS_NETWORK` | Routes | Nav + homepage tile | Sitemap / llms / token-page links / methodology section | Indexing |
|---|---|---|---|---|
| unset (default after merge) | 404 | hidden | none | n/a |
| `devnet` / `testnet` | live, "Test network preview" banner | hidden (only with `VAULTS_PREVIEW_CHROME=1`, local demos) | none (methodology section only with preview chrome) | `noindex,follow` + `X-Robots-Tag: noindex` |
| `mainnet` | live | shown | added (additive only) | indexable |

Before activation, `mainnet` mode is safe to turn on: the page shows "Not yet active on mainnet" (from the `feature` RPC), never $0, and the reader only moves its ledger cursor forward so nothing created at activation is missed.

## Earliest dates (not guaranteed)
- SingleAssetVault (XLS-65): no earlier than **Wed Dec 9, 2026 ~2:38 PM ET**.
- LendingProtocol (XLS-66) + LendingProtocolV1_1: no earlier than **Fri Dec 11, 2026 ~9:22 AM ET**.
- Each sits at 30/35 votes (29 needed). One lost vote resets its 14-day clock.

## Checklist
1. **Merge** the PR (Josh). Deploy as usual; nothing changes on the live site because `VAULTS_NETWORK` is unset.
   - Preserve live-only `src/content/snapshots.ts` (pull from the live machine/image first; current sha `2367a220…`).
   - Locked files unchanged: `public/logo.png` (`f97fe3e1…`), `public/og-share.png` (`d41a7e3f…`).
   - Do not touch Fly secrets `REFRESH_TOKEN`, `SAME_AS_URLS`, `CONTACT_EMAIL`.
   - `/home/box/.fly/bin/flyctl deploy -a reservewatch --depot=false --buildkit --ha=false`
2. **Optional pre-activation arm (recommended ~Dec 8):** `flyctl secrets set VAULTS_NETWORK=mainnet -a reservewatch` (adds a secret; existing secrets untouched; triggers a restart). Result: nav item + tile read "Not yet active on mainnet"; the reader follows each new validated ledger so the first VaultCreate / LoanBrokerSet / LoanSet after activation is captured. If you would rather not show a pre-launch page, skip to step 3 and set `VAULTS_START_LEDGER` to the activation ledger instead.
3. **Verify activation on-ledger** (do not rely on news or dashboards):
   ```
   curl -s https://xrplcluster.com -H 'content-type: application/json' \
     -d '{"method":"feature","params":[{"feature":"SingleAssetVault"}]}'
   ```
   Repeat for `LendingProtocol` and `LendingProtocolV1_1`. Each must return `"enabled": true`. Cross-check against a second server (`s1.ripple.com:51234`). The `/vaults` page shows the same chips.
4. If step 2 was skipped: find the enabling ledger (the flag ledger where the `EnableAmendment` pseudo-tx for SingleAssetVault applied), then set `VAULTS_NETWORK=mainnet` and `VAULTS_START_LEDGER=<that ledger>`.
5. **Smoke-test** after the first vault exists: `/vaults` lists it, `/vaults/xrpl/<id>` renders Market / Controls / Identity / Readings, explorer links open on livenet.xrpl.org, `/api/vaults` returns it, per-asset totals show and USD-equivalent appears only when every asset is priced (XRP via the live XRP/USD source, RLUSD at a nominal $1).
6. **Index:** sitemap now lists `/vaults` and the detail pages. Submit `/vaults` to IndexNow (key `4c969379bf6d570edce49e3e43cfdae8`) and Bing Submit URLs; inspect in GSC (`sc-domain:thereservewatch.com`).
7. **Report** the live URLs to Business Ideas.

## Rollback
`flyctl secrets unset VAULTS_NETWORK -a reservewatch` — routes 404 again, nav/tile/sitemap entries disappear. No other state changes.

## Env reference
- `VAULTS_NETWORK` = `mainnet` | `testnet` | `devnet`
- `VAULTS_RPC_URLS` (comma list; mainnet default `https://xrplcluster.com,https://s1.ripple.com:51234,https://s2.ripple.com:51234`)
- `VAULTS_FEATURE_RPC_URLS` (rippled servers for `feature`)
- `VAULTS_DISCOVERY` = `ledgers` (mainnet default: follow new ledgers) | `scan` (test networks: whole-state ledger_data, resumable)
- `VAULTS_LEDGERS_PER_RUN` (default 400), `VAULTS_SCAN_MAX_PAGES` (default 3000), `VAULTS_START_LEDGER`, `VAULTS_REFRESH_SEC` (default 900)
- `VAULTS_PREVIEW_CHROME=1` local demo only: show nav + tile on a test network. Never set in production.

## Known limits (Phase 1)
- Mainnet discovery follows ledgers from when the reader starts (or `VAULTS_START_LEDGER`). Starting late without that variable would miss objects created earlier.
- Detail-page charts and timelines read up to 1,200 recent transactions per pseudo-account (cached 10 min).
- MPT amounts are raw units (no AssetScale lookup yet).
- LendingProtocolV1_2 (draft) will change fields (e.g. AssetsDeployed); parser needs an update then.
- `VAULTS_SHOW_PLANNED=1` shows planned chain tabs (Stellar, Hedera, Plume, Canton) as "Not measured yet" (noindex). Default hidden.

## Foundation additions (feature/vault-reserves-foundation)
- **New routes (all off while `VAULTS_NETWORK` is unset):** `/vaults/method` (method lending-v1.0, neutrality policy, corrections policy, changelog), `/vaults/snapshots`, `/vaults/snapshots/YYYY-MM-DD.json`, `/api/vaults/v1/loans` (rwa.xyz-aligned fields), `/api/vaults/v1/calendar`. Filtered overview views (`/vaults?asset=&status=&limit=&blimit=`) are noindex.
- **Daily snapshots** are written to the existing Fly volume at `DATA_DIR/vaults-daily-mainnet/` (one canonical JSON per UTC day, from complete readings only, newest 120 kept). No new machines, volumes or secrets. Mainnet files are small at launch; check the volume size (`fly volumes list`) after the first month.
- **Smoke-test after activation:** `/vaults/snapshots` shows the first file the day after a complete reading; `curl -s https://thereservewatch.com/vaults/snapshots/<date>.json | sha256sum` matches the hash on the page; `/api/vaults/v1/loans` returns `collateral_asset: null`.
- `VAULTS_REFRESH_SEC=0` serves the cached reading only (previews and demos). Leave it unset in production.
- Before launch, Josh confirms the "No positions held" covenant on `/vaults/method#neutrality` is true for him and the business.
