// Vault reserves methodology: version, changelog, neutrality covenants, corrections policy.
// Bump VAULTS_METHOD_VERSION and add a dated changelog row for any change to definitions or outputs.

export const VAULTS_METHOD_VERSION = 'lending-v1.0';
export const VAULTS_METHOD_PATH = '/vaults/method';

export const METHOD_CHANGELOG: { version: string; date: string; changes: string[] }[] = [
  {
    version: 'lending-v1.0',
    date: '2026-11-30',
    changes: [
      'First published version for XRPL Single Asset Vaults (XLS-65) and the Lending Protocol (XLS-66).',
      'Loan status words: Active, Late (in grace), Past grace, Impaired, Defaulted, Repaid.',
      'Payment calendar from NextPaymentDueDate, PaymentInterval, PaymentRemaining and GracePeriod.',
      'Settings change log from VaultCreate, VaultSet, LoanBrokerSet and cover transactions.',
      'Daily snapshots with a SHA-256 hash chain; a deterministic hash of the current reading.',
      'JSON loan fields aligned to the rwa.xyz loan schema (/api/vaults/v1/loans).',
    ],
  },
];

/** Neutrality covenants. Short, plain, and checkable. */
export const NEUTRALITY: { k: string; v: string }[] = [
  { k: 'No paid inclusion', v: 'No vault, broker, or issuer pays to be listed, ranked, featured, or described. Every Vault and LoanBroker entry the reader finds on the ledger is shown.' },
  { k: 'No backfill', v: 'Published daily snapshots are never rewritten. A missed day stays missing. Corrections are added as new, dated notes.' },
  { k: 'No takedowns', v: 'Readings are not removed or hidden on request. Ledger facts stay up as long as they are on the ledger.' },
  { k: 'No positions held', v: 'ReserveWatch and its operator hold no deposits, shares, cover, or loans in any vault or broker shown, and take no fees from them.' },
  { k: 'No grades', v: 'No scores, grades, ratings, or safe/unsafe labels. Status words are the ledger\u2019s own states.' },
  { k: 'Not verification', v: 'ReserveWatch reads the public ledger. It does not audit, verify, or attest to anyone\u2019s reserves, underwriting, or off-ledger agreements.' },
];

export const CORRECTIONS: string[] = [
  'If a reading is wrong because of a ReserveWatch error (parsing, rounding, a missed object), the live pages are fixed and a dated correction note is added to the changelog on this page, naming what changed and from which date.',
  'Daily snapshot files are not edited. A correction never changes a published file or its SHA-256; it is recorded as a new note that references the affected dates.',
  'If the ledger itself changes a value (for example a broker unimpairs a loan), that is a new reading, not a correction.',
  'Reports of an error can be sent through the contact page. Every report is checked against the ledger; no report removes a reading.',
];

export const QUALITY_GATE: string[] = [
  'A daily snapshot is published only from a complete reading (every Vault, LoanBroker and Loan entry read at one validated ledger).',
  'Fields that could not be read show "Not measured", never 0. An absent numeric field on a present ledger entry is a ledger zero, per the spec.',
  'Amounts in different assets are never added together. A USD-equivalent is shown only when every asset in the sum has a price source.',
  'Test-network readings are never shown as mainnet, are not indexed, and are not priced.',
];

/** rwa.xyz loan schema mapping, for the docs and the method page. */
export const RWA_MAPPING: [string, string][] = [
  ['id, onchain_address', 'Loan ledger entry ID (index)'],
  ['status', 'active = Active; late = Late (in grace), Past grace, or Impaired; defaulted = Defaulted (lsfLoanDefault); repaid = PaymentRemaining 0. Native word in xrpl_status'],
  ['term_type', 'CLOSED_TERM (XLS-66 loans have a fixed number of payments)'],
  ['created_date, term_start_date', 'StartDate'],
  ['term_end_date', 'NextPaymentDueDate + PaymentInterval × (PaymentRemaining − 1), open loans only'],
  ['base_asset', 'The vault asset (XRP, IOU code + issuer, or MPT ID)'],
  ['collateral_asset', 'null: loans carry no on-ledger collateral'],
  ['payment_interval_days', 'PaymentInterval ÷ 86,400'],
  ['num_of_payments_remaining', 'PaymentRemaining (rwa.xyz num_of_payments is the total; the ledger keeps the remaining count)'],
  ['interest_rate', 'InterestRate ÷ 100,000 (1/10 bps to a fraction)'],
  ['late_fee_rate', 'LateInterestRate ÷ 100,000'],
  ['outstanding_principal_token', 'PrincipalOutstanding'],
  ['periodic_payment_token', 'PeriodicPayment'],
  ['next_payment_due_date, grace_period_end_date', 'NextPaymentDueDate; NextPaymentDueDate + GracePeriod'],
  ['funding_*, initial_principal_amount, amortization_type, default_interest_rate, written_off_principal_token, *_dollar', 'null: not on the Loan entry, so not invented'],
];
