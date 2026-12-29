# Stellar commodity tokens

Classic assets are read from Horizon (`STELLAR_HORIZON_URL`, default `https://horizon.stellar.org`): supply, trustline count, issuer flags AUTH_REQUIRED, AUTHORIZATION_REVOCABLE, and CLAWBACK, classic AMM pools (`/liquidity_pools?reserves=CODE:ISSUER`), and order-book depth against XLM, USDC, and USDV (`/order_book`). SEP-41 supply is a Soroban `total_supply` call (`STELLAR_SOROBAN_RPC_URL`, default `https://mainnet.sorobanrpc.com`). If that call does not return a number, supply is **not available**. A SEP-41 contract is not in the classic AMM or order-book reads, so that line says **Not measured**. SEP-41 holder counts and contract controls (blocklist, forced transfer) are **not available** and are not penalties.

A classic asset whose Horizon balance fields, including contracts, are all 0 is **0 issued**. That is a reading. It stays listed and is left out of the Stellar ounce total. VNX Gold is that case: the issuer's token-details page names this account and code, the account home domain is vnx.li, and Horizon returns 0 on balances, pools, claimable balances, and contracts.

Price vs spot is not available when no quote returns, or when no public spot feed exists for the commodity.

| Token | Kind | Address | Source |
| --- | --- | --- | --- |
| XAUm (Matrixdock) | SEP-41 contract | `CC2RBGYNCFBCVENIDL5BFBWPH4OUZM2UA3OD2K2N54GLMWCC4KWPVAGO` | https://www.matrixdock.com/xaum — Matrixdock lists this contract in its stellar.toml |
| VNXAU (VNX) | Classic asset | `VNXAU` issued by `GCKIYYQVIFBIFDRN7BNDNHL3UZSFHT5NHDAISG2N3MWCZY3WNXL3LXN3` | https://vnx.gitbook.io/vnx-platform/vnx-gold/token-details |
| XAUa (Assetiko) | Classic asset | `XAUa` issued by `GB2I4YQVCMSKOFRAQYPRNLMCTGMO7OKHQ4YOBSDJ77BG2MYZYNET27YE` | https://gold.assetiko.com/.well-known/stellar.toml |
| GOLD (WisdomTree) | Classic asset | `GOLD` issued by `GCK75CK3VX5L4ZLSD7HHNVA4L3LKGIAYWLCZO2IBNGOFTBV3HJBE2MPJ` | https://stellar.wisdomtree.com/.well-known/stellar.toml |
| XAUZ (Zeam) | Classic asset | `XAUZ` issued by `GD3MMNHD5U5H732GTLYO7DZVUNGPVP462KVNFO4HALNPP6C7ESQAGOLD` | https://zeam.money/.well-known/stellar.toml |
| UCC (United Coin gold) | Classic asset | `UCC` issued by `GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2` | https://unitedcoin.cc/.well-known/stellar.toml |
| UCS (United Coin silver) | Classic asset | `UCS` issued by `GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2` | https://unitedcoin.cc/.well-known/stellar.toml |
| GOLD (MINTX) | Classic asset | `GOLD` issued by `GBC5ZGK6MQU3XG5Y72SXPA7P5R5NHYT2475SNEJB2U3EQ6J56QLVGOLD` | https://mintx.co/.well-known/stellar.toml |
| SLVR (MINTX) | Classic asset | `SLVR` issued by `GBZVELEQD3WBN3R3VAG64HVBDOZ76ZL6QPLSFGKWPFED33Q3234NSLVR` | https://mintx.co/.well-known/stellar.toml |
| PLAT (MINTX) | Classic asset | `PLAT` issued by `GBIMVJJJOTAKJYWJIY5YEXDZ4QIWQZLRJ4BXVHKH6EXWQ3WAEYBTPLAT` | https://mintx.co/.well-known/stellar.toml |
| PALL (MINTX) | Classic asset | `PALL` issued by `GCQ5ZYECTNYW6BZ47AZN6M5BXKV7ZZ24XPNHPSYZVUDVK7CIITOMPALL` | https://mintx.co/.well-known/stellar.toml |
| ZINC (MINTX) | Classic asset | `ZINC` issued by `GBUFGJH3XHG25FM3BZVFWKUAYTNF4MP7XVMQ7VL6EWWM2ZSHYW44ZINC` | https://mintx.co/.well-known/stellar.toml |
| COPR (MINTX) | Classic asset | `COPR` issued by `GAT5LLUAOD7TB7CEDAAUW3BZTJK7YZV6CPAI6MIQFCKVMJ2OJWWHCOPR` | https://mintx.co/.well-known/stellar.toml |
| UCR (United Coin) | Classic asset | `UCR` issued by `GBA7CPVFM2CCRMY2SZGB46AECMVXAHHBFVZVVUXE6EYRSKJ3BMBJYVC2` | https://unitedcoin.cc/.well-known/stellar.toml |

ReserveWatch has not checked any vault.
