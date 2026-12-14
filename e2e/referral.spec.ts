import { test, expect, type APIRequestContext } from '@playwright/test';

// /r/[code] — partner referral landing. Partners come from e2e/mock-crm.mjs (see PARTNERS there).

const MAX_HEADLINE = "Welcome! Max's followers get 15% off our service fee";
const WHATSAPP_UA = 'WhatsApp/2.23.20.0 A';

// Next streams metadata to browsers but blocks it into <head> for link-preview bots (WhatsApp is
// on its HTML_LIMITED_BOT_UA_RE list), so ask the way WhatsApp does and read the <head>.
async function previewMeta(request: APIRequestContext, path: string) {
  const res = await request.get(path, { headers: { 'User-Agent': WHATSAPP_UA } });
  expect(res.status()).toBe(200);
  const head = (await res.text()).split('</head>')[0];
  const decode = (s: string) =>
    s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const meta = (attr: string, key: string) => {
    const m = head.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`));
    return m ? decode(m[1]) : null;
  };
  return {
    ogTitle: meta('property', 'og:title'),
    ogDescription: meta('property', 'og:description'),
    ogUrl: meta('property', 'og:url'),
    ogImage: meta('property', 'og:image'),
    twitterTitle: meta('name', 'twitter:title'),
  };
}

test('WhatsApp link preview shows the partner headline', async ({ request }) => {
  const m = await previewMeta(request, '/r/e2e-max');
  expect(m.ogTitle).toBe(MAX_HEADLINE);
  expect(m.twitterTitle).toBe(MAX_HEADLINE);
  expect(m.ogUrl).toMatch(/\/r\/e2e-max$/);
  expect(m.ogImage).toContain('buenos-aires-obelisco-night.jpg');
  expect(m.ogDescription).toBeTruthy();
  expect(m.ogDescription).not.toMatch(/food|delivery/i);
});

test('unknown code keeps the generic site preview', async ({ request }) => {
  const m = await previewMeta(request, '/r/no-such-partner');
  expect(m.ogTitle).toBe('Concierge — Shop Buenos Aires Like a Local');
});

test('headline and title follow the language switcher; no food delivery in any language', async ({ page }) => {
  await page.goto('/r/e2e-max');
  const h1 = page.getByRole('heading', { level: 1 });
  const main = page.locator('main');

  await expect(h1).toHaveText(MAX_HEADLINE);
  await expect(page).toHaveTitle(MAX_HEADLINE);
  await expect(main).not.toContainText(/food|delivery/i);

  await page.getByRole('button', { name: 'ES', exact: true }).click();
  const es = '¡Bienvenido! Venís de parte de Max: 15% de descuento en nuestra comisión';
  await expect(h1).toHaveText(es);
  await expect(page).toHaveTitle(es);
  await expect(main).not.toContainText(/delivery|comida/i);

  await page.getByRole('button', { name: 'PT', exact: true }).click();
  const pt = 'Bem-vindo! Você veio por indicação de Max: 15% de desconto na nossa taxa de serviço';
  await expect(h1).toHaveText(pt);
  await expect(page).toHaveTitle(pt);
  await expect(main).not.toContainText(/delivery/i);
});

test('partner without headline or discount gets the generic headline per language', async ({ page }) => {
  await page.goto('/r/e2e-hotel');
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toHaveText('Welcome — guest of Hotel E2E');
  await page.getByRole('button', { name: 'ES', exact: true }).click();
  await expect(h1).toHaveText('Bienvenido — huésped de Hotel E2E');
});

test('uses the landing hero backdrop', async ({ page }) => {
  await page.goto('/r/e2e-max');
  await expect(page.locator('main img[src*="obelisco"]')).toBeAttached();
});
