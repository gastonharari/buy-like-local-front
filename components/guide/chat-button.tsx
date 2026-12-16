"use client"

import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { trackEvent } from "@/lib/analytics"
import type { Lang } from "@/lib/translations"

// Secondary CTA on the guide pages: opens the web chat (components/chat-widget.tsx) for visitors
// without WhatsApp — e.g. someone abroad sending a gift. Same outlined-sand style and size as the
// landing's "No WhatsApp? Chat here", one step below the WhatsApp button.
//
// The guide's language comes from its URL, not from localStorage, so it is sent to the widget
// (and through it to the chat iframe) before opening.
export function ChatButton({ lang, label, location }: { lang: Lang; label: string; location: string }) {
  return (
    <Button
      variant="ghost"
      size="default"
      className="font-semibold transition-transform duration-300 hover:scale-105 border border-primary text-primary hover:bg-primary/10 hover:text-primary"
      onClick={() => {
        trackEvent("chat_open", { location })
        window.dispatchEvent(new CustomEvent("lang-change", { detail: lang }))
        window.dispatchEvent(new CustomEvent("open-chat"))
      }}
    >
      <MessageCircle className="w-4 h-4 mr-2" />
      {label}
    </Button>
  )
}
