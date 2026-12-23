// Document titles for es/ja/ko pages. English pages keep their own titles.
// A heading is a translated name, never a URL slug. The document title adds " · ReserveWatch".
// Where the English title says commodity or commodities, the locale title keeps that word
// or its ordinary translation (materias primas, コモディティ, 원자재).
import type { ProseLocale } from './reference.js';

const BRAND = ' · ReserveWatch';

export interface LocaleHeading {
  /** Visible heading, without the site name. */
  h1: string;
  /** Document title. Callers render this in <title>. */
  title: string;
  /** Noun that fits inside a sentence, when the page names one commodity. */
  noun: string;
}

interface Copy {
  h1: string;
  /** Defaults to h1. Use when the document title needs a longer phrase than the heading. */
  title?: string;
  /** Defaults to h1. */
  noun?: string;
}

function pack(copy: Copy | undefined, locale: ProseLocale): LocaleHeading {
  const h1 = copy?.h1 ?? (locale === 'es' ? 'Página de commodities' : locale === 'ja' ? 'コモディティのページ' : '원자재 페이지');
  const phrase = copy?.title ?? h1;
  return { h1, title: `${phrase}${BRAND}`, noun: copy?.noun ?? h1 };
}

const COMMODITY: Record<string, Record<ProseLocale, Copy>> = {
  gold: {
    es: { h1: 'Oro', noun: 'Oro', title: 'Tokens de oro commodity' },
    ja: { h1: '金', noun: '金', title: '金のコモディティトークン' },
    ko: { h1: '금', noun: '금', title: '금 원자재 토큰' },
  },
  silver: {
    es: { h1: 'Plata', noun: 'Plata', title: 'Tokens de plata commodity' },
    ja: { h1: '銀', noun: '銀', title: '銀のコモディティトークン' },
    ko: { h1: '은', noun: '은', title: '은 원자재 토큰' },
  },
  platinum: {
    es: { h1: 'Platino', noun: 'Platino', title: 'Tokens de platino en XRPL' },
    ja: { h1: 'プラチナ', noun: 'プラチナ', title: 'XRPLのプラチナトークン' },
    ko: { h1: '백금', noun: '백금', title: 'XRPL 백금 토큰' },
  },
  palladium: {
    es: { h1: 'Paladio', noun: 'Paladio', title: 'Tokens de paladio en XRPL' },
    ja: { h1: 'パラジウム', noun: 'パラジウム', title: 'XRPLのパラジウムトークン' },
    ko: { h1: '팔라듐', noun: '팔라듐', title: 'XRPL 팔라듐 토큰' },
  },
  oil: {
    es: { h1: 'Petróleo', noun: 'petróleo', title: 'Tokens de petróleo en XRPL' },
    ja: { h1: '原油', noun: '原油', title: 'XRPLの原油トークン' },
    ko: { h1: '원유', noun: '원유', title: 'XRPL 원유 토큰' },
  },
  'natural-gas': {
    es: { h1: 'Gas natural', noun: 'gas natural', title: 'Tokens de gas natural en XRPL' },
    ja: { h1: '天然ガス', noun: '天然ガス', title: 'XRPLの天然ガストークン' },
    ko: { h1: '천연가스', noun: '천연가스', title: 'XRPL 천연가스 토큰' },
  },
  energy: {
    es: { h1: 'Energía', noun: 'energía', title: 'Tokens de energía en XRPL' },
    ja: { h1: 'エネルギー', noun: 'エネルギー', title: 'XRPLのエネルギートークン' },
    ko: { h1: '에너지', noun: '에너지', title: 'XRPL 에너지 토큰' },
  },
  uranium: {
    es: { h1: 'Uranio', noun: 'uranio', title: 'Tokens de uranio en XRPL' },
    ja: { h1: 'ウラン', noun: 'ウラン', title: 'XRPLのウラントークン' },
    ko: { h1: '우라늄', noun: '우라늄', title: 'XRPL 우라늄 토큰' },
  },
  copper: {
    es: { h1: 'Cobre', noun: 'cobre', title: 'Tokens de cobre en XRPL' },
    ja: { h1: '銅', noun: '銅', title: 'XRPLの銅トークン' },
    ko: { h1: '구리', noun: '구리', title: 'XRPL 구리 토큰' },
  },
  diamonds: {
    es: { h1: 'Diamantes', noun: 'diamantes', title: 'Tokenización de diamantes en XRPL' },
    ja: { h1: 'ダイヤモンド', noun: 'ダイヤモンド', title: 'XRPLのダイヤモンドトークン' },
    ko: { h1: '다이아몬드', noun: '다이아몬드', title: 'XRPL 다이아몬드 토큰' },
  },
  timber: {
    es: { h1: 'Madera', noun: 'madera', title: 'Tokens de madera en XRPL' },
    ja: { h1: '木材', noun: '木材', title: 'XRPLの木材トークン' },
    ko: { h1: '목재', noun: '목재', title: 'XRPL 목재 토큰' },
  },
  wheat: {
    es: { h1: 'Trigo', noun: 'trigo', title: 'Tokens de trigo en XRPL' },
    ja: { h1: '小麦', noun: '小麦', title: 'XRPLの小麦トークン' },
    ko: { h1: '밀', noun: '밀', title: 'XRPL 밀 토큰' },
  },
  soybeans: {
    es: { h1: 'Soja', noun: 'soja', title: 'Tokens de soja en XRPL' },
    ja: { h1: '大豆', noun: '大豆', title: 'XRPLの大豆トークン' },
    ko: { h1: '대두', noun: '대두', title: 'XRPL 대두 토큰' },
  },
  corn: {
    es: { h1: 'Maíz', noun: 'maíz', title: 'Tokens de maíz en XRPL' },
    ja: { h1: 'トウモロコシ', noun: 'トウモロコシ', title: 'XRPLのトウモロコシトークン' },
    ko: { h1: '옥수수', noun: '옥수수', title: 'XRPL 옥수수 토큰' },
  },
  cotton: {
    es: { h1: 'Algodón', noun: 'algodón', title: 'Tokens de algodón en XRPL' },
    ja: { h1: '綿', noun: '綿', title: 'XRPLの綿トークン' },
    ko: { h1: '면화', noun: '면화', title: 'XRPL 면화 토큰' },
  },
  agriculture: {
    es: { h1: 'Cultivos', noun: 'cultivos', title: 'Tokens de cultivos en XRPL' },
    ja: { h1: '作物', noun: '作物', title: 'XRPLの作物トークン' },
    ko: { h1: '작물', noun: '작물', title: 'XRPL 작물 토큰' },
  },
  other: {
    es: { h1: 'Otras commodities', noun: 'otras commodities', title: 'Otras commodities en XRPL' },
    ja: { h1: 'その他のコモディティ', noun: 'その他のコモディティ', title: 'XRPLのその他のコモディティ' },
    ko: { h1: '기타 원자재', noun: '기타 원자재', title: 'XRPL 기타 원자재' },
  },
};

