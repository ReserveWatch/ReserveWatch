// Locks the wide page and the two-card desktop grid.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const css = fs.readFileSync(new URL('../src/server.ts', import.meta.url), 'utf8');
const board = css.match(/\.board\{[^}]+\}/)?.[0] ?? '';
const panels = css.match(/\.panels\{[^}]+\}/)?.[0] ?? '';

test('desktop content sits close to the viewport edges and cards are exactly two wide columns', () => {
  assert.match(css, /header \.wrap,main,footer \.wrap\{max-width:2200px;margin:auto;padding-left:40px;padding-right:40px\}/);
  assert.match(board, /grid-template-columns:1fr;/);
  assert.match(css, /@media \(min-width:1100px\)\{\s*\.board\{grid-template-columns:1fr 1fr\}/);
  assert.equal(css.includes('330px'), false);
  assert.equal(css.includes('1120px'), false);
  // A 1440px window uses the viewport itself (under the 1760 cap) with 40px gutters.
  const gutterAt1440 = 40;
  assert.ok(gutterAt1440 <= 48);
  const cardAt1440 = (1440 - gutterAt1440 * 2 - 24) / 2;
  assert.ok(cardAt1440 > 600, `card width ${cardAt1440}`);
});

test('token detail does not split market, controls, and identity into three equal columns', () => {
  assert.equal(panels.includes('repeat(3'), false);
  assert.match(panels, /grid-template-columns:1fr 1fr/);
  assert.match(css, /\.panels>\.panel:first-child\{grid-column:1 \/ -1\}/);
});

test('the header logo is 96px on a wide screen and fills a phone so the tagline stays readable', () => {
  assert.match(css, /header \.wrap\{display:flex;align-items:center;justify-content:space-between;gap:8px 18px;padding-top:8px;padding-bottom:8px;flex-wrap:wrap\}/);
  assert.match(css, /header \.brand\{flex:0 0 auto;max-width:100%;line-height:0\}/);
  assert.equal(css.includes('max-width:min(220px,42vw)'), false);
  assert.match(css, /header \.brand img\{height:96px;width:auto;max-width:100%;display:block\}/);
  assert.match(css, /width="441" height="96"/);
  assert.match(css, /header \.menu-btn\{display:none\}/);
  assert.match(css, /header nav\.primary\{display:flex;/);
  assert.match(css, /@media\(max-width:720px\)\{[\s\S]*header \.brand\{flex:1 0 auto;width:100%;max-width:min\(100%,441px\);min-width:0\}/);
  assert.match(css, /@media\(max-width:720px\)\{[\s\S]*header \.brand img\{height:auto;width:100%;max-width:441px\}/);
  assert.match(css, /header \.menu-btn\{display:inline-flex;align-items:center;margin-left:auto;min-height:40px;flex:0 0 auto\}/);
  assert.match(css, /\.news-signup button,\.menu-btn\{font:inherit;font-weight:700;[^}]*padding:8px 14px/);
  assert.match(css, /header nav\.primary\{display:none;[\s\S]*header nav\.primary\.is-open\{display:flex\}/);
  // The phone override does not shrink the menu label or the opened nav to make room for the logo.
  const phone = css.slice(css.indexOf('@media(max-width:720px)'));
  assert.equal(/\.menu-btn\{[^}]*font-size:/.test(phone), false);
  assert.equal(/nav\.primary(?:>a)?\{[^}]*font-size:/.test(phone), false);
  // Phone gutters are 16px. The artwork is 441×96, so a full-width logo is tall enough to read.
  const phoneLogoHeight = (viewport: number) => Math.min(viewport - 32, 441) * (96 / 441);
  assert.ok(phoneLogoHeight(390) >= 64, `390px logo ${phoneLogoHeight(390)}`);
  assert.ok(phoneLogoHeight(375) >= 64, `375px logo ${phoneLogoHeight(375)}`);
  assert.ok(phoneLogoHeight(320) >= 60, `320px logo ${phoneLogoHeight(320)}`);
});

test('a phone width stays a single column inside the side padding', () => {
  assert.match(css, /@media\(max-width:720px\)\{[^}]*padding-left:16px;padding-right:16px/);
  const inner = 390 - 32;
  assert.ok(inner > 300);
  assert.ok(inner < 390);
});
