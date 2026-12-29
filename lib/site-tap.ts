// Site tap — tells the CRM (and Meta) that a visitor pressed a WhatsApp button, with no code in the
// prefill. The CRM gives the tap to the next conversation that opens within 10 minutes and sends
// Meta a Conversions API Lead with this tap's cookies. CRM docs/traffic-sources.md, "Site taps and
// the Meta Lead"; this repo's docs/whatsapp-ref.md, "Site taps".
//
// On every WhatsApp tap (lib/analytics.ts → trackEvent("whatsapp_click")):
//   1. fbq('track', 'Contact', …, { eventID: <tap id> }) — the browser only knows of a tap, never
//      of a sent message, so the pixel fires Contact. The Lead comes from the CRM.
//   2. a beacon to /api/wa-tap with the tap id, _fbp, _fbc, the visit's UTMs, referrer and page.
//      The route adds IP, user agent and the time server-side and forwards it to the CRM.
//
// The visit (`concierge-visit`, 90 days) is captured on landing by captureVisit(): the first page,
// the external referrer, utm_* and fbclid. A later landing with utm_* or fbclid replaces it.
// Every storage/cookie access is wrapped: a broken tap log must never break a WhatsApp button.

import { ATTRIBUTION_TTL_MS, uuidv4 } from "@/lib/wa-ref"

export const SITE_TAP_ENDPOINT = "/api/wa-tap"
const VISIT_KEY = "concierge-visit"
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const
const URL_MAX = 2048
const FIELD_MAX = 256

export type StoredVisit = {
  landing_url: string
  referrer?: string
  fbclid?: string
  /** ms epoch when the fbclid was seen — the _fbc's creation time. */
  fbclid_at?: number
  expires_at: number
} & Partial<Record<(typeof UTM_KEYS)[number], string>>

export type SiteTapPayload = {
  id: string
  location?: string
  page_url?: string
  referrer?: string
  landing_url?: string
  fbp?: string
  fbc?: string
} & Partial<Record<(typeof UTM_KEYS)[number], string>>

// ─── Pure helpers (unit-tested in e2e/site-tap.spec.ts) ─────────────────────────────────────────

/** Meta's _fbc format for an fbclid: fb.<subdomain index>.<creation ms>.<fbclid>. */
export function fbcFromFbclid(fbclid: string, atMs: number): string {
  return `fb.1.${Math.floor(atMs)}.${fbclid}`
}

/** A cookie's value from a document.cookie string, or undefined. */
export function cookieValue(cookies: string, name: string): string | undefined {
  for (const part of cookies.split(";")) {
    const i = part.indexOf("=")
    if (i < 0) continue
    if (part.slice(0, i).trim() === name) {
      const v = part.slice(i + 1).trim()
      try {
        return decodeURIComponent(v) || undefined
      } catch {
        return v || undefined
      }
    }
  }
  return undefined
}

/**
 * What a landing on `href` (coming from `referrer`) stores as the visit, or null to keep the
 * stored one. A URL with utm_* or fbclid always replaces it; a plain page only fills an empty one.
 * The referrer is kept only when it is another site (our own pages say nothing about the source).
 */
export function visitFromLanding(
  href: string,
  referrer: string,
  stored: StoredVisit | null,
  now: number,
): StoredVisit | null {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return null
  }
  const p = url.searchParams
  const utm: Partial<Record<(typeof UTM_KEYS)[number], string>> = {}
  for (const k of UTM_KEYS) {
    const v = p.get(k)?.trim()
    if (v) utm[k] = v.slice(0, FIELD_MAX)
  }
  const fbclid = p.get("fbclid")?.trim() || undefined
  const marked = fbclid !== undefined || Object.keys(utm).length > 0
  if (!marked && stored) return null

  let ref: string | undefined
  try {
    if (referrer && new URL(referrer).host !== url.host) ref = referrer.slice(0, URL_MAX)
  } catch {
    ref = undefined
  }
  return {
    landing_url: `${url.pathname}${url.search}`.slice(0, URL_MAX),
    ...(ref ? { referrer: ref } : {}),
    ...utm,
    ...(fbclid ? { fbclid, fbclid_at: now } : {}),
    expires_at: now + ATTRIBUTION_TTL_MS,
  }
}

