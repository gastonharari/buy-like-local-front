// Copy for /r/[code]. A plain module (not "use client") so the server page can build the
// link-preview metadata from the same strings the client renders.
import type { Lang } from "@/lib/translations"
import { WA_NUMBER } from "@/lib/wa-ref"

export type PartnerData = {
  code: string
  name: string
  // The CRM has a single free-text headline, written in English. It is the EN headline and the
  // link-preview title; ES/PT are built from name + discount_pct (see referralHeadline).
  headline: string | null
  discount_pct?: number | null
  message_template?: string | null
  active: boolean
  // The wa.me link the WhatsApp button opens, built by the CRM: our number plus the partner's
  // prefill, which ends in "[REF:CODE]". That marker is what ties the guest to the partner.
  wa_url?: string | null
}

type ReferralCopy = {
  defaultHeadline: (name: string) => string
  discountHeadline: (name: string, pct: string) => string
  blurb: string
  whatsappCta: string
  webchatCta: string
}

// Also the link-preview description (page.tsx generateMetadata).
export const EN_SUMMARY =
  "Concierge handles MercadoLibre, local stores, and reservations for you in Buenos Aires."

export const COPY: Record<Lang, ReferralCopy> = {
  en: {
    defaultHeadline: (name) => `Welcome — guest of ${name}`,
    discountHeadline: (name, pct) => `Welcome! ${name} sent you: ${pct}% off our service fee`,
    blurb: `${EN_SUMMARY} Pick how you want to talk to us:`,
    whatsappCta: "Continue on WhatsApp",
    webchatCta: "Continue on web chat",
  },
  es: {
    defaultHeadline: (name) => `Bienvenido — huésped de ${name}`,
    discountHeadline: (name, pct) =>
      `¡Bienvenido! Venís de parte de ${name}: ${pct}% de descuento en nuestra comisión`,
    blurb:
      "Concierge te ayuda con MercadoLibre, tiendas locales y reservas en Buenos Aires. Elegí cómo querés hablar con nosotros:",
    whatsappCta: "Seguir por WhatsApp",
    webchatCta: "Seguir por chat web",
  },
  pt: {
    defaultHeadline: (name) => `Bem-vindo — hóspede do ${name}`,
    discountHeadline: (name, pct) =>
      `Bem-vindo! Você veio por indicação de ${name}: ${pct}% de desconto na nossa taxa de serviço`,
    blurb:
      "Concierge ajuda você com MercadoLibre, lojas locais e reservas em Buenos Aires. Escolha como quer falar com a gente:",
    whatsappCta: "Continuar no WhatsApp",
    webchatCta: "Continuar no chat web",
  },
}

// Partners are named like "Max (@aussiefounder.ba)" in the CRM; the headline wants "Max".
export function partnerDisplayName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name
}

function formatPct(lang: Lang, pct: PartnerData["discount_pct"]): string | null {
  if (pct == null || !Number.isFinite(pct) || pct <= 0) return null
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(pct)
}

// EN: the CRM's headline when there is one. ES/PT (and EN without one): built from the partner's
// name and discount, so the headline follows the language switcher.
export function referralHeadline(lang: Lang, partner: PartnerData): string {
  if (lang === "en" && partner.headline) return partner.headline
  const t = COPY[lang]
  const name = partnerDisplayName(partner.name)
  const pct = formatPct(lang, partner.discount_pct)
  return pct ? t.discountHeadline(name, pct) : t.defaultHeadline(name)
}

// The WhatsApp button's link. Normally the CRM's wa_url. Without one (CRM down, an older CRM, a
// KV record from before wa_url) it still carries "[REF:CODE]", so a CRM blip doesn't cost the
// partner the guest: the CRM attributes whoever sends the marker. An unknown code is ignored there.
export function referralWhatsAppURL(partner: PartnerData): string {
  if (partner.wa_url) return partner.wa_url
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hola! [REF:${partner.code}]`)}`
}
