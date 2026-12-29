// Dated history of the XRPL lending amendments gaining and losing a majority.
// Every row below was read from the EnableAmendment pseudo-transaction in the named mainnet
// ledger (flags tfGotMajority 0x10000 and tfLostMajority 0x20000). The window was read again
// on Dec 29, 2026, through ledger 109,325,568. No later majority change was found.
// The pseudo-transaction is recorded in the flag ledger whose validations were counted
// (ledger index modulo 256 equals 1). Add a row only after reading it from a ledger.

export const HISTORY_VERIFIED_ON = '2026-12-29';
/** Every flag ledger from this ledger (Sep 15, 2026) through HISTORY_SCANNED_THROUGH was read. Earlier ledgers were not. */
export const HISTORY_SCANNED_FROM = { ledgerIndex: 107003649, date: '2026-09-15' } as const;
/** Last validated ledger included in the Dec 29, 2026 flag-ledger scan. */
export const HISTORY_SCANNED_THROUGH = 109325568;

export type VoteEventKind = 'gained_majority' | 'lost_majority';

export interface VoteEvent {
  amendment: string;
  event: VoteEventKind;
  ledgerIndex: number;
  /** Ledger close time, UTC. */
  closeTimeUtc: string;
  /** Hash of the EnableAmendment pseudo-transaction. */
  txHash: string | null;
  note?: string;
}

export const VOTE_HISTORY: VoteEvent[] = [
  { amendment: 'SingleAssetVault', event: 'gained_majority', ledgerIndex: 108568321, closeTimeUtc: '2026-11-25T19:38:52.000Z', txHash: '38FAF84CFC6F5E60BB132DFA4C5F81582BDA294F828C70FEDB0AFC18AF3E6230' },
  { amendment: 'LendingProtocol', event: 'gained_majority', ledgerIndex: 108607489, closeTimeUtc: '2026-11-27T14:22:10.000Z', txHash: '8D52D8A95D456F8A9D3BDEC475CF14E9A83D8B38B9AD5E74475633E3CE1CD033' },
  { amendment: 'LendingProtocolV1_1', event: 'gained_majority', ledgerIndex: 108607489, closeTimeUtc: '2026-11-27T14:22:10.000Z', txHash: '9813BEA6F9D4650E1DF536D670B929C350672EE25C1063D1B513E8DA09091DC9' },
  { amendment: 'SingleAssetVault', event: 'lost_majority', ledgerIndex: 108697601, closeTimeUtc: '2026-12-01T16:51:00.000Z', txHash: 'AFC51894C3671D54A297BFE3F14507906151B2A9AF3CA00D6EEF3A889DD3E532' },
  { amendment: 'LendingProtocol', event: 'lost_majority', ledgerIndex: 108697601, closeTimeUtc: '2026-12-01T16:51:00.000Z', txHash: 'F49491564D3C3AB555C10E746EA881FA4B2141F3142A2A67F67FF056BBE20B74' },
  { amendment: 'LendingProtocolV1_1', event: 'lost_majority', ledgerIndex: 108697601, closeTimeUtc: '2026-12-01T16:51:00.000Z', txHash: '368C79BE82BD3CA6D58A6C6186B6F5927B9475E75342391EB6C13C483A6A6D4D' },
];
