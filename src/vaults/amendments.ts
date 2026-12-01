// Live mainnet status of the XRPL lending amendments, used by the /vaults pre-launch page
// while VAULTS_NETWORK is unset. Reads public rippled `feature`, caches the result, and
// falls back to the last cache and then to a static last-known row. Never invented vote counts.
import fs from 'node:fs';
import path from 'node:path';
import {
  LENDING_AMENDMENTS, rpc, readAmendments, lastRpcUrl, type AmendmentStatus,
} from './read.js';

/** Amendment majority must hold for this many consecutive days before activation. */
export const AMENDMENT_MAJORITY_DAYS = 14;

export const MAINNET_FEATURE_RPC = ['https://xrplcluster.com', 'https://s1.ripple.com:51234', 'https://s2.ripple.com:51234'];

export type AmendmentOrigin = 'live' | 'cache' | 'fallback';

export interface MainnetAmendment extends AmendmentStatus {
  asOf: string;
  origin: AmendmentOrigin;
  /** majorityAt + 14 days, when the amendment is not enabled and a majority time is known. */
  earliestActivationAt: string | null;
}

export interface AmendmentReading {
  amendments: MainnetAmendment[];
  asOf: string;
  origin: AmendmentOrigin;
  source: string | null;
}

/**
 * Last-known majority times from a public `feature` reading, used only when live RPC and
 * the on-disk cache are both unavailable. Earliest activations: SingleAssetVault
 * Wed Dec 9, 2026 ~2:38 PM ET; LendingProtocol and LendingProtocolV1_1 Fri Dec 11, 2026 ~9:22 AM ET.
 * These hold only if the majority still holds.
 */
export const FALLBACK_AMENDMENTS: Omit<MainnetAmendment, 'asOf' | 'origin' | 'source'>[] = [
  { name: 'SingleAssetVault', enabled: false, majorityAt: '2026-11-25T19:38:51.000Z', earliestActivationAt: '2026-12-09T19:38:51.000Z' },
  { name: 'LendingProtocol', enabled: false, majorityAt: '2026-11-27T14:22:02.000Z', earliestActivationAt: '2026-12-11T14:22:02.000Z' },
  { name: 'LendingProtocolV1_1', enabled: false, majorityAt: '2026-11-27T14:22:02.000Z', earliestActivationAt: '2026-12-11T14:22:02.000Z' },
];
export const FALLBACK_AS_OF = '2026-12-01T15:50:00.000Z';

const CACHE_TTL_MS = 5 * 60 * 1000;
const cacheFile = (dir: string) => path.join(dir, 'vaults-amendments-mainnet.json');

let memory: { reading: AmendmentReading; fetchedAt: number } | null = null;
let inflight: Promise<AmendmentReading> | null = null;

export function earliestActivationAt(enabled: boolean | null, majorityAt: string | null): string | null {
  if (enabled === true || !majorityAt) return null;
  const t = Date.parse(majorityAt);
  if (!Number.isFinite(t)) return null;
  return new Date(t + AMENDMENT_MAJORITY_DAYS * 86400_000).toISOString();
}

export function decorate(rows: AmendmentStatus[], asOf: string, origin: AmendmentOrigin, source: string | null): AmendmentReading {
  const amendments: MainnetAmendment[] = LENDING_AMENDMENTS.map(name => {
    const a = rows.find(r => r.name === name);
    const enabled = a?.enabled ?? null;
    const majorityAt = a?.majorityAt ?? null;
    return {
      name,
      enabled,
      majorityAt,
      source: a?.source ?? source,
      asOf,
      origin,
      earliestActivationAt: earliestActivationAt(enabled, majorityAt),
    };
  });
  return { amendments, asOf, origin, source };
}

function fallbackReading(): AmendmentReading {
  const asOf = FALLBACK_AS_OF;
  return {
    amendments: FALLBACK_AMENDMENTS.map(a => ({ ...a, asOf, origin: 'fallback' as const, source: null })),
    asOf,
    origin: 'fallback',
    source: null,
  };
}

function readDisk(dir: string | null): AmendmentReading | null {
  if (!dir) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')) as AmendmentReading;
    if (!Array.isArray(raw?.amendments) || raw.amendments.length !== 3) return null;
    return decorate(raw.amendments, raw.asOf, 'cache', raw.source ?? null);
  } catch {
    return null;
  }
}

function writeDisk(dir: string | null, reading: AmendmentReading) {
  if (!dir) return;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = cacheFile(dir) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(reading));
    fs.renameSync(tmp, cacheFile(dir));
  } catch { /* volume may be read-only in some tests */ }
}

/** Last known reading without touching the network: memory, then disk, then the static fallback. */
export function cachedAmendments(dir: string | null = null): AmendmentReading {
  if (memory) return memory.reading;
  return readDisk(dir) ?? fallbackReading();
}

async function fetchLive(urls: string[]): Promise<AmendmentReading> {
  const rows = await readAmendments(urls);
  const asOf = new Date().toISOString();
  const measured = rows.some(r => r.enabled !== null);
  if (!measured) throw new Error('feature reading not measured');
  return decorate(rows, asOf, 'live', lastRpcUrl);
}

/**
 * Refresh from public rippled `feature` (mainnet). On failure, keep the last cache or the
 * static fallback. Concurrent callers share one in-flight request.
 */
export async function refreshAmendments(dir: string | null = null, urls: string[] = MAINNET_FEATURE_RPC, now = Date.now()): Promise<AmendmentReading> {
  if (memory && now - memory.fetchedAt < CACHE_TTL_MS && memory.reading.origin === 'live') return memory.reading;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const live = await fetchLive(urls);
      memory = { reading: live, fetchedAt: Date.now() };
      writeDisk(dir, live);
      return live;
    } catch {
      const fallback = memory?.reading ?? readDisk(dir) ?? fallbackReading();
      memory = { reading: fallback, fetchedAt: Date.now() };
      return fallback;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Immediate reading for a page render (memory, disk, or static fallback). The process refreshes in the background on boot. */
export function amendmentsForPage(dir: string | null = null): AmendmentReading {
  return cachedAmendments(dir);
}

/** Test helper: replace or clear the in-memory cache. */
export function resetAmendmentCache(reading?: AmendmentReading | null) {
  memory = reading ? { reading, fetchedAt: Date.now() } : null;
  inflight = null;
}
