// Ed25519 detached signatures for commodity weekly snapshot JSON and vault daily snapshot files.
// Signatures are over the exact file bytes. The SHA-256 hash chain is unchanged.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign as rawSign, verify as rawVerify, type KeyObject } from 'node:crypto';

export const SNAPSHOT_KEY_PATH = '/.well-known/reservewatch-snapshot-key';
export const SNAPSHOT_KEY_KID = 'reservewatch-snapshot-ed25519-1';
/** Published public key (SPKI PEM). The matching private key is the SNAPSHOT_SIGNING_KEY Fly secret. */
export const SNAPSHOT_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAFYcuw0SVwaeuobODANO8tL93UOxvjpBSZpb35nYyO+o=
-----END PUBLIC KEY-----
`;
export const SNAPSHOT_PUBLIC_KEY_X = 'FYcuw0SVwaeuobODANO8tL93UOxvjpBSZpb35nYyO-o';

export function snapshotPublicKeyDocument(siteUrl = 'https://thereservewatch.com') {
  return {
    kty: 'OKP',
    crv: 'Ed25519',
    alg: 'Ed25519',
    kid: SNAPSHOT_KEY_KID,
    use: 'sig',
    x: SNAPSHOT_PUBLIC_KEY_X,
    publicKeyPem: SNAPSHOT_PUBLIC_KEY_PEM.trim() + '\n',
    comment: 'Verifies detached Ed25519 signatures of ReserveWatch commodity weekly snapshot JSON (/snapshots/YYYY-MM-DD.json) and vault daily snapshot files (/vaults/snapshots/YYYY-MM-DD.json). Each signature is over the exact file bytes and is published as <file>.sig: one line of standard Base64 of the 64 raw signature bytes.',
    publicKeyUrl: `${siteUrl}${SNAPSHOT_KEY_PATH}`,
  };
}

function normalizePem(s: string): string {
  return s.replace(/\\n/g, '\n').trim() + '\n';
}

/** Load a PKCS8 PEM private key from SNAPSHOT_SIGNING_KEY, or null if unset or unreadable. */
export function signingKeyFromEnv(env: NodeJS.ProcessEnv = process.env): KeyObject | null {
  const raw = env.SNAPSHOT_SIGNING_KEY;
  if (!raw || !raw.trim()) return null;
  try {
    return createPrivateKey(normalizePem(raw));
  } catch {
    return null;
  }
}

export function publicKeyFromPem(pem: string = SNAPSHOT_PUBLIC_KEY_PEM): KeyObject {
  return createPublicKey(normalizePem(pem));
}

/** Detached Ed25519 signature as one line of standard Base64 (64 raw bytes). */
export function signBytes(data: Buffer | string, key: KeyObject): string {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  return rawSign(null, buf, key).toString('base64');
}

export function verifyBytes(data: Buffer | string, signatureB64: string, key: KeyObject = publicKeyFromPem()): boolean {
  try {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const sig = Buffer.from(signatureB64.trim(), 'base64');
    if (sig.length !== 64) return false;
    return rawVerify(null, buf, key, sig);
  } catch {
    return false;
  }
}

/** For tests and local key generation. Never write the private key into the repo. */
export function generateSnapshotKeyPair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    privateKeyPem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
}

/** How to check a SHA-256 and, when a .sig file exists, the Ed25519 signature. Shared by /developers and /vaults/method. */
export function howToVerifySnapshotsHtml(siteUrl = 'https://thereservewatch.com'): string {
  const keyUrl = `${siteUrl}${SNAPSHOT_KEY_PATH}`;
  return `<h2 id="verify-signatures">How to verify a signed snapshot</h2>
<p>Every snapshot file is identified by the SHA-256 of its exact bytes. Commodity weekly snapshots are at <code>/snapshots/YYYY-MM-DD.json</code>. Vault daily snapshots (when that section is on) are at <code>/vaults/snapshots/YYYY-MM-DD.json</code> and also form a SHA-256 hash chain; the signature does not replace or change that chain.</p>
<p>When a matching <code>.sig</code> file is published, it is a detached Ed25519 signature over those same exact bytes, made with the ReserveWatch snapshot key. The public key is at <a href="${keyUrl}"><code>${keyUrl}</code></a> (<code>kid</code> <code>${SNAPSHOT_KEY_KID}</code>). A missing <code>.sig</code> means that file has not been signed yet; the SHA-256 is still the identifier.</p>
<p>Check the hash and the signature:</p>
<pre class="scrollcode">curl -sS ${siteUrl}/snapshots/YYYY-MM-DD.json -o snapshot.json
sha256sum snapshot.json
curl -sS ${siteUrl}/snapshots/YYYY-MM-DD.json.sig -o snapshot.json.sig
curl -sS ${keyUrl} | jq -r .publicKeyPem &gt; reservewatch-snapshot-key.pem
node --input-type=module -e '
import { readFileSync } from "node:fs";
import { createPublicKey, verify } from "node:crypto";
const data = readFileSync("snapshot.json");
const sig = Buffer.from(readFileSync("snapshot.json.sig", "utf8").trim(), "base64");
const key = createPublicKey(readFileSync("reservewatch-snapshot-key.pem"));
console.log(verify(null, data, key, sig) ? "signature ok" : "signature failed");
'</pre>
<p class="meter-cap">The <code>.sig</code> file is one line of standard Base64 of the 64 raw Ed25519 signature bytes. To use OpenSSL, decode it to raw bytes first, then <code>openssl pkeyutl -verify -pubin -inkey reservewatch-snapshot-key.pem -rawin -in snapshot.json -sigfile snapshot.json.rawsig</code>.</p>`;
}
