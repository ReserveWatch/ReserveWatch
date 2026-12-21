// UI copy for the localized pages. English pages keep their existing sentences.
// Token names, tickers, issuer names, ledger names, addresses, and raw figures stay as data.
import type { Locale } from './locales.js';

export interface Ui {
  market: string;
  controls: string;
  identity: string;
  readings: string;
  noneRead: string;
  notMeasured: string;
  toneMeasured: string;
  toneFeature: string;
  toneGap: string;
  toneCaution: string;
  toneCritical: string;
  chipPool: string;
  chipThinPool: string;
  chipNoPool: string;
  chipNearSpot: string;
  chipOffSpot: string;
  chipLargeGap: string;
  chipPegNotMeasurable: string;
  chipNoLedgerPrice: string;
  chipNoSpot: string;
  chipClawback: string;
  chipRestricted: string;
  chipConcentrated: string;
  chipConcentratedHolding: string;
  chipCanFreeze: string;
  chipNoFreeze: string;
  chipFrozenDust: string;
  chipGlobalFreeze: string;
  chipDiscontinued: string;
  chipRepresented: string;
  chipNoSupply: string;
  chipIdentityOk: string;
  chipIdentityConflict: string;
  chipIdentityUnconfirmed: string;
  chipNoDomain: string;
  chipIssuerMissing: string;
  andWord: string;
  nominalStables: string;
  meterPool: string;
  meterQuote: string;
  meterPegPool: string;
  meterPegQuote: string;
  largestHolder: string;
  legacyMissing: string;
  legacyMark: string;
  detailLiquidityNone: string;
  detailLiquidityThin: string;
  detailLiquidityMeasured: string;
  detailPriceNotMeasured: string;
  detailPegCritical: string;
  detailPegWarn: string;
  detailPegNear: string;
  detailPegNotMeasurable: string;
  detailPegNoPrice: string;
  detailClawback: string;
  detailRequireAuth: string;
  detailConcentration: string;
  detailCanFreeze: string;
  detailGlobalFreeze: string;
  detailDiscontinued: string;
  detailRepresented: string;
  detailNoSupply: string;
  detailNoFreeze: string;
  detailFrozen: string;
  detailTransferFee: string;
  detailIdentityOk: string;
  detailIdentityConflict: string;
  detailIdentityUnconfirmed: string;
  detailNoDomain: string;
  detailIssuerMissing: string;
  detailGeneric: string;
  searchTokens: string;
  oneTokenInTotal: string;
  tokensInTotal: string;
  holdersUnavailable: string;
  stellarZero: string;
  stellarPregenerated: string;
  ethSupplySeparate: string;
  notVaultCheck: string;
  notAdvice: string;
  noTokensYet: string;
  legendMeasured: string;
  legendMeasuredNote: string;
  legendFeature: string;
  legendFeatureNote: string;
  legendGap: string;
  legendGapNote: string;
  legendCritical: string;
  legendCriticalNote: string;
  labelsSummary: string;
  labelMeasured: string;
  labelFeature: string;
  labelGap: string;
  labelCaution: string;
  labelNominal: string;
  labelChainBoundary: string;
  labelStellarBoundary: string;
  labelEthBoundary: string;
  updated: string;
  refreshFailed: string;
  snapshotError: string;
  loadingSnapshot: string;
  commodities: string;
  allClasses: string;
  gold: string;
  marketActivity: string;
  volumeNotMeasured: string;
  measuredZero: string;
  rolling7: string;
  howVolume: string;
  asOf: string;
  latestNews: string;
  allNews: string;
  newsForLedger: string;
  noNewsYet: string;
  todayLine: string;
  citeAs: string;
  vaultTitle: string;
  vaultInactive: string;
  vaultCounts: string;
  vaultBlurb: string;
  publicAttestation: string;
  livePor: string;
  yesDated: string;
  noneFound: string;
  yes: string;
  no: string;
  trustLineLocking: string;
  enabled: string;
  notEnabled: string;
  notRead: string;
  notPublished: string;
  overdue: string;
  withinCadence: string;
  datedNoCadence: string;
  volumeLine: string;
  volumeChangeUnknown: string;
  volumeUpFromNone: string;
  volumeFlat: string;
  volumeUp: string;
  volumeDown: string;
  trades: string;
  thToken: string;
  thLedger: string;
  thIssuer: string;
  thReserveDate: string;
  thReportSigned: string;
  thEngagement: string;
  thFirm: string;
  thCadenceDays: string;
  thNextReport: string;
  thStatus: string;
  thCoverage: string;
  thLivePor: string;
  thSource: string;
  thField: string;
  thCadence: string;
  thReportDate: string;
  thFreshness: string;
  thBars: string;
  thChains: string;
  thSha: string;
  lookup: string;
  reportPage: string;
  tableNote: string;
  correctionsLog: string;
  datesComputed: string;
  navPrimary: string;
  menu: string;
  more: string;
  navApi: string;
  readingAsOf: string;
  latestSnapshot: string;
  refreshPage: string;
  breadcrumb: string;
  homeCrumb: string;
  methodology: string;
  snapshots: string;
  news: string;
  faq: string;
  about: string;
  independence: string;
  weeklySnapshots: string;
  reports: string;
  state: string;
  briefs: string;
  learn: string;
  alerts: string;
  disclaimer: string;
  dataLicense: string;
  terms: string;
  privacy: string;
  contact: string;
  apiMcp: string;
  onGlama: string;
  independent: string;
  notAffiliated: string;
  logoAlt: string;
  reportsHeading: string;
  reportsIntro: string;
  mcpHeading: string;
  mcpKeyless: string;
  supplyUnit: string;
  bridged: string;
  issuerReportDisclaimer: string;
  tabAll: string;
  ledgerAria: string;
  escrowHeading: string;
  escrowIntro: string;
  thIssuerAccount: string;
  thRole: string;
  thNote: string;
  thOpenClaimable: string;
  claimableHeading: string;
  claimableIntro: string;
  metalGold: string;
  metalSilver: string;
  metalPlatinum: string;
  metalPalladium: string;
  ounce: string;
  statusOk: string;
  statusWarn: string;
  statusCritical: string;
  trackedTokenNote: string;
  referenceAssetNote: string;
  claimableAmount: string;
  clawOn: string;
  clawOff: string;
  methodTitle: string;
  methodDesc: string;
  methodH1: string;
  methodLead: string;
  faqTitle: string;
  faqDesc: string;
  faqH1: string;
  faqLead: string;
  aboutTitle: string;
  aboutDesc: string;
  aboutH1: string;
  aboutLead: string;
  devTitle: string;
  devDesc: string;
  devH1: string;
  devLead: string;
  reportsTitle: string;
  reportsDesc: string;
  reportsH1: string;
  reportsLead: string;
  newsTitle: string;
  newsDesc: string;
  newsH1: string;
  newsArchiveTitle: string;
  newsArchiveH1: string;
  newsLine: string;
  newsWhy: string;
  newsSource: string;
  newsPrev: string;
  newsNext: string;
  newsSee: string;
  vaultPageTitle: string;
  vaultPageDesc: string;
  vaultPageH1: string;
  vaultPageLead: string;
  /**
   * Document title template. {code} and {ledger} stay as published (ticker and ledger name).
   * Spanish, Japanese, and Korean each add their own short commodity-reserve phrase so those
   * titles are not copies of one another. English token pages do not use this string.
   */
  tokenTitle: string;
  tokenDesc: string;
  tokenAnswer: string;
  legalGoverns: string;
  figNoPool: string;
  figTvl: string;
  figVia: string;
  figNominal: string;
  figNoPrice: string;
  figPegRaw: string;
  figPegOk: string;
  figUnderGate: string;
  figNoSpot: string;
  figNotRead: string;
  volDown: string;
  volFlatShort: string;
  volUpFromZero: string;
  volChangeUnknownShort: string;
  volUnknown: string;
  volNoUsd: string;
  volLeftOut: string;
  volMethod: string;
  volHistory: string;
  endpoints: string;
  noteSep41: string;
  noteClaimableZero: string;
  noteClaimableUnread: string;
  noteClaimableCap: string;
  noteClaimableCount: string;
  projectUnverifiedMeld: string;
  representedSuffix: string;
  discontinuedSuffix: string;
  unverifiedGoldName: string;
  pillUnverified: string;
  pillUnconfirmed: string;
  newsEmail: string;
  newsButton: string;
  newsHelp: string;
}

