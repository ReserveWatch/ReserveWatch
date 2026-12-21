// Display copy for the comparison cards. Does not change presentation.ts labels,
// check severities, or TokenReport.status. The API still returns the full
// presentation object. These strings are only the scannable face of a card.
// Critical and caution sentences are rendered in an alert banner that callers
// must place outside any <details> element.

import type { TokenReport } from './monitor.js';
import { commodityMeta } from './config/tokens.js';
import { cardEvidenceHtml, lockingLine } from './evidence.js';
import { activityPlain } from './volume.js';
import type { Locale } from './i18n/locales.js';
import { localizedHref } from './i18n/locales.js';
import { fill, formatPct, formatUsd, legacyStatusWord, ui } from './i18n/ui.js';
import {
  itemsOf, presentFromReport, DEFAULT_THRESHOLDS,
  type PresentItem, type PresentTone, type Thresholds,
} from './presentation.js';

export interface CardNav { href: string; name: string }

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const usd0 = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const signed = (n: number) => `${n > 0 ? '+' : ''}${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
/** A 0–100 number safe to put in a CSS width. */
const pctWidth = (n: number) => {
  if (!Number.isFinite(n)) return '0';
  const c = Math.max(0, Math.min(100, n));
  return String(Math.round(c * 10) / 10);
};

export interface FaceFacts {
  liquidityUsd: number;
  hasPool: boolean;
  deviationPct: number | null;
  pegReliable: boolean;
  topHolderPct: number | null;
  quoteAssets: string[];
  lowLiqUsd: number;
  pegCritPct: number;
  /** Stellar AMM reserves and order-book depth, or Not measured. Absent on other ledgers. */
  stellarDepthLine?: string;
}

export function faceFacts(t: TokenReport, thresholds: Thresholds = DEFAULT_THRESHOLDS): FaceFacts {
  const top = t.holders.topHolders.find(h => h.label !== 'AMM pool');
  const quoteAssets = (t.liquidity?.quoteAssets?.length
    ? t.liquidity.quoteAssets
    : t.pools.filter(p => p.exists && (p.tvlUsd ?? 0) > 0).map(p => p.counterAsset ?? '')).filter(q => q.length > 0);
  return {
    liquidityUsd: t.liquidity?.totalUsd ?? t.pools.reduce((s, p) => s + (p.tvlUsd ?? 0), 0),
    hasPool: t.pools.some(p => p.exists),
    deviationPct: t.peg.deviationPct,
    pegReliable: t.peg.reliable,
    topHolderPct: top ? top.pct : null,
    quoteAssets,
    lowLiqUsd: thresholds.lowLiqUsd,
    pegCritPct: thresholds.pegCritPct,
  };
}

const TONE_WORD: Record<PresentTone, string> = {
  measured: 'Measured', feature: 'Feature', gap: 'Gap', warn: 'Caution', critical: 'Critical',
};

function visibleLabelLocale(item: PresentItem, facts: FaceFacts, locale: Locale): string {
  const u = ui(locale);
  const amount = formatUsd(facts.liquidityUsd, locale, 0);
  const dev = facts.deviationPct;
  const pct = dev == null ? '' : formatPct(dev, locale, 2);
  const holder = facts.topHolderPct == null ? '' : formatPct(facts.topHolderPct, locale, 1).replace(/^\+/, '');
  switch (item.code) {
    case 'liquidity-measured': return fill(u.chipPool, { amount });
    case 'liquidity-thin': return fill(u.chipThinPool, { amount });
    case 'liquidity-none': return u.chipNoPool;
    case 'peg-near': return dev != null ? `${u.chipNearSpot} ${pct}` : u.chipNearSpot;
    case 'peg-warn': return dev != null ? `${u.chipOffSpot} ${pct}` : u.chipOffSpot;
    case 'peg-critical': return dev != null ? `${u.chipLargeGap} ${pct}` : u.chipLargeGap;
    case 'peg-not-measurable': return u.chipPegNotMeasurable;
    case 'peg-no-price': return u.chipNoLedgerPrice;
    case 'price-not-measured': return u.chipNoSpot;
    case 'clawback': return u.chipClawback;
    case 'require-auth': return u.chipRestricted;
    case 'concentration': return facts.topHolderPct != null ? fill(u.chipConcentrated, { pct: holder }) : u.chipConcentratedHolding;
    case 'can-freeze': return u.chipCanFreeze;
    case 'nofreeze': return u.chipNoFreeze;
    case 'frozen-dust': return u.chipFrozenDust;
    case 'global-freeze': return u.chipGlobalFreeze;
    case 'discontinued': return u.chipDiscontinued;
    case 'represented': return u.chipRepresented;
    case 'no-supply': return u.chipNoSupply;
    case 'identity-confirmed': return u.chipIdentityOk;
    case 'identity-conflict': return u.chipIdentityConflict;
    case 'identity-unconfirmed': return u.chipIdentityUnconfirmed;
    case 'identity-no-domain': return u.chipNoDomain;
    case 'issuer-missing': return u.chipIssuerMissing;
    default: return item.code.startsWith('chain-') ? item.label : u.detailGeneric;
  }
}

function detailLocale(item: PresentItem, facts: FaceFacts, locale: Locale): string {
  const u = ui(locale);
  const amount = formatUsd(facts.liquidityUsd, locale, 0);
  const gate = formatUsd(facts.lowLiqUsd, locale, 0);
  const holder = facts.topHolderPct == null ? '' : formatPct(facts.topHolderPct, locale, 1).replace(/^\+/, '');
  const half = String(facts.pegCritPct || 10);
  switch (item.code) {
    case 'liquidity-none': return u.detailLiquidityNone;
    case 'liquidity-thin': return fill(u.detailLiquidityThin, { amount, gate });
    case 'liquidity-measured': return fill(u.detailLiquidityMeasured, { gate });
    case 'price-not-measured': return u.detailPriceNotMeasured;
    case 'peg-critical': return fill(u.detailPegCritical, { half });
    case 'peg-warn': return fill(u.detailPegWarn, { half });
    case 'peg-near': return u.detailPegNear;
    case 'peg-not-measurable': return u.detailPegNotMeasurable;
    case 'peg-no-price': return u.detailPegNoPrice;
    case 'clawback': return u.detailClawback;
    case 'require-auth': return u.detailRequireAuth;
    case 'concentration': return fill(u.detailConcentration, { pct: holder });
    case 'can-freeze': return u.detailCanFreeze;
    case 'global-freeze': return u.detailGlobalFreeze;
    case 'discontinued': return u.detailDiscontinued;
    case 'represented': return u.detailRepresented;
    case 'no-supply': return u.detailNoSupply;
    case 'nofreeze': return u.detailNoFreeze;
    case 'frozen-dust':
    case 'frozen-unknown':
    case 'frozen-majority':
    case 'frozen-supply': return u.detailFrozen;
    case 'transfer-fee': return u.detailTransferFee;
    case 'identity-confirmed': return u.detailIdentityOk;
    case 'identity-conflict': return u.detailIdentityConflict;
    case 'identity-unconfirmed': return u.detailIdentityUnconfirmed;
    case 'identity-no-domain':
    case 'identity-domain-gap': return u.detailNoDomain;
    case 'issuer-missing': return u.detailIssuerMissing;
    default: return item.code.startsWith('chain-') ? item.detail : u.detailGeneric;
  }
}

/** Short face text. The full item.label stays in the API and in the title tooltip. */
export function visibleLabel(item: PresentItem, facts: FaceFacts, locale: Locale = 'en'): string {
  if (locale !== 'en') return visibleLabelLocale(item, facts, locale);
  const dev = facts.deviationPct;
  switch (item.code) {
    case 'liquidity-measured': return `${usd0(facts.liquidityUsd)} pool`;
    case 'liquidity-thin': return `Thin pool ${usd0(facts.liquidityUsd)}`;
    case 'liquidity-none': return 'No pool';
    case 'peg-near': return dev != null ? `Near spot ${signed(dev)}` : 'Near spot';
    case 'peg-warn': return dev != null ? `Off spot ${signed(dev)}` : 'Off spot';
    case 'peg-critical': return dev != null ? `Large peg gap ${signed(dev)}` : 'Large peg gap';
    case 'peg-not-measurable': return 'Peg not measurable';
    case 'peg-no-price': return 'No on-ledger price';
    case 'price-not-measured': return 'No spot reference';
    case 'clawback': return 'Clawback';
    case 'require-auth': return 'Restricted access';
    case 'concentration': return facts.topHolderPct != null
      ? `Concentrated ${facts.topHolderPct.toLocaleString('en-US', { maximumFractionDigits: 1 })}%` : 'Concentrated holding';
    case 'can-freeze': return 'Can freeze';
    case 'nofreeze': return 'NoFreeze set';
    case 'frozen-dust': return 'Frozen lines, ~0%';
    case 'global-freeze': return 'Global Freeze';
    case 'discontinued': return 'Discontinued';
    case 'represented': return 'Represented asset';
    case 'no-supply': return 'No circulating supply';
    case 'identity-confirmed': return 'Identity confirmed';
    case 'identity-conflict': return 'Records conflict';
    case 'identity-unconfirmed': return 'Link not confirmed';
    case 'identity-no-domain': return 'No domain claim';
    case 'issuer-missing': return 'Issuer not found';
    default: return item.label;
  }
}

function nominalNote(quotes: string[], locale: Locale = 'en'): string {
  const stables = quotes.filter(q => q === 'RLUSD' || q === 'USDV');
  if (!stables.length) return '';
  if (locale === 'en') return ` · ${stables.join(' and ')} at a nominal $1`;
  const u = ui(locale);
  const names = stables.join(` ${u.andWord} `);
  return ` · ${fill(u.nominalStables, { names })}`;
}

export function marketHeadline(items: PresentItem[], facts: FaceFacts, locale: Locale = 'en'): string {
  return items.map(i => visibleLabel(i, facts, locale)).join(' · ') + nominalNote(facts.quoteAssets, locale);
}

function chip(item: PresentItem, facts: FaceFacts, locale: Locale = 'en'): string {
  const face = visibleLabel(item, facts, locale);
  const tone = locale === 'en' ? TONE_WORD[item.tone] : ui(locale)[item.tone === 'measured' ? 'toneMeasured' : item.tone === 'feature' ? 'toneFeature' : item.tone === 'gap' ? 'toneGap' : item.tone === 'warn' ? 'toneCaution' : 'toneCritical'];
  const title = locale === 'en' ? item.detail : detailLocale(item, facts, locale);
  return `<span class="chip tone-${item.tone}" title="${esc(title)}" aria-label="${esc(tone)}: ${esc(face)}">${esc(face)}</span>`;
}

function liquidityMeter(facts: FaceFacts, voice: 'pool' | 'quote', locale: Locale = 'en'): string {
  if (voice === 'pool' && !facts.hasPool) return '';
  if (voice === 'quote' && !(facts.liquidityUsd > 0)) return '';
  const width = pctWidth((facts.liquidityUsd / (facts.lowLiqUsd || 1)) * 100);
  const caption = locale === 'en'
    ? (voice === 'pool'
      ? `${usd0(facts.liquidityUsd)} pool. The bar fills at the ${usd0(facts.lowLiqUsd)} depth gate used before a peg is graded.`
      : `${usd0(facts.liquidityUsd)} quoted liquidity. The bar fills at the ${usd0(facts.lowLiqUsd)} gate used before a price is graded. This is not an AMM pool.`)
    : fill(voice === 'pool' ? ui(locale).meterPool : ui(locale).meterQuote, { amount: formatUsd(facts.liquidityUsd, locale, 0), gate: formatUsd(facts.lowLiqUsd, locale, 0) });
  return `<div class="meter" role="img" aria-label="${esc(caption)}"><span style="width:${width}%"></span></div><p class="meter-cap">${esc(caption)}</p>`;
}

function pegMeter(facts: FaceFacts, voice: 'pool' | 'quote', locale: Locale = 'en'): string {
  if (!facts.pegReliable || facts.deviationPct == null) return '';
  const half = facts.pegCritPct || 10;
  const left = pctWidth(((facts.deviationPct + half) / (half * 2)) * 100);
  const caption = locale === 'en'
    ? (voice === 'pool'
      ? `Reliable peg ${signed(facts.deviationPct)} versus spot. The scale is ±${half} percentage points. Inside 3 points is near spot. Not a safety rating.`
      : `Quoted price ${signed(facts.deviationPct)} versus spot, from a market deep enough to grade. The scale is ±${half} percentage points. Inside 3 points is near spot. A trading price only. Not a safety rating.`)
    : fill(voice === 'pool' ? ui(locale).meterPegPool : ui(locale).meterPegQuote, { dev: formatPct(facts.deviationPct, locale, 2), half: String(half) });
  return `<div class="peg" role="img" aria-label="${esc(caption)}"><div class="peg-track"><span class="peg-mark" style="left:${left}%"></span></div></div><p class="meter-cap">${esc(caption)}</p>`;
}

function concentrationMeter(items: PresentItem[], facts: FaceFacts, locale: Locale = 'en'): string {
  if (facts.topHolderPct == null || !items.some(i => i.code === 'concentration')) return '';
  const width = pctWidth(facts.topHolderPct);
  const caption = locale === 'en'
    ? `Largest holder is ${facts.topHolderPct.toLocaleString('en-US', { maximumFractionDigits: 1 })}% of non-treasury supply.`
    : fill(ui(locale).largestHolder, { pct: formatPct(facts.topHolderPct, locale, 1).replace(/^\+/, '') });
  return `<div class="meter conc" role="img" aria-label="${esc(caption)}"><span style="width:${width}%"></span></div><p class="meter-cap">${esc(caption)}</p>`;
}

function banner(items: PresentItem[], facts: FaceFacts, locale: Locale = 'en'): string {
  const hot = items.filter(i => i.tone === 'critical' || i.tone === 'warn');
  if (!hot.length) return '';
  const crit = hot.some(i => i.tone === 'critical');
  const word = (tone: PresentTone) => locale === 'en' ? (tone === 'critical' ? 'Critical' : 'Caution') : (tone === 'critical' ? ui(locale).toneCritical : ui(locale).toneCaution);
  return `<div class="alert-banner${crit ? '' : ' caution'}" role="note">${hot.map(i => `<p><span class="banner-k">${esc(word(i.tone))}</span> ${esc(locale === 'en' ? i.detail : detailLocale(i, facts, locale))}</p>`).join('')}</div>`;
}

function volumeHtml(t: TokenReport, locale: Locale = 'en'): string {
  if (!t.activity) return '';
  return `<p class="volume">${esc(activityPlain(t.activity, locale))}</p>`;
}

function marketFiguresLocale(items: PresentItem[], facts: FaceFacts, locale: Locale): string {
  const u = ui(locale);
  if (items.some(i => i.code === 'not-read')) return u.figNotRead;
  const via = facts.quoteAssets.length ? fill(u.figVia, { quotes: facts.quoteAssets.join(' + ') }) : '';
  const liq = facts.stellarDepthLine
    ? facts.stellarDepthLine
    : facts.hasPool ? fill(u.figTvl, { amount: formatUsd(facts.liquidityUsd, locale, 0), via }) : u.figNoPool;
  const stables = facts.quoteAssets.filter(q => q === 'RLUSD' || q === 'USDV');
  const join = locale === 'ja' ? 'と' : locale === 'ko' ? ', ' : ' y ';
  const caveat = stables.length ? ' ' + fill(u.figNominal, { names: stables.join(join) }) : '';
  let peg: string;
  if (items.some(i => i.code === 'price-not-measured')) peg = u.figNoSpot;
  else if (facts.pegReliable && facts.deviationPct != null) peg = fill(u.figPegOk, { pct: formatPct(facts.deviationPct, locale, 2) });
  else if (facts.deviationPct != null) peg = fill(u.figPegRaw, { pct: formatPct(facts.deviationPct, locale, 2) });
  else if (!facts.hasPool) peg = u.figNoPrice;
  else peg = fill(u.figUnderGate, { gate: formatUsd(facts.lowLiqUsd, locale, 0) });
  return `${liq}${caveat} ${peg}`;
}

function readings(items: PresentItem[], facts: FaceFacts, figures: string, locale: Locale = 'en'): string {
  const shown = locale === 'en' ? figures : marketFiguresLocale(items, facts, locale);
  const body = items.map(i => `<p><b>${esc(visibleLabel(i, facts, locale))}.</b> ${esc(locale === 'en' ? i.detail : detailLocale(i, facts, locale))}</p>`).join('') + `<p>${esc(shown)}</p>`;
  const summary = locale === 'en' ? 'Readings' : ui(locale).readings;
  return `<details class="fold"><summary>${esc(summary)}</summary><div class="fold-body">${body}</div></details>`;
}

function legacyMark(view: { legacyOverall: string | null; legacyNote: string }, locale: Locale = 'en'): string {
  if (view.legacyOverall == null) {
    const text = locale === 'en' ? 'Legacy overall not available on this ledger' : ui(locale).legacyMissing;
    return `<span class="legacy-mark" title="${esc(view.legacyNote)}">${esc(text)}</span>`;
  }
  const status = legacyStatusWord(view.legacyOverall, locale);
  const text = locale === 'en' ? `Legacy ${status}` : fill(ui(locale).legacyMark, { status });
  return `<span class="legacy-mark legacy-${view.legacyOverall}" title="${esc(view.legacyNote)}">${esc(text)}</span>`;
}

export interface CardShell {
  tokenHref: string;
  name: string;
  pill?: string;
  /** Shown on the combined ledger board so each card names its ledger. */
  ledgerBadge?: string;
  project: string;
  subHref: string;
  subName: string;
  supplyPrimary: string;
  supplyUnit: string;
  /** Lower-cased by the search box. Include name, code, metal, and ledger. */
  search: string;
  presentation: ReturnType<typeof presentFromReport>;
  facts: FaceFacts;
  volumeHtml?: string;
  /** Compact attestation and proof-of-reserves chips. */
  evidenceHtml?: string;
  /** Factual XLS-85 line under the controls chips. */
  controlsNote?: string;
  /** `pool` is the XRPL AMM caption. `quote` is a public price with no AMM table. */
  meterVoice?: 'pool' | 'quote';
  /** English keeps the existing sentences. Other locales use the UI dictionary. */
  locale?: Locale;
}

function meters(facts: FaceFacts, voice: 'pool' | 'quote', locale: Locale = 'en'): string {
  return liquidityMeter(facts, voice, locale) + pegMeter(facts, voice, locale);
}

/** Shared card body. The alert banner is before any details element. */
export function renderCardShell(card: CardShell): string {
  const view = card.presentation;
  const facts = card.facts;
  const voice = card.meterVoice ?? 'pool';
  const locale = card.locale ?? 'en';
  const u = locale === 'en' ? null : ui(locale);
  const items = itemsOf(view);
  const edge = items.some(i => i.tone === 'critical') ? ' edge-critical' : items.some(i => i.tone === 'warn') ? ' edge-warn' : '';
  const badge = card.ledgerBadge ? `<span class="pill ledger-badge">${esc(card.ledgerBadge)}</span>` : '';
  const pillText = !card.pill ? '' : locale === 'en' ? card.pill : card.pill === 'Unverified listing' ? u!.pillUnverified : card.pill === 'Issuer link unconfirmed' ? u!.pillUnconfirmed : card.pill;
  const pill = pillText ? `<span class="pill">${esc(pillText)}</span>` : '';
  const controls = view.categories.controls.items;
  const identity = view.categories.identity.items;
  const none = u ? u.noneRead : 'None read';
  return `<article class="token-card${edge}" data-name="${esc(card.search)}">
