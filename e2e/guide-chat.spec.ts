import { test, expect } from '@playwright/test';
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
