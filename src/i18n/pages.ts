import { ATTESTATION_DISCLAIMER, PUBLIC_RECORD_DISCLAIMER } from '../content/attestations.js';
import { hasLocaleRoute, isLocaleInnerPath, isTranslatedPath, localizedHref, localizedPath, LOCALE_META, stripLocale, type Locale, type TranslatedPath } from './locales.js';
import { msg } from './messages.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Language links point at the same page when a translation exists, otherwise at that language's home. */
export function languageTarget(path: string): string {
  const bare = stripLocale((path || '/').split('?')[0] || '/').path || '/';
  if (bare === '/' || isTranslatedPath(bare) || isLocaleInnerPath(bare) || hasLocaleRoute(bare)) return bare;
  return '/';
}

export function languageSwitcher(locale: Locale, path: string): string {
  const target = languageTarget(path);
  const links = (['en', 'es', 'ja', 'ko'] as const).map(code => {
    const href = localizedHref(code, target);
    const label = LOCALE_META[code].native;
    const current = code === locale ? ' aria-current="page"' : '';
    return `<a href="${esc(href)}" lang="${code}" hreflang="${code}"${current}>${esc(label)}</a>`;
  }).join(' · ');
  const copy = msg(locale);
  return `<nav class="langs" aria-label="${esc(copy.langNav)}">${links}</nav>`;
}

export function legalEnglishNote(locale: Locale): string {
  return `<p class="muted legal-note">${esc(msg(locale).restInEnglish)}</p>`;
}

export function localeSectionNav(locale: Locale): string {
  const copy = msg(locale);
  const item = (path: TranslatedPath, label: string) => `<a href="${esc(localizedPath(locale, path))}">${esc(label)}</a>`;
  return `<p class="muted">${item('/', copy.navHome)} · ${item('/attestations', copy.navAttestations)} · ${item('/compare/paxg-vs-xaut', copy.navCompare)} · ${item('/learn/attestation-vs-audit-vs-proof-of-reserves', copy.navLearn)}</p>`;
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? '');
}

export function attestationsLocaleIntro(locale: Locale, asOf: string, checked: string): string {
  const copy = msg(locale);
  return `<p class="cite-summary">${esc(copy.introAttestations)}</p>
<p class="muted">${esc(fill(copy.checkedAttestations, { checked, asOf }))}</p>`;
}

export function compareLocaleIntro(locale: Locale, asOf: string, checked: string): string {
  if (locale === 'es') {
    return `<p class="notice"><b>Resumen:</b> Esta página coloca juntos los hechos de atestación publicados por el emisor para PAXG y XAUT. Las cifras salen del mismo registro que alimenta <a href="${localizedPath(locale, '/attestations')}">/attestations</a> y /api/attestations. La página está fechada el ${esc(asOf)}. No dice qué token es mejor, y no es asesoramiento de inversión. Informe publicado por el emisor; ReserveWatch no ha auditado ninguna bóveda.</p>
<p class="muted">Registro comprobado el ${esc(checked)}. La frescura se calcula el ${esc(asOf)}. Las fechas, firmas, cadenas y el estado del feed se leen del registro; no están congelados en esta traducción.</p>`;
  }
  if (locale === 'ja') {
    return `<p class="notice"><b>要約:</b> このページは、発行者が公表したPAXGとXAUTの証明事実を並べます。数値は <a href="${localizedPath(locale, '/attestations')}">/attestations</a> および /api/attestations と同じ登録から来ます。日付は${esc(asOf)}です。どちらが優れているとは述べず、投資助言でもありません。発行者の公表報告であり、ReserveWatchは保管庫を監査していません。</p>
<p class="muted">登録の確認日は${esc(checked)}です。鮮度は${esc(asOf)}時点で計算します。日付、事務所、チェーン、フィードの有無は登録から読み、この翻訳文に固定していません。</p>`;
  }
  return `<p class="notice"><b>요약:</b> 이 페이지는 발행자가 공표한 PAXG와 XAUT의 증명 사실을 나란히 둡니다. 수치는 <a href="${localizedPath(locale, '/attestations')}">/attestations</a> 및 /api/attestations와 같은 등록부에서 옵니다. 페이지 기준일은 ${esc(asOf)}입니다. 어느 토큰이 더 낫다고 말하지 않으며, 투자 자문이 아닙니다. 발행자가 공표한 보고이며, ReserveWatch는 어떤 금고도 감사하지 않았습니다.</p>
<p class="muted">등록부 확인일은 ${esc(checked)}입니다. 신선도는 ${esc(asOf)} 기준으로 계산합니다. 날짜, 법인, 체인, 피드 여부는 등록부에서 읽으며 이 번역문에 고정되어 있지 않습니다.</p>`;
}

