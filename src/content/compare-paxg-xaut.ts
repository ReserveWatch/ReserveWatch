// /compare/paxg-vs-xaut — dated, issuer-neutral comparison generated from the
// attestation registry. No better/worse language, no grades, no advice.

import { ATTESTATION_DISCLAIMER, PUBLIC_RECORD_DISCLAIMER } from './attestations.js';
import {
  dateOr,
  livePorLabel,
  productAttestation,
  statedOr,
  type ProductAttestation,
} from './attestation-fields.js';
import { compareFaqs, faqBlockHtml } from './token-faqs.js';
import { numbersDifferFaq, numbersDifferHtml } from './numbers-differ.js';
import { compareIssuerTermRows, issuerTermsTableHtml } from './issuer-terms.js';
import { breadcrumbLd, faqPageLd, SITE_URL, type SeoMeta } from '../seo.js';

export const COMPARE_PATH = '/compare/paxg-vs-xaut';
export const COMPARE_SLUG = 'paxg-vs-xaut';
export const COMPARE_DATE_PUBLISHED = '2026-12-01';

export const COMPARE_TITLE = 'PAXG vs XAUT attestation facts · ReserveWatch';
export const COMPARE_H1 = 'PAXG vs XAUT: attestation clocks, reserve dates, and live feeds';
export const COMPARE_DESCRIPTION =
  'Dated PAXG and XAUT attestation facts: cadence, reserve and report dates, firms, live PoR, bar lookup, and chains. Not a ranking.';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function chainList(row: ProductAttestation): string {
  return row.tokenLinks
    .map(link => `<a href="/token/${esc(link.id)}">${esc(link.ledger)}</a>`)
    .join(', ') || 'Not measured';
}

function urlCell(href: string | null, label: string): string {
  return href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>` : 'Not stated on file';
}

function rowsFor(asOf: string): ProductAttestation[] {
  return (['PAXG', 'XAUT'] as const)
    .map(product => productAttestation(product, asOf))
    .filter((row): row is ProductAttestation => !!row);
}

export function compareTableHtml(asOf: string, labels: Record<string, string> = {}): string {
  const L = (key: string, fallback: string) => labels[key] ?? fallback;
  const products = rowsFor(asOf);
  if (!products.length) {
    return `<p>As of ${esc(asOf)}, no PAXG or XAUT rows were on file in the attestation registry.</p>`;
  }
  const field = (label: string, value: (row: ProductAttestation) => string) =>
    `<tr><th scope="row">${esc(label)}</th>${products.map(row => `<td>${value(row)}</td>`).join('')}</tr>`;
  const heads = products.map(row => `<th scope="col">${esc(row.displayName)}</th>`).join('');
  return `<div class="table-wrap"><table>
<tr><th>${esc(L('field', 'Field'))}</th>${heads}</tr>
${field(L('issuer', 'Issuer'), row => esc(row.issuer))}
${field(L('cadence', 'Stated cadence'), row => esc(row.cadence))}
${field(L('reserve', 'Reserve as-of date'), row => esc(dateOr(row.reserveDate)))}
${field(L('report', 'Report or letter date'), row => esc(dateOr(row.reportDate)))}
${field(L('firm', 'Independent firm'), row => esc(statedOr(row.firm)))}
${field(L('engagement', 'Engagement type'), row => esc(statedOr(row.engagement)))}
${field(L('freshness', 'Freshness (as of this page)'), row => esc(row.view.label))}
${field(L('por', 'Live proof-of-reserves feed'), row => esc(livePorLabel(row)))}
${field(L('bars', 'Bar or allocation lookup'), row => urlCell(row.barLookupUrl, L('lookup', 'Issuer lookup')))}
${field(L('chains', 'Chains on file'), row => chainList(row))}
${field(L('coverage', "Report coverage of today's supply, per chain"), row => esc(row.coverage))}
${field(L('next', 'Next report expected by'), row => esc(dateOr(row.nextReport)))}
${field(L('sha', 'Source PDF SHA-256'), row => esc(statedOr(row.sourcePdfSha256)))}
${field(L('source', 'Issuer report'), row => urlCell(row.officialReportUrl, L('reportLink', 'Report page')))}
${compareIssuerTermRows(labels)}
</table></div>
${issuerTermsTableHtml('gold')}`;
}

export function compareArticleHtml(asOf: string): string {
  const products = rowsFor(asOf);
  const checked = products[0]?.checkedDate ?? 'the latest registry check';
  const faqs = compareFaqs(asOf);
  return `<p class="notice"><b>Short version:</b> This page puts issuer-published attestation facts for PAXG and XAUT next to each other. Figures come from the same attestation registry that powers <a href="/attestations">/attestations</a> and <a href="/api/attestations">/api/attestations</a>. The page is dated ${esc(asOf)}. It does not rank tokens, and it is not investment advice. ${esc(ATTESTATION_DISCLAIMER)}</p>
<p class="muted">Registry checked ${esc(checked)}. Freshness is computed on ${esc(asOf)}. Reserve date, report signed date, engagement type, firm, PDF SHA-256, and each chain's coverage are read from the attestation registry. Chains are listed separately and are never added together.</p>
${compareTableHtml(asOf)}
<p>Token pages:
${products.flatMap(row => row.tokenLinks.map(link => `<a href="/token/${esc(link.id)}">${esc(link.name)} (${esc(link.ledger)})</a>`)).join(' · ') || 'None on file'}.</p>
<p>See also: <a href="/learn/attestation-vs-audit-vs-proof-of-reserves">Attestation vs audit vs proof of reserves</a> · <a href="/learn/commodity-token-redemption">How commodity token redemption works</a> · <a href="/attestations">Attestation freshness</a> · <a href="/reports">Monthly reports</a>.</p>
${numbersDifferHtml(undefined, asOf)}
${faqBlockHtml([...faqs, numbersDifferFaq(asOf)])}
<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p>`;
}

export function comparePageModel(asOf: string): SeoMeta & { bodyInner: string; h1: string } {
  const faqs = compareFaqs(asOf);
  return {
    title: COMPARE_TITLE,
    description: COMPARE_DESCRIPTION,
    path: COMPARE_PATH,
    ogType: 'article',
    jsonLd: [
      breadcrumbLd([
        { name: 'ReserveWatch', path: '/' },
        { name: 'PAXG vs XAUT', path: COMPARE_PATH },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: COMPARE_H1,
        description: COMPARE_DESCRIPTION,
        datePublished: COMPARE_DATE_PUBLISHED,
        dateModified: asOf,
        mainEntityOfPage: SITE_URL + COMPARE_PATH,
        author: { '@id': SITE_URL + '/#organization' },
        isAccessibleForFree: true,
        inLanguage: 'en',
      },
      faqPageLd([...faqs, numbersDifferFaq(asOf)]),
    ],
    h1: COMPARE_H1,
    bodyInner: compareArticleHtml(asOf),
  };
}

export const COMPARE_BANNED = /\b(better|worse|best|worst|safer|unsafe|safer choice|winner|loser|recommended|outperform|superior|inferior|grade|score|verified seal)\b/i;