const en: Ui = {
  market: 'Market',
  controls: 'Controls',
  identity: 'Identity',
  readings: 'Readings',
  noneRead: 'None read',
  notMeasured: 'Not measured',
  toneMeasured: 'Measured',
  toneFeature: 'Feature',
  toneGap: 'Gap',
  toneCaution: 'Caution',
  toneCritical: 'Critical',
  chipPool: '{amount} pool',
  chipThinPool: 'Thin pool {amount}',
  chipNoPool: 'No pool',
  chipNearSpot: 'Near spot',
  chipOffSpot: 'Off spot',
  chipLargeGap: 'Large peg gap',
  chipPegNotMeasurable: 'Peg not measurable',
  chipNoLedgerPrice: 'No on-ledger price',
  chipNoSpot: 'No spot reference',
  chipClawback: 'Clawback',
  chipRestricted: 'Restricted access',
  chipConcentrated: 'Concentrated {pct}',
  chipConcentratedHolding: 'Concentrated holding',
  chipCanFreeze: 'Can freeze',
  chipNoFreeze: 'NoFreeze set',
  chipFrozenDust: 'Frozen lines, ~0%',
  chipGlobalFreeze: 'Global Freeze',
  chipDiscontinued: 'Discontinued',
  chipRepresented: 'Represented asset',
  chipNoSupply: 'No circulating supply',
  chipIdentityOk: 'Identity confirmed',
  chipIdentityConflict: 'Records conflict',
  chipIdentityUnconfirmed: 'Link not confirmed',
  chipNoDomain: 'No domain claim',
  chipIssuerMissing: 'Issuer not found',
  andWord: 'and',
  nominalStables: '{names} at a nominal $1',
  meterPool: '{amount} pool. The bar fills at the {gate} depth gate used before a peg is graded.',
  meterQuote: '{amount} quoted liquidity. The bar fills at the {gate} gate used before a price is graded. This is not an AMM pool.',
  meterPegPool: 'Reliable peg {dev} versus spot. The scale is ±{half} percentage points. Inside 3 points is near spot. Not a safety rating.',
  meterPegQuote: 'Quoted price {dev} versus spot, from a market deep enough to grade. The scale is ±{half} percentage points. Inside 3 points is near spot. A trading price only. Not a safety rating.',
  largestHolder: 'Largest holder is {pct} of non-treasury supply.',
  legacyMissing: 'Legacy overall not available on this ledger',
  legacyMark: 'Legacy {status}',
  detailLiquidityNone: 'No AMM pool against XRP, RLUSD, or USDV. Missing depth is not a broken peg.',
  detailLiquidityThin: 'AMM depth is about {amount}, under the {gate} gate used before a peg is graded. A thin pool is not a broken peg.',
  detailLiquidityMeasured: 'AMM pools hold at least {gate}. Depth is not proof of backing.',
  detailPriceNotMeasured: 'There is no public spot reference for this commodity, so no peg is invented.',
  detailPegCritical: 'A reliable reading is {half}% or more from spot. This is a measured trading-price gap, not a statement about a vault.',
  detailPegWarn: 'A reliable reading is away from spot by at least the warn band and under {half}%. This is a trading price only.',
  detailPegNear: 'The on-ledger price is within the near-spot band. This is a trading price, not proof of backing, and not a safety rating.',
  detailPegNotMeasurable: 'The peg cannot be measured from this reading. A missing peg is not a broken peg.',
  detailPegNoPrice: 'No AMM pool and no usable two-sided book, so the peg cannot be read. Absence of a price is not a peg break.',
  detailClawback: 'The issuer can pull tokens back from holders. This label does not say a clawback has happened.',
  detailRequireAuth: 'The issuer must approve each trust line before it can hold tokens. This describes access rules.',
  detailConcentration: 'The largest holder outside treasury and pools has {pct} of non-treasury supply. This is a structure fact, not an active freeze.',
  detailCanFreeze: 'The issuer can still freeze a trust line. That is a power, not an event that has happened.',
  detailGlobalFreeze: 'Global Freeze is on. The token cannot move between holders.',
  detailDiscontinued: 'The issuer has publicly said this token is discontinued and not redeemable.',
  detailRepresented: 'This is a record-keeping token held on the issuer platform, not a public float.',
  detailNoSupply: 'Circulating supply in this reading is zero or was not available.',
  detailNoFreeze: 'NoFreeze is set, so the issuer cannot freeze trust lines.',
  detailFrozen: 'Some trust lines are individually frozen. This is the ledger flag, not a prediction.',
  detailTransferFee: 'A transfer fee is charged when the token moves. Shown as a cost, not by itself an adverse event.',
  detailIdentityOk: 'The issuer account is listed in its own domain file.',
  detailIdentityConflict: 'Issuer records disagree with the account. This is a conflict in public records, not a finding about a vault.',
  detailIdentityUnconfirmed: 'A public link to the issuer account was not confirmed.',
  detailNoDomain: 'The account publishes no domain claim.',
  detailIssuerMissing: 'The issuer account was not found in this reading.',
  detailGeneric: 'This line is the public reading named on the chip. It is not a vault check.',
  searchTokens: 'Search tokens',
  oneTokenInTotal: '{n} token in the total',
  tokensInTotal: '{n} tokens in the total',
  holdersUnavailable: '{n} with holders not available.',
  stellarZero: ' A token with 0 issued on Stellar stays listed and is left out of this total.',
  stellarPregenerated: ' A token whose Horizon supply includes issuer-stated pregenerated balances stays listed and is left out of this ounce total. This reading does not split those balances.',
  ethSupplySeparate: ' Ethereum supply is on its own cards and is not included in this ounce line.',
  notVaultCheck: 'Not a vault check.',
  notAdvice: 'Informational only, not investment advice.',
  noTokensYet: 'No tokens in this reading yet.',
  legendMeasured: 'Measured',
  legendMeasuredNote: 'a reading, not a safety rating',
  legendFeature: 'Feature',
  legendFeatureNote: 'an issuer power',
  legendGap: 'Gap',
  legendGapNote: 'not confirmed, or not measurable',
  legendCritical: 'Critical',
  legendCriticalNote: 'an active problem, always on the card',
  labelsSummary: 'What the labels mean',
  labelMeasured: 'Measured means the reading could be taken: pool depth at or above about {gate}, a reliable price within {warn}% of spot, or an issuer listed in its own xrp-ledger.toml. It is not proof of backing.',
  labelFeature: 'Feature means clawback, restricted access, a concentrated holder, or the ability to freeze a line. It says what holders are exposed to. It is not an adverse event, and it is not risk-free.',
  labelGap: 'Gap means the data is missing. No pool is not a broken peg. An unconfirmed issuer link is not a fraud finding.',
  labelCaution: 'Caution and Critical are only for an active problem or conflicting records: Global Freeze, a discontinued token, a reliable peg at least {warn}% from spot, supply that is actually frozen, or issuer records that disagree with the account. Those lines stay on the card. They are not accusations.',
  labelNominal: 'RLUSD and USDV are valued at a nominal $1. That is the issuer-stated peg, not a reserve check. USDV is not graded as a commodity.',
  labelChainBoundary: 'On Solana, xrp-ledger.toml, AMM pools, order books, and the legacy overall are not available on this ledger. That is the ledger boundary. It is not a failed check.',
  labelStellarBoundary: 'On Stellar, xrp-ledger.toml and the legacy overall are not available. Classic AMM pool reserves and order-book depth are read from Horizon for a classic asset. A SEP-41 contract is not in those classic reads, so that line says Not measured. A missing read is not zero. That is the ledger boundary. It is not a failed check.',
  labelEthBoundary: 'On Solana, xrp-ledger.toml, AMM pools, order books, and the legacy overall are not available. On Stellar, classic AMM pool reserves and order-book depth are read from Horizon. A SEP-41 contract says Not measured for those classic reads. On Ethereum, AMM and DEX liquidity, peg vs spot, holders, trust lines, and 7-day volume are Not measured. That is the ledger boundary. It is not a failed check and it is not zero.',
  updated: 'Updated',
  refreshFailed: 'refresh failed',
  snapshotError: 'Snapshot error',
  loadingSnapshot: 'Loading first snapshot from XRPL… refresh in a few seconds.',
  commodities: 'Commodities',
  allClasses: 'All classes',
  gold: 'Gold',
  marketActivity: 'Market activity',
  volumeNotMeasured: '7-day volume not measured.',
  measuredZero: 'Measured zero',
  rolling7: 'rolling 7-day volume',
  howVolume: 'How volume is measured',
  asOf: 'As of',
  latestNews: 'Latest news',
  allNews: 'All news',
  newsForLedger: 'News for this ledger',
  noNewsYet: 'No items for this ledger yet.',
  todayLine: 'Today: {classes}. Other classes are explained under Commodities until a public issuer can be confirmed.',
  citeAs: 'Cite as',
  vaultTitle: 'Vault reserves',
  vaultInactive: 'Not yet active on mainnet',
  vaultCounts: '{vaults} XRPL lending vaults · {brokers} brokers · {loans} loans',
  vaultBlurb: 'Assets in vault vs lent out, first-loss cover, impaired loans.',
  publicAttestation: 'Public attestation',
  livePor: 'Live PoR',
  yesDated: 'Yes (dated)',
  noneFound: 'None found',
  yes: 'Yes',
  no: 'No',
  trustLineLocking: 'Trust line locking (XLS-85)',
  enabled: 'Enabled',
  notEnabled: 'Not enabled',
  notRead: 'Not read this run',
  notPublished: 'Not published / none found',
  overdue: "Overdue per issuer's stated cadence",
  withinCadence: "Within issuer's stated cadence",
  datedNoCadence: 'Dated report on file; issuer states no cadence',
  volumeLine: '7-day volume {amount}',
  volumeChangeUnknown: 'change vs the prior 7 days not measured',
  volumeUpFromNone: 'up from no measured trades in the prior 7 days',
  volumeFlat: 'about the same as the prior 7 days',
  volumeUp: 'up {pct}% vs the prior 7 days',
  volumeDown: 'down {pct}% vs the prior 7 days',
  trades: '{n} trades',
  thToken: 'Token',
  thLedger: 'Ledger',
  thIssuer: 'Issuer',
  thReserveDate: 'Reserve date (as of)',
  thReportSigned: 'Report signed',
  thEngagement: 'Engagement, as stated',
  thFirm: 'Independent firm',
  thCadenceDays: 'Stated cadence, days',
  thNextReport: 'Next report expected by',
  thStatus: 'Status',
  thCoverage: "Report covers today's supply (this network)",
  thLivePor: 'Live PoR feed',
  thSource: 'Source PDF and SHA-256',
  thField: 'Field',
  thCadence: 'Stated cadence',
  thReportDate: 'Report or letter date',
  thFreshness: 'Freshness (as of this page)',
  thBars: 'Bar or allocation lookup',
  thChains: 'Chains on file',
  thSha: 'Source PDF SHA-256',
  lookup: 'Issuer lookup',
  reportPage: 'Report page',
  tableNote: 'Table as of {asOf}. Coverage is per network and is never added across chains. It is "Not measured" when the report gives no count for that network or the supply was not read.',
  correctionsLog: 'Corrections log',
  datesComputed: 'Reserve date is the date the report measures. Report signed is the date the firm signed it. They are separate. A missing date stays "Not published / none found". Coverage is per network and is never added across chains.',
  navPrimary: 'Primary',
  menu: 'Menu',
  more: 'More',
  navApi: 'API',
  readingAsOf: 'Reading as of',
  latestSnapshot: 'Latest weekly snapshot',
  refreshPage: 'Refresh',
  breadcrumb: 'Breadcrumb',
  homeCrumb: 'Home',
  methodology: 'Methodology',
  snapshots: 'Snapshots',
  news: 'News',
  faq: 'FAQ',
  about: 'About',
  independence: 'Independence',
  weeklySnapshots: 'Weekly snapshots',
  reports: 'Reports',
  state: 'State',
  briefs: 'Briefs',
  learn: 'Learn',
  alerts: 'Alerts',
  disclaimer: 'Disclaimer',
  dataLicense: 'Data license',
  terms: 'Terms of use',
  privacy: 'Privacy',
  contact: 'Contact',
  apiMcp: 'API and MCP',
  onGlama: 'ReserveWatch on Glama',
  independent: 'Independent',
  notAffiliated: 'not affiliated with Ripple, the XRPL Foundation, or any token issuer listed.',
  logoAlt: 'ReserveWatch: On-chain reserve health for tokenized assets',
  reportsHeading: 'State of tokenized commodity reserves',
  reportsIntro: 'Dated monthly tables. A missing figure stays Not measured and is not stored as zero. This is not vault data.',
  mcpHeading: 'MCP server for AI agents',
  mcpKeyless: 'No key, no login. Every tool is read only.',
  supplyUnit: 'circulating',
  bridged: 'bridged',
  issuerReportDisclaimer: "Issuer's published report; ReserveWatch has not audited any vault.",
  tabAll: 'All',
  ledgerAria: 'Ledger',
  escrowHeading: 'XRPL TokenEscrow (allowTrustLineLocking)',
  escrowIntro: 'Each row is the issuer account flag allowTrustLineLocking (XLS-85). Enabled means the account flag is set. Not enabled means the flag was read and is off. RLUSD is a reference settlement asset, not a commodity token.',
  thIssuerAccount: 'Issuer account',
  thRole: 'Role',
  thNote: 'Note',
  thOpenClaimable: 'Open claimable balances',
  claimableHeading: 'Claimable balances (Stellar)',
  claimableIntro: "Claimable balances are Stellar's built-in way to lock tokens for a named recipient, optionally with time conditions.",
  metalGold: 'Gold',
  metalSilver: 'Silver',
  metalPlatinum: 'Platinum',
  metalPalladium: 'Palladium',
  ounce: 'oz',
  statusOk: 'OK',
  statusWarn: 'WARN',
  statusCritical: 'CRITICAL',
  trackedTokenNote: 'Tracked XRPL commodity token.',
  referenceAssetNote: 'Reference settlement asset (not a commodity token).',
  claimableAmount: '{count} open · {amount} {code} held',
  clawOn: 'Issuer flag auth_clawback_enabled was enabled in this reading.',
  clawOff: 'Issuer flag auth_clawback_enabled was not enabled in this reading.',
  methodTitle: 'How readings are labeled · ReserveWatch',
  methodDesc: 'How measured facts, issuer controls, and missing data differ from active problems. Not a rating or proof of reserves.',
  methodH1: 'How readings are labeled',
  methodLead: 'ReserveWatch separates measured facts, issuer features, and missing data from active problems. The legacy OK, WARN, or CRITICAL overall is the worst raw check. It is not a buy or sell rating and not proof of reserves.',
  faqTitle: 'FAQ · ReserveWatch',
  faqDesc: 'Plain answers about ReserveWatch readings. Not investment advice and not a vault check.',
  faqH1: 'Frequently asked questions',
  faqLead: 'These answers use the same readings as the English page. They are not investment advice and not a vault check.',
  aboutTitle: 'About ReserveWatch · ReserveWatch',
  aboutDesc: 'What ReserveWatch reads on public ledgers, and what it does not do. Not advice.',
  aboutH1: 'About ReserveWatch',
  aboutLead: 'ReserveWatch reads public ledger data for tokenized commodities. It does not audit a vault and it does not give investment advice.',
  devTitle: 'Commodity token API and MCP · ReserveWatch',
  devDesc: 'Free keyless JSON API and MCP for commodity tokens on XRPL, Solana, Stellar, and Ethereum. Supplies stay per ledger and are never added together.',
  devH1: 'API and MCP',
  devLead: 'The JSON API and the MCP server are free and keyless. Every tool is read only. A missing figure stays not measured.',
  reportsTitle: 'Commodity reserve reports · ReserveWatch',
  reportsDesc: 'Dated tables of tokenized commodity reserves. Supply is per ledger and is not added across ledgers. Not a vault check.',
  reportsH1: 'State of tokenized commodity reserves',
  reportsLead: 'Each report lists supply per ledger. Figures are not added across ledgers. A missing figure stays not measured, not zero.',
  newsTitle: 'Tokenized commodities news · ReserveWatch',
  newsDesc: 'Short summaries of tokenized-commodity news, written by ReserveWatch. Source headlines stay as published.',
  newsH1: 'Tokenized commodities news',
  newsArchiveTitle: 'Tokenized commodities news archive · ReserveWatch',
  newsArchiveH1: 'News archive',
  newsLine: 'Short summaries of tokenized-commodity news, written by ReserveWatch. Every item links to its source.',
  newsWhy: 'Why it matters',
  newsSource: 'Source',
  newsPrev: 'Previous day',
  newsNext: 'Next day',
  newsSee: 'See',
  vaultPageTitle: 'XRPL vault reserves · ReserveWatch',
  vaultPageDesc: 'Public XRPL lending-vault readings. Loans carry no on-ledger collateral. Not a vault check and not advice.',
  vaultPageH1: 'Vault reserves',
  vaultPageLead: 'These are public ledger readings of XRPL lending vaults. Loans carry no on-ledger collateral. ReserveWatch has not audited any vault.',
  tokenTitle: '{code} · {ledger} · ReserveWatch',
  tokenDesc: '{code} on {ledger}: public supply and issuer controls. Not a vault check.',
  tokenAnswer: 'As of {day}, {name} shows {supply} {code} in this public reading. The legacy word {status} is the worst raw check, not a buy or sell rating.',
  legalGoverns: 'The English text of the disclaimer, terms, privacy notice, data license, contact page, and independence page is the version that governs.',
  figNoPool: 'No AMM pool.',
  figTvl: 'AMM TVL about {amount}{via}.',
  figVia: ' via {quotes}',
  figNominal: '{names} valued at a nominal $1 (the issuer-stated peg, not verified here).',
  figNoPrice: 'No on-ledger price, so the peg was not read.',
  figPegRaw: 'Peg not measurable; raw reading {pct} vs spot is not graded.',
  figPegOk: 'Reliable peg {pct} vs spot.',
  figUnderGate: 'Pool TVL is under {gate}, so the peg was not graded.',
  figNoSpot: 'Price vs spot is not measured for this commodity.',
  figNotRead: 'Market data was not read this run.',
  volDown: 'Down {pct} vs the prior 7 days',
  volFlatShort: 'About the same as the prior 7 days',
  volUpFromZero: 'Up from no measured trades in the prior 7 days',
  volChangeUnknownShort: 'Change vs the prior 7 days not measured',
  volUnknown: '{n} not measured',
  volNoUsd: '{n} traded with no USD price',
  volLeftOut: '{n} left out of the comparison',
  volMethod: '7-day volume counts XRPL DEX fills and AMM swaps against XRP, RLUSD, and USDV.',
  volHistory: 'Weekly snapshots saved before this volume reading do not include it.',
  endpoints: 'Endpoints',
  noteSep41: 'This token is a SEP-41 contract, not a classic asset. Horizon claimable balances were not queried.',
  noteClaimableZero: 'Measured zero. Horizon returned no open claimable balances.',
  noteClaimableUnread: 'Claimable balances were not read, so the total is not measured.',
  noteClaimableCap: 'The page cap was reached before the list ended, so the total is not measured.',
  noteClaimableCount: '{count} open claimable balances.',
  projectUnverifiedMeld: 'Unverified issuer — not on Meld Gold\'s published token list',
  representedSuffix: '— represented asset',
  discontinuedSuffix: '— DISCONTINUED',
  unverifiedGoldName: 'Unverified "GOLD" (issuer rMELD…)',
  pillUnverified: 'Unverified listing',
  pillUnconfirmed: 'Issuer link unconfirmed',
  newsEmail: 'Email',
  newsButton: 'Get the Friday email',
  newsHelp: 'Weekly and free. A confirmation email will be sent, and you are subscribed only after you confirm. Unsubscribe anytime. Not investment advice.',
};

