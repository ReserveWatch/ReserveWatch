// One or two factual sentences for a token page, from readings the site already has.
// A missing figure stays "Not measured". A measured zero is not written as $0.
// No grade, score, safe/unsafe label, investment advice, or reserve claim.
import { commodityMeta } from './config/tokens.js';
import { dailyHistory } from './daily-log.js';
import { tokenHistory } from './history.js';
import { nameWithCode } from './ledgers/registry.js';
import type { Locale } from './i18n/locales.js';
import { formatCount, formatUsd } from './i18n/ui.js';

export type VolumeFact = 'not-measured' | 'measured-zero' | { usd: number };

export interface ReadingFact {
  locale: Locale;
  name: string;
  code: string;
  ledger: string;
  /** Commodity class code, such as XAU or DIAMOND. */
  metal: string;
  supply: number | null;
  holders: number | null;
  /** YYYY-MM-DD of this reading, or null when the run has no timestamp. */
  asOf: string | null;
  /** YYYY-MM-DD the saved daily series last changed, or null. */
  changedOn: string | null;
  /** Days kept in the saved series. Zero means no earlier reading is on file. */
  historyDays: number;
  volume: VolumeFact;
}

const COMMODITY: Record<string, Record<Locale, string>> = {
  gold: { en: 'gold', es: 'oro', ja: '金', ko: '금' },
  silver: { en: 'silver', es: 'plata', ja: '銀', ko: '은' },
  platinum: { en: 'platinum', es: 'platino', ja: 'プラチナ', ko: '백금' },
  palladium: { en: 'palladium', es: 'paladio', ja: 'パラジウム', ko: '팔라듐' },
  oil: { en: 'crude oil', es: 'petróleo', ja: '原油', ko: '원유' },
  'natural-gas': { en: 'natural gas', es: 'gas natural', ja: '天然ガス', ko: '천연가스' },
  energy: { en: 'electricity', es: 'electricidad', ja: '電力', ko: '전력' },
  uranium: { en: 'uranium', es: 'uranio', ja: 'ウラン', ko: '우라늄' },
  copper: { en: 'copper', es: 'cobre', ja: '銅', ko: '구리' },
  diamonds: { en: 'diamonds', es: 'diamantes', ja: 'ダイヤモンド', ko: '다이아몬드' },
  timber: { en: 'timber', es: 'madera', ja: '木材', ko: '목재' },
  wheat: { en: 'wheat', es: 'trigo', ja: '小麦', ko: '밀' },
  soybeans: { en: 'soybeans', es: 'soja', ja: '大豆', ko: '대두' },
  corn: { en: 'corn', es: 'maíz', ja: 'トウモロコシ', ko: '옥수수' },
  cotton: { en: 'cotton', es: 'algodón', ja: '綿', ko: '면화' },
  agriculture: { en: 'crops', es: 'cultivos', ja: '作物', ko: '작물' },
  other: { en: 'other commodities', es: 'otras materias primas', ja: 'その他のコモディティ', ko: '기타 원자재' },
};

const NOT_MEASURED: Record<Locale, string> = {
  en: 'Not measured',
  es: 'No medido',
  ja: '測定されていない',
  ko: '측정되지 않음',
};

const MEASURED_ZERO: Record<Locale, string> = {
  en: 'Measured zero',
  es: 'Cero medido',
  ja: '測定されたゼロ',
  ko: '측정된 영',
};

function commodityWord(metal: string, locale: Locale): string {
  const slug = commodityMeta(metal).slug;
  return COMMODITY[slug]?.[locale] ?? commodityMeta(metal).name;
}

function figure(n: number | null, locale: Locale): string {
  if (n == null || !Number.isFinite(n)) return NOT_MEASURED[locale];
  return formatCount(n, locale, 0);
}

function day(value: string | null, locale: Locale): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NOT_MEASURED[locale];
  return value;
}

function volumeText(volume: VolumeFact, locale: Locale): string {
  if (volume === 'not-measured') return NOT_MEASURED[locale];
  if (volume === 'measured-zero') return MEASURED_ZERO[locale];
  if (!Number.isFinite(volume.usd) || volume.usd <= 0) return NOT_MEASURED[locale];
  return formatUsd(volume.usd, locale, volume.usd >= 100 ? 0 : 2);
}