const LEDGER: Record<string, Record<ProseLocale, Copy>> = {
  solana: {
    es: { h1: 'Reservas commodity en Solana' },
    ja: { h1: 'Solanaのコモディティ準備金' },
    ko: { h1: 'Solana 원자재 준비금' },
  },
  stellar: {
    es: { h1: 'Reservas commodity en Stellar' },
    ja: { h1: 'Stellarのコモディティ準備金' },
    ko: { h1: 'Stellar 원자재 준비금' },
  },
  ethereum: {
    es: { h1: 'Reservas de oro commodity en Ethereum' },
    ja: { h1: 'Ethereumの金コモディティ準備金' },
    ko: { h1: 'Ethereum 금 원자재 준비금' },
  },
};

const LEARN: Record<string, Record<ProseLocale, Copy>> = {
  'peg-vs-spot': {
    es: { h1: 'Paridad y spot de tokens commodity' },
    ja: { h1: 'コモディティトークンのペッグとスポット' },
    ko: { h1: '원자재 토큰의 페그와 현물' },
  },
  'unverified-listings': {
    es: { h1: 'Listados no confirmados' },
    ja: { h1: '未確認の上場' },
    ko: { h1: '확인되지 않은 상장' },
  },
  glossary: {
    es: { h1: 'Glosario de tokens commodity' },
    ja: { h1: 'コモディティトークンの用語' },
    ko: { h1: '원자재 토큰 용어' },
  },
  'clawback-freeze-trust-lines': {
    es: { h1: 'Clawback y congelación en tokens commodity' },
    ja: { h1: 'コモディティのClawbackと凍結' },
    ko: { h1: '원자재 토큰의 Clawback과 동결' },
  },
  'xrpl-lending-loans-collateral': {
    es: { h1: 'Préstamos sin garantía en el libro' },
    ja: { h1: '台帳上は無担保のローン' },
    ko: { h1: '원장 위 무담보 대출' },
  },
  'how-diamond-tokenization-works': {
    es: { h1: 'Tokens de diamante commodity' },
    ja: { h1: 'ダイヤモンドのコモディティトークン' },
    ko: { h1: '다이아몬드 원자재 토큰' },
  },
  'commodity-token-redemption': {
    es: { h1: 'Reembolso de tokens de materias primas' },
    ja: { h1: 'コモディティトークンの償還' },
    ko: { h1: '원자재 토큰 상환' },
  },
  'what-are-commodity-tokens': {
    es: { h1: 'Qué son los tokens commodity' },
    ja: { h1: 'コモディティトークンとは' },
    ko: { h1: '원자재 토큰이란' },
  },
  'xrpl-amm-commodity-tokens': {
    es: { h1: 'Pools AMM y tokens commodity' },
    ja: { h1: 'XRPLのAMMとコモディティ' },
    ko: { h1: 'XRPL AMM과 원자재 토큰' },
  },
  'stellar-gold-supply': {
    es: { h1: 'Oro en Stellar y su suministro' },
    ja: { h1: 'Stellarの金トークン供給' },
    ko: { h1: 'Stellar 금 토큰 공급' },
  },
  'solana-commodity-token-supply': {
    es: { h1: 'Suministro de tokens commodity en Solana' },
    ja: { h1: 'Solanaのコモディティトークン供給' },
    ko: { h1: 'Solana 원자재 토큰 공급' },
  },
  'ethereum-commodity-token-supply': {
    es: { h1: 'Suministro de tokens commodity en Ethereum' },
    ja: { h1: 'Ethereumのコモディティトークン供給' },
    ko: { h1: 'Ethereum 원자재 토큰 공급' },
  },
  'xrpl-freeze-clawback-escrow': {
    es: { h1: 'Freeze y escrow en XRPL' },
    ja: { h1: 'XRPLの凍結とエスクロー' },
    ko: { h1: 'XRPL 동결·클로백·에스크로' },
  },
  'xrpl-lending-vault-glossary': {
    es: { h1: 'Términos de bóvedas XRPL' },
    ja: { h1: 'XRPL貸付ボールトの用語' },
    ko: { h1: 'XRPL 대출 볼트 용어' },
  },
  'check-xrpl-gold-token-backing': {
    es: { h1: 'Respaldo del oro commodity XRPL' },
    ja: { h1: 'XRPL金のコモディティ裏付け' },
    ko: { h1: 'XRPL 금 원자재 토큰 확인' },
  },
  'stellar-gold-commodity-tokens': {
    es: { h1: 'Lista de oro commodity en Stellar' },
    ja: { h1: 'Stellarの金コモディティ一覧' },
    ko: { h1: 'Stellar 금 원자재 목록' },
  },
  'xrpl-silver-commodity-tokens': {
    es: { h1: 'Plata commodity en XRPL' },
    ja: { h1: 'XRPLの銀コモディティ' },
    ko: { h1: 'XRPL 은 원자재 토큰' },
  },
  'verify-paxg-reserves-on-chain': {
    es: { h1: 'Reservas commodity de PAXG on-chain' },
    ja: { h1: 'PAXGのコモディティ準備を確認' },
    ko: { h1: 'PAXG 원자재 준비금 온체인 확인' },
  },
  'xrpl-gold-commodity-tokens': {
    es: { h1: 'Oro commodity en XRPL' },
    ja: { h1: 'XRPLの金コモディティ一覧' },
    ko: { h1: 'XRPL 금 원자재 토큰 목록' },
  },
};

