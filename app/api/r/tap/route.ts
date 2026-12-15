import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// The referral landing's WhatsApp button reports a tap here (navigator.sendBeacon, never awaited).
// It is logged in the CRM as a referral click of kind WHATSAPP_TAP: when a traveler with no partner
// opens a WhatsApp conversation within 5 minutes and their message has no [REF:CODE], the CRM gives
// them the partner of the most recent tap ("The tap window", CRM docs/referrals.md). The id and the
// time are stamped here, server-side, never taken from the browser. A server hop so the browser never
// holds INTERNAL_API_TOKEN.
const CRM_TIMEOUT_MS = 3000
const MAX_CODE_LENGTH = 64

export async function POST(req: Request) {
  const crmURL = process.env.CRM_API_URL
  const token = process.env.INTERNAL_API_TOKEN
  if (!crmURL || !token) {
    console.error("[r/tap] missing CRM_API_URL or INTERNAL_API_TOKEN")
    return new NextResponse(null, { status: 500 })
  }

  let code: unknown
  try {
    // sendBeacon may post it as text/plain: parse the raw text, whatever the content type.
    code = (JSON.parse(await req.text()) as { code?: unknown }).code
  } catch {
    return new NextResponse(null, { status: 400 })
  }
  if (typeof code !== "string" || !code.trim() || code.length > MAX_CODE_LENGTH) {
    return new NextResponse(null, { status: 400 })
  }

  try {
    const r = await fetch(`${crmURL}/api/internal/clicks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Internal-Token": token },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        code: code.trim(),
        kind: "WHATSAPP_TAP",
        user_agent: req.headers.get("user-agent"),
        ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
        referer: req.headers.get("referer"),
        clicked_at: new Date().toISOString(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(CRM_TIMEOUT_MS),
    })
    if (!r.ok) {
      console.error("[r/tap] CRM answered", r.status)
      return new NextResponse(null, { status: 502 })
    }
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    console.error("[r/tap] fetch failed:", err)
    return new NextResponse(null, { status: 502 })
  }
}