const es: Ui = {
  ...en,
  market: 'Mercado',
  controls: 'Controles',
  identity: 'Identidad',
  readings: 'Lecturas',
  noneRead: 'Nada leído',
  notMeasured: 'No medido',
  toneMeasured: 'Medido',
  toneFeature: 'Función',
  toneGap: 'Dato ausente',
  toneCaution: 'Precaución',
  toneCritical: 'Crítico',
  chipPool: 'Pool {amount}',
  chipThinPool: 'Pool delgado {amount}',
  chipNoPool: 'Sin pool',
  chipNearSpot: 'Cerca del spot',
  chipOffSpot: 'Fuera del spot',
  chipLargeGap: 'Brecha de precio amplia',
  chipPegNotMeasurable: 'Paridad no medible',
  chipNoLedgerPrice: 'Sin precio en el libro',
  chipNoSpot: 'Sin referencia spot',
  chipClawback: 'Clawback',
  chipRestricted: 'Acceso restringido',
  chipConcentrated: 'Concentrado {pct}',
  chipConcentratedHolding: 'Tenencia concentrada',
  chipCanFreeze: 'Puede congelar',
  chipNoFreeze: 'NoFreeze activo',
  chipFrozenDust: 'Líneas congeladas, ~0%',
  chipGlobalFreeze: 'Global Freeze',
  chipDiscontinued: 'Descontinuado',
  chipRepresented: 'Activo representado',
  chipNoSupply: 'Sin suministro en circulación',
  chipIdentityOk: 'Identidad confirmada en el archivo',
  chipIdentityConflict: 'Los registros no coinciden',
  chipIdentityUnconfirmed: 'Enlace no confirmado',
  chipNoDomain: 'Sin dominio publicado',
  chipIssuerMissing: 'Emisor no encontrado',
  andWord: 'y',
  nominalStables: '{names} a un valor nominal de 1 USD',
  meterPool: 'Pool de {amount}. La barra se llena en el umbral de profundidad de {gate} usado antes de leer la paridad.',
  meterQuote: 'Liquidez cotizada {amount}. La barra se llena en el umbral de {gate} usado antes de leer el precio. No es un pool AMM.',
  meterPegPool: 'Paridad legible {dev} frente al spot. La escala es ±{half} puntos porcentuales. Dentro de 3 puntos está cerca del spot. No es una calificación de seguridad.',
  meterPegQuote: 'Precio cotizado {dev} frente al spot, de un mercado con profundidad suficiente para leerlo. La escala es ±{half} puntos porcentuales. Dentro de 3 puntos está cerca del spot. Solo un precio de mercado. No es una calificación de seguridad.',
  largestHolder: 'El mayor tenedor tiene {pct} del suministro fuera de tesorería.',
  legacyMissing: 'El agregado legado no está disponible en este libro',
  legacyMark: 'Legado {status}',
  detailLiquidityNone: 'No hay pool AMM contra XRP, RLUSD o USDV. La profundidad ausente no es una paridad rota.',
  detailLiquidityThin: 'La profundidad AMM es de unos {amount}, por debajo del umbral de {gate} usado antes de leer la paridad. Un pool delgado no es una paridad rota.',
  detailLiquidityMeasured: 'Los pools AMM tienen al menos {gate}. La profundidad no prueba el respaldo.',
  detailPriceNotMeasured: 'No hay una referencia spot pública para esta materia prima, así que no se inventa una paridad.',
  detailPegCritical: 'Una lectura fiable está a {half}% o más del spot. Es una brecha de precio de mercado medida, no una afirmación sobre una bóveda.',
  detailPegWarn: 'Una lectura fiable se aleja del spot al menos en la banda de precaución y por debajo de {half}%. Es solo un precio de mercado.',
  detailPegNear: 'El precio en el libro está dentro de la banda cercana al spot. Es un precio de mercado, no una prueba de respaldo ni una calificación de seguridad.',
  detailPegNotMeasurable: 'La paridad no se puede medir en esta lectura. Una paridad ausente no es una paridad rota.',
  detailPegNoPrice: 'No hay pool AMM ni libro de órdenes utilizable, así que la paridad no se lee. La ausencia de precio no es una rotura de paridad.',
  detailClawback: 'El emisor puede recuperar tokens de los tenedores. Esta etiqueta no dice que haya ocurrido un clawback.',
  detailRequireAuth: 'El emisor debe aprobar cada línea de confianza antes de que pueda tener tokens. Describe reglas de acceso.',
  detailConcentration: 'El mayor tenedor fuera de tesorería y pools tiene {pct} del suministro fuera de tesorería. Es un hecho de estructura, no una congelación activa.',
  detailCanFreeze: 'El emisor todavía puede congelar una línea de confianza. Es una facultad, no un hecho ya ocurrido.',
  detailGlobalFreeze: 'Global Freeze está activo. El token no puede moverse entre tenedores.',
  detailDiscontinued: 'El emisor ha dicho públicamente que este token está descontinuado y no es reembolsable.',
  detailRepresented: 'Es un token de registro en la plataforma del emisor, no un flotante público.',
  detailNoSupply: 'El suministro en circulación de esta lectura es cero o no estaba disponible.',
  detailNoFreeze: 'NoFreeze está activo, así que el emisor no puede congelar líneas de confianza.',
  detailFrozen: 'Algunas líneas de confianza están congeladas de forma individual. Es la marca del libro, no una predicción.',
  detailTransferFee: 'Se cobra una comisión cuando el token se mueve. Se muestra como un coste, no por sí sola como un hecho adverso.',
  detailIdentityOk: 'La cuenta del emisor figura en su propio archivo de dominio.',
  detailIdentityConflict: 'Los registros del emisor no coinciden con la cuenta. Es un conflicto de registros públicos, no un hallazgo sobre una bóveda.',
  detailIdentityUnconfirmed: 'No se confirmó un enlace público a la cuenta del emisor.',
  detailNoDomain: 'La cuenta no publica un dominio.',
  detailIssuerMissing: 'La cuenta del emisor no se encontró en esta lectura.',
  detailGeneric: 'Esta línea es la lectura pública nombrada en la etiqueta. No es una inspección de bóveda.',
  searchTokens: 'Buscar tokens',
  oneTokenInTotal: '{n} token en el total',
  tokensInTotal: '{n} tokens en el total',
  holdersUnavailable: '{n} con tenedores no disponibles.',
  stellarZero: ' Un token con 0 emitido en Stellar sigue en la lista y queda fuera de este total.',
  stellarPregenerated: ' Un token cuyo suministro de Horizon incluye saldos pregenerados que el emisor declara sigue en la lista y queda fuera de este total en onzas. Esta lectura no separa esos saldos.',
  ethSupplySeparate: ' El suministro de Ethereum está en sus propias tarjetas y no entra en esta línea de onzas.',
  notVaultCheck: 'No es una inspección de bóveda.',
  notAdvice: 'Solo información, no es asesoramiento de inversión.',
  noTokensYet: 'Todavía no hay tokens en esta lectura.',
  legendMeasured: 'Medido',
  legendMeasuredNote: 'una lectura, no una calificación de seguridad',
  legendFeature: 'Función',
  legendFeatureNote: 'una facultad del emisor',
  legendGap: 'Dato ausente',
  legendGapNote: 'no confirmado, o no medible',
  legendCritical: 'Crítico',
  legendCriticalNote: 'un problema activo, siempre en la tarjeta',
  labelsSummary: 'Qué significan las etiquetas',
  labelMeasured: 'Medido significa que la lectura pudo tomarse: profundidad del pool en torno a {gate} o más, un precio fiable dentro del {warn}% del spot, o un emisor listado en su propio xrp-ledger.toml. No es prueba de respaldo.',
  labelFeature: 'Función significa clawback, acceso restringido, un tenedor concentrado o la facultad de congelar una línea. Dice a qué están expuestos los tenedores. No es un hecho adverso y no está libre de riesgo.',
  labelGap: 'Dato ausente significa que falta el dato. Sin pool no es una paridad rota. Un enlace de emisor no confirmado no es un hallazgo de fraude.',
  labelCaution: 'Precaución y Crítico son solo para un problema activo o registros en conflicto: Global Freeze, un token descontinuado, una paridad fiable al menos {warn}% lejos del spot, suministro realmente congelado, o registros del emisor que no coinciden con la cuenta. Esas líneas permanecen en la tarjeta. No son acusaciones.',
  labelNominal: 'RLUSD y USDV se valoran a un nominal de 1 USD. Es la paridad declarada por el emisor, no una comprobación de reserva. USDV no se trata como una materia prima.',
  labelChainBoundary: 'En Solana, xrp-ledger.toml, los pools AMM, los libros de órdenes y el agregado legado no están disponibles. Es el límite del libro. No es una comprobación fallida.',
  labelStellarBoundary: 'En Stellar, xrp-ledger.toml y el agregado legado no están disponibles. Las reservas de pools AMM clásicos y la profundidad del libro de órdenes se leen en Horizon para un activo clásico. Un contrato SEP-41 no entra en esas lecturas, así que esa línea dice No medido. Una lectura ausente no es cero. Es el límite del libro. No es una comprobación fallida.',
  labelEthBoundary: 'En Solana, xrp-ledger.toml, los pools AMM, los libros de órdenes y el agregado legado no están disponibles. En Stellar, las reservas AMM clásicas y la profundidad del libro se leen en Horizon. Un SEP-41 dice No medido en esas lecturas. En Ethereum, la liquidez AMM y DEX, la paridad frente al spot, los tenedores, las líneas de confianza y el volumen de 7 días están no medidos. Es el límite del libro. No es una comprobación fallida y no es cero.',
  updated: 'Actualizado',
  refreshFailed: 'la actualización falló',
  snapshotError: 'Error de instantánea',
  loadingSnapshot: 'Cargando la primera instantánea de XRPL… actualice en unos segundos.',
  commodities: 'Materias primas',
  allClasses: 'Todas las clases',
  gold: 'Oro',
  marketActivity: 'Actividad de mercado',
  volumeNotMeasured: 'Volumen de 7 días no medido.',
  measuredZero: 'Cero medido',
  rolling7: 'volumen móvil de 7 días',
  howVolume: 'Cómo se mide el volumen',
  asOf: 'A fecha',
  latestNews: 'Noticias recientes',
  allNews: 'Todas las noticias',
  newsForLedger: 'Noticias de este libro',
  noNewsYet: 'Todavía no hay piezas para este libro.',
  todayLine: 'Hoy: {classes}. Las demás clases se explican en Materias primas hasta que se pueda confirmar un emisor público.',
  citeAs: 'Citar como',
  vaultTitle: 'Reservas de bóvedas',
  vaultInactive: 'Aún no activo en mainnet',
  vaultCounts: '{vaults} bóvedas de préstamo XRPL · {brokers} brokers · {loans} préstamos',
  vaultBlurb: 'Activos en la bóveda frente a prestados, cobertura de primera pérdida, préstamos con deterioro.',
  publicAttestation: 'Atestación pública',
  livePor: 'PoR en vivo',
  yesDated: 'Sí (con fecha)',
  noneFound: 'No se encontró',
  yes: 'Sí',
  no: 'No',
  trustLineLocking: 'Bloqueo de línea de confianza (XLS-85)',
  enabled: 'Activado',
  notEnabled: 'No activado',
  notRead: 'No leído en esta pasada',
  notPublished: 'No publicado / no se encontró',
  overdue: 'Fuera del plazo según la cadencia declarada por el emisor',
  withinCadence: 'Dentro de la cadencia declarada por el emisor',
  datedNoCadence: 'Hay un informe fechado; el emisor no declara cadencia',
  volumeLine: 'Volumen de 7 días {amount}',
  volumeChangeUnknown: 'el cambio frente a los 7 días anteriores no está medido',
  volumeUpFromNone: 'sube desde cero operaciones medidas en los 7 días anteriores',
  volumeFlat: 'casi igual que los 7 días anteriores',
  volumeUp: 'sube {pct}% frente a los 7 días anteriores',
  volumeDown: 'baja {pct}% frente a los 7 días anteriores',
  trades: '{n} operaciones',
  thToken: 'Token',
  thLedger: 'Libro',
  thIssuer: 'Emisor',
  thReserveDate: 'Fecha de reserva (a fecha de)',
  thReportSigned: 'Informe firmado',
  thEngagement: 'Encargo, como lo dice el informe',
  thFirm: 'Firma independiente',
  thCadenceDays: 'Cadencia declarada, días',
  thNextReport: 'Próximo informe esperado',
  thStatus: 'Estado',
  thCoverage: 'El informe cubre el suministro de hoy (esta red)',
  thLivePor: 'Feed PoR en vivo',
  thSource: 'PDF de origen y SHA-256',
  thField: 'Campo',
  thCadence: 'Cadencia declarada',
  thReportDate: 'Fecha del informe o la carta',
  thFreshness: 'Frescura (a fecha de esta página)',
  thBars: 'Consulta de barras o asignación',
  thChains: 'Cadenas en el registro',
  thSha: 'SHA-256 del PDF de origen',
  lookup: 'Consulta del emisor',
  reportPage: 'Página del informe',
  tableNote: 'Tabla a fecha {asOf}. La cobertura es por red y nunca se suma entre cadenas. Queda "No medido" cuando el informe no da un recuento para esa red o el suministro no se leyó.',
  correctionsLog: 'Registro de correcciones',
  datesComputed: 'La fecha de reserva es la fecha que mide el informe. La firma del informe es la fecha en que la firma lo firmó. Son campos distintos. Una fecha ausente permanece como "No publicado / no se encontró". La cobertura es por red y nunca se suma entre cadenas.',
  navPrimary: 'Principal',
  menu: 'Menú',
  more: 'Más',
  navApi: 'API',
  readingAsOf: 'Lectura al',
  latestSnapshot: 'Última instantánea semanal',
  refreshPage: 'Actualizar',
  breadcrumb: 'Ruta',
  homeCrumb: 'Inicio',
  methodology: 'Metodología',
  snapshots: 'Instantáneas',
  news: 'Noticias',
  faq: 'Preguntas',
  about: 'Acerca de',
  independence: 'Independencia',
  weeklySnapshots: 'Instantáneas semanales',
  reports: 'Informes',
  state: 'Estado',
  briefs: 'Resúmenes',
  learn: 'Guías',
  alerts: 'Alertas',
  disclaimer: 'Aviso',
  dataLicense: 'Licencia de datos',
  terms: 'Términos de uso',
  privacy: 'Privacidad',
  contact: 'Contacto',
  apiMcp: 'API y MCP',
  onGlama: 'ReserveWatch en Glama',
  independent: 'Independiente',
  notAffiliated: 'sin afiliación con Ripple, la XRPL Foundation ni ningún emisor de tokens listado.',
  logoAlt: 'ReserveWatch: salud de reservas en cadena para activos tokenizados',
  reportsHeading: 'Estado de las reservas de materias primas tokenizadas',
  reportsIntro: 'Tablas mensuales fechadas. Una cifra ausente permanece No medido y no se guarda como cero. No son datos de bóveda.',
  mcpHeading: 'Servidor MCP para agentes',
  mcpKeyless: 'Sin clave y sin inicio de sesión. Cada herramienta es de solo lectura.',
  supplyUnit: 'en circulación',
  bridged: 'puente',
  issuerReportDisclaimer: 'Informe publicado por el emisor; ReserveWatch no ha auditado ninguna bóveda.',
  tabAll: 'Todos',
  ledgerAria: 'Libro',
  escrowHeading: 'TokenEscrow de XRPL (allowTrustLineLocking)',
  escrowIntro: 'Cada fila es la marca de cuenta del emisor allowTrustLineLocking (XLS-85). Activado significa que la marca está puesta. No activado significa que la marca se leyó y está apagada. RLUSD es un activo de liquidación de referencia, no un token de materia prima.',
  thIssuerAccount: 'Cuenta del emisor',
  thRole: 'Papel',
  thNote: 'Nota',
  thOpenClaimable: 'Saldos reclamables abiertos',
  claimableHeading: 'Saldos reclamables (Stellar)',
  claimableIntro: 'Los saldos reclamables son la forma integrada de Stellar de bloquear tokens para un destinatario nombrado, a veces con condiciones de tiempo.',
  metalGold: 'Oro',
  metalSilver: 'Plata',
  metalPlatinum: 'Platino',
  metalPalladium: 'Paladio',
  ounce: 'onzas',
  statusOk: 'OK',
  statusWarn: 'AVISO',
  statusCritical: 'CRÍTICO',
  trackedTokenNote: 'Token de materia prima en XRPL seguido.',
  referenceAssetNote: 'Activo de liquidación de referencia (no es un token de materia prima).',
  claimableAmount: '{count} abiertos · {amount} {code} retenidos',
  clawOn: 'La marca del emisor auth_clawback_enabled estaba activada en esta lectura.',
  clawOff: 'La marca del emisor auth_clawback_enabled no estaba activada en esta lectura.',
  methodTitle: 'Cómo se etiquetan las lecturas · ReserveWatch',
  methodDesc: 'Hechos medidos, controles del emisor y datos ausentes, aparte de problemas activos. No es una calificación ni prueba de reservas.',
  methodH1: 'Cómo se etiquetan las lecturas',
  methodLead: 'ReserveWatch separa hechos medidos, facultades del emisor y datos ausentes de los problemas activos. El agregado legado OK, AVISO o CRÍTICO es la peor comprobación bruta. No es una recomendación de compra o venta ni prueba de reservas.',
  faqTitle: 'Preguntas · ReserveWatch',
  faqDesc: 'Respuestas llanas sobre las lecturas de ReserveWatch. No es asesoramiento ni una inspección de bóveda.',
  faqH1: 'Preguntas frecuentes',
  faqLead: 'Estas respuestas usan las mismas lecturas que la página en inglés. No son asesoramiento de inversión ni una inspección de bóveda.',
  aboutTitle: 'Sobre ReserveWatch · ReserveWatch',
  aboutDesc: 'Qué lee ReserveWatch en libros públicos y qué no hace. No es asesoramiento.',
  aboutH1: 'Sobre ReserveWatch',
  aboutLead: 'ReserveWatch lee datos públicos de libros para materias primas tokenizadas. No audita una bóveda y no da asesoramiento de inversión.',
  devTitle: 'API y MCP commodity · ReserveWatch',
  devDesc: 'API JSON y MCP sin clave para tokens commodity en XRPL, Solana, Stellar y Ethereum. El suministro es por libro y no se suma.',
  devH1: 'API y MCP',
  devLead: 'La API JSON y el servidor MCP son gratuitos y no piden clave. Cada herramienta es de solo lectura. Una cifra ausente permanece no medida.',
  reportsTitle: 'Informes de reservas commodity · ReserveWatch',
  reportsDesc: 'Tablas fechadas de reservas de materias primas tokenizadas. El suministro es por libro y no se suma entre libros. No es una inspección de bóveda.',
  reportsH1: 'Estado de las reservas de materias primas tokenizadas',
  reportsLead: 'Cada informe lista el suministro por libro. Las cifras no se suman entre libros. Una cifra ausente permanece no medida, no cero.',
  newsTitle: 'Noticias de commodities · ReserveWatch',
  newsDesc: 'Resúmenes breves de noticias de commodities tokenizadas, escritos por ReserveWatch. Los titulares de la fuente quedan como se publicaron.',
  newsH1: 'Noticias de commodities tokenizadas',
  newsArchiveTitle: 'Archivo de noticias commodity · ReserveWatch',
  newsArchiveH1: 'Archivo de noticias',
  newsLine: 'Resúmenes breves de noticias de commodities tokenizadas, escritos por ReserveWatch. Cada pieza enlaza su fuente.',
  newsWhy: 'Por qué importa',
  newsSource: 'Fuente',
  newsPrev: 'Día anterior',
  newsNext: 'Día siguiente',
  newsSee: 'Ver',
  vaultPageTitle: 'Reservas de bóvedas XRPL · ReserveWatch',
  vaultPageDesc: 'Lecturas públicas de bóvedas de préstamo en XRPL. Los préstamos no llevan colateral en el libro. No es una inspección ni asesoramiento.',
  vaultPageH1: 'Reservas de bóvedas',
  vaultPageLead: 'Son lecturas públicas del libro de bóvedas de préstamo en XRPL. Los préstamos no llevan colateral en el libro. ReserveWatch no ha auditado ninguna bóveda.',
  tokenTitle: '{code} · {ledger} · materias primas · ReserveWatch',
  tokenDesc: '{code} en {ledger}: suministro público y controles del emisor. No es una inspección de bóveda.',
  tokenAnswer: 'A fecha {day}, {name} muestra {supply} {code} en esta lectura pública. La palabra legada {status} es la peor comprobación bruta, no una recomendación de compra o venta.',
  legalGoverns: 'El texto en inglés del aviso, los términos, la privacidad, la licencia de datos, el contacto y la independencia es la versión que rige.',
  figNoPool: 'No hay pool AMM.',
  figTvl: 'El TVL del AMM ronda {amount}{via}.',
  figVia: ' vía {quotes}',
  figNominal: '{names} se valora a 1 USD nominal (la paridad que declara el emisor; aquí no se comprueba).',
  figNoPrice: 'No hay precio en el libro, así que la paridad no se leyó.',
  figPegRaw: 'La paridad no se puede medir; la lectura bruta de {pct} frente al spot no se toma como medida.',
  figPegOk: 'Paridad fiable {pct} frente al spot.',
  figUnderGate: 'El TVL del pool está por debajo de {gate}, así que la paridad no se midió.',
  figNoSpot: 'El precio frente al spot no se mide para esta materia prima.',
  figNotRead: 'Los datos de mercado no se leyeron en esta pasada.',
  volDown: 'Baja {pct} frente a los 7 días anteriores',
  volFlatShort: 'Casi igual que los 7 días anteriores',
  volUpFromZero: 'Sube desde cero operaciones medidas en los 7 días anteriores',
  volChangeUnknownShort: 'El cambio frente a los 7 días anteriores no está medido',
  volUnknown: '{n} no medidos',
  volNoUsd: '{n} operaron sin precio en USD',
  volLeftOut: '{n} fuera de la comparación',
  volMethod: 'El volumen de 7 días cuenta ejecuciones del DEX de XRPL y swaps de AMM contra XRP, RLUSD y USDV, desde el índice de operaciones de XRPL Meta sobre el historial público del libro. El tamaño de cada fila es el importe de la cotización y su precio es cotización por token, así que el tamaño en tokens es cotización ÷ precio. Los dólares son ese importe por el precio en USD de la cotización: el XRP/USD actual en una pata de XRP, y 1 USD nominal para RLUSD y USDV. Esas stablecoins son activos de cotización, no tokens de materias primas. Si hay un precio spot por token, se deja fuera una ejecución a más de 5 veces de ese precio; si lo excluido pesa más que lo conservado, esa semana no está medida. El cambio de una semana a otra suma solo los tokens con cifra en dólares en ambas semanas. Una página cortada no está medida, y no es cero. Cero ejecuciones es un cero medido, no una advertencia.',
  volHistory: 'Las instantáneas semanales guardadas antes de esta lectura de volumen no lo incluyen. La lista pública de operaciones solo devuelve las más nuevas, así que esas semanas anteriores no se reconstruyeron. La tendencia es el total en dólares de 7 días móviles guardado con cada semana nueva.',
  endpoints: 'Servidores',
  noteSep41: 'Este token es un contrato SEP-41, no un activo clásico. No se consultaron los saldos reclamables de Horizon.',
  noteClaimableZero: 'Cero medido. Horizon no devolvió saldos reclamables abiertos.',
  noteClaimableUnread: 'Los saldos reclamables no se leyeron, así que el total no está medido.',
  noteClaimableCap: 'Se alcanzó el tope de páginas antes de terminar la lista, así que el total no está medido.',
  noteClaimableCount: '{count} saldos reclamables abiertos.',
  projectUnverifiedMeld: 'Emisor no confirmado: no está en la lista de tokens publicada por Meld Gold',
  representedSuffix: '— activo representado',
  discontinuedSuffix: '— DESCONTINUADO',
  unverifiedGoldName: '«GOLD» no verificado (emisor rMELD…)',
  pillUnverified: 'Listado no confirmado',
  pillUnconfirmed: 'Enlace del emisor no confirmado',
  newsEmail: 'Correo',
  newsButton: 'Recibir el correo del viernes',
  newsHelp: 'Semanal y gratis. Enviaremos un correo de confirmación; la suscripción empieza solo cuando lo confirmes. Puedes darte de baja cuando quieras. No es asesoramiento de inversión.',
};

