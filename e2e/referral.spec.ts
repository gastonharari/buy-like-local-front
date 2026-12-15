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

const MAX_WA_URL = 'https://wa.me/5491158637341?text=Hola%21%20Vengo%20de%20Max%20%5BREF%3Ae2e-max%5D';

test('the WhatsApp button opens the CRM wa_url, with no phone form', async ({ page }) => {
  await page.goto('/r/e2e-max');
  const wa = page.getByRole('link', { name: 'Continue on WhatsApp' });
  await expect(wa).toHaveAttribute('href', MAX_WA_URL);
  await expect(page.locator('input[type="tel"], [role="dialog"]')).toHaveCount(0);
});

// No wa_url (an older CRM, CRM down, unknown code): the link still carries [REF:<code>], which is
// what the CRM attributes the guest by.
for (const code of ['e2e-hotel', 'no-such-partner']) {
  test(`without a wa_url the WhatsApp button still carries [REF:${code}]`, async ({ page }) => {
    await page.goto(`/r/${code}`);
    const href = await page.getByRole('link', { name: 'Continue on WhatsApp' }).getAttribute('href');
    const url = new URL(href ?? '');
    expect(url.origin + url.pathname).toBe('https://wa.me/5491158637341');
    expect(url.searchParams.get('text')).toBe(`Hola! [REF:${code}]`);
  });
}

const MOCK_CRM = `http://localhost:${process.env.E2E_MOCK_CRM_PORT ?? 3998}`;

test('tapping the WhatsApp button fires the Meta Pixel Contact event and logs both taps', async ({ page, request }) => {
  // Record fbq calls (the Pixel snippet keeps an existing fbq) and stop the click before it leaves
  // for wa.me, so the record is still there to read. A capture listener's preventDefault doesn't
  // stop React's onClick.
  await page.addInitScript(() => {
    const w = window as unknown as { fbq: (...a: unknown[]) => void; __fbq: unknown[][] };
    w.__fbq = [];
    w.fbq = (...a: unknown[]) => w.__fbq.push(a);
    document.addEventListener(
      'click',
      (e) => {
        if ((e.target as Element).closest('a[href^="https://wa.me/"]')) e.preventDefault();
      },
      true,
    );
  });
  await page.goto('/r/e2e-max');
  await page.getByRole('link', { name: 'Continue on WhatsApp' }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __fbq: unknown[][] }).__fbq))
    .toContainEqual(['track', 'Contact', expect.anything(), { eventID: expect.any(String) }]);
  // Never Lead: the browser can't know a message was sent; the CRM sends the Lead.
  expect(
    (await page.evaluate(() => (window as unknown as { __fbq: unknown[][] }).__fbq)).some((c) => c[1] === 'Lead'),
  ).toBe(false);

  // The tap reaches the CRM as a WHATSAPP_TAP click, id and time stamped by the landing's server.
  await expect
    .poll(async () => {
      const clicks = (await (await request.get(`${MOCK_CRM}/__test/clicks`)).json()) as Record<string, unknown>[];
      return clicks.find((c) => c.code === 'e2e-max' && c.kind === 'WHATSAPP_TAP') ?? null;
    })
    .toMatchObject({ code: 'e2e-max', kind: 'WHATSAPP_TAP', id: expect.any(String), clicked_at: expect.any(String) });

  // And as a site tap, for the Meta Lead.
  await expect
    .poll(async () => {
      const taps = (await (await request.get(`${MOCK_CRM}/__test/site-taps`)).json()) as Record<string, unknown>[];
      return taps.find((t) => t.location === 'referral' && String(t.page_url).includes('/r/e2e-max')) ?? null;
    })
    .toMatchObject({ id: expect.any(String), tapped_at: expect.any(String) });
});

test('POST /api/r/tap: a code → 204; no code or a bad body → 400', async ({ request }) => {
  expect((await request.post('/api/r/tap', { data: { code: 'e2e-hotel' } })).status()).toBe(204);
  expect((await request.post('/api/r/tap', { data: {} })).status()).toBe(400);
  expect((await request.post('/api/r/tap', { data: 'not json', headers: { 'Content-Type': 'text/plain' } })).status()).toBe(400);
  expect((await request.post('/api/r/tap', { data: { code: 'x'.repeat(65) } })).status()).toBe(400);
});
