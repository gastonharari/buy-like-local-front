// Stand-in for the CRM during e2e (the landing's CI has no CRM): GET /api/internal/tracking/:token,
// plus GET /api/internal/partners/by-code/:code and POST /api/internal/clicks for /r/[code]
// (GET /__test/clicks lists what it received), and POST /api/internal/site-taps for every page's
// WhatsApp button (GET /__test/site-taps).
// Started by playwright.config.ts as a second webServer; the Next dev server gets
// CRM_API_URL pointing here. Fixture tokens are exported for the specs via e2e/tracking-fixtures.ts.
import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_CRM_PORT ?? 3998);
const TOKEN = process.env.MOCK_CRM_INTERNAL_TOKEN ?? 'e2e-internal-token';

const step = (key, reached_at) => ({ key, reached: reached_at !== null, reached_at });

const FIXTURES = {
  // FOOD order on its way, Spanish traveler, with a note.
  '11111111-1111-4111-8111-111111111111': {
    status: 'IN_DELIVERY', type: 'FOOD', language: 'es',
    items: [{ name: 'Alfajores Havanna', variant: 'Mixtos, caja x12', quantity: 12 }, { name: 'Dulce de leche', variant: null, quantity: 2 }],
    delivery_address: 'Av. Scalabrini Ortiz 1355 4I, Palermo',
    public_note: 'Llega el martes por la tarde.', current: 'IN_DELIVERY', cancelled: false,
    steps: [
      step('PAYMENT_RECEIVED', '2026-12-01T15:00:00Z'),
      step('PURCHASED', '2026-12-02T15:00:00Z'),
      step('PURCHASE_CONFIRMED', '2026-12-02T15:00:00Z'),
      step('IN_DELIVERY', '2026-12-03T15:00:00Z'),
      step('DELIVERED', null),
    ],
  },
  // ECOMMERCE order bought, RECEIVED still ahead; Portuguese traveler, no note.
  '22222222-2222-4222-8222-222222222222': {
    status: 'PURCHASED', type: 'ECOMMERCE', language: 'pt-BR',
    items: [{ name: 'Zapatillas Topper', quantity: null }], delivery_address: null,
    public_note: null, current: 'PURCHASE_CONFIRMED', cancelled: false,
    steps: [
      step('PAYMENT_RECEIVED', '2026-12-01T15:00:00Z'),
      step('PURCHASED', '2026-12-02T15:00:00Z'),
      step('PURCHASE_CONFIRMED', '2026-12-02T15:00:00Z'),
      step('SHIPPED_TO_US', null),
      step('RECEIVED', null),
      step('IN_DELIVERY', null),
      step('DELIVERED', null),
    ],
  },
  // OTHER order the store is sending to us: the leg to Concierge is the current step.
  '66666666-6666-4666-8666-666666666666': {
    status: 'SHIPPED_TO_US', type: 'OTHER', language: 'es', items: [], delivery_address: null,
    public_note: null, current: 'SHIPPED_TO_US', cancelled: false,
    steps: [
      step('PAYMENT_RECEIVED', '2026-12-01T15:00:00Z'),
      step('PURCHASED', '2026-12-02T15:00:00Z'),
      step('PURCHASE_CONFIRMED', '2026-12-02T15:00:00Z'),
      step('SHIPPED_TO_US', '2026-12-03T15:00:00Z'),
      step('RECEIVED', null),
      step('IN_DELIVERY', null),
      step('DELIVERED', null),
    ],
  },
  // Cancelled after purchase; no language on the order.
  '33333333-3333-4333-8333-333333333333': {
    status: 'CANCELLED', type: 'OTHER', language: null, items: [], delivery_address: null,
    public_note: null, current: 'PURCHASE_CONFIRMED', cancelled: true,
    steps: [
      step('PAYMENT_RECEIVED', '2026-12-01T15:00:00Z'),
      step('PURCHASED', '2026-12-02T15:00:00Z'),
      step('PURCHASE_CONFIRMED', '2026-12-02T15:00:00Z'),
      step('IN_DELIVERY', null),
      step('DELIVERED', null),
    ],
  },
  // Shapes the page must survive: an older CRM (summary, no items/address) and a step key this
  // landing build doesn't know yet.
  '44444444-4444-4444-8444-444444444444': {
    status: 'PURCHASED', type: 'OTHER', summary: 'Resumen en español', language: 'en',
    public_note: null, current: 'PURCHASED', cancelled: false,
    steps: [
      step('PAYMENT_RECEIVED', '2026-12-01T15:00:00Z'),
      step('PURCHASED', '2026-12-02T15:00:00Z'),
      step('SOME_FUTURE_STEP', null),
      step('DELIVERED', null),
    ],
  },
};
// The CRM is down for this one.
const OUTAGE = '55555555-5555-4555-8555-555555555555';