const ja: Ui = {
  ...en,
  market: '市場',
  controls: '発行者の操作',
  identity: '同一性',
  readings: '読取り',
  noneRead: '読取りなし',
  notMeasured: '測定されていない',
  toneMeasured: '測定済み',
  toneFeature: '機能',
  toneGap: '欠測',
  toneCaution: '注意',
  toneCritical: '重大',
  chipPool: 'プール {amount}',
  chipThinPool: '薄いプール {amount}',
  chipNoPool: 'プールなし',
  chipNearSpot: 'スポットに近い',
  chipOffSpot: 'スポットから離れている',
  chipLargeGap: '大きな価格差',
  chipPegNotMeasurable: 'ペッグは測定できない',
  chipNoLedgerPrice: '台帳上の価格なし',
  chipNoSpot: 'スポット参照なし',
  chipClawback: 'クローバック',
  chipRestricted: 'アクセス制限',
  chipConcentrated: '集中 {pct}',
  chipConcentratedHolding: '保有の集中',
  chipCanFreeze: '凍結できる',
  chipNoFreeze: 'NoFreeze が有効',
  chipFrozenDust: '凍結ライン、約0%',
  chipGlobalFreeze: 'Global Freeze',
  chipDiscontinued: '廃止',
  chipRepresented: '記録上の資産',
  chipNoSupply: '流通供給なし',
  chipIdentityOk: 'ドメインファイルに記載',
  chipIdentityConflict: '記録が一致しない',
  chipIdentityUnconfirmed: 'リンク未確認',
  chipNoDomain: 'ドメインの申告なし',
  chipIssuerMissing: '発行者アカウントなし',
  andWord: 'と',
  nominalStables: '{names} は額面1ドル',
  meterPool: 'プール {amount}。バーはペッグを読む前に使う深さのしきい値 {gate} で満たされます。',
  meterQuote: '表示流動性 {amount}。バーは価格を読む前に使うしきい値 {gate} で満たされます。これは AMM プールではありません。',
  meterPegPool: '読めるペッグはスポット比 {dev}。目盛りは ±{half} パーセントポイントです。3ポイント以内はスポットに近いです。安全性の格付けではありません。',
  meterPegQuote: '表示価格はスポット比 {dev}。読むのに足りる深さの市場からです。目盛りは ±{half} パーセントポイントです。3ポイント以内はスポットに近いです。売買価格だけで、安全性の格付けではありません。',
  largestHolder: '最大の保有者は財務以外の供給の {pct} です。',
  legacyMissing: 'この台帳には従来の総合表示はありません',
  legacyMark: '従来 {status}',
  detailLiquidityNone: 'XRP、RLUSD、USDV に対する AMM プールはありません。深さがないことはペッグの崩れではありません。',
  detailLiquidityThin: 'AMM の深さは約 {amount} で、ペッグを読む前のしきい値 {gate} を下回ります。薄いプールはペッグの崩れではありません。',
  detailLiquidityMeasured: 'AMM プールは少なくとも {gate} を保有します。深さは裏付けの証明ではありません。',
  detailPriceNotMeasured: 'このコモディティの公開スポット参照がないため、ペッグは作っていません。',
  detailPegCritical: '信頼できる読取りがスポットから {half}% 以上離れています。測定された売買価格の差であり、保管庫についての記述ではありません。',
  detailPegWarn: '信頼できる読取りがスポットから注意幅以上、{half}% 未満離れています。売買価格だけです。',
  detailPegNear: '台帳上の価格はスポットに近い幅の中です。売買価格であり、裏付けの証明でも安全性の格付けでもありません。',
  detailPegNotMeasurable: 'この読取りではペッグを測定できません。ペッグがないことはペッグの崩れではありません。',
  detailPegNoPrice: 'AMM プールも使える板もなく、ペッグは読めません。価格がないことはペッグの崩れではありません。',
  detailClawback: '発行者は保有者からトークンを引き戻せます。この表示はクローバックが起きたとは述べません。',
  detailRequireAuth: '発行者は各トラストラインを承認しないとトークンを持てません。アクセス規則の記述です。',
  detailConcentration: '財務とプール以外の最大保有者は、財務以外の供給の {pct} です。構造の事実であり、実行中の凍結ではありません。',
  detailCanFreeze: '発行者はまだトラストラインを凍結できます。権限であり、起きた出来事ではありません。',
  detailGlobalFreeze: 'Global Freeze が有効です。トークンは保有者の間を移動できません。',
  detailDiscontinued: '発行者はこのトークンを廃止し償還しないと公表しています。',
  detailRepresented: '発行者の台帳上の記録トークンであり、公開流通ではありません。',
  detailNoSupply: 'この読取りの流通供給はゼロか、取得できませんでした。',
  detailNoFreeze: 'NoFreeze が有効なので、発行者はトラストラインを凍結できません。',
  detailFrozen: '一部のトラストラインが個別に凍結されています。台帳のフラグであり、予測ではありません。',
  detailTransferFee: 'トークンが動くときに移転手数料がかかります。費用としての表示であり、それだけでは不利な出来事ではありません。',
  detailIdentityOk: '発行者アカウントは自身のドメインファイルに載っています。',
  detailIdentityConflict: '発行者の記録がアカウントと一致しません。公開記録の不一致であり、保管庫の所見ではありません。',
  detailIdentityUnconfirmed: '発行者アカウントへの公開リンクは確認できませんでした。',
  detailNoDomain: 'アカウントはドメインを公表していません。',
  detailIssuerMissing: 'この読取りでは発行者アカウントが見つかりませんでした。',
  detailGeneric: 'この行はチップに書かれた公開読取りです。保管庫の検査ではありません。',
  searchTokens: 'トークンを検索',
  oneTokenInTotal: '合計に {n} トークン',
  tokensInTotal: '合計に {n} トークン',
  holdersUnavailable: '保有者数が取得できないものが {n}。',
  stellarZero: ' Stellar で発行 0 のトークンは一覧に残り、この合計から外れます。',
  stellarPregenerated: ' Horizonの供給に発行者が述べる事前発行残高が含まれるトークンは一覧に残り、このオンス合計から外れます。この読取りはそれらの残高を分けません。',
  ethSupplySeparate: ' Ethereum の供給はそれぞれのカードにあり、このオンスの行には入りません。',
  notVaultCheck: '保管庫の検査ではありません。',
  notAdvice: '情報であり、投資助言ではありません。',
  noTokensYet: 'この読取りにはまだトークンがありません。',
  legendMeasured: '測定済み',
  legendMeasuredNote: '読取りであり、安全性の格付けではない',
  legendFeature: '機能',
  legendFeatureNote: '発行者の権限',
  legendGap: '欠測',
  legendGapNote: '未確認、または測定できない',
  legendCritical: '重大',
  legendCriticalNote: '進行中の問題。常にカードに表示',
  labelsSummary: 'ラベルの意味',
  labelMeasured: '測定済みは、読取りができたことを指します。プールの深さが約 {gate} 以上、信頼できる価格がスポットの {warn}% 以内、または発行者が自身の xrp-ledger.toml に載っている場合です。裏付けの証明ではありません。',
  labelFeature: '機能は、クローバック、アクセス制限、保有の集中、またはラインを凍結できる権限です。保有者が何にさらされるかを述べます。不利な出来事ではなく、リスクがないわけでもありません。',
  labelGap: '欠測はデータがないことを指します。プールがないことはペッグの崩れではありません。未確認の発行者リンクは不正の所見ではありません。',
  labelCaution: '注意と重大は、進行中の問題か記録の不一致だけに使います。Global Freeze、廃止されたトークン、スポットから少なくとも {warn}% 離れた信頼できるペッグ、実際に凍結された供給、またはアカウントと一致しない発行者記録です。それらの行はカードに残します。非難ではありません。',
  labelNominal: 'RLUSD と USDV は額面1ドルで評価します。発行者が述べたペッグであり、準備金の検査ではありません。USDV はコモディティとしては扱いません。',
  labelChainBoundary: 'Solana では、xrp-ledger.toml、AMM プール、板、従来の総合表示はありません。台帳の境界です。失敗した点検ではありません。',
  labelStellarBoundary: 'Stellar では、xrp-ledger.toml と従来の総合表示はありません。クラシック資産の AMM 準備高と板の深さは Horizon から読みます。SEP-41 契約はその読取りに入らないので、その行は測定されていません。欠測はゼロではありません。台帳の境界です。失敗した点検ではありません。',
  labelEthBoundary: 'Solana では、xrp-ledger.toml、AMM プール、板、従来の総合表示はありません。Stellar ではクラシック AMM の準備高と板の深さを Horizon から読みます。SEP-41 はその読取りでは測定されていません。Ethereum では AMM と DEX の流動性、スポットとのペッグ、保有者、トラストライン、7日出来高は測定されていません。台帳の境界です。失敗した点検ではなく、ゼロでもありません。',
  updated: '更新',
  refreshFailed: '更新に失敗',
  snapshotError: 'スナップショットのエラー',
  loadingSnapshot: 'XRPL の最初のスナップショットを読み込み中です。数秒後に更新してください。',
  commodities: 'コモディティ',
  allClasses: 'すべての分類',
  gold: '金',
  marketActivity: '市場の活動',
  volumeNotMeasured: '7日出来高は測定されていません。',
  measuredZero: '測定されたゼロ',
  rolling7: '直近7日の出来高',
  howVolume: '出来高の測り方',
  asOf: '時点',
  latestNews: '最新のニュース',
  allNews: 'すべてのニュース',
  newsForLedger: 'この台帳のニュース',
  noNewsYet: 'この台帳の項目はまだありません。',
  todayLine: '本日: {classes}。他の分類は、公開の発行者が確認できるまでコモディティのページで説明します。',
  citeAs: '引用',
  vaultTitle: 'ボールト準備金',
  vaultInactive: 'メインネットではまだ有効ではない',
  vaultCounts: 'XRPL の貸付ボールト {vaults} · ブローカー {brokers} · ローン {loans}',
  vaultBlurb: 'ボールト内の資産と貸出、ファーストロスのカバー、減損したローン。',
  publicAttestation: '公開の証明',
  livePor: 'ライブ PoR',
  yesDated: 'あり（日付付き）',
  noneFound: '見つからない',
  yes: 'あり',
  no: 'なし',
  trustLineLocking: 'トラストラインのロック（XLS-85）',
  enabled: '有効',
  notEnabled: '無効',
  notRead: 'この回では未読',
  notPublished: '未公表 / 見つからない',
  overdue: '発行者が述べた周期を過ぎている',
  withinCadence: '発行者が述べた周期の範囲内',
  datedNoCadence: '日付付き報告はある。発行者は周期を述べていない',
  volumeLine: '7日出来高 {amount}',
  volumeChangeUnknown: '前の7日との変化は測定されていない',
  volumeUpFromNone: '前の7日に測定された取引がなく、そこから増加',
  volumeFlat: '前の7日とほぼ同じ',
  volumeUp: '前の7日比 {pct}% 増',
  volumeDown: '前の7日比 {pct}% 減',
  trades: '{n} 件の取引',
  thToken: 'トークン',
  thLedger: '台帳',
  thIssuer: '発行者',
  thReserveDate: '準備金の基準日',
  thReportSigned: '報告の署名日',
  thEngagement: '業務の種類（報告の文言）',
  thFirm: '独立した事務所',
  thCadenceDays: '述べた周期（日）',
  thNextReport: '次の報告の予定日',
  thStatus: '状態',
  thCoverage: '報告が今日の供給を覆うか（このネットワーク）',
  thLivePor: 'ライブ PoR フィード',
  thSource: '元 PDF と SHA-256',
  thField: '項目',
  thCadence: '述べた周期',
  thReportDate: '報告またはレターの日付',
  thFreshness: '鮮度（このページの時点）',
  thBars: 'バーまたは配分の照会',
  thChains: '登録上のチェーン',
  thSha: '元 PDF の SHA-256',
  lookup: '発行者の照会',
  reportPage: '報告ページ',
  tableNote: '{asOf} 時点の表です。カバレッジはネットワークごとで、チェーンをまたいで足しません。そのネットワークの数量が報告にない、または供給を読んでいないときは「測定されていない」です。',
  correctionsLog: '訂正記録',
  datesComputed: '準備金の基準日は報告が測る日です。報告の署名日は事務所が署名した日です。別の欄です。日付がないときは「未公表 / 見つからない」のままです。カバレッジはネットワークごとで、チェーンをまたいで足しません。',
  navPrimary: '主要',
  menu: 'メニュー',
  more: 'その他',
  navApi: 'API',
  readingAsOf: '読取り時点',
  latestSnapshot: '最新の週次スナップショット',
  refreshPage: '更新',
  breadcrumb: 'パンくず',
  homeCrumb: 'ホーム',
  methodology: '方法',
  snapshots: 'スナップショット',
  news: 'ニュース',
  faq: '質問',
  about: 'このサイト',
  independence: '独立性',
  weeklySnapshots: '週次スナップショット',
  reports: 'レポート',
  state: '状態',
  briefs: '要旨',
  learn: '解説',
  alerts: 'アラート',
  disclaimer: '免責',
  dataLicense: 'データのライセンス',
  terms: '利用条件',
  privacy: 'プライバシー',
  contact: '連絡先',
  apiMcp: 'API と MCP',
  onGlama: 'Glama の ReserveWatch',
  independent: '独立',
  notAffiliated: 'Ripple、XRPL Foundation、掲載中のトークン発行者のいずれとも提携していません。',
  logoAlt: 'ReserveWatch: トークン化資産のオンチェーン準備金の状況',
  reportsHeading: 'トークン化コモディティ準備金の状況',
  reportsIntro: '日付付きの月次表です。欠けた数値は測定されていないままで、ゼロとしては保存しません。保管庫のデータではありません。',
  mcpHeading: 'AI エージェント向け MCP サーバー',
  mcpKeyless: '鍵もログインも不要です。すべてのツールは読み取り専用です。',
  supplyUnit: '流通',
  bridged: 'ブリッジ',
  issuerReportDisclaimer: '発行者が公表した報告です。ReserveWatchは保管庫を監査していません。',
  tabAll: 'すべて',
  ledgerAria: '台帳',
  escrowHeading: 'XRPL TokenEscrow（allowTrustLineLocking）',
  escrowIntro: '各行は発行者アカウントのフラグ allowTrustLineLocking（XLS-85）です。有効はフラグが立っていること、無効はフラグを読んでオフだったことです。RLUSDは参照用の決済資産であり、コモディティ・トークンではありません。',
  thIssuerAccount: '発行者アカウント',
  thRole: '役割',
  thNote: '注記',
  thOpenClaimable: '未請求の請求可能残高',
  claimableHeading: '請求可能残高（Stellar）',
  claimableIntro: '請求可能残高は、指名した受取人のためにトークンをロックするStellarの組み込み機能で、時間条件を付けられます。',
  metalGold: '金',
  metalSilver: '銀',
  metalPlatinum: 'プラチナ',
  metalPalladium: 'パラジウム',
  ounce: 'オンス',
  statusOk: 'OK',
  statusWarn: '注意',
  statusCritical: '重大',
  trackedTokenNote: '追跡中のXRPLコモディティ・トークン。',
  referenceAssetNote: '参照用の決済資産（コモディティ・トークンではない）。',
  claimableAmount: '{count} 件が未請求 · {amount} {code} を保有',
  clawOn: 'この読取りでは発行者フラグ auth_clawback_enabled が有効でした。',
  clawOff: 'この読取りでは発行者フラグ auth_clawback_enabled は有効ではありませんでした。',
  methodTitle: '読取りのラベル · ReserveWatch',
  methodDesc: '測定された事実、発行者の権限、欠測を、進行中の問題と分けます。格付けでも準備金の証明でもありません。',
  methodH1: '読取りのラベル',
  methodLead: 'ReserveWatchは測定された事実、発行者の権限、欠測を、進行中の問題と分けます。従来のOK、注意、重大は最も重い生の点検です。売買の評価でも準備金の証明でもありません。',
  faqTitle: '質問 · ReserveWatch',
  faqDesc: 'ReserveWatchの読取りについての平易な回答です。投資助言でも保管庫の検査でもありません。',
  faqH1: 'よくある質問',
  faqLead: 'これらの回答は英語ページと同じ読取りを使います。投資助言でも保管庫の検査でもありません。',
  aboutTitle: 'ReserveWatchについて · ReserveWatch',
  aboutDesc: 'ReserveWatchが公開台帳で読むことと、しないこと。助言ではありません。',
  aboutH1: 'ReserveWatchについて',
  aboutLead: 'ReserveWatchはトークン化コモディティの公開台帳データを読みます。保管庫を監査せず、投資助言もしません。',
  devTitle: 'CommodityのAPIとMCP · ReserveWatch',
  devDesc: 'XRPL、Solana、Stellar、Ethereumのコモディティ読取り用の無料JSON APIとMCP。供給は台帳ごとで、足しません。',
  devH1: 'APIとMCP',
  devLead: 'JSON APIとMCPサーバーは無料で鍵を要しません。すべてのツールは読み取り専用です。欠けた数値は測定されていないままです。',
  reportsTitle: 'Commodity準備金レポート · ReserveWatch',
  reportsDesc: 'トークン化コモディティ準備金の日付付き表。供給は台帳ごとで、台帳をまたいで足しません。保管庫の検査ではありません。',
  reportsH1: 'トークン化コモディティ準備金の状況',
  reportsLead: '各レポートは台帳ごとの供給を掲げます。数値は台帳をまたいで足しません。欠けた数値は測定されていないままで、ゼロではありません。',
  newsTitle: 'コモディティのニュース · ReserveWatch',
  newsDesc: 'ReserveWatchが書いたトークン化コモディティの短い要約です。情報源の見出しはそのままです。',
  newsH1: 'トークン化コモディティのニュース',
  newsArchiveTitle: 'ニュースアーカイブ · ReserveWatch',
  newsArchiveH1: 'ニュースアーカイブ',
  newsLine: 'ReserveWatchが書いたトークン化コモディティの短い要約です。各項目は情報源へリンクします。',
  newsWhy: 'なぜ重要か',
  newsSource: '情報源',
  newsPrev: '前の日',
  newsNext: '次の日',
  newsSee: '関連',
  vaultPageTitle: 'XRPLボールト準備金 · ReserveWatch',
  vaultPageDesc: 'XRPL貸付ボールトの公開読取り。ローンに台帳上の担保はありません。保管庫の検査でも助言でもありません。',
  vaultPageH1: 'ボールト準備金',
  vaultPageLead: 'XRPL貸付ボールトの公開台帳の読取りです。ローンに台帳上の担保はありません。ReserveWatchは保管庫を監査していません。',
  tokenTitle: '{code} · {ledger}のコモディティ準備金 · ReserveWatch',
  tokenDesc: '{ledger}の{code}：公開の供給と発行者の権限。保管庫の検査ではありません。',
  tokenAnswer: '{day}時点の{name}は、この公開読取りで{supply} {code}です。従来の語{status}は最も重い生の点検であり、売買の評価ではありません。',
  legalGoverns: '免責、利用条件、プライバシー、データライセンス、連絡先、独立性のページは英語の文面が優先します。',
  figNoPool: 'AMMプールはありません。',
  figTvl: 'AMMのTVLはおよそ{amount}{via}。',
  figVia: '（{quotes}経由）',
  figNominal: '{names}は額面1ドルで評価します（発行者が述べるペッグであり、ここでは確認しません）。',
  figNoPrice: '台帳上の価格がないため、ペッグは読んでいません。',
  figPegRaw: 'ペッグは測定できません。スポットとの生の読取り{pct}は尺度にしていません。',
  figPegOk: '信頼できるペッグはスポット比{pct}。',
  figUnderGate: 'プールのTVLが{gate}未満のため、ペッグは測定していません。',
  figNoSpot: 'このコモディティはスポットとの価格を測定しません。',
  figNotRead: 'この回は市場データを読んでいません。',
  volDown: '前の7日より{pct}減',
  volFlatShort: '前の7日とほぼ同じ',
  volUpFromZero: '前の7日に測定された取引がなく、そこから増加',
  volChangeUnknownShort: '前の7日との変化は測定されていません',
  volUnknown: '{n}は未測定',
  volNoUsd: '{n}はUSD価格なしで取引',
  volLeftOut: '{n}は比較から除外',
  volMethod: '7日出来高は、公開台帳履歴を索引したXRPL Metaの交換リストから、XRP、RLUSD、USDVに対するXRPLのDEX約定とAMMスワップを数えます。各行の大きさはクオート額、価格はトークンあたりのクオートなので、トークン量はクオート÷価格です。ドルはクオート額にクオートのUSD価格を掛けたものです。XRPの脚は現在のXRP/USD、RLUSDとUSDVは額面1ドルです。それらのステーブルはクオート資産であり、コモディティトークンではありません。トークンあたりのスポットがある場合、そこから5倍を超えて離れた約定は外します。外した分が残した分より大きい週は未測定です。週次の変化は、両方の週にドル額があるトークンだけを足します。途中で切れたページは未測定であり、ゼロではありません。約定ゼロは測定されたゼロであり、警告ではありません。',
  volHistory: 'この出来高の読取りより前に保存した週次スナップショットには出来高がありません。公開の交換リストは新しい約定しか返さないため、それより古い週は再構成していません。推移は、新しい週ごとに保存した直近7日のドル合計です。',
  endpoints: '接続先',
  noteSep41: 'このトークンはクラシック資産ではなくSEP-41コントラクトです。Horizonの請求可能残高は照会していません。',
  noteClaimableZero: '測定されたゼロ。Horizonは未請求の請求可能残高を返しませんでした。',
  noteClaimableUnread: '請求可能残高を読んでいないため、合計は未測定です。',
  noteClaimableCap: '一覧が終わる前にページ上限に達したため、合計は未測定です。',
  noteClaimableCount: '未請求の請求可能残高が{count}件。',
  projectUnverifiedMeld: '未確認の発行者。Meld Goldが公表したトークン一覧にない',
  representedSuffix: '— 記録上の資産',
  discontinuedSuffix: '— 廃止',
  unverifiedGoldName: '未確認の「GOLD」（発行者 rMELD…）',
  pillUnverified: '未確認の上場',
  pillUnconfirmed: '発行者リンク未確認',
  newsEmail: 'メール',
  newsButton: '金曜のメールを受け取る',
  newsHelp: '毎週、無料です。確認メールを送ります。確認してから登録されます。いつでも解除できます。投資助言ではありません。',
};