/** The body of a tap: the visit, the cookies, the page and the button. Empty fields are left out. */
export function siteTapPayload(opts: {
  id: string
  location?: string
  pageUrl?: string
  visit: StoredVisit | null
  cookies: string
}): SiteTapPayload {
  const { visit } = opts
  const body: SiteTapPayload = { id: opts.id }
  if (opts.location) body.location = opts.location.slice(0, FIELD_MAX)
  if (opts.pageUrl) body.page_url = opts.pageUrl.slice(0, URL_MAX)
  if (visit?.referrer) body.referrer = visit.referrer
  if (visit?.landing_url) body.landing_url = visit.landing_url
  for (const k of UTM_KEYS) if (visit?.[k]) body[k] = visit[k]
  const fbp = cookieValue(opts.cookies, "_fbp")
  if (fbp) body.fbp = fbp.slice(0, FIELD_MAX)
  // The pixel writes _fbc itself when the page had an fbclid; build it when it didn't (blocked
  // pixel, or the fbclid was on an earlier page).
  const fbc =
    cookieValue(opts.cookies, "_fbc") ??
    (visit?.fbclid ? fbcFromFbclid(visit.fbclid, visit.fbclid_at ?? Date.now()) : undefined)
  if (fbc) body.fbc = fbc.slice(0, FIELD_MAX)
  return body
}

/**
 * The web chat's address with the visit's utm_* and nothing else (no click ids, no landing page): the
 * CRM's /chat saves them on the conversation. Without utm_* it is `base`, untouched.
 */
export function chatUrlForVisit(base: string, visit: StoredVisit | null): string {
  let url: URL
  try {
    url = new URL(base)
  } catch {
    return base
  }
  let tagged = false
  for (const k of UTM_KEYS) {
    const v = visit?.[k]
    if (!v) continue
    url.searchParams.set(k, v)
    tagged = true
  }
  return tagged ? url.toString() : base
}

// ─── Browser side ────────────────────────────────────────────────────────────────────────────────

export function readVisit(now = Date.now()): StoredVisit | null {
  try {
    const raw = window.localStorage.getItem(VISIT_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as StoredVisit
    if (typeof v?.expires_at !== "number" || v.expires_at <= now || typeof v.landing_url !== "string") {
      window.localStorage.removeItem(VISIT_KEY)
      return null
    }
    return v
  } catch {
    return null
  }
}

/** Called on every page (components/attribution-capture.tsx). */
export function captureVisit(href: string, referrer: string, now = Date.now()): void {
  try {
    const next = visitFromLanding(href, referrer, readVisit(now), now)
    if (next) window.localStorage.setItem(VISIT_KEY, JSON.stringify(next))
  } catch {
    // storage blocked — the tap goes without the visit
  }
}

type Fbq = (...args: unknown[]) => void

/**
 * Logs a WhatsApp tap: the pixel's Contact and the beacon to the CRM, sharing one id. Returns the
 * id. Never throws and never waits: the wa.me link opens right away.
 */
export function logSiteTap(location?: string): string | null {
  if (typeof window === "undefined") return null
  let id: string
  try {
    id = uuidv4()
  } catch {
    return null
  }
  try {
    const fbq = (window as unknown as { fbq?: Fbq }).fbq
    fbq?.("track", "Contact", { content_name: "whatsapp", content_category: location ?? "" }, { eventID: id })
  } catch {
    // a pixel error must never block the WhatsApp link
  }
  try {
    const body = JSON.stringify(
      siteTapPayload({
        id,
        location,
        pageUrl: window.location.href,
        visit: readVisit(),
        cookies: document.cookie,
      }),
    )
    let sent = false
    try {
      sent = navigator.sendBeacon?.(SITE_TAP_ENDPOINT, new Blob([body], { type: "application/json" })) ?? false
    } catch {
      sent = false
    }
    if (!sent) {
      fetch(SITE_TAP_ENDPOINT, {
        method: "POST",
        body,
        keepalive: true,
        headers: { "Content-Type": "application/json" },
      }).catch(() => {})
    }
  } catch {
    // never block the link
  }
  return id
}