const NEWS_LEDGER: Record<string, Record<ProseLocale, Copy>> = {
  xrpl: {
    es: { h1: 'Noticias commodity de XRPL' },
    ja: { h1: 'XRPLのコモディティニュース' },
    ko: { h1: 'XRPL 원자재 뉴스' },
  },
  solana: {
    es: { h1: 'Noticias commodity de Solana' },
    ja: { h1: 'Solanaのコモディティニュース' },
    ko: { h1: 'Solana 원자재 뉴스' },
  },
  stellar: {
    es: { h1: 'Noticias commodity de Stellar' },
    ja: { h1: 'Stellarのコモディティニュース' },
    ko: { h1: 'Stellar 원자재 뉴스' },
  },
  other: {
    es: { h1: 'Noticias commodity de otros libros' },
    ja: { h1: '他台帳のコモディティニュース' },
    ko: { h1: '다른 원장 원자재 뉴스' },
  },
};

const NEWS_TAG: Record<string, Record<ProseLocale, Copy>> = {
  gold: {
    es: { h1: 'Noticias de oro tokenizado' },
    ja: { h1: 'トークン化金のニュース' },
    ko: { h1: '토큰화 금 뉴스' },
  },
  silver: {
    es: { h1: 'Noticias de plata tokenizada' },
    ja: { h1: 'トークン化銀のニュース' },
    ko: { h1: '토큰화 은 뉴스' },
  },
  platinum: {
    es: { h1: 'Noticias de platino tokenizado' },
    ja: { h1: 'トークン化プラチナのニュース' },
    ko: { h1: '토큰화 백금 뉴스' },
  },
  energy: {
    es: { h1: 'Noticias de energía tokenizada' },
    ja: { h1: 'トークン化エネルギーのニュース' },
    ko: { h1: '토큰화 에너지 뉴스' },
  },
  diamonds: {
    es: { h1: 'Noticias de diamantes tokenizados' },
    ja: { h1: 'トークン化ダイヤモンドのニュース' },
    ko: { h1: '토큰화 다이아몬드 뉴스' },
  },
  regulation: {
    es: { h1: 'Regulación de commodities tokenizadas' },
    ja: { h1: '規制のコモディティニュース' },
    ko: { h1: '규제와 원자재 뉴스' },
  },
  xrpl: {
    es: { h1: 'Noticias XRPL de commodities tokenizadas' },
    ja: { h1: 'XRPLのトークン化コモディティニュース' },
    ko: { h1: 'XRPL 토큰화 원자재 뉴스' },
  },
  'other-chains': {
    es: { h1: 'Commodities en otras cadenas' },
    ja: { h1: '他チェーンのコモディティニュース' },
    ko: { h1: '다른 체인 원자재 뉴스' },
  },
};

