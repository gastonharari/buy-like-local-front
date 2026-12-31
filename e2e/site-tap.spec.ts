import { test, expect } from '@playwright/test';
import { chatUrlForVisit, cookieValue, fbcFromFbclid, siteTapPayload, visitFromLanding } from '../lib/site-tap';

// Site taps (docs/whatsapp-ref.md, "Site taps"): every WhatsApp button fires the Pixel's Contact
// with an eventID and beacons the same id, the cookies and the visit to /api/wa-tap → the CRM.
// Hermetic: the dev server's CRM_API_URL is e2e/mock-crm.mjs.

const MOCK_CRM = `http://localhost:${process.env.E2E_MOCK_CRM_PORT ?? 3998}`;

test.beforeEach(async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com|facebook\.net|concierge-crm\.vercel\.app|openai\.com/, (r) =>
    r.fulfill({ status: 204, body: '' }),
  );
});

type Tap = Record<string, string>;
async function siteTaps(request: import('@playwright/test').APIRequestContext): Promise<Tap[]> {
  return (await (await request.get(`${MOCK_CRM}/__test/site-taps`)).json()) as Tap[];
}

test('a WhatsApp tap on the landing fires Contact and sends the CRM the tap with the cookies and the visit', async ({
  page,
  context,
  request,
}) => {
  await context.addCookies([
    { name: '_fbp', value: 'fb.1.1700000000000.555', url: 'http://localhost' },
  ]);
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
  const campaign = `e2e-${Date.now()}`;
  await page.goto(`/?utm_source=instagram&utm_medium=bio&utm_campaign=${campaign}&fbclid=IwAR-e2e`);
  await page.locator('header a[href^="https://wa.me/"]').first().click();

  const calls = () => page.evaluate(() => (window as unknown as { __fbq: unknown[][] }).__fbq);
  await expect.poll(calls).toContainEqual(['track', 'Contact', expect.anything(), { eventID: expect.any(String) }]);
  const contact = (await calls()).find((c) => c[1] === 'Contact')!;
  const eventID = (contact[3] as { eventID: string }).eventID;

  await expect
    .poll(async () => (await siteTaps(request)).find((t) => t.utm_campaign === campaign) ?? null)
    .toMatchObject({
      id: eventID, // the pixel's eventID and the CRM's tap id are the same
      location: 'header',
      utm_source: 'instagram',
      utm_medium: 'bio',
      fbp: 'fb.1.1700000000000.555',
      fbc: expect.stringMatching(/^fb\.1\.\d+\.IwAR-e2e$/),
      landing_url: expect.stringContaining('fbclid=IwAR-e2e'),
      tapped_at: expect.any(String),
      user_agent: expect.any(String),
    });
});

test('POST /api/wa-tap: a UUID id → 204; no id, a bad id or a bad body → 400', async ({ request }) => {
  expect((await request.post('/api/wa-tap', { data: { id: '0f8fad5b-d9cb-469f-a165-70867728950e' } })).status()).toBe(204);
  expect((await request.post('/api/wa-tap', { data: {} })).status()).toBe(400);
  expect((await request.post('/api/wa-tap', { data: { id: 'nope' } })).status()).toBe(400);
  expect((await request.post('/api/wa-tap', { data: 'not json', headers: { 'Content-Type': 'text/plain' } })).status()).toBe(400);
});

test.describe('pure rules', () => {
  const now = Date.UTC(2026, 11, 15);

  test('fbc from an fbclid and cookies from document.cookie', () => {
    expect(fbcFromFbclid('IwAR1', now)).toBe(`fb.1.${now}.IwAR1`);
    expect(cookieValue('a=1; _fbp=fb.1.2.3; _fbc=x', '_fbp')).toBe('fb.1.2.3');
    expect(cookieValue('a=1', '_fbp')).toBeUndefined();
  });

  test('a landing with utm or fbclid replaces the visit; a plain page only fills an empty one', () => {
    const first = visitFromLanding('https://concierge.com.ar/?utm_source=ig&fbclid=F', 'https://l.instagram.com/', null, now)!;
    expect(first).toMatchObject({ landing_url: '/?utm_source=ig&fbclid=F', referrer: 'https://l.instagram.com/', utm_source: 'ig', fbclid: 'F', fbclid_at: now });
    expect(visitFromLanding('https://concierge.com.ar/faq', 'https://concierge.com.ar/', first, now)).toBeNull();
    const plain = visitFromLanding('https://concierge.com.ar/faq', 'https://concierge.com.ar/', null, now)!;
    expect(plain.referrer).toBeUndefined(); // our own pages say nothing about the source
    expect(visitFromLanding('https://concierge.com.ar/?utm_source=google', '', first, now)!.utm_source).toBe('google');
  });

  test('the payload prefers the _fbc cookie and builds one from the stored fbclid otherwise', () => {
    const visit = { landing_url: '/', fbclid: 'F', fbclid_at: now, utm_source: 'ig', expires_at: now + 1 };
    expect(siteTapPayload({ id: 'x', visit, cookies: '_fbc=fb.1.1.COOKIE' }).fbc).toBe('fb.1.1.COOKIE');
    expect(siteTapPayload({ id: 'x', visit, cookies: '' }).fbc).toBe(`fb.1.${now}.F`);
    const bare = siteTapPayload({ id: 'x', visit: null, cookies: '' });
    expect(bare).toEqual({ id: 'x' });
  });

  test("the chat's address gets the visit's utm_* only, and stays as it was without them", () => {
    const chat = 'https://crm.test/chat';
    const visit = {
      landing_url: '/en/faq?utm_source=meta&gclid=G',
      referrer: 'https://l.instagram.com/',
      fbclid: 'F',
      fbclid_at: now,
      expires_at: now + 1,
    };
    expect(chatUrlForVisit(chat, null)).toBe(chat);
    expect(chatUrlForVisit(chat, visit)).toBe(chat);
    expect(chatUrlForVisit(chat, { ...visit, utm_source: 'meta', utm_content: 'a&b c' })).toBe(
      `${chat}?utm_source=meta&utm_content=a%26b+c`,
    );
    // NEXT_PUBLIC_CHAT_URL may carry its own query; a value that isn't a URL is left alone.
    expect(chatUrlForVisit(`${chat}?v=2`, { ...visit, utm_source: 'meta' })).toBe(`${chat}?v=2&utm_source=meta`);
    expect(chatUrlForVisit('/chat', { ...visit, utm_source: 'meta' })).toBe('/chat');
  });
});
