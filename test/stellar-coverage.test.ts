import assert from 'node:assert/strict';
import test from 'node:test';
import { chainTokenById, chainTokenTitle, CHAIN_TOKENS } from '../src/ledgers/registry.ts';
import { parseLiquidityPools, parseOrderBook } from '../src/ledgers/parse.ts';
import { presentFromChain } from '../src/ledgers/present.ts';
import type { ChainReading } from '../src/ledgers/read.ts';

const ISSUERS = {
  'stellar-wisdomtree-gold': 'GCK75CK3VX5L4ZLSD7HHNVA4L3LKGIAYWLCZO2IBNGOFTBV3HJBE2MPJ',
  'stellar-zeam-xauz': 'GD3MMNHD5U5H732GTLYO7DZVUNGPVP462KVNFO4HALNPP6C7ESQAGOLD',
  'stellar-unitedcoin-ucc': 'GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
  'stellar-unitedcoin-ucs': 'GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
  'stellar-mintx-gold': 'GBC5ZGK6MQU3XG5Y72SXPA7P5R5NHYT2475SNEJB2U3EQ6J56QLVGOLD',
  'stellar-mintx-slvr': 'GBZVELEQD3WBN3R3VAG64HVBDOZ76ZL6QPLSFGKWPFED33Q3234NSLVR',
  'stellar-mintx-plat': 'GBIMVJJJOTAKJYWJIY5YEXDZ4QIWQZLRJ4BXVHKH6EXWQ3WAEYBTPLAT',
  'stellar-mintx-pall': 'GCQ5ZYECTNYW6BZ47AZN6M5BXKV7ZZ24XPNHPSYZVUDVK7CIITOMPALL',
  'stellar-mintx-zinc': 'GBUFGJH3XHG25FM3BZVFWKUAYTNF4MP7XVMQ7VL6EWWM2ZSHYW44ZINC',
  'stellar-mintx-copr': 'GAT5LLUAOD7TB7CEDAAUW3BZTJK7YZV6CPAI6MIQFCKVMJ2OJWWHCOPR',
  'stellar-unitedcoin-ucr': 'GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2',
  'stellar-vnxau': 'GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3',
} as const;

test('new Stellar commodity tokens use the issuer account from each stellar.toml', () => {
  for (const [id, issuer] of Object.entries(ISSUERS)) {
    const token = chainTokenById(id);
    assert.ok(token, id);
    assert.equal(token.ledger, 'stellar');
    assert.equal(token.issuer, issuer);
    assert.equal(token.kind, 'classic');
    assert.match(token.sourceUrl, /stellar\.toml|vnx\.gitbook\.io/);
  }
  const vnx = chainTokenById('stellar-vnxau');
  assert.match(vnx?.notes.join(' ') ?? '', /0 on balances|returns 0/);
  assert.equal(chainTokenById('stellar-mintx-gold')?.pregenerated, true);
  assert.equal(chainTokenById('stellar-mintx-copr')?.pregenerated, true);
  assert.equal(chainTokenById('stellar-unitedcoin-ucr')?.pregenerated, undefined);
  assert.equal(chainTokenById('stellar-wisdomtree-gold')?.pregenerated, undefined);
  for (const token of CHAIN_TOKENS) {
    const title = chainTokenTitle(token);
    assert.match(title, /commodity/);
    assert.ok(title.length <= 60, `${token.id} ${title.length}: ${title}`);
  }
});

test('Horizon pool and order-book parsers keep a reading and reject a bad body', () => {
  const pools = parseLiquidityPools({
    _embedded: {
      records: [{
        id: 'pool1',
        fee_bp: 30,
        reserves: [
          { asset: 'USDV:GBLAJOKBIIT7P32BJQFCSRJVOE2SXHI4D5ZGLFJ4DLMFJXI2NN6R37G5', amount: '382772.9821084' },
          { asset: 'XAUa:GB2I4YQVCMSKOFRAQYPRNLMCTGMO7OKHQ4YOBSDJ77BG2MYZYNET27YE', amount: '105.8161474' },
        ],
      }],
    },
  }, 200);
  assert.equal(pools?.capped, false);
  assert.equal(pools?.pools.length, 1);
  assert.equal(pools?.pools[0].reserves[1].code, 'XAUa');
  assert.equal(pools?.pools[0].reserves[1].amount, 105.8161474);
  assert.equal(parseLiquidityPools({ result: { error: 'no' } }), null);

  const book = parseOrderBook({
    bids: [{ price: '2.5', amount: '1.5' }],
    asks: [],
  }, 'XLM', 200);
  assert.equal(book?.bids, 1);
  assert.equal(book?.bidBase, 1.5);
  assert.equal(book?.bidCounter, 3.75);
  assert.equal(book?.asks, 0);
  assert.equal(book?.capped, false);
  assert.equal(parseOrderBook({ bids: 'no' }, 'XLM'), null);
});

