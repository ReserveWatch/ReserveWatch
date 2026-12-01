# Vault reserves JSON API and rwa.xyz field mapping (lending-v1.0)

All endpoints are free, read-only, `noindex`, and return 404 while `VAULTS_NETWORK` is unset. Every response carries `chain`, `network`, `testNetwork`, `methodology`, `readingSha256`, `ledgerIndex`, `updatedAt`, `complete`, and a `disclaimer`.

| Endpoint | Returns |
|---|---|
| `/api/vaults` | All Vault, LoanBroker and Loan readings plus recent credit events (native field names) |
| `/api/vaults/v1/loans` (`?broker=<id>`) | Loans in rwa.xyz-aligned field names (below) |
| `/api/vaults/v1/calendar` | Scheduled payments for the next 90 days: `buckets` (per bucket and asset, never summed across assets) and per-payment `payments` |
| `/api/vaults/xrpl/<vaultId>` | One vault, its brokers and loans (native and `loansRwa`) |
| `/api/vaults/xrpl/broker/<brokerId>` | One broker, its loans (native and `loansRwa`), and events |
| `/vaults/snapshots/YYYY-MM-DD.json` | The daily canonical snapshot (exact bytes the SHA-256 covers; header `X-Content-SHA256`) |

## Loan fields aligned to the rwa.xyz loan schema

Reference: https://docs.rwa.xyz/schemas/loans (read Nov 30, 2026). Fields XLS-66 does not carry are `null`, never 0. `xrpl_*` fields keep native ledger detail (`xrpl_status`, `xrpl_loan_broker_id`, `xrpl_borrower`, `xrpl_total_value_outstanding_token`, `xrpl_late_payment_fee_token`, `xrpl_last_tx`, `xrpl_last_ledger`).

| rwa.xyz field | From the XRPL Loan entry |
|---|---|
| `id, onchain_address` | Loan ledger entry ID (index) |
| `status` | active = Active; late = Late (in grace), Past grace, or Impaired; defaulted = Defaulted (lsfLoanDefault); repaid = PaymentRemaining 0. Native word in xrpl_status |
| `term_type` | CLOSED_TERM (XLS-66 loans have a fixed number of payments) |
| `created_date, term_start_date` | StartDate |
| `term_end_date` | NextPaymentDueDate + PaymentInterval × (PaymentRemaining − 1), open loans only |
| `base_asset` | The vault asset (XRP, IOU code + issuer, or MPT ID) |
| `collateral_asset` | null: loans carry no on-ledger collateral |
| `payment_interval_days` | PaymentInterval ÷ 86,400 |
| `num_of_payments_remaining` | PaymentRemaining (rwa.xyz num_of_payments is the total; the ledger keeps the remaining count) |
| `interest_rate` | InterestRate ÷ 100,000 (1/10 bps to a fraction) |
| `late_fee_rate` | LateInterestRate ÷ 100,000 |
| `outstanding_principal_token` | PrincipalOutstanding |
| `periodic_payment_token` | PeriodicPayment |
| `next_payment_due_date, grace_period_end_date` | NextPaymentDueDate; NextPaymentDueDate + GracePeriod |
| `funding_*, initial_principal_amount, amortization_type, default_interest_rate, written_off_principal_token, *_dollar` | null: not on the Loan entry, so not invented |

Not used: `token_id`, `asset_id`, `base_asset_id`, `collateral_asset_id`, `issuer`, `_updated_at` (use the response `updatedAt`), and all `*_dollar` fields (no USD figures in loan records).

## Daily snapshots

Canonical JSON (keys sorted at every level, entries sorted by ID), schema `reservewatch.vault-reserves.daily/1`, one file per UTC day from a complete reading, `prevSha256` chains each file to the previous one. Stored on the existing Fly data volume (`DATA_DIR/vaults-daily-<network>/`), newest 120 files kept, hashes of removed files stay in `index.json`. Never written to `src/content/snapshots.ts`. Not yet anchored to an outside timestamp service (Phase 2).

