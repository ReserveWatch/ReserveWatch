// Reader-facing prose for es, ja, and ko. English pages keep their own generators.
// Figures, token symbols, issuer names, addresses, field names, and URLs stay as published.

import { ui } from './ui.js';
import type { Locale } from './locales.js';

export type ProseLocale = 'es' | 'ja' | 'ko';

export interface MethodFacts {
  classes: string;
  low: string;
  warn: number;
  crit: number;
  conc: number;
  spread: number;
  pollMin: number;
  model: string;
}

const CLASS_WORD: Record<ProseLocale, Record<string, string>> = {
  es: { gold: 'oro', silver: 'plata', platinum: 'platino', palladium: 'paladio', electricity: 'electricidad', diamonds: 'diamantes', energy: 'energía' },
  ja: { gold: '金', silver: '銀', platinum: 'プラチナ', palladium: 'パラジウム', electricity: '電力', diamonds: 'ダイヤモンド', energy: 'エネルギー' },
  ko: { gold: '금', silver: '은', platinum: '백금', palladium: '팔라듐', electricity: '전력', diamonds: '다이아몬드', energy: '에너지' },
};

function classesOf(locale: ProseLocale, raw: string): string {
  return raw.replace(/\b(gold|silver|platinum|palladium|electricity|diamonds|energy)\b/g, word => CLASS_WORD[locale][word] ?? word);
}

export function methodologyHtml(locale: ProseLocale, f: MethodFacts): string {
  const classes = classesOf(locale, f.classes);
  if (locale === 'es') return esMethod(f, classes);
  if (locale === 'ja') return jaMethod(f, classes);
  return koMethod(f, classes);
}

function esMethod(f: MethodFacts, classes: string): string {
  return `<p class="notice"><b>Versión corta:</b> ReserveWatch lee datos públicos del XRP Ledger y compara cada token de materia prima que sigue (hoy ${classes}) con tres preguntas: qué muestra el mercado, qué puede hacer el emisor y si los registros públicos confirman la cuenta. <b>No es una auditoría</b>, <b>no es prueba de reservas</b> y <b>no es asesoramiento de inversión</b>. Nada en la comparación es una recomendación de compra o de no compra.</p>
<h2>La comparación</h2>
<p>La portada, cada página de token y cada página de materia prima abren con tres grupos. Cada hecho conserva su propia etiqueta. Una medición que falta no esconde un hecho medido, y un poder del emisor no se pinta como un problema en curso.</p>
<ul>
<li><b>Mercado, liquidez y paridad.</b> Si hay un pool AMM, cuánto valor tiene y, solo cuando ese pool es bastante profundo, cuánto se aleja el precio del libro del spot.</li>
<li><b>Controles del emisor.</b> Poderes y estructura: clawback, RequireAuth, la capacidad de congelar, la concentración de tenedores y si una congelación está realmente activa.</li>
<li><b>Identidad.</b> Si el sitio del emisor lista la cuenta, si el enlace del proyecto simplemente no está publicado, o si los registros del proyecto contradicen la cuenta.</li>
</ul>
<h3>Qué significan las etiquetas</h3>
<ul>
<li><b>Medido</b> — una lectura que pudimos tomar. Ejemplos: liquidez AMM en torno a ${f.low} USD o más, un precio fiable dentro del ${f.warn}% del spot, confirmación en ambos sentidos en <code>xrp-ledger.toml</code>, o NoFreeze activo. Medido no es una garantía de respaldo. Significa que ese hecho se observó.</li>
<li><b>Función</b> — un poder del emisor o una estructura de tenedores que está activa: clawback, acceso restringido (RequireAuth), un tenedor concentrado o la capacidad conservada de congelar líneas. Describe a qué está expuesto el tenedor. No es un suceso adverso y tampoco está libre de consecuencias. Algunos hechos medidos que no son sucesos usan el mismo estilo neutro con la marca <b>Anotado</b> (líneas congeladas que no tienen suministro, una comisión de transferencia superior al 1%, suministro circulante cero).</li>
<li><b>No medible</b> o <b>No confirmado</b> — faltan datos. <b>No haber pool no es una paridad rota.</b> Un pool fino no es una rotura de paridad. <b>Un enlace de emisor no confirmado no es un hallazgo de fraude.</b> Un archivo de dominio que no lista la cuenta no es lo mismo que una lista del proyecto que deja la cuenta fuera.</li>
<li><b>Precaución</b> y <b>Crítico</b> — reservados para un problema activo concreto o para registros públicos que se contradicen. No son acusaciones de conducta.</li>
</ul>
<h3>Qué puede mostrar Precaución o Crítico</h3>
<ul>
<li><b>Crítico — Global Freeze activo</b>, así que el token no puede moverse entre tenedores.</li>
<li><b>Crítico — Descontinuado.</b> El emisor ha dicho en público que el token no es redimible.</li>
<li><b>Crítico — La cuenta del emisor no está</b> en el libro.</li>
<li><b>Crítico — La mayor parte del suministro está congelada</b> en líneas individuales (más de la mitad del circulante).</li>
<li><b>Precaución — una parte medible del suministro está congelada</b> (más que un polvo, hasta la mitad). Las líneas que casi no tienen suministro siguen como Anotado, y la comprobación bruta de abajo las registra igual.</li>
<li><b>Precaución o Crítico — una brecha de paridad fiable.</b> Solo cuando los pools AMM tienen al menos unos ${f.low} USD. Desde ${f.warn}% y por debajo de ${f.crit}% es Precaución. ${f.crit}% o más es Crítico. Una cifra grande de un pool fino es <b>no medible</b>, no Crítico.</li>
<li><b>Crítico — los registros chocan.</b> La lista publicada del proyecto o su <code>xrp-ledger.toml</code> no incluye la cuenta a la que apunta el emisor. La identidad y el respaldo no se pudieron confirmar con esas fuentes. Es evidencia en conflicto. No es un hallazgo de fraude y, por sí solo, no dice que el token carezca de respaldo.</li>
</ul>
<p>Las reglas están en <code>src/presentation.ts</code> (modelo <code>${f.model}</code>). Los umbrales son las mismas constantes que usan las comprobaciones brutas (<code>LOW_LIQUIDITY_USD</code>, <code>PEG_WARN_PCT</code>, <code>PEG_CRIT_PCT</code>, <code>CONCENTRATION_WARN_PCT</code>). La comparación no inventa precios, suministros ni emisores.</p>
<h2>Agregado legado: OK, WARN, CRITICAL</h2>
<p>Cada token sigue teniendo las comprobaciones brutas en la tabla al final de su página. Cada una está marcada OK, WARN o CRITICAL. El <b>agregado legado</b> es la <b>peor</b> de esas comprobaciones. Una sola WARN hace que el agregado sea WARN, aunque la comparación llame a ese mismo hecho función o hueco. Una CRITICAL lo hace CRITICAL.</p>
<p>Ese agregado es lo que <code>/api/tokens</code> devuelve como <code>status</code>, lo que sigue el registro de alertas y con lo que se publicaron las instantáneas semanales y las notas fechadas. Este cambio no reescribe esas severidades ni cambia la etiqueta de una instantánea pasada. La comparación es un objeto <code>presentation</code> añadido al JSON en vivo. Los clientes antiguos que solo leen <code>status</code> y <code>checks</code> ven el mismo agregado de antes.</p>
<ul>
<li>OK — ninguna comprobación bruta se activó. <b>No</b> significa que el token esté respaldado ni que sea una buena compra.</li>
<li>WARN — se activó una comprobación bruta. En la comparación, ese mismo hecho puede ser una función (clawback, concentración), un hueco (sin pool, paridad no medible, enlace del emisor no confirmado) o una precaución real (una brecha de paridad fiable, una congelación material).</li>
<li>CRITICAL — una comprobación bruta de un límite activo o de registros del emisor en conflicto. La comparación muestra ese mismo hecho como Crítico.</li>
</ul>
<h3>Comprobaciones brutas que siguen haciendo CRITICAL el agregado legado</h3>
<ul>
<li><b>Listado no confirmado.</b> La cuenta del emisor no aparece en la lista de tokens publicada del proyecto al que apunta, así que no pudimos confirmar quién lo emitió.</li>
<li><b>Descontinuado.</b> El emisor ha dicho en público que el token está descontinuado (ya no es redimible).</li>
<li><b>La cuenta del emisor no está</b> en el libro.</li>
<li><b>Global Freeze activo</b>, lo que significa que el token no puede moverse entre tenedores.</li>
<li><b>Más de la mitad</b> del suministro circulante está en líneas de confianza congeladas individualmente.</li>
<li><b>Precio lejos del spot:</b> el precio en el libro está a ${f.crit}% o más del precio spot del metal, medido en un pool AMM bastante profundo para fiarse (véase abajo).</li>
</ul>
<h3>Comprobaciones brutas que siguen haciendo WARN el agregado legado</h3>
<p>Esas severidades no cambian. La comparación lee los mismos hechos y puede etiquetarlos Función, Anotado o No medible / No confirmado en lugar de una marca de aviso. La fila bruta sigue en WARN, así que el agregado legado sigue en WARN.</p>
<ul>
<li><b>Enlace del emisor no confirmado.</b> Registros de terceros atribuyen la cuenta a un proyecto, pero el proyecto no publica un <code>xrp-ledger.toml</code> ni una página oficial que la liste. (Distinto de «listado no confirmado», donde la propia lista del proyecto contradice la cuenta.)</li>
<li><b>Clawback activo</b> — el emisor puede recuperar tokens de los tenedores. Es WARN, no CRITICAL, porque algunos emisores regulados lo usan a propósito.</li>
<li>Algunas líneas de confianza están congeladas individualmente (pero el 50% del suministro o menos).</li>
<li>El sitio del emisor (el Domain del libro) no confirma al emisor en su archivo <code>xrp-ledger.toml</code>.</li>
<li>Una comisión de transferencia superior al 1%.</li>
<li>No hay suministro circulante fuera del emisor y de sus carteras de tesorería conocidas.</li>
<li>No hay pool AMM contra XRP, RLUSD o USDV, o los pools tienen menos de unos ${f.low} USD en total.</li>
<li>El precio está a ${f.warn}% o más (pero por debajo de ${f.crit}%) del spot, o el precio <b>no se puede medir</b>.</li>
<li>No se pudo cargar el precio spot del metal, o la materia prima no tiene una referencia spot pública (petróleo, energía, diamantes, cultivos y similares), así que el precio frente al spot no está medido.</li>
<li>Un tenedor (sin contar al emisor, la tesorería o los pools AMM) tiene el ${f.conc}% o más del suministro.</li>
</ul>
<h3>Comprobaciones brutas que se muestran OK como contexto</h3>
<p>Algunos hechos aparecen como OK en la tabla bruta porque son normales y útiles: el emisor todavía puede congelar líneas, los tenedores deben estar autorizados (RequireAuth), la clave maestra está desactivada, una comisión de transferencia pequeña, un dominio verificado y un precio dentro del ${f.warn}% del spot. La comparación sigue mostrando RequireAuth como <b>Función</b> (acceso restringido) y un dominio verificado como <b>Medido</b> (identidad confirmada). Una comprobación bruta OK no es una calificación de seguridad.</p>
<h2>Bases de XRPL: líneas de confianza, congelación y clawback</h2>
<ul>
<li><b>Línea de confianza.</b> En el XRP Ledger hay que abrir una línea de confianza con un emisor antes de poder tener su token. Los tokens en circulación del emisor son la suma de esas líneas. Restamos los saldos de las carteras de tesorería conocidas para obtener el <b>suministro circulante</b>.</li>
<li><b>Congelación.</b> Un emisor puede congelar la línea de un tenedor, o activar un <b>Global Freeze</b> que detiene el token para todos. El emisor puede renunciar a ese poder para siempre con <b>NoFreeze</b>. «Deep freeze» es una versión más estricta para líneas sueltas.</li>
<li><b>Clawback.</b> Si el emisor activó <code>allowTrustLineClawback</code>, puede retirar tokens de la cuenta de un tenedor. Puede usarse por motivos legales o de cumplimiento, pero significa que el tenedor no tiene el control final de su saldo.</li>
<li><b>RequireAuth.</b> El emisor debe aprobar cada línea de confianza antes de que pueda tener tokens.</li>
</ul>
<p>Son ajustes de la cuenta del emisor. Los leemos directamente del libro; no juzgamos por qué el emisor los eligió.</p>
<h2 id="peg">Cómo se mide la paridad frente al spot</h2>
<ol>
<li><b>Precio spot.</b> Para oro, plata, platino y paladio cargamos el precio spot por onza troy desde una API pública y lo convertimos a un precio por token según los gramos que cada token dice representar. Otras materias primas (petróleo, gas natural, electricidad, uranio, cobre, diamantes, madera, cultivos) no tienen un único precio spot público que encaje en un token, así que no las comparamos con el spot: sus páginas dicen que el precio frente al spot no está medido, en lugar de adivinar. Cada página de materia prima explica por qué.</li>
<li><b>Precio en el libro.</b> Miramos los pools AMM del token contra XRP, RLUSD y USDV (Valtorum USD; muchos pares de Assetiko operan contra él) y sumamos su profundidad. El precio es una media ponderada por TVL de los pools vivos, así que los pools más profundos pesan más, y la página del token nombra qué pools aportaron. RLUSD y USDV se valoran a 1 USD nominal cada uno; no comprobamos las reservas de esas stablecoins, y USDV nunca se trata como materia prima. Si no hay pool AMM, miramos el libro de órdenes del DEX y usamos el punto medio entre la mejor compra y la mejor venta, pero solo si la brecha entre ellas es del ${f.spread}% o menos.</li>
<li><b>Desviación.</b> Comparamos los dos: cuántos por ciento por encima o por debajo del spot está el precio del libro.</li>
</ol>
<h3>Cuándo la paridad no se puede medir</h3>
<p>Un pool pequeño puede mostrar un precio lejos del spot solo porque nadie lo ha negociado de vuelta. Eso no es lo mismo que una paridad rota. Por eso solo marcamos la desviación cuando el precio viene de un pool AMM con al menos unos ${f.low} USD. El precio medio de un libro de órdenes del DEX nunca se trata como fiable, porque no medimos su profundidad.</p>
<p>En esos casos la comparación dice <b>paridad no medible</b> (un hueco, no Precaución ni Crítico). La comprobación bruta sigue diciendo que la paridad no es medible y sigue en WARN, lo que puede hacer WARN el agregado legado. El mismo hueco se usa cuando no hay pool ni un libro de órdenes de dos lados usable, o cuando el precio spot no está disponible. No haber pool no es una paridad rota.</p>
<p>Incluso una lectura fiable solo dice a qué <i>se negocia</i> el token en el libro. No dice si el metal, u otra materia prima, existe en una bóveda o un almacén.</p>
<h3>Activos representados</h3>
<p>Algunos tokens (por ejemplo energía y colecciones de diamantes) son lo que RWA.xyz llama activos <b>representados</b>: tokens de registro en la propia plataforma del emisor, a menudo en una sola cuenta de inventario, y no tokens vendidos al público. En esos, un tenedor dominante y la ausencia de pool AMM son lo esperado. Igual ejecutamos cada comprobación y mostramos el resultado; la página marca el activo como representado.</p>
<h2>Qué significa «listado no confirmado» y qué no significa</h2>
<p><b>Significa:</b> los registros públicos no coinciden. La cuenta del emisor apunta a un proyecto, pero la lista de tokens publicada de ese proyecto no incluye a este emisor. La identidad y el respaldo no se pudieron confirmar con esas fuentes. La comparación lo muestra como conflicto de registros, en Crítico. La comprobación bruta sigue en CRITICAL, así que el agregado legado sigue en CRITICAL.</p>
<p><b>«Enlace del emisor no confirmado» es distinto.</b> Registros de terceros atribuyen la cuenta a un proyecto, pero el proyecto no publica una página ni un <code>xrp-ledger.toml</code> que la liste. Nada en nuestra lectura contradice el enlace. La comparación lo muestra como No confirmado. La comprobación bruta sigue en WARN. No confirmado no es un hallazgo de fraude.</p>
<p><b>Ninguna de las dos etiquetas</b> es una acusación, una opinión de solvencia o una afirmación de que el token carece de respaldo. Un token sin la etiqueta no queda por eso respaldado. Si usted opera el emisor, <a href="/contact">escríbanos</a> con una prueba y revisaremos el listado. El texto legal de esa página está en inglés y es el que rige.</p>
<p>Un archivo de dominio ausente es su propio hueco. No es, por sí solo, la precaución de registros en conflicto. Más detalle: <a href="/learn/unverified-listings">qué significan las etiquetas</a>. Paridad: <a href="/learn/peg-vs-spot">paridad frente al spot</a>. Términos: <a href="/learn/glossary">glosario</a>.</p>
<h2>De dónde salen los datos y cada cuánto</h2>
<p>Todos los datos del libro salen de servidores públicos de la red principal de XRPL (información de cuenta, saldos de pasarela, líneas de confianza, AMM y libros de órdenes). Actualizamos cada unos ${f.pollMin} minutos. Cuando cambia la etiqueta de un token, el cambio y sus motivos se guardan en el <a href="/alerts">registro de alertas</a>. Las lecturas brutas son JSON libre en <a href="/api/tokens">/api/tokens</a>. Los datos pueden llegar tarde, faltar o estar mal si un servidor o la API de precios falla.</p>
<h2 id="who">Quién publica las lecturas</h2>
<p>ReserveWatch lo lleva Josh Smith, de forma independiente. No está afiliado a Ripple, a la XRPL Foundation, a la Stellar Development Foundation ni a ningún emisor. Una lectura es una consulta automática: servidores de XRPL, un RPC de Solana, Horizon y Soroban en Stellar, JSON-RPC de Ethereum, un precio spot público para los metales, y los PDF que publica el emisor. Lo que se mide es un recuento de tokens, marcas del emisor y precios. No es una visita a una bóveda. Un dato que falta es «no medido», no un cero. Los suministros no se suman entre libros. Las lecturas de reservas de bóvedas de XRPL, cuando se publican, usan CC BY 4.0 en la <a href="/license">página de licencia</a>. Las demás lecturas siguen la <a href="/license#reuse-note">nota de reutilización</a>.</p>
<h2>Volumen de negociación</h2>
<p>Es una lectura aparte, no una etiqueta de estado. Para cada token de materia prima seguido, ReserveWatch cuenta ejecuciones del DEX y swaps de AMM contra XRP, RLUSD y USDV en los últimos 7 días y en los 7 días anteriores. El recuento sale de la lista de operaciones de XRPL Meta, indexada del historial público del libro. El tamaño de cada fila es el importe de la cotización y su precio es cotización por token, así que la cantidad de tokens es cotización ÷ precio. Los dólares son ese importe por el precio en USD de la cotización: el XRP/USD actual en una pata de XRP, y 1 USD nominal para RLUSD y USDV. Esas stablecoins no se suman como tokens de materias primas. Si hay un precio spot por token, se deja fuera una ejecución a más de 5 veces del spot. Si lo excluido pesa más que lo conservado, esa semana no está medida. El cambio de una semana a otra suma solo los tokens con cifra en dólares en ambas semanas, así que una semana no medida no puede fijarlo. Si la lista se corta dentro de la ventana, el total es <b>no medido</b> y no se muestra como cero. Una lista completa sin ejecuciones es un cero medido, y eso no es una advertencia. Las instantáneas semanales guardadas antes de esta lectura no contienen volumen, y esas semanas no se reconstruyeron.</p>
<h2>Qué no es esto</h2>
<ul>
<li><b>No es una auditoría.</b> No visitamos, inspeccionamos ni verificamos ninguna bóveda, custodio o cuenta bancaria.</li>
<li><b>No es prueba de reservas.</b> El suministro en el libro muestra cuántos tokens existen, no cuánto metal u otra materia prima los respalda.</li>
<li><b>No es asesoramiento de inversión.</b> Las etiquetas de la comparación y el agregado legado no son calificaciones, recomendaciones ni opiniones de solvencia. Haga su propia comprobación con el emisor y un explorador independiente. El <a href="/disclaimer">aviso</a> completo está en inglés y es el texto que rige.</li>
</ul>
<p>Las respuestas cortas están en las <a href="/faq">preguntas frecuentes</a>.</p>
<h2>Solana y Stellar</h2>
<p>La portada abre en el XRP Ledger. Solana y Stellar son lecturas aparte. Un fallo en un libro no cambia los otros.</p>
<p><b>Solana.</b> El suministro y la autoridad de emisión o congelación salen de un RPC público de Solana (<code>getTokenSupply</code> y <code>getAccountInfo</code>). El número de tenedores no está disponible en este libro cuando el extremo público no lo devuelve. Ese hueco no es una penalización. Una autoridad de emisión o congelación es un control del emisor, el mismo tipo de hecho que una marca de XRPL. No es un suceso.</p>
<p><b>Stellar.</b> Un activo clásico se lee en Horizon: suministro, trustlines y las marcas del emisor AUTH_REQUIRED, AUTHORIZATION_REVOCABLE y CLAWBACK. El suministro de un contrato SEP-41 es una llamada Soroban <code>total_supply</code>. Los controles publicados del contrato, como una lista de bloqueo, una transferencia forzada y roles con nombre, se muestran como funciones del emisor. No son un suceso. Las trustlines son cuentas, no prueba de metal.</p>
<p><b>El precio frente al spot</b> usa una cotización pública cuando el extremo la devuelve. Una cotización fina se muestra y no se usa como medida. No se publican tablas de pools AMM para estos libros. El volumen de 7 días es una cifra etiquetada por separado en cada libro. En Solana se suman las velas diarias en USD de GeckoTerminal de hasta los tres pools principales por token cuya otra pata es USDC de Circle, USDT de Tether o SOL envuelto, y se dejan fuera los pools de oro contra oro. En Stellar se suman las agregaciones de operaciones del SDEX de Horizon contra stablecoins en USD. El volumen de Aqua no entra. Un activo clásico con 0 emitido se etiqueta «sin mercado / 0 emitido». Esos totales no se suman al del XRP Ledger ni entre sí. Una lectura que falta no está medida, y no es cero. El total de Solana se muestra solo cuando cada token de Solana fue medido. Los tokens puenteados se etiquetan como puenteados. Ninguna de estas lecturas es una revisión de bóveda, una auditoría o un motivo para comprar o vender.</p>
<p>Los saldos reclamables son la forma integrada de Stellar de bloquear tokens para un destinatario nombrado, a veces con condiciones de tiempo. ReserveWatch cuenta los saldos reclamables abiertos y el importe retenido de cada activo clásico de Stellar. Eso no es el bloqueo de líneas de confianza de XRPL. Solana no tiene esa línea en estas páginas.</p>
<h2 id="ethereum">Ethereum</h2>
<p>PAXG y XAUT en Ethereum se leen por JSON-RPC público, con extremos de reserva: <code>totalSupply</code>, <code>decimals</code> y los controles del emisor que expone el contrato, como una función de pausa, un rol de owner, una función de congelación o lista de bloqueo de direcciones y el admin del proxy actualizable. Son controles del emisor, no sucesos. Cada dirección de contrato sale de la lista publicada por el propio emisor. La página muestra el suministro en cadena comparado con el recuento de tokens que atestigua el emisor. El suministro de Ethereum no se suma al de ninguna otra red.</p>
<h2 id="attestations">Informes del emisor</h2>
<p>El registro de atestaciones guarda por separado la fecha de reserva, la fecha de firma del informe, el tipo de encargo con las palabras del informe, la firma y el PDF de origen con su SHA-256. La fecha esperada del próximo informe es la fecha de reserva más la cadencia que declara el propio emisor más un margen de publicación. Si el emisor no declara cadencia, no se calcula fecha. «Fuera de la cadencia declarada» solo aparece cuando la fecha de esta lectura es posterior a esa fecha calculada. Es aritmética sobre el calendario del emisor, no un hallazgo sobre la reserva. «El informe cubre el suministro de hoy» compara el recuento de tokens que el informe da para una red con el suministro en cadena de esa red leído hoy, cada uno con su fecha. Nunca se suma entre redes ni se mezclan activos distintos. Una emisión o un reembolso después de la fecha de reserva es de esperar que lo mueva. Si el informe no da un recuento para la red, o el suministro no se leyó, es No medido. No es un hallazgo de solvencia. Las correcciones están en el registro de correcciones.</p>
<h2 id="vaults">Reservas de bóvedas (préstamos de XRPL)</h2>
<p>Los préstamos del protocolo de crédito de XRPL no tienen garantía en el libro. Nada se deposita en el libro como colateral del préstamo. La cobertura de primera pérdida es capital opcional del broker; no es colateral del préstamo. Los suministros no se suman entre libros. Esta sección describe el estado público de las enmiendas cuando aún no hay lecturas en vivo, o las lecturas del libro cuando las hay. No es asesoramiento, no es una auditoría y no es una afirmación de que una bóveda o una reserva haya sido verificada.</p>`;
}