export function learnLocaleProse(locale: Locale, asOf: string): string {
  if (locale === 'es') {
    return `<p class="notice"><b>Resumen:</b> «Auditoría», «atestación» y «prueba de reservas» no son intercambiables. Una auditoría de estados financieros emite una opinión sobre esos estados. Una atestación o encargo de aseguramiento informa sobre una afirmación concreta, por ejemplo saldos en una fecha nombrada. «Prueba de reservas» es una expresión de la industria, no una sola norma profesional, y puede significar un informe fechado, procedimientos convenidos o un feed de datos en vivo. La tabla siguiente reproduce las filas del registro de ReserveWatch a fecha ${esc(asOf)}. Informe publicado por el emisor; ReserveWatch no ha auditado ninguna bóveda. Esta página es educativa, no es asesoramiento de inversión.</p>
<h2>1. Qué es una auditoría de estados financieros</h2>
<p>Según las Normas Internacionales de Auditoría (ISA) del Consejo de Normas Internacionales de Auditoría y Aseguramiento (IAASB), y según las normas AU-C del AICPA en Estados Unidos, una auditoría de estados financieros es un examen que concluye con una opinión sobre si esos estados están presentados fielmente, en todos los aspectos materiales, de conformidad con un marco de información financiera declarado. El objeto es el conjunto de los estados financieros, no una sola cifra de reserva tomada por separado. ReserveWatch no realiza auditorías.</p>
<p class="muted">Fuentes primarias: Normas Internacionales de Auditoría del IAASB; AICPA AU-C sección 200 (objetivos globales del auditor independiente).</p>
<h2>2. Qué es una atestación o un encargo de aseguramiento</h2>
<p>Una atestación o un encargo de aseguramiento informa sobre un asunto o una afirmación concretos, por ejemplo la declaración de un emisor sobre los activos de reserva en una fecha nombrada. La norma del IAASB para ese trabajo, distinto de las auditorías o revisiones de información financiera histórica, es la ISAE 3000 (revisada). En Estados Unidos, las normas de atestación del AICPA (AT-C) cubren encargos de examen, de revisión y de procedimientos convenidos. Un examen bajo esas normas ofrece seguridad razonable. Una revisión ofrece seguridad limitada. La firma, la norma, la fecha de la reserva y la fecha del informe son hechos distintos. ReserveWatch registra esos hechos cuando el emisor los publica; no realiza el encargo.</p>
<p class="muted">Fuentes primarias: IAASB, ISAE 3000 (revisada), <em>Assurance Engagements Other than Audits or Reviews of Historical Financial Information</em>; normas de atestación AT-C del AICPA.</p>
<h2>3. Qué son los procedimientos convenidos</h2>
<p>Los procedimientos convenidos (AUP) son un encargo distinto. Según la ISRS 4400 (revisada) y la sección 215 de AT-C del AICPA, el profesional aplica los procedimientos que acuerda la parte contratante y luego informa de los hallazgos fácticos. El informe no emite una opinión de auditoría ni una conclusión de aseguramiento sobre el asunto en su conjunto. Algunos emisores de materias primas tokenizadas publican informes AUP sobre inventarios de metal. Cuando el registro tiene un campo de tipo de encargo, esta página lo muestra; si está vacío, dice «Not stated on file» en lugar de adivinar.</p>
<p class="muted">Fuentes primarias: IAASB, ISRS 4400 (revisada), <em>Agreed-Upon Procedures Engagements</em>; AICPA AT-C sección 215.</p>
<h2>4. Qué es una inspección física</h2>
<p>Una inspección física es una visita para contar o inspeccionar metal u otro inventario. Puede ser un informe independiente, o una evidencia usada dentro de un encargo de aseguramiento o de procedimientos convenidos. La fecha de una inspección no es lo mismo que una opinión de auditoría sobre estados financieros, y no prueba que el suministro en cadena de hoy esté respaldado en una bóveda. ReserveWatch no ha realizado ninguna inspección.</p>
<h2>5. Qué se entiende por «prueba de reservas»</h2>
<p>«Prueba de reservas» no es un término definido en las normas ISA, ISAE, ISRS ni AT-C del AICPA. Los emisores y los mercados usan la expresión para publicaciones distintas:</p>
<ul>
<li>Un informe independiente fechado (un examen, una revisión o procedimientos convenidos) que enumera activos de reserva a una fecha nombrada.</li>
<li>Un feed de datos continuo o actualizado con frecuencia, a veces llamado feed de prueba de reservas en vivo, publicado por el emisor o por un proveedor nombrado.</li>
<li>Un esquema criptográfico o de árbol de Merkle que permite a un tenedor comprobar su inclusión en un conjunto publicado. Eso es un método técnico, no un sustituto de una norma profesional.</li>
</ul>
<p>Un feed en vivo, cuando existe, es una publicación del emisor (o del proveedor). No es una auditoría de ReserveWatch, y por sí solo no significa que se haya realizado una auditoría de estados financieros. El registro de este sitio anota si hay un feed en vivo, la fecha de la reserva y la fecha del informe cuando esos campos existen. El suministro en la cadena es un recuento de tokens. No es prueba de reservas.</p>
<h2>6. Tabla fechada del registro</h2>
<p>Las filas siguientes son los mismos registros de tokens de materias primas que ReserveWatch publica en <a href="${localizedPath(locale, '/attestations')}">/attestations</a> y en /api/attestations. No son una puntuación ni una inspección de bóveda. Las fechas y los nombres propios se leen del registro y no están congelados en esta traducción.</p>`;
  }
  if (locale === 'ja') {
    return `<p class="notice"><b>要約:</b> 「監査」「アテステーション（証明業務）」「プルーフ・オブ・リザーブ（準備金証明）」は同じ意味ではありません。財務諸表監査は財務諸表に対する意見を示します。アテステーションまたは保証業務は、指定日の残高のような特定の主張について報告します。「プルーフ・オブ・リザーブ」は業界用語であり、単一の職業基準ではなく、日付付き報告、合意された手続、またはライブのデータフィードを指すことがあります。下の表は ${esc(asOf)} 時点の ReserveWatch 登録行をそのまま示します。発行者の公表報告であり、ReserveWatch は保管庫を監査していません。このページは説明であり、投資助言ではありません。</p>
<h2>1. 財務諸表監査とは</h2>
<p>国際監査・保証基準審議会（IAASB）の国際監査基準（ISA）、および米国の AICPA AU-C 監査基準では、財務諸表監査は、指定された財務報告の枠組みに従い、財務諸表がすべての重要な点において適正に表示されているかどうかについて意見を述べるための検討です。対象は財務諸表全体であり、単独の準備金の数字だけではありません。ReserveWatch は監査を行いません。</p>
<p class="muted">一次資料: IAASB 国際監査基準; AICPA AU-C セクション 200（独立監査人の全体的な目的）。</p>
<h2>2. アテステーションまたは保証業務とは</h2>
<p>アテステーションまたは保証業務は、指定日における準備資産に関する発行者の表明など、特定の主題または主張について報告します。過去の財務情報の監査またはレビュー以外の当該業務に関する IAASB の基準は ISAE 3000（改訂）です。米国では、AICPA のアテステーション基準（AT-C）が、検討（examination）、レビュー、および合意された手続を扱います。これらの基準における検討は合理的保証を、レビューは限定的保証を提供します。事務所、基準、準備金の基準日、報告日は別々の事実です。ReserveWatch は発行者が公表したときにそれらの事実を記録しますが、業務自体は行いません。</p>
<p class="muted">一次資料: IAASB, ISAE 3000（改訂）, <em>Assurance Engagements Other than Audits or Reviews of Historical Financial Information</em>; AICPA AT-C アテステーション基準。</p>
<h2>3. 合意された手続とは</h2>
<p>合意された手続（AUP）は別の業務です。ISRS 4400（改訂）および AICPA AT-C セクション 215 では、実務者は契約当事者が合意した手続を実施し、事実としての発見事項を報告します。この報告は、主題全体に対する監査意見や保証結論を述べません。トークン化コモディティの発行者の中には、金属在庫に関する AUP 報告を公表するところがあります。登録に業務種別の欄がある場合はこのページに示し、空の場合は推測せず "Not stated on file" と示します。</p>
<p class="muted">一次資料: IAASB, ISRS 4400（改訂）, <em>Agreed-Upon Procedures Engagements</em>; AICPA AT-C セクション 215。</p>
<h2>4. 実地検査とは</h2>
<p>実地検査は、金属その他の在庫を数える、または確認するための訪問です。独立した報告であることも、保証業務や合意された手続の証拠として使われることもあります。検査日は財務諸表監査の意見と同じではなく、今日のオンチェーン供給が保管庫で裏付けられていることの証明でもありません。ReserveWatch は検査を行っていません。</p>
<h2>5. 「プルーフ・オブ・リザーブ」の使われ方</h2>
<p>「プルーフ・オブ・リザーブ」は ISA、ISAE、ISRS、AICPA AT-C のいずれにも定義された用語ではありません。発行者や市場は、次のような異なる公表物にこの語を使います。</p>
<ul>
<li>指定日における準備資産を列挙する、日付付きの独立報告（検討、レビュー、または合意された手続）。</li>
<li>発行者または指名された提供者が公表する、継続的または頻繁に更新されるデータフィード（ライブの準備金証明フィードと呼ばれることもあります）。</li>
<li>保有者が公表された集合への包含を確認できる暗号的または Merkle 木の仕組み。これは技術的方法であり、職業基準の代替ではありません。</li>
</ul>
<p>ライブフィードがある場合、それは発行者（または提供者）の公表です。ReserveWatch の監査ではなく、それだけで財務諸表監査が行われたことにはなりません。本サイトの登録は、ライブフィードの有無、準備金の基準日、報告日を、それらの欄があるときに記録します。オンチェーン供給はトークンの数です。準備金の証明ではありません。</p>
<h2>6. 日付付きの登録表</h2>
<p>次の行は、ReserveWatch が <a href="${localizedPath(locale, '/attestations')}">/attestations</a> および /api/attestations で公表しているコモディティ・トークンの記録と同じです。点数ではなく、保管庫の検査でもありません。日付と固有名詞は登録から読み、この翻訳文に固定していません。</p>`;
  }
  return `<p class="notice"><b>요약:</b> 「감사」, 「증명(attestation)」, 「준비금 증명(proof of reserves)」은 같은 말이 아닙니다. 재무제표 감사는 재무제표에 대한 의견을 제시합니다. 증명 또는 보증 업무는 지정일의 잔액과 같은 특정 주장에 대해 보고합니다. 「준비금 증명」은 업계 표현이지 하나의 직업 기준이 아니며, 날짜가 적힌 보고, 합의된 절차, 또는 실시간 데이터 피드를 가리킬 수 있습니다. 아래 표는 ${esc(asOf)} 기준 ReserveWatch 등록 행을 그대로 보여 줍니다. 발행자가 공표한 보고이며, ReserveWatch는 어떤 금고도 감사하지 않았습니다. 이 페이지는 설명이며 투자 자문이 아닙니다.</p>
<h2>1. 재무제표 감사란</h2>
<p>국제감사보증기준위원회(IAASB)의 국제감사기준(ISA)과 미국의 AICPA AU-C 감사기준에서, 재무제표 감사는 명시된 재무보고 체계에 따라 재무제표가 모든 중요한 측면에서 공정하게 표시되었는지에 대한 의견을 내기 위한 검토입니다. 대상은 재무제표 전체이며, 단독 준비금 숫자만이 아닙니다. ReserveWatch는 감사를 수행하지 않습니다.</p>
<p class="muted">일차 자료: IAASB 국제감사기준; AICPA AU-C 섹션 200(독립 감사인의 전반적 목적).</p>
<h2>2. 증명 또는 보증 업무란</h2>
<p>증명 또는 보증 업무는 지정일의 준비 자산에 관한 발행자 주장과 같은 특정 주제나 주장에 대해 보고합니다. 과거 재무정보의 감사나 검토가 아닌 이러한 업무에 대한 IAASB 기준은 ISAE 3000(개정)입니다. 미국에서는 AICPA 증명 기준(AT-C)이 검토(examination), 리뷰, 합의된 절차 업무를 다룹니다. 이 기준에서 검토는 합리적 확신을, 리뷰는 제한적 확신을 제공합니다. 법인, 기준, 준비금 기준일, 보고서 날짜는 서로 다른 사실입니다. ReserveWatch는 발행자가 공표하면 그 사실을 기록하며, 업무 자체는 수행하지 않습니다.</p>
<p class="muted">일차 자료: IAASB, ISAE 3000(개정), <em>Assurance Engagements Other than Audits or Reviews of Historical Financial Information</em>; AICPA AT-C 증명 기준.</p>
<h2>3. 합의된 절차란</h2>
<p>합의된 절차(AUP)는 다른 업무입니다. ISRS 4400(개정)과 AICPA AT-C 섹션 215에서 실무자는 의뢰 당사자가 합의한 절차를 수행한 뒤 사실 발견을 보고합니다. 이 보고는 주제 전체에 대한 감사 의견이나 보증 결론을 제시하지 않습니다. 일부 토큰화 원자재 발행자는 금속 재고에 관한 AUP 보고를 공표합니다. 등록부에 업무 유형 필드가 있으면 이 페이지에 보이고, 비어 있으면 추측하지 않고 "Not stated on file"로 표시합니다.</p>
<p class="muted">일차 자료: IAASB, ISRS 4400(개정), <em>Agreed-Upon Procedures Engagements</em>; AICPA AT-C 섹션 215.</p>
<h2>4. 실지 검사란</h2>
<p>실지 검사는 금속이나 다른 재고를 세거나 확인하기 위한 방문입니다. 독립 보고일 수도 있고, 보증 업무나 합의된 절차의 증거로 쓰일 수도 있습니다. 검사일은 재무제표 감사 의견과 같지 않으며, 오늘의 온체인 공급이 금고에서 뒷받침된다는 증명도 아닙니다. ReserveWatch는 어떤 검사도 수행하지 않았습니다.</p>
<h2>5. 「준비금 증명」이 쓰이는 방식</h2>
<p>「준비금 증명」은 ISA, ISAE, ISRS, AICPA AT-C에 정의된 용어가 아닙니다. 발행자와 시장은 이 말을 서로 다른 공표에 사용합니다.</p>
<ul>
<li>지정일의 준비 자산을 나열하는, 날짜가 적힌 독립 보고(검토, 리뷰, 또는 합의된 절차).</li>
<li>발행자 또는 지명된 제공자가 공표하는, 지속적이거나 자주 갱신되는 데이터 피드(실시간 준비금 증명 피드라고도 함).</li>
<li>보유자가 공표된 집합에 포함되어 있는지 확인할 수 있게 하는 암호 또는 Merkle 트리 방식. 이는 기술적 방법이며 직업 기준의 대체물이 아닙니다.</li>
</ul>
<p>실시간 피드가 있다면 그것은 발행자(또는 제공자)의 공표입니다. ReserveWatch의 감사가 아니며, 그것만으로 재무제표 감사가 수행되었다고 할 수 없습니다. 이 사이트의 등록부는 실시간 피드 여부, 준비금 기준일, 보고서 날짜를 해당 필드가 있을 때 기록합니다. 온체인 공급은 토큰 수입니다. 준비금 증명이 아닙니다.</p>
<h2>6. 날짜가 적힌 등록 표</h2>
<p>다음 행은 ReserveWatch가 <a href="${localizedPath(locale, '/attestations')}">/attestations</a>와 /api/attestations에 공표하는 원자재 토큰 기록과 같습니다. 점수가 아니며 금고 검사도 아닙니다. 날짜와 고유 명칭은 등록부에서 읽으며 이 번역문에 고정되어 있지 않습니다.</p>`;
}

