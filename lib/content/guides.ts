import type { FaqItem } from "@/lib/faq"
import { FAQ_EN, FAQ_ES, FAQ_PT, HUB_FAQ_IDS } from "@/lib/content/faq-items"

// The guide pages (online shopping in Argentina, MercadoLibre, Ticketek/Passline) and the FAQ hubs,
// in EN, ES and PT: copy, metadata and sitemap dates.
//
// No Mercado Pago (decision 10 of 2026-11-10): Concierge doesn't do Mercado Pago for tourists. Its
// old guide URLs redirect to the MercadoLibre guide of the same language (next.config.mjs), and
// e2e/no-mercado-pago.spec.ts fails if any page offers it again.
//
// Why this isn't in lib/translations.ts: each language has its own URL (the ES slugs are fixed by
// the Google and ChatGPT Ads campaigns), and the copy is long-form. translations.ts stays the
// landing's EN/ES/PT toggle copy (same reasoning as /privacy, which also lives outside it).
//
// Voice: local friend, short sentences, problem first (BRAND.md). Claims allowed: the 10–20% fee,
// quote before paying, "waits for you where you're staying" ("te espera donde te quedes"). Never:
// PayPal or any payment method, delivery dates, ticket availability, response times, DNI/bank
// help, "official", or anything that suggests we are or partner with MercadoLibre.
//
// Spanish is for Spanish-speaking foreigners in Argentina, not for Argentines: rioplatense voseo
// (BRAND.md, "Encargate de disfrutar"), always "DNI argentino".
//
// Amazon may only appear as a neutral comparison ("the way you'd use Amazon at home"). Never say
// or imply that Amazon doesn't deliver to or operate in Argentina (e2e/faq-jsonld.spec.ts checks).
//
// When you edit a page, bump its `updated` date: it is shown on the page and is the sitemap's
// lastModified.

/** Every language a guide exists in, in the order of the language switch (same as the landing). */
export const GUIDE_LANGS = ["en", "es", "pt"] as const
export type GuideLang = (typeof GUIDE_LANGS)[number]

/**
 * What a page is about. The pages that share a topic are the same page in each language: they
 * become each other's hreflang alternates and the targets of the language switch.
 */
export type GuideTopic = "online-shopping" | "mercadolibre" | "tickets" | "gifts" | "faq"

export type GuideContent = {
  lang: GuideLang
  /** URL path, also the key. */
  path: string
  topic: GuideTopic
  /** YYYY-MM-DD. */
  updated: string
  kind: "guide" | "faq"
  meta: { title: string; description: string }
  eyebrow: string
  h1: string
  /** First paragraph: the direct answer. */
  lead: string
  steps?: Array<{ title: string; text: string }>
  /** Optional `link` after the paragraphs, e.g. to the MercadoLibre guide in the same language. */
  sections?: Array<{ title: string; paragraphs: string[]; link?: { href: string; label: string } }>
  faq: FaqItem[]
  /** Pre-filled WhatsApp sentence in the page's language; the ref is appended at runtime. */
  waMessage: string
}

export const GUIDE_UI: Record<
  GuideLang,
  {
    htmlLang: string
    ogLocale: string
    home: string
    cta: string
    chatCta: string
    stepsTitle: string
    faqTitle: string
    updated: string
    finalTitle: string
    finalText: string
    guidesTitle: string
    faqLink: string
    privacy: string
    tagline: string
    /** The language's own name, e.g. "Português" (tooltip of the language switch). */
    languageName: string
    /** aria-label of the language switch. */
    languageNav: string
  }
> = {
  en: {
    htmlLang: "en",
    ogLocale: "en_US",
    home: "Home",
    cta: "Chat on WhatsApp",
    chatCta: "No WhatsApp? Chat here",
    stepsTitle: "How it works",
    faqTitle: "Questions travelers ask",
    updated: "Updated",
    finalTitle: "Tell us what you need",
    finalText:
      "Send us the link, the product or the show. You get a quote with the exact total before you pay anything.",
    guidesTitle: "Guides",
    faqLink: "FAQ",
    privacy: "Privacy Policy",
    tagline: "Products and show tickets in Buenos Aires, handled.",
    languageName: "English",
    languageNav: "Language",
  },
  es: {
    // Rioplatense copy for every Spanish speaker: hreflang is plain "es", the content says es-AR.
    htmlLang: "es-AR",
    ogLocale: "es_AR",
    home: "Inicio",
    cta: "Chateá por WhatsApp",
    chatCta: "¿Sin WhatsApp? Chateá acá",
    stepsTitle: "Cómo funciona",
    faqTitle: "Lo que preguntan los viajeros",
    updated: "Actualizado el",
    finalTitle: "Contanos qué necesitás",
    finalText:
      "Mandanos el link, el producto o el show. Te pasamos una cotización con el total exacto antes de que pagues nada.",
    guidesTitle: "Guías",
    faqLink: "Preguntas frecuentes",
    privacy: "Política de privacidad",
    tagline: "Productos y entradas para shows en Buenos Aires, resuelto.",
    languageName: "Español",
    languageNav: "Idioma",
  },
  pt: {
    htmlLang: "pt-BR",
    ogLocale: "pt_BR",
    home: "Início",
    cta: "Fale pelo WhatsApp",
    chatCta: "Sem WhatsApp? Chat aqui",
    stepsTitle: "Como funciona",
    faqTitle: "Perguntas que os viajantes fazem",
    updated: "Atualizado em",
    finalTitle: "Conta pra gente o que você precisa",
    finalText:
      "Manda o link, o produto ou o show. Você recebe um orçamento com o total exato antes de pagar qualquer coisa.",
    guidesTitle: "Guias",
    faqLink: "Perguntas frequentes",
    privacy: "Política de privacidade",
    tagline: "Produtos e ingressos para shows em Buenos Aires, resolvido.",
    languageName: "Português",
    languageNav: "Idioma",
  },
}