function jaMethod(f: MethodFacts, classes: string): string {
  return `<p class="notice"><b>短い説明:</b> ReserveWatchはXRP Ledgerの公開データを読み、追跡中のコモディティトークン（現在は${classes}）を三つの問いで比べます。市場が何を示しているか、発行者に何ができるか、公開記録が口座を裏づけているかです。<b>監査ではなく</b>、<b>準備金の証明ではなく</b>、<b>投資助言でもありません</b>。比較のどれも、買うか買わないかの判断ではありません。</p>
<h2>比較</h2>
<p>ホーム、各トークンのページ、各コモディティのページは三つの欄から始まります。欄の中の事実は、それぞれ自分のラベルを保ちます。測れなかった項目が、測れた事実を隠しません。発行者の権限を、進行中の問題のようには描きません。</p>
<ul>
<li><b>市場、流動性、ペッグ。</b> AMMプールがあるか、その価値はいくらか、そしてそのプールが十分に深いときだけ、台帳上の価格がスポットからどれだけ離れているか。</li>
<li><b>発行者の制御。</b> 権限と構造です。Clawback、RequireAuth、凍結できること、保有の集中、そして凍結が実際にオンか。</li>
<li><b>身元。</b> 発行者自身のサイトが口座を載せているか、プロジェクトのリンクが単に未公開か、プロジェクトの記録が口座と食い違うか。</li>
</ul>
<h3>ラベルの意味</h3>
<ul>
<li><b>測定済み</b> — 取れた読取りです。例は、AMM流動性がおよそ${f.low}米ドル以上、信頼できる価格がスポットの${f.warn}%以内、<code>xrp-ledger.toml</code>での双方向の確認、またはNoFreezeです。測定済みは裏付けの保証ではありません。その事実が観測された、という意味です。</li>
<li><b>機能</b> — オンになっている発行者の権限か保有構造です。Clawback、制限付きアクセス（RequireAuth）、集中した保有者、またはラインを凍結できる状態です。保有者が何にさらされているかを述べます。不利な出来事ではなく、影響がないわけでもありません。供給を持たない凍結ライン、1%を超える転送手数料、流通供給ゼロのように、出来事ではない測定済みの事実は、同じ中立の体裁で<b>注記</b>とします。</li>
<li><b>測定できない</b>または<b>未確認</b> — データがありません。<b>プールがないことは、ペッグの破綻ではありません。</b> 薄いプールは、ペッグの破綻ではありません。<b>発行者リンクが未確認であることは、不正の認定ではありません。</b> 口座を載せないドメインファイルは、プロジェクトのトークン一覧が口座を外していることと同じではありません。</li>
<li><b>注意</b>と<b>重大</b> — 特定の進行中の問題か、食い違う公開記録のためだけに使います。行為の告発ではありません。</li>
</ul>
<h3>注意または重大になり得るもの</h3>
<ul>
<li><b>重大 — Global Freezeがオン</b>で、トークンが保有者の間を動けません。</li>
<li><b>重大 — 廃止。</b> 発行者が、トークンは償還できないと公に述べています。</li>
<li><b>重大 — 発行者口座が台帳にない。</b></li>
<li><b>重大 — 供給の過半が凍結</b>されている（流通の半分超が個別のトラストライン上）。</li>
<li><b>注意 — 測れる量の供給が凍結</b>されている（ごくわずかより多く、半分まで）。供給をほとんど持たないラインは注記のままで、下の生の点検にも残ります。</li>
<li><b>注意または重大 — 信頼できるペッグの開き。</b> AMMプールが少なくともおよそ${f.low}米ドルあるときだけです。${f.warn}%から${f.crit}%未満は注意。${f.crit}%以上は重大。薄いプールの大きな生の数字は<b>測定できない</b>であり、重大ではありません。</li>
<li><b>重大 — 記録が食い違う。</b> プロジェクトの公開トークン一覧または<code>xrp-ledger.toml</code>が、発行者の指す口座を含みません。身元と裏付けはそれらの出典からは確認できませんでした。食い違う証拠です。不正の認定ではなく、それだけではトークンに裏付けがないとも述べません。</li>
</ul>
<p>規則は<code>src/presentation.ts</code>（モデル<code>${f.model}</code>）にあります。閾値は生の点検と同じ定数です（<code>LOW_LIQUIDITY_USD</code>、<code>PEG_WARN_PCT</code>、<code>PEG_CRIT_PCT</code>、<code>CONCENTRATION_WARN_PCT</code>）。比較は価格、供給、発行者を作りません。</p>
<h2>従来の総合: OK、WARN、CRITICAL</h2>
<p>各トークンのページ末尾には、今も生の点検表があります。各点検はOK、WARN、CRITICALです。<b>従来の総合</b>は、その点検の<b>最悪</b>です。比較が同じ事実を機能や欠測と呼んでも、WARNが一つあれば総合はWARNです。CRITICALが一つあればCRITICALです。</p>
<p>その総合が<code>/api/tokens</code>の<code>status</code>であり、アラート記録が追い、週次スナップショットと日付付きノートが公開時に使った値です。この変更は、それらの厳しさも過去のスナップショットのラベルも書き換えません。比較はライブJSONに足した<code>presentation</code>です。<code>status</code>と<code>checks</code>だけを読む古いクライアントは、以前と同じ集計を見ます。</p>
<ul>
<li>OK — 生の点検は一つも当たっていません。トークンが裏付けられていることや、良い買いであることを<b>意味しません</b>。</li>
<li>WARN — 生の点検が当たりました。比較では、同じ事実が機能（Clawback、集中）、欠測（プールなし、ペッグ測定不能、発行者リンク未確認）、または本当の注意（信頼できるペッグの開き、実質的な凍結）になり得ます。</li>
<li>CRITICAL — 進行中の制限か、食い違う発行者記録の生の点検です。比較は同じ事実を重大として示します。</li>
</ul>
<h3>従来の総合を今もCRITICALにする生の点検</h3>
<ul>
<li><b>未確認の上場。</b> 発行者口座が、指しているプロジェクトの公開トークン一覧にないため、誰が発行したかを確認できませんでした。</li>
<li><b>廃止。</b> 発行者が、トークンは廃止され、もう償還できないと公に述べています。</li>
<li><b>発行者口座が台帳にない。</b></li>
<li><b>Global Freezeがオン</b>で、トークンは保有者の間を動けません。</li>
<li>流通供給の<b>半分超</b>が、個別に凍結されたトラストラインにあります。</li>
<li><b>スポットから遠い価格。</b> 台帳上の価格が金属のスポットから${f.crit}%以上離れ、信頼できる深さのAMMプールで測られています（下記）。</li>
</ul>
<h3>従来の総合を今もWARNにする生の点検</h3>
<p>これらの厳しさは変えていません。比較は同じ事実を読み、警告の印の代わりに機能、注記、測定できない、または未確認とすることがあります。生の行はWARNのままなので、従来の総合もWARNのままです。</p>
<ul>
<li><b>発行者リンク未確認。</b> 第三者の登録が口座をプロジェクトに結び付けていますが、プロジェクトはそれを載せる<code>xrp-ledger.toml</code>も公式ページも出していません。（プロジェクト自身の一覧が口座と食い違う「未確認の上場」とは別です。）</li>
<li><b>Clawbackが有効</b> — 発行者は保有者からトークンを引き戻せます。規制された発行者が意図して使うことがあるため、CRITICALではなくWARNです。</li>
<li>一部のトラストラインが個別に凍結されている（供給の50%以下）。</li>
<li>発行者のサイト（台帳上のDomain）が<code>xrp-ledger.toml</code>で発行者を確認していない。</li>
<li>転送手数料が1%を超える。</li>
<li>発行者と既知の財務ウォレットの外に流通供給がない。</li>
<li>XRP、RLUSD、USDVに対するAMMプールがない、またはプール合計がおよそ${f.low}米ドル未満。</li>
<li>価格がスポットから${f.warn}%以上（${f.crit}%未満）、または価格が<b>まったく測れない</b>。</li>
<li>金属のスポットを読めなかった、またはそのコモディティに公開スポット参照がない（石油、エネルギー、ダイヤモンド、作物など）ため、スポットとの価格は未測定。</li>
<li>一人の保有者（発行者、財務、AMMプールを除く）が供給の${f.conc}%以上を持つ。</li>
</ul>
<p>発行者がまだラインを凍結できること、保有者の承認（RequireAuth）、マスター鍵の無効、小さな転送手数料、確認されたドメイン、スポットの${f.warn}%以内の価格は、普通で知っておくと役立つため、生の表ではOKです。比較はRequireAuthを<b>機能</b>（制限付きアクセス）、確認されたドメインを<b>測定済み</b>（身元確認）として示します。OKの生の点検は安全性の格付けではありません。</p>
<h2>XRPLの基本: トラストライン、凍結、Clawback</h2>
<ul>
<li><b>トラストライン。</b> XRP Ledgerでは、発行者のトークンを持つ前に、その発行者へのトラストラインを開く必要があります。発行者の未済トークンは、それらのラインの合計です。既知の財務ウォレットの残高を引いたものが<b>流通供給</b>です。</li>
<li><b>凍結。</b> 発行者は一人の保有者のラインを凍結でき、また全員の移動を止める<b>Global Freeze</b>をオンにできます。<b>NoFreeze</b>でこの権限を永久に手放せます。</li>
<li><b>Clawback。</b> 発行者が<code>allowTrustLineClawback</code>をオンにすると、保有者の口座からトークンを引き戻せます。法令やコンプライアンスのために使われ得ますが、保有者は残高の最終的な支配を持ちません。</li>
<li><b>RequireAuth。</b> ラインがトークンを持つ前に、発行者が各トラストラインを承認しなければなりません。</li>
</ul>
<p>これらは発行者口座の設定です。台帳から直接読みます。発行者がなぜ選んだかは判断しません。</p>
<h2 id="peg">スポットとのペッグの測り方</h2>
<ol>
<li><b>スポット価格。</b> 金、銀、プラチナ、パラジウムは、公開価格APIからトロイオンスあたりのスポットを読み、各トークンが表すとするグラム数でトークンあたりに換算します。石油、天然ガス、電力、ウラン、銅、ダイヤモンド、木材、作物には、トークンにそのまま対応する単一の公開スポットがないため、スポットとは比べません。ページは推測の代わりに「スポットとの価格は未測定」と述べます。</li>
<li><b>台帳上の価格。</b> トークンの、XRP、RLUSD、USDV（Valtorum USD。Assetikoの多くのペアはこれに対して取引します）とのAMMプールを見て、深さを足します。価格は生きているプールのTVL加重平均なので、深いプールほど重く、トークンページはどのプールが寄与したかを名指しします。RLUSDとUSDVはそれぞれ額面1ドルです。それらのステーブルコイン自身の準備金は確認せず、USDVをコモディティとして扱うことはありません。AMMプールがなければDEXの注文板を見て、最良買いと最良売りの中間を使います。ただし両者の開きが${f.spread}%以下のときだけです。</li>
<li><b>偏差。</b> 二つを比べ、台帳上の価格がスポットの何パーセント上か下かを出します。</li>
</ol>
<p>小さなプールは、誰も取引で戻していないだけでスポットから大きく離れ得ます。それはペッグの破綻と同じではありません。そのため、少なくともおよそ${f.low}米ドルを持つAMMプールから来た価格のときだけ偏差を扱います。DEX注文板の中間値は、深さを測らないため、信頼できるものとしては扱いません。そのとき比較は<b>ペッグは測定できない</b>（欠測であり、注意でも重大でもない）と言います。生の点検はWARNのままなので、従来の総合がWARNになり得ます。プールも使える両側の注文板もないとき、またはスポットが無いときも同じ欠測です。プールがないことはペッグの破綻ではありません。信頼できる読取りでも、台帳上でトークンが<i>いくらで取引されているか</i>しか言いません。金属や他のコモディティが保管庫や倉庫にあるかは言いません。</p>
<p>エネルギーやダイヤモンドのコレクションのように、RWA.xyzが<b>記録上の資産</b>と呼ぶものがあります。発行者自身の基盤で、しばしば一つの在庫口座が持つ記録用トークンであり、公衆に売られたトークンではありません。支配的な一人の保有者とAMMプールの欠如は想定内です。点検はすべて実行して結果を示し、ページは資産を記録上と印します。</p>
<h2>「未確認の上場」が意味すること、意味しないこと</h2>
<p><b>意味すること:</b> 公開記録が食い違います。発行者口座はプロジェクトを指しますが、そのプロジェクトの公開トークン一覧にこの発行者がありません。身元と裏付けはそれらの出典からは確認できませんでした。比較はこれを重大の記録の衝突として示します。生の点検はCRITICALのままなので、従来の総合もCRITICALのままです。</p>
<p><b>「発行者リンク未確認」は別です。</b> 第三者の登録が口座をプロジェクトに結び付けていますが、プロジェクトは口座を載せるページも<code>xrp-ledger.toml</code>も出していません。読取りの中にリンクを否定するものはありません。比較は未確認として示し、重大にはしません。生の点検はWARNのままです。未確認は不正の認定ではありません。</p>
<p><b>どちらのラベルも</b>告発でも、支払能力の意見でも、トークンに裏付けがないという陳述でもありません。ラベルのないトークンが、それによって裏付けられるわけでもありません。発行者を運営している方は、<a href="/contact">連絡</a>と証拠をください。掲載を見直します。そのページの法的文面は英語であり、英語が優先します。</p>
<h2>データの出どころと間隔</h2>
<p>台帳データはすべてXRPLメインネットの公開サーバーから来ます（口座情報、ゲートウェイ残高、トラストライン、AMM、注文板）。およそ${f.pollMin}分ごとに更新します。トークンのラベルが変わると、変化とその理由が<a href="/alerts">アラート記録</a>に残ります。生の読取りは<a href="/api/tokens">/api/tokens</a>のJSONで無料です。サーバーや価格APIに問題があれば、データは遅れ、欠け、または誤り得ます。</p>
<h2 id="who">誰が読取りを出すか</h2>
<p>ReserveWatchはJosh Smithが独立して運営しています。Ripple、XRPL Foundation、Stellar Development Foundation、掲載する発行者のいずれとも関係がありません。読取りは公開データへの自動の問い合わせです。測るのはトークンの数、発行者のフラグ、価格です。保管庫の訪問ではありません。欠けた数値は「測定できない」であり、ゼロではありません。供給は台帳をまたいで足しません。XRPLのボールト準備金の読取りは、公開されるとき、<a href="/license">ライセンスページ</a>のCC BY 4.0です。それ以外は同じページの<a href="/license#reuse-note">再利用の注記</a>に従います。</p>
<h2>取引高</h2>
<p>状態のラベルとは別の読取りです。追跡中の各コモディティトークンについて、直近7日とその前の7日の、XRP、RLUSD、USDVに対するDEX約定とAMMスワップを数えます。件数は、公開台帳履歴を索引したXRPL Metaの交換リストから来ます。行の大きさはクオート額、価格はトークンあたりのクオートなので、トークン量はクオート÷価格です。ドルはクオート額にクオートのUSD価格を掛けたものです。XRPの脚は現在のXRP/USD、RLUSDとUSDVは額面1ドルです。それらのステーブルはコモディティトークンとして足しません。トークンあたりのスポットがある場合、スポットから5倍を超える約定は外します。外した分が残した分より大きければ、その週は未測定です。週次の変化は両方の週にドル額があるトークンだけを足すので、未測定の週はそれを決められません。窓の途中で一覧が切れていれば、合計はゼロとして示さず<b>未測定</b>です。切れずに約定がゼロなら測定されたゼロであり、警告ではありません。この読取りより前の週次スナップショットに出来高はなく、それらの週は再構成していません。</p>
<h2>これは何かではない</h2>
<ul>
<li><b>監査ではありません。</b> 保管庫、保管者、銀行口座を訪問、検査、検証しません。</li>
<li><b>準備金の証明ではありません。</b> 台帳上の供給はトークンがいくつあるかを示し、金属や他のコモディティがどれだけ裏づけているかは示しません。</li>
<li><b>投資助言ではありません。</b> 比較のラベルと従来の総合は、格付けでも推奨でも支払能力の意見でもありません。発行者と独立したエクスプローラで自分でも確認してください。全文の<a href="/disclaimer">免責</a>は英語であり、その文面が優先します。</li>
</ul>
<p>短い答えは<a href="/faq">FAQ</a>にあります。</p>
<h2>SolanaとStellar</h2>
<p>ホームの初期表示はXRP Ledgerです。SolanaとStellarは別の読取りです。一つの台帳の失敗は他を変えません。</p>
<p><b>Solana。</b> 供給とミントまたは凍結の権限は公開Solana RPC（<code>getTokenSupply</code>と<code>getAccountInfo</code>）から来ます。公開の端点が返さないとき、保有者数はこの台帳ではまだ使えません。その欠測は罰ではありません。ミントまたは凍結の権限は発行者の制御であり、XRPLのフラグと同じ種類の事実です。出来事ではありません。</p>
<p><b>Stellar。</b> クラシック資産はHorizonから読みます。供給、トラストライン、発行者フラグAUTH_REQUIRED、AUTHORIZATION_REVOCABLE、CLAWBACKです。SEP-41契約の供給はSorobanの<code>total_supply</code>です。ブロックリスト、強制移転、名前付きロールのような公開された契約の制御は、発行者の機能として示します。出来事ではありません。トラストラインは口座であり、金属の証明ではありません。</p>
<p>スポットとの価格は、端点が返す公開気配を使います。薄い気配は示しますが尺度にはしません。これらの台帳のAMMプール表は出しません。7日出来高は台帳ごとに別のラベル付きの数字です。台帳の合計は互いに足さず、XRP Ledgerの合計にも足しません。欠けた読取りは未測定であり、ゼロではありません。Solanaの合計は、すべてのSolanaトークンが測れたときだけ示します。ブリッジされたトークンはそのようにラベルします。これらの読取りはどれも、保管庫の確認でも監査でも、売買の理由でもありません。</p>
<p>請求可能残高は、指名した受取人のためにトークンをロックするStellarの組み込み機能で、時間条件を付けられます。ReserveWatchは、各クラシック資産の未請求の件数と保有額を数えます。これはXRPLのトラストラインロックではありません。Solanaにはこの行はありません。</p>
<h2 id="ethereum">Ethereum</h2>
<p>Ethereum上のPAXGとXAUTは、予備の端点を持つ公開JSON-RPCで読みます。<code>totalSupply</code>、<code>decimals</code>、そして契約が公開する発行者の制御（一時停止、owner、アドレスの凍結またはブロックリスト、アップグレード可能なプロキシの管理）です。それらは発行者の制御であり、出来事ではありません。各契約アドレスは発行者自身の公開一覧から来ます。ページはオンチェーン供給を、発行者が証明したトークン数と比べます。Ethereumの供給は他のどのネットワークにも足しません。</p>
<h2 id="attestations">発行者の報告書</h2>
<p>証明の登録は、準備金の日付、報告書の署名日、報告書の言葉による業務の種類、事務所、出典PDFとそのSHA-256を別々の欄にします。次の報告書の予定日は、準備金の日付に発行者自身が述べた周期と公表の猶予を足したものです。周期の記述がなければ日付は計算しません。「発行者の周期を過ぎている」は、この読取りの日付がその計算日より後のときだけ示します。発行者自身の予定の算術であり、準備金についての認定ではありません。「報告書が今日の供給を覆うか」は、報告書が一つのネットワークについて出すトークン数と、今日読んだそのネットワークのオンチェーン供給を、それぞれの日付のまま比べます。ネットワークをまたいで足すことはなく、違う資産を混ぜることもありません。準備金の日付の後の発行や償還で動くのは想定内です。報告書がそのネットワークの数を出さないとき、または供給を読めなかったときは未測定です。支払能力の認定ではありません。</p>
<h2 id="vaults">ボールト準備（XRPLの貸付）</h2>
<p>XRPLの貸付プロトコルのローンには、台帳上の担保がありません。ローンの担保として台帳に差し出されるものはありません。ファーストロスのカバーはブローカーが任意で置く資本であり、ローンの担保ではありません。供給は台帳をまたいで足しません。この節は、ライブの読取りがまだ無いときの改正の公開状態、またはあるときの台帳の読取りを述べます。助言でも監査でも、保管庫や準備金を検証したという主張でもありません。</p>`;
}

