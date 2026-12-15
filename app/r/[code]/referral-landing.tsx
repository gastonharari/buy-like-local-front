"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import type { Lang } from "@/lib/translations"
import { MessageCircle, Globe } from "lucide-react"
import { logSiteTap } from "@/lib/site-tap"
import { COPY, referralHeadline, referralWhatsAppURL, type PartnerData } from "./copy"

function detectLang(): Lang {
  if (typeof window === "undefined") return "en"
  const stored = localStorage.getItem("concierge-lang")
  if (stored === "en" || stored === "es" || stored === "pt") return stored
  const nav = navigator.language.toLowerCase()
  if (nav.startsWith("pt")) return "pt"
  if (nav.startsWith("es")) return "es"
  return "en"
}

function logWhatsAppTap(code: string) {
  const body = JSON.stringify({ code })
  try {
    if (navigator.sendBeacon?.("/api/r/tap", new Blob([body], { type: "application/json" }))) return
  } catch {
    // fall through to fetch
  }
  fetch("/api/r/tap", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(
    () => {},
  )
}

const CHAT_BASE_URL = process.env.NEXT_PUBLIC_CHAT_URL ?? "https://concierge-crm.vercel.app/chat"

export function ReferralLanding({ partner }: { partner: PartnerData }) {
  const [lang, setLang] = useState<Lang>("en")

  useEffect(() => {
    const detected = detectLang()
    setLang(detected)
    document.documentElement.lang = detected
  }, [])

  function changeLang(newLang: Lang) {
    setLang(newLang)
    localStorage.setItem("concierge-lang", newLang)
    document.documentElement.lang = newLang
    window.dispatchEvent(new CustomEvent("lang-change", { detail: newLang }))
  }

  const t = COPY[lang]
  const headline = referralHeadline(lang, partner)

  // The tab title follows the switcher too (the server sets the English one for link previews).
  useEffect(() => {
    document.title = headline
  }, [headline])

  // No phone form: WhatsApp opens straight away, and the "[REF:CODE]" in the prefilled message is
  // what attributes the guest to the partner when they send it (CRM docs/referrals.md).
  const whatsappHref = referralWhatsAppURL(partner)

  // Tapping WhatsApp logs the tap twice, both as beacons so leaving for wa.me doesn't cancel them:
  // the partner tap (a guest who deletes the [REF:CODE] before sending still gets the partner if
  // they write within 5 minutes — CRM docs/referrals.md, "The tap window"), and the site tap, which
  // fires the Pixel Contact and gives the CRM what it needs to send Meta the Lead (lib/site-tap.ts).
  function onWhatsAppTap() {
    logSiteTap("referral")
    logWhatsAppTap(partner.code)
  }

  function handleWebChat() {
    const url = `${CHAT_BASE_URL}?ref=${encodeURIComponent(partner.code)}`
    window.location.href = url
  }

  return (
    <main className="relative min-h-dvh overflow-clip flex flex-col items-center justify-center px-6 py-12 bg-background text-foreground">
      {/* The landing hero backdrop (app/page.tsx), a touch darker: the CTAs sit over the Obelisco. */}
      <div aria-hidden className="absolute inset-0 z-0 pointer-events-none">
        <Image src="/buenos-aires-obelisco-night.jpg" alt="" fill priority className="object-cover" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/55 to-background" />
      </div>

      {/* Language selector — manual override of the auto-detected language */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        {(["en", "es", "pt"] as Lang[]).map((l, i) => (
          <span key={l} className="flex items-center">
            {i > 0 && <span className="mr-2 text-border">|</span>}
            <button
              onClick={() => changeLang(l)}
              aria-pressed={lang === l}
              className={`min-h-[44px] min-w-[44px] text-sm transition-colors duration-150 ${
                lang === l
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {l.toUpperCase()}
            </button>
          </span>
        ))}
      </div>

      <div className="relative z-10 w-full max-w-xl flex flex-col items-center text-center gap-8">
        <div className="space-y-3">
          <p className="text-[#D4A574] uppercase tracking-widest text-sm font-semibold">
            Concierge · Buenos Aires
          </p>
          <h1 className="font-[family-name:var(--font-poppins)] text-3xl md:text-4xl font-bold leading-tight">
            {headline}
          </h1>
          <p className="text-[#E8D5C0] text-base md:text-lg leading-relaxed">{t.blurb}</p>
        </div>

        <div className="w-full flex flex-col gap-3">
          <Button
            asChild
            size="lg"
            className="w-full text-base font-semibold"
            style={{ backgroundColor: "#25D366", color: "white" }}
          >
            <a href={whatsappHref} onClick={onWhatsAppTap}>
              <MessageCircle className="mr-2 h-5 w-5" />
              {t.whatsappCta}
            </a>
          </Button>
          <Button
            size="default"
            variant="outline"
            className="w-full"
            style={{
              border: "1.5px solid #D4A574",
              backgroundColor: "transparent",
              color: "#D4A574",
            }}
            onClick={handleWebChat}
          >
            <Globe className="mr-2 h-4 w-4" />
            {t.webchatCta}
          </Button>
        </div>
      </div>

    </main>
  )
}
