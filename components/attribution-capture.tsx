"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { captureAttribution, syncClick } from "@/lib/wa-ref"
import { captureVisit } from "@/lib/site-tap"

// Mounted once in the root layout. On every page (first load and client-side navigation) it reads
// utm_* / gclid / gbraid / wbraid from the URL into localStorage and, if a paid click is stored
// without a code yet, asks /api/clicks for one. It also keeps the visit (landing page, external
// referrer, utm_*, fbclid) that the WhatsApp tap sends the CRM. Renders nothing. See lib/wa-ref.ts
// and lib/site-tap.ts.
export function AttributionCapture() {
  const pathname = usePathname()

  useEffect(() => {
    captureAttribution(window.location.href)
    captureVisit(window.location.href, document.referrer)
    void syncClick()
  }, [pathname])

  return null
}