function koMethod(f: MethodFacts, classes: string): string {
  return `<p class="notice"><b>짧은 설명:</b> ReserveWatch는 XRP Ledger의 공개 데이터를 읽고, 따르는 원자재 토큰(현재 ${classes})을 세 가지 질문으로 비교합니다. 시장이 무엇을 보여 주는지, 발행자가 무엇을 할 수 있는지, 공개 기록이 계정을 확인해 주는지입니다. <b>감사가 아니고</b>, <b>준비금 증명이 아니며</b>, <b>투자 자문도 아닙니다</b>. 비교의 어떤 항목도 매수 또는 비매수 판단이 아닙니다.</p>
<h2>비교</h2>
<p>홈, 각 토큰 페이지, 각 원자재 페이지는 세 묶음으로 시작합니다. 묶음 안의 사실은 각자 라벨을 유지합니다. 빠뜨린 측정이 측정된 사실을 가리지 않고, 발행자의 권한을 진행 중인 문제처럼 칠하지 않습니다.</p>
<ul>
<li><b>시장, 유동성, 페그.</b> AMM 풀이 있는지, 그 가치가 얼마인지, 그리고 그 풀이 충분히 깊을 때만 원장 가격이 현물에서 얼마나 떨어져 있는지.</li>
<li><b>발행자 통제.</b> 권한과 구조입니다. Clawback, RequireAuth, 동결할 수 있는 능력, 보유 집중, 그리고 동결이 실제로 켜져 있는지.</li>
<li><b>신원.</b> 발행자 사이트가 계정을 올리는지, 프로젝트 연결이 단지 공개되지 않았는지, 프로젝트 기록이 계정과 어긋나는지.</li>
</ul>
<h3>라벨의 뜻</h3>
<ul>
<li><b>측정됨</b> — 읽을 수 있었던 판독입니다. 예: AMM 유동성이 약 ${f.low}달러 이상, 신뢰할 수 있는 가격이 현물의 ${f.warn}% 안, <code>xrp-ledger.toml</code>의 양방향 확인, 또는 NoFreeze. 측정됨은 담보의 보증이 아닙니다. 그 사실이 관찰됐다는 뜻입니다.</li>
<li><b>기능</b> — 켜져 있는 발행자 권한 또는 보유 구조입니다. Clawback, 제한된 접근(RequireAuth), 집중된 보유자, 또는 라인을 동결할 수 있는 상태입니다. 보유자가 무엇에 노출되는지를 말합니다. 불리한 사건이 아니고, 영향이 없다는 말도 아닙니다. 공급이 없는 동결 라인, 1%를 넘는 이전 수수료, 유통 공급 0처럼 사건이 아닌 측정된 사실은 같은 중립 꼴로 <b>기록</b>합니다.</li>
<li><b>측정할 수 없음</b> 또는 <b>확인되지 않음</b> — 데이터가 없습니다. <b>풀이 없는 것은 깨진 페그가 아닙니다.</b> 얇은 풀은 페그 파손이 아닙니다. <b>확인되지 않은 발행자 연결은 사기 판정이 아닙니다.</b> 계정을 올리지 않은 도메인 파일은, 프로젝트 토큰 목록이 계정을 뺀 것과 같지 않습니다.</li>
<li><b>주의</b>와 <b>중대</b> — 구체적인 진행 중 문제나 서로 어긋나는 공개 기록에만 씁니다. 행위에 대한 고발이 아닙니다.</li>
</ul>
<h3>주의 또는 중대가 될 수 있는 것</h3>
<ul>
<li><b>중대 — Global Freeze가 켜짐.</b> 토큰이 보유자 사이로 움직일 수 없습니다.</li>
<li><b>중대 — 중단.</b> 발행자가 토큰을 상환할 수 없다고 공개적으로 말했습니다.</li>
<li><b>중대 — 발행자 계정이 원장에 없음.</b></li>
<li><b>중대 — 공급의 대부분이 동결됨</b> (유통의 절반을 넘는 양이 개별 트러스트 라인에 있음).</li>
<li><b>주의 — 측정되는 양의 공급이 동결됨</b> (아주 적은 양보다 많고 절반까지). 공급이 거의 없는 라인은 기록으로 남고, 아래의 원시 점검에도 그대로 있습니다.</li>
<li><b>주의 또는 중대 — 신뢰할 수 있는 페그 간격.</b> AMM 풀이 적어도 약 ${f.low}달러일 때만입니다. ${f.warn}%에서 ${f.crit}% 미만은 주의입니다. ${f.crit}% 이상은 중대입니다. 얇은 풀의 큰 원시 숫자는 <b>측정할 수 없음</b>이지 중대가 아닙니다.</li>
<li><b>중대 — 기록이 어긋남.</b> 프로젝트가 공개한 토큰 목록 또는 <code>xrp-ledger.toml</code>에 발행자가 가리키는 계정이 없습니다. 신원과 담보는 그 출처로 확인하지 못했습니다. 어긋나는 증거입니다. 사기 판정이 아니고, 그것만으로 토큰에 담보가 없다고 말하지 않습니다.</li>
</ul>
<p>규칙은 <code>src/presentation.ts</code>(모델 <code>${f.model}</code>)에 있습니다. 기준값은 원시 점검과 같은 상수입니다(<code>LOW_LIQUIDITY_USD</code>, <code>PEG_WARN_PCT</code>, <code>PEG_CRIT_PCT</code>, <code>CONCENTRATION_WARN_PCT</code>). 비교는 가격, 공급, 발행자를 만들지 않습니다.</p>
<h2>이전 종합: OK, WARN, CRITICAL</h2>
<p>각 토큰 페이지 끝에는 여전히 원시 점검 표가 있습니다. 각 점검은 OK, WARN, CRITICAL입니다. <b>이전 종합</b>은 그 점검 중 <b>가장 나쁜 것</b>입니다. 비교가 같은 사실을 기능이나 빈칸으로 불러도, WARN이 하나면 종합은 WARN입니다. CRITICAL이 하나면 CRITICAL입니다.</p>
<p>그 종합이 <code>/api/tokens</code>의 <code>status</code>이고, 알림 기록이 따르며, 주간 스냅숏과 날짜가 있는 노트가 발표할 때 쓴 값입니다. 이 변경은 그 심각도나 지난 스냅숏의 라벨을 다시 쓰지 않습니다. 비교는 라이브 JSON에 더한 <code>presentation</code>입니다. <code>status</code>와 <code>checks</code>만 읽는 이전 클라이언트는 예전과 같은 집계를 봅니다.</p>
<ul>
<li>OK — 원시 점검이 하나도 걸리지 않았습니다. 토큰이 담보됐거나 좋은 매수라는 <b>뜻이 아닙니다</b>.</li>
<li>WARN — 원시 점검이 걸렸습니다. 비교에서 같은 사실은 기능(Clawback, 집중), 빈칸(풀 없음, 페그 측정 불가, 발행자 연결 미확인), 또는 실제 주의(신뢰할 수 있는 페그 간격, 실질적인 동결)일 수 있습니다.</li>
<li>CRITICAL — 진행 중인 제한 또는 어긋나는 발행자 기록의 원시 점검입니다. 비교는 같은 사실을 중대로 보여 줍니다.</li>
</ul>
<h3>이전 종합을 여전히 CRITICAL로 만드는 원시 점검</h3>
<ul>
<li><b>확인되지 않은 상장.</b> 발행자 계정이 가리키는 프로젝트의 공개 토큰 목록에 없어, 누가 발행했는지 확인하지 못했습니다.</li>
<li><b>중단.</b> 발행자가 토큰이 중단되어 더 이상 상환할 수 없다고 공개적으로 말했습니다.</li>
<li><b>발행자 계정이 원장에 없음.</b></li>
<li><b>Global Freeze가 켜짐.</b> 토큰이 보유자 사이로 움직일 수 없습니다.</li>
<li>유통 공급의 <b>절반을 넘는 양</b>이 개별 동결된 트러스트 라인에 있습니다.</li>
<li><b>현물에서 먼 가격.</b> 원장 가격이 금속 현물에서 ${f.crit}% 이상 떨어져 있고, 믿을 수 있을 만큼 깊은 AMM 풀에서 측정됐습니다(아래).</li>
</ul>
<h3>이전 종합을 여전히 WARN으로 만드는 원시 점검</h3>
<p>이 심각도는 바꾸지 않았습니다. 비교는 같은 사실을 읽고, 경고 표시 대신 기능, 기록, 측정할 수 없음 또는 확인되지 않음으로 부를 수 있습니다. 원시 행은 WARN이므로 이전 종합도 WARN입니다.</p>
<ul>
<li><b>발행자 연결 미확인.</b> 제3자 등록이 계정을 프로젝트에 돌리지만, 프로젝트는 그것을 올리는 <code>xrp-ledger.toml</code>이나 공식 페이지를 내지 않습니다. (프로젝트 자신의 목록이 계정과 어긋나는 «확인되지 않은 상장»과는 다릅니다.)</li>
<li><b>Clawback이 켜짐</b> — 발행자가 보유자에게서 토큰을 거둬 갈 수 있습니다. 규제된 발행자가 일부러 쓰기도 하므로 CRITICAL이 아니라 WARN입니다.</li>
<li>일부 트러스트 라인이 개별 동결됨(공급의 50% 이하).</li>
<li>발행자 사이트(원장의 Domain)가 <code>xrp-ledger.toml</code>에서 발행자를 확인하지 않음.</li>
<li>이전 수수료가 1%를 넘음.</li>
<li>발행자와 알려진 금고 지갑 밖에 유통 공급이 없음.</li>
<li>XRP, RLUSD, USDV에 대한 AMM 풀이 없거나, 풀 합계가 약 ${f.low}달러 미만.</li>
<li>가격이 현물에서 ${f.warn}% 이상(${f.crit}% 미만)이거나, 가격을 <b>전혀 측정할 수 없음</b>.</li>
<li>금속 현물을 읽지 못했거나, 그 원자재에 공개 현물 기준이 없음(석유, 에너지, 다이아몬드, 작물 등). 그래서 현물 대비 가격은 미측정입니다.</li>
<li>보유자 한 명(발행자, 금고, AMM 풀 제외)이 공급의 ${f.conc}% 이상을 가짐.</li>
</ul>
<p>발행자가 아직 라인을 동결할 수 있음, 보유자 승인(RequireAuth), 마스터 키 비활성, 작은 이전 수수료, 확인된 도메인, 현물의 ${f.warn}% 안 가격은 보통이고 알아 둘 만하므로 원시 표에서 OK입니다. 비교는 RequireAuth를 <b>기능</b>(제한된 접근)으로, 확인된 도메인을 <b>측정됨</b>(신원 확인)으로 보여 줍니다. OK인 원시 점검은 안전 등급이 아닙니다.</p>
<h2>XRPL의 기본: 트러스트 라인, 동결, Clawback</h2>
<ul>
<li><b>트러스트 라인.</b> XRP Ledger에서는 발행자의 토큰을 보유하기 전에 그 발행자에게 트러스트 라인을 열어야 합니다. 발행자의 미상환 토큰은 그 라인의 합입니다. 알려진 금고 지갑의 잔액을 빼면 <b>유통 공급</b>입니다.</li>
<li><b>동결.</b> 발행자는 보유자 한 명의 라인을 동결하거나, 모두의 이동을 멈추는 <b>Global Freeze</b>를 켤 수 있습니다. <b>NoFreeze</b>로 이 권한을 영원히 포기할 수 있습니다.</li>
<li><b>Clawback.</b> 발행자가 <code>allowTrustLineClawback</code>을 켜면 보유자 계정에서 토큰을 거둬 갈 수 있습니다. 법령이나 준수를 위해 쓰일 수 있지만, 보유자는 잔액의 최종 통제를 갖지 않습니다.</li>
<li><b>RequireAuth.</b> 라인이 토큰을 보유하기 전에 발행자가 각 트러스트 라인을 승인해야 합니다.</li>
</ul>
<p>이것은 발행자 계정의 설정입니다. 원장에서 직접 읽습니다. 발행자가 왜 골랐는지는 판단하지 않습니다.</p>
<h2 id="peg">현물 대비 페그를 재는 방법</h2>
<ol>
<li><b>현물 가격.</b> 금, 은, 백금, 팔라듐은 공개 가격 API에서 트로이 온스당 현물을 읽고, 각 토큰이 나타낸다고 하는 그램 수로 토큰당 가격을 만듭니다. 석유, 천연가스, 전력, 우라늄, 구리, 다이아몬드, 목재, 작물에는 토큰에 그대로 맞는 하나의 공개 현물이 없어 현물과 비교하지 않습니다. 페이지는 짐작 대신 «현물 대비 가격은 측정되지 않음»이라고 말합니다.</li>
<li><b>원장 가격.</b> 토큰의 XRP, RLUSD, USDV(Valtorum USD. Assetiko의 많은 쌍이 이것과 거래합니다) 대비 AMM 풀을 보고 깊이를 더합니다. 가격은 살아있는 풀의 TVL 가중 평균이므로 깊은 풀이 더 무겁고, 토큰 페이지는 어느 풀이 기여했는지 이름을 밝힙니다. RLUSD와 USDV는 각각 액면 1달러입니다. 그 스테이블코인 자신의 준비금은 확인하지 않으며, USDV를 원자재로 다루지 않습니다. AMM 풀이 없으면 DEX 주문장을 보고 최우선 매수와 매도의 중간을 씁니다. 둘의 간격이 ${f.spread}% 이하일 때만입니다.</li>
<li><b>차이.</b> 둘을 비교해 원장 가격이 현물보다 몇 퍼센트 위 또는 아래인지 냅니다.</li>
</ol>
<p>작은 풀은 아무도 거래로 되돌리지 않아서만 현물에서 멀리 보일 수 있습니다. 그것은 깨진 페그와 같지 않습니다. 그래서 적어도 약 ${f.low}달러를 가진 AMM 풀에서 온 가격일 때만 차이를 다룹니다. DEX 주문장 중간값은 깊이를 재지 않으므로 신뢰할 수 있는 값으로 다루지 않습니다. 그때 비교는 <b>페그를 측정할 수 없음</b>(빈칸이며 주의도 중대도 아님)이라고 합니다. 원시 점검은 WARN으로 남아 이전 종합이 WARN이 될 수 있습니다. 풀도 쓸 수 있는 양쪽 주문장도 없을 때, 또는 현물이 없을 때도 같은 빈칸입니다. 풀이 없는 것은 깨진 페그가 아닙니다. 신뢰할 수 있는 판독도 원장에서 토큰이 <i>얼마에 거래되는지</i>만 말합니다. 금속이나 다른 원자재가 금고나 창고에 있는지는 말하지 않습니다.</p>
<p>에너지나 다이아몬드 컬렉션처럼 RWA.xyz가 <b>기록용 자산</b>이라 부르는 것이 있습니다. 발행자 자신의 플랫폼에, 종종 재고 계정 하나가 보유한 기록용 토큰이며 대중에게 팔린 토큰이 아닙니다. 지배적인 보유자 한 명과 AMM 풀의 부재는 예상된 일입니다. 점검은 모두 실행해 결과를 보여 주고, 페이지는 자산을 기록용으로 표시합니다.</p>
<h2>«확인되지 않은 상장»이 뜻하는 것과 뜻하지 않는 것</h2>
<p><b>뜻하는 것:</b> 공개 기록이 어긋납니다. 발행자 계정은 프로젝트를 가리키지만, 그 프로젝트의 공개 토큰 목록에 이 발행자가 없습니다. 신원과 담보는 그 출처로 확인하지 못했습니다. 비교는 이것을 중대의 기록 충돌로 보여 줍니다. 원시 점검은 CRITICAL로 남으므로 이전 종합도 CRITICAL입니다.</p>
<p><b>«발행자 연결 미확인»은 다릅니다.</b> 제3자 등록이 계정을 프로젝트에 돌리지만, 프로젝트는 계정을 올리는 페이지나 <code>xrp-ledger.toml</code>을 내지 않습니다. 판독 안에 연결을 부정하는 것은 없습니다. 비교는 확인되지 않음으로 보여 주고 중대로 두지 않습니다. 원시 점검은 WARN입니다. 확인되지 않음은 사기 판정이 아닙니다.</p>
<p><b>두 라벨 모두</b> 고발도, 지급 능력에 대한 의견도, 토큰에 담보가 없다는 진술도 아닙니다. 라벨이 없는 토큰이 그 때문에 담보되는 것도 아닙니다. 발행자를 운영하신다면 <a href="/contact">연락</a>과 증거를 보내 주십시오. 등재를 다시 봅니다. 그 페이지의 법적 문안은 영어이며 영어가 기준입니다.</p>
<h2>데이터의 출처와 간격</h2>
<p>원장 데이터는 모두 XRPL 메인넷 공개 서버에서 옵니다(계정 정보, 게이트웨이 잔액, 트러스트 라인, AMM, 주문장). 약 ${f.pollMin}분마다 새로 고칩니다. 토큰 라벨이 바뀌면 변화와 이유가 <a href="/alerts">알림 기록</a>에 남습니다. 원시 판독은 <a href="/api/tokens">/api/tokens</a>의 JSON으로 무료입니다. 서버나 가격 API에 문제가 있으면 데이터는 늦거나 빠지거나 틀릴 수 있습니다.</p>
<h2 id="who">누가 판독을 내는가</h2>
<p>ReserveWatch는 Josh Smith가 독립적으로 운영합니다. Ripple, XRPL Foundation, Stellar Development Foundation, 올리는 발행자와 관계가 없습니다. 판독은 공개 데이터에 대한 자동 조회입니다. 재는 것은 토큰 수, 발행자 표시, 가격입니다. 금고 방문이 아닙니다. 빠진 수치는 «측정할 수 없음»이며 0이 아닙니다. 공급은 원장을 가로질러 더하지 않습니다. XRPL 볼트 준비금 판독은 공개될 때 <a href="/license">라이선스 페이지</a>의 CC BY 4.0입니다. 그 밖의 판독은 같은 페이지의 <a href="/license#reuse-note">재사용 안내</a>를 따릅니다.</p>
<h2>거래량</h2>
<p>상태 라벨과는 별개의 판독입니다. 따르는 각 원자재 토큰에 대해 최근 7일과 그 앞 7일의 XRP, RLUSD, USDV 대비 DEX 체결과 AMM 스왑을 셉니다. 건수는 공개 원장 이력을 색인한 XRPL Meta 교환 목록에서 옵니다. 행의 크기는 호가 금액이고 가격은 토큰당 호가이므로 토큰 수량은 호가÷가격입니다. 달러는 호가 금액에 호가의 USD 가격을 곱한 값입니다. XRP 다리는 현재 XRP/USD, RLUSD와 USDV는 액면 1달러입니다. 그 스테이블은 원자재 토큰으로 더하지 않습니다. 토큰당 현물이 있으면 현물에서 5배를 넘는 체결은 뺍니다. 뺀 체결이 남긴 체결보다 크면 그 주는 미측정입니다. 주간 변화는 두 주 모두 달러 수치가 있는 토큰만 더하므로, 미측정인 주는 그것을 정할 수 없습니다. 창 안에서 목록이 잘리면 합계는 0으로 보이지 않고 <b>미측정</b>입니다. 잘리지 않고 체결이 없으면 측정된 0이며 경고가 아닙니다. 이 판독보다 먼저 저장한 주간 스냅숏에는 거래량이 없고, 그 주는 다시 만들지 않았습니다.</p>
<h2>이것이 아닌 것</h2>
<ul>
<li><b>감사가 아닙니다.</b> 금고, 수탁자, 은행 계좌를 방문하거나 검사하거나 검증하지 않습니다.</li>
<li><b>준비금 증명이 아닙니다.</b> 원장 공급은 토큰이 몇 개인지 보여 줄 뿐, 금속이나 다른 원자재가 얼마나 받치는지는 보여 주지 않습니다.</li>
<li><b>투자 자문이 아닙니다.</b> 비교 라벨과 이전 종합은 등급도, 추천도, 지급 능력에 대한 의견도 아닙니다. 발행자와 독립된 탐색기에서 직접 확인하십시오. 전문 <a href="/disclaimer">고지</a>는 영어이며 그 문안이 기준입니다.</li>
</ul>
<p>짧은 답은 <a href="/faq">자주 묻는 질문</a>에 있습니다.</p>
<h2>Solana와 Stellar</h2>
<p>홈의 기본은 XRP Ledger입니다. Solana와 Stellar는 별도의 판독입니다. 한 원장의 실패가 다른 원장을 바꾸지 않습니다.</p>
<p><b>Solana.</b> 공급과 발행 또는 동결 권한은 공개 Solana RPC(<code>getTokenSupply</code>, <code>getAccountInfo</code>)에서 옵니다. 공개 끝점이 돌려주지 않으면 보유자 수는 이 원장에서 아직 없습니다. 그 빈칸은 불이익이 아닙니다. 발행 또는 동결 권한은 발행자 통제이며 XRPL 플래그와 같은 종류의 사실입니다. 사건이 아닙니다.</p>
<p><b>Stellar.</b> 클래식 자산은 Horizon에서 읽습니다. 공급, 트러스트라인, 발행자 플래그 AUTH_REQUIRED, AUTHORIZATION_REVOCABLE, CLAWBACK입니다. SEP-41 계약 공급은 Soroban <code>total_supply</code>입니다. 차단 목록, 강제 이전, 이름이 있는 역할처럼 공개된 계약 통제는 발행자 기능으로 보여 줍니다. 사건이 아닙니다. 트러스트라인은 계정이지 금속의 증거가 아닙니다.</p>
<p>현물 대비 가격은 끝점이 돌려주는 공개 호가를 씁니다. 얇은 호가는 보여 주되 척도로 쓰지 않습니다. 이 원장들의 AMM 풀 표는 내지 않습니다. 7일 거래량은 원장마다 따로 표시한 숫자입니다. 원장 합계는 서로 더하지 않고 XRP Ledger 합계에도 더하지 않습니다. 빠진 판독은 미측정이며 0이 아닙니다. Solana 합계는 모든 Solana 토큰이 측정됐을 때만 보여 줍니다. 브리지된 토큰은 그렇게 표시합니다. 이 판독은 어느 것도 금고 확인도, 감사도, 매수·매도 이유도 아닙니다.</p>
<p>청구 가능 잔액은 지정한 수신자를 위해 토큰을 잠그는 Stellar의 기본 기능이며 시간 조건을 둘 수 있습니다. ReserveWatch는 각 클래식 자산의 열린 건수와 보유 금액을 셉니다. 이것은 XRPL 트러스트 라인 잠금이 아닙니다. Solana에는 이 줄이 없습니다.</p>
<h2 id="ethereum">Ethereum</h2>
<p>Ethereum의 PAXG와 XAUT는 예비 끝점이 있는 공개 JSON-RPC로 읽습니다. <code>totalSupply</code>, <code>decimals</code>, 그리고 계약이 드러내는 발행자 통제(일시 정지, owner, 주소 동결 또는 차단 목록, 업그레이드 가능한 프록시 관리)입니다. 그것은 발행자 통제이지 사건이 아닙니다. 각 계약 주소는 발행자 자신이 공개한 목록에서 옵니다. 페이지는 온체인 공급을 발행자가 증명한 토큰 수와 비교합니다. Ethereum 공급은 다른 어떤 네트워크에도 더하지 않습니다.</p>
<h2 id="attestations">발행자 보고서</h2>
<p>증명 등록부는 준비금 날짜, 보고서 서명일, 보고서 문장으로 된 업무 유형, 회계법인, 출처 PDF와 그 SHA-256을 서로 다른 칸에 둡니다. 다음 보고서 예정일은 준비금 날짜에 발행자가 밝힌 주기와 공표 유예를 더한 값입니다. 주기를 밝히지 않으면 날짜를 계산하지 않습니다. «발행자가 밝힌 주기를 지남»은 이 판독의 날짜가 그 계산일보다 뒤일 때만 나타납니다. 발행자 자신의 일정에 대한 산술이며 준비금에 대한 판정이 아닙니다. «보고서가 오늘 공급을 덮는가»는 보고서가 한 네트워크에 대해 준 토큰 수와 오늘 읽은 그 네트워크의 온체인 공급을 각자 날짜 그대로 비교합니다. 네트워크를 가로질러 더하지 않고 다른 자산을 섞지 않습니다. 준비금 날짜 이후의 발행이나 상환이 그 값을 움직이는 것은 예상된 일입니다. 보고서가 그 네트워크의 수를 주지 않거나 공급을 읽지 못하면 미측정입니다. 지급 능력 판정이 아닙니다.</p>
<h2 id="vaults">볼트 준비금 (XRPL 대출)</h2>
<p>XRPL 대출 프로토콜의 대출에는 원장 위 담보가 없습니다. 대출의 담보로 원장에 맡겨지는 것은 없습니다. 선순위 손실 커버는 브로커가 선택적으로 넣는 자본이며 대출의 담보가 아닙니다. 공급은 원장을 가로질러 더하지 않습니다. 이 절은 라이브 판독이 아직 없을 때의 개정 공개 상태, 또는 있을 때의 원장 판독을 설명합니다. 자문도 감사도, 금고나 준비금을 검증했다는 주장도 아닙니다.</p>`;
}

