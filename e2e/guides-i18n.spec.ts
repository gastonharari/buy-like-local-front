import { test, expect } from '@playwright/test';
import { GUIDE_LANGS, GUIDE_PAGES, GUIDE_UI } from '../lib/content/guides';
import { SITE_URL } from '../lib/faq';

// Language versions of the guides and FAQ hubs (lib/content/guides.ts): every page declares the
// same, complete hreflang set as the other versions of its topic (Google ignores hreflang that
// isn't reciprocal), a self canonical, the right `lang` on its content, a language switch that
// links to those same URLs, and the sitemap lists them all with the same alternates.
//
// Driven by the content file, so a new page or language is covered without touching this spec.

test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|facebook\.net|concierge-crm\.vercel\.app|openai\.com/, (r) =>
    r.abort(),
  );
});

const PAGES = [...GUIDE_PAGES.values()];

/** The other language versions of a page, from the content file: lang → absolute URL. */
function expectedAlternates(path: string): Record<string, string> {
  const page = GUIDE_PAGES.get(path)!;
  const versions = PAGES.filter((p) => p.topic === page.topic);
  const out: Record<string, string> = {};
  for (const v of versions) out[v.lang] = `${SITE_URL}${v.path}`;
  out['x-default'] = out.en;
  return out;
}

for (const guide of PAGES) {
  test(`${guide.path}: canonical, hreflang, lang and language switch`, async ({ page }) => {
    const res = await page.goto(guide.path);
    expect(res?.status()).toBe(200);

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE_URL}${guide.path}`);

    const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((links) =>
      Object.fromEntries(links.map((l) => [l.getAttribute('hreflang'), l.getAttribute('href')])),
    );
    const expected = expectedAlternates(guide.path);
    expect(alternates).toEqual(expected);
    expect(Object.keys(alternates).sort()).toEqual([...GUIDE_LANGS, 'x-default'].sort());

    // The content is marked with the page's language (the root <html> stays "en", see docs/pages.md).
    await expect(page.locator(`div[lang="${GUIDE_UI[guide.lang].htmlLang}"]`).first()).toBeVisible();
    await expect(page.locator('main')).toBeVisible();
    expect(await page.locator('main').evaluate((m) => m.closest('[lang]')?.getAttribute('lang'))).toBe(
      GUIDE_UI[guide.lang].htmlLang,
    );

    // Language switch: the current language is marked, the others link to their own version.
    const nav = page.getByRole('navigation', { name: GUIDE_UI[guide.lang].languageNav });
    await expect(nav.locator('[aria-current="page"]')).toHaveText(guide.lang.toUpperCase());
    const links = await nav.locator('a').evaluateAll((as) =>
      as.map((a) => [a.getAttribute('hreflang'), a.getAttribute('href')]),
    );
    expect(Object.fromEntries(links)).toEqual(
      Object.fromEntries(
        Object.entries(expected)
          .filter(([l]) => l !== 'x-default' && l !== guide.lang)
          .map(([l, url]) => [l, url.replace(SITE_URL, '')]),
      ),
    );
  });
}

test('sitemap.xml lists every language version with the same hreflang alternates', async ({ request }) => {
  const res = await request.get('/sitemap.xml');
  expect(res.status()).toBe(200);
  const xml = await res.text();

  const entries = new Map<string, Record<string, string>>();
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block.match(/<loc>(.*?)<\/loc>/)?.[1];
    if (!loc) continue;
    const alts: Record<string, string> = {};
    for (const [, lang, href] of block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)) {
      alts[lang] = href;
    }
    entries.set(loc, alts);
  }

  for (const guide of PAGES) {
    const url = `${SITE_URL}${guide.path}`;
    expect(entries.has(url), `${url} in the sitemap`).toBe(true);
    const { 'x-default': _default, ...expected } = expectedAlternates(guide.path);
    expect(entries.get(url)).toEqual(expected);
  }
});

// On a phone the header (logo + EN | ES | PT + WhatsApp) must fit in 320px. On a mobile viewport
// the browser widens the layout viewport to fit oversized content and zooms the whole page out, so
// innerWidth grows with it: the check is against the device width, not innerWidth.
test.describe('on a 320px phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

  for (const path of [
    '/en/faq',
    '/es/comprar-en-mercadolibre-siendo-extranjero',
    '/pt/presente-para-alguem-em-buenos-aires',
    '/en/online-shopping-in-argentina',
    '/pt/compras-online-na-argentina',
    '/es/compras-online-en-argentina',
    '/es/regalo-para-alguien-en-buenos-aires',
  ]) {
    test(`${path}: nothing wider than the screen, header WhatsApp is icon-only`, async ({ page }) => {
      await page.goto(path);
      const header = page.locator('header');
      const wa = header.locator('a[href^="https://wa.me/"]');
      await expect(wa).toBeVisible();

      const widths = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        inner: window.innerWidth,
        header: Math.max(...[...document.querySelectorAll('header *')].map((el) => el.getBoundingClientRect().right)),
      }));
      expect(widths.header, 'header right edge').toBeLessThanOrEqual(320);
      expect(widths.doc, 'page width').toBeLessThanOrEqual(320);
      expect(widths.inner, 'layout viewport (grows when content overflows)').toBe(320);

      await expect(wa).toHaveAttribute('aria-label', 'WhatsApp');
      await expect(wa.getByText('WhatsApp')).toBeHidden();
    });
  }
});

// The online-shopping guides (for people who don't know MercadoLibre) end their body with a link to
// the MercadoLibre guide in the same language: the last section before the FAQ carries it.
for (const guide of PAGES.filter((p) => p.topic === 'online-shopping')) {
  test(`${guide.path}: the body ends with a link to the MercadoLibre guide in ${guide.lang}`, async ({ page }) => {
    const ml = PAGES.find((p) => p.topic === 'mercadolibre' && p.lang === guide.lang)!;
    await page.goto(guide.path);
    const lastBodySection = page.locator('#faq').locator('xpath=preceding-sibling::section[1]');
    await expect(lastBodySection.locator(`a[href="${ml.path}"]`)).toBeVisible();
  });
}

// The gift guides were written for the Christmas campaign and stay up all year: they ask for the
// date the visitor has in mind, say that timing is answered before paying, and promise no date.
const GIFT_DATES = {
  en: { title: 'Birthdays and other dates', says: ['the date you have in mind', 'Before you pay', "We don't promise a date"] },
  pt: { title: 'Aniversários e outras datas', says: ['a data que você tem em mente', 'Antes de você pagar', 'Não prometemos uma data'] },
  es: { title: 'Cumpleaños y otras fechas', says: ['la fecha que tenés en mente', 'Antes de que pagues', 'No prometemos una fecha'] },
};

for (const guide of PAGES.filter((p) => p.topic === 'gifts')) {
  test(`${guide.path}: asks for the date in mind, promises none and doesn't mention Christmas`, async ({ page }) => {
    await page.goto(guide.path);
    const { title, says } = GIFT_DATES[guide.lang];
    const section = page.locator('main section', { has: page.getByRole('heading', { level: 2, name: title, exact: true }) });
    for (const text of says) await expect(section).toContainText(text);
    await expect(page.locator('body')).not.toContainText(/christmas|navidad|natal\b/i);
  });
}
