// Related XRPL amendments shown beside the three lending amendments on /vaults.
// fixCleanup3_5_0 is open for voting. LendingProtocolV1_2 is the name xrpl.org uses;
// it is listed as in development until a public vote tally exists. Live counts are never invented.
import fs from 'node:fs';
import path from 'node:path';
import { MAINNET_FEATURE_RPC } from './amendments.js';
import { lastRpcUrl, rpc } from './read.js';
import { parseVotesFor, VOTES_API_URL, type VoteCount } from './votes.js';

export const RELATED_CLEANUP = 'fixCleanup3_5_0';
export const RELATED_V1_2 = 'LendingProtocolV1_2';

export const CLEANUP_KNOWN_URL = 'https://xrpl.org/resources/known-amendments#fixcleanup3_5_0';
export const CLEANUP_SPEC_URL = 'https://xls.xrpl.org/xls/XLS-0066-lending-protocol/66.6-fix-cleanup-3_5_0/index.html';
export const V1_2_KNOWN_URL = 'https://xrpl.org/resources/known-amendments#lendingprotocolv1_2';

export interface RelatedAmendment {
  name: string;
  /** xrpl.org status when the amendment is not yet on the public vote list. */
  development: boolean;
  enabled: boolean | null;
  majorityAt: string | null;
  votes: VoteCount;
}

export interface RelatedReading {
  asOf: string;
  origin: 'live' | 'cache' | 'none';
  featureSource: string | null;
  votesSource: string | null;
  amendments: RelatedAmendment[];
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const cacheFile = (dir: string) => path.join(dir, 'vaults-related-amendments.json');
let memory: { reading: RelatedReading; fetchedAt: number } | null = null;
let inflight: Promise<RelatedReading> | null = null;

const emptyVotes = (name: string): VoteCount => ({
  name, yes: null, validators: null, needed: null, xrpscanThresholdField: null, short: null, hasMajority: null, enabled: null,
});

export function noRelatedReading(): RelatedReading {
  return {
    asOf: new Date(0).toISOString(),
    origin: 'none',
    featureSource: null,
    votesSource: null,
    amendments: [
      { name: RELATED_CLEANUP, development: false, enabled: null, majorityAt: null, votes: emptyVotes(RELATED_CLEANUP) },
      { name: RELATED_V1_2, development: true, enabled: null, majorityAt: null, votes: emptyVotes(RELATED_V1_2) },
    ],
  };
}

function rippleIso(majority: unknown): string | null {
  if (typeof majority !== 'number' || !Number.isFinite(majority)) return null;
  return new Date((majority + 946684800) * 1000).toISOString();
}

async function readFeature(name: string): Promise<{ enabled: boolean | null; majorityAt: string | null; source: string | null }> {
  try {
    const r: any = await rpc(MAINNET_FEATURE_RPC, 'feature', { feature: name });
    const entry: any = Object.values(r).find((v: any) => v && typeof v === 'object' && (v as any).name === name) ?? null;
    if (!entry) return { enabled: null, majorityAt: null, source: lastRpcUrl };
    const enabled = !!entry.enabled;
    return { enabled, majorityAt: enabled ? null : rippleIso(r.majority), source: lastRpcUrl };
  } catch {
    return { enabled: null, majorityAt: null, source: null };
  }
}

async function fetchVotes(): Promise<{ list: unknown; source: string } | null> {
  try {
    const res = await fetch(VOTES_API_URL, {
      headers: { accept: 'application/json', 'user-agent': 'ReserveWatch (+https://thereservewatch.com)' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    return { list: await res.json(), source: VOTES_API_URL };
  } catch {
    return null;
  }
}

function listed(list: unknown, name: string): boolean {
  return Array.isArray(list) && list.some((row: any) => row && row.name === name);
}

export async function refreshRelated(dir: string | null = null, now = Date.now()): Promise<RelatedReading> {
  if (memory && now - memory.fetchedAt < CACHE_TTL_MS && memory.reading.origin === 'live') return memory.reading;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const [cleanup, v12, votes] = await Promise.all([readFeature(RELATED_CLEANUP), readFeature(RELATED_V1_2), fetchVotes()]);
      if (cleanup.enabled === null && !votes) throw new Error('related amendments not measured');
      const counts = votes ? parseVotesFor(votes.list, [RELATED_CLEANUP, RELATED_V1_2]) : [emptyVotes(RELATED_CLEANUP), emptyVotes(RELATED_V1_2)];
      const v12Listed = votes ? listed(votes.list, RELATED_V1_2) : v12.enabled !== null;
      const reading: RelatedReading = {
        asOf: new Date().toISOString(),
        origin: 'live',
        featureSource: cleanup.source ?? v12.source,
        votesSource: votes?.source ?? null,
        amendments: [
          {
            name: RELATED_CLEANUP,
            development: false,
            enabled: cleanup.enabled ?? counts[0].enabled,
            majorityAt: cleanup.majorityAt,
            votes: counts[0],
          },
          {
            name: RELATED_V1_2,
            development: !v12Listed && v12.enabled !== true,
            enabled: v12Listed || v12.enabled !== null ? (v12.enabled ?? counts[1].enabled) : null,
            majorityAt: v12.majorityAt,
            votes: v12Listed ? counts[1] : emptyVotes(RELATED_V1_2),
          },
        ],
      };
      memory = { reading, fetchedAt: Date.now() };
      writeDisk(dir, reading);
      return reading;
    } catch {
      const keep = memory?.reading ?? readDisk(dir) ?? noRelatedReading();
      const shown = keep.origin === 'live' ? { ...keep, origin: 'cache' as const } : keep;
      memory = { reading: shown, fetchedAt: Date.now() };
      return shown;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function readDisk(dir: string | null): RelatedReading | null {
  if (!dir) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')) as RelatedReading;
    if (!Array.isArray(raw?.amendments) || raw.amendments.length !== 2) return null;
    return { ...raw, origin: 'cache' };
  } catch {
    return null;
  }
}

function writeDisk(dir: string | null, reading: RelatedReading) {
  if (!dir) return;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = cacheFile(dir) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(reading));
    fs.renameSync(tmp, cacheFile(dir));
  } catch { /* volume may be read-only in some tests */ }
}

export function cachedRelated(dir: string | null = null): RelatedReading {
  if (memory) return memory.reading;
  return readDisk(dir) ?? noRelatedReading();
}

export function resetRelatedCache(reading?: RelatedReading | null) {
  memory = reading ? { reading, fetchedAt: Date.now() } : null;
  inflight = null;
}

/** Amendments whose daily yes-vote count is recorded. LendingProtocolV1_2 is included only once it has a live tally. */
export function trackedVoteNames(related: RelatedReading = cachedRelated(null)): string[] {
  const names = ['SingleAssetVault', 'LendingProtocol', 'LendingProtocolV1_1', RELATED_CLEANUP];
  const v12 = related.amendments.find(a => a.name === RELATED_V1_2);
  if (v12 && !v12.development && v12.votes.yes !== null) names.push(RELATED_V1_2);
  return names;
}