export interface FaqItem { q: string; a: string; more: string }

export function faqItems(locale: ProseLocale, f: MethodFacts): FaqItem[] {
  if (locale === 'es') return esFaq(f);
  if (locale === 'ja') return jaFaq(f);
  return koFaq(f);
}

function esFaq(f: MethodFacts): FaqItem[] {
  return [
    { q: '¿Qué es ReserveWatch?', a: `ReserveWatch es un monitor independiente y neutral frente a los emisores de materias primas tokenizadas en XRPL, Solana, Stellar y Ethereum: oro, plata, platino, energía, diamantes y más. Los suministros se listan por libro y nunca se suman entre libros. Lee datos públicos del libro y compara tres cosas: controles del emisor, liquidez y paridad, y la verificación pública de la cuenta del emisor. Los hechos medidos, las funciones del emisor y los huecos de información se etiquetan aparte de los problemas activos. Un agregado legado OK, WARN o CRITICAL se sigue publicando como la peor comprobación bruta. Las mismas reglas publicadas se aplican a cada emisor. No dice a nadie que compre, venda o conserve un token.`, more: '<a href="/about">Acerca de</a> · <a href="/independent">Independencia</a> · <a href="/methodology">Metodología</a>' },
    { q: '¿Qué no es ReserveWatch?', a: 'ReserveWatch no es un custodio, no es un emisor y no es un auditor de bóvedas. No custodia fondos, no opera carteras y no pide semillas, claves privadas ni pagos. No está afiliado a Ripple, a la XRPL Foundation ni a ningún emisor que liste. No audita bóvedas ni atestigua reservas, y el suministro en el libro no es prueba de reservas. Las etiquetas de la comparación y el agregado legado OK, WARN y CRITICAL no son calificaciones de crédito, recomendaciones ni opiniones de solvencia. Una lectura tomada no afirma que un token esté respaldado. Nada en el sitio es asesoramiento de inversión, financiero, legal o fiscal.', more: '<a href="/independent">Independencia</a> · <a href="/disclaimer">Aviso</a>' },
    { q: '¿Qué significan las etiquetas de la comparación y OK, WARN y CRITICAL?', a: `La comparación tiene cuatro clases de etiqueta. Medido significa que se tomó una lectura, por ejemplo liquidez en torno a ${f.low} USD o más, un precio fiable dentro del ${f.warn}% del spot, o un emisor listado en su propio xrp-ledger.toml. Medido no significa respaldado. Función significa que está activo un poder del emisor o una estructura de tenedores, como clawback, acceso restringido o un tenedor concentrado. Describe a qué está expuesto el tenedor. No es un suceso adverso y no está libre de consecuencias. No medible y no confirmado significan que faltan datos. No haber pool no es una paridad rota. Un enlace de emisor no confirmado no es un hallazgo de fraude. Precaución y Crítico se reservan para un problema activo o registros públicos en conflicto: Global Freeze, una paridad fiable al menos al ${f.warn}% del spot, un token descontinuado, suministro realmente congelado, o registros del emisor que no coinciden con la cuenta. Por separado, cada comprobación bruta sigue siendo OK, WARN o CRITICAL, y el agregado legado es la peor de esas comprobaciones. Una función o un hueco siguen haciendo WARN ese agregado legado. Ese agregado es el campo status de la API, el registro de alertas y las instantáneas históricas. No es una recomendación de compra o de no compra.`, more: '<a href="/methodology">Cómo se clasifica</a> · <a href="/learn/glossary">Glosario</a>' },
    { q: '¿ReserveWatch es una auditoría de bóveda o una prueba de reservas?', a: 'No. ReserveWatch no visita, inspecciona ni atestigua ninguna bóveda, custodio, almacén o cuenta bancaria. El suministro en el libro cuenta cuántos tokens existen. No muestra que exista una materia prima física, que esté asegurada o que se pueda redimir. Los datos del libro no son prueba de reservas.', more: '<a href="/methodology">Metodología</a> · <a href="/disclaimer">Aviso</a>' },
    { q: '¿Qué significan «Unverified listing» y «Issuer link unconfirmed»?', a: 'Son etiquetas para emisores que ReserveWatch no pudo confirmar con las fuentes del propio proyecto. Una etiqueta dice qué se pudo verificar. No es una acusación. «Unverified listing» significa que la cuenta del emisor apunta a un proyecto, pero la lista de tokens publicada de ese proyecto o su xrp-ledger.toml no incluye la cuenta. La fuente del proyecto y la cuenta no coinciden, así que la identidad y el respaldo no se pudieron confirmar con esas fuentes. La comparación lo muestra como un conflicto de registros en Crítico, y la comprobación bruta sigue en CRITICAL. «Issuer link unconfirmed» significa que registros de terceros atribuyen la cuenta a un proyecto, pero el proyecto no publica un xrp-ledger.toml ni una página oficial que la liste. Nada contradice el enlace. La comparación lo muestra como No confirmado, no como Crítico. La comprobación bruta sigue en WARN. Ninguna de las dos es un hallazgo de fraude, y ninguna dice que el token carezca de respaldo. Un token sin la etiqueta no queda por eso respaldado.', more: '<a href="/learn/unverified-listings">Qué significan las etiquetas</a> · <a href="/methodology">Metodología</a>' },
    { q: '¿Por qué la paridad frente al spot a veces «no se puede medir» cuando la liquidez es fina?', a: `Para oro, plata, platino y paladio, ReserveWatch compara el precio spot del metal que el token dice representar con el precio al que el token se negocia en el XRP Ledger. La diferencia es la desviación de la paridad. Un pool pequeño puede estar lejos del spot solo porque nadie lo ha negociado de vuelta. Eso es un hecho de liquidez, no una paridad rota, y no es una señal de que falte el metal. ReserveWatch solo marca la diferencia cuando el precio viene de pools AMM con al menos unos ${f.low} USD. Por debajo del ${f.warn}% la comparación dice precio cerca del spot (medido, no una calificación de seguridad). Desde ${f.warn}% y por debajo de ${f.crit}% es Precaución. ${f.crit}% o más es Crítico. Por debajo de esa puerta, o cuando no hay un pool usable, la comparación dice que la paridad no es medible, y la comprobación bruta sigue en WARN. El número bruto se conserva y se marca como no usado como medida. Un precio de libro de órdenes del DEX nunca se trata como fiable, porque no se mide su profundidad. El petróleo, el gas natural, la electricidad, el uranio, el cobre, los diamantes, la madera y los cultivos no tienen un único precio spot público que encaje en un token, así que esas clases muestran que el precio frente al spot no está medido, en lugar de una suposición. Los pools de RLUSD y USDV se valoran a 1 USD nominal, que es la paridad que declara el emisor y no una comprobación de reservas. Una lectura de paridad describe solo precios de negociación. No es prueba de que una materia prima exista en una bóveda, ni una señal de compra o venta.`, more: '<a href="/learn/peg-vs-spot">Paridad frente al spot</a> · <a href="/methodology#peg">Cómo se mide la paridad</a>' },
    { q: '¿Cómo se mide el volumen de negociación?', a: 'Para cada token de materia prima del XRP Ledger, ReserveWatch cuenta ejecuciones del DEX y swaps de AMM contra XRP, RLUSD y USDV en 7 días móviles, y lo compara con los 7 días anteriores. Las ejecuciones salen de la lista de operaciones de XRPL Meta, indexada del historial público del libro. El tamaño de cada fila es el importe de la cotización y su precio es cotización por token; la cantidad de tokens es la cotización dividida por ese precio. Los dólares son el importe de la cotización por el precio en USD de la cotización, con el XRP/USD actual en una pata de XRP y 1 USD nominal para RLUSD y USDV. Esas stablecoins son activos de cotización, no tokens de materias primas. Si hay un precio spot por token, se deja fuera una ejecución a más de 5 veces del spot. Si esas ejecuciones pesan más que las conservadas, esa semana no está medida. El cambio de una semana a otra suma solo los tokens con cifra en dólares en ambas semanas, así que una semana no medida no puede fijarlo. Si la lista se corta, el total no está medido y no se muestra como cero. Un cero medido es una semana sin ejecuciones, y no es una advertencia. El volumen de Solana y el de Stellar son lecturas aparte. Los tres totales no se suman. El total de Solana se muestra solo cuando cada token de Solana fue medido. La cifra es solo actividad de negociación. No es prueba de reservas, no es una auditoría y no es una señal de compra o venta. Las instantáneas guardadas antes de esta lectura no incluyen volumen.', more: '<a href="/methodology">Metodología</a> · <a href="/">Actividad de mercado</a>' },
    { q: '¿Cómo debo citar /api/tokens?', a: 'El conjunto de datos en /api/tokens es JSON libre y se puede citar. Atribuya «ReserveWatch» y enlace esa URL, o la página de la que salió una lectura. El JSON de un token es /api/tokens/{id}, con el id de la dirección de la página de ese token. Guarde las respuestas en caché. El uso aceptable está en la página de términos, cuyo texto en inglés es el que rige. No describa las etiquetas como una auditoría, una prueba de reservas, una calificación de crédito o asesoramiento de inversión. Las lecturas pueden retrasarse, estar incompletas o ser incorrectas. Confirme con el emisor y un explorador independiente.', more: '<a href="/api/tokens">/api/tokens</a> · <a href="/terms">Términos de uso</a> · <a href="/disclaimer">Aviso</a>' },
    { q: '¿PAXG en Solana está respaldado?', a: 'ReserveWatch no lo comprueba, y el libro de Solana no puede mostrarlo. La página de PAX Gold (PAXG) lee el mint público de Solana: el suministro informado y la autoridad de emisión o congelación cuando el extremo las devuelve. Eso es un recuento de tokens y un control del emisor. No muestra que haya oro en una bóveda, que una reserva haya sido auditada o que un tenedor pueda redimir. ReserveWatch no ha comprobado ninguna bóveda. No es una recomendación de compra o venta.', more: '<a href="/token/solana-paxg">PAXG en Solana</a> · <a href="/ledger/solana">Tokens en Solana</a> · <a href="/gold">Oro</a>' },
    { q: '¿Qué tokens de materias primas lee ReserveWatch en Solana y Stellar?', a: 'Oro en Solana: PAX Gold (PAXG), Tether Gold (XAUT0, etiquetado como puenteado), Matrixdock Gold (XAUm), DGLD y VNX Gold (VNXAU). Oro en Stellar: Matrixdock Gold (XAUm), VNX Gold (VNXAU), Assetiko Gold (XAUa), WisdomTree Gold (GOLD), Zeam Gold (XAUZ), United Coin Gold (UCC) y MINTX Gold (GOLD). En Stellar también hay plata, platino, paladio y zinc. Oro en Ethereum: PAX Gold (PAXG) y Tether Gold (XAUT). Los suministros se listan por libro y nunca se suman. No se sigue ningún token de plata en Solana. En Solana, las tablas de pools AMM y los libros de órdenes no se leen. En Stellar, las reservas de pools AMM clásicos y la profundidad del libro salen de Horizon. Un contrato SEP-41 no entra en esas lecturas, así que esa línea dice No medido. Los recuentos de tenedores, cuando el extremo no los devuelve, más xrp-ledger.toml y el agregado legado no están disponibles en Solana ni en Stellar. El volumen de 7 días se etiqueta por separado en cada libro y no se suma en un total. El volumen de 7 días de Ethereum no está medido. Ninguna de estas lecturas es una revisión de bóveda.', more: '<a href="/ledger/solana">Solana</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/ledger/ethereum">Ethereum</a> · <a href="/gold">Oro</a> · <a href="/silver">Plata</a>' },
    { q: '¿Cómo debo citar una lectura de Solana o Stellar?', a: 'Atribuya «ReserveWatch», la fecha de la página y la URL de la página. El JSON de un libro es /api/tokens?ledger=solana o /api/tokens?ledger=stellar. Los libros juntos: /api/tokens?ledger=all. El JSON de un token es /api/tokens/{id}. Guarde las respuestas en caché. No describa una lectura como una auditoría, una prueba de reservas, una calificación de crédito o asesoramiento de inversión.', more: '<a href="/api/tokens?ledger=solana">JSON de Solana</a> · <a href="/api/tokens?ledger=stellar">JSON de Stellar</a> · <a href="/llms.txt">llms.txt</a>' },
    { q: '¿Los préstamos de XRPL tienen garantía en el libro?', a: 'No. Un préstamo del protocolo de crédito de XRPL es un préstamo a plazo fijo sin garantía en el libro. No hay un campo de activo de garantía en la entrada Loan. Si más adelante se publican registros de préstamos, collateral_asset es null por esa razón. Un campo ausente no es un cero de garantía: no hay garantía en el libro que medir. La cobertura de primera pérdida es capital opcional que el broker puede depositar; no es colateral del préstamo. La evaluación crediticia y cualquier garantía fuera del libro están en la originación del broker y en sus términos con el prestatario, que ReserveWatch no puede leer.', more: '<a href="/learn/xrpl-lending-loans-collateral">Préstamos de XRPL</a> · <a href="/vaults">Reservas de bóvedas</a>' },
  ];
}

