// Latest dated figures for learn pages. Drawn from the live reading or the
// attestation registry. A missing figure is Not measured. Supplies are never
// added across ledgers. Pages with no applicable figure return an empty string.

import { presentAttestation } from './attestations.js';

export interface LearnFigureInput {
  asOf: string;
  supplies: Record<string, number | null | undefined>;
}

const PAGE_TOKENS: Record<string, { ids: string[]; registryIds?: string[] }> = {
  'verify-paxg-reserves-on-chain': { ids: ['ethereum-paxg', 'solana-paxg', 'axelar-paxg'], registryIds: ['ethereum-paxg'] },
  'ethereum-commodity-token-supply': { ids: ['ethereum-paxg', 'ethereum-xaut'] },
  'solana-commodity-token-supply': { ids: ['solana-paxg', 'solana-xaut0'] },
  'check-xrpl-gold-token-backing': { ids: ['meld-gld', 'assetiko-xaua', 'axelar-paxg'] },
  'xrpl-gold-commodity-tokens': { ids: ['meld-gld', 'assetiko-xaua', 'axelar-paxg'] },
  'stellar-gold-commodity-tokens': { ids: ['stellar-vnxau', 'stellar-xaum', 'stellar-assetiko-xaua'] },
  'stellar-gold-supply': { ids: ['stellar-vnxau', 'stellar-xaum'] },
  'xrpl-silver-commodity-tokens': { ids: ['assetiko-xaga', 'meld-slv'] },
  'how-tokenized-silver-works': { ids: ['assetiko-xaga', 'meld-slv', 'ethereum-xagm', 'stellar-unitedcoin-ucs', 'stellar-mintx-slvr', 'kinesis-kag'], registryIds: ['ethereum-xagm', 'kinesis-kag'] },
  'independent-proof-of-reserves-commodity-tokens': { ids: ['ethereum-paxg', 'solana-paxg', 'ethereum-xaut', 'meld-gld', 'kinesis-kau'], registryIds: ['ethereum-paxg', 'ethereum-xaut', 'kinesis-kau'] },
  'how-diamond-tokenization-works': { ids: ['ctrl-alt-dia-ad-col1', 'ctrl-alt-dia-ag-col1'] },
  'peg-vs-spot': { ids: ['meld-gld', 'solana-paxg', 'ethereum-paxg'] },
  'xrpl-amm-commodity-tokens': { ids: ['meld-gld'] },
  'attestation-vs-audit-vs-proof-of-reserves': { ids: [], registryIds: ['ethereum-paxg', 'ethereum-xaut'] },
  'what-are-commodity-tokens': { ids: ['ethereum-paxg', 'meld-gld'] },
  'commodity-token-redemption': { ids: [], registryIds: ['ethereum-paxg', 'ethereum-xaut'] },
};

const NAMES: Record<string, string> = {
  'ethereum-paxg': 'PAXG on Ethereum',
  'solana-paxg': 'PAXG on Solana',
  'axelar-paxg': 'PAXG on XRPL',
  'ethereum-xaut': 'XAUT on Ethereum',
  'solana-xaut0': 'XAUt0 on Solana',
  'meld-gld': 'Meld GLD on XRPL',
  'assetiko-xaua': 'Assetiko XAUa on XRPL',
  'stellar-vnxau': 'VNXAU on Stellar',
  'stellar-xaum': 'XAUm on Stellar',
  'stellar-assetiko-xaua': 'Assetiko XAUa on Stellar',
  'assetiko-xaga': 'Assetiko XAGa on XRPL',
  'meld-slv': 'Meld SLV on XRPL',
  'ethereum-xagm': 'XAGm on Ethereum',
  'stellar-unitedcoin-ucs': 'United Coin UCS on Stellar',
  'stellar-mintx-slvr': 'MINTX SLVR on Stellar',
  'kinesis-kag': 'Kinesis KAG',
  'kinesis-kau': 'Kinesis KAU',
  'ctrl-alt-dia-ad-col1': 'Ctrl Alt Diamonds AD Collection 1 on XRPL',
  'ctrl-alt-dia-ag-col1': 'Ctrl Alt Diamonds AG Collection 1 on XRPL',
};

function supplyText(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return 'Not measured';
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export function learnFiguresHtml(slug: string, input: LearnFigureInput): string {
  const spec = PAGE_TOKENS[slug];
  if (!spec) return '';
  const lines: string[] = [];
  for (const id of spec.ids) {
    lines.push(`<li><a href="/token/${id}">${NAMES[id] ?? id}</a>: supply ${supplyText(input.supplies[id])}. This ledger is not added to any other.</li>`);
  }
  for (const id of spec.registryIds ?? []) {
    const view = presentAttestation(id, input.asOf);
    const date = view.reserveDate ?? 'Not measured';
    const firm = view.independentFirm ?? 'firm not named';
    lines.push(`<li>Latest issuer report on file for ${NAMES[id] ?? id}: reserve date ${date}, ${firm}. Registry checked ${view.registryCheckedDate}.</li>`);
  }
  if (!lines.length) return '';
  return `<aside class="learn-figures" aria-label="Latest dated figures">
<p><b>Latest dated figures, as of ${input.asOf}.</b> These are public ledger readings or registry dates. A missing figure is Not measured. Supplies are not added across ledgers. Not a vault check. Not investment advice.</p>
<ul>${lines.join('')}</ul>
</aside>`;
}