// Referral partners, shaped like the CRM's get_partner_public response.
const PARTNERS = {
  'e2e-max': {
    code: 'e2e-max', name: 'Max (@e2e.max)', active: true, discount_pct: 15,
    headline: "Welcome! Max's followers get 15% off our service fee",
    // What the CRM's WhatsAppURL builds: our number + the partner prefill ending in [REF:CODE].
    wa_url: 'https://wa.me/5491158637341?text=Hola%21%20Vengo%20de%20Max%20%5BREF%3Ae2e-max%5D',
  },
  // No headline, no discount, no wa_url (an older CRM): the generic "guest of" headline in every
  // language, and the WhatsApp button's [REF:CODE] fallback.
  'e2e-hotel': { code: 'e2e-hotel', name: 'Hotel E2E', active: true, headline: null, discount_pct: null },
};

// Every body POSTed to /api/internal/clicks (page views and WhatsApp taps).
const CLICKS = [];
// Every body POSTed to /api/internal/site-taps (any page's WhatsApp button).
const SITE_TAPS = [];

createServer((req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (req.url === '/health') return send(200, { status: 'ok' });
  if (req.url?.startsWith('/api/internal/') && req.headers['x-internal-token'] !== TOKEN) {
    return send(401, { error: 'unauthorized' });
  }
  // Test-only: what /api/internal/clicks received, so a spec can check the landing's tap.
  if (req.method === 'GET' && req.url === '/__test/clicks') return send(200, CLICKS);
  if (req.method === 'GET' && req.url === '/__test/site-taps') return send(200, SITE_TAPS);
  if (req.method === 'POST' && req.url === '/api/internal/site-taps') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        SITE_TAPS.push(JSON.parse(raw));
      } catch {
        // ignore
      }
      res.writeHead(204);
      res.end();
    });
    return;
  }
  if (req.method === 'POST' && req.url === '/api/internal/clicks') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        CLICKS.push(JSON.parse(raw));
      } catch {
        // not JSON: ignore, like before
      }
      send(201, { ok: true });
    });
    return;
  }
  const pm = req.url?.match(/^\/api\/internal\/partners\/by-code\/([^/?]+)$/);
  if (pm) {
    const p = PARTNERS[decodeURIComponent(pm[1])];
    return p ? send(200, p) : send(404, { error: 'partner not found' });
  }
  const m = req.url?.match(/^\/api\/internal\/tracking\/([^/?]+)$/);
  if (!m) return send(404, { error: 'not found' });
  if (req.headers['x-internal-token'] !== TOKEN) return send(401, { error: 'unauthorized' });
  const token = decodeURIComponent(m[1]).toLowerCase();
  if (token === OUTAGE) return send(500, { error: 'service error' });
  const f = FIXTURES[token];
  if (!f) return send(404, { error: 'tracking not found' });
  return send(200, { token, ...f });
}).listen(PORT, () => console.log(`[mock-crm] listening on :${PORT}`));
