// Translatable chrome for the four localized top pages.
// Data values (dates, firm names, token names, supply figures, freshness
// labels computed from the registry) are rendered from the same modules as
// the English pages and are not frozen into these strings.

import type { Locale } from './locales.js';

export interface TopMessages {
  titleHome: string;
  descriptionHome: string;
  h1Home: string;
  ledeHome: string;
  boardNote: string;
  footerDisclaimer: string;
  citeAs: string;
  langNav: string;
  skip: string;
  titleAttestations: string;
  descriptionAttestations: string;
  h1Attestations: string;
  introAttestations: string;
  checkedAttestations: string;
  titleCompare: string;
  descriptionCompare: string;
  h1Compare: string;
  introCompare: string;
  updatedCompare: string;
  titleLearn: string;
  descriptionLearn: string;
  h1Learn: string;
  shortAnswers: string;
  seeAlso: string;
  navHome: string;
  navAttestations: string;
  navCompare: string;
  navLearn: string;
  restInEnglish: string;
  learnBody: (asOf: string) => string;
  compareIntro: (asOf: string, checked: string) => string;
}

const DISCLAIMER_EN = 'Public XRPL, Solana, Stellar and Ethereum readings, plus a spot price for gold, silver, platinum, and palladium. Not investment advice and not proof of reserves. RLUSD and USDV are valued at a nominal $1. Measured is not a safety rating.';

