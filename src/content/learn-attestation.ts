// /learn/attestation-vs-audit-vs-proof-of-reserves
// Primary-sourced explainer. The dated table is built from the attestation
// registry, not from a frozen copy. Clear Money Voice; no grades or advice.

import {
  ATTESTATION_CHECKED,
  ATTESTATION_DISCLAIMER,
  PUBLIC_RECORD_DISCLAIMER,
  presentAttestations,
  type FreshnessView,
} from './attestations.js';
import {
  coverageFact,
  dateOr,
  engagementType,
  firmName,
  livePorLabel,
  reportOrSignDate,
  reserveAsOf,
  sourcePdfSha,
  statedOr,
  tokenMeta,
} from './attestation-fields.js';
import { learnAttestationFaqs, faqBlockHtml } from './token-faqs.js';
import type { LearnGuide } from './learn.js';
import { breadcrumbLd, faqPageLd, SITE_URL } from '../seo.js';

export const LEARN_ATTESTATION_SLUG = 'attestation-vs-audit-vs-proof-of-reserves';
export const LEARN_ATTESTATION_PATH = `/learn/${LEARN_ATTESTATION_SLUG}`;
export const LEARN_ATTESTATION_DATE = '2026-12-01';

export const LEARN_ATTESTATION_TITLE = 'Attestation vs audit vs proof of reserves · ReserveWatch';
export const LEARN_ATTESTATION_H1 = 'Attestation, audit, and proof of reserves';
export const LEARN_ATTESTATION_DESCRIPTION =
  'How an audit, an attestation, and a proof-of-reserves feed differ, with a dated table from ReserveWatch registry rows. Not advice.';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function registryTableHtml(asOf: string, views = presentAttestations(asOf), heads?: string[]): string {
  const rows = views.map((view: FreshnessView) => {
    const meta = tokenMeta(view.tokenId);
    const report = view.officialReportUrl
      ? `<a href="${esc(view.officialReportUrl)}" target="_blank" rel="noopener">Report</a>`
      : 'Not stated on file';
    return `<tr>
<td><a href="/token/${esc(view.tokenId)}">${esc(meta.name)}</a></td>
<td>${esc(meta.ledger)}</td>
<td>${esc(view.issuer)}</td>
<td>${esc(dateOr(reserveAsOf(view)))}</td>
<td>${esc(dateOr(reportOrSignDate(view)))}</td>
<td>${esc(statedOr(firmName(view)))}</td>
<td>${esc(statedOr(engagementType(view)))}</td>
<td>${esc(view.cadenceDays == null ? 'Not stated on file' : String(view.cadenceDays))}</td>
<td>${esc(view.label)}</td>
<td>${esc(livePorLabel(view))}</td>
<td>${esc(coverageFact(view))}</td>
<td>${esc(statedOr(sourcePdfSha(view)))}</td>
<td>${report}</td>
</tr>`;
  }).join('');
  return `<div class="table-wrap"><table>
<tr>${(heads ?? ['Token', 'Ledger', 'Issuer', 'Reserve as-of date', 'Report signed date', 'Independent firm', 'Engagement type', 'Cadence days', 'Freshness', 'Live PoR feed', 'Coverage', 'PDF SHA-256', 'Source']).map(label => `<th>${esc(label)}</th>`).join('')}</tr>
${rows}
</table></div>
<p class="muted">Table as of ${esc(asOf)}. Registry checked ${esc(views[0]?.checkedDate ?? ATTESTATION_CHECKED)}. ${esc(ATTESTATION_DISCLAIMER)} Coverage is per network and is never added across chains. It is "Not measured" when the report gives no count for that network or the supply was not read.</p>`;
}