<header class="card-top"><div><h2><a href="${esc(card.tokenHref)}">${esc(card.name)}</a>${badge}${pill}</h2><p class="card-sub">${esc(card.project)} · <a href="${esc(card.subHref)}">${esc(card.subName)}</a></p></div><p class="supply"><b>${esc(card.supplyPrimary)}</b><span>${esc(card.supplyUnit)}</span></p></header>
${card.evidenceHtml ?? ''}
${banner(items, facts, locale)}
<div class="groups">
<section class="group"><h3>${esc(u ? u.market : 'Market')}</h3><p class="readout">${esc(marketHeadline(view.categories.market.items, facts, locale))}</p>${card.volumeHtml ?? ''}${meters(facts, voice, locale)}</section>
<section class="group"><h3>${esc(u ? u.controls : 'Controls')}</h3><div class="facts">${controls.map(i => chip(i, facts, locale)).join('') || `<span class="muted">${esc(none)}</span>`}</div>${concentrationMeter(controls, facts, locale)}${card.controlsNote ?? ''}</section>
<section class="group"><h3>${esc(u ? u.identity : 'Identity')}</h3><div class="facts">${identity.map(i => chip(i, facts, locale)).join('') || `<span class="muted">${esc(none)}</span>`}</div></section>
</div>
<footer class="card-foot">${legacyMark(view, locale)}${readings(items, facts, view.marketFigures, locale)}</footer>
</article>`;
}

/** Token page lead: banner, then the three groups. Explanations sit in details; the banner does not. */
export function renderLeadShell(card: Pick<CardShell, 'presentation' | 'facts' | 'volumeHtml' | 'meterVoice' | 'controlsNote' | 'locale'>): string {
  const view = card.presentation;
  const facts = card.facts;
  const voice = card.meterVoice ?? 'pool';
  const locale = card.locale ?? 'en';
  const items = itemsOf(view);
  const block = (title: string, inner: string, groupItems: PresentItem[]) => `<section class="panel"><h2>${title}</h2>${inner}<details class="fold"><summary>${locale === 'en' ? 'Explanation' : esc(ui(locale).readings)}</summary><div class="fold-body">${groupItems.map(i => `<p><b>${esc(visibleLabel(i, facts, locale))}.</b> ${esc(locale === 'en' ? i.detail : detailLocale(i, facts, locale))}</p>`).join('') || '<p>Nothing classified.</p>'}</div></details></section>`;
  return `${banner(items, facts, locale)}<div class="panels">
