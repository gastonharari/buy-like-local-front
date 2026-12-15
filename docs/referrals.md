# Referrals — the landing side

Hotels and other partners send guests to `concierge.com.ar/r/<CODE>`. The guest gets a co-branded
page and a one-tap WhatsApp handoff; the partner gets attribution, and the guest gets the partner's
discount on the Concierge service fee.

This repo owns the **page and the click pipeline**. The CRM owns the data model, the attribution
rules and the discount math — its `docs/referrals.md` is the canonical contract. Read that one
before changing anything that crosses the boundary.

## Two calls into the CRM, plus one from the widget

Both server-to-server, authenticated with `X-Internal-Token: $INTERNAL_API_TOKEN`:

| From | To | For |
|---|---|---|
| `app/r/[code]/page.tsx` | `GET /api/internal/partners/by-code/:code` | render the partner's name, headline and discount, the link preview, and the WhatsApp button's `wa_url` |
| `app/r/[code]/page.tsx` | `POST /api/internal/clicks` | log the click (a page view) |
| `app/api/r/tap/route.ts` | `POST /api/internal/clicks` with `kind: "WHATSAPP_TAP"` | log a tap on the WhatsApp button, for the CRM's tap window |

Not to be confused with `POST /api/clicks` → `/api/internal/ad-clicks`: that one is for paid ad
clicks and the WhatsApp ref ([whatsapp-ref.md](whatsapp-ref.md)), not partner referrals.

`CRM_API_URL` and `INTERNAL_API_TOKEN` are **server-only** (no `NEXT_PUBLIC_` prefix) and
**mandatory**. Without them the referral page silently degrades to a generic "Concierge" fallback,
whose WhatsApp button still carries `[REF:<code>]` (see below).

## Rendering `/r/[code]`

```
request
  ├─ fetchPartner(code)
  │    ├─ KV: partner:<code>        ← if the KV integration is configured
  │    └─ fallback: GET /api/internal/partners/by-code/<code>
  ├─ render ReferralLanding(partner ?? genericFallback)
  └─ after(): logClick(...)         ← deferred until the response is streamed
```

KV-first is a latency optimisation at the edge, not a source of truth — a KV miss or error always
falls through to the CRM, so the page works with KV entirely unconfigured. A KV record without
`wa_url` counts as a miss (it predates the CRM returning one); it is used only if the CRM is down.

**The page never fails on a bad code.** An unknown or inactive code renders a generic Concierge
landing rather than a 404. A partner should never be able to break the page by mistyping a code on
a flyer.

Click logging goes through `after()` from `next/server`, so it never blocks the response.
`fetchPartner` is wrapped in React `cache()`, so `generateMetadata` and the page share one read.

## Headline and link preview

Copy lives in `app/r/[code]/copy.ts` (a plain module, so the server page and the client component
use the same strings). The CRM has **one** free-text `headline`, written in English. The page picks
the headline per language with `referralHeadline(lang, partner)`:

| Language | Headline |
|---|---|
| EN | the CRM `headline`; without one, built like ES/PT |
| ES / PT (and EN without a `headline`) | with `discount_pct`: *¡Bienvenido! Venís de parte de {name}: {pct}% de descuento en nuestra comisión* / *Bem-vindo! Você veio por indicação de {name}: {pct}% de desconto na nossa taxa de serviço* / *Welcome! {name} sent you: {pct}% off our service fee*. Without it: *Bienvenido — huésped de {name}* (and the EN/PT equivalents). |

`{name}` is the partner name without a trailing parenthetical (`Max (@aussiefounder.ba)` → `Max`).
So an EN headline that says something other than the discount does not carry over to ES/PT — keep
the CRM headline about the discount, or the languages drift. The browser tab title follows the
language switcher.

