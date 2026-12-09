import { test, expect } from '@playwright/test';

// /track/<id>.
// - The legacy order (lib/tracking.ts) renders exactly as before.
// - Every other token is read from the CRM — here e2e/mock-crm.mjs, wired by playwright.config.ts.

test('legacy tracking page shows the current status', async ({ page }) => {
  const id = 'b99bf0af-33c1-4e5f-9405-c9804e0379c2';
  const response = await page.goto(`/track/${id}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId('tracking-number')).toHaveText(id);
  await expect(page.getByTestId('tracking-status')).toHaveText('Received by customer');
  // Every reached step is ticked, the current one included; later steps are not.
  await expect(page.locator('li[data-step-done="true"]')).toHaveCount(5);
  await expect(page.locator('li[data-step-done="false"]')).toHaveCount(0);
});

// The page streams (the root app/loading.tsx wraps every route), so the status is already 200
// when notFound() runs: Next.js renders the not-found page with a noindex robots tag instead of a
// 404 status. That is what the client sees, so that is what these assert.
async function expectNotFound(page: import('@playwright/test').Page, path: string) {
  await page.goto(path);
  await expect(page.getByText('This page could not be found')).toBeVisible();
  await expect(page.locator('meta[name="robots"][content="noindex"]').first()).toBeAttached();
  await expect(page.getByTestId('tracking-number')).toHaveCount(0);
}

test('unknown tracking number shows the not-found page', async ({ page }) => {
  await expectNotFound(page, '/track/00000000-0000-0000-0000-000000000000');
});

test('a token that is not a UUID shows the not-found page', async ({ page }) => {
  await expectNotFound(page, '/track/not-a-tracking-number');
});

test('CRM order renders in the order language, with dates and the client note', async ({ page }) => {
  const id = '11111111-1111-4111-8111-111111111111';
  const response = await page.goto(`/track/${id}`);
  expect(response?.status()).toBe(200);
  await expect(page.locator('main')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seguimiento del pedido');
  await expect(page.getByTestId('tracking-number')).toHaveText(id);
  await expect(page.getByTestId('tracking-summary')).toHaveText('Alfajores Havanna x12');
  await expect(page.getByTestId('tracking-status')).toHaveText('En camino');
  await expect(page.locator('li[data-step-done="true"]')).toHaveCount(3);
  await expect(page.locator('li[data-step-done="false"]')).toHaveCount(1);
  await expect(page.locator('li[aria-current="step"]')).toHaveAttribute('data-step', 'IN_DELIVERY');
  // One date per reached step, in Buenos Aires time.
  await expect(page.getByTestId('tracking-step-date')).toHaveCount(3);
  await expect(page.getByTestId('tracking-step-date').first()).toHaveAttribute('datetime', '2026-12-01T15:00:00Z');
  await expect(page.getByTestId('tracking-step-date').first()).toContainText('2026');
  await expect(page.getByTestId('tracking-note')).toContainText('Llega el martes por la tarde.');
});

test('?lang= overrides the order language', async ({ page }) => {
  await page.goto('/track/11111111-1111-4111-8111-111111111111?lang=en');
  await expect(page.getByTestId('tracking-status')).toHaveText('On its way');
  await page.goto('/track/11111111-1111-4111-8111-111111111111?lang=pt');
  await expect(page.getByTestId('tracking-status')).toHaveText('A caminho');
});

test('ECOMMERCE order shows the RECEIVED step ahead, pt-BR maps to Portuguese, no note box', async ({ page }) => {
  await page.goto('/track/22222222-2222-4222-8222-222222222222');
  await expect(page.locator('main')).toHaveAttribute('lang', 'pt');
  await expect(page.getByTestId('tracking-status')).toHaveText('Comprado');
  await expect(page.locator('li[data-step="RECEIVED"]')).toHaveAttribute('data-step-done', 'false');
  await expect(page.locator('li[data-step="RECEIVED"]')).toContainText('Recebido por nós');
  await expect(page.locator('li')).toHaveCount(5);
  await expect(page.getByTestId('tracking-note')).toHaveCount(0);
});

test('cancelled order says so and marks no current step', async ({ page }) => {
  await page.goto('/track/33333333-3333-4333-8333-333333333333');
  await expect(page.getByTestId('tracking-status')).toHaveText('Order cancelled');
  await expect(page.getByTestId('tracking-status')).toHaveAttribute('data-cancelled', 'true');
  await expect(page.locator('li[aria-current="step"]')).toHaveCount(0);
});

test('a CRM outage shows the WhatsApp fallback, not an error page', async ({ page }) => {
  const response = await page.goto('/track/55555555-5555-4555-8555-555555555555?lang=es');
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId('tracking-unavailable')).toContainText('No pudimos cargar tu pedido');
  await expect(page.getByTestId('tracking-unavailable').getByRole('link')).toHaveAttribute('href', /wa\.me/);
});

test('tracking pages are not indexed', async ({ page }) => {
  await page.goto('/track/11111111-1111-4111-8111-111111111111');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});
