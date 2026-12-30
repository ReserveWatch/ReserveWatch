// Locale helpers for the translated top pages: home, /attestations,
// /compare/paxg-vs-xaut, and /learn/attestation-vs-audit-vs-proof-of-reserves.
// English stays at the unprefixed URL and is hreflang x-default.

export const LOCALES = ['en', 'es', 'ja', 'ko'] as const;
export type Locale = (typeof LOCALES)[number];

export const TRANSLATED_PATHS = [
  '/',
  '/attestations',
  '/compare/paxg-vs-xaut',
  '/learn/attestation-vs-audit-vs-proof-of-reserves',
] as const;

export type TranslatedPath = (typeof TRANSLATED_PATHS)[number];

export const LOCALE_META: Record<Locale, { html: string; og: string; name: string; native: string }> = {
  en: { html: 'en', og: 'en_US', name: 'English', native: 'English' },
  es: { html: 'es', og: 'es_ES', name: 'Spanish', native: 'Español' },
  ja: { html: 'ja', og: 'ja_JP', name: 'Japanese', native: '日本語' },
  ko: { html: 'ko', og: 'ko_KR', name: 'Korean', native: '한국어' },
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function isTranslatedPath(path: string): path is TranslatedPath {
  return (TRANSLATED_PATHS as readonly string[]).includes(path);
}

/** Drop an /es, /ja, or /ko prefix. English paths are unchanged. */
export function stripLocale(path: string): { locale: Locale; path: string } {
  const m = path.match(/^\/(es|ja|ko)(\/.*)?$/);
  if (!m) return { locale: 'en', path: path || '/' };
  return { locale: m[1] as Locale, path: m[2] || '/' };
}

/**
 * Locale-prefixed path when es/ja/ko actually serve that page.
 * English has no prefix. Home is /es, not /es/.
 * Pages without a locale route (/state, /embed, legal pages) stay on the English URL.
 */
export function localizedHref(locale: Locale, path: string): string {
  const bare = stripLocale(path).path;
  if (locale === 'en' || !hasLocaleRoute(bare)) return bare;
  if (bare === '/') return `/${locale}`;
  return `/${locale}${bare}`;
}

/** Locale-prefixed path. English has no prefix. Home is /es, not /es/. */
export function localizedPath(locale: Locale, path: TranslatedPath): string {
  return localizedHref(locale, path);
}

/** hreflang set for any translated or inner page. x-default is the English URL. */
export function alternatePathsFor(path: string): { lang: string; path: string }[] {
  const bare = stripLocale(path).path;
  return [
    ...LOCALES.map(locale => ({ lang: locale, path: localizedHref(locale, bare) })),
    { lang: 'x-default', path: bare },
  ];
}

/** Indexable inner pages that have es/ja/ko copies. News filters stay out. */
/** News days on or before this date keep their existing es/ja/ko pages. Later days are English-only. */
export const NEWS_LOCALE_CUTOFF = '2026-12-29';

export function newsDayHasLocale(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= NEWS_LOCALE_CUTOFF;
}

export function isLocaleInnerPath(path: string): boolean {
  if (path === '/methodology' || path === '/faq' || path === '/about' || path === '/developers') return true;
  if (path === '/reports' || /^\/reports\/\d{4}-\d{2}$/.test(path)) return true;
  if (path === '/news' || path === '/news/archive') return true;
  if (/^\/news\/\d{4}-\d{2}-\d{2}$/.test(path)) return newsDayHasLocale(path.slice('/news/'.length));
  if (/^\/news\/week\/\d{4}-W\d{2}$/.test(path)) return true;
  if (/^\/token\/[a-z0-9-]+$/.test(path)) return !['kinesis-kau', 'kinesis-kag', 'ethereum-xagm', 'stellar-mintx-copr', 'stellar-unitedcoin-ucr'].includes(path.slice('/token/'.length));
  if (path === '/vaults' || path.startsWith('/vaults/')) return true;
  if (path === '/commodities' || path.startsWith('/commodities/')) return true;
  if (path === '/gold' || path === '/silver' || path === '/platinum' || path === '/energy' || path === '/diamonds') return true;
  if (path === '/ledger/solana' || path === '/ledger/stellar' || path === '/ledger/ethereum' || path === '/ledger/all') return true;
  if (path === '/snapshots' || /^\/snapshots\/\d{4}-\d{2}-\d{2}$/.test(path)) return true;
  if (path === '/briefs' || /^\/briefs\/[^/]+$/.test(path)) return true;
  if (path === '/alerts') return true;
  if (path === '/learn/how-tokenized-silver-works' || path === '/learn/independent-proof-of-reserves-commodity-tokens') return false;
  if (path === '/learn' || /^\/learn\/[a-z0-9-]+$/.test(path)) return true;
  return false;
}

/**
 * True when /es, /ja, and /ko serve this path. /state, /embed, and the legal
 * pages are English-only, so links to them are not prefixed.
 * News ledger and tag filters are served, but they stay out of isLocaleInnerPath
 * because those copies are noindex.
 */
export function hasLocaleRoute(path: string): boolean {
  const bare = stripLocale((path || '/').split('?')[0] || '/').path || '/';
  if (bare.startsWith('/vaults/')) return /^\/vaults\/xrpl\/(?:broker\/)?[^/]+$/.test(bare);
  if (/^\/news\/ledger\/[^/]+$/.test(bare) || /^\/news\/tag\/[^/]+$/.test(bare)) return true;
  return bare === '/' || isTranslatedPath(bare) || isLocaleInnerPath(bare);
}

export function alternatePaths(path: TranslatedPath): { lang: string; path: string }[] {
  return [
    ...LOCALES.map(locale => ({ lang: locale, path: localizedPath(locale, path) })),
    { lang: 'x-default', path },
  ];
}

export function hreflangLinks(path: TranslatedPath, siteUrl: string): string {
  return alternatePaths(path).map(({ lang, path: href }) =>
    `<link rel="alternate" hreflang="${lang}" href="${siteUrl}${href}">`).join('');
}

export function parseLocalePath(urlPath: string): { locale: Locale; path: TranslatedPath } | null {
  const raw = urlPath.replace(/\/+$/, '') || '/';
  if (raw === '/es' || raw === '/ja' || raw === '/ko') {
    return { locale: raw.slice(1) as Locale, path: '/' };
  }
  const m = raw.match(/^\/(es|ja|ko)(\/.*)$/);
  if (!m) return null;
  const locale = m[1] as Locale;
  const path = m[2] as TranslatedPath;
  return isTranslatedPath(path) ? { locale, path } : null;
}