function changeText(fact: ReadingFact): string {
  const when = fact.changedOn && /^\d{4}-\d{2}-\d{2}$/.test(fact.changedOn) ? fact.changedOn : null;
  if (fact.locale === 'es') {
    if (when) return `La serie diaria guardada cambió por última vez el ${when}.`;
    if (fact.historyDays > 0) return 'La serie diaria guardada no muestra un cambio de un día a otro.';
    return 'No hay una lectura diaria anterior en el archivo, así que la fecha del cambio no está medida.';
  }
  if (fact.locale === 'ja') {
    if (when) return `保存された日次系列が最後に変わったのは${when}です。`;
    if (fact.historyDays > 0) return '保存された日次系列に日ごとの変化はありません。';
    return '以前の日次読取りがファイルに無いので、変化した日は測定されていません。';
  }
  if (fact.locale === 'ko') {
    if (when) return `저장된 일일 계열이 마지막으로 바뀐 날은 ${when}입니다.`;
    if (fact.historyDays > 0) return '저장된 일일 계열에는 하루 사이의 변화가 없습니다.';
    return '이전 일일 판독이 파일에 없어 변화한 날짜는 측정되지 않았습니다.';
  }
  if (when) return `The saved daily series last changed on ${when}.`;
  if (fact.historyDays > 0) return 'No day-to-day change is in the saved daily series.';
  return 'No earlier daily reading is on file, so a change date is not measured.';
}

const escFact = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function readingFactHtml(fact: ReadingFact): string {
  return `<p class="reading-fact">${escFact(readingFactText(fact))}</p>`;
}

/** Plain text. Callers that build their own markup should escape it. */
export function readingFactText(fact: ReadingFact): string {
  const commodity = commodityWord(fact.metal, fact.locale);
  const supply = figure(fact.supply, fact.locale);
  const holders = figure(fact.holders, fact.locale);
  const asOf = day(fact.asOf, fact.locale);
  const volume = volumeText(fact.volume, fact.locale);
  const change = changeText(fact);
  const label = nameWithCode(fact.name, fact.code);
  if (fact.locale === 'es') {
    return `La última lectura pública de ${label} en ${fact.ledger} es un token de ${commodity}. El suministro en circulación es ${supply}. Los tenedores son ${holders}. La fecha de la lectura es ${asOf}. ${change} El volumen de 7 días en este libro es ${volume}. Esa cifra no se suma a ningún otro libro.`;
  }
  if (fact.locale === 'ja') {
    return `${fact.ledger}の${commodity}トークン${label}の最新の公開読取りです。流通供給は${supply}です。保有者は${holders}です。読取りの日付は${asOf}です。${change}この台帳の7日出来高は${volume}です。この数字は他の台帳には足しません。`;
  }
  if (fact.locale === 'ko') {
    return `${fact.ledger}의 ${commodity} 토큰 ${label}에 대한 최신 공개 판독입니다. 유통 공급은 ${supply}입니다. 보유자는 ${holders}입니다. 판독 날짜는 ${asOf}입니다. ${change} 이 원장의 7일 거래량은 ${volume}입니다. 이 수치는 다른 원장에 더하지 않습니다.`;
  }
  return `The latest public reading of ${label} on ${fact.ledger} is one ${commodity} commodity token. Circulating supply is ${supply}. Holders are ${holders}. The reading date is ${asOf}. ${change} Seven-day volume on this ledger is ${volume}. That figure is not added to any other ledger.`;
}

export function historyCue(tokenId: string, dir?: string): { changedOn: string | null; historyDays: number } {
  // The token page table is the daily-history series. Use that series first so the lead sentence
  // cannot say "no earlier daily reading" while the table shows a 24h change.
  const daily = dailyHistory(tokenId, undefined, dir);
  if (daily?.days.length) {
    let changedOn: string | null = null;
    for (let i = daily.days.length - 1; i > 0; i--) {
      if (daily.days[i].supply !== daily.days[i - 1].supply) {
        changedOn = daily.days[i].day;
        break;
      }
    }
    return { changedOn, historyDays: daily.days.length };
  }
  const history = tokenHistory(tokenId, dir);
  const changedOn = history.lastChange && /^\d{4}-\d{2}-\d{2}$/.test(history.lastChange) ? history.lastChange : null;
  return { changedOn, historyDays: history.days.length };
}

export function usdVolumeKind(measured: boolean, usd: number | null | undefined): VolumeFact {
  if (!measured || usd == null || !Number.isFinite(usd)) return 'not-measured';
  if (usd === 0) return 'measured-zero';
  if (usd < 0) return 'not-measured';
  return { usd };
}
