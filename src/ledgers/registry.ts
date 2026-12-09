// Commodity tokens on Solana and Stellar. Addresses come from the issuer or a public token list.
// Listed here only. XRPL tokens stay in src/config/tokens.ts. This file does not read the network.

export type ChainLedger = 'solana' | 'stellar';

export interface ChainToken {
  id: string;
  ledger: ChainLedger;
  /** Commodity hub slug. Every token in this file is gold. */
  classSlug: 'gold';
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
}

export const CHAIN_TOKENS: ChainToken[] = [
  {
    id: 'solana-paxg',
    ledger: 'solana',
    classSlug: 'gold',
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
      'VNX lists this classic Stellar asset as VNX Gold. VNX says one token is one gram of gold.',
      'ReserveWatch has not checked the gold.',
    ],
  },
  {
    id: 'stellar-assetiko-xaua',
    ledger: 'stellar',
    classSlug: 'gold',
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

/** Tokens whose commodity hub is `slug`. Silver and the other classes are empty until one is listed. */
export const chainTokensByClass = (slug: string) => CHAIN_TOKENS.filter(token => token.classSlug === slug);