function jaFaq(f: MethodFacts): FaqItem[] {
  return [
    { q: 'ReserveWatchとは何ですか。', a: 'ReserveWatchは、XRPL、Solana、Stellar、Ethereum上のトークン化されたコモディティ（金、銀、プラチナ、エネルギー、ダイヤモンドなど）を、発行者に中立な立場で見る独立したモニターです。供給は台帳ごとに示し、台帳をまたいで足しません。公開台帳を読み、発行者の制御、流動性とペッグ、発行者口座の公開確認の三つを比べます。測定できた事実、発行者の機能、情報の欠測は、進行中の問題とは別にラベルします。従来のOK、WARN、CRITICALの総合は、最悪の生の点検として今も公開します。公開された同じ規則がすべての発行者に適用されます。トークンの購入、売却、保有を誰にも指示しません。', more: '<a href="/about">このサイトについて</a> · <a href="/independent">独立性</a> · <a href="/methodology">方法</a>' },
    { q: 'ReserveWatchは何ではありませんか。', a: 'ReserveWatchは保管者でも発行者でも保管庫の監査人でもありません。資金を預からず、ウォレットを運営せず、シード、秘密鍵、支払いを求めません。Ripple、XRPL Foundation、掲載するどの発行者とも関係がありません。保管庫を監査せず、準備金を証明せず、台帳上の供給は準備金の証明ではありません。比較のラベルと従来のOK、WARN、CRITICALの総合は、信用格付けでも推奨でも支払能力の意見でもありません。測定できた読取りは、トークンが裏付けられているという陳述ではありません。サイトの何も、投資、金融、法律、税の助言ではありません。', more: '<a href="/independent">独立性</a> · <a href="/disclaimer">免責</a>' },
    { q: '比較のラベルとOK、WARN、CRITICALは何を意味しますか。', a: `比較には四種類のラベルがあります。測定済みは、読取りができたことを意味します。たとえば流動性がおよそ${f.low}米ドル以上、信頼できる価格がスポットの${f.warn}%以内、または発行者が自身のxrp-ledger.tomlに載っている場合です。測定済みは裏付けを意味しません。機能は、Clawback、制限付きアクセス、集中した保有者のように、発行者の権限または保有構造がオンであることを意味します。保有者が何にさらされているかを述べます。不利な出来事ではなく、影響がないわけでもありません。測定できない、未確認は、データが無いことを意味します。プールがないことはペッグの破綻ではありません。未確認の発行者リンクは不正の認定ではありません。注意と重大は、進行中の問題か食い違う公開記録のためだけです。Global Freeze、スポットから少なくとも${f.warn}%の信頼できるペッグ、廃止されたトークン、実際に凍結された供給、または口座と食い違う発行者記録です。それとは別に、各生の点検は今もOK、WARN、CRITICALで、従来の総合はその最悪です。機能が一つ、または欠測が一つでも、その従来の総合はWARNになります。従来の総合はAPIのstatus、アラート記録、過去のスナップショットが使う値です。買うか買わないかの判断ではありません。`, more: '<a href="/methodology">分類の仕方</a> · <a href="/learn/glossary">用語</a>' },
    { q: 'ReserveWatchは保管庫の監査または準備金の証明ですか。', a: 'いいえ。ReserveWatchは保管庫、保管者、倉庫、銀行口座を訪問、検査、証明しません。台帳上の供給はトークンがいくつあるかを数えます。物理的なコモディティが存在するか、保険があるか、償還できるかは示しません。台帳上のデータは準備金の証明ではありません。', more: '<a href="/methodology">方法</a> · <a href="/disclaimer">免責</a>' },
    { q: '「Unverified listing」と「Issuer link unconfirmed」は何を意味しますか。', a: 'プロジェクト自身の出典から確認できなかった発行者のためのラベルです。ラベルは、何を確認できたかについての陳述です。告発ではありません。「Unverified listing」は、発行者口座がプロジェクトを指しているのに、そのプロジェクト自身の公開トークン一覧またはxrp-ledger.tomlに口座が含まれないことを意味します。プロジェクトの出典と口座が食い違うので、身元と裏付けはそれらの出典からは確認できませんでした。比較はこれを重大の記録の衝突として示し、生の点検はCRITICALのままです。「Issuer link unconfirmed」は、第三者の登録が口座をプロジェクトに結び付けるものの、プロジェクト自身は口座を載せるxrp-ledger.tomlも公式ページも出していないことを意味します。リンクを否定するものはありません。比較は未確認として示し、重大にはしません。生の点検はWARNのままです。どちらも不正の認定ではなく、トークンに裏付けがないとも述べません。ラベルのないトークンが、それによって裏付けられるわけでもありません。', more: '<a href="/learn/unverified-listings">ラベルの意味</a> · <a href="/methodology">方法</a>' },
    { q: '流動性が薄いとき、スポットとのペッグが「測定できない」のはなぜですか。', a: `金、銀、プラチナ、パラジウムについて、ReserveWatchはトークンが表すとする金属のスポットと、XRP Ledger上の取引価格を比べます。差がペッグの偏差です。小さなプールは、誰も取引で戻していないだけでスポットから離れ得ます。それは流動性の事実であり、ペッグの破綻ではなく、金属が無いサインでもありません。ReserveWatchは、少なくともおよそ${f.low}米ドルを持つAMMプールから来た価格のときだけ差を扱います。${f.warn}%未満なら、比較はスポットに近い価格（測定済みであり、安全性の格付けではない）と言います。${f.warn}%から${f.crit}%未満は注意、${f.crit}%以上は重大です。その門より下、または使えるプールが無いとき、比較はペッグを測定できないと言い、生の点検はWARNのままです。生の数字は残し、尺度にしていないと印します。DEXの注文板の価格は、深さを測らないため、信頼できるものとしては扱いません。石油、天然ガス、電力、ウラン、銅、ダイヤモンド、木材、作物にはトークンに対応する単一の公開スポットが無いので、それらの分類は推測の代わりに「スポットとの価格は未測定」と示します。RLUSDとUSDVのプールは額面1ドルで、発行者が述べるペッグであり準備金の確認ではありません。ペッグの読取りは取引価格だけを述べます。コモディティが保管庫にある証明ではなく、売買の合図でもありません。`, more: '<a href="/learn/peg-vs-spot">ペッグとスポット</a> · <a href="/methodology#peg">ペッグの測り方</a>' },
    { q: '取引高はどう測りますか。', a: '追跡中の各XRP Ledgerコモディティトークンについて、ReserveWatchはXRP、RLUSD、USDVに対するDEX約定とAMMスワップを直近7日で数え、その前の7日と比べます。約定は公開台帳履歴を索引したXRPL Metaの交換リストから来ます。行の大きさはクオート額、価格はトークンあたりのクオートで、トークン量はクオートをその価格で割ったものです。ドルはクオート額にクオートのUSD価格を掛けたもので、XRPの脚は現在のXRP/USD、RLUSDとUSDVは額面1ドルです。それらのステーブルはクオート資産であり、コモディティトークンではありません。トークンあたりのスポットがある場合、スポットから5倍を超える約定は外します。その約定が残した分より重ければ、その週は未測定です。週次の変化は両方の週にドル額があるトークンだけを足すので、未測定の週はそれを決められません。一覧が途中で切れていれば、合計はゼロとして示さず未測定です。測定されたゼロは約定の無い週であり、警告ではありません。SolanaとStellarの出来高は別の読取りです。三つの合計は足しません。Solanaの合計は、すべてのSolanaトークンが測れたときだけ示します。数字は取引活動だけです。準備金の証明でも監査でも、売買の合図でもありません。この読取りより前のスナップショットに出来高はありません。', more: '<a href="/methodology">方法</a> · <a href="/">市場の動き</a>' },
    { q: '/api/tokensはどう引用しますか。', a: '/api/tokensのデータセットは無料のJSONで、引用できます。「ReserveWatch」と書き、そのURL、または読取りの出たページを結んでください。トークンごとのJSONは/api/tokens/{id}で、idはそのトークンページのアドレスのものです。応答はキャッシュしてください。許容される使い方は利用条件のページにあり、その英語の文面が優先します。ラベルを監査、準備金の証明、信用格付け、投資助言と書かないでください。読取りは遅れ、欠け、または誤り得ます。発行者と独立したエクスプローラで確認してください。', more: '<a href="/api/tokens">/api/tokens</a> · <a href="/terms">利用条件</a> · <a href="/disclaimer">免責</a>' },
    { q: 'Solana上のPAXGは裏付けられていますか。', a: 'ReserveWatchはそれを確認せず、Solanaの台帳もそれを示せません。PAX Gold（PAXG）のページは公開のSolanaミントを読みます。報告された供給と、端点が返すときのミントまたは凍結の権限です。それはトークンの数と発行者の制御です。金が保管庫にあること、準備金が監査されたこと、保有者が償還できることは示しません。ReserveWatchはどの保管庫も確認していません。売買の判断ではありません。', more: '<a href="/token/solana-paxg">Solana上のPAXG</a> · <a href="/ledger/solana">Solanaのトークン</a> · <a href="/gold">金</a>' },
    { q: 'ReserveWatchはSolanaとStellarでどのコモディティトークンを読みますか。', a: 'Solanaの金: PAX Gold（PAXG）、Tether Gold（XAUT0、ブリッジと表示）、Matrixdock Gold（XAUm）、DGLD、VNX Gold（VNXAU）。Stellarの金: Matrixdock Gold（XAUm）、VNX Gold（VNXAU）、Assetiko Gold（XAUa）、WisdomTree Gold（GOLD）、Zeam Gold（XAUZ）、United Coin Gold（UCC）、MINTX Gold（GOLD）。Stellarには銀、プラチナ、パラジウム、亜鉛もあります。Ethereumの金: PAX Gold（PAXG）とTether Gold（XAUT）。供給は台帳ごとに示し、足しません。Solanaの銀のコモディティトークンは追跡していません。SolanaではAMMプール表と板は読みません。StellarではクラシックAMMの準備高と板の深さをHorizonから読みます。SEP-41契約はその読取りに入らないので、その行は測定されていません。端点が返さないときの保有者数に加え、xrp-ledger.tomlと従来の総合はそれらの台帳では使えません。7日出来高は台帳ごとに別ラベルで、一つの合計には足しません。これらの読取りはどれも保管庫の確認ではありません。', more: '<a href="/ledger/solana">Solana</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/gold">金</a> · <a href="/silver">銀</a>' },
    { q: 'SolanaまたはStellarの読取りはどう引用しますか。', a: '「ReserveWatch」、ページの日付、ページのURLを書いてください。一つの台帳のJSONは/api/tokens?ledger=solanaまたは/api/tokens?ledger=stellarです。台帳を並べたものは/api/tokens?ledger=allです。トークンごとのJSONは/api/tokens/{id}です。応答はキャッシュしてください。読取りを監査、準備金の証明、信用格付け、投資助言と書かないでください。', more: '<a href="/api/tokens?ledger=solana">SolanaのJSON</a> · <a href="/api/tokens?ledger=stellar">StellarのJSON</a> · <a href="/llms.txt">llms.txt</a>' },
    { q: 'XRPLのローンには台帳上の担保がありますか。', a: 'ありません。XRPLの貸付プロトコルのローンは、台帳上は無担保の固定期間ローンです。Loanエントリに担保資産の欄はありません。後でローン記録を公開する場合、collateral_assetが常にnullなのはそのためです。欄が無いことは担保のゼロではありません。測るべき台帳上の担保がありません。ファーストロスのカバーはブローカーが任意で預ける資本であり、ローンの担保ではありません。信用判断と台帳外の担保は、ブローカーの審査と借り手との条件にあり、ReserveWatchはそれを読めません。', more: '<a href="/learn/xrpl-lending-loans-collateral">XRPLのローン</a> · <a href="/vaults">ボールト準備</a>' },
  ];
}