**Link preview.** `generateMetadata` sets `og:title` / `twitter:title` (and `<title>`) to the
**English** headline, `og:description` to the EN summary (*MercadoLibre, local stores, and
reservations* — no food delivery, it's out of scope in `BRAND.md`), `og:url` to `/r/<code>` and the
Obelisco image. Crawlers send no language, hence EN. Next 15.5 streams metadata to browsers but
blocks it into `<head>` for bots on its `HTML_LIMITED_BOT_UA_RE` list, which includes `WhatsApp`.
Unknown code or CRM down → `{}`, so the root layout's generic preview applies (never a "guest of
Concierge" title). WhatsApp caches previews per URL: after changing a headline, test in a chat that
never had the link, or add `?v=2`.

Check it in prod (Vercel bot protection may treat a datacenter IP differently than WhatsApp's):

```bash
curl -sA "WhatsApp/2.23.20.0 A" https://www.concierge.com.ar/r/<code> | grep -o '<meta property="og:title"[^>]*>'
```

## The click outbox

`logClick` implements a write-ahead pattern:

```
1. kvSet(click:<uuid>, {...record, synced:false, attempts:0}, ttl 30d)
2. POST /api/internal/clicks   (4s AbortSignal timeout)
3. success → kvSet(click:<uuid>, {...record, synced:true, attempts:1, synced_at})
   failure → kvSet(click:<uuid>, {...record, synced:false, attempts:1, last_error})
```

The record `id` is generated here (`crypto.randomUUID()`) and the CRM endpoint **upserts** on it.
That's what makes a retry safe — replaying a click can't double-count. Records are never deleted;
the 30-day TTL cleans up.

Every KV failure is caught and logged, never thrown. A KV outage must not take down the page.

> **⚠️ The outbox has no consumer.** Comments in `app/r/[code]/page.tsx` refer to a "daily
> reconcile-clicks job" and a "reconcile-partners job that could backfill". **Neither exists** —
> there is no cron, no API route, no workflow implementing them. So today the outbox is
> write-only: clicks that fail to reach the CRM sit in KV with `synced:false` until the TTL
> expires, and nothing retries them.
>
> The pattern is sound and the data is there; only the reconciler is missing. Either build it or
> drop the comments — right now they describe intent as if it were behaviour, which is exactly how
> someone ends up trusting click counts they shouldn't.

## KV client — `lib/kv.ts`

A thin wrapper over the Vercel KV REST API. `KV_REST_API_URL` and `KV_REST_API_TOKEN` are injected
automatically once the KV integration is connected to the project.

**`kvEnabled()` is false when either is unset, and every method becomes a no-op.** Local dev works
with no KV at all, and every call site checks `kvEnabled()` before relying on a result.

## The WhatsApp handoff

**No phone form.** The WhatsApp button is a plain link (`<a href>`) to the `wa_url` that
`by-code` returned: our number with the partner's prefilled message, which always ends in
`[REF:CODE]`. When the guest sends it, the CRM reads that marker on the first message, attributes
the guest to the partner and records the conversion. The template is chosen **CRM-side** — see its
`docs/referrals.md`. Tapping the button fires the Meta Pixel `Contact` event (with the site tap, see [whatsapp-ref.md](whatsapp-ref.md#site-taps--attribution-without-a-ref)) and logs the partner tap (below).

```
/r/CODE render ─ GET by-code ─► wa_url
WhatsApp button = <a href={wa_url}> ─► wa.me, prefill "… [REF:CODE]"
guest sends it ─► CRM: [REF:CODE] → referred_by_partner_id + conversion
```

**Without a `wa_url`** (CRM down or misconfigured, its `WHATSAPP_BUSINESS_NUMBER` unset, unknown
code), `referralWhatsAppURL` in `app/r/[code]/copy.ts` falls back to
`https://wa.me/<WA_NUMBER>?text=Hola! [REF:<code>]`, so a CRM blip doesn't cost the partner the
guest. The CRM ignores a code it doesn't know.

**The tap, for a guest who deletes the code.** The button's click handler also sends
`navigator.sendBeacon("/api/r/tap", {code})` (a `fetch` with `keepalive` where beacons aren't
available), never awaited, so it survives the jump to `wa.me`. `app/api/r/tap/route.ts` stamps an id
and the time server-side and forwards it to the CRM as a referral click of kind `WHATSAPP_TAP`. When a
traveler with no partner opens a WhatsApp conversation within **5 minutes** and their message has no
`[REF:CODE]`, the CRM gives them the partner of the most recent tap, once per tap ("The tap window" in
the CRM's `docs/referrals.md`). Link previews and bots only load the page, so they never make a tap.
The route answers `204`, `400` for a missing or over-64-character code, `500`/`502` when the CRM is
unconfigured or failing — the button ignores all of it.

It's a guess by timing: two guests from different partners writing within the same 5 minutes can
swap partners. The route is public, so taps can be scripted.

## Web-chat attribution

The other path: the referral page's chat CTA opens the widget, which creates a session with
`POST /api/chat/sessions {ref_code}`. That lands on `conversations.ref_code` instead of on the
user record. Both converge in the CRM's discount resolver.

## Testing

`e2e/referral.spec.ts` covers the page: the WhatsApp-UA link preview, the generic preview for an
unknown code, the headline and tab title per language, no food delivery in any language, the
backdrop, and the WhatsApp button (the CRM's `wa_url`, no phone field; the `[REF:<code>]` fallback
without one; the Pixel `Contact` (never `Lead`), a `WHATSAPP_TAP` click and a site tap reaching the CRM on tap; `/api/r/tap`'s
`204`/`400`s). Partners come from `e2e/mock-crm.mjs` (`PARTNERS`: `e2e-max` with headline, 15% and a
`wa_url`, `e2e-hotel` with none of them), which also answers `POST /api/internal/clicks` and lists
what it received at `GET /__test/clicks`. `npm run test:e2e`
boots it; locally, pass `E2E_PORT` / `E2E_MOCK_CRM_PORT` so Playwright doesn't reuse a `:3001`
dev server started without `CRM_API_URL`.

The CRM side (`wa_url`, attribution by `[REF:CODE]` or a tap, one conversion) is covered in the
CRM's `frontend/e2e/api/referrals.spec.ts`, `log-clicks.spec.ts` and `whatsapp.spec.ts`, which
exercise the endpoints directly.
