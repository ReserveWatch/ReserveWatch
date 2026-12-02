# Vault reserves: mainnet switch checklist

Section: **Vault reserves** — "On-chain reserve health for XRPL lending vaults." Routes `/vaults` (XRPL default tab), `/vaults/xrpl/<vaultId>`, `/vaults/xrpl/broker/<brokerId>`, planned chains `/vaults/stellar` etc. ("Not measured yet", noindex). JSON `/api/vaults`, `/api/vaults/xrpl/<vaultId>`, `/api/vaults/xrpl/broker/<brokerId>` (JSON is always noindex). Chain adapters: `src/vaults/adapter.ts`; see chain-rollout-plan.md.

Feature flag: `VAULTS_NETWORK` (unset = public pre-launch status page at `/vaults`; `devnet` / `testnet` = noindex preview of the live section; `mainnet` = public live section, which replaces the status page).

| `VAULTS_NETWORK` | `/vaults` | Other vault routes and `/api/vaults*` | Nav + homepage tile | Sitemap / llms / methodology | Indexing |
|---|---|---|---|---|---|
| unset (default) | Pre-launch status page (amendment majority, earliest activation times, what will be published) | 404 (MCP vault tools return "section not enabled") | Status tile and "Vault reserves" nav link | `/vaults` only (status page); `/developers` listed; a short methodology pointer | `/vaults` is indexable |
| `devnet` / `testnet` | Live section, "Test network preview" banner | live | hidden (only with `VAULTS_PREVIEW_CHROME=1`, local demos) | none (methodology section only with preview chrome) | `noindex,follow` + `X-Robots-Tag: noindex` |
| `mainnet` | Live section (replaces the status page) | live | shown | added (additive only): method, snapshots, detail pages | indexable |

The pre-launch page reads mainnet amendment status from public rippled `feature` (cached, with a static last-known fallback) and shows as-of times. Earliest activation times hold only if the majority holds. One lost vote resets the 14-day clock.

Before activation, `mainnet` mode is also safe to turn on: the live page shows "Not yet active on mainnet" (from the `feature` RPC), never $0, and the reader only moves its ledger cursor forward so nothing created at activation is missed. Setting `VAULTS_NETWORK=mainnet` is what replaces the status page with the live section. The watch routine still uses that step.

## Activation is on-ledger only
On Dec 1, 2026, validators withdrew their votes on SingleAssetVault, LendingProtocol, and LendingProtocolV1_1. The on-ledger Majorities list is empty. Those earlier activation dates are void, and no new date is set.

Do not switch, and do not arm the pre-activation reader, from a calendar date or from a withdrawn majority. Both steps wait on the ledger:

- A new majority is `Majority.CloseTime` plus 14 days, and only while that majority is still held. One lost vote clears it. There is no date until a majority is detected again.
- The switch itself waits until `feature` reports `"enabled": true` for SingleAssetVault, LendingProtocol, and LendingProtocolV1_1.

## Checklist
1. **Merge** the PR (Josh). Deploy as usual; nothing changes on the live site because `VAULTS_NETWORK` is unset.
   - Preserve live-only `src/content/snapshots.ts` (pull from the live machine/image first; current sha `2367a220…`).
   - Locked files unchanged: `public/logo.png` (`f97fe3e1…`), `public/og-share.png` (`d41a7e3f…`).
   - Do not touch Fly secrets `REFRESH_TOKEN`, `SAME_AS_URLS`, `CONTACT_EMAIL`.
   - `/home/box/.fly/bin/flyctl deploy -a reservewatch --depot=false --buildkit --ha=false`
