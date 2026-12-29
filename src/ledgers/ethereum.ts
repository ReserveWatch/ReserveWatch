// Ethereum commodity tokens: PAXG and XAUT. Addresses come from each issuer's own published list.
// Reads totalSupply and the issuer controls the contract exposes through public JSON-RPC, with
// fallbacks. One endpoint's failure does not throw. Nothing here checks a vault.

export interface EthToken {
  id: string;
  ledger: 'ethereum';
  classSlug: 'gold' | 'silver';
  name: string;
  project: string;
  displayCode: string;
  /** 31.1034768 for one troy ounce. */
  gramsPerToken: number;
  address: string;
  website: string;
  /** Issuer page that lists this contract address. */
  sourceUrl: string;
  /** Exact words on that page next to the address. */
  sourceQuote: string;
  explorerUrl: string;
  barLookupUrl: string;
  /** Read-only calls for the issuer controls this contract exposes. */
  controls: EthControlSpec;
  notes: string[];
}

export interface EthControlSpec {
  /** paused() returns bool. */
  paused: boolean;
  /** owner() returns address. */
  owner: boolean;
  /** supplyControl() returns address. */
  supplyControl: boolean;
  /** Proxy storage layout used to read the upgrade admin and implementation. */
  proxy: 'zeppelinos' | 'eip1967';
  /** A per-address restriction the contract exposes, named as the contract names it. */
  restriction: { fn: string; selector: string; label: string } | null;
  /** Address whose balance is a bridge lock, when the bridge or issuer publishes one. */
  lockAddress?: { address: string; label: string; sourceUrl: string; heading?: string; sourceName?: string };
}

