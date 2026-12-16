# Operations

Env vars, analytics, CI, deploy.

## Local dev

```bash
npm install
npm run dev     # port 3001
```

Port 3001, not 3000 — the CRM frontend owns 3000, and both often run at once.

The site works with **no env vars at all**: the chat widget falls back to the production CRM URL,
KV becomes a no-op, and `/r/[code]` renders its generic fallback. Only the referral path needs
configuration.

## Env vars

| Var | Scope | Required | Purpose |
|---|---|---|---|
| `CRM_API_URL` | server | **yes, for referrals and order tracking** | CRM API Gateway base URL; also used by `/api/clicks` and `/track/[id]`. **No trailing slash.** |
| `INTERNAL_API_TOKEN` | server | **yes, for referrals and order tracking** | shared secret; must equal SSM `/buy-like-local-prod/INTERNAL_API_TOKEN`; also used by `/api/clicks` and `/track/[id]` |
| `NEXT_PUBLIC_CHAT_URL` | client | no | chat iframe URL; falls back to `https://concierge-crm.vercel.app/chat` |
| `KV_REST_API_URL` | server | no | injected by Vercel when the KV integration is connected |
| `KV_REST_API_TOKEN` | server | no | same |
| `NEXT_PUBLIC_GOOGLE_ADS_ID` | client | no | Google Ads tag, `AW-123456789` (Google Ads → Goals → Conversions → the action → Tag setup). Configured on the existing gtag.js. |
| `NEXT_PUBLIC_GOOGLE_ADS_WHATSAPP_LABEL` | client | no | label of the Google Ads conversion action `whatsapp_click` (the part after `AW-…/` in its `send_to`). Without it the tag loads but no conversion fires. |
| `NEXT_PUBLIC_OPENAI_PIXEL_ID` | client | no | ChatGPT Ads Measurement Pixel id (ads.openai.com → Ads Manager → Conversions). Without it the pixel isn't loaded at all. Its format isn't documented, so it isn't validated — it is JSON-encoded into the snippet. |
| `BING_SITE_VERIFICATION` | server | no | the `content` of Bing Webmaster Tools' `msvalidate.01` meta tag. Read at build time by `app/layout.tsx` metadata. |