const ko: Ui = {
  ...en,
  market: '시장',
  controls: '발행자 권한',
  identity: '신원 기록',
  readings: '판독',
  noneRead: '읽은 항목 없음',
  notMeasured: '측정되지 않음',
  toneMeasured: '측정됨',
  toneFeature: '기능',
  toneGap: '결측',
  toneCaution: '주의',
  toneCritical: '중대',
  chipPool: '풀 {amount}',
  chipThinPool: '얇은 풀 {amount}',
  chipNoPool: '풀 없음',
  chipNearSpot: '현물에 가까움',
  chipOffSpot: '현물에서 벗어남',
  chipLargeGap: '큰 가격 차이',
  chipPegNotMeasurable: '페그를 측정할 수 없음',
  chipNoLedgerPrice: '원장 가격 없음',
  chipNoSpot: '현물 기준 없음',
  chipClawback: '클로백',
  chipRestricted: '접근 제한',
  chipConcentrated: '집중 {pct}',
  chipConcentratedHolding: '보유 집중',
  chipCanFreeze: '동결 가능',
  chipNoFreeze: 'NoFreeze 설정',
  chipFrozenDust: '동결 라인, 약 0%',
  chipGlobalFreeze: 'Global Freeze',
  chipDiscontinued: '중단',
  chipRepresented: '기록용 자산',
  chipNoSupply: '유통 공급 없음',
  chipIdentityOk: '도메인 파일에 기재',
  chipIdentityConflict: '기록이 일치하지 않음',
  chipIdentityUnconfirmed: '링크 미확인',
  chipNoDomain: '도메인 표기 없음',
  chipIssuerMissing: '발행자 계정을 찾지 못함',
  andWord: '및',
  nominalStables: '{names}는 액면 1달러',
  meterPool: '풀 {amount}. 막대는 페그를 읽기 전에 쓰는 깊이 기준 {gate}에서 찹니다.',
  meterQuote: '호가 유동성 {amount}. 막대는 가격을 읽기 전에 쓰는 기준 {gate}에서 찹니다. AMM 풀이 아닙니다.',
  meterPegPool: '읽을 수 있는 페그는 현물 대비 {dev}입니다. 눈금은 ±{half} 퍼센트포인트입니다. 3포인트 안은 현물에 가깝습니다. 안전 등급이 아닙니다.',
  meterPegQuote: '호가 가격은 현물 대비 {dev}이며, 읽을 만큼 깊은 시장에서 왔습니다. 눈금은 ±{half} 퍼센트포인트입니다. 3포인트 안은 현물에 가깝습니다. 거래 가격일 뿐이며 안전 등급이 아닙니다.',
  largestHolder: '가장 큰 보유자는 재무 외 공급의 {pct}입니다.',
  legacyMissing: '이 원장에는 이전 종합 표시가 없습니다',
  legacyMark: '이전 {status}',
  detailLiquidityNone: 'XRP, RLUSD, USDV에 대한 AMM 풀이 없습니다. 깊이가 없는 것은 페그가 깨진 것이 아닙니다.',
  detailLiquidityThin: 'AMM 깊이는 약 {amount}로, 페그를 읽기 전 기준 {gate}보다 낮습니다. 얇은 풀은 페그가 깨진 것이 아닙니다.',
  detailLiquidityMeasured: 'AMM 풀은 적어도 {gate}를 보유합니다. 깊이는 담보의 증거가 아닙니다.',
  detailPriceNotMeasured: '이 원자재의 공개 현물 기준이 없어 페그를 만들지 않습니다.',
  detailPegCritical: '신뢰할 수 있는 판독이 현물에서 {half}% 이상 떨어져 있습니다. 측정된 거래 가격 차이이며 금고에 대한 진술이 아닙니다.',
  detailPegWarn: '신뢰할 수 있는 판독이 현물에서 주의 구간 이상, {half}% 미만입니다. 거래 가격일 뿐입니다.',
  detailPegNear: '원장 가격이 현물에 가까운 구간 안에 있습니다. 거래 가격이며 담보의 증거도 안전 등급도 아닙니다.',
  detailPegNotMeasurable: '이 판독으로는 페그를 측정할 수 없습니다. 페그가 없는 것은 페그가 깨진 것이 아닙니다.',
  detailPegNoPrice: 'AMM 풀도 쓸 수 있는 호가창도 없어 페그를 읽지 못합니다. 가격이 없는 것은 페그가 깨진 것이 아닙니다.',
  detailClawback: '발행자는 보유자에게서 토큰을 되돌릴 수 있습니다. 이 표시는 클로백이 일어났다고 말하지 않습니다.',
  detailRequireAuth: '발행자가 각 트러스트라인을 승인해야 토큰을 보유할 수 있습니다. 접근 규칙을 적습니다.',
  detailConcentration: '재무와 풀 밖의 가장 큰 보유자는 재무 외 공급의 {pct}입니다. 구조에 대한 사실이며 진행 중인 동결이 아닙니다.',
  detailCanFreeze: '발행자는 여전히 트러스트라인을 동결할 수 있습니다. 권한이며 이미 일어난 사건이 아닙니다.',
  detailGlobalFreeze: 'Global Freeze가 켜져 있습니다. 토큰은 보유자 사이를 이동할 수 없습니다.',
  detailDiscontinued: '발행자는 이 토큰이 중단되어 상환되지 않는다고 공개했습니다.',
  detailRepresented: '발행자 플랫폼의 기록용 토큰이며 공개 유통이 아닙니다.',
  detailNoSupply: '이 판독의 유통 공급은 0이거나 읽을 수 없었습니다.',
  detailNoFreeze: 'NoFreeze가 설정되어 발행자는 트러스트라인을 동결할 수 없습니다.',
  detailFrozen: '일부 트러스트라인이 개별 동결되어 있습니다. 원장 플래그이며 예측이 아닙니다.',
  detailTransferFee: '토큰이 움직일 때 이전 수수료가 붙습니다. 비용으로 보이며 그것만으로 불리한 사건은 아닙니다.',
  detailIdentityOk: '발행자 계정이 자신의 도메인 파일에 있습니다.',
  detailIdentityConflict: '발행자 기록이 계정과 일치하지 않습니다. 공개 기록의 불일치이며 금고에 대한 판단이 아닙니다.',
  detailIdentityUnconfirmed: '발행자 계정으로 가는 공개 링크가 확인되지 않았습니다.',
  detailNoDomain: '계정은 도메인을 공개하지 않습니다.',
  detailIssuerMissing: '이 판독에서 발행자 계정을 찾지 못했습니다.',
  detailGeneric: '이 줄은 칩에 적힌 공개 판독입니다. 금고 검사가 아닙니다.',
  searchTokens: '토큰 검색',
  oneTokenInTotal: '합계에 토큰 {n}개',
  tokensInTotal: '합계에 토큰 {n}개',
  holdersUnavailable: '보유자 수를 알 수 없는 항목 {n}개.',
  stellarZero: ' Stellar에서 발행 0인 토큰은 목록에 남고 이 합계에서는 빠집니다.',
  stellarPregenerated: ' Horizon 공급에 발행자가 밝힌 사전 발행 잔액이 포함된 토큰은 목록에 남고 이 온스 합계에서는 빠집니다. 이 판독은 그 잔액을 나누지 않습니다.',
  ethSupplySeparate: ' Ethereum 공급은 각자의 카드에 있으며 이 온스 줄에 들어가지 않습니다.',
  notVaultCheck: '금고 검사가 아닙니다.',
  notAdvice: '정보이며 투자 자문이 아닙니다.',
  noTokensYet: '이 판독에는 아직 토큰이 없습니다.',
  legendMeasured: '측정됨',
  legendMeasuredNote: '판독이며 안전 등급이 아님',
  legendFeature: '기능',
  legendFeatureNote: '발행자의 권한',
  legendGap: '결측',
  legendGapNote: '확인되지 않음, 또는 측정할 수 없음',
  legendCritical: '중대',
  legendCriticalNote: '진행 중인 문제, 항상 카드에 표시',
  labelsSummary: '라벨의 의미',
  labelMeasured: '측정됨은 판독을 할 수 있었다는 뜻입니다. 풀 깊이가 약 {gate} 이상, 신뢰할 수 있는 가격이 현물의 {warn}% 안, 또는 발행자가 자신의 xrp-ledger.toml에 있는 경우입니다. 담보의 증거가 아닙니다.',
  labelFeature: '기능은 클로백, 접근 제한, 집중된 보유, 또는 라인을 동결할 수 있는 권한입니다. 보유자가 무엇에 노출되는지를 말합니다. 불리한 사건이 아니고, 위험이 없다는 뜻도 아닙니다.',
  labelGap: '결측은 데이터가 없다는 뜻입니다. 풀이 없는 것은 페그가 깨진 것이 아닙니다. 확인되지 않은 발행자 링크는 사기 판단이 아닙니다.',
  labelCaution: '주의와 중대는 진행 중인 문제나 기록이 어긋날 때만 씁니다. Global Freeze, 중단된 토큰, 현물에서 적어도 {warn}% 떨어진 신뢰할 수 있는 페그, 실제로 동결된 공급, 또는 계정과 다른 발행자 기록입니다. 그 줄은 카드에 남습니다. 비난이 아닙니다.',
  labelNominal: 'RLUSD와 USDV는 액면 1달러로 평가합니다. 발행자가 밝힌 페그이며 준비금 검사가 아닙니다. USDV는 원자재로 다루지 않습니다.',
  labelChainBoundary: 'Solana에서는 xrp-ledger.toml, AMM 풀, 호가창, 이전 종합 표시를 쓸 수 없습니다. 원장의 경계입니다. 실패한 점검이 아닙니다.',
  labelStellarBoundary: 'Stellar에서는 xrp-ledger.toml과 이전 종합 표시를 쓸 수 없습니다. 클래식 자산의 AMM 준비금과 호가창 깊이는 Horizon에서 읽습니다. SEP-41 계약은 그 판독에 들어가지 않으므로 그 줄은 측정되지 않음입니다. 빠진 판독은 0이 아닙니다. 원장의 경계입니다. 실패한 점검이 아닙니다.',
  labelEthBoundary: 'Solana에서는 xrp-ledger.toml, AMM 풀, 호가창, 이전 종합 표시를 쓸 수 없습니다. Stellar에서는 클래식 AMM 준비금과 호가창 깊이를 Horizon에서 읽습니다. SEP-41은 그 판독에서 측정되지 않습니다. Ethereum에서는 AMM과 DEX 유동성, 현물 대비 페그, 보유자, 트러스트라인, 7일 거래량이 측정되지 않습니다. 원장의 경계입니다. 실패한 점검이 아니고 0도 아닙니다.',
  updated: '업데이트',
  refreshFailed: '새로고침 실패',
  snapshotError: '스냅샷 오류',
  loadingSnapshot: 'XRPL의 첫 스냅샷을 읽는 중입니다. 몇 초 후 새로고침하세요.',
  commodities: '원자재',
  allClasses: '모든 분류',
  gold: '금',
  marketActivity: '시장 활동',
  volumeNotMeasured: '7일 거래량은 측정되지 않았습니다.',
  measuredZero: '측정된 0',
  rolling7: '최근 7일 거래량',
  howVolume: '거래량을 재는 방법',
  asOf: '기준',
  latestNews: '최근 뉴스',
  allNews: '모든 뉴스',
  newsForLedger: '이 원장의 뉴스',
  noNewsYet: '이 원장의 항목이 아직 없습니다.',
  todayLine: '오늘: {classes}. 다른 분류는 공개 발행자를 확인할 때까지 원자재 페이지에서 설명합니다.',
  citeAs: '인용',
  vaultTitle: '볼트 준비금',
  vaultInactive: '메인넷에서 아직 활성화되지 않음',
  vaultCounts: 'XRPL 대출 볼트 {vaults} · 브로커 {brokers} · 대출 {loans}',
  vaultBlurb: '볼트 안 자산과 대출, 첫 손실 커버, 손상된 대출.',
  publicAttestation: '공개 증명',
  livePor: '실시간 PoR',
  yesDated: '있음 (날짜 있음)',
  noneFound: '찾지 못함',
  yes: '예',
  no: '아니오',
  trustLineLocking: '트러스트라인 잠금 (XLS-85)',
  enabled: '사용',
  notEnabled: '사용 안 함',
  notRead: '이번 읽기에서는 없음',
  notPublished: '공표되지 않음 / 찾지 못함',
  overdue: '발행자가 밝힌 주기를 지남',
  withinCadence: '발행자가 밝힌 주기 안',
  datedNoCadence: '날짜가 있는 보고는 있음. 발행자는 주기를 밝히지 않음',
  volumeLine: '7일 거래량 {amount}',
  volumeChangeUnknown: '이전 7일 대비 변화는 측정되지 않음',
  volumeUpFromNone: '이전 7일에 측정된 거래가 없다가 증가',
  volumeFlat: '이전 7일과 거의 같음',
  volumeUp: '이전 7일 대비 {pct}% 증가',
  volumeDown: '이전 7일 대비 {pct}% 감소',
  trades: '거래 {n}건',
  thToken: '토큰',
  thLedger: '원장',
  thIssuer: '발행자',
  thReserveDate: '준비금 기준일',
  thReportSigned: '보고서 서명일',
  thEngagement: '업무 유형 (보고서 문구)',
  thFirm: '독립 법인',
  thCadenceDays: '밝힌 주기, 일',
  thNextReport: '다음 보고 예정일',
  thStatus: '상태',
  thCoverage: '보고서가 오늘 공급을 포함하는지 (이 네트워크)',
  thLivePor: '실시간 PoR 피드',
  thSource: '원본 PDF와 SHA-256',
  thField: '항목',
  thCadence: '밝힌 주기',
  thReportDate: '보고서 또는 서한 날짜',
  thFreshness: '신선도 (이 페이지 기준)',
  thBars: '바 또는 배분 조회',
  thChains: '등록된 체인',
  thSha: '원본 PDF SHA-256',
  lookup: '발행자 조회',
  reportPage: '보고서 페이지',
  tableNote: '{asOf} 기준 표입니다. 포함 범위는 네트워크별이며 체인을 더하지 않습니다. 그 네트워크의 수량이 보고서에 없거나 공급을 읽지 못하면 "측정되지 않음"입니다.',
  correctionsLog: '정정 기록',
  datesComputed: '준비금 기준일은 보고서가 측정하는 날입니다. 보고서 서명일은 법인이 서명한 날입니다. 서로 다른 칸입니다. 날짜가 없으면 "공표되지 않음 / 찾지 못함"으로 남습니다. 포함 범위는 네트워크별이며 체인을 더하지 않습니다.',
  navPrimary: '기본',
  menu: '메뉴',
  more: '더보기',
  navApi: 'API',
  readingAsOf: '판독 기준',
  latestSnapshot: '최신 주간 스냅숏',
  refreshPage: '새로고침',
  breadcrumb: '경로',
  homeCrumb: '홈',
  methodology: '방법',
  snapshots: '스냅샷',
  news: '뉴스',
  faq: '질문',
  about: '소개',
  independence: '독립성',
  weeklySnapshots: '주간 스냅샷',
  reports: '보고서',
  state: '상태',
  briefs: '요약',
  learn: '안내',
  alerts: '알림',
  disclaimer: '고지',
  dataLicense: '데이터 라이선스',
  terms: '이용 약관',
  privacy: '개인정보',
  contact: '연락처',
  apiMcp: 'API와 MCP',
  onGlama: 'Glama의 ReserveWatch',
  independent: '독립',
  notAffiliated: 'Ripple, XRPL Foundation, 또는 나열된 토큰 발행자와 제휴하지 않습니다.',
  logoAlt: 'ReserveWatch: 토큰화 자산의 온체인 준비금 현황',
  reportsHeading: '토큰화 원자재 준비금 현황',
  reportsIntro: '날짜가 있는 월간 표입니다. 빠진 수치는 측정되지 않음으로 남고 0으로 저장하지 않습니다. 금고 데이터가 아닙니다.',
  mcpHeading: 'AI 에이전트용 MCP 서버',
  mcpKeyless: '키도 로그인도 없습니다. 모든 도구는 읽기 전용입니다.',
  supplyUnit: '유통',
  bridged: '브리지',
  issuerReportDisclaimer: '발행자가 공표한 보고입니다. ReserveWatch는 어떤 금고도 감사하지 않았습니다.',
  tabAll: '전체',
  ledgerAria: '원장',
  escrowHeading: 'XRPL의 TokenEscrow (allowTrustLineLocking)',
  escrowIntro: '각 행은 발행자 계정의 플래그 allowTrustLineLocking(XLS-85)입니다. 사용은 플래그가 켜진 것이고, 사용 안 함은 플래그를 읽어 꺼져 있던 것입니다. RLUSD는 참조용 결제 자산이며 원자재 토큰이 아닙니다.',
  thIssuerAccount: '발행자 계정',
  thRole: '역할',
  thNote: '주석',
  thOpenClaimable: '열린 청구 가능 잔액',
  claimableHeading: '청구 가능 잔액 (Stellar)',
  claimableIntro: '청구 가능 잔액은 지정한 수신자를 위해 토큰을 잠그는 Stellar의 기본 기능이며, 시간 조건을 둘 수 있습니다.',
  metalGold: '금',
  metalSilver: '은',
  metalPlatinum: '백금',
  metalPalladium: '팔라듐',
  ounce: '온스',
  statusOk: 'OK',
  statusWarn: '주의',
  statusCritical: '중대',
  trackedTokenNote: '추적 중인 XRPL 원자재 토큰.',
  referenceAssetNote: '참조용 결제 자산(원자재 토큰이 아님).',
  claimableAmount: '{count}건 열림 · {amount} {code} 보유',
  clawOn: '이 판독에서 발행자 플래그 auth_clawback_enabled가 켜져 있었습니다.',
  clawOff: '이 판독에서 발행자 플래그 auth_clawback_enabled는 켜져 있지 않았습니다.',
  methodTitle: '판독 라벨 · ReserveWatch',
  methodDesc: '측정된 사실, 발행자 권한, 결측을 진행 중인 문제와 나눕니다. 등급도 준비금 증명도 아닙니다.',
  methodH1: '판독 라벨',
  methodLead: 'ReserveWatch는 측정된 사실, 발행자 권한, 결측을 진행 중인 문제와 나눕니다. 이전 OK, 주의, 중대는 가장 나쁜 원시 점검입니다. 매수·매도 평가도 준비금 증명도 아닙니다.',
  faqTitle: '질문 · ReserveWatch',
  faqDesc: 'ReserveWatch 판독에 대한 평이한 답입니다. 투자 자문도 금고 검사도 아닙니다.',
  faqH1: '자주 묻는 질문',
  faqLead: '이 답은 영어 페이지와 같은 판독을 씁니다. 투자 자문도 금고 검사도 아닙니다.',
  aboutTitle: 'ReserveWatch 소개 · ReserveWatch',
  aboutDesc: 'ReserveWatch가 공개 원장에서 읽는 것과 하지 않는 것. 자문이 아닙니다.',
  aboutH1: 'ReserveWatch 소개',
  aboutLead: 'ReserveWatch는 토큰화 원자재의 공개 원장 데이터를 읽습니다. 금고를 감사하지 않으며 투자 자문을 하지 않습니다.',
  devTitle: 'Commodity API와 MCP · ReserveWatch',
  devDesc: 'XRPL, Solana, Stellar, Ethereum 원자재 판독용 무료 JSON API와 MCP. 공급은 원장별이며 더하지 않습니다.',
  devH1: 'API와 MCP',
  devLead: 'JSON API와 MCP 서버는 무료이며 키가 없습니다. 모든 도구는 읽기 전용입니다. 빠진 수치는 측정되지 않음으로 남습니다.',
  reportsTitle: 'Commodity 준비금 보고서 · ReserveWatch',
  reportsDesc: '토큰화 원자재 준비금의 날짜 표. 공급은 원장별이며 원장끼리 더하지 않습니다. 금고 검사가 아닙니다.',
  reportsH1: '토큰화 원자재 준비금 현황',
  reportsLead: '각 보고서는 원장별 공급을 적습니다. 수치는 원장끼리 더하지 않습니다. 빠진 수치는 측정되지 않음이며 0이 아닙니다.',
  newsTitle: '원자재 뉴스 · ReserveWatch',
  newsDesc: 'ReserveWatch가 쓴 토큰화 원자재 뉴스의 짧은 요약입니다. 출처 제목은 발표된 그대로입니다.',
  newsH1: '토큰화 원자재 뉴스',
  newsArchiveTitle: '뉴스 보관 · ReserveWatch',
  newsArchiveH1: '뉴스 아카이브',
  newsLine: 'ReserveWatch가 쓴 토큰화 원자재 뉴스의 짧은 요약입니다. 각 항목은 출처로 연결됩니다.',
  newsWhy: '왜 중요한가',
  newsSource: '출처',
  newsPrev: '이전 날',
  newsNext: '다음 날',
  newsSee: '보기',
  vaultPageTitle: 'XRPL 볼트 준비금 · ReserveWatch',
  vaultPageDesc: 'XRPL 대출 볼트의 공개 판독. 대출에는 원장상 담보가 없습니다. 금고 검사도 자문도 아닙니다.',
  vaultPageH1: '볼트 준비금',
  vaultPageLead: 'XRPL 대출 볼트의 공개 원장 판독입니다. 대출에는 원장상 담보가 없습니다. ReserveWatch는 금고를 감사하지 않았습니다.',
  tokenTitle: '{code} · {ledger} 원자재 준비금 · ReserveWatch',
  tokenDesc: '{ledger}의 {code}: 공개 공급과 발행자 권한. 금고 검사가 아닙니다.',
  tokenAnswer: '{day} 기준 {name}은 이 공개 판독에서 {supply} {code}입니다. 이전 낱말 {status}는 가장 나쁜 원시 점검이며 매수·매도 평가가 아닙니다.',
  legalGoverns: '고지, 약관, 개인정보, 데이터 라이선스, 연락처, 독립성 페이지는 영어 문안이 기준입니다.',
  figNoPool: 'AMM 풀이 없습니다.',
  figTvl: 'AMM TVL은 약 {amount}{via}.',
  figVia: ' ({quotes} 경유)',
  figNominal: '{names}는 액면 1달러로 평가합니다(발행자가 밝힌 페그이며, 여기서는 확인하지 않습니다).',
  figNoPrice: '원장 위 가격이 없어 페그를 읽지 않았습니다.',
  figPegRaw: '페그를 측정할 수 없습니다. 현물 대비 원시 판독 {pct}는 척도로 쓰지 않습니다.',
  figPegOk: '신뢰할 수 있는 페그는 현물 대비 {pct}.',
  figUnderGate: '풀 TVL이 {gate} 미만이라 페그를 측정하지 않았습니다.',
  figNoSpot: '이 원자재는 현물 대비 가격을 측정하지 않습니다.',
  figNotRead: '이번 실행에서는 시장 데이터를 읽지 않았습니다.',
  volDown: '이전 7일보다 {pct} 감소',
  volFlatShort: '이전 7일과 거의 같음',
  volUpFromZero: '이전 7일에 측정된 거래가 없다가 증가',
  volChangeUnknownShort: '이전 7일 대비 변화는 측정되지 않음',
  volUnknown: '{n}개는 미측정',
  volNoUsd: '{n}개는 USD 가격 없이 거래',
  volLeftOut: '{n}개는 비교에서 제외',
  volMethod: '7일 거래량은 공개 원장 이력을 색인한 XRPL Meta 교환 목록에서 XRP, RLUSD, USDV에 대한 XRPL DEX 체결과 AMM 스왑을 셉니다. 각 행의 크기는 호가 금액이고 가격은 토큰당 호가이므로, 토큰 수량은 호가÷가격입니다. 달러는 그 호가 금액에 호가의 USD 가격을 곱한 값입니다. XRP 다리는 현재 XRP/USD, RLUSD와 USDV는 액면 1달러입니다. 그 스테이블은 호가 자산이지 원자재 토큰이 아닙니다. 토큰당 현물 가격이 있으면 그 가격에서 5배를 넘는 체결은 뺍니다. 뺀 체결이 남긴 체결보다 크면 그 주는 미측정입니다. 주간 변화는 두 주 모두 달러 수치가 있는 토큰만 더합니다. 중간에 잘린 페이지는 미측정이며 0이 아닙니다. 체결이 없는 완전한 목록은 측정된 0이며 경고가 아닙니다.',
  volHistory: '이 거래량 판독보다 먼저 저장한 주간 스냅숏에는 거래량이 없습니다. 공개 교환 목록은 가장 최근 체결만 돌려주므로 그보다 오래된 주는 다시 만들지 않았습니다. 추세는 새 주마다 저장한 최근 7일 달러 합계입니다.',
  endpoints: '접속 주소',
  noteSep41: '이 토큰은 클래식 자산이 아니라 SEP-41 계약입니다. Horizon의 청구 가능 잔액은 조회하지 않았습니다.',
  noteClaimableZero: '측정된 0. Horizon이 열린 청구 가능 잔액을 반환하지 않았습니다.',
  noteClaimableUnread: '청구 가능 잔액을 읽지 않아 합계는 미측정입니다.',
  noteClaimableCap: '목록이 끝나기 전에 페이지 한도에 도달해 합계는 미측정입니다.',
  noteClaimableCount: '열린 청구 가능 잔액 {count}건.',
  projectUnverifiedMeld: '확인되지 않은 발행자. Meld Gold가 공개한 토큰 목록에 없음',
  representedSuffix: '— 기록용 자산',
  discontinuedSuffix: '— 중단',
  unverifiedGoldName: '확인되지 않은 «GOLD» (발행자 rMELD…)',
  pillUnverified: '확인되지 않은 상장',
  pillUnconfirmed: '발행자 연결 미확인',
  newsEmail: '이메일',
  newsButton: '금요일 메일 받기',
  newsHelp: '매주, 무료입니다. 확인 메일을 보냅니다. 확인한 뒤에만 구독됩니다. 언제든 해지할 수 있습니다. 투자 자문이 아닙니다.',
};