1a. **Licensor name (no action at launch).** Leave `LICENSOR_NAME` unset. Daily files and `/license` then read `© <year> ReserveWatch` (there is no LLC yet). Once an LLC is formed, set it: `flyctl secrets set LICENSOR_NAME="<legal entity name>" -a reservewatch`. That adds a secret, leaves the existing ones untouched, and restarts the app. Files published after that read `© <year> <LICENSOR_NAME> d/b/a ReserveWatch`, and files already published keep their bytes. Never set it to anything other than the legal entity's name.
2. **Optional pre-activation arm (only after a majority is detected on-ledger):** once `feature` shows a majority, earliest activation is that majority's `CloseTime` plus 14 days, and only if the majority is still held. Then `flyctl secrets set VAULTS_NETWORK=mainnet -a reservewatch` (adds a secret; existing secrets untouched; triggers a restart). Result: nav item + tile read "Not yet active on mainnet"; the reader follows each new validated ledger so the first VaultCreate / LoanBrokerSet / LoanSet after activation is captured. If you would rather not show a pre-launch page, skip to step 3 and set `VAULTS_START_LEDGER` to the activation ledger instead. Do not arm this while the Majorities list is empty.
3. **Verify activation on-ledger** (do not rely on news or dashboards):
   ```
   curl -s https://xrplcluster.com -H 'content-type: application/json' \
     -d '{"method":"feature","params":[{"feature":"SingleAssetVault"}]}'
   ```
   Repeat for `LendingProtocol` and `LendingProtocolV1_1`. Each must return `"enabled": true`. Cross-check against a second server (`s1.ripple.com:51234`). The `/vaults` page shows the same chips.
4. If step 2 was skipped: find the enabling ledger (the flag ledger where the `EnableAmendment` pseudo-tx for SingleAssetVault applied), then set `VAULTS_NETWORK=mainnet` and `VAULTS_START_LEDGER=<that ledger>`.
5. **Smoke-test** after the first vault exists: `/vaults` lists it, `/vaults/xrpl/<id>` renders Market / Controls / Identity / Readings, explorer links open on livenet.xrpl.org, `/api/vaults` returns it, per-asset totals show and USD-equivalent appears only when every asset is priced (XRP via the live XRP/USD source, RLUSD at a nominal $1).
6. **Index:** sitemap now lists `/vaults` and the detail pages. Submit `/vaults` to IndexNow (key `4c969379bf6d570edce49e3e43cfdae8`) and Bing Submit URLs; inspect in GSC (`sc-domain:thereservewatch.com`).
7. **Citability check** (feature/vault-reserves-citability): `/developers` shows the Vault reserves section and the "How to cite" block; `/openapi.json` lists `/api/vaults/v1/*`; `/llms.txt` and `/llms-full.txt` list the vault API and MCP tools; the `/vaults` Dataset JSON-LD lists four downloads; `/license` shows the Vault reserves paragraph. MCP check: `curl -s https://thereservewatch.com/mcp -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_vaults","arguments":{}}}'` returns `network: "mainnet"`, `testNetwork: false`.
8. **MCP directory listings: Josh approval only, do not submit without it.** Candidates once mainnet data is live: the official MCP Registry (registry.modelcontextprotocol.io, needs a `server.json` and a namespace login), Smithery, Glama, mcp.so, PulseMCP, and the awesome-mcp-servers GitHub list. Each is a public listing under the ReserveWatch name; some need an account. Nothing is submitted by this PR.
9. **Report** the live URLs to Business Ideas.

## Rollback
`flyctl secrets unset VAULTS_NETWORK -a reservewatch` — the live section, API, MCP vault tools, method page and daily snapshots go away; `/vaults` returns to the public pre-launch status page (indexable, in the sitemap and nav). No other state changes. This is no longer a 404.

## Pre-launch status page (this change)
- `/vaults` is public and indexable while `VAULTS_NETWORK` is unset. It stays the status page until `feature` reports the amendments enabled.
- `/learn/xrpl-lending-loans-collateral` explains, from XLS-66 and XLS-66.4.2, that XRPL lending loans have no on-ledger collateral and that LendingProtocolV1_1 requires a closed-ended vault for new brokers.
- The watch routine is unchanged: after the amendments are enabled on-ledger, set `VAULTS_NETWORK=mainnet`, deploy (preserving `src/content/snapshots.ts`), smoke-test, and submit `/vaults` to IndexNow and the sitemap. The live section then replaces the status page at the same URL.
- Do not set `VAULTS_NETWORK=mainnet` before activation unless you intend to show the live "Not yet active on mainnet" overview (optional pre-activation arm, step 2) instead of the status page.

