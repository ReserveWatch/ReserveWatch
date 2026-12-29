// Per-validator amendment votes from the public XRPScan validator registry.
// The table lists what that source returned. It does not rank or judge a validator.
// A failed read is unavailable. An older reading is not shown in its place.
import { RELATED_CLEANUP, RELATED_V1_2, cachedRelated, type RelatedReading } from './related.js';
import { AMENDMENT_IDS } from './majority-scan.js';

export const VALIDATOR_REGISTRY_URL = 'https://api.xrpscan.com/api/v1/validatorregistry';
export const VALIDATOR_SOURCE_PAGE = 'https://xrpscan.com/validators';
/** UNL publishers whose listed validators make up the amendment tally. */
export const TALLY_UNL_PUBLISHERS = ['unl.xrplf.org', 'vl.ripple.com'] as const;

export { AMENDMENT_IDS };

export interface ValidatorVoteRow {
  masterKey: string;
  domain: string | null;
  /** UNL publishers XRPScan listed for this validator. Empty means the source listed none. */
  unl: string[];
  votes: Record<string, 'yes' | 'no' | null>;
}

export interface ValidatorReading {
  asOf: string;
  origin: 'live' | 'unavailable';
  source: string | null;
  amendments: string[];
  rows: ValidatorVoteRow[];
  /** Yes votes among the UNL-listed rows. Null when the table is unavailable. */
  yesCounts: Record<string, number> | null;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
let memory: { reading: ValidatorReading; fetchedAt: number } | null = null;
let inflight: Promise<ValidatorReading> | null = null;

export function unavailableValidators(): ValidatorReading {
  return { asOf: new Date(0).toISOString(), origin: 'unavailable', source: null, amendments: [], rows: [], yesCounts: null };
}

export function onTallyUnl(unl: string[]): boolean {
  return unl.some(publisher => (TALLY_UNL_PUBLISHERS as readonly string[]).includes(publisher));
}

/**
 * Keep validators XRPScan lists on unl.xrplf.org or vl.ripple.com.
 * Null means UNL membership could not be determined, so the table must not be shown.
 */
export function tallyValidators(list: unknown, amendments: string[]): ValidatorVoteRow[] | null {
  if (!Array.isArray(list) || list.length === 0) return null;
  const membershipReadable = list.some(raw => raw && typeof raw === 'object' && Array.isArray((raw as any).unl));
  if (!membershipReadable) return null;
  const rows = parseValidatorRegistry(list, amendments).filter(row => onTallyUnl(row.unl));
  return rows.length ? rows : null;
}

export function validatorYesCounts(rows: ValidatorVoteRow[], amendments: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const name of amendments) counts[name] = rows.filter(row => row.votes[name] === 'yes').length;
  return counts;
}

export function validatorAmendments(related: RelatedReading = cachedRelated(null)): string[] {
  const names = ['SingleAssetVault', 'LendingProtocol', 'LendingProtocolV1_1', RELATED_CLEANUP];
  const v12 = related.amendments.find(a => a.name === RELATED_V1_2);
  if (v12 && !v12.development) names.push(RELATED_V1_2);
  return names;
}

export function parseValidatorRegistry(list: unknown, amendments: string[]): ValidatorVoteRow[] {
  if (!Array.isArray(list)) return [];
  const rows: ValidatorVoteRow[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const masterKey = typeof (raw as any).master_key === 'string' ? (raw as any).master_key : '';
    if (!masterKey) continue;
    const domain = typeof (raw as any).domain === 'string' && (raw as any).domain ? (raw as any).domain : null;
    const unl = Array.isArray((raw as any).unl) ? (raw as any).unl.filter((x: unknown) => typeof x === 'string') : [];
    const voted = (raw as any).votes && Array.isArray((raw as any).votes.amendments)
      ? new Set((raw as any).votes.amendments.filter((x: unknown) => typeof x === 'string').map((x: string) => x.toUpperCase()))
      : null;
    const votes: Record<string, 'yes' | 'no' | null> = {};
    for (const name of amendments) {
      const id = AMENDMENT_IDS[name];
      votes[name] = !voted || !id ? null : voted.has(id) ? 'yes' : 'no';
    }
    rows.push({ masterKey, domain, unl, votes });
  }
  rows.sort((a, b) => {
    const da = (a.domain ?? a.masterKey).toLowerCase();
    const db = (b.domain ?? b.masterKey).toLowerCase();
    return da < db ? -1 : da > db ? 1 : a.masterKey.localeCompare(b.masterKey);
  });
  return rows;
}

export async function refreshValidators(related: RelatedReading = cachedRelated(null), now = Date.now()): Promise<ValidatorReading> {
  if (memory && memory.reading.origin === 'live' && now - memory.fetchedAt < CACHE_TTL_MS) return memory.reading;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch(VALIDATOR_REGISTRY_URL, {
        headers: { accept: 'application/json', 'user-agent': 'ReserveWatch (+https://thereservewatch.com)' },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const amendments = validatorAmendments(related);
      const rows = tallyValidators(await res.json(), amendments);
      if (!rows) throw new Error('UNL membership not determined');
      const reading: ValidatorReading = {
        asOf: new Date().toISOString(),
        origin: 'live',
        source: VALIDATOR_REGISTRY_URL,
        amendments,
        rows,
        yesCounts: validatorYesCounts(rows, amendments),
      };
      memory = { reading, fetchedAt: Date.now() };
      return reading;
    } catch {
      const reading = unavailableValidators();
      memory = { reading, fetchedAt: Date.now() };
      return reading;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Page render uses the latest successful refresh only while it is still the current reading. A failed refresh is unavailable. */
export function cachedValidators(): ValidatorReading {
  if (memory?.reading.origin === 'live') return memory.reading;
  return unavailableValidators();
}

export function resetValidatorCache(reading?: ValidatorReading | null) {
  memory = reading ? { reading, fetchedAt: Date.now() } : null;
  inflight = null;
}
