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

/** Locale-prefixed path. English has no prefix. Home is /es, not /es/. */
export function localizedPath(locale: Locale, path: TranslatedPath): string {
  if (locale === 'en') return path;
  if (path === '/') return `/${locale}`;
  return `/${locale}${path}`;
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
