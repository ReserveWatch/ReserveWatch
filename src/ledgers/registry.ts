// Commodity tokens on Solana and Stellar. Addresses come from the issuer or a public token list.
// Listed here only. XRPL tokens stay in src/config/tokens.ts. This file does not read the network.

import { GRAMS_PER_TROY_OZ, commodityMeta, type Commodity } from '../config/tokens.js';

export type ChainLedger = 'solana' | 'stellar';

export interface ChainToken {
  id: string;
  ledger: ChainLedger;
  /** Commodity hub slug. */
  classSlug: 'gold' | 'silver' | 'platinum' | 'palladium' | 'other';
  /** Commodity class code. Spot and the ounce line use this. */
  metal: Commodity;
  name: string;
  project: string;
  displayCode: string;
  /** 1 for a gram token, 31.1034768 for one troy ounce. */
  gramsPerToken: number;
  /** Solana mint, Stellar contract id, or classic asset code. */
  address: string;
  /** Classic Stellar issuer account. */
  issuer?: string;
  kind: 'mint' | 'sep41' | 'classic';
  bridged: boolean;
  website: string;
  sourceUrl: string;
  explorerUrl: string;
  notes: string[];
  /**
   * The issuer says the Horizon total includes pregenerated balances this reading does not split.
   * The token stays listed. It is left out of the ounce total.
   */
  pregenerated?: boolean;
  /** Shown when the issuer does not state a weight in grams or troy ounces. */
  unitText?: string;
  /** Title noun when the class name is too broad for a 60-character title, such as zinc. */
  titleMetal?: string;
}

