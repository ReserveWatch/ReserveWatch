// Compact status image issuers and writers can embed. It links back from the HTML snippet, not from inside the SVG.
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function badgeSvg(input: { name: string; symbol: string; line: string }): string {
  const name = esc(input.name).slice(0, 42);
  const symbol = esc(input.symbol).slice(0, 12);
  const line = esc(input.line).slice(0, 72);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="64" viewBox="0 0 320 64" role="img" aria-label="${name} on ReserveWatch">
  <rect width="320" height="64" rx="10" fill="#0B1F33"/>
  <rect x="0" y="0" width="4" height="64" fill="#94801C"/>
  <text x="16" y="24" fill="#C4B483" font-family="Georgia, serif" font-size="11" letter-spacing="1.5">RESERVEWATCH</text>
  <text x="16" y="44" fill="#F3F0E8" font-family="Georgia, serif" font-size="16">${name} · ${symbol}</text>
  <text x="16" y="58" fill="#D5D0C6" font-family="Georgia, sans-serif" font-size="11">${line}</text>
</svg>
`;
}

/** Size of the facts badge. Embed snippets use these so the image does not shift the page. */
export const BADGE_WIDTH = 320;
export const BADGE_HEIGHT = 92;
export const BADGE_NOT_MEASURED = 'Not measured';
export const BADGE_NOT_ON_FILE = 'Not on file';

export interface BadgeFacts {
  /** Token name, such as "Paxos Gold". */
  name: string;
  /** Display code, such as PAXG. */
  code: string;
  /** Ledger name, such as XRPL, Solana, Stellar or Ethereum. */
  ledger: string;
  /** Circulating supply in token units. null is "Not measured". A measured 0 stays 0. */
  supply: number | null;
  /** YYYY-MM-DD of the issuer's own latest report on file, or null. */
  issuerReportDate: string | null;
  /** ISO time of the ledger reading, or null when the token has not been read. */
  readAt: string | null;
}

export function badgeSupplyText(supply: number | null, code: string): string {
  if (supply == null || !Number.isFinite(supply)) return BADGE_NOT_MEASURED;
  const n = supply.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${n} ${code}`;
}

export function badgeReadText(readAt: string | null): string {
  if (!readAt || !/^\d{4}-\d{2}-\d{2}/.test(readAt)) return BADGE_NOT_MEASURED;
  const hm = /T(\d{2}:\d{2})/.exec(readAt);
  return hm ? `${readAt.slice(0, 10)} ${hm[1]} UTC` : readAt.slice(0, 10);
}

/**
 * Facts-only badge. It states what was read and when. It carries no grade, score, seal, tick or
 * safe/unsafe wording, and no claim about a vault, a reserve or an audit.
 * The ledger is named on every badge and supply is never summed across ledgers.
 */