export const MESSAGES: Record<Locale, TopMessages> = {
  en: {
    titleHome: 'ReserveWatch · Tokenized commodity reserve health',
    descriptionHome: 'On-chain reserve health for tokenized assets on XRPL, Solana, and Stellar. Not a vault check or a buy or sell rating.',
    h1Home: 'On-chain reserve health for tokenized assets',
    ledeHome: 'Public readings for tokenized assets. XRPL is the default view. Solana, Stellar, and Ethereum are the other tabs. Supplies are not added across ledgers. Not a buy or sell list.',
    boardNote: 'The token board below uses the same live readings as the English page.',
    footerDisclaimer: DISCLAIMER_EN,
    citeAs: 'Cite as',
    langNav: 'Languages',
    skip: 'Skip to content',
    titleAttestations: 'Commodity token attestation freshness · ReserveWatch',
    descriptionAttestations: 'Dated issuer attestation reports and live proof-of-reserves feeds for tracked commodity tokens. ReserveWatch has not audited any vault.',
    h1Attestations: 'Attestation freshness',
    introAttestations: "ReserveWatch lists the issuer's published attestation date and whether that issuer publishes a live proof-of-reserves feed for each tracked commodity token. Issuer's published report; ReserveWatch has not audited any vault.",
    checkedAttestations: 'Registry checked {checked}. Freshness is computed on {asOf} from the report date and the issuer\'s stated cadence. A missing date stays "Not published / none found".',
    titleCompare: 'PAXG vs XAUT attestation facts · ReserveWatch',
    descriptionCompare: 'Dated PAXG and XAUT attestation facts: cadence, reserve and report dates, firms, live PoR, bar lookup, and chains. Not a ranking.',
    h1Compare: 'PAXG vs XAUT: attestation clocks, reserve dates, and live feeds',
    introCompare: '',
    updatedCompare: '',
    titleLearn: 'Attestation vs audit vs proof of reserves · ReserveWatch',
    descriptionLearn: 'How an audit, an attestation, and a proof-of-reserves feed differ, with a dated table from ReserveWatch registry rows. Not advice.',
    h1Learn: 'Attestation, audit, and proof of reserves',
    shortAnswers: 'Short answers',
    seeAlso: 'See also',
    navHome: 'Home',
    navAttestations: 'Attestations',
    navCompare: 'PAXG vs XAUT',
    navLearn: 'Attestation vs audit',
    restInEnglish: 'The disclaimer, terms, privacy notice, data license, contact page, and independence page stay in English. That English text governs.',
    learnBody: () => '',
    compareIntro: () => '',
  },
  es: {
    titleHome: 'ReserveWatch · Reserva de materias primas tokenizadas',
    descriptionHome: 'Salud de reservas en cadena de activos tokenizados en XRPL, Solana y Stellar. No es una inspección de bóveda ni una recomendación de compra o venta.',
    h1Home: 'Salud de reservas en cadena para activos tokenizados',
    ledeHome: 'Lecturas públicas de activos tokenizados. XRPL es la vista predeterminada. Solana, Stellar y Ethereum son las otras pestañas. Los suministros no se suman entre libros. No es una lista de compra o venta.',
    boardNote: 'El tablero de tokens usa las mismas lecturas en vivo que la página en inglés. Los nombres, fechas y cifras no están congelados en la traducción.',
    footerDisclaimer: 'Lecturas públicas de XRPL, Solana, Stellar y Ethereum, más un precio de referencia para oro, plata, platino y paladio. No es asesoramiento de inversión ni prueba de reservas. RLUSD y USDV se valoran a un valor nominal de 1 USD. Una lectura tomada no es una calificación de seguridad.',
    citeAs: 'Citar como',
    langNav: 'Idiomas',
    skip: 'Saltar al contenido',
    titleAttestations: 'Frescura de atestaciones de commodities · ReserveWatch',
    descriptionAttestations: 'Informes de atestación publicados por el emisor y feeds de prueba de reservas para tokens de materias primas. ReserveWatch no ha auditado ninguna bóveda.',
    h1Attestations: 'Frescura de las atestaciones',
    introAttestations: 'ReserveWatch enumera la fecha de atestación publicada por el emisor y si ese emisor publica un feed continuo de prueba de reservas para cada token de materia prima seguido. Informe publicado por el emisor; ReserveWatch no ha auditado ninguna bóveda.',
    checkedAttestations: 'Registro comprobado el {checked}. La frescura se calcula el {asOf} a partir de la fecha del informe y de la cadencia declarada por el emisor. Una fecha ausente permanece como "Not published / none found".',
    titleCompare: 'Hechos de atestación PAXG y XAUT · ReserveWatch',
    descriptionCompare: 'Hechos fechados de PAXG y XAUT: cadencia, fechas de reserva e informe, firmas, PoR en vivo, consulta de barras y cadenas. No es un ranking.',
    h1Compare: 'PAXG y XAUT: relojes de atestación, fechas de reserva y feeds',
    introCompare: '',
    updatedCompare: '',
    titleLearn: 'Atestación, auditoría y prueba de reservas · ReserveWatch',
    descriptionLearn: 'Auditoría, atestación y prueba de reservas, con una tabla fechada del registro de ReserveWatch. No es asesoramiento.',
    h1Learn: 'Atestación, auditoría y prueba de reservas',
    shortAnswers: 'Respuestas breves',
    seeAlso: 'Véase también',
    navHome: 'Inicio',
    navAttestations: 'Atestaciones',
    navCompare: 'PAXG y XAUT',
    navLearn: 'Atestación y auditoría',
    restInEnglish: 'El aviso, los términos, la privacidad, la licencia de datos, el contacto y la independencia siguen en inglés. Ese texto en inglés es el que rige.',
    learnBody: asOf => `<!--asOf:${asOf}-->`,
    compareIntro: (asOf, checked) => `<!--${asOf}|${checked}-->`,
  },
  ja: {
    titleHome: 'ReserveWatch · トークン化コモディティの準備金',
    descriptionHome: 'XRPL、Solana、Stellar上のトークン化資産のオンチェーン準備金の状況。保管庫の検査でも、売買の評価でもありません。',
    h1Home: 'トークン化資産のオンチェーン準備金の状況',
    ledeHome: 'トークン化資産の公開読取りです。既定の表示はXRPLです。Solana、Stellar、Ethereumは他のタブです。供給は台帳をまたいで足しません。売買リストではありません。',
    boardNote: '下のトークン掲示板は英語ページと同じライブ読取りです。名称・日付・数値は翻訳文に固定していません。',
    footerDisclaimer: 'XRPL、Solana、Stellar、Ethereumの公開読取りと、金・銀・プラチナ・パラジウムのスポット価格です。投資助言ではなく、準備金の証明でもありません。RLUSDとUSDVは額面1ドルで評価します。測定できたという表示は安全性の格付けではありません。',
    citeAs: '引用',
    langNav: '言語',
    skip: '本文へスキップ',
    titleAttestations: 'コモディティ・トークンの証明の鮮度 · ReserveWatch',
    descriptionAttestations: '追跡中のコモディティ・トークンについて、発行者が公表した証明報告とライブの準備金証明フィード。ReserveWatchは保管庫を監査していません。',
    h1Attestations: '証明報告の鮮度',
    introAttestations: 'ReserveWatchは、追跡中の各コモディティ・トークンについて、発行者が公表した証明日と、ライブの準備金証明フィードの有無を掲げます。発行者の公表報告であり、ReserveWatchは保管庫を監査していません。',
    checkedAttestations: '登録の確認日は{checked}です。鮮度は{asOf}時点で、報告日と発行者が述べた周期から計算します。日付がない場合は "Not published / none found" のままです。',
    titleCompare: 'PAXGとXAUTの証明事実 · ReserveWatch',
    descriptionCompare: 'PAXGとXAUTの日付付き事実：周期、準備金日と報告日、事務所、ライブPoR、地金照会、チェーン。順位付けではありません。',
    h1Compare: 'PAXGとXAUT：証明の周期、準備金日、ライブフィード',
    introCompare: '',
    updatedCompare: '',
    titleLearn: '証明・監査・準備金証明の違い · ReserveWatch',
    descriptionLearn: '監査、アテステーション、準備金証明フィードの違いと、ReserveWatch登録行から作った日付付き表。助言ではありません。',
    h1Learn: 'アテステーション、監査、準備金証明',
    shortAnswers: '短い回答',
    seeAlso: '関連',
    navHome: 'ホーム',
    navAttestations: '証明の鮮度',
    navCompare: 'PAXGとXAUT',
    navLearn: '証明と監査',
    restInEnglish: '免責、利用条件、プライバシー、データライセンス、連絡先、独立性のページは英語のままです。その英語の文面が優先します。',
    learnBody: asOf => `<!--asOf:${asOf}-->`,
    compareIntro: (asOf, checked) => `<!--${asOf}|${checked}-->`,
  },
  ko: {
    titleHome: 'ReserveWatch · 토큰화 원자재 준비금 현황',
    descriptionHome: 'XRPL, Solana, Stellar 위 토큰화 자산의 온체인 준비금 현황입니다. 금고 검사도, 매수·매도 평가도 아닙니다.',
    h1Home: '토큰화 자산의 온체인 준비금 현황',
    ledeHome: '토큰화 자산의 공개 판독입니다. 기본 보기는 XRPL입니다. Solana, Stellar, Ethereum은 다른 탭입니다. 공급은 원장끼리 더하지 않습니다. 매수·매도 목록이 아닙니다.',
    boardNote: '아래 토큰 보드는 영어 페이지와 같은 실시간 판독을 사용합니다. 이름, 날짜, 수치는 번역문에 고정되어 있지 않습니다.',
    footerDisclaimer: 'XRPL, Solana, Stellar, Ethereum의 공개 판독과 금, 은, 백금, 팔라듐의 현물 가격입니다. 투자 자문이 아니며 준비금 증명도 아닙니다. RLUSD와 USDV는 액면 1달러로 평가합니다. 측정됐다는 표시는 안전 등급이 아닙니다.',
    citeAs: '인용',
    langNav: '언어',
    skip: '본문으로 건너뛰기',
    titleAttestations: '원자재 토큰 증명 신선도 · ReserveWatch',
    descriptionAttestations: '추적 중인 원자재 토큰의 발행자 공표 증명 보고서와 실시간 준비금 증명 피드. ReserveWatch는 어떤 금고도 감사하지 않았습니다.',
    h1Attestations: '증명 보고서의 신선도',
    introAttestations: 'ReserveWatch는 추적 중인 각 원자재 토큰에 대해 발행자가 공표한 증명 날짜와 실시간 준비금 증명 피드 여부를 적습니다. 발행자가 공표한 보고이며, ReserveWatch는 어떤 금고도 감사하지 않았습니다.',
    checkedAttestations: '등록부 확인일은 {checked}입니다. 신선도는 {asOf} 기준으로 보고서 날짜와 발행자가 밝힌 주기에서 계산합니다. 날짜가 없으면 "Not published / none found"로 남습니다.',
    titleCompare: 'PAXG와 XAUT 증명 사실 · ReserveWatch',
    descriptionCompare: '날짜가 적힌 PAXG와 XAUT 사실: 주기, 준비금·보고서 날짜, 법인, 실시간 PoR, 바 조회, 체인. 순위가 아닙니다.',
    h1Compare: 'PAXG와 XAUT: 증명 주기, 준비금 날짜, 실시간 피드',
    introCompare: '',
    updatedCompare: '',
    titleLearn: '증명·감사·준비금 증명 차이 · ReserveWatch',
    descriptionLearn: '감사, 증명(attestation), 준비금 증명 피드의 차이와 ReserveWatch 등록 행으로 만든 날짜 테이블. 자문이 아닙니다.',
    h1Learn: '증명, 감사, 그리고 준비금 증명',
    shortAnswers: '짧은 답변',
    seeAlso: '관련 페이지',
    navHome: '홈',
    navAttestations: '증명 신선도',
    navCompare: 'PAXG와 XAUT',
    navLearn: '증명과 감사',
    restInEnglish: '고지, 약관, 개인정보, 데이터 라이선스, 연락처, 독립성 페이지는 영어로 둡니다. 그 영어 문안이 기준입니다.',
    learnBody: asOf => `<!--asOf:${asOf}-->`,
    compareIntro: (asOf, checked) => `<!--${asOf}|${checked}-->`,
  },
};

export function msg(locale: Locale): TopMessages {
  return MESSAGES[locale];
}
