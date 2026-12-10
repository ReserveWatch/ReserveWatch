// Plain lists of token and ledger links for the pages search already trusts.
import { TOKENS, commodityMeta } from './config/tokens.js';
import { ETH_TOKENS } from './ledgers/ethereum.js';
import { CHAIN_TOKENS, nameWithCode } from './ledgers/registry.js';
import { localizedHref, type Locale } from './i18n/locales.js';

export interface DirectoryRow {
  id: string;
  name: string;
  code: string;
  ledger: 'xrpl' | 'solana' | 'stellar' | 'ethereum';
  ledgerPath: string;
  ledgerLabel: string;
  /** Commodity hub slug, such as gold or diamonds. */
  commodity: string;
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function directoryRows(): DirectoryRow[] {
  const xrpl = TOKENS.map(token => ({
    id: token.id,
    name: token.name,
    code: token.displayCode,
    ledger: 'xrpl' as const,
    ledgerPath: '/',
    ledgerLabel: 'XRPL',
    commodity: commodityMeta(token.metal).slug,
  }));
  const chain = CHAIN_TOKENS.map(token => ({
    id: token.id,
    name: token.name,
    code: token.displayCode,
    ledger: token.ledger,
    ledgerPath: `/ledger/${token.ledger}`,
    ledgerLabel: token.ledger === 'solana' ? 'Solana' : 'Stellar',
    commodity: token.classSlug,
  }));
  const eth = ETH_TOKENS.map(token => ({
    id: token.id,
    name: token.name,
    code: token.displayCode,
    ledger: 'ethereum' as const,
    ledgerPath: '/ledger/ethereum',
    ledgerLabel: 'Ethereum',
    commodity: 'gold',
  }));
  return [...xrpl, ...chain, ...eth];
}

const LEDGER_LINKS: { path: string; en: string; es: string; ja: string; ko: string }[] = [
  { path: '/', en: 'XRPL', es: 'XRPL', ja: 'XRPL', ko: 'XRPL' },
  { path: '/ledger/solana', en: 'Solana', es: 'Solana', ja: 'Solana', ko: 'Solana' },
  { path: '/ledger/stellar', en: 'Stellar', es: 'Stellar', ja: 'Stellar', ko: 'Stellar' },
  { path: '/ledger/ethereum', en: 'Ethereum', es: 'Ethereum', ja: 'Ethereum', ko: 'Ethereum' },
  { path: '/ledger/all', en: 'All ledgers', es: 'Todos los libros', ja: 'すべての台帳', ko: '모든 원장' },
];

export function ledgerDirectoryHtml(locale: Locale): string {
  const label = locale === 'es' ? 'Libros' : locale === 'ja' ? '台帳' : locale === 'ko' ? '원장' : 'Ledgers';
  const links = LEDGER_LINKS.map(item => `<a href="${esc(localizedHref(locale, item.path))}">${esc(item[locale])}</a>`).join(' · ');
  return `<nav class="ledger-directory" aria-label="${esc(label)}">${links}</nav>`;
}

export function tokenDirectoryHtml(locale: Locale, rows: DirectoryRow[]): string {
  if (!rows.length) return '';
  const heading = locale === 'es' ? 'Páginas de tokens' : locale === 'ja' ? 'トークンのページ' : locale === 'ko' ? '토큰 페이지' : 'Token pages';
  const items = rows.map(row => {
    const tokenHref = localizedHref(locale, `/token/${row.id}`);
    const ledgerHref = localizedHref(locale, row.ledgerPath);
    return `<li><a href="${esc(tokenHref)}">${esc(nameWithCode(row.name, row.code))}</a> <span class="muted">(<a href="${esc(ledgerHref)}">${esc(row.ledgerLabel)}</a>)</span></li>`;
  }).join('');
  return `<details class="token-directory"><summary>${esc(heading)}</summary><div class="fold-body"><ul>${items}</ul></div></details>`;
}

export function hubLinks(locale: Locale, rows: DirectoryRow[]): string {
  return `${ledgerDirectoryHtml(locale)}${tokenDirectoryHtml(locale, rows)}`;
}