function koFaq(f: MethodFacts): FaqItem[] {
  return [
    { q: 'ReserveWatch는 무엇입니까.', a: 'ReserveWatch는 XRPL, Solana, Stellar, Ethereum의 토큰화된 원자재(금, 은, 백금, 에너지, 다이아몬드 등)를 발행자에 중립으로 보는 독립된 모니터입니다. 공급은 원장별로 표시하며 원장을 가로질러 더하지 않습니다. 공개 원장을 읽고 발행자 통제, 유동성과 페그, 발행자 계정의 공개 확인 세 가지를 비교합니다. 측정된 사실, 발행자 기능, 정보의 빈칸은 진행 중인 문제와 따로 표시합니다. 이전 OK, WARN, CRITICAL 종합은 가장 나쁜 원시 점검으로 계속 공개합니다. 공개된 같은 규칙이 모든 발행자에게 적용됩니다. 누구에게도 토큰을 사거나 팔거나 보유하라고 말하지 않습니다.', more: '<a href="/about">소개</a> · <a href="/independent">독립성</a> · <a href="/methodology">방법</a>' },
    { q: 'ReserveWatch가 아닌 것은 무엇입니까.', a: 'ReserveWatch는 수탁자도, 발행자도, 금고 감사인도 아닙니다. 자금을 맡지 않고, 지갑을 운영하지 않으며, 시드, 개인 키, 대금을 요구하지 않습니다. Ripple, XRPL Foundation, 또는 올리는 어떤 발행자와도 관계가 없습니다. 금고를 감사하지 않고 준비금을 증명하지 않으며, 원장 공급은 준비금 증명이 아닙니다. 비교 라벨과 이전 OK, WARN, CRITICAL 종합은 신용 등급도, 추천도, 지급 능력에 대한 의견도 아닙니다. 측정된 판독은 토큰이 담보됐다는 진술이 아닙니다. 사이트의 어떤 것도 투자, 금융, 법률, 세무 자문이 아닙니다.', more: '<a href="/independent">독립성</a> · <a href="/disclaimer">고지</a>' },
    { q: '비교 라벨과 OK, WARN, CRITICAL은 무엇을 뜻합니까.', a: `비교에는 네 종류의 라벨이 있습니다. 측정됨은 판독을 할 수 있었다는 뜻입니다. 예를 들어 유동성이 약 ${f.low}달러 이상, 신뢰할 수 있는 가격이 현물의 ${f.warn}% 안, 또는 발행자가 자신의 xrp-ledger.toml에 있는 경우입니다. 측정됨은 담보를 뜻하지 않습니다. 기능은 Clawback, 제한된 접근, 집중된 보유자처럼 발행자 권한이나 보유 구조가 켜져 있다는 뜻입니다. 보유자가 무엇에 노출되는지를 말합니다. 불리한 사건이 아니고, 영향이 없다는 말도 아닙니다. 측정할 수 없음과 확인되지 않음은 데이터가 없다는 뜻입니다. 풀이 없는 것은 깨진 페그가 아닙니다. 확인되지 않은 발행자 연결은 사기 판정이 아닙니다. 주의와 중대는 진행 중인 문제나 어긋나는 공개 기록에만 씁니다. Global Freeze, 현물에서 적어도 ${f.warn}%인 신뢰할 수 있는 페그, 중단된 토큰, 실제로 동결된 공급, 또는 계정과 어긋나는 발행자 기록입니다. 그와 별도로 각 원시 점검은 여전히 OK, WARN, CRITICAL이고, 이전 종합은 그중 가장 나쁜 것입니다. 기능 하나 또는 빈칸 하나만으로도 그 이전 종합은 WARN이 됩니다. 이전 종합은 API의 status, 알림 기록, 지난 스냅숏이 쓰는 값입니다. 매수 또는 비매수 판단이 아닙니다.`, more: '<a href="/methodology">분류 방법</a> · <a href="/learn/glossary">용어</a>' },
    { q: 'ReserveWatch는 금고 감사 또는 준비금 증명입니까.', a: '아닙니다. ReserveWatch는 금고, 수탁자, 창고, 은행 계좌를 방문하거나 검사하거나 증명하지 않습니다. 원장 공급은 토큰이 몇 개인지 셉니다. 물리적 원자재가 있는지, 보험이 있는지, 상환할 수 있는지는 보여 주지 않습니다. 원장 데이터는 준비금 증명이 아닙니다.', more: '<a href="/methodology">방법</a> · <a href="/disclaimer">고지</a>' },
    { q: '«Unverified listing»과 «Issuer link unconfirmed»는 무엇을 뜻합니까.', a: '프로젝트 자신의 출처로 확인하지 못한 발행자를 위한 라벨입니다. 라벨은 무엇을 확인할 수 있었는지에 대한 진술입니다. 고발이 아닙니다. «Unverified listing»은 발행자 계정이 프로젝트를 가리키지만, 그 프로젝트 자신의 공개 토큰 목록 또는 xrp-ledger.toml에 계정이 없다는 뜻입니다. 프로젝트 출처와 계정이 어긋나므로 신원과 담보는 그 출처로 확인하지 못했습니다. 비교는 이것을 중대의 기록 충돌로 보여 주고, 원시 점검은 CRITICAL로 남습니다. «Issuer link unconfirmed»는 제3자 등록이 계정을 프로젝트에 돌리지만, 프로젝트 자신은 계정을 올리는 xrp-ledger.toml이나 공식 페이지를 내지 않는다는 뜻입니다. 연결을 부정하는 것은 없습니다. 비교는 확인되지 않음으로 보여 주고 중대로 두지 않습니다. 원시 점검은 WARN입니다. 둘 다 사기 판정이 아니고, 토큰에 담보가 없다고 말하지 않습니다. 라벨이 없는 토큰이 그 때문에 담보되는 것도 아닙니다.', more: '<a href="/learn/unverified-listings">라벨의 뜻</a> · <a href="/methodology">방법</a>' },
    { q: '유동성이 얇을 때 현물 대비 페그가 «측정할 수 없음»인 이유는 무엇입니까.', a: `금, 은, 백금, 팔라듐에 대해 ReserveWatch는 토큰이 나타낸다고 하는 금속의 현물과 XRP Ledger에서 토큰이 거래되는 가격을 비교합니다. 차이가 페그 편차입니다. 작은 풀은 아무도 거래로 되돌리지 않아서만 현물에서 멀 수 있습니다. 그것은 유동성의 사실이지 깨진 페그가 아니고, 금속이 없다는 신호도 아닙니다. ReserveWatch는 적어도 약 ${f.low}달러를 가진 AMM 풀에서 온 가격일 때만 차이를 다룹니다. ${f.warn}% 미만이면 비교는 현물에 가까운 가격(측정됨이며 안전 등급이 아님)이라고 합니다. ${f.warn}%에서 ${f.crit}% 미만은 주의, ${f.crit}% 이상은 중대입니다. 그 문턱 아래이거나 쓸 수 있는 풀이 없으면 비교는 페그를 측정할 수 없다고 하고, 원시 점검은 WARN으로 남습니다. 원시 숫자는 남기고 척도로 쓰지 않았다고 표시합니다. DEX 주문장 가격은 깊이를 재지 않으므로 신뢰할 수 있는 값으로 다루지 않습니다. 석유, 천연가스, 전력, 우라늄, 구리, 다이아몬드, 목재, 작물에는 토큰에 맞는 하나의 공개 현물이 없어, 그 분류는 짐작 대신 «현물 대비 가격은 측정되지 않음»을 보여 줍니다. RLUSD와 USDV 풀은 액면 1달러로, 발행자가 밝힌 페그이며 준비금 확인이 아닙니다. 페그 판독은 거래 가격만 설명합니다. 원자재가 금고에 있다는 증거도, 매수·매도 신호도 아닙니다.`, more: '<a href="/learn/peg-vs-spot">페그와 현물</a> · <a href="/methodology#peg">페그를 재는 방법</a>' },
    { q: '거래량은 어떻게 측정합니까.', a: '따르는 각 XRP Ledger 원자재 토큰에 대해 ReserveWatch는 XRP, RLUSD, USDV 대비 DEX 체결과 AMM 스왑을 최근 7일 동안 세고, 그 앞 7일과 비교합니다. 체결은 공개 원장 이력을 색인한 XRPL Meta 교환 목록에서 옵니다. 행의 크기는 호가 금액이고 가격은 토큰당 호가이며, 토큰 수량은 호가를 그 가격으로 나눈 값입니다. 달러는 호가 금액에 호가의 USD 가격을 곱한 값으로, XRP 다리는 현재 XRP/USD, RLUSD와 USDV는 액면 1달러입니다. 그 스테이블은 호가 자산이지 원자재 토큰이 아닙니다. 토큰당 현물이 있으면 현물에서 5배를 넘는 체결은 뺍니다. 그 체결이 남긴 체결보다 크면 그 주는 미측정입니다. 주간 변화는 두 주 모두 달러 수치가 있는 토큰만 더하므로, 미측정인 주는 그것을 정할 수 없습니다. 목록이 중간에 잘리면 합계는 0으로 보이지 않고 미측정입니다. 측정된 0은 체결이 없는 주이며 경고가 아닙니다. Solana와 Stellar 거래량은 별도의 판독입니다. 세 합계는 더하지 않습니다. Solana 합계는 모든 Solana 토큰이 측정됐을 때만 보여 줍니다. 숫자는 거래 활동일 뿐입니다. 준비금 증명도, 감사도, 매수·매도 신호도 아닙니다. 이 판독보다 먼저 저장한 스냅숏에는 거래량이 없습니다.', more: '<a href="/methodology">방법</a> · <a href="/">시장 활동</a>' },
    { q: '/api/tokens는 어떻게 인용합니까.', a: '/api/tokens 데이터는 무료 JSON이며 인용할 수 있습니다. «ReserveWatch»라고 쓰고 그 URL, 또는 판독이 나온 페이지를 연결하십시오. 토큰별 JSON은 /api/tokens/{id}이며 id는 그 토큰 페이지 주소의 id입니다. 응답은 캐시하십시오. 허용되는 사용은 약관 페이지에 있고, 그 영어 문안이 기준입니다. 라벨을 감사, 준비금 증명, 신용 등급, 투자 자문으로 쓰지 마십시오. 판독은 늦거나 빠지거나 틀릴 수 있습니다. 발행자와 독립된 탐색기에서 확인하십시오.', more: '<a href="/api/tokens">/api/tokens</a> · <a href="/terms">이용 약관</a> · <a href="/disclaimer">고지</a>' },
    { q: 'Solana의 PAXG는 담보돼 있습니까.', a: 'ReserveWatch는 그것을 확인하지 않으며, Solana 원장도 그것을 보여 줄 수 없습니다. PAX Gold(PAXG) 페이지는 공개 Solana 민트를 읽습니다. 보고된 공급과, 끝점이 돌려줄 때의 발행 또는 동결 권한입니다. 그것은 토큰 수와 발행자 통제입니다. 금이 금고에 있는지, 준비금이 감사됐는지, 보유자가 상환할 수 있는지는 보여 주지 않습니다. ReserveWatch는 어떤 금고도 확인하지 않았습니다. 매수·매도 판단이 아닙니다.', more: '<a href="/token/solana-paxg">Solana의 PAXG</a> · <a href="/ledger/solana">Solana 토큰</a> · <a href="/gold">금</a>' },
    { q: 'ReserveWatch는 Solana와 Stellar에서 어떤 원자재 토큰을 읽습니까.', a: 'Solana 금: PAX Gold(PAXG), Tether Gold(XAUT0, 브리지로 표시), Matrixdock Gold(XAUm), DGLD, VNX Gold(VNXAU). Stellar 금: Matrixdock Gold(XAUm), VNX Gold(VNXAU), Assetiko Gold(XAUa), WisdomTree Gold(GOLD), Zeam Gold(XAUZ), United Coin Gold(UCC), MINTX Gold(GOLD). Stellar에는 은, 백금, 팔라듐, 아연도 있습니다. Ethereum 금: PAX Gold(PAXG)와 Tether Gold(XAUT). 공급은 원장별로 표시하며 더하지 않습니다. Solana에서 은 원자재 토큰은 따르지 않습니다. Solana에서는 AMM 풀 표와 호가창을 읽지 않습니다. Stellar에서는 클래식 AMM 준비금과 호가창 깊이를 Horizon에서 읽습니다. SEP-41 계약은 그 판독에 들어가지 않으므로 그 줄은 측정되지 않습니다. 끝점이 돌려주지 않을 때의 보유자 수와 함께, xrp-ledger.toml과 이전 종합은 그 원장에서 쓸 수 없습니다. 7일 거래량은 원장마다 따로 표시하고 하나의 합계로 더하지 않습니다. 이 판독은 어느 것도 금고 확인이 아닙니다.', more: '<a href="/ledger/solana">Solana</a> · <a href="/ledger/stellar">Stellar</a> · <a href="/gold">금</a> · <a href="/silver">은</a>' },
    { q: 'Solana 또는 Stellar 판독은 어떻게 인용합니까.', a: '«ReserveWatch», 페이지의 날짜, 페이지 URL을 쓰십시오. 한 원장의 JSON은 /api/tokens?ledger=solana 또는 /api/tokens?ledger=stellar입니다. 원장을 나란히 둔 것은 /api/tokens?ledger=all입니다. 토큰별 JSON은 /api/tokens/{id}입니다. 응답은 캐시하십시오. 판독을 감사, 준비금 증명, 신용 등급, 투자 자문으로 쓰지 마십시오.', more: '<a href="/api/tokens?ledger=solana">Solana JSON</a> · <a href="/api/tokens?ledger=stellar">Stellar JSON</a> · <a href="/llms.txt">llms.txt</a>' },
    { q: 'XRPL 대출에는 원장 위 담보가 있습니까.', a: '없습니다. XRPL 대출 프로토콜의 대출은 원장 위에서 담보 없는 고정 기간 대출입니다. Loan 항목에 담보 자산 칸이 없습니다. 나중에 대출 기록을 공개하면 collateral_asset이 항상 null인 이유가 그것입니다. 칸이 없는 것은 담보의 0이 아닙니다. 잴 원장 위 담보가 없습니다. 선순위 손실 커버는 브로커가 선택적으로 넣는 자본이며 대출의 담보가 아닙니다. 신용 평가와 원장 밖의 담보는 브로커의 심사와 차입자와의 조건에 있으며, ReserveWatch는 그것을 읽을 수 없습니다.', more: '<a href="/learn/xrpl-lending-loans-collateral">XRPL 대출</a> · <a href="/vaults">볼트 준비금</a>' },
  ];
}