const pick = (pool: Record<string, FaqItem>, ids: readonly string[]): FaqItem[] =>
  ids.map((id) => {
    const item = pool[id]
    if (!item) throw new Error(`unknown FAQ id: ${id}`)
    return item
  })

const UPDATED = "2026-11-09"
/** The hubs lost the Mercado Pago question on this date (decision 10). */
const FAQ_UPDATED = "2026-11-10"
/** Gift guides, added for the Christmas Google Ads campaign ("Regalos de Navidad"). */
const GIFTS_UPDATED = "2026-12-15"

const PAGES: GuideContent[] = [
  // ── Online shopping (for people who don't know MercadoLibre yet) ────────────────────────────
  {
    lang: "en",
    path: "/en/online-shopping-in-argentina",
    topic: "online-shopping",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Online shopping in Argentina as a tourist: where to buy and how | Concierge",
      description:
        "In Argentina most online shopping happens on MercadoLibre, which asks for an Argentine DNI. Concierge buys it for you: send the link, or what you're looking for, on WhatsApp.",
    },
    eyebrow: "Online shopping · Argentina",
    h1: "Online shopping in Argentina as a tourist",
    lead: "In Argentina, most online shopping happens on MercadoLibre, the marketplace locals use the way you'd use Amazon at home. To buy there you need an account verified with an Argentine DNI, so most tourists can't. Concierge buys it for you: send us the link, or just what you're looking for, on WhatsApp, approve the quote, and it waits for you where you're staying in Buenos Aires.",
    steps: [
      {
        title: "Tell us what you want",
        text: "Send the link, a screenshot, or just describe it: \"a Boca Juniors shirt, size M\". If you don't have a link, we look for it.",
      },
      {
        title: "Approve the quote",
        text: "We send you the exact total, with our fee of 10 to 20% included. Nothing is charged until you say yes.",
      },
      {
        title: "We buy it",
        text: "We buy it with our local account, on MercadoLibre or in the local store, and follow the order for you in the chat.",
      },
      {
        title: "It waits where you stay",
        text: "Your order waits for you where you're staying in Buenos Aires, hotel or Airbnb.",
      },
    ],
    sections: [
      {
        title: "Why tourists get stuck",
        paragraphs: [
          "To buy on MercadoLibre you need an account, and the account is verified with an Argentine DNI. Without one you can't finish signing up, and many foreign cards are declined at checkout anyway. That's where we come in: we buy with our own local account.",
        ],
      },
      {
        title: "Already here or still planning the trip",
        paragraphs: [
          "You can message us before you travel or once you're in Buenos Aires. We quote it, buy it once you approve, and your order waits for you where you're staying.",
        ],
      },
      {
        title: "Where Argentina shops online",
        paragraphs: [
          "Most Argentines shop online on MercadoLibre, for almost anything: clothes, football shirts, electronics, wine, gifts.",
          "Local chains such as Fravega (electronics) or Farmacity (pharmacy and beauty) also sell on their own websites, and they often ask for a DNI or decline foreign cards at checkout.",
        ],
        link: { href: "/en/buy-on-mercadolibre-as-a-foreigner", label: "Guide: buying on MercadoLibre as a foreigner" },
      },
    ],
    faq: pick(FAQ_EN, ["where-shop-online", "ml-without-dni", "local-stores", "what-can-you-buy", "fee", "where-receive"]),
    waMessage: "Hi! I want to buy something online in Argentina",
  },
  {
    lang: "pt",
    path: "/pt/compras-online-na-argentina",
    topic: "online-shopping",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Compras online na Argentina sendo turista: onde comprar e como | Concierge",
      description:
        "Na Argentina, a maior parte das compras online acontece no MercadoLibre, que pede DNI argentino. O Concierge compra por você: manda o link, ou o que você procura, no WhatsApp.",
    },
    eyebrow: "Compras online · Argentina",
    h1: "Compras online na Argentina sendo turista",
    lead: "Na Argentina, a maior parte das compras online acontece no MercadoLibre, o marketplace que os argentinos usam como você usaria a Amazon em casa. Para comprar lá você precisa de uma conta verificada com DNI argentino, então a maioria dos turistas não consegue. O Concierge compra por você: manda o link, ou só o que você procura, no WhatsApp, aprova o orçamento e ele fica te esperando onde você está hospedado em Buenos Aires.",
    steps: [
      {
        title: "Conta o que você quer",
        text: "Manda o link, um print ou só descreve: \"uma camisa do Boca Juniors, tamanho M\". Se você não tem o link, a gente procura.",
      },
      {
        title: "Aprova o orçamento",
        text: "A gente manda o total exato, com a nossa taxa de 10 a 20% incluída. Nada é cobrado até você dizer que sim.",
      },
      {
        title: "A gente compra",
        text: "Compramos com a nossa conta local, no MercadoLibre ou na loja local, e acompanhamos o pedido por você no chat.",
      },
      {
        title: "Fica te esperando",
        text: "Seu pedido fica te esperando onde você está hospedado em Buenos Aires, hotel ou Airbnb.",
      },
    ],
    sections: [
      {
        title: "Por que o turista trava",
        paragraphs: [
          "Para comprar no MercadoLibre você precisa de uma conta, e a conta é verificada com DNI argentino. Sem ele você não termina o cadastro, e muitos cartões estrangeiros são recusados no checkout de qualquer jeito. É aí que a gente entra: compramos com a nossa conta local.",
        ],
      },
      {
        title: "Já está aqui ou ainda planejando a viagem",
        paragraphs: [
          "Você pode falar com a gente antes de viajar ou quando já estiver em Buenos Aires. A gente faz o orçamento, compra depois que você aprova e o pedido fica te esperando onde você está hospedado.",
        ],
      },
      {
        title: "Onde a Argentina compra online",
        paragraphs: [
          "A maioria dos argentinos compra online no MercadoLibre, para quase tudo: roupa, camisa de futebol, eletrônicos, vinho, presentes.",
          "Redes locais como Fravega (eletrônicos) ou Farmacity (farmácia e beleza) também vendem nos próprios sites, e costumam pedir DNI ou recusar cartão estrangeiro no checkout.",
        ],
        link: { href: "/pt/comprar-no-mercadolibre-sendo-estrangeiro", label: "Guia: comprar no MercadoLibre sendo estrangeiro" },
      },
    ],
    faq: pick(FAQ_PT, ["where-shop-online", "ml-without-dni", "local-stores", "what-can-you-buy", "fee", "where-receive"]),
    waMessage: "Oi! Quero comprar algo online na Argentina",
  },
  {
    lang: "es",
    path: "/es/compras-online-en-argentina",
    topic: "online-shopping",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Compras online en Argentina siendo turista: dónde comprar y cómo | Concierge",
      description:
        "En Argentina casi todo se compra online en MercadoLibre, que pide DNI argentino. Lo compramos por vos: mandanos por WhatsApp el link o lo que estás buscando.",
    },
    eyebrow: "Compras online · Argentina",
    h1: "Compras online en Argentina siendo turista",
    lead: "En Argentina casi todo se compra online en MercadoLibre, el marketplace que la gente usa como vos usarías Amazon en tu país. Para comprar ahí necesitás una cuenta verificada con DNI argentino, así que la mayoría de los turistas no puede. En Concierge lo compramos por vos: nos mandás por WhatsApp el link, o solo lo que buscás, aprobás la cotización y te espera donde te quedes en Buenos Aires.",
    steps: [
      {
        title: "Contanos qué querés",
        text: "Mandanos el link, una captura o solo describilo: \"una camiseta de Boca Juniors, talle M\". Si no tenés el link, lo buscamos nosotros.",
      },
      {
        title: "Aprobá la cotización",
        text: "Te mandamos el total exacto, con nuestra comisión del 10 al 20% incluida. No se cobra nada hasta que digas que sí.",
      },
      {
        title: "Lo compramos",
        text: "Lo compramos con nuestra cuenta local, en MercadoLibre o en la tienda local, y seguimos el pedido por vos en el chat.",
      },
      {
        title: "Te espera donde te quedes",
        text: "Tu pedido te espera donde te quedes en Buenos Aires, hotel o Airbnb.",
      },
    ],
    sections: [
      {
        title: "Por qué el turista se traba",
        paragraphs: [
          "Para comprar en MercadoLibre necesitás una cuenta, y la cuenta se verifica con DNI argentino. Sin DNI no podés terminar el registro, y además muchas tarjetas extranjeras se rechazan al pagar. Ahí entramos nosotros: compramos con nuestra cuenta local.",
        ],
      },
      {
        title: "Si ya estás acá o todavía planeás el viaje",
        paragraphs: [
          "Podés escribirnos antes de viajar o cuando ya estés en Buenos Aires. Te pasamos la cotización, compramos cuando la aprobás y tu pedido te espera donde te quedes.",
        ],
      },
      {
        title: "Dónde compra online Argentina",
        paragraphs: [
          "La mayoría de los argentinos compra online en MercadoLibre, y para casi todo: ropa, camisetas de fútbol, electrónica, vino, regalos.",
          "Cadenas locales como Frávega (electrónica) o Farmacity (farmacia y belleza) también venden en sus propias webs, y suelen pedir DNI o rechazar tarjetas extranjeras al pagar.",
        ],
        link: { href: "/es/comprar-en-mercadolibre-siendo-extranjero", label: "Guía: comprar en MercadoLibre siendo extranjero" },
      },
    ],
    faq: pick(FAQ_ES, ["where-shop-online", "ml-without-dni", "local-stores", "what-can-you-buy", "fee", "where-receive"]),
    waMessage: "¡Hola! Quiero comprar algo online en Argentina",
  },

  // ── MercadoLibre ────────────────────────────────────────────────────────────────────────────
  {
    lang: "en",
    path: "/en/buy-on-mercadolibre-as-a-foreigner",
    topic: "mercadolibre",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "How to buy on MercadoLibre Argentina as a foreigner (no DNI) | Concierge",
      description:
        "MercadoLibre Argentina asks for a DNI to open an account, so most tourists can't buy there. Concierge buys it for you: send the link on WhatsApp, approve the quote.",
    },
    eyebrow: "MercadoLibre · Buenos Aires",
    h1: "How to buy on MercadoLibre as a foreigner",
    lead: "You can't open a MercadoLibre Argentina account without an Argentine DNI, so as a tourist you usually can't buy there yourself. Concierge buys it for you: send us the product link on WhatsApp, approve the quote, and we buy it with our local account. Then it waits for you where you're staying in Buenos Aires.",
    steps: [
      {
        title: "Send us the link",
        text: "Copy the MercadoLibre link, or send a screenshot, on WhatsApp. Tell us the size, color or anything else that matters.",
      },
      {
        title: "Approve the quote",
        text: "We send you the exact total, with our fee of 10 to 20% included. Nothing is charged until you say yes.",
      },
      {
        title: "We buy it",
        text: "We buy it with our local account and follow the order for you. You see every step in the chat.",
      },
      {
        title: "It waits where you stay",
        text: "Your order waits for you where you're staying in Buenos Aires, hotel or Airbnb.",
      },
    ],
    sections: [
      {
        title: "Why MercadoLibre doesn't work for tourists",
        paragraphs: [
          "MercadoLibre Argentina verifies every buyer with a DNI, the Argentine national ID. Without one you can't finish signing up, and many foreign cards are declined at checkout anyway.",
          "It isn't only MercadoLibre: many local online stores ask for the same things. We buy there too.",
        ],
      },
      {
        title: "What we can buy for you",
        paragraphs: [
          "Almost anything sold on MercadoLibre or in a local store: clothes, football shirts, electronics, wine, leather, gifts to take home. Illegal or restricted items are out.",
        ],
      },
    ],
    faq: pick(FAQ_EN, ["ml-without-dni", "ml-foreign-card", "fee", "where-receive", "local-stores", "safe"]),
    waMessage: "Hi! I need help buying something on MercadoLibre",
  },
  {
    lang: "pt",
    path: "/pt/comprar-no-mercadolibre-sendo-estrangeiro",
    topic: "mercadolibre",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Como comprar no MercadoLibre da Argentina sendo estrangeiro (sem DNI) | Concierge",
      description:
        "O MercadoLibre da Argentina pede DNI para abrir conta, então a maioria dos turistas não consegue comprar. O Concierge compra por você: mande o link no WhatsApp.",
    },
    eyebrow: "MercadoLibre · Buenos Aires",
    h1: "Como comprar no MercadoLibre sendo estrangeiro",
    lead: "Sem DNI argentino não dá para abrir uma conta no MercadoLibre da Argentina, então, como turista, você normalmente não consegue comprar sozinho. O Concierge compra por você: manda o link do produto no WhatsApp, aprova o orçamento e a gente compra com a nossa conta local. Depois, ele fica te esperando onde você está hospedado em Buenos Aires.",
    steps: [
      {
        title: "Manda o link",
        text: "Copia o link do MercadoLibre, ou manda um print, no WhatsApp. Diz o tamanho, a cor ou o que mais importar.",
      },
      {
        title: "Aprova o orçamento",
        text: "A gente manda o total exato, com a nossa taxa de 10 a 20% incluída. Nada é cobrado até você dizer que sim.",
      },
      {
        title: "A gente compra",
        text: "Compramos com a nossa conta local e acompanhamos o pedido por você. Você vê cada passo no chat.",
      },
      {
        title: "Fica te esperando",
        text: "Seu pedido fica te esperando onde você está hospedado em Buenos Aires, hotel ou Airbnb.",
      },
    ],
    sections: [
      {
        title: "Por que o MercadoLibre não funciona para turistas",
        paragraphs: [
          "O MercadoLibre da Argentina verifica cada comprador com o DNI, o documento de identidade argentino. Sem ele você não termina o cadastro, e muitos cartões estrangeiros são recusados no checkout de qualquer jeito.",
          "Não é só o MercadoLibre: muitas lojas online locais pedem as mesmas coisas. A gente compra lá também.",
        ],
      },
      {
        title: "O que a gente pode comprar pra você",
        paragraphs: [
          "Quase tudo o que se vende no MercadoLibre ou numa loja local: roupa, camisa de futebol, eletrônicos, vinho, couro, presentes para levar. Itens ilegais ou restritos ficam de fora.",
        ],
      },
    ],
    faq: pick(FAQ_PT, ["ml-without-dni", "ml-foreign-card", "fee", "where-receive", "local-stores", "safe"]),
    waMessage: "Oi! Preciso de ajuda para comprar algo no MercadoLibre",
  },
  {
    lang: "es",
    path: "/es/comprar-en-mercadolibre-siendo-extranjero",
    topic: "mercadolibre",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Cómo comprar en MercadoLibre Argentina siendo extranjero (sin DNI) | Concierge",
      description:
        "MercadoLibre Argentina pide DNI argentino para abrir una cuenta, así que la mayoría de los extranjeros no puede comprar. Lo compramos por vos: mandanos el link por WhatsApp.",
    },
    eyebrow: "MercadoLibre · Buenos Aires",
    h1: "Cómo comprar en MercadoLibre siendo extranjero",
    lead: "Sin DNI argentino no podés abrir una cuenta en MercadoLibre Argentina, así que, como extranjero, normalmente no podés comprar por tu cuenta. En Concierge lo compramos por vos: nos mandás el link del producto por WhatsApp, aprobás la cotización y lo compramos con nuestra cuenta local. Después te espera donde te quedes en Buenos Aires.",
    steps: [
      {
        title: "Mandanos el link",
        text: "Copiá el link de MercadoLibre, o mandá una captura, por WhatsApp. Decinos el talle, el color o lo que importe.",
      },
      {
        title: "Aprobá la cotización",
        text: "Te mandamos el total exacto, con nuestra comisión del 10 al 20% incluida. No se cobra nada hasta que digas que sí.",
      },
      {
        title: "Lo compramos",
        text: "Lo compramos con nuestra cuenta local y seguimos el pedido por vos. Ves cada paso en el chat.",
      },
      {
        title: "Te espera donde te quedes",
        text: "Tu pedido te espera donde te quedes en Buenos Aires, hotel o Airbnb.",
      },
    ],
    sections: [
      {
        title: "Por qué MercadoLibre no funciona para extranjeros",
        paragraphs: [
          "MercadoLibre Argentina verifica a cada comprador con el DNI, el documento de identidad argentino. Sin DNI no podés terminar el registro, y además muchas tarjetas extranjeras se rechazan al pagar.",
          "No es solo MercadoLibre: muchas tiendas online locales piden lo mismo. Ahí también compramos.",
        ],
      },
      {
        title: "Qué podemos comprar por vos",
        paragraphs: [
          "Casi todo lo que se vende en MercadoLibre o en una tienda local: ropa, camisetas de fútbol, electrónica, vino, cuero, regalos para llevar. Lo ilegal o restringido queda afuera.",
        ],
      },
    ],
    faq: pick(FAQ_ES, ["ml-without-dni", "ml-foreign-card", "fee", "where-receive", "local-stores", "safe"]),
    waMessage: "¡Hola! Necesito ayuda para comprar algo en MercadoLibre",
  },

  // ── Ticketek / Passline ─────────────────────────────────────────────────────────────────────
  {
    lang: "en",
    path: "/en/ticketek-passline-without-dni",
    topic: "tickets",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Buy Ticketek and Passline tickets without a DNI | Concierge",
      description:
        "Ticketek and Passline usually ask for an Argentine DNI and decline many foreign cards. Concierge buys the tickets for you with our local account after you approve the quote.",
    },
    eyebrow: "Ticketek · Passline · Buenos Aires",
    h1: "Ticketek and Passline tickets without a DNI",
    lead: "Ticketek and Passline usually ask for an Argentine DNI to create the account or finish the purchase, and many foreign cards are declined, so buying on your own as a tourist rarely works. Concierge buys the tickets for you: send us the show on WhatsApp, approve the quote, and we buy them with our local account.",
    steps: [
      {
        title: "Send us the show",
        text: "The Ticketek or Passline link, or just the artist, date and venue, plus how many tickets and which section you want.",
      },
      {
        title: "We check and quote",
        text: "We go over that show's rules with you, including how its tickets are issued, and send the exact total with our 10 to 20% fee included.",
      },
      {
        title: "We buy them",
        text: "Once you approve, we buy the tickets with our local account, as long as they're still on sale.",
      },
      {
        title: "You get in",
        text: "Before you pay, you already know how you'll get the tickets for that specific show.",
      },
    ],
    sections: [
      {
        title: "Why ticket sites are hard for tourists",
        paragraphs: [
          "Both platforms usually tie the account to an Argentine ID, and checkout often rejects foreign cards. A local account and a card that works in Argentina solve both.",
        ],
      },
      {
        title: "What we can't promise",
        paragraphs: [
          "We can't promise availability: tickets depend on what's on sale when we buy. You only pay for tickets you approved in the quote.",
        ],
      },
    ],
    faq: pick(FAQ_EN, ["tickets-foreigners", "tickets-how-get", "fee", "pay-from-abroad", "safe"]),
    waMessage: "Hi! I need help buying tickets for a show in Buenos Aires",
  },
  {
    lang: "pt",
    path: "/pt/ticketek-passline-sem-dni",
    topic: "tickets",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Comprar ingressos na Ticketek e na Passline sem DNI | Concierge",
      description:
        "A Ticketek e a Passline costumam pedir DNI argentino e recusam muitos cartões estrangeiros. O Concierge compra os ingressos por você depois que você aprova o orçamento.",
    },
    eyebrow: "Ticketek · Passline · Buenos Aires",
    h1: "Ingressos na Ticketek e na Passline sem DNI",
    lead: "A Ticketek e a Passline costumam pedir DNI argentino para criar a conta ou finalizar a compra, e muitos cartões estrangeiros são recusados, então comprar sozinho como turista quase nunca funciona. O Concierge compra os ingressos por você: manda o show no WhatsApp, aprova o orçamento e a gente compra com a nossa conta local.",
    steps: [
      {
        title: "Manda o show",
        text: "O link da Ticketek ou da Passline, ou só o artista, a data e o local, e quantos ingressos e qual setor você quer.",
      },
      {
        title: "A gente confere e orça",
        text: "Revisamos com você as regras daquele show, inclusive como os ingressos são emitidos, e mandamos o total exato com a nossa taxa de 10 a 20% incluída.",
      },
      {
        title: "A gente compra",
        text: "Depois que você aprova, compramos os ingressos com a nossa conta local, desde que ainda estejam à venda.",
      },
      {
        title: "Você entra",
        text: "Antes de pagar, você já sabe como vai receber os ingressos daquele show.",
      },
    ],
    sections: [
      {
        title: "Por que os sites de ingressos são difíceis para turistas",
        paragraphs: [
          "As duas plataformas costumam ligar a conta a um documento argentino, e o checkout costuma recusar cartões estrangeiros. Uma conta local e um cartão que funciona na Argentina resolvem as duas coisas.",
        ],
      },
      {
        title: "O que a gente não pode prometer",
        paragraphs: [
          "A gente não pode prometer disponibilidade: os ingressos dependem do que estiver à venda na hora da compra. Você só paga pelos ingressos que aprovou no orçamento.",
        ],
      },
    ],
    faq: pick(FAQ_PT, ["tickets-foreigners", "tickets-how-get", "fee", "pay-from-abroad", "safe"]),
    waMessage: "Oi! Preciso de ajuda para comprar ingressos para um show em Buenos Aires",
  },
  {
    lang: "es",
    path: "/es/ticketek-passline-sin-dni",
    topic: "tickets",
    updated: UPDATED,
    kind: "guide",
    meta: {
      title: "Comprar entradas en Ticketek y Passline sin DNI | Concierge",
      description:
        "Ticketek y Passline suelen pedir DNI argentino y rechazan muchas tarjetas extranjeras. Compramos las entradas por vos con nuestra cuenta local cuando aprobás la cotización.",
    },
    eyebrow: "Ticketek · Passline · Buenos Aires",
    h1: "Entradas en Ticketek y Passline sin DNI",
    lead: "Ticketek y Passline suelen pedir DNI argentino para crear la cuenta o terminar la compra, y muchas tarjetas extranjeras se rechazan, así que comprar por tu cuenta siendo turista casi nunca funciona. En Concierge compramos las entradas por vos: nos mandás el show por WhatsApp, aprobás la cotización y las compramos con nuestra cuenta local.",
    steps: [
      {
        title: "Mandanos el show",
        text: "El link de Ticketek o Passline, o solo el artista, la fecha y el lugar, más cuántas entradas y qué sector querés.",
      },
      {
        title: "Revisamos y cotizamos",
        text: "Repasamos con vos las reglas de ese show, incluido cómo se emiten las entradas, y te mandamos el total exacto con nuestra comisión del 10 al 20% incluida.",
      },
      {
        title: "Las compramos",
        text: "Cuando aprobás, compramos las entradas con nuestra cuenta local, siempre que sigan a la venta.",
      },
      {
        title: "Entrás al show",
        text: "Antes de pagar ya sabés cómo vas a recibir las entradas de ese show.",
      },
    ],
    sections: [
      {
        title: "Por qué los sitios de entradas son difíciles para turistas",
        paragraphs: [
          "Las dos plataformas suelen atar la cuenta a un documento argentino, y al pagar suelen rechazar tarjetas extranjeras. Una cuenta local y una tarjeta que funciona en Argentina resuelven las dos cosas.",
        ],
      },
      {
        title: "Lo que no podemos prometer",
        paragraphs: [
          "No podemos prometer disponibilidad: las entradas dependen de lo que esté a la venta cuando compramos. Solo pagás las entradas que aprobaste en la cotización.",
        ],
      },
    ],
    faq: pick(FAQ_ES, ["tickets-foreigners", "tickets-how-get", "fee", "pay-from-abroad", "safe"]),
    waMessage: "¡Hola! Necesito ayuda para comprar entradas para un show en Buenos Aires",
  },

  // ── Gifts for someone in Buenos Aires (people abroad buying for friends or family there) ────
  // Christmas is an occasion, never a deadline: no "arrives by Christmas", no dates. Timing is
  // answered case by case before paying (FAQ "timing").
  {
    lang: "en",
    path: "/en/send-a-gift-in-buenos-aires",
    topic: "gifts",
    updated: GIFTS_UPDATED,
    kind: "guide",
    meta: {
      title: "Send a gift to someone in Buenos Aires from abroad | Concierge",
      description:
        "Want to give something to a friend or family member in Buenos Aires? Concierge buys it locally, on MercadoLibre or in a local store, and it waits for them there. Quote before you pay.",
    },
    eyebrow: "Gifts · Buenos Aires",
    h1: "Send a gift to someone in Buenos Aires",
    lead: "If you live abroad and want to give something to a friend or family member in Buenos Aires, Concierge buys it there for you. Send us the link, or just your idea, on WhatsApp, approve the quote, and we buy it with our local account. Then the gift waits for them in Buenos Aires.",
    steps: [
      {
        title: "Pick the gift",
        text: "Send a MercadoLibre or local store link, a screenshot, or just the idea: \"a bottle of Malbec for my dad\". If you don't have a link, we look for it.",
      },
      {
        title: "Approve the quote",
        text: "We send you the exact total, with our fee of 10 to 20% included. Nothing is charged until you say yes, and you don't need an Argentine card to pay.",
      },
      {
        title: "We buy it",
        text: "We buy it with our local account and follow the order for you. You see every step in the chat.",
      },
      {
        title: "It waits for them",
        text: "Tell us who it's for and where they are in Buenos Aires, and we coordinate the rest so the gift waits for them there.",
      },
    ],
    sections: [
      {
        title: "Why it's hard to do from abroad",
        paragraphs: [
          "Most Argentine online stores, MercadoLibre first, ask for an Argentine DNI to open an account, and many decline foreign cards at checkout. So buying something in Buenos Aires for someone who lives there is hard from another country. We buy it locally for you.",
        ],
      },
      {
        title: "Christmas gifts",
        paragraphs: [
          "Christmas is close, so tell us the date you have in mind. Before you pay, we tell you what we know about timing for that specific gift. We don't promise a date we can't control.",
        ],
      },
      {
        title: "What you can send",
        paragraphs: [
          "Almost anything sold on MercadoLibre or in a local store: clothes, football shirts, electronics, wine, books, things for the house. Illegal or restricted items are out.",
        ],
        link: { href: "/en/online-shopping-in-argentina", label: "Guide: online shopping in Argentina" },
      },
    ],
    faq: pick(FAQ_EN, ["pay-from-abroad", "fee", "timing", "what-can-you-buy", "safe"]),
    waMessage: "Hi! I want to send a gift to someone in Buenos Aires",
  },
  {
    lang: "pt",
    path: "/pt/presente-para-alguem-em-buenos-aires",
    topic: "gifts",
    updated: GIFTS_UPDATED,
    kind: "guide",
    meta: {
      title: "Mandar um presente para alguém em Buenos Aires | Concierge",
      description:
        "Quer dar um presente para um amigo ou parente em Buenos Aires? O Concierge compra aí, no MercadoLibre ou numa loja local, e o presente espera por ele lá. Orçamento antes de pagar.",
    },
    eyebrow: "Presentes · Buenos Aires",
    h1: "Mandar um presente para alguém em Buenos Aires",
    lead: "Se você mora fora e quer dar um presente para um amigo ou parente em Buenos Aires, o Concierge compra aí por você. Manda o link, ou só a ideia, no WhatsApp, aprova o orçamento e a gente compra com a nossa conta local. Depois o presente espera por ele em Buenos Aires.",
    steps: [
      {
        title: "Escolha o presente",
        text: "Manda o link do MercadoLibre ou de uma loja local, um print ou só a ideia: \"um vinho Malbec pro meu pai\". Se você não tem o link, a gente procura.",
      },
      {
        title: "Aprove o orçamento",
        text: "A gente manda o total exato, com a nossa taxa de 10 a 20% incluída. Nada é cobrado até você dizer sim, e você não precisa de cartão argentino para pagar.",
      },
      {
        title: "A gente compra",
        text: "Compramos com a nossa conta local e acompanhamos o pedido por você. Você vê cada passo no chat.",
      },
      {
        title: "O presente espera por ele",
        text: "Conta pra gente para quem é e onde a pessoa está em Buenos Aires, e a gente coordena o resto para o presente esperar por ela lá.",
      },
    ],
    sections: [
      {
        title: "Por que é difícil fazer isso de fora",
        paragraphs: [
          "A maioria das lojas online argentinas, a começar pelo MercadoLibre, pede DNI argentino para abrir conta, e muitas recusam cartão estrangeiro no pagamento. Então comprar algo em Buenos Aires para quem mora lá é difícil de outro país. A gente compra aí por você.",
        ],
      },
      {
        title: "Presentes de Natal",
        paragraphs: [
          "O Natal está perto, então conta pra gente a data que você tem em mente. Antes de você pagar, a gente diz o que sabe sobre o prazo desse presente. Não prometemos uma data que não controlamos.",
        ],
      },
      {
        title: "O que dá para mandar",
        paragraphs: [
          "Quase tudo que se vende no MercadoLibre ou numa loja local: roupa, camisas de futebol, eletrônicos, vinho, livros, coisas para a casa. Itens ilegais ou restritos ficam de fora.",
        ],
        link: { href: "/pt/compras-online-na-argentina", label: "Guia: compras online na Argentina" },
      },
    ],
    faq: pick(FAQ_PT, ["pay-from-abroad", "fee", "timing", "what-can-you-buy", "safe"]),
    waMessage: "Oi! Quero mandar um presente para alguém em Buenos Aires",
  },
  {
    lang: "es",
    path: "/es/regalo-para-alguien-en-buenos-aires",
    topic: "gifts",
    updated: GIFTS_UPDATED,
    kind: "guide",
    meta: {
      title: "Mandar un regalo a alguien en Buenos Aires desde el exterior | Concierge",
      description:
        "¿Querés regalarle algo a un amigo o familiar en Buenos Aires? Lo compramos allá, en MercadoLibre o en una tienda local, y le espera ahí. Cotización antes de pagar.",
    },
    eyebrow: "Regalos · Buenos Aires",
    h1: "Mandar un regalo a alguien en Buenos Aires",
    lead: "Si vivís afuera y querés regalarle algo a un amigo o familiar en Buenos Aires, en Concierge lo compramos allá por vos. Mandanos por WhatsApp el link, o solo la idea, aprobás la cotización y lo compramos con nuestra cuenta local. Después el regalo le espera en Buenos Aires.",
    steps: [
      {
        title: "Elegí el regalo",
        text: "Mandanos el link de MercadoLibre o de una tienda local, una captura o solo la idea: \"un Malbec para mi papá\". Si no tenés el link, lo buscamos nosotros.",
      },
      {
        title: "Aprobá la cotización",
        text: "Te mandamos el total exacto, con nuestra comisión del 10 al 20% incluida. No se cobra nada hasta que digas que sí, y no necesitás tarjeta argentina para pagar.",
      },
      {
        title: "Lo compramos",
        text: "Lo compramos con nuestra cuenta local y seguimos el pedido por vos. Ves cada paso en el chat.",
      },
      {
        title: "Le espera allá",
        text: "Contanos para quién es y dónde está en Buenos Aires, y coordinamos el resto para que el regalo le espere ahí.",
      },
    ],
    sections: [
      {
        title: "Por qué es difícil hacerlo desde afuera",
        paragraphs: [
          "La mayoría de las tiendas online argentinas, empezando por MercadoLibre, piden DNI argentino para abrir una cuenta, y muchas rechazan tarjetas extranjeras al pagar. Así que comprar algo en Buenos Aires para alguien que vive ahí es difícil desde otro país. Nosotros lo compramos allá por vos.",
        ],
      },
      {
        title: "Regalos de Navidad",
        paragraphs: [
          "Falta poco para Navidad, así que contanos la fecha que tenés en mente. Antes de que pagues, te decimos lo que sabemos del plazo de ese regalo. No prometemos una fecha que no depende de nosotros.",
        ],
      },
      {
        title: "Qué podés mandar",
        paragraphs: [
          "Casi todo lo que se vende en MercadoLibre o en una tienda local: ropa, camisetas de fútbol, electrónica, vino, libros, cosas para la casa. Lo ilegal o restringido queda afuera.",
        ],
        link: { href: "/es/compras-online-en-argentina", label: "Guía: compras online en Argentina" },
      },
    ],
    faq: pick(FAQ_ES, ["pay-from-abroad", "fee", "timing", "what-can-you-buy", "safe"]),
    waMessage: "¡Hola! Quiero mandarle un regalo a alguien en Buenos Aires",
  },

  // ── FAQ hubs ────────────────────────────────────────────────────────────────────────────────
  {
    lang: "en",
    path: "/en/faq",
    topic: "faq",
    updated: FAQ_UPDATED,
    kind: "faq",
    meta: {
      title: "Buying in Argentina as a foreigner: FAQ | Concierge",
      description:
        "Can you buy on MercadoLibre without a DNI? Shop in local online stores? Buy Ticketek tickets as a foreigner? Short answers, and how Concierge charges (10 to 20%).",
    },
    eyebrow: "FAQ",
    h1: "Buying in Argentina as a foreigner: questions and answers",
    lead: "Straight answers about MercadoLibre, local online stores, Ticketek and Passline when you don't have an Argentine DNI, and about how Concierge buys for you.",
    faq: pick(FAQ_EN, HUB_FAQ_IDS),
    waMessage: "Hi! I need help buying something in Argentina",
  },
  {
    lang: "pt",
    path: "/pt/faq",
    topic: "faq",
    updated: FAQ_UPDATED,
    kind: "faq",
    meta: {
      title: "Comprar na Argentina sendo estrangeiro: perguntas frequentes | Concierge",
      description:
        "Dá pra comprar no MercadoLibre sem DNI? Comprar em lojas online locais? Comprar ingresso na Ticketek sendo estrangeiro? Respostas curtas, e como o Concierge cobra.",
    },
    eyebrow: "Perguntas frequentes",
    h1: "Comprar na Argentina sendo estrangeiro: perguntas e respostas",
    lead: "Respostas diretas sobre MercadoLibre, lojas online locais, Ticketek e Passline quando você não tem DNI argentino, e sobre como o Concierge compra por você.",
    faq: pick(FAQ_PT, HUB_FAQ_IDS),
    waMessage: "Oi! Preciso de ajuda para comprar algo na Argentina",
  },
  {
    lang: "es",
    path: "/es/faq",
    topic: "faq",
    updated: FAQ_UPDATED,
    kind: "faq",
    meta: {
      title: "Comprar en Argentina siendo extranjero: preguntas frecuentes | Concierge",
      description:
        "¿Se puede comprar en MercadoLibre sin DNI? ¿Comprar en tiendas online locales? ¿Comprar entradas en Ticketek siendo extranjero? Respuestas cortas, y cómo cobra Concierge.",
    },
    eyebrow: "Preguntas frecuentes",
    h1: "Comprar en Argentina siendo extranjero: preguntas y respuestas",
    lead: "Respuestas directas sobre MercadoLibre, tiendas online locales, Ticketek y Passline cuando no tenés DNI argentino, y sobre cómo compramos por vos en Concierge.",
    faq: pick(FAQ_ES, HUB_FAQ_IDS),
    waMessage: "¡Hola! Necesito ayuda para comprar algo en Argentina",
  },
]

