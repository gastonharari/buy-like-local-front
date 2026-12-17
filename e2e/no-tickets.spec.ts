import { test, expect } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { GUIDE_PAGES } from '../lib/content/guides';
import { FAQ_EN, FAQ_ES, FAQ_PT } from '../lib/content/faq-items';
import { translations } from '../lib/translations';

// 2026-12-17: the site no longer offers event tickets. Google Ads limited every ad of the account
// under "Event ticket sale" (a certified-only category), so the three Ticketek/Passline guides are
// gone and redirect (308, next.config.mjs) to the online-shopping guide of the same language, and
// no page, metadata or JSON-LD may mention tickets again.

test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|facebook\.net|concierge-crm\.vercel\.app|openai\.com/, (r) =>
    r.abort(),
  );
});

const REDIRECTS = [
  ['/en/ticketek-passline-without-dni', '/en/online-shopping-in-argentina'],
  ['/pt/ticketek-passline-sem-dni', '/pt/compras-online-na-argentina'],
  ['/es/ticketek-passline-sin-dni', '/es/compras-online-en-argentina'],
] as const;

for (const [from, to] of REDIRECTS) {
  test(`${from} redirects permanently to ${to}, query string included`, async ({ page, request }) => {
    const query = '?utm_source=google&gclid=old-ticket-ad';
    const res = await request.get(`${from}${query}`, { maxRedirects: 0 });
    expect(res.status()).toBe(308);
    expect(res.headers()['location']).toBe(`${to}${query}`);

    const final = await page.goto(from);
    expect(final?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(to);
    await expect(page.locator('h1')).toHaveText(GUIDE_PAGES.get(to)!.h1);
  });
}

// Words that would make Google classify the site as a ticket seller, in the three languages.
const TICKET_TEXT = /\btickets?\b|ticketek|passline|\bentradas?\b|\bingressos?\b|\bconcerts?\b|\brecitales?\b|\bconcertos?\b|\bpalcos?\b/i;

test('no route, guide, FAQ item or translation offers tickets', () => {
  for (const lang of ['en', 'pt', 'es']) {
    const routes = readdirSync(join(__dirname, '..', 'app', lang));
    expect(routes.filter((r) => /ticket|passline/i.test(r)), `app/${lang}`).toEqual([]);
  }
  for (const page of GUIDE_PAGES.values()) {
    expect(JSON.stringify(page), page.path).not.toMatch(TICKET_TEXT);
  }
  for (const pool of [FAQ_EN, FAQ_PT, FAQ_ES]) {
    for (const item of Object.values(pool)) {
      const { todo: _todo, ...visible } = item as typeof item & { todo?: string };
      expect(JSON.stringify(visible), item.id).not.toMatch(TICKET_TEXT);
    }
  }
  for (const lang of ['en', 'es', 'pt'] as const) {
    expect(JSON.stringify(translations[lang]), `translations.${lang}`).not.toMatch(TICKET_TEXT);
  }
});

test('no page in the sitemap mentions tickets in its text, metadata, JSON-LD or links', async ({ page, request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  expect(xml).not.toMatch(/ticket|passline/i);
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
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join('\n');
    const hrefs = await page.locator('a[href], link[href]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''));
    expect(visible.match(TICKET_TEXT)?.[0], `${path}: visible text`).toBeUndefined();
    expect(head.match(TICKET_TEXT)?.[0], `${path}: <title>/<meta>`).toBeUndefined();
    expect(jsonLd.match(TICKET_TEXT)?.[0], `${path}: JSON-LD`).toBeUndefined();
    expect(hrefs.filter((h) => /ticket|passline/i.test(h)), path).toEqual([]);
  }
});
