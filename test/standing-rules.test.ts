import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { LEARN_GUIDES } from '../src/content/learn.ts';
import '../src/content/learn-dec30.ts';
import { BRIEFS } from '../src/content/briefs.ts';
import { GENIUS_ISSUERS } from '../src/content/genius-act.ts';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function md5(file: string): string {
  return createHash('md5').update(fs.readFileSync(file)).digest('hex');
}

test('locked image hashes stay unchanged', () => {
  assert.equal(md5(path.join(ROOT, 'public/logo.png')), 'e953ac89b2f8726090e69f08f6048f1b');
  assert.equal(md5(path.join(ROOT, 'public/og-share.png')), '3689e260e859f50f8be82bb667de9f7c');
});

const SITE_COPY_BAN = [
  /\bVerified seal\b/i,
  /\bsafe to (buy|deposit|hold)\b/i,
  /\bunsafe to\b/i,
  /\bgrade [A-F]\b/,
  /\bReserveWatch (verified|audited) (the )?(vault|reserves?)\b/i,
  /(?<!never imply that )\bXRPL loans are collateralized\b/i,
  /\baffiliated with (Ripple|the XRPL Foundation|SDF|the OCC|the FDIC)\b/i,
];

function siteCopy(): string {
  const ctx = { lowLiqUsd: 1, pegWarnPct: 1, pegCritPct: 1, maxSpreadPct: 1, concWarnPct: 1, badge: () => '' };
  return [
    ...LEARN_GUIDES.map(g => g.body(ctx)),
    ...BRIEFS.map(b => `${b.title}\n${b.summary}\n${b.bodyHtml}`),
    ...GENIUS_ISSUERS.map(row => `${row.regulatorNote}\n${row.notes.join('\n')}`),
    fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8').replace(/Never imply that XRPL loans are collateralized\./, ''),
  ].join('\n');
}

test('banned site-copy wording stays out, without blocking issuer quotes', () => {
  const text = siteCopy().replace(/<[^>]+>/g, ' ');
  for (const pattern of SITE_COPY_BAN) {
    assert.equal(pattern.test(text), false, String(pattern));
  }
  assert.match(text, /Not measured|not a vault|not investment advice/i);
});
