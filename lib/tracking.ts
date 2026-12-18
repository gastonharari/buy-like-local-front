// Order tracking at /track/<token>.
//
// New orders are tracked by the CRM: the page reads
// GET ${CRM_API_URL}/api/internal/tracking/<token> server to server (concierge-crm,
// docs/api-reference.md). The operator moves the order in the CRM; nothing here changes.
//
// LEGACY_TRACKING_ORDERS is the one order tracked before the CRM had tracking. It is not in
// the CRM and keeps rendering exactly as before; delete it (and the legacy branch of the page)
// once nobody needs that link.

import type { Lang } from "./translations"

export const LEGACY_TRACKING_STEPS = [
  "Payment received",
  "In preparation",
  "Received",
  "Shipped to customer",
  "Received by customer",
] as const

export type LegacyTrackingOrder = {
  /** Index into LEGACY_TRACKING_STEPS of the step the order is currently in. */
  current: number
}

export const LEGACY_TRACKING_ORDERS: Record<string, LegacyTrackingOrder> = {
  "b99bf0af-33c1-4e5f-9405-c9804e0379c2": { current: 4 },
}

// --- CRM-backed tracking -----------------------------------------------------------------

// PURCHASE_CONFIRMED is a page-only step the CRM mirrors from PURCHASED (same date).
// SHIPPED_TO_US → RECEIVED is the leg to us (store → Concierge); IN_DELIVERY is the leg to the
// client. The CRM sends both of ours only when the order comes through us.
export const TRACKING_STEP_KEYS = [
  "PAYMENT_RECEIVED",
  "PURCHASED",
  "PURCHASE_CONFIRMED",
  "SHIPPED_TO_US",
  "RECEIVED",
  "IN_DELIVERY",
  "DELIVERED",
] as const
export type TrackingStepKey = (typeof TRACKING_STEP_KEYS)[number]

export type TrackingStep = {
  key: TrackingStepKey
  reached: boolean
  /** ISO timestamp, null when not reached (or reached before the CRM kept history). */
  reached_at: string | null
}

export type TrackingItem = {
  /** As written on the order (usually the store's product title). */
  name: string
  /** Color, size… as written on the order. null/missing when not recorded (or an older CRM). */
  variant?: string | null
  /** null when the order doesn't record one. */
  quantity: number | null
}

/** The CRM's allowlisted view of an order. */
export type CRMTracking = {
  token: string
  status: string
  type: string
  /** Missing on a CRM older than the items field: treat as none. */
  items?: TrackingItem[]
  delivery_address?: string | null
  public_note: string | null
  language: string | null
  /** Last reached step, "" before payment. */
  current: TrackingStepKey | ""
  cancelled: boolean
  steps: TrackingStep[]
}

export type TrackingResult =
  | { kind: "ok"; tracking: CRMTracking }
  | { kind: "not_found" }
  /** CRM unreachable, misconfigured or answering an error: show the fallback, never a 500. */
  | { kind: "unavailable" }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isTrackingToken(id: string): boolean {
  return UUID_RE.test(id)
}

export function isTrackingStepKey(key: string): key is TrackingStepKey {
  return (TRACKING_STEP_KEYS as readonly string[]).includes(key)
}

export async function fetchTracking(token: string): Promise<TrackingResult> {
  if (!isTrackingToken(token)) return { kind: "not_found" }
  const crmURL = process.env.CRM_API_URL
  const internalToken = process.env.INTERNAL_API_TOKEN
  if (!crmURL || !internalToken) {
    console.error("[track] missing CRM_API_URL or INTERNAL_API_TOKEN")
    return { kind: "unavailable" }
  }
  try {
    const res = await fetch(`${crmURL}/api/internal/tracking/${encodeURIComponent(token)}`, {
      headers: { "X-Internal-Token": internalToken },
      cache: "no-store",
    })
    if (res.status === 404) return { kind: "not_found" }
    if (!res.ok) {
      console.error(`[track] CRM answered ${res.status}`)
      return { kind: "unavailable" }
    }
    return { kind: "ok", tracking: (await res.json()) as CRMTracking }
  } catch (err) {
    console.error("[track] fetch tracking failed:", err)
    return { kind: "unavailable" }
  }
}

// The CRM stores whatever language the agent detected: usually "es"/"en"/"pt", sometimes
// "pt-BR" or "Spanish". `?lang=` wins, then the order's language, then English.
export function normalizeLang(value: string | null | undefined): Lang | null {
  const l = (value ?? "").trim().toLowerCase()
  if (!l) return null
  if (l.startsWith("es") || l.startsWith("sp")) return "es"
  if (l.startsWith("pt") || l.startsWith("por")) return "pt"
  if (l.startsWith("en")) return "en"
  return null
}

export function resolveTrackingLang(param: string | string[] | undefined, orderLang: string | null): Lang {
  const p = Array.isArray(param) ? param[0] : param
  return normalizeLang(p) ?? normalizeLang(orderLang) ?? "en"
}

const DATE_LOCALE: Record<Lang, string> = { en: "en-US", es: "es-AR", pt: "pt-BR" }

export function formatStepDate(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(DATE_LOCALE[lang], {
    dateStyle: "medium",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(iso))
}