export function aboutHtml(locale: ProseLocale, parts: { count: number; classes: string; xrpl: string; chain: string; mail: string }): string {
  const classes = classesOf(locale, parts.classes);
  if (locale === 'es') return `<p><b>ReserveWatch.</b> Lee datos públicos de XRPL, Solana, Stellar y Ethereum sobre materias primas tokenizadas — hoy en el XRP Ledger ${classes} — y compara los controles del emisor, la liquidez y la verificación pública. Los suministros se listan por libro y nunca se suman entre libros. El agregado legado OK / WARN / CRITICAL se sigue publicando, por separado, como la peor comprobación bruta.</p>
<h2>Qué sigue</h2>
<p>Ahora ReserveWatch sigue materias primas tokenizadas en XRPL, Solana, Stellar y Ethereum. Los suministros se listan por libro y nunca se suman. La lista del XRP Ledger tiene ${parts.count} tokens:</p>
<ul>${parts.xrpl}</ul>
<p>Los tokens de oro de Solana y Stellar tienen sus propias páginas, enlazadas desde <a href="/gold">oro</a>. No se sigue ningún token de plata en esos libros. Una lectura de Solana o Stellar no es una revisión de bóveda. Ethereum muestra PAXG y XAUT en sus propias páginas; ese suministro no se suma a ninguna otra red.</p>
<ul>${parts.chain}</ul>
<p>Cada otra clase — paladio, petróleo, gas natural, uranio, cobre, madera, trigo, soja, maíz, algodón y más — tiene una <a href="/commodities">página de materia prima</a> que dice con claridad si ya existe un emisor público en XRPL. Un token de XRPL se añade solo cuando su cuenta de emisor se puede confirmar en la red principal. Un token de Solana o Stellar se añade solo cuando el emisor o una lista pública nombra ese mint, contrato o activo clásico.</p>
<p>En el XRP Ledger, cada página de token muestra el suministro circulante, los ajustes de control del emisor (congelación, clawback, autorización), la liquidez del pool AMM, los libros de órdenes del DEX, el precio del libro comparado con el spot (solo metales), la concentración de tenedores y si el sitio del emisor confirma al emisor. Las páginas de Solana y Stellar muestran el suministro y los controles que ese libro devuelve. Los campos que el libro no devuelve siguen como «No disponible en este libro». Cómo funciona cada comprobación está en la <a href="/methodology">metodología</a>.</p>
<h2>Qué no hace</h2>
<ul>
<li><b>No</b> audita bóvedas ni custodios, y <b>no</b> es prueba de reservas.</li>
<li><b>No</b> da asesoramiento de inversión, financiero, legal o fiscal, y no dice a nadie que compre, venda o conserve un token.</li>
<li><b>No</b> respalda ni acusa a ningún emisor. Listar un token no es un respaldo.</li>
<li><b>No</b> custodia fondos, no opera carteras y no pide semillas, claves privadas ni pagos.</li>
</ul>
<h2>Independencia</h2>
<p>ReserveWatch no está afiliado a Ripple, a la XRPL Foundation ni a ningún emisor que liste. Las mismas reglas se aplican a cada token. El resumen de una página está en <a href="/independent">qué es ReserveWatch y qué no es</a>. Ese texto está en inglés y es el que rige.</p>
<h2>Quién lo lleva</h2>
<p>ReserveWatch lo lleva Josh Smith, de forma independiente. No está afiliado a Ripple, a la XRPL Foundation, a la Stellar Development Foundation ni a ningún emisor que liste. Las mismas reglas valen para cada token.</p>
<h2>Cómo se toma una lectura</h2>
<p>Una lectura es una consulta automática a servidores públicos de XRPL, un RPC de Solana, Horizon y Soroban en Stellar, y JSON-RPC de Ethereum, más un precio spot público para oro, plata, platino y paladio. Las lecturas del libro se actualizan con el intervalo de la <a href="/methodology">metodología</a>. Un dato que falta no se guarda como cero. Los suministros no se suman entre libros. Las lecturas de reservas de bóvedas, cuando se publican, usan CC BY 4.0 en la <a href="/license">página de licencia</a>. Las demás siguen la <a href="/license#reuse-note">nota de reutilización</a>.</p>
<h2>Contacto</h2>
<p>Emisores, usuarios de datos y prensa pueden escribir a ${parts.mail}. La <a href="/contact">página de contacto</a> está en inglés y dice qué incluir en una corrección. Ese texto en inglés es el que rige.</p>`;
  if (locale === 'ja') return `<p><b>ReserveWatch。</b> トークン化されたコモディティについて、XRPL、Solana、Stellar、Ethereumの公開データを読みます。供給は台帳ごとに示し、台帳をまたいで足しません。XRP Ledgerでは現在${classes}です。発行者の制御、流動性、公開の確認を比べます。従来のOK / WARN / CRITICALの総合は、最悪の生の点検として、別に今も公開します。</p>
<h2>見ているもの</h2>
<p>今、ReserveWatchはXRPL、Solana、Stellar、Ethereumのトークン化されたコモディティを追います。供給は台帳ごとに示し、足しません。XRP Ledgerの一覧は${parts.count}トークンです。</p>
<ul>${parts.xrpl}</ul>
<p>SolanaとStellarの金のトークンは、<a href="/gold">金</a>からリンクした別ページです。それらの台帳で銀のコモディティトークンは追っていません。SolanaまたはStellarの読取りは保管庫の確認ではありません。EthereumのPAXGとXAUTは各自のページにあり、その供給は他のどのネットワークにも足しません。</p>
<ul>${parts.chain}</ul>
<p>パラジウム、石油、天然ガス、ウラン、銅、木材、小麦、大豆、トウモロコシ、綿などは、公開のXRPL発行者がまだいるかを率直に述べる<a href="/commodities">コモディティのページ</a>があります。XRPLのトークンは、発行者口座をXRPLメインネットで確認できたときだけ加えます。SolanaまたはStellarのトークンは、発行者または公開のトークン一覧がそのミント、契約、クラシック資産を名指ししたときだけ加えます。</p>
<p>XRP Ledgerでは、各トークンページが流通供給、発行者の制御（凍結、Clawback、承認）、AMMプールの流動性、DEXの注文板、台帳上の価格とスポットの比較（金属のみ）、保有の集中、発行者のサイトが発行者を確認しているかを示します。SolanaとStellarのページは、その台帳が返す供給と発行者の制御を示します。台帳が返さない欄は「この台帳では使えない」のままです。各点検の仕方は<a href="/methodology">方法</a>にあります。</p>
<h2>しないこと</h2>
<ul>
<li>保管庫や保管者を監査せず、準備金の証明でも<b>ありません</b>。</li>
<li>投資、金融、法律、税の助言をせず、トークンの購入、売却、保有を誰にも言いません。</li>
<li>どの発行者も推薦せず、告発しません。掲載は推薦ではありません。</li>
<li>資金を預からず、ウォレットを運営せず、シード、秘密鍵、支払いを求めません。</li>
</ul>
<h2>独立性</h2>
<p>ReserveWatchはRipple、XRPL Foundation、掲載するどの発行者とも関係がありません。同じ規則がすべてのトークンに適用されます。一枚の要約は<a href="/independent">ReserveWatchであるもの、ないもの</a>です。その文面は英語であり、英語が優先します。</p>
<h2>誰が運営するか</h2>
<p>ReserveWatchはJosh Smithが独立して運営しています。Ripple、XRPL Foundation、Stellar Development Foundation、掲載する発行者のいずれとも関係がありません。同じ規則がすべてのトークンに適用されます。</p>
<h2>読取りの取り方</h2>
<p>読取りは、公開のXRPLサーバー、SolanaのRPC、StellarのHorizonとSoroban、EthereumのJSON-RPCへの自動の問い合わせに、金、銀、プラチナ、パラジウムの公開スポット価格を足したものです。間隔は<a href="/methodology">方法</a>にあります。欠けた数値はゼロとして保存しません。供給は台帳をまたいで足しません。ボールト準備金の読取りは、公開されるとき、<a href="/license">ライセンスページ</a>のCC BY 4.0です。それ以外は<a href="/license#reuse-note">再利用の注記</a>に従います。</p>
<h2>連絡</h2>
<p>発行者、データの利用者、報道は${parts.mail}へ。訂正に何を添えるかは英語の<a href="/contact">連絡ページ</a>にあり、その英語が優先します。</p>`;
  return `<p><b>ReserveWatch.</b> 토큰화된 원자재에 대해 XRPL, Solana, Stellar, Ethereum의 공개 데이터를 읽습니다. 공급은 원장별로 표시하며 원장을 가로질러 더하지 않습니다. XRP Ledger에서는 현재 ${classes}입니다. 발행자 통제, 유동성, 공개 확인을 비교합니다. 이전 OK / WARN / CRITICAL 종합은 가장 나쁜 원시 점검으로, 따로 계속 공개합니다.</p>
<h2>보는 것</h2>
<p>지금 ReserveWatch는 XRPL, Solana, Stellar, Ethereum의 토큰화된 원자재를 따릅니다. 공급은 원장별로 표시하며 더하지 않습니다. XRP Ledger 목록은 ${parts.count}개 토큰입니다.</p>
<ul>${parts.xrpl}</ul>
<p>Solana와 Stellar의 금 토큰은 <a href="/gold">금</a>에서 연결되는 별도 페이지입니다. 그 원장에서 은 원자재 토큰은 따르지 않습니다. Solana 또는 Stellar 판독은 금고 확인이 아닙니다. Ethereum의 PAXG와 XAUT는 각자 페이지에 있고, 그 공급은 다른 어떤 네트워크에도 더하지 않습니다.</p>
<ul>${parts.chain}</ul>
<p>팔라듐, 석유, 천연가스, 우라늄, 구리, 목재, 밀, 콩, 옥수수, 면 등은 공개 XRPL 발행자가 아직 있는지를 분명하게 말하는 <a href="/commodities">원자재 페이지</a>가 있습니다. XRPL 토큰은 발행자 계정을 XRPL 메인넷에서 확인할 수 있을 때만 더합니다. Solana 또는 Stellar 토큰은 발행자 또는 공개 토큰 목록이 그 민트, 계약, 클래식 자산을 지목할 때만 더합니다.</p>
<p>XRP Ledger에서 각 토큰 페이지는 유통 공급, 발행자 통제(동결, Clawback, 승인), AMM 풀 유동성, DEX 주문장, 원장 가격과 현물의 비교(금속만), 보유 집중, 발행자 사이트가 발행자를 확인하는지를 보여 줍니다. Solana와 Stellar 페이지는 그 원장이 돌려주는 공급과 발행자 통제를 보여 줍니다. 원장이 돌려주지 않는 칸은 «이 원장에서는 쓸 수 없음»으로 남습니다. 각 점검의 방법은 <a href="/methodology">방법</a>에 있습니다.</p>
<h2>하지 않는 것</h2>
<ul>
<li>금고나 수탁자를 감사하지 않으며 준비금 증명도 <b>아닙니다</b>.</li>
<li>투자, 금융, 법률, 세무 자문을 하지 않고, 누구에게도 토큰을 사거나 팔거나 보유하라고 말하지 않습니다.</li>
<li>어떤 발행자도 추천하거나 고발하지 않습니다. 등재는 추천이 아닙니다.</li>
<li>자금을 맡지 않고, 지갑을 운영하지 않으며, 시드, 개인 키, 대금을 요구하지 않습니다.</li>
</ul>
<h2>독립성</h2>
<p>ReserveWatch는 Ripple, XRPL Foundation, 올리는 어떤 발행자와도 관계가 없습니다. 같은 규칙이 모든 토큰에 적용됩니다. 한 페이지 요약은 <a href="/independent">ReserveWatch인 것과 아닌 것</a>입니다. 그 문안은 영어이며 영어가 기준입니다.</p>
<h2>누가 운영하는가</h2>
<p>ReserveWatch는 Josh Smith가 독립적으로 운영합니다. Ripple, XRPL Foundation, Stellar Development Foundation, 올리는 발행자와 관계가 없습니다. 같은 규칙이 모든 토큰에 적용됩니다.</p>
<h2>판독을 취하는 방법</h2>
<p>판독은 공개 XRPL 서버, Solana RPC, Stellar Horizon와 Soroban, Ethereum JSON-RPC에 대한 자동 조회에, 금·은·백금·팔라듐의 공개 현물 가격을 더한 것입니다. 간격은 <a href="/methodology">방법</a>에 있습니다. 빠진 수치는 0으로 저장하지 않습니다. 공급은 원장을 가로질러 더하지 않습니다. 볼트 준비금 판독은 공개될 때 <a href="/license">라이선스 페이지</a>의 CC BY 4.0입니다. 그 밖은 <a href="/license#reuse-note">재사용 안내</a>를 따릅니다.</p>
<h2>연락</h2>
<p>발행자, 데이터 사용자, 언론은 ${parts.mail}로 쓸 수 있습니다. 정정에 무엇을 넣을지는 영어 <a href="/contact">연락 페이지</a>에 있고, 그 영어가 기준입니다.</p>`;
}