export const GUIDE_PAGES: ReadonlyMap<string, GuideContent> = new Map(PAGES.map((p) => [p.path, p]))

// Every topic exists once in every language, so the hreflang sets are complete and reciprocal
// (Google drops an hreflang that the other page doesn't return). Checked at build time.
for (const topic of new Set(PAGES.map((p) => p.topic))) {
  for (const lang of GUIDE_LANGS) {
    const n = PAGES.filter((p) => p.topic === topic && p.lang === lang).length
    if (n !== 1) throw new Error(`guide topic "${topic}" has ${n} pages in "${lang}" (want exactly 1)`)
  }
}

/** The same page in every language, itself included, in GUIDE_LANGS order. */
export function languageVersions(page: GuideContent): GuideContent[] {
  return GUIDE_LANGS.map((lang) => PAGES.find((p) => p.topic === page.topic && p.lang === lang)!)
}

/** hreflang → path for a page's topic. English is the x-default. */
export function hreflangPaths(page: GuideContent): Record<string, string> {
  const versions = languageVersions(page)
  const paths: Record<string, string> = Object.fromEntries(versions.map((v) => [v.lang, v.path]))
  return { ...paths, "x-default": paths.en }
}

export function getGuide(path: string): GuideContent {
  const page = GUIDE_PAGES.get(path)
  if (!page) throw new Error(`unknown guide page: ${path}`)
  return page
}

/** Guides (not the FAQ hubs) in one language, for the footer links. */
export function guidesIn(lang: GuideLang): GuideContent[] {
  return PAGES.filter((p) => p.lang === lang && p.kind === "guide")
}