export const ETH_TOKENS: EthToken[] = [
  {
    id: 'ethereum-paxg',
    ledger: 'ethereum',
    classSlug: 'gold',
    name: 'PAX Gold (PAXG)',
    project: 'Paxos',
    displayCode: 'PAXG',
    gramsPerToken: 31.1034768,
    address: '0x45804880De22913dAFE09f4980848ECE6EcbAf78',
    website: 'https://www.paxos.com/pax-gold',
    sourceUrl: 'https://docs.paxos.com/guides/stablecoin/paxg/mainnet',
    sourceQuote: 'Paxos developer docs, PAXG mainnet token addresses: "Ethereum Mainnet 0x45804880De22913dAFE09f4980848ECE6EcbAf78". The KPMG report as of November 30, 2026 names the same contract for "Blockchain Ethereum".',
    explorerUrl: 'https://etherscan.io/token/0x45804880De22913dAFE09f4980848ECE6EcbAf78',
    barLookupUrl: 'https://paxg.com',
    controls: {
      paused: true,
      owner: true,
      supplyControl: true,
      proxy: 'zeppelinos',
      restriction: { fn: 'isFrozen(address)', selector: '0xe5839836', label: 'Address freeze (isFrozen)' },
      lockAddress: {
        address: '0x8dbd24ef49af488060c91c754806faee42922f8e',
        heading: 'Axelar token manager (Ethereum lock)',
        label: 'PAXG held by the token manager Axelar\'s published Interchain Token Factory and Interchain Token Service return for the Paxos contract. Axelar describes a canonical token as locked on its home chain. This lock is for Axelar transfers of this token, not only to the XRP Ledger. It is part of the Ethereum supply above.',
        sourceUrl: 'https://docs.axelar.dev/its/how-it-works/concepts',
        sourceName: 'Axelar\'s Interchain Token Service docs',
      },
    },
    notes: [
      'Paxos\'s report says its terms provide one troy ounce of gold for each PAXG redeemable token outstanding.',
      'Paxos also lists PAXG on Solana and Base. Axelar lists a bridged PAXG on the XRP Ledger. Each network is read and shown on its own. Supplies are not added together. The Axelar token-manager balance is a separate line and is not added to the XRP Ledger supply.',
      'ReserveWatch has not checked any vault.',
    ],
  },
  {
    id: 'ethereum-xaut',
    ledger: 'ethereum',
    classSlug: 'gold',
    name: 'Tether Gold (XAUT)',
    project: 'Tether',
    displayCode: 'XAUT',
    gramsPerToken: 31.1034768,
    address: '0x68749665FF8D2d112Fa859AA293F07A622782F38',
    website: 'https://gold.tether.to/',
    sourceUrl: 'https://tether.to/en/supported-protocols/',
    sourceQuote: 'Tether supported protocols, Ethereum Network: "XAU₮ contract address: https://etherscan.io/token/0x68749665FF8D2d112Fa859AA293F07A622782F38".',
    explorerUrl: 'https://etherscan.io/token/0x68749665FF8D2d112Fa859AA293F07A622782F38',
    barLookupUrl: 'https://gold.tether.to/en/transparency',
    controls: {
      paused: false,
      owner: true,
      supplyControl: false,
      proxy: 'eip1967',
      restriction: { fn: 'isBlocked(address)', selector: '0xfbac3951', label: 'Address blocklist (isBlocked)' },
      lockAddress: {
        address: '0xb9c2321BB7D0Db468f570D10A424d1Cc8EFd696C',
        label: 'XAUt0 OFT Adapter (XAUT locked for the LayerZero XAUt0 form on other networks)',
        sourceUrl: 'https://usdt0.gitbook.io/xaut0/technical-documentation/developer',
      },
    },
    notes: [
      'Tether Gold\'s reserves report says there is one fine troy ounce of gold in the Gold Reserves for each XAU₮ token.',
      'XAUt0 on Solana and other networks is the LayerZero OFT form. Tether\'s XAUt0 docs name the Ethereum OFT Adapter. XAUT held by that adapter is shown on its own line and is not added to any other network.',
      'ReserveWatch has not checked any vault.',
    ],
  },
  {
    id: 'ethereum-xagm',
    ledger: 'ethereum',
    classSlug: 'silver',
    name: 'Matrixdock Silver (XAGm)',
    project: 'Matrixdock',
    displayCode: 'XAGm',
    gramsPerToken: 31.1034768,
    address: '0x123ffe0a3C62878dcbee2742227dc8990058d9E1',
    website: 'https://www.matrixdock.com/xagm',
    sourceUrl: 'https://www.matrixdock.com/transparency/underlying-assets?type=xagm',
    sourceQuote: 'Matrixdock underlying-assets page for XAGm: "View token contract". The Ethereum icon on that page links to https://etherscan.io/token/0x123ffe0a3C62878dcbee2742227dc8990058d9E1.',
    explorerUrl: 'https://etherscan.io/token/0x123ffe0a3C62878dcbee2742227dc8990058d9E1',
    barLookupUrl: 'https://www.matrixdock.com/transparency/underlying-assets?type=xagm',
    controls: {
      paused: false,
      owner: true,
      supplyControl: false,
      proxy: 'eip1967',
      restriction: null,
    },
    notes: [
      'This page reads Ethereum totalSupply only. Matrixdock also links a Sui contract from the same page. ReserveWatch does not read Sui, and the Ethereum supply is not added to any other network.',
      'Matrixdock says one XAGm initially represents one fine troy ounce of silver, and that ozPerToken can change. This page shows the token count. It does not convert that count into ounces.',
      'ReserveWatch has not checked any vault.',
    ],
  },
];

export const ethTokenById = (id: string) => ETH_TOKENS.find(token => token.id === id);

export interface EthControls {
  paused: boolean | null;
  owner: string | null;
  supplyControl: string | null;
  proxyAdmin: string | null;
  implementation: string | null;
  /** True when the per-address restriction function answered a call. */
  restrictionReadable: boolean | null;
  lockBalance: number | null;
}