`/api/clicks` (the WhatsApp ref's paid-click proxy, [whatsapp-ref.md](whatsapp-ref.md)) reuses
`CRM_API_URL` and `INTERNAL_API_TOKEN` — no new server variable. Without them it returns `500` and
the buttons fall back to `(ref GS)`.

The four ad-tag variables are **all optional** and each tag is simply absent while its variable is
empty. They end up inside inline scripts, so `lib/marketing.ts` pattern-checks the ones with a
documented format (Google Ads id and label, Bing) — a malformed value disables the tag — and the
OpenAI pixel id is JSON-encoded instead. `NEXT_PUBLIC_*` values are inlined at build time, so
changing one needs a redeploy.

`CRM_API_URL` and `INTERNAL_API_TOKEN` are **server-only on purpose** — no `NEXT_PUBLIC_` prefix.
The token must never reach the browser. They're set in Vercel (Production scope) and are in no
committed `.env`.

If either is missing: `/r/[code]` degrades to the generic page, whose WhatsApp button falls back
to our number with `[REF:<code>]` in the message. It logs to the server console with a `[r/[code]]`
prefix.

To pull them locally, authenticate the Vercel CLI once and use `vercel env pull` rather than
copying values by hand.

## Analytics

Four trackers, all wired in `app/layout.tsx`:

| | ID | Loaded |
|---|---|---|
| Google Analytics 4 | `G-JK2YHFCTCD` | `next/script`, `afterInteractive` |
| Meta Pixel | `1026927867018922` | `afterInteractive`, fires `PageView` on load |
| Vercel Analytics | — | `<Analytics />` from `@vercel/analytics/next` |
| Vercel Speed Insights | — | `<SpeedInsights />` from `@vercel/speed-insights/next`; reports Core Web Vitals, data only flows from Vercel deployments |

> The Meta Pixel block still carries a `{/* replace TODO_PIXEL_ID with actual pixel ID */}`
> comment. The ID **is** set — the comment is stale.

### Consent mode

GA4 runs in consent mode with two `gtag('consent','default',…)` calls:

1. Region-scoped **denied** for 29 EEA/EU countries, with `wait_for_update: 500`.
2. Global **granted** for everyone else.

Order looks wrong but isn't: Google gives region-specific defaults precedence over the
region-less one, so EU visitors stay denied until they accept. Non-EU is opt-out by default.

`components/cookie-banner.tsx` persists the choice in `localStorage("cookie_consent")` and issues
`gtag('consent','update',…)` on accept. Declining stores `"denied"` and does not update — the
defaults already cover it.

The banner also drives the ChatGPT Ads pixel within the same visit: accept →
`oaiq('consent', true)`, decline → `oaiq('consent', false)` (no more events, and its cookies are
deleted). On later visits a stored `"denied"` sets consent to false before `init`. A visitor who
hasn't chosen yet keeps the pixel's default (`true`), like Google outside the EEA.

### Custom events

`lib/analytics.ts` exports a single helper:

```ts
trackEvent(event: string, params?: Record<string,string>)
```

It's a no-op when `window.gtag` is absent, so it's safe to call before consent or during SSR.

Events currently fired: `section_view` per landing section, scroll-depth thresholds, `faq_expand`
(with the question truncated to 100 chars), `cookie_consent` (`accept`/`decline`),
`whatsapp_click` (`location`, and `ref` on the guide pages) on every WhatsApp button, and
`fbq('track','Contact', …, {eventID})` on every WhatsApp tap (with the site tap beacon — see
[whatsapp-ref.md](whatsapp-ref.md#site-taps--attribution-without-a-ref)). The Meta `Lead` is no
longer fired by the browser: the CRM sends it by Conversions API when the message arrives.

### Ad tags

`trackEvent("whatsapp_click", …)` is the single hook for WhatsApp conversions: besides the GA4
event, it calls `reportWhatsAppConversion()` (`lib/marketing.ts`), which sends

| Platform | Call | Needs |
|---|---|---|
| Google Ads | `gtag('event','conversion',{send_to:'AW-…/<label>'})` | `NEXT_PUBLIC_GOOGLE_ADS_ID` + `NEXT_PUBLIC_GOOGLE_ADS_WHATSAPP_LABEL` |
| ChatGPT Ads | `oaiq('measure','lead_created',{type:'customer_action'})` | `NEXT_PUBLIC_OPENAI_PIXEL_ID` |

- **Google Ads tag**: no second gtag.js — `app/layout.tsx`'s GA4 inline script adds
  `gtag('config','AW-…')` after the consent defaults, so consent mode covers it too.
- **ChatGPT Ads pixel**: `components/openai-pixel.tsx`, the official snippet verbatim from
  <https://developers.openai.com/ads/measurement-pixel>. If the visitor declined the cookie banner,
  `oaiq('consent', false)` runs before `init`, as the docs require (that also deletes the
  `__oppref`/`__obref` cookies); accepting or declining during the visit updates it too (see
  "Consent mode"). Loaded `afterInteractive` rather than at the top of `<head>`: the
  only event is a WhatsApp tap, well after load, and the stub queues calls until the SDK arrives.
- **Which ChatGPT Ads event**: the standard **`lead_created`**, not a custom `whatsapp_click`. The
  docs say to use a standard event whenever one matches (opening a WhatsApp chat is a lead) and a
  custom one only when none does; custom events are also reported not to be usable as an
  optimisation goal. The custom variant is ready in `lib/marketing.ts`
  (`OPENAI_CUSTOM_WHATSAPP_CLICK`): switching is one line, plus the conversion in Ads Manager.
- Any error in a tag is swallowed: it must never block the WhatsApp link.

### Content Security Policy

The site sends **no CSP** today (see the headers in `next.config.mjs`), so the tags need no
allowlist. If one is added, these hosts must be in it besides GA/Meta:

| Directive | Hosts |
|---|---|
| `script-src` | `https://bzrcdn.openai.com` (ChatGPT Ads pixel), `https://www.googletagmanager.com` |
| `connect-src` | `https://bzr.openai.com`, `https://bzrcdn.openai.com`, `https://www.google.com`, `https://googleads.g.doubleclick.net` |
| `img-src` | `https://bzr.openai.com`, `https://www.google.com`, `https://googleads.g.doubleclick.net` |

The OpenAI hosts are the ones its docs list. If the policy defines `script-src-elem`, add the CDN
there too, and allow the inline snippets with a nonce or hash — not `'unsafe-inline'`.

## SEO

`app/layout.tsx` sets `metadataBase: https://www.concierge.com.ar`, full OpenGraph and Twitter
cards, and injects **two site-wide JSON-LD blocks** in `<head>`: `Organization` and `Service`. The
`Service` offer names no payment method (decision 6) and nothing mentions Mercado Pago or QR
payments (decision 10, 2026-11-10; `e2e/no-mercado-pago.spec.ts` checks every page's metadata and
JSON-LD). Nor food delivery: it's out of scope in `BRAND.md`, so the site description, the keywords
(no "PedidosYa") and the `Service` description don't offer it. `e2e/no-food-delivery.spec.ts` checks
every sitemap page's visible text, metadata and JSON-LD, allowing only the FAQ's "we don't do food
delivery" sentence.

**FAQPage is per page, never in the layout** (the layout renders on every route, and a FAQPage
must match the FAQ visible on its own page):

- `/` renders one built from `translations.en.faq.items` (`app/page.tsx`). Since 2026-11-09 the
  visible FAQ names no payment method (the payment answer says "payment link", no PayPal), so all
  seven questions are in it. The guard stays: a question that mentions an `UNCONFIRMED_CLAIMS` term
  (`lib/faq.ts`, today PayPal) is left out, because structured data is what ChatGPT and search
  engines quote.
- `/en/*`, `/es/*` and `/pt/*` render one built from the same objects as their visible FAQ
  (`components/guide/guide-page.tsx`, rules in [pages.md](pages.md#guide-pages-and-faq-hubs)).
- `e2e/faq-jsonld.spec.ts` checks shape, count and text identity. Before a big content change, also
  paste the URLs into validator.schema.org.

### robots.txt and sitemap.xml

- `app/robots.ts`: explicit `Allow: /` groups for **OAI-SearchBot**, **ChatGPT-User** and
  **Bingbot**, plus `*`. A crawler that matches a named group ignores `*`, so each group repeats the
  same Disallow list — only `/api/`. GPTBot (training) isn't named and falls
  under `*`.
- `app/sitemap.ts`: `/`, the nine guides and three FAQ hubs (EN/ES/PT) and `/privacy`, with hreflang alternates
  and their **real** last-modified dates (guides: `updated` in `lib/content/guides.ts`; `/` and
  `/privacy`: constants in the file — bump them when those pages change). Not listed: `/r/*`,
  `/track/*`, `/payment-success`.

### Redirects

`next.config.mjs` → `redirects()`, all permanent (308), query string kept by Next:

| From | To | Why |
|---|---|---|
| `/en/mercado-pago-for-tourists` | `/en/buy-on-mercadolibre-as-a-foreigner` | decision 10 (2026-11-10): no Mercado Pago for tourists |
| `/pt/mercado-pago-para-turistas` | `/pt/comprar-no-mercadolibre-sendo-estrangeiro` | same |
| `/es/mercado-pago-para-turistas` | `/es/comprar-en-mercadolibre-siendo-extranjero` | same (never deployed, but the slug was in campaign plans) |

Tested in `e2e/no-mercado-pago.spec.ts`. Once Bing/Google have dropped the old URLs, the redirects can
stay at no cost; don't reuse the slugs.

### Bing Webmaster Tools

ChatGPT search leans on Bing's index. Verification uses the meta-tag method:
`BING_SITE_VERIFICATION` → `<meta name="msvalidate.01">` on every page (`verification` in the
layout metadata). After it's deployed: add the site in Bing Webmaster Tools, verify, and submit
`https://www.concierge.com.ar/sitemap.xml`.

## CI — `.github/workflows/ci.yml`

Runs on PRs to `main` and on pushes to `main`.

| Job | Does |
|---|---|
| `build` | `next build` |
| `e2e` | Playwright, everything under `e2e/` (landing smoke, privacy, tracking, the WhatsApp ref, the FAQ JSON-LD, no Mercado Pago / food delivery claims). Pinned to `ubuntu-24.04` — Playwright has no Chromium for 26.04 yet. Locally, `E2E_PORT=<port> npm run test:e2e` when `:3001` is taken by another checkout (otherwise `reuseExistingServer` silently tests that one). Playwright also starts `e2e/mock-crm.mjs` on `:3998` (`E2E_MOCK_CRM_PORT`) and hands the dev server `CRM_API_URL`/`INTERNAL_API_TOKEN` pointing at it, for the CRM-backed `/track` tests — a reused dev server lacks those, so use a fresh `E2E_PORT` locally. |
| `e2e-coverage` | **warn only** — sticky PR comment when product code changed without an e2e test |
| `docs-coverage` | **warn only** — sticky PR comment when product code changed without a `docs/` update |

The two `*-coverage` jobs always succeed. **Do not add them to Required Status Checks** — that
would turn a nudge into a block. Both are PR-only (`if: github.event_name == 'pull_request'`).

`FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: "true"` is set workflow-wide, ahead of GitHub's Node 20
removal on 2026-09-16.

Every action is also pinned to a major that ships Node 24 itself, so the flag is a no-op today. An
action still on a Node 20 major shows up as a "Node.js 20 is deprecated" annotation on the run:
bump it to the first major whose `action.yml` says `using: node24`. Two pins are deliberate:
`actions/checkout` stays on **v5** (from v6 it keeps the token in a separate credentials file, and
`palmera-deploy` `git push`es with the token checkout persisted, a path that only runs after a merge
to `main`), and `actions/ai-inference` on **v2** (v3 drops the `max-completion-tokens` and
`temperature` inputs the deploy-summary step passes). This is the action runtime only: the Node
that builds the site is `setup-node`'s `node-version`.

The `build` job checks out with `fetch-depth: 0` so the deploy-summary step can list the push's
commits; it uses GitHub Models via the built-in `GITHUB_TOKEN` (free, no API key), which is why
the workflow requests `models: read`.

## Deploy

**Vercel**, on push to `main`. No deploy step in Actions — CI only validates.

Domain: `www.concierge.com.ar` (also `concierge.com.ar`). Both are in the CRM backend's
`allowedOrigins`.

### `palmera.deploy`

When **`uvolman`** merges a PR to `main`, the `palmera-deploy` job in `ci.yml` (push only, after
`build` passes, i.e. as Vercel deploys that commit) records the deploy in `palmera.deploy` at the
repo root:

```
commit=<full hash of the merge commit>
date=<merge time, UTC, ISO 8601>
```

- **Why a PR and not a push:** the `main protegida` ruleset requires a PR and has no bypass actors.
  `scripts/palmera-deploy.sh` rebuilds the `chore/palmera-deploy` branch on top of the latest
  `main`, commits as Gaston Harari, force-pushes it and opens the PR, or edits the one already
  open. There is only ever one, carrying the latest deploy.
- **Token:** pushed and opened with the `PALMERA_GH_TOKEN` secret, a fine-grained token of
  `gastonharari` (Contents + Pull requests read/write). That puts the PR in the owner's name, and,
  unlike `GITHUB_TOKEN`, its push triggers CI. Missing secret → the job fails at "Validate required
  secrets"; `build`, `e2e` and the Discord notice are unaffected.
- **No loop:** merging the palmera PR is a push by someone other than `uvolman`, so the job skips.

Same job and script in `concierge-crm` and `buy-like-local`. Offline tests (stubbed `gh`, bare
local origin): `bash scripts/palmera-deploy.test.sh`, run by the `build` job on PRs.

### Verification is blocked for automated agents

The deployment sits behind **Vercel SSO + PIN**, and Vercel's Bot Protection returns `403` to
datacenter IPs — including GitHub Actions runners. So:

- An agent cannot open the deployed site to check a visual change.
- The CRM's hourly `health-check.yml` treats the landing check as **informative only** for exactly
  this reason; a `403` there is expected, not an outage.

To verify production, either hand the commands to a human on a residential connection, or add a
Vercel firewall bypass rule (secret header) and send it in the request.

Locally, verify with `npm run dev` on :3001 instead.
