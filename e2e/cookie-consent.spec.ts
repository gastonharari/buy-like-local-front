import { test, expect, type Locator, type Page } from '@playwright/test';
import { GUIDE_UI } from '../lib/content/guides';

// The cookie banner updates the ChatGPT Ads pixel's consent during the same visit
// (components/cookie-banner.tsx), as https://developers.openai.com/ads/measurement-pixel asks.
//
// CI builds without NEXT_PUBLIC_OPENAI_PIXEL_ID, so the real snippet isn't on the page. Instead
// window.oaiq is the official stub's shape (a function queueing its calls in .q), installed before
// any page script; with a pixel id set, the snippet finds it and doesn't replace it.

test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|facebook\.net|concierge-crm\.vercel\.app|openai\.com/, (r) =>
    r.abort(),
  );
  await page.addInitScript(() => {
    const q = function (...args: unknown[]) {
      q.q.push(args);
    } as ((...args: unknown[]) => void) & { q: unknown[][] };
    q.q = [];
    (window as unknown as { oaiq: typeof q }).oaiq = q;
  });
});

const queue = (page: Page) => page.evaluate(() => (window as unknown as { oaiq: { q: unknown[][] } }).oaiq.q);

test('Decline sets the pixel consent to false', async ({ page }) => {
  await page.goto('/en/faq');
  await page.getByRole('button', { name: 'Decline', exact: true }).click();
  await expect.poll(() => queue(page)).toContainEqual(['consent', false]);
  expect(await page.evaluate(() => localStorage.getItem('cookie_consent'))).toBe('denied');
});

test('Accept sets the pixel consent to true', async ({ page }) => {
  await page.goto('/en/faq');
  await page.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect.poll(() => queue(page)).toContainEqual(['consent', true]);
  expect(await page.evaluate(() => localStorage.getItem('cookie_consent'))).toBe('granted');
});

// The two pages the Meta and Google ads land on. On a phone the big WhatsApp button ends at the
// bottom edge of the first screen, so a bottom bar of any height covers it. The checks compare
// rectangles and not elementFromPoint: the banner lets clicks through (`pointer-events: none`), so
// elementFromPoint answers with the button even when nobody can see it.
const AD_PAGES = ['/en/online-shopping-in-argentina', '/en/send-a-gift-in-buenos-aires'];
const PHONES = [
  { width: 360, height: 640 },
  { width: 390, height: 664 },
  { width: 390, height: 844 },
];

type Rect = { x: number; y: number; width: number; height: number };
const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The painted box around "Decline": the first ancestor with a background. */
const bannerBox = (decline: Locator): Promise<Rect> =>
  decline.evaluate((button) => {
    let el = button.parentElement!;
    while (getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)') el = el.parentElement!;
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height };
  });

for (const viewport of PHONES) {
  test.describe(`on a ${viewport.width}x${viewport.height} phone`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });

    for (const path of AD_PAGES) {
      test(`${path}: the banner covers neither WhatsApp nor the chat button`, async ({ page }) => {
        await page.goto(path);
        const decline = page.getByRole('button', { name: 'Decline', exact: true });
        const hero = page.locator('[data-section="guide-hero"]');
        const buttons = {
          'big WhatsApp button': hero.locator('a[href^="https://wa.me/"]'),
          'chat button': hero.getByRole('button', { name: GUIDE_UI.en.chatCta }),
          'WhatsApp icon in the header': page.locator('header a[href^="https://wa.me/"]'),
        };
        await expect(decline).toBeVisible();
        for (const button of Object.values(buttons)) await expect(button).toBeVisible();
        await page.evaluate(() => document.fonts.ready);

        const banner = await bannerBox(decline);
        for (const [name, button] of Object.entries(buttons)) {
          expect(overlap(banner, (await button.boundingBox())!), `the banner covers the ${name}`).toBe(false);
        }

        // Both answers stay on screen, on landing and after scrolling.
        const accept = page.getByRole('button', { name: 'Accept', exact: true });
        await expect(decline).toBeInViewport({ ratio: 1 });
        await expect(accept).toBeInViewport({ ratio: 1 });
        await page.evaluate(() => window.scrollTo(0, 1500));
        await expect(decline).toBeInViewport({ ratio: 1 });
        await expect(accept).toBeInViewport({ ratio: 1 });
      });
    }
  });
}

// On a phone the open chat covers most of the strip. What is left beside the panel is behind the
// chat's backdrop, so a tap there closes the chat instead of answering the banner by accident.
test.describe('with the chat open on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });

  test('a tap beside the chat, on the edge of "Accept", closes the chat and answers nothing', async ({ page }) => {
    await page.goto(AD_PAGES[1]);
    const accept = page.getByRole('button', { name: 'Accept', exact: true });
    await expect(accept).toBeVisible();
    await page.getByRole('button', { name: GUIDE_UI.en.chatCta }).first().click();
    const panel = page.locator('iframe[title="Concierge Chat"]').locator('xpath=..');
    await expect(panel).toHaveAttribute('aria-hidden', 'false');

    const button = (await accept.boundingBox())!;
    const chat = (await panel.boundingBox())!;
    const edge = { x: button.x + button.width - 3, y: button.y + button.height / 2 };
    expect(edge.x, 'the edge of "Accept" sticks out beside the chat').toBeGreaterThan(chat.x + chat.width);
    await page.touchscreen.tap(edge.x, edge.y);

    await expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(await page.evaluate(() => localStorage.getItem('cookie_consent'))).toBeNull();
    await expect(page.getByRole('button', { name: 'Decline', exact: true })).toBeInViewport({ ratio: 1 });
  });
});
