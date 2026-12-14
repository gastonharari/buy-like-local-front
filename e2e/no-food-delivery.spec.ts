import { test, expect } from '@playwright/test';
import { translations } from '../lib/translations';

// BRAND.md: food delivery (PedidosYa/Rappi) is out of scope. It may only appear in a sentence that
// says we DON'T do it (the FAQ "what we buy" answer). Every other sentence that names it — in
// visible text, <title>/<meta> (description, keywords, OpenGraph) or JSON-LD — fails, so a new
// mention has to be reviewed against BRAND.md and, if it's a "we don't", added here.

test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|facebook\.net|concierge-crm\.vercel\.app|openai\.com/, (r) =>
    r.abort(),
  );
});

const ALLOWED_FOOD_SENTENCES = [
  /We don't do food delivery, QR payments/, // FAQ, EN
  /A gente não faz delivery de comida, pagamento com QR/, // PT
  /No hacemos delivery de comida, pagos con QR/, // ES
];
const FOOD_TEXT = /food|comida|pedidos ?ya|rappi/i;

function offending(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .filter((sentence) => FOOD_TEXT.test(sentence) && !ALLOWED_FOOD_SENTENCES.some((ok) => ok.test(sentence)));
}

test('no page, metadata or JSON-LD offers food delivery', async ({ page, request }) => {
  // Sources the rendered check can't fully see: the landing's FAQ answers mount only when opened.
  for (const lang of ['en', 'es', 'pt'] as const) {
    expect(offending(JSON.stringify(translations[lang]).replace(/","/g, '. ')), `translations.${lang}`).toEqual([]);
  }

  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>https:\/\/www\.concierge\.com\.ar([^<]*)<\/loc>/g)].map((m) => m[1] || '/');
  expect(paths.length).toBeGreaterThan(10);
  for (const path of paths) {
    await page.goto(path);
    const visible = await page.locator('body').innerText();
    const head = await page.evaluate(() =>
      [
        document.title,
        ...[...document.querySelectorAll('meta[name], meta[property]')].map((m) => m.getAttribute('content') ?? ''),
      ].join('\n'),
    );
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents())
      .map((block) => JSON.stringify(JSON.parse(block)).replace(/","/g, '. '))
      .join('\n');
    expect(offending(visible), `${path}: visible text`).toEqual([]);
    expect(offending(head), `${path}: <title>/<meta>`).toEqual([]);
    expect(offending(jsonLd), `${path}: JSON-LD`).toEqual([]);
  }
});