export function disclaimersHtml(locale: Locale): string {
  const notice = locale === 'es'
    ? 'ReserveWatch no ha auditado ninguna bóveda. Esto no es asesoramiento de inversión, financiero, jurídico ni fiscal.'
    : locale === 'ja'
      ? 'ReserveWatch は保管庫を監査していません。投資、金融、法律、税務の助言ではありません。'
      : 'ReserveWatch는 어떤 금고도 감사하지 않았습니다. 투자, 금융, 법률 또는 세무 자문이 아닙니다.';
  return `<p class="meter-cap">${esc(ATTESTATION_DISCLAIMER)} ${esc(PUBLIC_RECORD_DISCLAIMER)} ${esc(notice)}</p>`;
}

export { esc };

export interface HomeSummary {
  asOf: string;
  tokens: number;
  issuers: number;
  volume: string;
  depth: string;
  critical: number;
  warn: number;
  ok: number;
}

export function translatedStateAnswer(locale: Locale, s: HomeSummary): string {
  const when = s.asOf ? s.asOf.slice(0, 10) : (locale === 'es' ? 'la última lectura' : locale === 'ja' ? '最新の読取り' : '최신 판독');
  if (locale === 'es') {
    return `A fecha ${when}, ReserveWatch seguía ${s.tokens} tokens de materias primas de ${s.issuers} emisores en el XRP Ledger. ${s.volume}. ${s.depth}. Los recuentos heredados fueron ${s.critical} critical, ${s.warn} warn y ${s.ok} ok. Esas etiquetas son la peor comprobación bruta, no una recomendación de compra o venta ni una prueba de reservas.`;
  }
  if (locale === 'ja') {
    return `${when} 時点で、ReserveWatch は XRP Ledger 上で ${s.issuers} の発行者による ${s.tokens} のコモディティ・トークンを追跡していました。${s.volume}。${s.depth}。レガシー件数は critical ${s.critical}、warn ${s.warn}、ok ${s.ok} でした。これらのラベルは最も重い生の点検であり、売買の評価でも準備金の証明でもありません。`;
  }
  return `${when} 기준으로 ReserveWatch는 XRP Ledger에서 ${s.issuers}개 발행자의 원자재 토큰 ${s.tokens}개를 추적했습니다. ${s.volume}. ${s.depth}. 레거시 건수는 critical ${s.critical}, warn ${s.warn}, ok ${s.ok}였습니다. 이 라벨은 가장 나쁜 원시 점검이며, 매수·매도 평가도 준비금 증명도 아닙니다.`;
}

