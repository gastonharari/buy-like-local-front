// Copy for /r/[code]. A plain module (not "use client") so the server page can build the
// link-preview metadata from the same strings the client renders.
import type { Lang } from "@/lib/translations"

export type PartnerData = {
  code: string
  name: string
  // The CRM has a single free-text headline, written in English. It is the EN headline and the
  // link-preview title; ES/PT are built from name + discount_pct (see referralHeadline).
  headline: string | null
  discount_pct?: number | null
  message_template?: string | null
  active: boolean
}

type ReferralCopy = {
  defaultHeadline: (name: string) => string
  discountHeadline: (name: string, pct: string) => string
  blurb: string
  whatsappCta: string
  webchatCta: string
  modalTitle: string
  modalDescription: string
  phoneLabel: string
  phonePlaceholder: string
  nameLabel: string
  namePlaceholder: string
  continueBtn: string
  loadingBtn: string
  errorMsg: string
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
    modalTitle: "What's your WhatsApp number?",
    modalDescription:
      "We'll create your contact and open WhatsApp with a pre-filled message.",
    phoneLabel: "WhatsApp number (with country code)",
    phonePlaceholder: "+1 555 123 4567",
    nameLabel: "Your first name (optional)",
    namePlaceholder: "Jane",
    continueBtn: "Continue to WhatsApp",
    loadingBtn: "Connecting...",
    errorMsg: "Couldn't connect. Try again in a moment.",
  },
  es: {
    defaultHeadline: (name) => `Bienvenido — huésped de ${name}`,
    discountHeadline: (name, pct) =>
      `¡Bienvenido! Venís de parte de ${name}: ${pct}% de descuento en nuestra comisión`,
    blurb:
      "Concierge te ayuda con MercadoLibre, tiendas locales y reservas en Buenos Aires. Elegí cómo querés hablar con nosotros:",
    whatsappCta: "Seguir por WhatsApp",
    webchatCta: "Seguir por chat web",
    modalTitle: "¿Cuál es tu número de WhatsApp?",
    modalDescription:
      "Creamos tu contacto y abrimos WhatsApp con un mensaje pre-escrito.",
    phoneLabel: "Número de WhatsApp (con código de país)",
    phonePlaceholder: "+54 9 11 1234 5678",
    nameLabel: "Tu nombre (opcional)",
    namePlaceholder: "Juan",
    continueBtn: "Continuar a WhatsApp",
    loadingBtn: "Conectando...",
    errorMsg: "No pudimos conectar. Intentá de nuevo en un momento.",
  },
  pt: {
    defaultHeadline: (name) => `Bem-vindo — hóspede do ${name}`,
    discountHeadline: (name, pct) =>
      `Bem-vindo! Você veio por indicação de ${name}: ${pct}% de desconto na nossa taxa de serviço`,
    blurb:
      "Concierge ajuda você com MercadoLibre, lojas locais e reservas em Buenos Aires. Escolha como quer falar com a gente:",
    whatsappCta: "Continuar no WhatsApp",
    webchatCta: "Continuar no chat web",
    modalTitle: "Qual é o seu número de WhatsApp?",
    modalDescription:
      "Criamos seu contato e abrimos o WhatsApp com uma mensagem pré-escrita.",
    phoneLabel: "Número de WhatsApp (com código do país)",
    phonePlaceholder: "+55 11 91234 5678",
    nameLabel: "Seu primeiro nome (opcional)",
    namePlaceholder: "João",
    continueBtn: "Continuar para o WhatsApp",
    loadingBtn: "Conectando...",
    errorMsg: "Não conseguimos conectar. Tente novamente em instantes.",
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