## Policies (also on /vaults/method)

- **No paid inclusion.** No vault, broker, or issuer pays to be listed, ranked, featured, or described. Every Vault and LoanBroker entry the reader finds on the ledger is shown.
- **No backfill.** Published daily snapshots are never rewritten. A missed day stays missing. Corrections are added as new, dated notes.
- **No takedowns.** Readings are not removed or hidden on request. Ledger facts stay up as long as they are on the ledger.
- **No positions held.** ReserveWatch and its operator hold no deposits, shares, cover, or loans in any vault or broker shown, and take no fees from them.
- **No grades.** No scores, grades, ratings, or safe/unsafe labels. Status words are the ledger’s own states.
- **Not verification.** ReserveWatch reads the public ledger. It does not audit, verify, or attest to anyone’s reserves, underwriting, or off-ledger agreements.

**Quality gate**
- A daily snapshot is published only from a complete reading (every Vault, LoanBroker and Loan entry read at one validated ledger).
- Fields that could not be read show "Not measured", never 0. An absent numeric field on a present ledger entry is a ledger zero, per the spec.
- Amounts in different assets are never added together. A USD-equivalent is shown only when every asset in the sum has a price source.
- Test-network readings are never shown as mainnet, are not indexed, and are not priced.

**Corrections**
- If a reading is wrong because of a ReserveWatch error (parsing, rounding, a missed object), the live pages are fixed and a dated correction note is added to the changelog on this page, naming what changed and from which date.
- Daily snapshot files are not edited. A correction never changes a published file or its SHA-256; it is recorded as a new note that references the affected dates.
- If the ledger itself changes a value (for example a broker unimpairs a loan), that is a new reading, not a correction.
- Reports of an error can be sent through the contact page. Every report is checked against the ledger; no report removes a reading.

## Changelog
- **lending-v1.0** (2026-11-30)
  - First published version for XRPL Single Asset Vaults (XLS-65) and the Lending Protocol (XLS-66).
  - Loan status words: Active, Late (in grace), Past grace, Impaired, Defaulted, Repaid.
  - Payment calendar from NextPaymentDueDate, PaymentInterval, PaymentRemaining and GracePeriod.
  - Settings change log from VaultCreate, VaultSet, LoanBrokerSet and cover transactions.
  - Daily snapshots with a SHA-256 hash chain; a deterministic hash of the current reading.
  - JSON loan fields aligned to the rwa.xyz loan schema (/api/vaults/v1/loans).

## Vault object fields (already returned; documented here)

These fields are on each item in `vaults` (`/api/vaults`) and on `vault` (`/api/vaults/xrpl/{vaultId}`). They were already in the JSON; this documents them. No existing field was renamed or removed.

| Field | Meaning |
|---|---|
| `kind` | `open-ended` or `closed-ended` (VaultKind) |
| `phase` | `No phase`, `Subscription`, `Investment`, or `Redemption`. Closed-ended phase from SubscriptionDate and RedemptionDate (XLS-65.4.4). Open-ended vaults are `No phase`. |
| `subscriptionDate`, `redemptionDate` | ISO times on closed-ended vaults; null on open-ended vaults |
| `private` | `true` when deposits are gated by a permissioned domain (XLS-80) |

## Snapshot signatures (additive)

Daily snapshot files may also be published with a detached Ed25519 signature at the same URL with `.sig` appended, over the exact file bytes. The SHA-256 hash chain is unchanged. When a signature exists, `/api/vaults/v1/snapshots` includes an additive `signatureUrl` on that entry. Commodity weekly snapshots have the same pattern at `/snapshots/YYYY-MM-DD.json` and `/snapshots/YYYY-MM-DD.json.sig`. The public key is at `/.well-known/reservewatch-snapshot-key`.

