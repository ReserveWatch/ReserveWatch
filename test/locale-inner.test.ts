import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { loadNews, newsText } from '../src/content/news.ts';
import { app } from '../src/server.ts';

function meta(html: string) {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  return { title, description };
}

test('news items can carry es, ja, and ko summaries and fall back to English', () => {
  const items = loadNews().items;
  assert.ok(items.length >= 1);
  for (const item of items) {
    for (const locale of ['es', 'ja', 'ko'] as const) {
      const text = newsText(item, locale);
      assert.ok(text.summary.length > 0 && text.summary.length <= 420);
      assert.ok(text.whyItMatters.length > 0 && text.whyItMatters.length <= 220);
      assert.notEqual(text.summary, item.summary);
    }
    assert.equal(newsText(item, 'en').summary, item.summary);
    assert.equal(item.headline.includes('<'), false);
  }
  const bare = { ...items[0], i18n: undefined };
  assert.equal(newsText(bare, 'ja').summary, bare.summary);
});

test('inner locale pages have hreflang, stay within title limits, and keep news filters noindex', async () => {
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const get = (p: string) => fetch(`http://127.0.0.1:${port}${p}`);
  const paths = ['/methodology', '/faq', '/about', '/developers', '/reports', '/reports/2026-11', '/news', '/news/archive', '/news/2026-11-20', '/vaults', '/token/meld-gld'];
  try {
    const home = await (await get('/es')).text();
    assert.match(home, /href="\/es\/methodology"/);
    assert.match(home, /href="\/es\/faq"/);
    assert.match(home, /href="\/es\/news"/);
    for (const locale of ['es', 'ja', 'ko'] as const) {
      for (const path of paths) {
        const res = await get(`/${locale}${path}`);
        assert.ok(res.status === 200 || (path.startsWith('/token/') && res.status === 503), `/${locale}${path} ${res.status}`);
        const html = await res.text();
        const m = meta(html);
        assert.ok(m.title.length > 0 && m.title.length <= 60, `${path} ${locale} title ${m.title.length}: ${m.title}`);
        assert.ok(m.description.length <= 155, `${path} ${locale} description ${m.description.length}`);
        for (const lang of ['en', 'es', 'ja', 'ko', 'x-default']) {
          assert.match(html, new RegExp(`hreflang="${lang}"`), `${locale}${path} ${lang}`);
        }
        assert.match(html, new RegExp(`lang="${locale}"`));
      }
      const ledger = await get(`/${locale}/news/ledger/xrpl`);
      assert.equal(ledger.status, 200);
      assert.equal(ledger.headers.get('x-robots-tag'), 'noindex');
      const tag = await get(`/${locale}/news/tag/regulation`);
      assert.equal(tag.status, 200);
      assert.equal(tag.headers.get('x-robots-tag'), 'noindex');
    }
    const esNews = await (await get('/es/news/2026-11-20')).text();
    assert.match(esNews, /ECB opens its Appia tokenization tests to industry groups/);
    assert.match(esNews, /European Central Bank/);
    assert.match(esNews, /El Eurosistema/);
    assert.equal(esNews.includes('The Eurosystem invited'), false);
    const map = await (await get('/sitemap.xml')).text();
    assert.match(map, /\/es\/methodology/);
    assert.match(map, /\/ja\/news\/2026-11-20/);
    assert.match(map, /hreflang="x-default"/);
    assert.equal(map.includes('/es/news/ledger/'), false);
    assert.equal(map.includes('/es/news/tag/'), false);
    const en = await (await get('/methodology')).text();
    assert.match(en, /How readings are labeled/);
    for (const locale of ['es', 'ja', 'ko'] as const) {
      const method = await (await get(`/${locale}/methodology`)).text();
      const faq = await (await get(`/${locale}/faq`)).text();
      assert.equal(method.includes('Short version'), false, `${locale} methodology still English`);
      assert.equal(method.includes('The home page, each token page'), false);
      assert.equal(method.includes('Not an audit.'), false);
      assert.equal(faq.includes('What is ReserveWatch?'), false, `${locale} FAQ question still English`);
      assert.equal(faq.includes('What is ReserveWatch not?'), false);
      assert.match(faq, /"@type":"FAQPage"|@type": "FAQPage"/);
      if (locale === 'es') {
        assert.match(method, /No es una auditoría/);
        assert.match(method, /no es prueba de reservas/);
        assert.match(method, /no es asesoramiento/);
        assert.match(faq, /¿Qué es ReserveWatch\?/);
        assert.match(faq, /garantía en el libro|sin garantía en el libro/);
      }
      if (locale === 'ja') {
        assert.match(method, /監査ではなく/);
        assert.match(method, /準備金の証明ではなく/);
        assert.match(faq, /ReserveWatchとは何ですか/);
        assert.match(faq, /無担保/);
      }
      if (locale === 'ko') {
        assert.match(method, /감사가 아니고/);
        assert.match(method, /준비금 증명이 아니며/);
        assert.match(faq, /ReserveWatch는 무엇입니까/);
        assert.match(faq, /담보 없는/);
      }
      const m = meta(method);
      assert.ok(m.title.length <= 60 && m.description.length <= 155);
      const fm = meta(faq);
      assert.ok(fm.title.length <= 60 && fm.description.length <= 155);
    }
    const gold = await (await get('/es/gold')).text();
    assert.equal(gold.includes('What is a tokenized'), false);
    assert.match(gold, /hreflang="ja"/);
    const stellar = await (await get('/ja/ledger/stellar')).text();
    assert.match(stellar, /hreflang="ko"/);
    const map2 = await (await get('/sitemap.xml')).text();
    assert.match(map2, /\/es\/gold/);
    assert.match(map2, /\/ko\/ledger\/ethereum/);
    assert.match(map2, /\/es\/vaults</);
    assert.match(map2, /\/ja\/vaults</);
    assert.match(map2, /\/ko\/vaults</);
    assert.match(map2, /\/es\/developers</);
    assert.match(map2, /\/ja\/developers</);
    assert.match(map2, /\/ko\/developers</);
    assert.equal(map2.includes('/es/llms.txt'), false);
    assert.equal(map2.includes('/ja/llms.txt'), false);
    assert.equal(map2.includes('/ko/llms.txt'), false);
    assert.match(map2, /\/ja\/learn\/peg-vs-spot/);
    const legal = await (await get('/es')).text();
    assert.match(legal, /href="\/disclaimer"/);
    assert.match(legal, /inglés es el que rige|texto en inglés/);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
