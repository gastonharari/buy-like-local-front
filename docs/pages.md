# Pages, components and i18n

Next.js 15 App Router. Always dark, no theme toggle.

> Stack note: this repo is on **Next 15**, while the CRM is on **Next 16**. They are not pinned
> together — don't "align" them casually, and don't let `npm audit fix --force` move either.

## Routes

| Route | Type | What |
|---|---|---|
| `/` | client page | the landing — hero, how it works, services, testimonials, about, FAQ, final CTA, footer |
| `/r/[code]` | server page, `force-dynamic` | partner referral landing on the landing hero's Obelisco backdrop (gradient a touch darker so the CTAs read over the monument); headline per language and a partner link preview; the WhatsApp button opens the CRM's `wa_url` directly, no phone form. See [referrals.md](referrals.md). |
| `/payment-success` | page | where PayPal returns the traveler after paying |
| `/track/[id]` | dynamic server page (`force-dynamic`, read on every request), EN/ES/PT, `noindex, nofollow` | order tracking for a client. **CRM-backed** for every order created since concierge-crm#124: the page calls `GET ${CRM_API_URL}/api/internal/tracking/<token>` server to server with `X-Internal-Token` (`fetchTracking` in `lib/tracking.ts`) — the operator moves the order in the CRM, nothing is edited here. Shows the items (name, variant — color, size… — as a second line, × quantity, as written on the order — never the CRM's `summary`, which is Spanish operator copy) and the delivery address when the order has them, the steps Payment received → Purchased → Purchase confirmed → [On its way to us → Received by us] → Out for delivery → Delivered (the CRM decides which; *Purchase confirmed* is a page-only step the CRM mirrors from *Purchased*; the bracketed leg to us — store → Concierge — shows only for orders that come through us, so *Out for delivery* is always the leg to the client and never reads as "coming to you" while the store is still sending it to us; a step key this build doesn't translate is skipped, not shown raw) with the date each was reached (Buenos Aires time), the operator's note for the client, and a cancelled state. Backdrop: the landing hero's Obelisco photo behind the header, under the same gradient, fading into the page background. The tracking number is a small footnote at the bottom (reference for support), not in the header. Language: `?lang=` → the order's language in the CRM → English; an ES/EN/PT switcher in the header links to the same URL with `?lang=` (also on the unavailable card); copy in `translations[lang].tracking`. A token that isn't a UUID or that the CRM doesn't know renders Next's not-found page — **with status 200, not 404**: the root `app/loading.tsx` makes the page stream, so the status is sent before `notFound()` runs (Next adds a `noindex` meta instead). CRM down, erroring or env vars missing → a "try again / message us on WhatsApp" card, never a 500. **Legacy:** `b99bf0af-…` predates CRM tracking and stays hardcoded in `LEGACY_TRACKING_ORDERS` (English, old 5 steps, no dates) — to move it, change its `current` and redeploy; delete it once nobody needs that link. Not linked from anywhere — the link is sent to the client. e2e runs against `e2e/mock-crm.mjs`. |
| `/privacy` | static server page, English only | privacy policy. Required by **Meta App Review** for the WhatsApp app ("Buy Like Local"): the app's Privacy Policy URL is `/privacy` and its Data Deletion URL is `/privacy#data-deletion` — keep that anchor id stable. Legal copy is deliberately outside the EN/ES/PT i18n (one canonical version). Linked from the landing footer nav. |
| `/en/online-shopping-in-argentina`, `/pt/compras-online-na-argentina`, `/es/compras-online-en-argentina` | static server page | guide: online shopping in Argentina, for people who don't know MercadoLibre yet. See [Guide pages](#guide-pages-and-faq-hubs). |
| `/en/buy-on-mercadolibre-as-a-foreigner`, `/pt/comprar-no-mercadolibre-sendo-estrangeiro`, `/es/comprar-en-mercadolibre-siendo-extranjero` | static server page | guide: MercadoLibre without a DNI |
| `/en/mercado-pago-for-tourists`, `/pt/mercado-pago-para-turistas`, `/es/mercado-pago-para-turistas` | **308 redirect** (`redirects()` in `next.config.mjs`) | removed guides → the MercadoLibre guide of the same language, query string kept. See [No Mercado Pago](#no-mercado-pago). |
| `/en/send-a-gift-in-buenos-aires`, `/pt/presente-para-alguem-em-buenos-aires`, `/es/regalo-para-alguien-en-buenos-aires` | static server page | guide: a gift for someone in Buenos Aires, bought by someone abroad. See [Guide pages](#guide-pages-and-faq-hubs). |
| `/en/faq`, `/pt/faq`, `/es/faq` | static server page | FAQ hubs, 10 questions each, with FAQPage JSON-LD |
| `/api/clicks` | route handler, `runtime: nodejs` | paid-click code proxy into the CRM (`/api/internal/ad-clicks`). See [whatsapp-ref.md](whatsapp-ref.md). |
| `/api/r/tap` | route handler, `runtime: nodejs` | logs a tap on the referral landing's WhatsApp button as a CRM click of kind `WHATSAPP_TAP` (the CRM's 5-minute tap window). See [referrals.md](referrals.md#the-whatsapp-handoff). |
| `/robots.txt`, `/sitemap.xml` | `app/robots.ts`, `app/sitemap.ts` | crawler rules and the page list. See [operations.md](operations.md#seo). |

`/r/[code]` sets `dynamic = "force-dynamic"` and `revalidate = 0` deliberately — the page must
render per-request to log the click and read live partner data.

## The landing (`app/page.tsx`)

One client component. Language state lives here and is threaded into every section.

Sections, in order — each carries a `data-section` or `id` used for scroll tracking:

`hero` → `how-it-works` → `services` → `testimonials` → `about` → `faq` → `final-cta` → footer.

Layout details that exist for a reason:

- The hero uses **`min-h-dvh`, not `min-h-screen`** — mobile Safari sizes `vh` against the
  viewport *without* the URL bar, so `min-h-screen` overflows there.
- Mobile `py-10` / `text-4xl` / `text-2xl` for h1 and echo; desktop `md:py-20` / `md:text-7xl` /
  `md:text-5xl`.
- `bg-card/30` on alternating sections gives subtle teal warmth over the obsidian background.
  Intentional, not a leftover.
- `overflow-clip` on hero and final CTA contains the decorative blur elements.

### Scroll instrumentation

Two independent trackers, both firing GA4 events via `trackEvent`:

- **Section views** — an `IntersectionObserver` over the section ids, deduped by a
  `useRef(new Set())` so each section reports once per page load.
- **Scroll depth** — percentage thresholds, deduped the same way.

FAQ accordion expansion also fires an event, carrying the question text truncated to 100 chars.

### WhatsApp links and FAQ schema

- The four WhatsApp links use `useWhatsAppLink(t.waLink)`: the hand-written pre-filled message plus
  the visitor's `(ref XX)` — see [whatsapp-ref.md](whatsapp-ref.md).
- The landing renders its own **FAQPage JSON-LD**, built from `translations.en.faq.items` (English
  is what the page server-renders), next to the FAQ section. It used to be a hand-written copy in
  `app/layout.tsx` that had drifted from the visible FAQ and was printed on every route.
- **The FAQ names no payment method** (decision of 2026-11-09, `campaigns/2026-11-08/decisiones.md`
  #6): "How does payment work?" says we send a payment link in the chat and you always see the
  exact total before paying — in all three languages, no PayPal. `e2e/faq-jsonld.spec.ts` checks
  the copy and the rendered accordion in EN/ES/PT. As a second guard, any question that mentions
  an `UNCONFIRMED_CLAIMS` term (`lib/faq.ts`, today PayPal) is left out of the JSON-LD.

The dedupe sets are refs, not state, on purpose: re-rendering on every scroll event would be
disastrous.

## Components

| Component | Notes |
|---|---|
| `chat-widget.tsx` | floating chat bubble → iframe to the CRM. See below. |
| `guide/chat-button.tsx` | the guides' "No WhatsApp? Chat here" button: sets the page language, then opens the widget |
| `cookie-banner.tsx` | consent; drives GA4 consent mode ([operations.md](operations.md#consent-mode)). Where it sits: [below](#the-cookie-banner). |
| `prevent-pull-to-refresh.tsx` | suppresses the mobile pull-to-refresh gesture |
| `theme-provider.tsx` | present, but the site is always dark — no toggle is exposed |
| `ads/AdSquare.tsx`, `ads/AdVertical.tsx` | ad-creative render targets, not part of the live page |
| `ui/**` | shadcn/Radix primitives, mostly untouched |

### The chat widget

`components/chat-widget.tsx` embeds `https://concierge-crm.vercel.app/chat` in a 420px-wide iframe
popup (override with `NEXT_PUBLIC_CHAT_URL`; the CRM URL is a hardcoded fallback).

Every one of these is load-bearing, and most were bug fixes:

- **Scroll-based reveal** — hidden (`opacity: 0`, `pointerEvents: none`) until the user scrolls
  past 70% of viewport height, then a 300ms ease-out.
- **Backdrop is conditionally rendered** (`{open && …}`), not just hidden. A full-viewport
  `fixed inset-0` element left in the DOM blocks touch scrolling on iOS Safari **even with
  `pointer-events: none`**, because the compositor doesn't honour it on layers created by
  `transition` / `transform` / `willChange`.
- **Popup uses `visibility: hidden`** when closed, not only `opacity`/`pointer-events` — iOS
  respects `visibility` for hit-testing far more reliably.
- **Body scroll lock** — `document.body.style.overflow = "hidden"` while open, restored on close.
- **Language sync** — the iframe gets `postMessage({type:"set-lang", lang})` on load and on every
  language change. It's on a different origin, so it cannot read this site's `localStorage`.
- **The ad travels in the address.** For the same reason, the iframe's `src` and the "Open in new
  tab" link carry the five `utm_*` of the stored visit (`chatUrlForVisit` in `lib/site-tap.ts`), and
  nothing else: no `fbclid`, no `gclid`, no landing page. The CRM saves them on the conversation. A
  visit without `utm_*` gets the bare address.
- **The `src` is set once, after mounting.** The visit is in `localStorage`, so the server can't
  render it, and changing it later reloads the conversation. That is why the iframe isn't in the
  server's HTML, and why `<AttributionCapture />` goes before `<ChatWidget />` in `app/layout.tsx`: it
  stores the visit that the widget reads.
- Page CTAs open it with `window.dispatchEvent(new CustomEvent("open-chat"))`, which also forces
  `revealed = true` so a CTA above the fold still works.
- Iframe height: `min(540px, calc(100dvh - 210px))`, floor 300px.
- **No `sandbox` on the iframe.** Without `allow-popups`, tapping a photo in the chat doesn't open it.

**The chat itself is not in this repo.** The page inside the iframe is `frontend/app/chat/page.tsx` in
`concierge-crm`: the composer, its two photo buttons (gallery and, on phones, camera) and every error
message change there, and need no deploy here. The photo buttons are file inputs, so the
`camera=()` of our `Permissions-Policy` doesn't block them; it would block a camera opened with
`getUserMedia`. `e2e/chat-photo.spec.ts` checks that the widget lets a photo be picked and opened.

**The iOS rule, generalised:** never leave a fixed-position overlay in the DOM while hidden. Use
conditional rendering or `visibility: hidden`, and avoid `willChange: "transform"` on fixed
elements.

### The cookie banner

`components/cookie-banner.tsx` is a bar at the bottom of the screen, except on **the guides below
`md`**, where the ads land: there the big WhatsApp button ends at the bottom edge of the first screen,
and a bottom bar covers it however thin it is. On those it is a one-row strip in the empty 48px
between the header and the text. When the page scrolls, the strip rises with the header and stays at
the top edge.

- It depends on the guide's layout: the header's 65px (`h-16` plus the border) and the `py-12` of
  `<main>` in `guide-page.tsx`. Change either and check the strip.
- It has to be the first box in `<body>` (`app/layout.tsx`), or it doesn't stick.
- With the chat open it stays behind the chat's backdrop, so a tap beside the panel closes the chat
  instead of accepting the cookies.

`e2e/cookie-consent.spec.ts` compares rectangles on three phone sizes. Don't check this with
`elementFromPoint`: the banner lets clicks through, so it answers with the button that nobody can see.

## Guide pages and FAQ hubs

Fifteen static pages under `/en/*`, `/es/*` and `/pt/*` (four guides and the FAQ hub, in three languages), written to be found and quoted by ChatGPT
search, Bing and Google: the first paragraph answers the question directly, then "how it works" in steps, a
couple of short sections, 4–6 FAQ items, and the WhatsApp CTA.

| File | What |
|---|---|
| `lib/content/guides.ts` | every page's copy, metadata, `updated` date and WhatsApp sentence; `GUIDE_UI` strings |
| `lib/content/faq-items.ts` | the FAQ question pool (EN/ES/PT, same ids) and the 11 ids of the hubs |
| `lib/faq.ts` | publish guard, self-link removal, FAQPage JSON-LD builders |
| `components/guide/guide-page.tsx` | the one layout all fifteen pages use, plus `guideMetadata()` (canonical, hreflang for every language + x-default = EN, OG) |
| `components/whatsapp-button.tsx` | the CTA with the ref |
| `app/{en,es,pt}/<slug>/page.tsx` | three-line route files |

Why outside `lib/translations.ts`: each language has its own URL and the copy is long-form. Same
reasoning as `/privacy`.

**`lang`**: the root layout's `<html lang="en">` can't change per route (it would take one root
layout per language, i.e. moving every route into route groups, or reading the path from a header,
which makes every page dynamic). So each page wraps its content in a `<div lang>` — `pt-BR` and
`es-AR` — and declares its language through hreflang and `og:locale`.

**The online-shopping guides** (`/en/online-shopping-in-argentina`, `/pt/compras-online-na-argentina`,
`/es/compras-online-en-argentina`, decision 8 of 2026-11-09) are for the traveler who wants to buy
something online and doesn't know MercadoLibre: the first lines say that in Argentina most online
shopping happens on MercadoLibre, that it asks for an Argentine DNI, and that we buy for you; the
last section of the body links to the MercadoLibre guide of the same language (`link` on a
section; `e2e/guides-i18n.spec.ts` checks it). Google's
"Compras" ad groups land here, so the slugs are fixed. **Amazon** may only appear as a neutral
comparison ("the way you'd use Amazon at home") — never say or imply that Amazon doesn't deliver to
or operate in Argentina; `e2e/faq-jsonld.spec.ts` rejects any other sentence that names it. Their
FAQ adds one question to the pool, `where-shop-online`, which is not on the hubs (they stay at 11).

**The gift guides** (`/en/send-a-gift-in-buenos-aires`, `/pt/presente-para-alguem-em-buenos-aires`,
`/es/regalo-para-alguien-en-buenos-aires`, added 2026-12-15) are for someone **abroad** who wants to
give something to a friend or family member **in Buenos Aires** (BRAND.md's "waiting for them"
audience). Google's and Meta's gift ads land here, so the slugs are fixed. They run all year: no season
is named and no date promised; the page asks for the date the visitor has in mind and says timing is
answered before paying (FAQ `timing`). `e2e/guides-i18n.spec.ts` checks it. The last section links to the
online-shopping guide of the same language.

**The Spanish pages** (`/es/*`, added on 2026-11-09 for the campaigns, which now run in EN, ES and PT)
are for **Spanish-speaking foreigners in Argentina** — Uruguayans, Chileans, Colombians, Spaniards —
not for Argentines, who don't have the problem. The slugs are fixed: Google Ads (ad group ML-ES) and
ChatGPT Ads already point at them. Copy rules on top of the ones below: rioplatense voseo
("podés", "mandanos"), as in BRAND.md's ES tagline ("Encargate de disfrutar") and the landing's ES
copy; always "DNI argentino" (a Spaniard has a DNI too); "te espera donde te quedes" as the
fulfilment line (BRAND.md's approved phrasing). Their hreflang is plain `es`, so they serve every
Spanish speaker.

**FAQ rules** (enforced by `e2e/faq-jsonld.spec.ts`):

- Questions phrased as a traveler types them into ChatGPT. The direct answer (`answer`) is the
  first one or two sentences, **40–60 words**, without selling; then an optional `detail` and a
  link to the page that explains it (dropped automatically on that same page).
- Answers are **always visible** (no accordion): the FAQPage JSON-LD is built from the same objects
  and must match the page text exactly. The JSON-LD answer carries the link as an `<a>`.
- Exactly one FAQPage per page; 10 questions on each hub (12 until decision 10 removed the
  Mercado Pago one, 11 until the two ticket questions left on 2026-12-17 — don't pad it back), 4–6
  on each guide.
- **TODOs**: anything not yet confirmed goes in the item's `todo` field (`"TODO(gaston): …"`), which
  is never rendered — the visible answer is an interim one that is safe to publish. As a second
  guard, an item whose *visible* text contains `TODO` is neither rendered nor put in the JSON-LD.
  List them with `grep -rn "TODO(gaston)" lib/content`.

**Claims** (session brief + `BRAND.md`): the 10–20% fee, "quote before you pay, nothing charged
until you approve", "waits for you where you're staying", returns/claims handled — all already on
the site. Never: PayPal or any payment method, delivery times or dates, ticket availability,
response times, DNI/bank help. The pages say what we *don't* do (QR payments, transfers, currency
exchange, paperwork).

**Language versions**: pages with the same `topic` (`online-shopping`, `mercadolibre`,
`gifts`, `faq`) are the same page in each language of `GUIDE_LANGS`. From that one key come the hreflang
alternates of each page (`hreflangPaths()`: every language + `x-default` = English), the sitemap's
alternates and the header's language switch (`EN | ES | PT` codes like the landing's toggle, but links,
since each language has its own URL; the current one is `aria-current="page"`). A topic missing
in a language, or present twice, fails the build (check at the end of `guides.ts`), because
hreflang that isn't reciprocal is ignored by Google. `e2e/guides-i18n.spec.ts` checks canonical,
hreflang, `lang`, the switch and the sitemap for every page in the content file.

**Header on phones**: below `sm` the header's WhatsApp button is icon-only (`iconOnlyOnMobile` on
`WhatsAppButton`; "WhatsApp" stays as its `aria-label`, like the landing's header) and the logo
caps at 32px high, so logo + `EN | ES | PT` + button fit in 320px. With the full "WhatsApp" label
the header was 411px wide and mobile browsers zoomed the whole page out. When checking this, compare
`scrollWidth` with the *device* width: on a mobile viewport `innerWidth` grows with the content, so
`scrollWidth > innerWidth` never fires.

**Web chat on the guides**: the hero and the final CTA pair the WhatsApp button with an outlined
`ChatButton` (`components/guide/chat-button.tsx`, copy `GUIDE_UI[lang].chatCta`, same as the
landing's "No WhatsApp? Chat here"). It sends the page's language to the widget (`lang-change`)
before `open-chat`, since a guide's language comes from its URL, not `localStorage`. GA4 event
`chat_open` with `location` `guide_hero` / `guide_final_cta`. `e2e/guide-chat.spec.ts` checks both
buttons, that the panel opens on every guide, and the chat's address.

**Adding a page**: add a `GuideContent` to `lib/content/guides.ts` in every language, all with the
same `topic`, create the three-line route files, and add the paths to
`GUIDES` in `e2e/faq-jsonld.spec.ts`. The sitemap and the footer links pick it up from the content
file. When you edit a page, bump its `updated` date — it is shown on the page and is the sitemap's
`lastModified`.

Not linked from the landing yet (to keep this PR off `app/page.tsx` while #13 rewrites it): they
are reachable through the sitemap and link to each other. Add them to the landing footer after #13.

### No Mercado Pago

Decision 10 (2026-11-10, `campaigns/2026-11-08/decisiones.md`): **Concierge doesn't do Mercado Pago
for tourists.** The guides `/en/mercado-pago-for-tourists`, `/pt/mercado-pago-para-turistas` and
`/es/mercado-pago-para-turistas` were deleted (EN/PT had been live since PR #33) and the FAQ
question "How do I use Mercado Pago as a tourist?" left the pool (the hubs had 11 questions until the ticket ones also left, 2026-12-17).
The three URLs answer a **308** to the MercadoLibre guide of the same language (`redirects()` in
`next.config.mjs`), keeping the query string so `utm_*`/`gclid` — and the WhatsApp ref — survive an
old ad or bookmark.

What may still mention Mercado Pago: only statements that we *don't* do it (the `dni-bank-help`
answer: "doesn't handle DNI, residency, bank or Mercado Pago paperwork"). Never as a service, a
guide, a payment method or a keyword — the site-wide metadata in `app/layout.tsx` lost the
"Mercado Pago tourist" keyword and the `Service` JSON-LD's "Payment via Mercado Pago, bank transfer,
or crypto" and "handle QR payments" (in Argentina, QR payments are Mercado Pago's).
`e2e/no-mercado-pago.spec.ts` checks the redirects, that no route or link points at
`/*/mercado-pago*`, and that on every sitemap page (visible text, `<title>`/`<meta>`, JSON-LD) and in
`translations.ts` any sentence naming Mercado Pago is one of the allowed "we don't" sentences.

## i18n

`lib/translations.ts` exports `translations: Record<Lang, LangConfig>` with
`type Lang = "en" | "es" | "pt"`. No i18n library — a plain typed object.

Detection order: `localStorage("concierge-lang")` → `navigator.language` → **`en`**.

`LangConfig` covers `waLink`, `header.cta`, `hero{h1,h1Echo,subtitle,cta,chatCta}`,
`howItWorks{title,steps[]}`, `services{title,items[]}`, `testimonials.title`,
`about{title,body,contact}`, `faq{title,items[{q,a}]}`, `finalCta{h2,subtitle,cta,chatCta}`,
`footer{tagline,linkLabels[],legal}`.

Two things to know:

- **`waLink` is per-language** — each carries its own URL-encoded pre-filled WhatsApp message. When
  you change the business number, change it in all three.
- **Testimonials are always English** and are *not* in `LangConfig`. They're quotes from foreign
  tourists; translating them would be fabricating them. Don't add them to the translation object.

Adding a field means adding it to `LangConfig` and to all three language objects — TypeScript will
tell you if you miss one, which is the whole reason it's a typed record.

## Copy constraints

The brand's scope rules are in `../BRAND.md` (canonical) and mirrored in the `cmo-concierge`
skill. The two that bite when writing landing copy:

- ✅ In scope: **physical products** (we buy them for you; bulky items too, without
  install/assembly). Gifts bought from abroad for someone in BA are in the audience ("waiting for
  them").
- 🚫 **No event tickets on the site** (2026-12-17): Google Ads limits every ad of a site that
  sells tickets unless it holds Google's ticket-reseller certification, and both campaigns were
  limited for it. The three Ticketek/Passline guides redirect (308) to the online-shopping guide
  of the same language, and `e2e/no-tickets.spec.ts` fails on any new mention. Tickets can still
  be handled in the chat; they just aren't advertised on concierge.com.ar.
- ⚠️ **Reservations only as a loss leader** (BRAND.md ruling 2026-09-15): never a differentiator,
  never "guaranteed table" — no landing copy built around "te conseguimos mesa".
- ❌ Out of scope: general "any experience" fixing, food delivery, currency exchange,
  DNI/bank/migration help.

The real barrier being sold against is the local **account/identity**, not just the foreign card.
