// Vault reserves licence: CC BY 4.0 for vault data only, scoped against the site's own reuse note.
// The words come from ./licence-text.ts (verbatim memo text); this file only renders and fills them.
import { createHash } from 'node:crypto';
import { ATTRIBUTION_FULL, ATTRIBUTION_SHORT, LICENCE_SECTION_MD, NOTE_COMPACT, NOTICE_MD } from './licence-text.js';
import { VAULTS_METHOD_VERSION } from './method.js';

export const SITE = 'https://thereservewatch.com';
export const LICENSE_SPDX = 'CC-BY-4.0';
export const LICENSE_NAME = 'Creative Commons Attribution 4.0 International';
export const CC_BY_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const CC_BY_LEGALCODE = 'https://creativecommons.org/licenses/by/4.0/legalcode.en';
export const NOTICE_PATH = '/license#vaults-notice';
export const NOTICE_URL = SITE + NOTICE_PATH;
export const VAULTS_TERMS_URL = SITE + '/license#vaults';
/** Plain wording for vault data in licence and notice contexts. */
export const VAULT_DATA_WORDS = 'readings of public XRPL data with derived fields';

/**
 * Names that must never appear as the licensor, kept out of the repo text as SHA-256 of their
 * lowercase letters. A LICENSOR_NAME containing one of them is ignored.
 */
const BLOCKED: { len: number; sha: string }[] = [
  { len: 12, sha: '2f770ca7568b4b0342c2d62b5c26134dac400a6ec4bdaf47ceb7524fa5d42a1e' },
  { len: 13, sha: '3626628bff93e048c5c9903864d5e57fa97127ff767de4a998f6dd0e33199bae' },
];
function blocked(name: string): boolean {
  const letters = name.toLowerCase().replace(/[^a-z]/g, '');
  return BLOCKED.some(b => {
    for (let i = 0; i + b.len <= letters.length; i++) {
      if (createHash('sha256').update(letters.slice(i, i + b.len)).digest('hex') === b.sha) return true;
    }
    return false;
  });
}

/** Licensor named in the copyright line. LICENSOR_NAME is the legal entity; unset (or blocked) gives ReserveWatch alone. */
export function licensorName(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = (env.LICENSOR_NAME || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!raw || blocked(raw)) return null;
  return raw;
}

export function copyrightLine(year: string | number, env: NodeJS.ProcessEnv = process.env): string {
  const name = licensorName(env);
  return name ? `© ${year} ${name} d/b/a ReserveWatch` : `© ${year} ReserveWatch`;
}

/** The daily file's `note` field: the memo's compact note with the method version filled in. */
export const noteField = () => NOTE_COMPACT.replace('method vN', `method ${VAULTS_METHOD_VERSION}`);

/** The daily file's structured `license` field (SPDX id plus URLs). */
export function licenseField(year: string | number, env: NodeJS.ProcessEnv = process.env) {
  return {
    spdx: LICENSE_SPDX,
    name: LICENSE_NAME,
    url: CC_BY_URL,
    legalcode: CC_BY_LEGALCODE,
    attribution: 'ReserveWatch (https://thereservewatch.com)',
    copyright: copyrightLine(year, env),
    notice: NOTICE_URL,
    terms: VAULTS_TERMS_URL,
  };
}

/** Licence pointers carried on every vault API response and MCP tool result. */
export const licenceMeta = () => ({ license: LICENSE_SPDX, licenseUrl: CC_BY_URL, notice: NOTICE_URL });

/** Memo attribution strings, filled for one snapshot (or left as the template when no file exists yet). */
export function attribution(date?: string, sha?: string) {
  const fill = (s: string) => (date ? s.split('YYYY-MM-DD').join(date) : s).split('<hash>').join(sha ?? '<hash>');
  return { full: fill(ATTRIBUTION_FULL), short: ATTRIBUTION_SHORT };
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Inline markdown used by the memo text: `code`, **bold**, <https://…> and [text](/path). */
function inline(md: string): string {
  return esc(md)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1" rel="license noopener">$1</a>')
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\n/g, '<br>');
}
const paras = (md: string) => md.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);

/** Full no-reliance notice (memo section 6) as information, at /license#vaults-notice. */
export function noticeHtml(): string {
  return paras(NOTICE_MD).map(p => `<p>${inline(p)}</p>`).join('');
}

/** /license vault section (memo section 3), with the notice placed at its anchor. */
export function licencePageVaultsHtml(year: string | number, env: NodeJS.ProcessEnv = process.env): string {
  const ANCHOR = '<a id="vaults-notice"></a>';
  return paras(LICENCE_SECTION_MD).map(p => {
    if (p.startsWith('### ')) return `<h2 id="vaults">${inline(p.slice(4))}</h2>`;
    if (p.startsWith(ANCHOR)) {
      const head = p.slice(ANCHOR.length).replace(/\s*\[see section 6\]\s*$/, '');
      return `<section class="notice" id="vaults-notice"><p>${inline(head)}</p>${noticeHtml()}</section>`;
    }
    return `<p>${inline(p)}</p>`;
  }).join('\n') + `\n<p class="muted">Copyright: ${esc(copyrightLine(year, env))}. SPDX identifier: <code>${LICENSE_SPDX}</code>.</p>`;
}

/** One-line scope: vault data is CC BY 4.0; other readings use the reuse note. */
export function scopeLineHtml(reuseHref = '/license#reuse-note'): string {
  return `<p class="cite-summary"><b>Vault reserves data:</b> <a href="${CC_BY_URL}" rel="license">CC BY 4.0</a> (<a href="/license#vaults">details</a>). <b>Other readings:</b> <a href="${reuseHref}">ReserveWatch reuse note</a>.</p>`;
}

/** /developers licence block. Vault lines only when the section is enabled. */
export function developersLicenceHtml(vaultsOn: boolean): string {
  if (!vaultsOn) {
    return '<p>Readings may be cited and reused with a visible credit to ReserveWatch and a link back, under the <a href="/license">ReserveWatch reuse note</a> and the <a href="/terms">terms of use</a>. No warranty. Not investment advice, and not a claim that any vault, reserve or audit was verified.</p>';
  }
  return `${scopeLineHtml()}
<ul>
<li><b>Vault reserves data</b> is licensed under the <b>${LICENSE_NAME} licence (CC BY 4.0)</b>, SPDX <code>${LICENSE_SPDX}</code>: <a href="${CC_BY_URL}" rel="license">deed</a> · <a href="${CC_BY_LEGALCODE}" rel="license">legal code</a>. Covered: the daily vault snapshot files (<code>/vaults/snapshots/YYYY-MM-DD.json</code>), the free vault JSON API (<code>/api/vaults/...</code>) and the vault MCP tools. These are ${VAULT_DATA_WORDS}.</li>
<li><b>Not covered:</b> everything else on the site (commodity token readings, weekly snapshots, news, briefs, page text, design and code), which stays under the <a href="/license#reuse-note">ReserveWatch reuse note</a>, and the ReserveWatch name and logo, which are not licensed.</li>
<li>Access to the API and MCP endpoints, including rate limits, is governed by the <a href="/terms">terms of use</a>. They do not limit what you may do with vault data received under CC BY 4.0.</li>
<li>Notice (information, not a condition of use): <a href="${NOTICE_PATH}">not advice, not an audit, no reliance</a>.</li>
</ul>`;
}
