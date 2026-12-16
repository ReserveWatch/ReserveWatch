// Dated, plain-text Q&A for token, compare, learn, and attestations pages.
// Answers are built from the attestation registry so they pick up later field
// splits (reserve date vs report date, Ethereum rows, live-PoR changes).
// FAQPage JSON-LD must stay plain text: no HTML, no new claims.

import { ATTESTATION_DISCLAIMER } from './attestations.js';
import {
  allProductAttestations,
  dateOr,
  endSentence,
  livePorLabel,
  productAttestation,
  statedOr,
  type GoldProduct,
  type ProductAttestation,
} from './attestation-fields.js';
import type { FaqItem } from '../seo.js';

const VAULT_LINE = 'ReserveWatch has not audited any vault. This is not investment advice.';

function chainsPhrase(row: ProductAttestation): string {
  if (!row.chains.length) return 'no tracked chain on file';
  if (row.chains.length === 1) return row.chains[0];
  return `${row.chains.slice(0, -1).join(', ')} and ${row.chains[row.chains.length - 1]}`;
}

export function paxgLivePorFaq(asOf: string): FaqItem {
  const row = productAttestation('PAXG', asOf);
  if (!row) {
    return {
      q: 'Does PAXG have a live proof-of-reserves feed?',
      a: `As of ${asOf}, ReserveWatch has no PAXG row on file. ${VAULT_LINE}`,
    };
  }
  const feed = livePorLabel(row);
  const extra = row.livePorFeed && row.livePorName
    ? ` The registry names that feed as ${row.livePorName}.`
    : '';
  const source = row.officialReportUrl
    ? ` The issuer's published report page on file is ${row.officialReportUrl}.`
    : '';
  return {
    q: 'Does PAXG have a live proof-of-reserves feed?',
    a: `As of ${asOf}, the ReserveWatch attestation registry lists a live proof-of-reserves feed for PAXG as ${feed}.${extra}${source} A live feed, when one exists, is the issuer's publication; it is not a ReserveWatch audit. ${VAULT_LINE}`,
  };
}

export function xautLastAttestedFaq(asOf: string): FaqItem {
  const row = productAttestation('XAUT', asOf);
  if (!row) {
    return {
      q: 'When was XAUT last attested?',
      a: `As of ${asOf}, ReserveWatch has no XAUT row on file. ${VAULT_LINE}`,
    };
  }
  const reserve = dateOr(row.reserveDate, 'not stated on file');
  const report = row.reportDate ? ` The report or letter date on file is ${row.reportDate}.` : '';
  const firm = row.firm ? ` The independent firm named on that report is ${endSentence(row.firm)}` : ' No independent firm is named on file.';
  const engagement = row.engagement ? ` The engagement type on file is ${row.engagement}.` : '';
  return {
    q: 'When was XAUT last attested?',
    a: `As of ${asOf}, the latest reserve as-of date on file for ${row.displayName} (${row.issuer}) is ${reserve}.${report}${firm}${engagement} Registry checked ${row.checkedDate}. ${VAULT_LINE}`,
  };
}

export function productCadenceFaq(product: GoldProduct, asOf: string): FaqItem {
  const row = productAttestation(product, asOf);
  const name = product === 'PAXG' ? 'PAXG' : 'XAUT';
  if (!row) {
    return {
      q: `What attestation cadence does ${name} state?`,
      a: `As of ${asOf}, ReserveWatch has no ${name} row on file. ${VAULT_LINE}`,
    };
  }
  return {
    q: `What attestation cadence does ${name} state?`,
    a: `As of ${asOf}, the issuer-stated cadence on file for ${row.displayName} is ${row.cadence}. Next report expected by is ${dateOr(row.nextReport)}. That date is the reserve as-of date plus the issuer's stated cadence plus the published grace period. The latest reserve as-of date on file is ${dateOr(row.reserveDate)}. This is not a rating. ${VAULT_LINE}`,
  };
}

