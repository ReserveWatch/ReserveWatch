// Embeddable public-reading card. Supply figure and a credit link only.
// No grades, scores, seals, or safe/unsafe wording. The token's own name is shown as published.

import { SITE_URL } from './seo.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const EMBED_PATH = '/embed';

export interface EmbedReading {
  id: string;
  name: string;
  code: string;
  ledger: string;
  /** null when this run did not return a supply figure. */
  supply: number | null;
  /** Circulating is XRPL (obligations minus treasury). On-chain is the figure the other ledger returned. */
  supplyKind: 'circulating' | 'on-chain';
  asOf: string;
}

export function embedPath(id: string): string {
  return `${EMBED_PATH}/${id}`;
}

export function embedTitle(ledger: string, code: string): string {
  return `${ledger} ${code} data · ReserveWatch`;
}

export function embedDescription(name: string, ledger: string): string {
  const text = `Public supply reading for ${name} on ${ledger}. A token count, with a credit link back. Not investment advice.`;
  if (text.length <= 155) return text;
  return `Public supply reading for ${name} on ${ledger}. A token count and a credit link. Not advice.`.slice(0, 155);
}

function supplyLine(reading: EmbedReading): string {
  if (reading.supply == null || !Number.isFinite(reading.supply)) return 'Supply was not in this reading.';
  const n = reading.supply.toLocaleString('en-US', { maximumFractionDigits: 6 });
  const kind = reading.supplyKind === 'circulating' ? 'Circulating supply' : 'On-chain supply';
  return `${kind}: ${n} ${reading.code}. This is a token count.`;
}

function whenLine(asOf: string): string {
  return asOf ? `As of ${asOf}.` : 'The time of this reading was not available.';
}

/** iframe markup a publisher can copy. The title is the credit, not a label. */
export function embedSnippet(id: string): string {
  return `<iframe src="${SITE_URL}${embedPath(id)}" title="Data from ReserveWatch" width="360" height="220" style="border:1px solid #d9d3c7;border-radius:12px"></iframe>`;
}

/** Fold on a token page. Points at the card and at the how-to. */
export function embedFoldHtml(id: string): string {
  const snippet = embedSnippet(id);
  return `<details class="fold"><summary>Data from ReserveWatch</summary><div class="fold-body"><p>This frame shows the latest public supply figure and a credit link back to this page. <a href="${EMBED_PATH}">How to embed</a>.</p>${snippet}<pre><code>${esc(snippet)}</code></pre></div></details>`;
}

export function embedCardInner(reading: EmbedReading): string {
  const tokenUrl = `${SITE_URL}/token/${reading.id}`;
  const day = reading.asOf ? reading.asOf.slice(0, 10) : '';
  const credit = day
    ? `ReserveWatch, ${day}, ${tokenUrl}`
    : `ReserveWatch, ${tokenUrl}`;
  return `<article class="rw-card">
<p class="rw-credit"><a href="${esc(tokenUrl)}">Data from ReserveWatch</a></p>
<h1>${esc(reading.name)}</h1>
<p class="rw-meta">${esc(reading.ledger)} · ${esc(reading.code)}</p>
<p class="rw-supply">${esc(supplyLine(reading))}</p>
<p class="rw-asof">${esc(whenLine(reading.asOf))}</p>
<p class="rw-limit">This is a public ledger reading. It is not an audit and not investment advice.</p>
<p class="rw-back">Credit: <a href="${esc(tokenUrl)}">${esc(credit)}</a></p>
</article>`;
}

