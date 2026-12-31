"use client"

import { useState, useEffect } from "react"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { trackEvent } from "@/lib/analytics"
import { cn } from "@/lib/utils"

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}

// The guides are where the ads land. On a phone their big WhatsApp button ends at the bottom edge of
// the first screen, so a bottom bar covers it however thin it is. There the banner is a strip in the
// one place with nothing in it: the 48px between the header (h-16 plus its border, 65px) and the
// text (py-12 in guide-page.tsx).
//
// The strip's wrapper has no height and sticks 65px above the screen, so the strip rises with the
// header and stays at the top edge. For that it has to be the first box in <body> (app/layout.tsx).
// z-30 is under the open chat's backdrop (z-40): the panel covers most of the strip, and a tap beside
// the panel must close the chat, not land on what is left of "Accept".
const GUIDE_PATH = /^\/(en|es|pt)\//

export function CookieBanner() {
  const [visible, setVisible] = useState(false)
  const isGuide = GUIDE_PATH.test(usePathname())

  useEffect(() => {
    const stored = localStorage.getItem("cookie_consent")
    if (!stored) {
      setVisible(true)
    } else if (stored === "granted") {
      window.gtag?.("consent", "update", {
        analytics_storage: "granted",
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "granted",
      })
    }
  }, [])

  const accept = () => {
    window.gtag?.("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
    })
    // ChatGPT Ads pixel (components/openai-pixel.tsx) — its docs ask for consent updates in-session
    window.oaiq?.("consent", true)
    localStorage.setItem("cookie_consent", "granted")
    trackEvent("cookie_consent", { action: "accept" })
    setVisible(false)
  }

  const decline = () => {
    window.oaiq?.("consent", false) // stops pixel events and deletes its __oppref/__obref cookies
    localStorage.setItem("cookie_consent", "denied")
    trackEvent("cookie_consent", { action: "decline" })
    setVisible(false)
  }

  if (!visible) return null

  /** Classes for the strip, on top of the bottom bar every other page and screen gets. */
  const strip = (classes: string) => isGuide && classes

  return (
    <div className={cn("contents", strip("max-md:block max-md:sticky max-md:-top-[65px] max-md:z-30 max-md:h-0"))}>
      <div
        className={cn(
          "fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card",
          strip("max-md:absolute max-md:top-[65px] max-md:bottom-auto max-md:border-t-0 max-md:border-b"),
        )}
        style={{ pointerEvents: "none" }}
      >
        <div
          className={cn(
            "container mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3",
            strip("max-md:min-h-[43px] max-md:flex-row max-md:gap-2 max-md:py-0"),
          )}
        >
          <p
            className={cn("text-sm text-muted-foreground", strip("max-md:text-[11px] max-md:leading-[13px]"))}
            style={{ pointerEvents: "none" }}
          >
            We use Google Analytics to understand how visitors use this site.{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-primary hover:text-primary/80"
              style={{ pointerEvents: "auto" }}
            >
              Learn more
            </a>
          </p>
          <div className={cn("flex gap-2 shrink-0", strip("max-md:gap-1"))} style={{ pointerEvents: "auto" }}>
            <Button
              size="sm"
              variant="ghost"
              onClick={decline}
              className={cn("text-muted-foreground hover:text-foreground", strip("max-md:px-2"))}
            >
              Decline
            </Button>
            <Button size="sm" onClick={accept} className="bg-primary hover:bg-primary/90 text-primary-foreground">
              Accept
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