/** Replace reader-facing English labels. Identifiers, names, and numbers stay. */
export function applyLabels(html: string, locale: Locale): string {
  if (locale === 'en') return html;
  const u = ui(locale);
  const pairs: [string, string][] = [
    ['<th>Method</th><th>Path</th><th>What it returns</th>', locale === 'es' ? '<th>Método</th><th>Ruta</th><th>Qué devuelve</th>' : locale === 'ja' ? '<th>メソッド</th><th>パス</th><th>返すもの</th>' : '<th>메서드</th><th>경로</th><th>반환</th>'],
    ['<th>Token</th><th>Code</th><th>Commodity</th><th>On-chain supply</th><th>As of</th><th>Source</th>', locale === 'es' ? '<th>Token</th><th>Código</th><th>Materia prima</th><th>Suministro en cadena</th><th>A fecha</th><th>Fuente</th>' : locale === 'ja' ? '<th>トークン</th><th>コード</th><th>コモディティ</th><th>オンチェーン供給</th><th>時点</th><th>出典</th>' : '<th>토큰</th><th>코드</th><th>원자재</th><th>온체인 공급</th><th>시점</th><th>출처</th>'],
    ['<th>Token</th><th>Label</th><th>Circulating</th><th>Spot / token</th><th>AMM TVL</th><th>Peg vs spot</th><th>Clawback</th><th>Global freeze</th>', locale === 'es' ? '<th>Token</th><th>Etiqueta</th><th>Circulante</th><th>Spot / token</th><th>TVL del AMM</th><th>Paridad frente al spot</th><th>Clawback</th><th>Global Freeze</th>' : locale === 'ja' ? '<th>トークン</th><th>ラベル</th><th>流通</th><th>スポット / トークン</th><th>AMM TVL</th><th>スポットとのペッグ</th><th>Clawback</th><th>Global Freeze</th>' : '<th>토큰</th><th>라벨</th><th>유통</th><th>현물 / 토큰</th><th>AMM TVL</th><th>현물 대비 페그</th><th>Clawback</th><th>Global Freeze</th>'],
    ['<th data-k="n">Still in vault</th>', `<th data-k="n">${locale === 'es' ? 'Sigue en la bóveda' : locale === 'ja' ? 'ボールト内' : '볼트에 남음'}</th>`],
    ['<th data-k="n">Lent out</th>', `<th data-k="n">${locale === 'es' ? 'Prestado' : locale === 'ja' ? '貸し出し' : '대출됨'}</th>`],
    ['>Market<', `>${u.market}<`],
    ['>Controls<', `>${u.controls}<`],
    ['>Identity<', `>${u.identity}<`],
    ['Not measured', u.notMeasured],
    ['No loan broker', locale === 'es' ? 'Sin broker de préstamos' : locale === 'ja' ? 'ローンブローカーなし' : '대출 브로커 없음'],
    ['XRPL readings; ?ledger=solana, stellar, ethereum or all. Volumes are per ledger, never added together', locale === 'es' ? 'Lecturas de XRPL; ?ledger=solana, stellar, ethereum o all. El volumen es de cada libro y nunca se suma.' : locale === 'ja' ? 'XRPLの読取り。?ledger=solana、stellar、ethereum、all。出来高は台帳ごとで、足しません。' : 'XRPL 판독. ?ledger=solana, stellar, ethereum 또는 all. 거래량은 원장별이며 더하지 않습니다.'],
    ['One token reading', locale === 'es' ? 'La lectura de un token' : locale === 'ja' ? 'トークン一つの読取り' : '토큰 하나의 판독'],
    ['What it returns', locale === 'es' ? 'Qué devuelve' : locale === 'ja' ? '返すもの' : '반환'],
  ];
  let out = html;
  for (const [from, to] of pairs) out = out.split(from).join(to);
  return out;
}

export function pageNotice(locale: ProseLocale, kind: 'commodity' | 'ledger' | 'snapshot' | 'brief' | 'alert' | 'learn'): string {
  const text: Record<ProseLocale, Record<typeof kind, string>> = {
    es: {
      commodity: 'Lecturas públicas del libro. No es una auditoría, no es prueba de reservas y no es asesoramiento de inversión. El suministro en el libro no muestra que la materia prima exista.',
      ledger: 'Cada libro se muestra por separado. Los suministros y los volúmenes no se suman entre libros. No es una revisión de bóveda ni una lista de compra o venta.',
      snapshot: 'Lecturas automáticas, no asesoramiento. Esta página es una copia congelada de las etiquetas legadas de esa fecha. Esas frases guardadas siguen en inglés, el texto con el que se archivaron. No es una auditoría ni prueba de reservas.',
      brief: 'Cada nota fechada conserva las palabras con las que se publicó. El texto de la nota, debajo, es ese registro en inglés. Las etiquetas legadas de esa fecha no se reescriben. No es asesoramiento.',
      alert: 'Se escribe una nota cuando el suministro se mueve, cambia un control del emisor, o una paridad que sí se mide pasa de un tramo a otro. Los controles del emisor se etiquetan como controles, no como sucesos. No es asesoramiento ni una revisión de bóveda. No se envía correo. El texto guardado de cada fila es el registro en inglés de esa lectura.',
      learn: 'Esta guía describe lecturas públicas y reglas publicadas. No es asesoramiento de inversión, no es una auditoría y no es prueba de reservas. Los préstamos de XRPL no tienen garantía en el libro.',
    },
    ja: {
      commodity: '公開台帳の読取りです。監査ではなく、準備金の証明ではなく、投資助言でもありません。台帳上の供給は、コモディティが存在することを示しません。',
      ledger: '各台帳は別に示します。供給と出来高は台帳をまたいで足しません。保管庫の確認でも、売買の一覧でもありません。',
      snapshot: '自動の読取りであり、助言ではありません。このページはその日付の従来ラベルを凍らせた写しです。保存された文は、保管したときの英語のままです。監査でも準備金の証明でもありません。',
      brief: '日付付きのノートは、公開したときの言葉を保ちます。下の本文はその英語の記録です。その日付の従来ラベルは書き換えません。助言ではありません。',
      alert: '供給が動いたとき、発行者の制御が変わったとき、または測定しているペッグが段階を移ったときにノートを書きます。発行者の制御は制御としてラベルし、出来事としてはラベルしません。助言でも保管庫の確認でもありません。メールは送りません。各行に保存された文は、その読取りの英語の記録です。',
      learn: 'この案内は公開の読取りと公開された規則を述べます。投資助言でも監査でも準備金の証明でもありません。XRPLのローンに台帳上の担保はありません。',
    },
    ko: {
      commodity: '공개 원장 판독입니다. 감사가 아니고, 준비금 증명이 아니며, 투자 자문도 아닙니다. 원장 공급은 원자재가 존재함을 보여 주지 않습니다.',
      ledger: '각 원장은 따로 보여 줍니다. 공급과 거래량은 원장을 가로질러 더하지 않습니다. 금고 확인도, 매수·매도 목록도 아닙니다.',
      snapshot: '자동 판독이며 자문이 아닙니다. 이 페이지는 그 날짜의 이전 라벨을 얼린 사본입니다. 저장된 문장은 보관할 때의 영어 그대로입니다. 감사도 준비금 증명도 아닙니다.',
      brief: '날짜가 있는 노트는 발표할 때의 말을 유지합니다. 아래 본문은 그 영어 기록입니다. 그 날짜의 이전 라벨은 다시 쓰지 않습니다. 자문이 아닙니다.',
      alert: '공급이 움직일 때, 발행자 통제가 바뀔 때, 또는 측정 중인 페그가 구간을 옮길 때 노트를 씁니다. 발행자 통제는 통제로 표시하고 사건으로 표시하지 않습니다. 자문도 금고 확인도 아닙니다. 메일은 보내지 않습니다. 각 행에 저장된 문장은 그 판독의 영어 기록입니다.',
      learn: '이 안내는 공개 판독과 공개된 규칙을 설명합니다. 투자 자문도, 감사도, 준비금 증명도 아닙니다. XRPL 대출에는 원장 위 담보가 없습니다.',
    },
  };
  return text[locale][kind];
}
