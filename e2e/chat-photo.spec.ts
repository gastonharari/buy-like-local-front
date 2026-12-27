import { test, expect } from '@playwright/test';

// Travelers attach photos in the chat the widget embeds. The photo buttons belong to the CRM's
// /chat page (concierge-crm, tested there); what's under test is that our iframe lets them work:
// the photo picker opens, and so does a sent photo in its own tab. The chat page is a stand-in.

const CHAT_PAGE = `<!doctype html>
  <input type="file" accept="image/*" aria-label="Attach a photo">
  <a href="/photo" target="_blank" rel="noopener">Open photo</a>`;

test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });

test('the chat widget lets a traveler pick a photo and open it', async ({ page, context }) => {
  await context.route(/googletagmanager\.com|google-analytics\.com|facebook\.net|openai\.com/, (r) => r.abort());
  await context.route(/concierge-crm\.vercel\.app/, (r) => r.fulfill({ contentType: 'text/html', body: CHAT_PAGE }));

  await page.goto('/');
  await page.locator('[data-section="hero"] button').first().click();
  const chat = page.frameLocator('iframe[title="Concierge Chat"]');

  const picker = page.waitForEvent('filechooser');
  await chat.getByLabel('Attach a photo').click();
  await picker;

  const tab = context.waitForEvent('page');
  await chat.getByRole('link', { name: 'Open photo' }).click();
  await expect((await tab).getByRole('link', { name: 'Open photo' })).toBeVisible();
});
