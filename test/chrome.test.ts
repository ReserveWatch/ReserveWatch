// Header, breadcrumbs, news order, and the retired full-page reload.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { TOKENS } from '../src/config/tokens.ts';
import { formatReadingEt } from '../src/i18n/ui.ts';
import { app } from '../src/server.ts';

function visible(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/\sdatetime="[^"]*"/gi, '')
    .replace(/<[^>]+>/g, ' ');
}

test('Eastern Time readings stay human and keep the zone label', () => {
  const text = formatReadingEt('2026-12-04T18:49:00.000Z', 'en');
  assert.equal(text, 'Dec 4, 2026, 1:49 PM ET');
  assert.notEqual(formatReadingEt('2026-12-04T18:49:00.000Z', 'es'), text);
});

test('compact navigation, breadcrumbs, news order, and no silent reload', async () => {
  const previousAction = process.env.NEWSLETTER_FORM_ACTION;
  const previousName = process.env.NEWSLETTER_NAME;
  process.env.NEWSLETTER_FORM_ACTION = 'https://app.kit.com/forms/10274248/subscriptions';
  process.env.NEWSLETTER_NAME = 'friday';
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = async (path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, html: await res.text() };
  };
  try {
    const home = await get('/');
    assert.equal(home.status, 200);
    assert.match(home.html, /class="menu-btn"[^>]*aria-expanded="false"/);
    assert.match(home.html, /aria-controls="site-nav"/);
    assert.match(home.html, /<nav id="site-nav" class="primary"/);
    assert.match(home.html, /href="\/learn"/);
    assert.match(home.html, /href="\/reports"/);
    assert.match(home.html, /href="\/developers"/);
    assert.match(home.html, /<details class="more">/);
    const header = home.html.slice(home.html.indexOf('<header>'), home.html.indexOf('</header>'));
    const footer = home.html.slice(home.html.indexOf('<footer>'));
    assert.equal(header.includes('stay in English'), false);
    assert.match(footer, /nav class="langs"/);
    assert.match(footer, /stay in English/);
    assert.match(footer, /hreflang="es"/);
    assert.match(home.html, /class="mast-when"/);
    assert.match(home.html, /Reading as of/);
    assert.match(home.html, /Latest weekly snapshot/);
    assert.match(home.html, /href="\/snapshots\/\d{4}-\d{2}-\d{2}"/);
    const formAt = home.html.indexOf('class="news-signup"');
    const boardAt = home.html.indexOf('class="board"');
    assert.ok(formAt > 0 && formAt < boardAt, 'Friday form sits above the token board');
    assert.match(home.html, /action="https:\/\/app\.kit\.com\/forms\/10274248\/subscriptions"/);
    assert.match(home.html, /name="email_address"/);
    assert.match(home.html, /name="friday"/);
    assert.equal(home.html.includes('location.reload'), false);
    assert.equal(home.html.includes('http-equiv="refresh"'), false);
    assert.equal(home.html.includes('plausible.io'), false);

    const learn = await get('/learn');
    assert.match(learn.html, /href="\/learn" aria-current="page"/);
    assert.match(learn.html, /<nav class="crumb"/);
    assert.match(learn.html, /"@type":"BreadcrumbList"/);

    const developers = await get('/developers');
    assert.match(developers.html, /href="\/developers" aria-current="page"/);
    assert.match(developers.html, /class="legal legal-wide doc"/);
    assert.match(developers.html, /<nav class="crumb"/);
    assert.match(developers.html, /"@type":"BreadcrumbList"/);
    assert.match(developers.html, /overflow-x:auto/);

    const embed = await get('/embed');
    assert.match(embed.html, /class="legal doc"/);
    assert.match(embed.html, /<nav class="crumb"/);
    assert.equal(embed.html.includes('location.reload'), false);

    const disclaimer = await get('/disclaimer');
    assert.match(disclaimer.html, /<nav class="langs"/);
    assert.match(disclaimer.html, /href="\/es"/);
    assert.match(disclaimer.html, /<nav class="crumb"/);

    for (const path of ['/methodology', '/news', '/about', '/faq', '/gold']) {
      const page = await get(path);
      assert.equal(page.status, 200, path);
      assert.match(page.html, /<nav class="crumb"/, path);
      assert.match(page.html, /"@type":"BreadcrumbList"/, path);
      assert.equal(page.html.includes('location.reload'), false, path);
      assert.equal(page.html.includes('http-equiv="refresh"'), false, path);
    }

    const news = await get('/news');
    const storyAt = news.html.indexOf('<h2>');
    const directoryAt = news.html.indexOf('class="token-directory"');
    assert.ok(storyAt > 0 && directoryAt > storyAt, 'stories come before the token directory');
    assert.match(news.html, /<details class="token-directory">/);

    for (const locale of ['es', 'ja', 'ko'] as const) {
      const page = await get(`/${locale}/news`);
      assert.equal(page.status, 200, locale);
      const story = page.html.indexOf('<h2>');
      const directory = page.html.indexOf('class="token-directory"');
      assert.ok(story > 0 && directory > story, locale);
      assert.match(page.html, /class="menu-btn"/, locale);
      assert.match(page.html, /nav class="langs"/, locale);
      const pageHeader = page.html.slice(page.html.indexOf('<header>'), page.html.indexOf('</header>'));
      assert.equal(pageHeader.includes('stay in English'), false, locale);
    }
    const es = await get('/es');
    assert.match(es.html, />Menú</);
    assert.match(es.html, />Más</);
    assert.match(es.html, /Lectura al/);
    assert.match(es.html, /Última instantánea semanal/);
    assert.equal(es.html.includes('>Menu<'), false);
    assert.equal(es.html.includes('Reading as of'), false);

    const crumbOf = (html: string) => html.match(/<nav class="crumb"[\s\S]*?<\/nav>/)?.[0] ?? '';
    const xrpl = TOKENS[0];
    const token = await get(`/token/${xrpl.id}`);
    const xrplCrumb = crumbOf(token.html);
    assert.match(xrplCrumb, />Home</);
    assert.match(xrplCrumb, />XRPL</);
    assert.match(xrplCrumb, new RegExp(xrpl.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(token.html, /<p class="asof">Reading as of /);
    assert.equal((token.html.match(/<p class="asof">/g) ?? []).length, 1, xrpl.id);
    assert.equal(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(visible(token.html)), false, xrpl.id);

    const chain = await get('/token/solana-paxg');
    const chainCrumb = crumbOf(chain.html);
    assert.match(chainCrumb, />Home</);
    assert.match(chainCrumb, />Solana</);
    assert.match(chainCrumb, />Gold</);
    assert.match(chainCrumb, /PAX Gold/);
    assert.equal((chain.html.match(/<p class="asof">/g) ?? []).length, 1);
    assert.equal(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(visible(chain.html)), false);

    const eth = await get('/token/ethereum-paxg');
    const ethCrumb = crumbOf(eth.html);
    assert.match(ethCrumb, />Home</);
    assert.match(ethCrumb, />Ethereum</);
    assert.match(ethCrumb, />Gold</);
    assert.equal(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(visible(eth.html)), false);
    assert.equal(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(visible(eth.html)), false);
  } finally {
    if (previousAction == null) delete process.env.NEWSLETTER_FORM_ACTION;
    else process.env.NEWSLETTER_FORM_ACTION = previousAction;
    if (previousName == null) delete process.env.NEWSLETTER_NAME;
    else process.env.NEWSLETTER_NAME = previousName;
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