export const CHAIN_TOKENS: ChainToken[] = [
  {
    id: 'solana-paxg',
    ledger: 'solana',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'PAX Gold (PAXG)',
    project: 'Paxos',
    displayCode: 'PAXG',
    gramsPerToken: 31.1034768,
    address: '5GgRAEmv8ZxF2PR5hY72Qs5x1bnQ6UK2RbTPoqJ3wSwW',
    kind: 'mint',
    bridged: false,
    website: 'https://www.paxos.com/pax-gold',
    sourceUrl: 'https://docs.paxos.com/guides/stablecoin/paxg/mainnet',
    explorerUrl: 'https://solscan.io/token/5GgRAEmv8ZxF2PR5hY72Qs5x1bnQ6UK2RbTPoqJ3wSwW',
    notes: [
      'Paxos lists this Solana mint as PAXG on Solana mainnet. Paxos says each token is for one fine troy ounce of gold.',
      'Paxos also publishes a LayerZero OFT store for this mint. ReserveWatch has not checked any vault.',
    ],
  },
  {
    id: 'solana-xaut0',
    ledger: 'solana',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'Tether Gold (XAUT0)',
    project: 'Tether',
    displayCode: 'XAUT0',
    gramsPerToken: 31.1034768,
    address: 'AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P',
    kind: 'mint',
    bridged: true,
    website: 'https://gold.tether.to/',
    sourceUrl: 'https://usdt0.gitbook.io/xaut0/technical-documentation/developer',
    explorerUrl: 'https://solscan.io/token/AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P',
    notes: [
      'Tether\'s XAUt0 docs list this address as the Solana token for the LayerZero OFT form of Tether Gold.',
      'It is a bridged representation. ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'solana-xaum',
    ledger: 'solana',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'Matrixdock Gold (XAUm)',
    project: 'Matrixdock',
    displayCode: 'XAUm',
    gramsPerToken: 31.1034768,
    address: '5aLhp9VnUEKcsdtkfsf2DUgpJfomx7GmYVny24dHUZoB',
    kind: 'mint',
    bridged: false,
    website: 'https://www.matrixdock.com/',
    sourceUrl: 'https://www.matrixdock.com/xaum',
    explorerUrl: 'https://solscan.io/token/5aLhp9VnUEKcsdtkfsf2DUgpJfomx7GmYVny24dHUZoB',
    notes: [
      'Matrixdock lists this mint for XAUm. Matrixdock says each token stands for one troy ounce of gold.',
      'ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'solana-dgld',
    ledger: 'solana',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'DGLD',
    project: 'Gold Token SA',
    displayCode: 'DGLD',
    gramsPerToken: 31.1034768,
    address: 'dg1dmo6NZNagkwB6EAfUeaco6CFXFLRhb1KCrsqXTVz',
    kind: 'mint',
    bridged: false,
    website: 'https://dgld.ch/',
    sourceUrl: 'https://dgld.ch/',
    explorerUrl: 'https://solscan.io/token/dg1dmo6NZNagkwB6EAfUeaco6CFXFLRhb1KCrsqXTVz',
    notes: [
      'Gold Token SA lists this mint on dgld.ch as the Solana Token-2022 deployment. The issuer says supply on Solana is native, not bridged from Ethereum.',
      'The issuer says each token maps to one fine troy ounce. ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'solana-vnxau',
    ledger: 'solana',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'VNX Gold (VNXAU)',
    project: 'VNX',
    displayCode: 'VNXAU',
    gramsPerToken: 1,
    address: '9TPL8droGJ7jThsq4momaoz6uhTcvX2SeMqipoPmNa8R',
    kind: 'mint',
    bridged: false,
    website: 'https://vnx.li/',
    sourceUrl: 'https://vnx.gitbook.io/vnx-platform/vnx-gold/token-details',
    explorerUrl: 'https://solscan.io/token/9TPL8droGJ7jThsq4momaoz6uhTcvX2SeMqipoPmNa8R',
    notes: [
      'VNX lists this Solana address for VNX Gold. VNX says one token is one gram of gold.',
      'ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-xaum',
    ledger: 'stellar',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'Matrixdock Gold (XAUm)',
    project: 'Matrixdock',
    displayCode: 'XAUm',
    gramsPerToken: 31.1034768,
    address: 'CC2RBGYNCFBCVENIDL5BFBWPH4OUZM2UA3OD2K2N54GLMWCC4KWPVAGO',
    kind: 'sep41',
    bridged: false,
    website: 'https://www.matrixdock.com/',
    sourceUrl: 'https://www.matrixdock.com/xaum',
    explorerUrl: 'https://stellar.expert/explorer/public/contract/CC2RBGYNCFBCVENIDL5BFBWPH4OUZM2UA3OD2K2N54GLMWCC4KWPVAGO',
    notes: [
      'Matrixdock lists this contract in its stellar.toml (matrixdock.com/.well-known/stellar.toml). It is a SEP-41 token.',
      'The published contract has forced transfer, a blocklist, a timelocked upgrade, and Owner, Operator, and Revoker roles. Those are issuer controls, not an event.',
      'Matrixdock says each token stands for one troy ounce. ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-vnxau',
    ledger: 'stellar',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'VNX Gold (VNXAU)',
    project: 'VNX',
    displayCode: 'VNXAU',
    gramsPerToken: 1,
    address: 'VNXAU',
    issuer: 'GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3',
    kind: 'classic',
    bridged: false,
    website: 'https://vnx.li/',
    sourceUrl: 'https://vnx.gitbook.io/vnx-platform/vnx-gold/token-details',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/VNXAU-GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3',
    notes: [
      'VNX lists this classic Stellar asset as VNX Gold. VNX says one token is one gram of gold. The token-details page names Stellar as VNXAU issued by GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3.',
      'The issuer account\'s home domain on Horizon is vnx.li. vnx.li does not publish a stellar.toml. Horizon returns 0 for authorized balances, liquidity-pool balances, claimable balances, and contract balances, and num_contracts is 0. That is 0 issued on this classic asset. It is not a balance hiding on a Stellar Asset Contract under another code.',
      'ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-assetiko-xaua',
    ledger: 'stellar',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'Assetiko Gold',
    project: 'Assetiko',
    displayCode: 'XAUa',
    gramsPerToken: 31.1034768,
    address: 'XAUa',
    issuer: 'GB2I4YQVCMSKOFRAQYPRNLMCTGMO7OKHQ4YOBSDJ77BG2MYZYNET27YE',
    kind: 'classic',
    bridged: false,
    website: 'https://gold.assetiko.com/',
    sourceUrl: 'https://gold.assetiko.com/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/XAUa-GB2I4YQVCMSKOFRAQYPRNLMCTGMO7OKHQ4YOBSDJ77BG2MYZYNET27YE',
    notes: [
      'Assetiko lists this classic Stellar asset as XAUa, issuer GB2I4YQVCMSKOFRAQYPRNLMCTGMO7OKHQ4YOBSDJ77BG2MYZYNET27YE, in its stellar.toml (gold.assetiko.com/.well-known/stellar.toml). The issuer account\'s home domain is gold.assetiko.com.',
      'Assetiko says native Stellar XAUa and native XRPL XAUa are separate network assets under the same product framework and are not automatically interchangeable on-chain. The XRPL XAUa is tracked separately as Assetiko XAUa on the XRP Ledger.',
      'Assetiko describes its reserve as a diversified reserve portfolio that may include allocated physical gold, gold ETFs, gold certificates, cash and cash-equivalent assets, not only physical gold. That is the issuer\'s own statement.',
      'Assetiko says each XAUa is intended to represent one fine troy ounce of gold exposure. ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-wisdomtree-gold',
    ledger: 'stellar',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'WisdomTree Gold Token',
    project: 'WisdomTree',
    displayCode: 'GOLD',
    gramsPerToken: GRAMS_PER_TROY_OZ,
    address: 'GOLD',
    issuer: 'GCK75CK3VX5L4ZLSD7HHNVA4L3LKGIAYWLCZO2IBNGOFTBV3HJBE2MPJ',
    kind: 'classic',
    bridged: false,
    website: 'https://www.wisdomtreeprime.com/',
    sourceUrl: 'https://stellar.wisdomtree.com/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/GOLD-GCK75CK3VX5L4ZLSD7HHNVA4L3LKGIAYWLCZO2IBNGOFTBV3HJBE2MPJ',
    notes: [
      'WisdomTree lists GOLD, issuer GCK75CK3VX5L4ZLSD7HHNVA4L3LKGIAYWLCZO2IBNGOFTBV3HJBE2MPJ, in stellar.wisdomtree.com/.well-known/stellar.toml. The issuer account\'s home domain is stellar.wisdomtree.com. The file sets anchor_asset_type to commodity.',
      'WisdomTree\'s Gold Token document says each Gold Token represents ownership of a one-troy ounce portion of an LBMA gold bar. That is the issuer\'s statement. ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-zeam-xauz',
    ledger: 'stellar',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'Zeam Gold',
    project: 'Zeam',
    displayCode: 'XAUZ',
    gramsPerToken: GRAMS_PER_TROY_OZ,
    address: 'XAUZ',
    issuer: 'GD3MMNHD5U5H732GTLYO7DZVUNGPVP462KVNFO4HALNPP6C7ESQAGOLD',
    kind: 'classic',
    bridged: false,
    website: 'https://zeam.money/',
    sourceUrl: 'https://zeam.money/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/XAUZ-GD3MMNHD5U5H732GTLYO7DZVUNGPVP462KVNFO4HALNPP6C7ESQAGOLD',
    notes: [
      'Zeam lists XAUZ, issuer GD3MMNHD5U5H732GTLYO7DZVUNGPVP462KVNFO4HALNPP6C7ESQAGOLD, in zeam.money/.well-known/stellar.toml. The issuer account\'s home domain is zeam.money.',
      'Zeam says Zeam Gold is backed by Pax Gold (PAXG) and Tether Gold (XAUT), and that it is expressed in troy ounces. The same stellar.toml sets anchor_asset_type to crypto. That is the issuer\'s statement. ReserveWatch has not checked that backing.',
    ],
  },
  {
    id: 'stellar-unitedcoin-ucc',
    ledger: 'stellar',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'United Coin Gold',
    project: 'United Coin',
    displayCode: 'UCC',
    gramsPerToken: GRAMS_PER_TROY_OZ / 480,
    address: 'UCC',
    issuer: 'GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
    kind: 'classic',
    bridged: false,
    website: 'https://unitedcoin.cc/',
    sourceUrl: 'https://unitedcoin.cc/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/UCC-GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
    notes: [
      'United Coin lists UCC, issuer GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2, in unitedcoin.cc/.well-known/stellar.toml. The issuer account\'s home domain is unitedcoin.cc. The file sets anchor_asset_type to commodity and anchor_asset to XAU/480.',
      'ReserveWatch reads XAU/480 as one token per 1/480 troy ounce, which is one grain. That reading comes from the issuer\'s anchor_asset field. The issuer says physical gold redemption starts at a 400 troy ounce bar. ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-unitedcoin-ucs',
    ledger: 'stellar',
    classSlug: 'silver',
    metal: 'XAG',
    name: 'United Coin Sterling',
    project: 'United Coin',
    displayCode: 'UCS',
    gramsPerToken: GRAMS_PER_TROY_OZ / 480,
    address: 'UCS',
    issuer: 'GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
    kind: 'classic',
    bridged: false,
    website: 'https://unitedcoin.cc/',
    sourceUrl: 'https://unitedcoin.cc/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/UCS-GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
    notes: [
      'United Coin lists UCS as United Coin Sterling, issuer GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2, in unitedcoin.cc/.well-known/stellar.toml. The issuer account\'s home domain is unitedcoin.cc. The file sets anchor_asset_type to commodity and anchor_asset to XAG/480.',
      'ReserveWatch reads XAG/480 as one token per 1/480 troy ounce of silver. That reading comes from the issuer\'s anchor_asset field. The issuer says physical silver redemption starts at a 400 troy ounce bar. ReserveWatch has not checked the silver.',
    ],
  },
  {
    id: 'stellar-mintx-gold',
    ledger: 'stellar',
    classSlug: 'gold',
    metal: 'XAU',
    name: 'MINTX Gold',
    project: 'MINTX',
    displayCode: 'GOLD',
    gramsPerToken: 1,
    address: 'GOLD',
    issuer: 'GBC5ZGK6MQU3XG5Y72SXPA7P5R5NHYT2475SNEJB2U3EQ6J56QLVGOLD',
    kind: 'classic',
    bridged: false,
    website: 'https://mintx.co/',
    sourceUrl: 'https://mintx.co/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/GOLD-GBC5ZGK6MQU3XG5Y72SXPA7P5R5NHYT2475SNEJB2U3EQ6J56QLVGOLD',
    pregenerated: true,
    notes: [
      'MINTX lists GOLD, issuer GBC5ZGK6MQU3XG5Y72SXPA7P5R5NHYT2475SNEJB2U3EQ6J56QLVGOLD, in mintx.co/.well-known/stellar.toml. The issuer account\'s home domain is mintx.co. MINTX says 1 GOLD equals 1 gram of gold.',
      'MINTX says on its audit page that pregenerated tokens in distribution accounts are not client circulation. This page shows the Horizon total, which includes those balances. ReserveWatch does not split them, so the token stays out of the ounce total. ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-mintx-slvr',
    ledger: 'stellar',
    classSlug: 'silver',
    metal: 'XAG',
    name: 'MINTX Silver',
    project: 'MINTX',
    displayCode: 'SLVR',
    gramsPerToken: 1,
    address: 'SLVR',
    issuer: 'GBZVELEQD3WBN3R3VAG64HVBDOZ76ZL6QPLSFGKWPFED33Q3234NSLVR',
    kind: 'classic',
    bridged: false,
    website: 'https://mintx.co/',
    sourceUrl: 'https://mintx.co/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/SLVR-GBZVELEQD3WBN3R3VAG64HVBDOZ76ZL6QPLSFGKWPFED33Q3234NSLVR',
    pregenerated: true,
    notes: [
      'MINTX lists SLVR, issuer GBZVELEQD3WBN3R3VAG64HVBDOZ76ZL6QPLSFGKWPFED33Q3234NSLVR, in mintx.co/.well-known/stellar.toml. The issuer account\'s home domain is mintx.co. MINTX says 1 SLVR equals 1 gram of silver.',
      'MINTX says on its audit page that pregenerated tokens in distribution accounts are not client circulation. This page shows the Horizon total, which includes those balances. ReserveWatch does not split them, so the token stays out of the ounce total. ReserveWatch has not checked the silver.',
    ],
  },
  {
    id: 'stellar-mintx-plat',
    ledger: 'stellar',
    classSlug: 'platinum',
    metal: 'XPT',
    name: 'MINTX Platinum',
    project: 'MINTX',
    displayCode: 'PLAT',
    gramsPerToken: 1,
    address: 'PLAT',
    issuer: 'GBIMVJJJOTAKJYWJIY5YEXDZ4QIWQZLRJ4BXVHKH6EXWQ3WAEYBTPLAT',
    kind: 'classic',
    bridged: false,
    website: 'https://mintx.co/',
    sourceUrl: 'https://mintx.co/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/PLAT-GBIMVJJJOTAKJYWJIY5YEXDZ4QIWQZLRJ4BXVHKH6EXWQ3WAEYBTPLAT',
    pregenerated: true,
    notes: [
      'MINTX lists PLAT, issuer GBIMVJJJOTAKJYWJIY5YEXDZ4QIWQZLRJ4BXVHKH6EXWQ3WAEYBTPLAT, in mintx.co/.well-known/stellar.toml. The issuer account\'s home domain is mintx.co. MINTX says 1 PLAT equals 1 gram of platinum.',
      'MINTX says on its audit page that pregenerated tokens in distribution accounts are not client circulation. This page shows the Horizon total, which includes those balances. ReserveWatch does not split them, so the token stays out of the ounce total. ReserveWatch has not checked the platinum.',
    ],
  },
  {
    id: 'stellar-mintx-pall',
    ledger: 'stellar',
    classSlug: 'palladium',
    metal: 'XPD',
    name: 'MINTX Palladium',
    project: 'MINTX',
    displayCode: 'PALL',
    gramsPerToken: 1,
    address: 'PALL',
    issuer: 'GCQ5ZYECTNYW6BZ47AZN6M5BXKV7ZZ24XPNHPSYZVUDVK7CIITOMPALL',
    kind: 'classic',
    bridged: false,
    website: 'https://mintx.co/',
    sourceUrl: 'https://mintx.co/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/PALL-GCQ5ZYECTNYW6BZ47AZN6M5BXKV7ZZ24XPNHPSYZVUDVK7CIITOMPALL',
    pregenerated: true,
    notes: [
      'MINTX lists PALL, issuer GCQ5ZYECTNYW6BZ47AZN6M5BXKV7ZZ24XPNHPSYZVUDVK7CIITOMPALL, in mintx.co/.well-known/stellar.toml. The issuer account\'s home domain is mintx.co. MINTX says 1 PALL equals 1 gram of palladium.',
      'MINTX says on its audit page that pregenerated tokens in distribution accounts are not client circulation. This page shows the Horizon total, which includes those balances. ReserveWatch does not split them, so the token stays out of the ounce total. ReserveWatch has not checked the palladium.',
    ],
  },
  {
    id: 'stellar-mintx-zinc',
    ledger: 'stellar',
    classSlug: 'other',
    metal: 'OTHER',
    name: 'MINTX Zinc',
    project: 'MINTX',
    displayCode: 'ZINC',
    gramsPerToken: 0,
    address: 'ZINC',
    issuer: 'GBUFGJH3XHG25FM3BZVFWKUAYTNF4MP7XVMQ7VL6EWWM2ZSHYW44ZINC',
    kind: 'classic',
    bridged: false,
    website: 'https://mintx.co/',
    sourceUrl: 'https://mintx.co/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/ZINC-GBUFGJH3XHG25FM3BZVFWKUAYTNF4MP7XVMQ7VL6EWWM2ZSHYW44ZINC',
    pregenerated: true,
    titleMetal: 'zinc',
    unitText: '1 token = 1 kilogram of zinc, as MINTX states. ReserveWatch does not convert that into troy ounces.',
    notes: [
      'MINTX lists ZINC, issuer GBUFGJH3XHG25FM3BZVFWKUAYTNF4MP7XVMQ7VL6EWWM2ZSHYW44ZINC, in mintx.co/.well-known/stellar.toml. The issuer account\'s home domain is mintx.co. MINTX says 1 ZINC equals 1 kilogram of zinc.',
      'MINTX says on its audit page that pregenerated tokens in distribution accounts are not client circulation. This page shows the Horizon total, which includes those balances. ReserveWatch does not split them. There is no public zinc spot feed on this page, so price versus spot is not measured. ReserveWatch has not checked the zinc.',
    ],
  },
  {
    id: 'stellar-mintx-copr',
    ledger: 'stellar',
    classSlug: 'other',
    metal: 'COPPER',
    name: 'MINTX Copper',
    project: 'MINTX',
    displayCode: 'COPR',
    gramsPerToken: 0,
    address: 'COPR',
    issuer: 'GAT5LLUAOD7TB7CEDAAUW3BZTJK7YZV6CPAI6MIQFCKVMJ2OJWWHCOPR',
    kind: 'classic',
    bridged: false,
    website: 'https://mintx.co/',
    sourceUrl: 'https://mintx.co/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/COPR-GAT5LLUAOD7TB7CEDAAUW3BZTJK7YZV6CPAI6MIQFCKVMJ2OJWWHCOPR',
    pregenerated: true,
    titleMetal: 'copper',
    unitText: '1 token = 1 kilogram of copper, as MINTX states. ReserveWatch does not convert that into pounds or troy ounces.',
    notes: [
      'MINTX lists COPR, issuer GAT5LLUAOD7TB7CEDAAUW3BZTJK7YZV6CPAI6MIQFCKVMJ2OJWWHCOPR, in mintx.co/.well-known/stellar.toml. The issuer account\'s home domain is mintx.co. The file names the organization SecureLC Limited, doing business as MINTX. MINTX says 1 COPR equals 1 kilogram of copper.',
      'Horizon reports a round authorized balance. MINTX says on its audit page that pregenerated tokens in distribution accounts are not client circulation. This page shows the Horizon total, which includes those balances, the same way the other MINTX tokens are shown. ReserveWatch does not split them. There is no public copper spot feed on this page, so price versus spot is not measured. ReserveWatch has not checked the copper.',
    ],
  },
  {
    id: 'stellar-unitedcoin-ucr',
    ledger: 'stellar',
    classSlug: 'other',
    metal: 'OIL',
    name: 'United Coin Crude',
    project: 'United Coin',
    displayCode: 'UCR',
    gramsPerToken: 0,
    address: 'UCR',
    issuer: 'GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
    kind: 'classic',
    bridged: false,
    website: 'https://unitedcoin.cc/',
    sourceUrl: 'https://unitedcoin.cc/.well-known/stellar.toml',
    explorerUrl: 'https://stellar.expert/explorer/public/asset/UCR-GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
    titleMetal: 'crude oil',
    unitText: '1 token = 1 gallon of crude oil, as United Coin states. The same file says 42 gallons make one barrel. ReserveWatch does not convert the token count into barrels.',
    notes: [
      'United Coin lists UCR, issuer GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2, in unitedcoin.cc/.well-known/stellar.toml. The issuer account\'s home domain is unitedcoin.cc. The file names the organization RePUBLIK Ecosystems. It sets anchor_asset_type to commodity and anchor_asset to OIL/42, and the redemption line says 1 gallon equals 1 UCR and 42 gallons make one barrel.',
      'There is no public crude-oil spot feed on this page, so price versus spot is not measured. ReserveWatch has not checked the oil.',
    ],
  },
];

export const chainTokenById = (id: string) => CHAIN_TOKENS.find(t => t.id === id);

/**
 * Name plus display code, once. A name that already contains the code as a whole
 * word is left as it is: "PAX Gold (PAXG)", "Assetiko XAUa", "Meld Gold GLD",
 * "DGLD", "BPG XAU (GateHub)". A shorter code is not treated as present inside a
 * longer one, so "XAU" does not match "XAUa" or "XAUT".
 */
export function nameWithCode(name: string, code: string): string {
  if (!name) return name;
  if (!code) return name;
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`(?:^|[^A-Za-z0-9])${escaped}(?:$|[^A-Za-z0-9])`).test(name)) return name;
  return `${name} (${code})`;
}

/** Tokens whose commodity hub is `slug`. */
export const chainTokensByClass = (slug: string) => CHAIN_TOKENS.filter(token => token.classSlug === slug);

/** English token-page title. Includes "commodity" and stays within 60 characters. */
export function chainTokenTitle(token: ChainToken): string {
  const ledger = token.ledger === 'solana' ? 'Solana' : 'Stellar';
  const shared = CHAIN_TOKENS.some(item => item.id !== token.id && item.ledger === token.ledger && item.displayCode === token.displayCode);
  if (shared) return `${token.project} ${token.displayCode} commodity token on ${ledger} · ReserveWatch`;
  const metal = token.titleMetal ?? commodityMeta(token.metal).name;
  return `${token.displayCode} ${metal} commodity token on ${ledger} · ReserveWatch`;
}