export function volumeDepthPhrases(locale: Locale, volumeUsd: number | null, depthUsd: number | null): { volume: string; depth: string } {
  const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
  if (locale === 'es') {
    return {
      volume: volumeUsd == null ? 'El volumen en libro de 7 días no se midió' : `El volumen en libro de 7 días fue de unos ${usd(volumeUsd)}`,
      depth: depthUsd == null ? 'La profundidad AMM no se midió' : `La profundidad AMM de las piscinas seguidas fue de unos ${usd(depthUsd)}`,
    };
  }
  if (locale === 'ja') {
    return {
      volume: volumeUsd == null ? '7日間のオンレジャー出来高は測定されていません' : `7日間のオンレジャー出来高は約 ${usd(volumeUsd)} でした`,
      depth: depthUsd == null ? 'AMM の深さは測定されていません' : `追跡中のプールの AMM 深度は約 ${usd(depthUsd)} でした`,
    };
  }
  return {
    volume: volumeUsd == null ? '7일 온레저 거래량은 측정되지 않았습니다' : `7일 온레저 거래량은 약 ${usd(volumeUsd)}였습니다`,
    depth: depthUsd == null ? 'AMM 깊이는 측정되지 않았습니다' : `추적 중인 풀의 AMM 깊이는 약 ${usd(depthUsd)}였습니다`,
  };
}
