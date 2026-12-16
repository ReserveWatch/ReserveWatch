// Separate Ethereum lock reading for a bridged XRPL token.
// The balance is never added to the XRPL supply figure.

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface BridgeLockView {
  balance: number | null;
  holder: string;
  token: string;
  code: string;
  sourceUrl: string;
}

/** Plain amount, or "Not measured" when the reading is missing. A measured zero stays 0. */
export function bridgeLockAmount(balance: number | null, code: string): string {
  if (balance == null || !Number.isFinite(balance)) return 'Not measured';
  return `${balance.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${code}`;
}

export function bridgeLockHtml(lock: BridgeLockView): string {
  const amount = bridgeLockAmount(lock.balance, lock.code);
  return `<div class="kv"><b>Ethereum lock, separate reading</b>${esc(amount)}<div class="muted">PAXG held by Axelar's Ethereum token manager <span class="scrollcode"><code>${esc(lock.holder)}</code></span>, in the Paxos contract <span class="scrollcode"><code>${esc(lock.token)}</code></span>. Axelar describes a canonical token as locked on its home chain. This balance covers Axelar transfers of the token, not only to the XRP Ledger. It is not added to the XRPL supply on this page. <a href="${esc(lock.sourceUrl)}" target="_blank" rel="noopener">Axelar's description</a>. <a href="/token/ethereum-paxg">Ethereum PAXG supply</a> is a separate reading too.</div></div>`;
}
