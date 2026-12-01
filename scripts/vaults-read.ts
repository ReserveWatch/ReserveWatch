// One-off reader: VAULTS_NETWORK=devnet DATA_DIR=... tsx scripts/vaults-read.ts
// Runs read cycles until a full scan is published. Read-only; never signs or sends anything.
import { readVaults, vaultsConfig } from '../src/vaults/read.ts';

const cfg = vaultsConfig();
const dir = process.env.DATA_DIR || 'data';
const max = Number(process.env.VAULTS_CYCLES || 50);
for (let i = 0; i < max; i++) {
  const s = await readVaults(cfg, dir);
  console.log(new Date().toISOString(), `cycle ${i + 1}`, `ledger ${s.ledgerIndex}`, `complete=${s.complete}`, `vaults=${s.vaults.length} brokers=${s.brokers.length} loans=${s.loans.length} events=${s.events.length}`, s.errors.join('; '));
  if (s.complete) break;
}
