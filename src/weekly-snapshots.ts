// Canonical JSON and optional Ed25519 signatures for weekly commodity-token snapshots.
// Does not modify src/content/snapshots.ts (live-only data). Signatures are over these exact bytes.
import { SNAPSHOTS, type WeeklySnapshot } from './content/snapshots.js';
import { canonicalJson, sha256 } from './vaults/snapshots.js';
import { signBytes, signingKeyFromEnv } from './signing.js';

export function weeklySnapshotOf(week: string): WeeklySnapshot | undefined {
  return SNAPSHOTS.find(s => s.week === week);
}

/** Deterministic JSON (keys sorted at every level). These are the bytes a .sig covers. */
export function weeklySnapshotText(s: WeeklySnapshot): string {
  return canonicalJson(s);
}

export function weeklySnapshotSha256(s: WeeklySnapshot): string {
  return sha256(weeklySnapshotText(s));
}

export function weeklySnapshotSig(s: WeeklySnapshot, env: NodeJS.ProcessEnv = process.env): string | null {
  const key = signingKeyFromEnv(env);
  if (!key) return null;
  return signBytes(weeklySnapshotText(s), key) + '\n';
}