function reading(over: Partial<ChainReading> & Pick<ChainReading, 'id' | 'ledger'>): ChainReading {
  return {
    name: 'Sample', project: 'Sample', displayCode: 'XAUa', metal: 'gold', commodity: 'XAU',
    gramsPerToken: 31.1034768, bridged: false, address: 'XAUa', kind: 'classic',
    explorerUrl: 'https://example.test', website: 'https://example.test',
    supply: 300, holders: 64, holdersNote: 'Trustlines reported by Horizon.',
    mintAuthority: null, freezeAuthority: null, authRequired: false, revocable: true, clawback: true,
    controls: null, spotUsd: 4000, spotSource: '', priceUsd: null, pricePerOz: null, liquidityUsd: null,
    pegNote: 'Price vs spot is not available.', checks: [], updatedAt: '2026-12-16T00:00:00.000Z',
    notes: [], countInTotal: true, ...over,
  };
}

test('Stellar AMM reserves are shown, and a missing read says Not measured', () => {
  const pooled = presentFromChain(reading({
    id: 'stellar-assetiko-xaua',
    ledger: 'stellar',
    depth: {
      poolsMeasured: true,
      poolsCapped: false,
      pools: [{
        id: 'pool1',
        feeBp: 30,
        reserves: [
          { asset: 'USDV:G', code: 'USDV', amount: 382772.98 },
          { asset: 'XAUa:G', code: 'XAUa', amount: 105.82 },
        ],
      }],
      booksMeasured: true,
      books: [
        { counter: 'XLM', bids: 1, asks: 1, bidBase: 0.1, askBase: 0.19, bidCounter: 0.01, askCounter: 12, capped: false },
        { counter: 'USDC', bids: 0, asks: 0, bidBase: 0, askBase: 0, bidCounter: 0, askCounter: 0, capped: false },
        { counter: 'USDV', bids: 0, asks: 0, bidBase: 0, askBase: 0, bidCounter: 0, askCounter: 0, capped: false },
      ],
      note: '',
    },
  }));
  assert.match(pooled.presentation.marketFigures, /1 classic AMM pool/);
  assert.match(pooled.presentation.marketFigures, /105\.82 XAUa/);
  assert.match(pooled.presentation.marketFigures, /382,772\.98 USDV/);
  assert.match(pooled.presentation.marketFigures, /Order book vs XLM/);
  assert.equal(/AMM pools are not available/i.test(pooled.presentation.marketFigures), false);
  assert.equal(pooled.presentation.marketFigures.includes('$0'), false);

  const missing = presentFromChain(reading({
    id: 'stellar-xaum',
    ledger: 'stellar',
    kind: 'sep41',
    displayCode: 'XAUm',
    depth: {
      poolsMeasured: false, pools: [], poolsCapped: false, booksMeasured: false, books: [],
      note: 'Not measured. Horizon AMM pools and order books are classic-asset reads. This token is a SEP-41 contract.',
    },
  }));
  assert.match(missing.presentation.marketFigures, /Not measured/);
  assert.equal(/AMM pools are not available/i.test(missing.presentation.marketFigures), false);
  assert.equal(/\bliquidity\b/i.test(missing.presentation.marketFigures), false);
  assert.equal(missing.presentation.marketFigures.includes('$0'), false);
  assert.equal(missing.facts.stellarDepthLine?.includes('Not measured'), true);

  const solana = presentFromChain(reading({ id: 'solana-paxg', ledger: 'solana', displayCode: 'PAXG', kind: 'mint' }));
  assert.match(solana.presentation.marketFigures, /AMM pools are not available/);
});
