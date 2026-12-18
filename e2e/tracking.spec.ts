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

test('CRM order renders in the order language, with items, address, dates and the client note', async ({ page }) => {
  const id = '11111111-1111-4111-8111-111111111111';
  const response = await page.goto(`/track/${id}`);
  expect(response?.status()).toBe(200);
  await expect(page.locator('main')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seguimiento del pedido');
  await expect(page.getByTestId('tracking-number')).toHaveText(id);
  await expect(page.getByTestId('tracking-order')).toContainText('Tu pedido');
  await expect(page.getByTestId('tracking-item')).toHaveText([/Alfajores Havanna\s*Mixtos, caja x12\s*× 12/, /Dulce de leche\s*× 2/]);
  // The variant is the product's second line; an item without one shows just the name.
  await expect(page.getByTestId('tracking-item-variant')).toHaveText(['Mixtos, caja x12']);
  await expect(page.getByTestId('tracking-order')).toContainText('Dirección de entrega');
  await expect(page.getByTestId('tracking-address')).toHaveText('Av. Scalabrini Ortiz 1355 4I, Palermo');
  await expect(page.getByTestId('tracking-status')).toHaveText('En reparto');
  // "Comprado" and "Compra confirmada" are separate ticks with the same date.
  await expect(page.locator('li[data-step="PURCHASE_CONFIRMED"]')).toContainText('Compra confirmada');
  await expect(page.locator('li[data-step-done="true"]')).toHaveCount(4);
  await expect(page.locator('li[data-step-done="false"]')).toHaveCount(1);
  await expect(page.locator('li[aria-current="step"]')).toHaveAttribute('data-step', 'IN_DELIVERY');
  // One date per reached step, in Buenos Aires time.
  await expect(page.getByTestId('tracking-step-date')).toHaveCount(4);
  await expect(page.getByTestId('tracking-step-date').first()).toHaveAttribute('datetime', '2026-12-01T15:00:00Z');
  await expect(page.getByTestId('tracking-step-date').first()).toContainText('2026');
  await expect(page.getByTestId('tracking-note')).toContainText('Llega el martes por la tarde.');
  // The tracking number is a footnote: last thing on the page, after the WhatsApp line.
  const footerFirst = await page.getByTestId('tracking-number').evaluate(
    (num) => !!(document.querySelector('[data-testid="tracking-note"]')!.compareDocumentPosition(num) & Node.DOCUMENT_POSITION_FOLLOWING),
  );
  expect(footerFirst).toBe(true);
});

test('?lang= overrides the order language', async ({ page }) => {
  await page.goto('/track/11111111-1111-4111-8111-111111111111?lang=en');
  await expect(page.getByTestId('tracking-status')).toHaveText('Out for delivery');
  await page.goto('/track/11111111-1111-4111-8111-111111111111?lang=pt');
  await expect(page.getByTestId('tracking-status')).toHaveText('Saiu para entrega');
});

test('the ES/EN/PT switcher changes the language on the same link', async ({ page }) => {
  const id = '11111111-1111-4111-8111-111111111111';
  await page.goto(`/track/${id}`);
  const nav = page.getByTestId('tracking-lang');
  await expect(nav.getByRole('link', { name: 'ES' })).toHaveAttribute('aria-current', 'true');
  await nav.getByRole('link', { name: 'EN' }).click();
  await expect(page).toHaveURL(`/track/${id}?lang=en`);
  await expect(page.locator('main')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('tracking-status')).toHaveText('Out for delivery');
  await expect(nav.getByRole('link', { name: 'EN' })).toHaveAttribute('aria-current', 'true');
  await nav.getByRole('link', { name: 'PT' }).click();
  await expect(page).toHaveURL(`/track/${id}?lang=pt`);
  await expect(page.getByTestId('tracking-status')).toHaveText('Saiu para entrega');
  await nav.getByRole('link', { name: 'ES' }).click();
  await expect(page.getByTestId('tracking-status')).toHaveText('En reparto');
});

test('ECOMMERCE order shows the leg to us ahead, pt-BR maps to Portuguese, no note box', async ({ page }) => {
  await page.goto('/track/22222222-2222-4222-8222-222222222222');
  await expect(page.locator('main')).toHaveAttribute('lang', 'pt');
  await expect(page.getByTestId('tracking-status')).toHaveText('Compra confirmada');
  await expect(page.locator('li[aria-current="step"]')).toHaveAttribute('data-step', 'PURCHASE_CONFIRMED');
  await expect(page.locator('li[data-step="RECEIVED"]')).toHaveAttribute('data-step-done', 'false');
  await expect(page.locator('li[data-step="SHIPPED_TO_US"]')).toHaveAttribute('data-step-done', 'false');
  await expect(page.locator('li[data-step="SHIPPED_TO_US"]')).toContainText('A caminho até nós');
  await expect(page.locator('li[data-step="RECEIVED"]')).toContainText('Recebido por nós');
  await expect(page.locator('li[data-step]')).toHaveCount(7);
  // An item without a recorded quantity shows just the name; no address on the order.
  await expect(page.getByTestId('tracking-item')).toHaveText('Zapatillas Topper');
  await expect(page.getByTestId('tracking-item-quantity')).toHaveCount(0);
  await expect(page.getByTestId('tracking-address')).toHaveCount(0);
  await expect(page.getByTestId('tracking-note')).toHaveCount(0);
});

// The leg to us and the leg to the client read differently: "En camino" alone used to read as
// "coming to you" while the store was still sending it to Concierge.
test('an order on its way to us says so, and the delivery leg is still ahead', async ({ page }) => {
  await page.goto('/track/66666666-6666-4666-8666-666666666666');
  await expect(page.getByTestId('tracking-status')).toHaveText('En camino a nosotros');
  await expect(page.locator('li[aria-current="step"]')).toHaveAttribute('data-step', 'SHIPPED_TO_US');
  await expect(page.locator('li[data-step="SHIPPED_TO_US"]')).toHaveAttribute('data-step-done', 'true');
  await expect(page.locator('li[data-step="RECEIVED"]')).toContainText('Recibido por nosotros');
  await expect(page.locator('li[data-step="IN_DELIVERY"]')).toContainText('En reparto');
  await expect(page.locator('li[data-step-done="true"]')).toHaveCount(4);
  await expect(page.locator('li[data-step-done="false"]')).toHaveCount(3);
  await page.goto('/track/66666666-6666-4666-8666-666666666666?lang=en');
  await expect(page.getByTestId('tracking-status')).toHaveText('On its way to us');
  await page.goto('/track/66666666-6666-4666-8666-666666666666?lang=pt');
  await expect(page.getByTestId('tracking-status')).toHaveText('A caminho até nós');
});

test('cancelled order says so and marks no current step', async ({ page }) => {
  await page.goto('/track/33333333-3333-4333-8333-333333333333');
  await expect(page.getByTestId('tracking-status')).toHaveText('Order cancelled');
  await expect(page.getByTestId('tracking-status')).toHaveAttribute('data-cancelled', 'true');
  await expect(page.locator('li[aria-current="step"]')).toHaveCount(0);
  await expect(page.getByTestId('tracking-order')).toHaveCount(0);
});

test('never shows the Spanish summary, and skips step keys it does not know', async ({ page }) => {
  await page.goto('/track/44444444-4444-4444-8444-444444444444');
  await expect(page.getByTestId('tracking-status')).toHaveText('Purchased');
  await expect(page.locator('main')).not.toContainText('Resumen en español');
  await expect(page.getByTestId('tracking-order')).toHaveCount(0);
  await expect(page.locator('li[data-step]')).toHaveCount(3);
  await expect(page.locator('main')).not.toContainText('SOME_FUTURE_STEP');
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