export interface EthReading {
  id: string;
  ledger: 'ethereum';
  name: string;
  displayCode: string;
  address: string;
  decimals: number | null;
  supply: number | null;
  blockNumber: number | null;
  controls: EthControls;
  rpcHost: string;
  updatedAt: string;
  error?: string;
}

export type EthFetch = (url: string, init?: RequestInit) => Promise<Response>;

const SELECTOR = {
  totalSupply: '0x18160ddd',
  decimals: '0x313ce567',
  paused: '0x5c975abb',
  owner: '0x8da5cb5b',
  supplyControl: '0x4a254dfe',
  balanceOf: '0x70a08231',
} as const;
const SLOTS = {
  zeppelinos: {
    implementation: '0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3',
    admin: '0x10d6a54a4754c8869d6886b5f5d7fbfa5b4522237ea5c60d11bc4e7a1ff9390b',
  },
  eip1967: {
    implementation: '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',
    admin: '0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103',
  },
} as const;

export const ETHEREUM_PUBLIC_RPCS = ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org', 'https://1rpc.io/eth'];

/** ETHEREUM_RPC_URL first (comma-separated allowed), then the public fallbacks. */
export function ethereumEndpoints(env: NodeJS.ProcessEnv = process.env): string[] {
  const own = (env.ETHEREUM_RPC_URL || '').split(',').map(u => u.trim()).filter(u => /^https:\/\//.test(u));
  return [...new Set([...own, ...ETHEREUM_PUBLIC_RPCS])];
}

export function hexToBigInt(hex: string): bigint {
  const clean = String(hex || '').replace(/^0x/, '');
  return clean ? BigInt('0x' + clean) : 0n;
}

export function hexToAddress(hex: string): string | null {
  const clean = String(hex || '').replace(/^0x/, '').padStart(64, '0');
  const addr = clean.slice(-40);
  return /^0+$/.test(addr) ? null : '0x' + addr;
}

/** Exact decimal string, then Number. Supply stays well below 2^53 at token scale. */
export function unitsToNumber(raw: bigint, decimals: number): number {
  const base = 10n ** BigInt(decimals);
  const whole = raw / base;
  const frac = (raw % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return Number(frac ? `${whole}.${frac}` : `${whole}`);
}

const pad32 = (address: string) => address.replace(/^0x/, '').toLowerCase().padStart(64, '0');

async function rpcCall(fetchImpl: EthFetch, url: string, method: string, params: unknown[]): Promise<string> {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json() as { result?: string; error?: { message?: string } };
  if (body.error) throw Object.assign(new Error(body.error.message || 'rpc error'), { revert: /revert/i.test(body.error.message || '') });
  if (typeof body.result !== 'string') throw new Error('no result');
  return body.result;
}

/** One endpoint at a time. A revert is an answer (the function is not there), not an endpoint failure. */
async function readOne(token: EthToken, fetchImpl: EthFetch, url: string, now: string): Promise<EthReading> {
  const call = (data: string) => rpcCall(fetchImpl, url, 'eth_call', [{ to: token.address, data }, 'latest']);
  const optional = async (data: string) => {
    try { return await call(data); } catch (e) { if ((e as { revert?: boolean }).revert) return null; throw e; }
  };
  const [supplyHex, decHex, blockHex] = await Promise.all([
    call(SELECTOR.totalSupply), call(SELECTOR.decimals), rpcCall(fetchImpl, url, 'eth_blockNumber', []),
  ]);
  const decimals = Number(hexToBigInt(decHex));
  const spec = token.controls;
  const slots = SLOTS[spec.proxy];
  const [paused, owner, supplyControl, impl, admin, restriction, lock] = await Promise.all([
    spec.paused ? optional(SELECTOR.paused) : Promise.resolve(null),
    spec.owner ? optional(SELECTOR.owner) : Promise.resolve(null),
    spec.supplyControl ? optional(SELECTOR.supplyControl) : Promise.resolve(null),
    rpcCall(fetchImpl, url, 'eth_getStorageAt', [token.address, slots.implementation, 'latest']),
    rpcCall(fetchImpl, url, 'eth_getStorageAt', [token.address, slots.admin, 'latest']),
    spec.restriction ? optional(spec.restriction.selector + pad32('0x0')) : Promise.resolve(null),
    spec.lockAddress ? optional(SELECTOR.balanceOf + pad32(spec.lockAddress.address)) : Promise.resolve(null),
  ]);
  return {
    id: token.id, ledger: 'ethereum', name: token.name, displayCode: token.displayCode, address: token.address,
    decimals, supply: unitsToNumber(hexToBigInt(supplyHex), decimals), blockNumber: Number(hexToBigInt(blockHex)),
    controls: {
      paused: paused == null ? null : hexToBigInt(paused) !== 0n,
      owner: owner == null ? null : hexToAddress(owner),
      supplyControl: supplyControl == null ? null : hexToAddress(supplyControl),
      proxyAdmin: hexToAddress(admin),
      implementation: hexToAddress(impl),
      restrictionReadable: spec.restriction ? restriction != null : null,
      lockBalance: lock == null ? null : unitsToNumber(hexToBigInt(lock), decimals),
    },
    rpcHost: new URL(url).host,
    updatedAt: now,
  };
}

const lastGood = new Map<string, EthReading>();

export function emptyEthReading(token: EthToken, now = ''): EthReading {
  return {
    id: token.id, ledger: 'ethereum', name: token.name, displayCode: token.displayCode, address: token.address,
    decimals: null, supply: null, blockNumber: null,
    controls: { paused: null, owner: null, supplyControl: null, proxyAdmin: null, implementation: null, restrictionReadable: null, lockBalance: null },
    rpcHost: '', updatedAt: now,
  };
}

/** ERC-20 balanceOf. Null when no endpoint answers. A returned 0 is a measured zero. */
export async function readErc20Balance(tokenAddress: string, holder: string, opts: { fetchImpl?: EthFetch; env?: NodeJS.ProcessEnv } = {}): Promise<number | null> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const data = SELECTOR.balanceOf + pad32(holder);
  for (const url of ethereumEndpoints(opts.env)) {
    try {
      const [balHex, decHex] = await Promise.all([
        rpcCall(fetchImpl, url, 'eth_call', [{ to: tokenAddress, data }, 'latest']),
        rpcCall(fetchImpl, url, 'eth_call', [{ to: tokenAddress, data: SELECTOR.decimals }, 'latest']),
      ]);
      const decimals = Number(hexToBigInt(decHex));
      if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) continue;
      return unitsToNumber(hexToBigInt(balHex), decimals);
    } catch { /* try the next endpoint */ }
  }
  return null;
}

export async function readEthereumToken(token: EthToken, opts: { fetchImpl?: EthFetch; env?: NodeJS.ProcessEnv } = {}): Promise<EthReading> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const now = new Date().toISOString();
  let lastError = '';
  for (const url of ethereumEndpoints(opts.env)) {
    try {
      const row = await readOne(token, fetchImpl, url, now);
      lastGood.set(token.id, row);
      return row;
    } catch (e) {
      lastError = e instanceof Error ? e.message.split('\n')[0] : String(e);
    }
  }
  const kept = lastGood.get(token.id);
  if (kept) return { ...kept, error: 'endpoint unreachable at last check; showing the last good reading' };
  return { ...emptyEthReading(token, now), error: lastError && !/fetch failed|timeout|aborted|HTTP 5/i.test(lastError) ? lastError : 'endpoint unreachable at last check' };
}

export async function readEthereumLedger(opts: { fetchImpl?: EthFetch; env?: NodeJS.ProcessEnv } = {}): Promise<EthReading[]> {
  return Promise.all(ETH_TOKENS.map(token => readEthereumToken(token, opts)));
}

export function resetEthereumMemoryForTests(): void {
  lastGood.clear();
}