${block(locale === 'en' ? 'Market' : ui(locale).market, `<p class="readout">${esc(marketHeadline(view.categories.market.items, facts, locale))}</p>${card.volumeHtml ?? ''}${meters(facts, voice, locale)}`, view.categories.market.items)}
${block(locale === 'en' ? 'Controls' : ui(locale).controls, `<div class="facts">${view.categories.controls.items.map(i => chip(i, facts, locale)).join('')}</div>${concentrationMeter(view.categories.controls.items, facts, locale)}${card.controlsNote ?? ''}`, view.categories.controls.items)}
${block(locale === 'en' ? 'Identity' : ui(locale).identity, `<div class="facts">${view.categories.identity.items.map(i => chip(i, facts, locale)).join('')}</div>`, view.categories.identity.items)}
</div><p class="meter-cap">${esc(locale === 'en' ? view.marketFigures : marketFiguresLocale(items, facts, locale))}</p>`;
}

function cardName(name: string, locale: Locale): string {
  if (locale === 'en') return name;
  if (name.includes('Unverified "GOLD"')) return ui(locale).unverifiedGoldName;
  return name;
}

function cardProject(project: string, locale: Locale): string {
  if (locale === 'en') return project;
  const u = ui(locale);
  if (project.startsWith('Unverified issuer')) return u.projectUnverifiedMeld;
  if (project.endsWith('— represented asset')) return project.replace('— represented asset', u.representedSuffix);
  if (project.endsWith('— DISCONTINUED')) return project.replace('— DISCONTINUED', u.discontinuedSuffix);
  return project;
}

/** Homepage and commodity card. The alert banner is before any details element. */
export function renderHomeCard(t: TokenReport, nav: CardNav, thresholds: Thresholds = DEFAULT_THRESHOLDS, ledgerBadge?: string, locale: Locale = 'en'): string {
  const view = presentFromReport(t, thresholds);
  const facts = faceFacts(t, thresholds);
  const metal = commodityMeta(t.metal).name;
  const supply = t.supply.circulating == null ? '—' : (locale === 'en' ? Math.round(t.supply.circulating).toLocaleString('en-US') : new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(t.supply.circulating)));
  return renderCardShell({
    tokenHref: localizedHref(locale, `/token/${t.id}`),
    name: cardName(t.name, locale),
    pill: t.label,
    ledgerBadge,
    project: cardProject(t.project, locale),
    subHref: nav.href,
    subName: locale === 'en' ? nav.name : (nav.name === 'Gold' ? ui(locale).gold : nav.name),
    supplyPrimary: supply,
    supplyUnit: t.displayCode,
    search: `${cardName(t.name, locale)} ${t.displayCode} ${metal} ${cardProject(t.project, locale)} xrpl`,
    presentation: view,
    facts,
    volumeHtml: volumeHtml(t, locale),
    evidenceHtml: cardEvidenceHtml(t.id, undefined, locale),
    controlsNote: lockingLine(t.flags?.allowTrustLineLocking, locale),
    meterVoice: 'pool',
    locale,
  });
}

/** Token page lead: banner, then the three groups. Explanations sit in details; the banner does not. */
export function renderDetailLead(t: TokenReport, thresholds: Thresholds = DEFAULT_THRESHOLDS, locale: Locale = 'en'): string {
  return renderLeadShell({
    presentation: presentFromReport(t, thresholds),
    facts: faceFacts(t, thresholds),
    volumeHtml: volumeHtml(t, locale),
    controlsNote: lockingLine(t.flags?.allowTrustLineLocking, locale),
    meterVoice: 'pool',
    locale,
  });
}
