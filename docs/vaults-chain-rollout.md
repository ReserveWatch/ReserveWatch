# Vault reserves: chain rollout plan
Prepared Mon Nov 30, 2026 (ET). Planning only. Nothing beyond the XRPL adapter is built, and nobody was contacted.

## Principles (every chain)
- One common model (`src/vaults/parse.ts`): **vault** (pool of one asset), **broker** (the party that lends from it and posts first-loss cover), **loan** (only where the chain exposes loan objects), and **credit event** (impair, default, liquidation, or bad-debt write-off, each with a source transaction).
- Each chain is a `VaultsAdapter` (`src/vaults/adapter.ts`) with `read`, `loadCached`, `history`, `explorerTx`, and `explorerAccount`. Pages, per-asset totals, JSON, chips, and SEO are shared.
- URLs: `/vaults` is the XRPL default tab. Detail pages are `/vaults/<chain>/<vaultId>` and `/vaults/<chain>/broker/<id>`. `/vaults/<chain>` is the chain tab. JSON is `/api/vaults/<chain>/…`.
- A chain without an adapter returns "Not measured yet": `noindex`, no tables, no $0. Its tab is hidden unless `VAULTS_SHOW_PLANNED=1`. A chain goes into the sitemap only once its adapter publishes mainnet data.
- Same rules everywhere: facts only, no grades or safe/unsafe labels, never add unlike assets together, "Not measured" instead of 0, no custody or keys, and no borrower personal data.
- **XRPL launch is the priority.** No other chain's work starts until XRPL has been live on mainnet for at least 2 weeks.

## 1. XRPL (implemented; launches at amendment activation)
- **Sources:** public rippled/Clio JSON-RPC: `feature` (amendment status), `ledger` with expanded transactions (discovery on mainnet), `ledger_data` (full scan on test networks), `ledger_entry`, and `account_tx` (history and events).
- **Readable:** AssetsTotal/Available, LossUnrealized, AssetsMaximum, vault kind and phase dates, private flag; DebtTotal/Maximum, CoverAvailable, CoverRateMinimum/Liquidation, management fee; every Loan's principal, rate, due dates, grace, and Late/Impaired/Defaulted flags; LoanManage/LoanSet/LoanPay/LoanDelete events.
- **Effort:** done (Phase 1 PR). The mainnet switch is configuration only.
- **Timing:** no fixed date. On Dec 1, 2026 the validator votes were withdrawn and the Majorities list is empty. Switch only when a majority is detected on-ledger (`Majority.CloseTime` + 14 days, and only while that majority is held) and `feature` reports `enabled: true`.

## 2. Stellar (next: Blend pools, Alula pools, institutional repo where readable)
- **Sources:** Soroban RPC (`getLedgerEntries` for contract storage, `getEvents`), Horizon (classic assets, accounts, transactions), and the open-source Blend SDK (`@blend-capital/blend-sdk`), which already decodes pool, reserve, backstop, and auction state. Stellar Expert API as a cross-check.
- **Model mapping:** Blend pool reserve → vault (one per asset: supplied, borrowed, utilization). Blend backstop → broker-like first-loss (backstop deposits vs the pool's backstop threshold). Auctions → credit events (user liquidation, bad-debt auction, interest auction). Blend has no per-loan objects; positions are per-user, so `loans` stays empty and positions are shown only in aggregate, never by person.
- **Alula** (permissioned institutional pools): readable only if its contracts are public and documented. Needs a contract and schema review. **Ascend repo** (under a SIFMA MRA) is likely permissioned; read only what is on-chain and public.
- **Readable metrics:** per-reserve supply and borrow, utilization, backstop size vs threshold, pool status (active / on-ice / frozen), and auction events. Treat collateral and liquidation data as a "collateralized" variant, separate from XRPL's uncollateralized loans.
- **Effort:** about 2–3 weeks for Blend (adapter, decoding, tests, chain tab). Plus 1–2 weeks for Alula after the contract review. Repo is TBD (feasibility first).
- **Rough timing:** start only after XRPL has been live on mainnet for at least 2 weeks. That clock starts when the amendments are enabled, not from a withdrawn majority. Blend, Alula, and repo stay after that, and only if their contracts are readable.

## 3. Hedera (Kea, cSigma, Isle)
- **Sources:** the public Hedera mirror node REST API (`/api/v1/accounts`, `/tokens`, `/contracts/{id}/results`, `/contracts/{id}/results/logs`, `/contracts/call` for read-only view calls such as ERC-4626 `totalAssets`). HashScan for explorer links.
- **Model mapping:** platform vaults or pools → vault (total assets, available liquidity where exposed). Platform manager or first-loss tranche → broker where the contract exposes it. Default, write-down, and repayment events → credit events, but only where emitted on-chain. Many platforms keep loan terms off-chain, so those stay "Not measured".
- **Effort:** 1–2 weeks per platform, because each uses its own contracts. Volume is small (about $5–20M), so treat Hedera as a design-partner chain.
- **Rough timing:** **Q1 2027**, after Stellar Blend.

## 4. Plume and Canton (later, when feasible)
- **Plume:** an EVM RPC plus ERC-4626 vaults (Nest). `totalAssets`, `convertToAssets`, and deposit/withdraw events are easy to read. Private-credit loans and defaults are mostly off-chain, so the readable set is vault size and flows only. Effort is about 1 week. Timing: **Q2 2027** if Nest private-credit vaults grow.
- **Canton:** private by design. Data lives on each participant's validator and can be read only through a Ledger API connection granted by a participant. There is no public reading, so it is partner-only. It would need Josh's OK and a data agreement. Timing: **no earlier than H2 2027**, and only if a partner grants read access. Until then the tab stays "Not measured yet" and hidden.

## Summary timing
| Order | Chain | Status | Earliest public tab |
|---|---|---|---|
| 1 | XRPL | Implemented (Phase 1) | When `feature` reports `enabled: true` (no date while Majorities is empty) |
| 2 | Stellar (Blend → Alula → repo) | Planned | mid/late Jan 2027 (Blend) |
| 3 | Hedera (Kea, cSigma, Isle) | Planned | Q1 2027 |
| 4a | Plume | Watch | Q2 2027 if volume grows |
| 4b | Canton | Partner-only | H2 2027 at the earliest, only with partner access |

## SEO per chain (same approach as XRPL)
Each chain tab gets its own title, description, Dataset JSON-LD, and short Q&A, for example "Stellar lending pool reserves (Blend backstop, utilization)". It joins the sitemap and llms.txt only once it publishes mainnet data. Core commodity pages and titles are never changed.