export function productBarLookupFaq(product: GoldProduct, asOf: string): FaqItem {
  const row = productAttestation(product, asOf);
  const name = product === 'PAXG' ? 'PAXG' : 'XAUT';
  if (!row) {
    return {
      q: `Is there a bar lookup for ${name}?`,
      a: `As of ${asOf}, ReserveWatch has no ${name} row on file. ${VAULT_LINE}`,
    };
  }
  const lookup = row.barLookupUrl
    ? `yes; the issuer lookup on file is ${row.barLookupUrl}`
    : 'not stated on file';
  return {
    q: `Is there a bar lookup for ${name}?`,
    a: `As of ${asOf}, a public bar or allocation lookup for ${row.displayName} is ${lookup}. ReserveWatch does not operate that lookup and has not verified any bar list. ${VAULT_LINE}`,
  };
}

export function compareFaqs(asOf: string): FaqItem[] {
  return [
    paxgLivePorFaq(asOf),
    xautLastAttestedFaq(asOf),
    productCadenceFaq('PAXG', asOf),
    productCadenceFaq('XAUT', asOf),
    productBarLookupFaq('PAXG', asOf),
    productBarLookupFaq('XAUT', asOf),
    {
      q: 'Does this comparison rank PAXG and XAUT?',
      a: `No. As of ${asOf}, this page lists issuer-published dates, firms, engagement types, live proof-of-reserves feed status, bar lookups, and the chains ReserveWatch tracks. It does not rank tokens, assign letter marks, or give investment advice. ${ATTESTATION_DISCLAIMER} ${VAULT_LINE}`,
    },
  ];
}

export function tokenProductFaqs(tokenId: string, asOf: string): FaqItem[] {
  const paxg = productAttestation('PAXG', asOf);
  const xaut = productAttestation('XAUT', asOf);
  if (paxg?.tokenIds.includes(tokenId)) {
    return [paxgLivePorFaq(asOf), productCadenceFaq('PAXG', asOf), productBarLookupFaq('PAXG', asOf)];
  }
  if (xaut?.tokenIds.includes(tokenId)) {
    return [xautLastAttestedFaq(asOf), productCadenceFaq('XAUT', asOf), productBarLookupFaq('XAUT', asOf)];
  }
  return [];
}

export function attestationsFaqs(asOf: string): FaqItem[] {
  const rows = allProductAttestations(asOf);
  const chains = rows.map(row => `${row.displayName} on ${chainsPhrase(row)}`).join('; ');
  return [
    paxgLivePorFaq(asOf),
    xautLastAttestedFaq(asOf),
    {
      q: 'Which chains does ReserveWatch list for PAXG and XAUT?',
      a: rows.length
        ? `As of ${asOf}, the registry lists ${chains}. That list grows when additional chain rows are added to the same registry. ${VAULT_LINE}`
        : `As of ${asOf}, no PAXG or XAUT rows are on file. ${VAULT_LINE}`,
    },
  ];
}

export function learnAttestationFaqs(asOf: string): FaqItem[] {
  return [
    {
      q: 'What is the difference between a tokenized gold attestation and an audit?',
      a: `As of ${asOf}, a tokenized gold attestation reports on a specific assertion, such as the issuer's stated gold holdings on a named date, often under ISAE 3000 or a national attestation standard. A financial-statement audit is an examination of financial statements under audit standards. They are different reports. "Proof of reserves" is not a single professional standard; issuers use it for point-in-time asset listings, agreed-upon procedures, or a continuous data feed. The dated table on this page repeats the ReserveWatch registry row for each tracked commodity token. ${VAULT_LINE}`,
    },
    paxgLivePorFaq(asOf),
    xautLastAttestedFaq(asOf),
    {
      q: 'Does a live proof-of-reserves feed replace an attestation report?',
      a: `As of ${asOf}, no. A live feed, when an issuer publishes one, is a continuous or frequently updated data publication from that issuer or a named provider. An attestation or examination is a dated report by a named firm on a named reserve date. They are different publications. ReserveWatch records whether a live feed is on file; it does not operate or audit that feed. ${VAULT_LINE}`,
    },
  ];
}

/** Visible HTML for a Q&A block. JSON-LD must use the same plain-text answers. */
export function faqBlockHtml(items: FaqItem[], heading = 'Short answers'): string {
  if (!items.length) return '';
  const body = items.map(item => `<h3>${esc(item.q)}</h3><p>${esc(item.a)}</p>`).join('');
  return `<h2>${esc(heading)}</h2>${body}`;
}

function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
