// Draft pages. Rendered only while PAID_TIER_ENABLED is on. Prices are TODO, not offers.
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const NOTICE = `<p class="notice"><b>Not investment advice.</b> A paid alert is the same public reading the free pages already show, sent when it changes. ReserveWatch has not audited any vault. Listings are not a rating and not a recommendation.</p>`;

export function pricingPage(): { title: string; description: string; body: string } {
  return {
    title: 'Pricing · ReserveWatch',
    description: 'Placeholder plans for email alerts and a higher API limit. Prices are not set. The free readings stay free.',
    body: `<div class="legal"><h1>Pricing</h1>
${NOTICE}
<p>The public pages, the free JSON API, the MCP server, and the daily files stay free. CC BY 4.0 still covers the vault reserve files when that section is on. A paid plan is only for convenience: email or webhook when a reading changes, and a higher request limit.</p>
<p class="notice"><b>TODO:</b> prices are not set. Do not treat the names below as an offer.</p>
<ul>
<li><b>Alerts</b> — TODO price. One subscription covers the tokens and the vault loans you pick. Email, and a webhook if you add one.</li>
<li><b>API</b> — TODO price. A key with a higher per-minute limit than the anonymous free limit. The free limit does not change.</li>
</ul>
<p>Plans are billed in Stripe test mode until launch. <a href="/disclaimer">Disclaimer</a> · <a href="/terms#paid">Paid terms (pending)</a> · <a href="/license">Data license</a></p>
</div>`,
  };
}

export function accountPage(state: { email?: string; plan?: string; keys?: { id: string; prefix: string; uses: number }[]; alerts?: { id: string; target: string; types: string[] }[] }): { title: string; description: string; body: string } {
  if (!state.email) {
    return {
      title: 'Account · ReserveWatch',
      description: 'Email a sign-in link. No password is stored.',
      body: `<div class="legal"><h1>Account</h1>
${NOTICE}
<p>Enter the email address where a sign-in link should be sent. The link expires. No password is stored.</p>
<form method="post" action="/account/magic"><label>Email <input name="email" type="email" required autocomplete="email"></label> <button type="submit">Send link</button></form>
<p><a href="/pricing">Pricing</a> · <a href="/disclaimer">Disclaimer</a> · <a href="/terms#paid">Paid terms (pending)</a></p>
</div>`,
    };
  }
  const keys = (state.keys ?? []).map(k => `<li><code>${esc(k.prefix)}…</code> · ${k.uses} counted requests · <form method="post" action="/account/keys/${esc(k.id)}/revoke"><button type="submit">Revoke</button></form></li>`).join('') || '<li>No keys.</li>';
  const alerts = (state.alerts ?? []).map(a => `<li>${esc(a.target)} · ${esc(a.types.join(', '))}</li>`).join('') || '<li>No alerts.</li>';
  return {
    title: 'Account · ReserveWatch',
    description: 'Sign-in email, API keys, and alert choices. Not investment advice.',
    body: `<div class="legal"><h1>Account</h1>
${NOTICE}
<p>Signed in as ${esc(state.email)}. Plan: ${esc(state.plan || 'none')}.</p>
<h2>Plans</h2>
<p>Prices are TODO. One Alerts subscription covers the tokens and vault loans you pick. The API plan is what raises the request limit.</p>
<form method="post" action="/account/checkout"><input type="hidden" name="plan" value="alerts"><button type="submit">Subscribe to Alerts</button></form>
<form method="post" action="/account/checkout"><input type="hidden" name="plan" value="api"><button type="submit">Subscribe to API</button></form>
<h2>API key</h2>
<p>An API plan is required. A key then raises the per-minute limit above the anonymous free limit. The anonymous limit stays as published on <a href="/developers">/developers</a>. The MCP server stays free and does not take a key.</p>
<form method="post" action="/account/keys"><button type="submit">Create key</button></form>
<ul>${keys}</ul>
<h2>Alerts</h2>
<p>Pick a token id or a vault loan id, and the change to watch. One subscription covers tokens and vault loans. The note is the reading the monitor already recorded.</p>
<form method="post" action="/account/alerts">
<label>Target id <input name="target" required placeholder="token id, loan id, or *"></label>
<label>Changes
<select name="types" multiple size="5">
<option value="supply">Supply change</option>
<option value="control">Issuer control or flag change</option>
<option value="attestation">Stated next-report date has passed</option>
<option value="new-issuer">New issuer in the reading</option>
<option value="vault-status">Vault loan status word change</option>
</select></label>
<label>Webhook URL (optional) <input name="webhook" type="url" placeholder="https://"></label>
<button type="submit">Save alert</button>
</form>
<ul>${alerts}</ul>
<form method="post" action="/account/portal"><button type="submit">Billing portal</button></form>
<p><a href="/pricing">Pricing</a> · <a href="/disclaimer">Disclaimer</a> · <a href="/terms#paid">Paid terms (pending)</a></p>
</div>`,
  };
}

export function paidTermsBlock(): string {
  return `<h2 id="paid">Paid tier</h2>
<p><b>Terms pending.</b> TODO: a lawyer must review the paid-alert and paid-API terms before anyone is charged. Until that review is published, do not treat a subscription as agreed terms. The free readings are unchanged. <a href="/disclaimer">Disclaimer</a> · <a href="/pricing">Pricing</a></p>`;
}
