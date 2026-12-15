import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// Every WhatsApp button on the site reports a tap here (navigator.sendBeacon, never awaited — see
// lib/site-tap.ts). It is logged in the CRM's site_taps: the next WhatsApp conversation opened within
// 10 minutes claims it, and the CRM sends Meta a Conversions API Lead with these cookies (CRM
// docs/traffic-sources.md, "Site taps and the Meta Lead"). IP, user agent and time are stamped here,
// server-side; the browser's id is kept (it is also the pixel's eventID). A server hop so the browser
// never holds INTERNAL_API_TOKEN. Not /api/r/tap: that one is the partner landing's tap.
const CRM_TIMEOUT_MS = 3000
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STRING_FIELDS = [
  "location",
  "page_url",
  "referrer",
  "landing_url",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbp",
  "fbc",
] as const
const FIELD_MAX = 2048

export async function POST(req: Request) {
  const crmURL = process.env.CRM_API_URL
  const token = process.env.INTERNAL_API_TOKEN
  if (!crmURL || !token) {
    console.error("[wa-tap] missing CRM_API_URL or INTERNAL_API_TOKEN")
    return new NextResponse(null, { status: 500 })
  }

  let raw: Record<string, unknown>
  try {
    // sendBeacon may post it as text/plain: parse the raw text, whatever the content type.
    raw = JSON.parse(await req.text()) as Record<string, unknown>
  } catch {
    return new NextResponse(null, { status: 400 })
  }
  if (!raw || typeof raw.id !== "string" || !UUID_RE.test(raw.id)) {
    return new NextResponse(null, { status: 400 })
  }

  const body: Record<string, string | null> = {
    id: raw.id,
    tapped_at: new Date().toISOString(),
    user_agent: req.headers.get("user-agent"),
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip"),
  }
  for (const k of STRING_FIELDS) {
    const v = raw[k]
    if (typeof v === "string" && v.trim()) body[k] = v.slice(0, FIELD_MAX)
  }

  try {
    const r = await fetch(`${crmURL}/api/internal/site-taps`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Internal-Token": token },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(CRM_TIMEOUT_MS),
    })
    if (!r.ok) {
      console.error("[wa-tap] CRM answered", r.status)
      return new NextResponse(null, { status: 502 })
    }
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    console.error("[wa-tap] fetch failed:", err)
    return new NextResponse(null, { status: 502 })
  }
}