export function embedDocument(reading: EmbedReading): string {
  const path = embedPath(reading.id);
  const title = embedTitle(reading.ledger, reading.code);
  const description = embedDescription(reading.name, reading.ledger);
  const tokenUrl = `${SITE_URL}/token/${reading.id}`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: SITE_URL + path,
    isBasedOn: tokenUrl,
    publisher: { '@id': SITE_URL + '/#organization' },
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(SITE_URL + path)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(SITE_URL + path)}">
<meta property="og:image" content="${esc(SITE_URL)}/og-share.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
body{margin:0;background:#f7f4ee;color:#0B1F33;font:15px/1.45 Georgia,serif}
.rw-card{padding:16px 18px}
.rw-credit{margin:0 0 8px;font:12px/1.3 system-ui,sans-serif;letter-spacing:.04em}
.rw-credit a,h1 a,.rw-back a{color:#0B1F33}
h1{font-size:1.25rem;font-weight:500;margin:0 0 4px}
.rw-meta,.rw-asof,.rw-limit,.rw-back{margin:0 0 8px;color:#4a463f}
.rw-supply{margin:0 0 8px;font-size:1.05rem}
.rw-limit,.rw-back{font:13px/1.4 system-ui,sans-serif}
</style>
</head>
<body>
${embedCardInner(reading)}
</body>
</html>`;
}

export const EMBED_HOWTO_TITLE = 'Embed a ReserveWatch reading · ReserveWatch';
export const EMBED_HOWTO_DESCRIPTION = 'How to embed the latest public ReserveWatch reading for one token, with a credit link back. Not advice.';

export function embedHowToBody(rows: { id: string; name: string; ledger: string }[]): string {
  const sample = rows[0]?.id ?? 'stellar-xaum';
  const list = rows.map(row => `<li><a href="${esc(embedPath(row.id))}">${esc(row.name)}</a> <span class="muted">— ${esc(row.ledger)} · <a href="/token/${esc(row.id)}">token page</a></span></li>`).join('');
  return `<p class="notice"><b>Short version:</b> Each tracked token has a small page you can place in an iframe. The page shows the latest public supply figure and a credit link back to the token page on ReserveWatch. It is a token count. It is not an audit and not investment advice.</p>
<h2>1. Copy the frame</h2>
<p>Replace the token id with one from the list below. <code>${esc(sample)}</code> is an example.</p>
<pre><code>${esc(embedSnippet(sample))}</code></pre>
<p>The <code>title</code> on the frame is the credit line "Data from ReserveWatch". Leave it in place so a reader knows who published the figure.</p>
<h2>2. What the card shows</h2>
<ul>
<li>The token name, the ledger, and the code.</li>
<li>Circulating supply on the XRP Ledger, or the on-chain supply the other ledger returned.</li>
<li>The time of that reading, when this run has one.</li>
<li>A link back to <code>https://thereservewatch.com/token/{id}</code>.</li>
</ul>
<p>If this run did not return a supply figure, the card says so. It does not fill the gap with a zero.</p>
<h2>3. Credit</h2>
<p>The card is the credit. If you also mention the figure in your own text, name ReserveWatch, the date, and the token page. Reuse of readings follows the <a href="/license#reuse-note">reuse note</a> on the <a href="/license">data licence page</a>. Vault reserve readings, when published, are under the CC BY 4.0 terms on that same page (<a href="/license#vaults">vault section</a>).</p>
<h2>4. Tokens</h2>
<ul>${list}</ul>
<p class="muted">Related: <a href="/methodology">Methodology</a> · <a href="/about">About</a> · <a href="/api/tokens">JSON API</a> · <a href="/disclaimer">Disclaimer</a></p>`;
}

export function embedHowToJsonLd(): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'Embed a ReserveWatch reading',
    description: EMBED_HOWTO_DESCRIPTION,
    url: SITE_URL + EMBED_PATH,
    step: [
      { '@type': 'HowToStep', position: 1, name: 'Copy the frame', text: 'Place an iframe whose src is https://thereservewatch.com/embed/{id} for a tracked token id.' },
      { '@type': 'HowToStep', position: 2, name: 'Keep the credit link', text: 'The card links back to the token page. Name ReserveWatch, the date, and that page if you quote the figure.' },
    ],
  };
}