const BRIEF: Record<string, Record<ProseLocale, Copy>> = {
  '2026-11-05-unverified-gold-rmeld': {
    es: { h1: 'GOLD no verificado sigue CRITICAL' },
    ja: { h1: '未確認のGOLDはCRITICALのまま' },
    ko: { h1: '확인되지 않은 GOLD는 CRITICAL' },
  },
};

export function localeCommodityCopy(locale: ProseLocale, slug: string): LocaleHeading {
  return pack(COMMODITY[slug]?.[locale], locale);
}

export function localeLedgerCopy(locale: ProseLocale, id: string): LocaleHeading {
  return pack(LEDGER[id]?.[locale], locale);
}

export function localeLearnCopy(locale: ProseLocale, slug: string): LocaleHeading {
  return pack(LEARN[slug]?.[locale], locale);
}

export function localeNewsLedgerCopy(locale: ProseLocale, ledger: string): LocaleHeading {
  return pack(NEWS_LEDGER[ledger]?.[locale], locale);
}

export function localeNewsTagCopy(locale: ProseLocale, tag: string): LocaleHeading {
  return pack(NEWS_TAG[tag]?.[locale], locale);
}

export function localeSnapshotCopy(locale: ProseLocale, week: string): LocaleHeading {
  const h1 = locale === 'es' ? `Instantánea commodity ${week}` : locale === 'ja' ? `コモディティスナップショット ${week}` : `원자재 스냅숏 ${week}`;
  return pack({ h1 }, locale);
}

export function localeBriefCopy(locale: ProseLocale, brief: { slug: string; date: string }): LocaleHeading {
  const known = BRIEF[brief.slug]?.[locale];
  if (known) return pack(known, locale);
  const h1 = locale === 'es' ? `Nota del ${brief.date}` : locale === 'ja' ? `${brief.date}のノート` : `${brief.date} 노트`;
  return pack({ h1 }, locale);
}

export function localeNewsWeekCopy(locale: ProseLocale, week: string): LocaleHeading {
  const n = String(Number(week.split('-W')[1] ?? ''));
  const h1 = locale === 'es'
    ? `Semana ${n}: commodities tokenizadas`
    : locale === 'ja'
      ? `第${n}週のコモディティまとめ`
      : `${n}주 토큰화 원자재 정리`;
  return pack({ h1 }, locale);
}