export const UI: Record<Locale, Ui> = { en, es, ja, ko };

export function ui(locale: Locale): Ui {
  return UI[locale];
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] == null ? '' : String(vars[key]));
}

const intlLocale = (locale: Locale) => locale === 'en' ? 'en-US' : locale;

export function formatCount(n: number, locale: Locale, digits = 0): string {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}

/** USD display. English stays "$1,234.00" so existing pages do not change. */
export function formatUsd(n: number, locale: Locale, digits = 0): string {
  if (locale === 'en') return '$' + n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

export function formatPct(n: number, locale: Locale, digits = 2): string {
  const body = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(Math.abs(n));
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${body}%`;
}

export function formatWhen(iso: string, locale: Locale): string {
  if (locale === 'en') return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(d) + ' UTC';
}

/** Human Eastern Time, for example "Dec 4, 2026, 1:49 PM ET". The zone label stays ET. */
export function formatReadingEt(iso: string, locale: Locale = 'en'): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return iso;
  const text = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale, {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
  return `${text} ET`;
}

const FRESHNESS: Record<string, keyof Ui> = {
  'Not published / none found': 'notPublished',
  "Overdue per issuer's stated cadence": 'overdue',
  "Within issuer's stated cadence": 'withinCadence',
  'Dated report on file; issuer states no cadence': 'datedNoCadence',
  'Not measured': 'notMeasured',
};

export function metalOunce(locale: Locale, name: 'gold' | 'silver' | 'platinum' | 'palladium', n: number): string {
  const u = ui(locale);
  const label = name === 'gold' ? u.metalGold : name === 'silver' ? u.metalSilver : name === 'platinum' ? u.metalPlatinum : u.metalPalladium;
  const figure = new Intl.NumberFormat(locale === 'en' ? 'en-US' : locale, { maximumFractionDigits: 2 }).format(n);
  return `${label} ${figure} ${u.ounce}`;
}

export function legacyStatusWord(status: string, locale: Locale): string {
  if (locale === 'en') return status.toUpperCase();
  const u = ui(locale);
  const raw = status.toLowerCase();
  if (raw === 'ok') return u.statusOk;
  if (raw === 'warn') return u.statusWarn;
  if (raw === 'critical') return u.statusCritical;
  return status.toUpperCase();
}

export function freshnessText(label: string, locale: Locale): string {
  if (locale === 'en') return label;
  const key = FRESHNESS[label];
  return key ? ui(locale)[key] : label;
}
