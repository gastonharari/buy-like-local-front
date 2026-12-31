import { test, expect, type Page } from '@playwright/test';
import { GUIDE_PAGES, GUIDE_UI } from '../lib/content/guides';

// Every guide offers the web chat next to WhatsApp (components/guide/chat-button.tsx), in the hero
// and in the final CTA. Clicking it opens the chat widget's panel. The chat iframe itself is
// aborted: what's under test is our button and the widget opening.

test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|facebook\.net|concierge-crm\.vercel\.app|openai\.com/, (r) =>
    r.abort(),
  );
});

for (const guide of GUIDE_PAGES.values()) {
  test(`${guide.path}: "chat here" opens the web chat`, async ({ page }) => {
    await page.goto(guide.path);
    const label = GUIDE_UI[guide.lang].chatCta;
    const buttons = page.getByRole('button', { name: label });
    await expect(buttons).toHaveCount(2);

    const panel = page.locator('iframe[title="Concierge Chat"]').locator('xpath=..');
    await expect(panel).toHaveAttribute('aria-hidden', 'true');
    await buttons.first().click();
    await expect(panel).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('iframe[title="Concierge Chat"]')).toBeVisible();
  });
}

// The chat lives on the CRM's domain and can't read the landing's storage, so the visit's utm_*
// travel in its address (chatUrlForVisit in lib/site-tap.ts). The CRM saves them on the conversation.
test.describe("the chat's address", () => {
  const CHAT = 'https://concierge-crm.vercel.app/chat';
  const AD = {
    utm_source: 'meta',
    utm_medium: 'paid_social',
    utm_campaign: 'e2e_campaign',
    utm_term: 'e2e term',
    utm_content: 'gift_ad',
  };
  const LANDING = `/en/send-a-gift-in-buenos-aires?${new URLSearchParams({ ...AD, fbclid: 'IwAR-e2e', gclid: 'Cj0-e2e' })}`;

  const iframe = (page: Page) => page.locator('iframe[title="Concierge Chat"]');
  const newTab = (page: Page) => page.getByRole('link', { name: 'Open in new tab', includeHidden: true });

  /** Answers the chat with an empty page and lists every address it was asked for. */
  async function chatLoads(page: Page): Promise<string[]> {
    const loads: string[] = [];
    await page.route(`${CHAT}**`, (route) => {
      loads.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: '<title>chat</title>' });
    });
    return loads;
  }

  test("a first visit from an ad: the five utm_* and nothing else, in the iframe and in the new tab", async ({ page }) => {
    await page.goto(LANDING);
    for (const [name, link, attribute] of [
      ['iframe', iframe(page), 'src'],
      ['new tab', newTab(page), 'href'],
    ] as const) {
      await expect.poll(() => link.getAttribute(attribute), name).toContain('utm_source=meta');
      const url = new URL((await link.getAttribute(attribute))!);
      expect(`${url.origin}${url.pathname}`, name).toBe(CHAT);
      expect(Object.fromEntries(url.searchParams), name).toEqual(AD);
    }

    // The visit is kept for 90 days: a later page with no parameters still says where they came from.
    await page.goto('/en/faq');
    await expect.poll(() => iframe(page).getAttribute('src')).toContain('utm_content=gift_ad');
  });

  test('it loads once and never reloads, also when the page changes under an open chat', async ({ page }) => {
    const loads = await chatLoads(page);
    await page.goto(LANDING);
    await expect.poll(() => loads.length).toBe(1);
    expect(loads[0]).toContain('utm_source=meta');

    await page.locator('footer a[href="/en/faq"]').click();
    await expect(page).toHaveURL(/\/en\/faq$/);
    await page.getByRole('button', { name: GUIDE_UI.en.chatCta }).first().click();
    await expect(iframe(page)).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/en\/send-a-gift-in-buenos-aires\?/);
    await expect(iframe(page)).toBeVisible();
    expect(loads).toHaveLength(1);
  });

  test('a visit with no utm_*: the address stays as it was', async ({ page }) => {
    const loads = await chatLoads(page);
    await page.goto('/en/send-a-gift-in-buenos-aires?fbclid=IwAR-e2e');
    await expect.poll(() => loads).toEqual([CHAT]);
    expect(await newTab(page).getAttribute('href')).toBe(CHAT);
  });
});