export function learnAttestationBody(asOf: string, table = registryTableHtml(asOf)): string {
  const faqs = learnAttestationFaqs(asOf);
  return `<p class="notice"><b>Short version:</b> "Audit," "attestation," and "proof of reserves" are not interchangeable. A financial-statement audit gives an opinion on financial statements. An attestation or assurance engagement reports on a specific assertion, such as balances on a named date. "Proof of reserves" is an industry phrase, not one professional standard, and may mean a dated report, agreed-upon procedures, or a live data feed. The table below repeats ReserveWatch's own registry rows as of ${esc(asOf)}. ${esc(ATTESTATION_DISCLAIMER)} This page is education, not investment advice.</p>

<h2>1. What a financial-statement audit is</h2>
<p>Under the International Standards on Auditing (ISA), issued by the International Auditing and Assurance Standards Board (IAASB), and under the AICPA's AU-C auditing standards in the United States, an audit of financial statements is an examination that results in an opinion on whether those statements are fairly presented, in all material respects, in accordance with a stated financial reporting framework. The subject matter is the financial statements as a whole, not a single reserve figure taken alone. ReserveWatch does not perform audits.</p>
<p class="muted">Primary sources: IAASB International Standards on Auditing; AICPA AU-C section 200 (overall objectives of the independent auditor).</p>

<h2>2. What an attestation or assurance engagement is</h2>
<p>An attestation or assurance engagement reports on a specific subject matter or assertion, such as an issuer's statement of reserve assets on a named date. The IAASB standard for such work, other than audits or reviews of historical financial information, is ISAE 3000 (Revised). In the United States, the AICPA attestation standards (AT-C) cover examination, review, and agreed-upon procedures engagements. An examination under those standards provides reasonable assurance. A review provides limited assurance. The firm, the standard, the reserve as-of date, and the report date are separate facts. ReserveWatch records those facts when an issuer publishes them; it does not perform the engagement.</p>
<p class="muted">Primary sources: IAASB, ISAE 3000 (Revised), <em>Assurance Engagements Other than Audits or Reviews of Historical Financial Information</em>; AICPA AT-C attestation standards.</p>

<h2>3. What agreed-upon procedures are</h2>
<p>Agreed-upon procedures (AUP) are a different engagement. Under ISRS 4400 (Revised) and AICPA AT-C section 215, the practitioner performs procedures that the engaging party agrees to, and then reports the factual findings. The report does not give an audit opinion or an assurance conclusion on the subject matter as a whole. Some tokenized-commodity issuers publish AUP reports on metal inventories. When the registry has an engagement-type field, this page shows it; when that field is empty, the page says "Not stated on file" rather than guessing.</p>
<p class="muted">Primary sources: IAASB, ISRS 4400 (Revised), <em>Agreed-Upon Procedures Engagements</em>; AICPA AT-C section 215.</p>

<h2>4. What a physical inspection is</h2>
<p>A physical inspection is a visit to count or inspect metal or other inventory. It may stand alone, or it may be evidence used inside an assurance or AUP engagement. An inspection date is not the same thing as a financial-statement audit opinion, and it is not proof that today's on-chain supply is matched in a vault. ReserveWatch has not carried out any inspection.</p>

<h2>5. What "proof of reserves" is used to mean</h2>
<p>"Proof of reserves" is not a defined term in the ISA, ISAE, ISRS, or AICPA AT-C standards. Issuers and market venues use the phrase for several different publications:</p>
<ul>
<li>A dated independent report (an examination, a review, or agreed-upon procedures) that lists reserve assets as of a named date.</li>
<li>A continuous or frequently updated data feed, sometimes called a live proof-of-reserves feed, published by the issuer or by a named provider.</li>
<li>A cryptographic or Merkle-tree scheme that lets a holder check inclusion in a published liability or asset set. That is a technical method, not a substitute for a professional standard.</li>
</ul>
<p>A live feed, when one exists, is the issuer's (or provider's) publication. It is not a ReserveWatch audit, and it does not by itself mean a financial-statement audit was performed. This site's registry records whether a live feed is on file, the reserve as-of date, and the report date when those fields exist. On-ledger supply is a token count. It is not proof of reserves.</p>

<h2>6. Dated registry table</h2>
<p>The following rows are the same commodity-token records ReserveWatch publishes at <a href="/attestations">/attestations</a> and <a href="/api/attestations">/api/attestations</a>. They are not a score, and they are not a vault inspection.</p>
${table}
<p>Related: <a href="/compare/paxg-vs-xaut">PAXG vs XAUT attestation facts</a> · <a href="/attestations">Attestation freshness</a> · <a href="/learn/commodity-token-redemption">Commodity token redemption</a> · <a href="/reports">Monthly reports</a> · <a href="/disclaimer">Disclaimer</a>.</p>
${faqBlockHtml(faqs)}
<p class="meter-cap">${esc(PUBLIC_RECORD_DISCLAIMER)}</p>`;
}

export const ATTESTATION_EXPLAINER: LearnGuide = {
  slug: LEARN_ATTESTATION_SLUG,
  title: LEARN_ATTESTATION_TITLE,
  h1: LEARN_ATTESTATION_H1,
  crumb: 'Attestation vs audit vs PoR',
  description: LEARN_ATTESTATION_DESCRIPTION,
  blurb: 'How an audit, an attestation, and a proof-of-reserves feed differ, with a dated table from ReserveWatch registry rows.',
  datePublished: LEARN_ATTESTATION_DATE,
  dateModified: LEARN_ATTESTATION_DATE,
  body: c => learnAttestationBody(c.asOf ? String(c.asOf).slice(0, 10) : new Date().toISOString().slice(0, 10), c.liveTable || undefined),
  faq: c => learnAttestationFaqs(c.asOf ? String(c.asOf).slice(0, 10) : new Date().toISOString().slice(0, 10)),
};

export function learnAttestationJsonLd(asOf: string) {
  return [
    breadcrumbLd([
      { name: 'ReserveWatch', path: '/' },
      { name: 'Learn', path: '/learn' },
      { name: 'Attestation vs audit vs PoR', path: LEARN_ATTESTATION_PATH },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: LEARN_ATTESTATION_H1,
      description: LEARN_ATTESTATION_DESCRIPTION,
      datePublished: LEARN_ATTESTATION_DATE,
      dateModified: asOf,
      mainEntityOfPage: SITE_URL + LEARN_ATTESTATION_PATH,
      author: { '@id': SITE_URL + '/#organization' },
      isAccessibleForFree: true,
      inLanguage: 'en',
    },
    faqPageLd(learnAttestationFaqs(asOf)),
  ];
}