## Env reference
- `VAULTS_NETWORK` = `mainnet` | `testnet` | `devnet`
- `VAULTS_RPC_URLS` (comma list; mainnet default `https://xrplcluster.com,https://s1.ripple.com:51234,https://s2.ripple.com:51234`)
- `VAULTS_FEATURE_RPC_URLS` (rippled servers for `feature`)
- `VAULTS_DISCOVERY` = `ledgers` (mainnet default: follow new ledgers) | `scan` (test networks: whole-state ledger_data, resumable)
- `VAULTS_LEDGERS_PER_RUN` (default 400), `VAULTS_SCAN_MAX_PAGES` (default 3000), `VAULTS_START_LEDGER`, `VAULTS_REFRESH_SEC` (default 900)
- `LICENSOR_NAME` (optional; unset at launch = "© <year> ReserveWatch"; set once an LLC exists)
- `SNAPSHOT_SIGNING_KEY` (optional PKCS8 PEM of the Ed25519 private key that signs weekly commodity snapshot JSON and vault daily snapshot files). Adds a secret; does not change `REFRESH_TOKEN`, `SAME_AS_URLS`, or `CONTACT_EMAIL`. The public key is at `/.well-known/reservewatch-snapshot-key`.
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

## Citability additions (feature/vault-reserves-citability)
- **Docs:** `/developers` (new, indexable in unset and mainnet modes, noindex on a test network). `/api` 301s there. The footer "API" link now points to `/developers`. Vault content on it appears only when `VAULTS_NETWORK` is set.
- **OpenAPI 3.1:** same URL, `/openapi.json`. Adds `/api/commodities`, `/api/commodities/{slug}`, `/api/history/{tokenId}`, `/api/news` always, and the vault paths (`/api/vaults`, `/api/vaults/xrpl/{vaultId}`, `/api/vaults/xrpl/broker/{brokerId}`, `/api/vaults/v1/loans`, `/api/vaults/v1/calendar`, `/api/vaults/v1/snapshots`, `/vaults/snapshots/{date}.json`) only when the section is enabled. On a test network the document is served noindex.
- **New endpoint:** `/api/vaults/v1/snapshots` (daily snapshot index with permalinks and SHA-256). `/api/vaults/v1/loans` also accepts `?status=`.
- **MCP (`/mcp`, keyless, read only):** new tools `list_vaults`, `get_vault`, `get_broker`, `list_loans`, `get_payment_calendar`, `list_vault_snapshots`, `get_vault_snapshot`. They share code with the JSON API. With `VAULTS_NETWORK` unset they answer "section not enabled"; on a test network results carry `testNetwork: true` and a test-network label. Every tool is annotated `readOnlyHint: true`.
- **Rate limit:** 120 requests per minute per IP across `/api/*` and `/mcp` (in memory, keyed on `Fly-Client-IP`), `429` + `Retry-After` over that. `RATE_LIMIT_PER_MIN` overrides it; `0` turns it off. Pages, feeds and `/healthz` are not limited.
- **How to cite:** block on `/vaults/method`, `/vaults/snapshots` and `/developers` with snapshot permalinks, SHA-256 hashes, text and BibTeX examples.
- No new secrets, machines or volumes.

## Licence fixes (feature/vault-licence-fixes)
- Vault data is scoped to **CC BY 4.0** (`CC-BY-4.0`): daily snapshot files, the free vault JSON API and the vault MCP tools. Everything else, plus the ReserveWatch name and logo, stays under the ReserveWatch reuse note. See `/license#vaults`.
- New daily files use schema `reservewatch.vault-reserves.daily/2`, which has a structured `license` object (SPDX id, deed, legal code, attribution, copyright, notice, terms), a top-level `copyright` and the compact no-reliance `note`. Files already on the volume (testnet/devnet `/1` files) are never rewritten. The hash chain links `/1` and `/2` files because it hashes file bytes. `verifyChain()` in `src/vaults/snapshots.ts` checks it.
- The no-reliance notice is at `/license#vaults-notice`, shown in mainnet mode. It is linked from `/vaults/method`, `/vaults/snapshots`, `/developers`, every vault API response (`notice`, `license`, `licenseUrl`) and every vault MCP result.
- `LICENSOR_NAME`: optional, unset at launch (see step 1a).
- **Smoke test after activation:** `curl -s https://thereservewatch.com/vaults/snapshots/<date>.json | jq .license.spdx` returns `"CC-BY-4.0"`, and `/license#vaults-notice` shows the notice.