export function factBadgeSvg(f: BadgeFacts): string {
  const head = `${f.code} · ${f.ledger}`;
  const rows: [string, string][] = [
    ['Circulating supply', badgeSupplyText(f.supply, f.code)],
    ['Issuer report as of', f.issuerReportDate && /^\d{4}-\d{2}-\d{2}$/.test(f.issuerReportDate) ? f.issuerReportDate : BADGE_NOT_ON_FILE],
    ['Read', badgeReadText(f.readAt)],
  ];
  const title = `${f.name} (${f.code}) on ${f.ledger}. ${rows.map(([k, v]) => `${k}: ${v}`).join('. ')}.`;
  const lines = rows.map(([k, v], i) => {
    const y = 46 + i * 15;
    return `  <text x="16" y="${y}" fill="#A9B6C4" font-family="Georgia, serif" font-size="10.5">${esc(k)}</text>
  <text x="304" y="${y}" fill="#F3F0E8" font-family="Georgia, serif" font-size="11" text-anchor="end">${esc(v.slice(0, 40))}</text>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}" viewBox="0 0 ${BADGE_WIDTH} ${BADGE_HEIGHT}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <rect width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}" rx="10" fill="#0B1F33"/>
  <rect x="0" y="0" width="4" height="${BADGE_HEIGHT}" fill="#94801C"/>
  <text x="16" y="21" fill="#C4B483" font-family="Georgia, serif" font-size="10" letter-spacing="1.5">RESERVEWATCH</text>
  <text x="304" y="21" fill="#F3F0E8" font-family="Georgia, serif" font-size="14" text-anchor="end">${esc(head.slice(0, 34))}</text>
  <line x1="16" y1="29" x2="304" y2="29" stroke="#25405C" stroke-width="1"/>
${lines}
</svg>
`;
}

export function badgeEmbed(opts: { pageUrl: string; imageUrl: string; name: string; symbol: string }): string {
  const alreadyNamed = opts.name.includes(`(${opts.symbol})`);
  const alt = alreadyNamed ? `${opts.name} on ReserveWatch` : `${opts.name} (${opts.symbol}) on ReserveWatch`;
  return `<a href="${opts.pageUrl}"><img src="${opts.imageUrl}" alt="${alt}" width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}"></a>`;
}

export const BADGE_PAGE_PATH = '/badge';
export const BADGE_PAGE_TITLE = 'Token facts badge for sites and READMEs · ReserveWatch';
export const BADGE_PAGE_DESCRIPTION = 'Embed a facts-only SVG for any tracked commodity token: ledger, circulating supply, issuer report date and read date. No rating, no seal.';

export interface BadgeListRow { id: string; name: string; code: string; ledger: string }

/** Body of the /badge page: what the badge shows, copy-paste HTML and Markdown, and every token id. */
export function badgePageBody(rows: BadgeListRow[], siteUrl: string): string {
  const example = rows.find(r => r.id === 'paxg') ?? rows.find(r => r.code === 'PAXG') ?? rows[0];
  const id = example?.id ?? 'TOKEN_ID';
  const code = example?.code ?? 'TOKEN';
  const ledger = example?.ledger ?? 'Ledger';
  const page = `${siteUrl}/token/${id}`;
  const img = `${siteUrl}/badge/${id}.svg`;
  const html = `<a href="${page}"><img src="${img}" alt="${code} on ${ledger}, ReserveWatch reading" width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}"></a>`;
  const md = `[![${code} on ${ledger}, ReserveWatch reading](${img})](${page})`;
  const list = rows.map(r => `<tr><td><code>${esc(r.id)}</code></td><td>${esc(r.name)} (${esc(r.code)})</td><td>${esc(r.ledger)}</td><td><a href="/badge/${esc(r.id)}.svg">SVG</a> · <a href="/token/${esc(r.id)}">Token page</a></td></tr>`).join('');
  return `<div class="legal legal-wide"><h1>Token facts badge</h1>
<p class="answer">Each tracked commodity token has an embeddable SVG at <code>${esc(siteUrl)}/badge/{token-id}.svg</code>. It shows the token code and ledger, circulating supply on that one ledger, the date of the issuer's latest report on file, and the time ReserveWatch read the ledger.</p>
<h2>What the badge shows</h2>
<ul>
<li><b>Token and ledger.</b> The code and the ledger the reading came from. Supply is never added across ledgers.</li>
<li><b>Circulating supply.</b> In token units, read from the public ledger. A figure that was not read says Not measured.</li>
<li><b>Issuer report as of.</b> The reserve date on the issuer's own latest published report that ReserveWatch has on file. It reads Not on file when there is none. ReserveWatch links to the report. It has not audited any vault.</li>
<li><b>Read.</b> The UTC date and time of the ledger reading.</li>
</ul>
<p>The badge has no grade, score, seal, tick or safe or unsafe label. It states what was read and when. It is not investment advice and not proof of reserves.</p>
<h2>Example</h2>
<p><img src="/badge/${esc(id)}.svg" alt="${esc(code)} on ${esc(ledger)}, ReserveWatch reading" width="${BADGE_WIDTH}" height="${BADGE_HEIGHT}"></p>
<h2>HTML</h2>
<p>Replace <code>${esc(id)}</code> with any token id from the table. The link goes to the token page so readers can see the full reading.</p>
<pre class="scrollcode"><code>${esc(html)}</code></pre>
<h2>Markdown</h2>
<pre class="scrollcode"><code>${esc(md)}</code></pre>
<h2>Notes for publishers</h2>
<ul>
<li>The image is cached for 5 minutes and refreshes with the next ledger reading. Your page does not need to update it.</li>
<li>Width and height are fixed at ${BADGE_WIDTH} by ${BADGE_HEIGHT} pixels, so the image does not move your layout.</li>
<li>To cite one past day, use a signed <a href="/developers#verify-signatures">cite this day</a> page at <code>/token/{token-id}/on/{YYYY-MM-DD}</code>.</li>
<li>Credit and a link back are asked for under the <a href="/license">data license</a>.</li>
</ul>
<h2>Token ids</h2>
<div class="table-wrap"><table><tr><th>Id</th><th>Token</th><th>Ledger</th><th>Links</th></tr>${list}</table></div></div>`;
}
