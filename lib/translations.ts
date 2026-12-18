export type Lang = "en" | "es" | "pt"

interface LangConfig {
  waLink: string
  header: { cta: string }
  hero: { h1: string; h1Echo: string; subtitle: string; cta: string; chatCta: string }
  howItWorks: {
    title: string
    steps: Array<{ title: string; description: string }>
  }
  services: {
    title: string
    items: Array<{ title: string; description: string }>
  }
  testimonials: { title: string }
  about: { title: string; body: string; contact: string }
  faq: {
    title: string
    items: Array<{ q: string; a: string }>
  }
  finalCta: { h2: string; subtitle: string; cta: string; chatCta: string }
  footer: {
    tagline: string
    linkLabels: string[]
    legal: string
  }
  /** /track/<token> — order tracking for a client (CRM-backed orders). */
  tracking: {
    title: string
    numberLabel: string
    statusLabel: string
    /** Status line before the payment is in (no step reached yet). */
    awaitingPayment: string
    cancelled: string
    noteLabel: string
    itemsLabel: string
    addressLabel: string
    /** aria-label of the ES/EN/PT switcher. */
    languageLabel: string
    steps: Record<
      | "PAYMENT_RECEIVED"
      | "PURCHASED"
      | "PURCHASE_CONFIRMED"
      | "SHIPPED_TO_US"
      | "RECEIVED"
      | "IN_DELIVERY"
      | "DELIVERED",
      string
    >
    questions: string
    whatsapp: string
    unavailable: string
  }
}

export const translations: Record<Lang, LangConfig> = {
  en: {
    waLink:
      "https://wa.me/5491158637341?text=Hi!%20I'm%20spending%20some%20time%20in%20BA%20and%20need%20someone%20local%20to%20help%20me%20out",
    header: {
      cta: "Chat with us",
    },
    hero: {
      h1: "Local, handled.",
      h1Echo: "You just enjoy.",
      subtitle:
        "Can't pay with foreign cards or create a local account? We handle it.",
      chatCta: "No WhatsApp? Chat here",
      cta: "Chat on WhatsApp",
    },
    howItWorks: {
      title: "How it works",
      steps: [
        {
          title: "Message us on WhatsApp",
          description:
            "Tell us what you need — MercadoLibre orders, local store purchases or a gift for someone here.",
        },
        {
          title: "Your local concierge handles everything",
          description: "We research, buy, book, and coordinate it all for you.",
        },
        {
          title: "Receive your order",
          description:
            "We deliver wherever you are. Everything managed through the chat.",
        },
      ],
    },
    services: {
      title: "What we can do",
      items: [
        {
          title: "Online Shopping",
          description:
            "We buy for you on MercadoLibre, Fravega, Farmacity, and any local store",
        },
        {
          title: "Gifts in Buenos Aires",
          description:
            "Send the idea from abroad, we buy it here and it waits for them",
        },
        {
          title: "Local Products",
          description:
            "Artisan goods, wine, leather, sweets — packaged for travel",
        },
      ],
    },
    testimonials: {
      title: "What our clients say",
    },
    about: {
      title: "Who's behind Concierge?",
      body: "We're a local team in Buenos Aires. We know how frustrating it is to visit Argentina and not be able to buy, pay, or book things because of card and account restrictions. We created Concierge to fix that — a simple WhatsApp message connects you with someone who handles everything locally, so you can enjoy your trip.",
      contact: "Questions? Email us at info@concierge.com.ar",
    },
    faq: {
      title: "Frequently asked questions",
      items: [
        {
          q: "How does payment work?",
          a: "We send you a payment link in the chat. You always see the exact total before paying.",
        },
        {
          q: "Is this safe?",
          a: "Yes. We send you a detailed quote before charging anything. No payment without your approval.",
        },
        {
          q: "What if something goes wrong?",
          a: "We handle returns and claims on your behalf. If there's an issue, the risk is on us.",
        },
        {
          q: "Do you deliver to my hotel or Airbnb?",
          a: "Yes, anywhere in Buenos Aires. Just send us the address.",
        },
        {
          q: "What can't you buy?",
          a: "Illegal or restricted items. Everything else, yes.",
        },
        {
          q: "Do I need to create an account?",
          a: "No. Just WhatsApp or our chat. That's it.",
        },
        {
          q: "What languages do you speak?",
          a: "English, Español, and Português.",
        },
      ],
    },
    finalCta: {
      h2: "Ready to shop like a local?",
      subtitle: "It starts with a message. Tell us what you need.",
      chatCta: "No WhatsApp? Chat here",
      cta: "Chat on WhatsApp",
    },
    footer: {
      tagline: "MercadoLibre, local stores, gifts — handled.",
      linkLabels: ["How it works", "Services", "FAQ", "About", "Privacy Policy"],
      legal: "© 2026 Concierge. All rights reserved.",
    },
    tracking: {
      title: "Order tracking",
      numberLabel: "Tracking number",
      statusLabel: "Current status",
      awaitingPayment: "Awaiting payment",
      cancelled: "Order cancelled",
      noteLabel: "Note from your concierge",
      itemsLabel: "Your order",
      addressLabel: "Delivery address",
      languageLabel: "Language",
      steps: {
        PAYMENT_RECEIVED: "Payment received",
        PURCHASED: "Purchased",
        PURCHASE_CONFIRMED: "Purchase confirmed",
        SHIPPED_TO_US: "On its way to us",
        RECEIVED: "Received by us",
        IN_DELIVERY: "Out for delivery",
        DELIVERED: "Delivered",
      },
      questions: "Questions about your order?",
      whatsapp: "Message us on WhatsApp",
      unavailable: "We couldn't load your order right now. Please try again in a few minutes, or message us on WhatsApp.",
    },
  },

  es: {
    waLink:
      "https://wa.me/5491158637341?text=Hola!%20Voy%20a%20estar%20un%20tiempo%20en%20BA%20y%20necesito%20alguien%20local%20que%20me%20d%C3%A9%20una%20mano",
    header: {
      cta: "Chatear con nosotros",
    },
    hero: {
      h1: "Nos encargamos de lo local.",
      h1Echo: "Encárgate de disfrutar.",
      subtitle:
        "No podés pagar con tarjeta extranjera? No podés crear cuenta local? Escribinos — compramos, reservamos y entregamos por vos.",
      chatCta: "¿Sin WhatsApp? Chateá acá",
      cta: "Chateá por WhatsApp",
    },
    howItWorks: {
      title: "Cómo funciona",
      steps: [
        {
          title: "Escribinos por WhatsApp",
          description:
            "Contanos qué necesitás — pedidos en MercadoLibre, compras en tiendas locales o un regalo para alguien de acá.",
        },
        {
          title: "Tu concierge local se encarga de todo",
          description:
            "Investigamos, compramos, reservamos y coordinamos todo por vos.",
        },
        {
          title: "Recibí tu pedido",
          description:
            "Te lo entregamos donde estés. Todo se gestiona por el chat.",
        },
      ],
    },
    services: {
      title: "Qué podemos hacer",
      items: [
        {
          title: "Compras Online",
          description:
            "Compramos por vos en MercadoLibre, Fravega, Farmacity y cualquier tienda local",
        },
        {
          title: "Regalos en Buenos Aires",
          description:
            "Mandanos la idea desde afuera, lo compramos acá y lo espera",
        },
        {
          title: "Productos Locales",
          description: "Artesanías, vinos, cuero, dulces típicos para llevar",
        },
      ],
    },
    testimonials: {
      title: "Lo que dicen nuestros clientes",
    },
    about: {
      title: "Quiénes somos",
      body: "Somos un equipo local en Buenos Aires. Sabemos lo frustrante que es visitar Argentina y no poder comprar, pagar o reservar por restricciones de tarjetas y cuentas. Creamos Concierge para resolver eso — un simple mensaje de WhatsApp te conecta con alguien que gestiona todo localmente, para que vos disfrutes tu viaje.",
      contact: "Consultas? Escribinos a info@concierge.com.ar",
    },
    faq: {
      title: "Preguntas frecuentes",
      items: [
        {
          q: "Cómo funciona el pago?",
          a: "Te mandamos un link de pago por el chat. Siempre ves el total exacto antes de pagar.",
        },
        {
          q: "Es seguro?",
          a: "Sí. Te mandamos cotización detallada antes de cobrar. Sin pago sin tu aprobación.",
        },
        {
          q: "Qué pasa si hay un problema?",
          a: "Gestionamos devoluciones y reclamos por vos. Si hay un problema, el riesgo es nuestro.",
        },
        {
          q: "Entregan a mi hotel o Airbnb?",
          a: "Sí, a cualquier dirección en Buenos Aires. Solo mandanos la dirección.",
        },
        {
          q: "Qué no pueden comprar?",
          a: "Artículos ilegales o restringidos. Todo lo demás, sí.",
        },
        {
          q: "Necesito crear una cuenta?",
          a: "No. Solo WhatsApp o nuestro chat. Nada más.",
        },
        {
          q: "En qué idiomas trabajan?",
          a: "English, Español y Português.",
        },
      ],
    },
    finalCta: {
      h2: "Listo para comprar como un local?",
      subtitle: "Empieza con un mensaje. Contanos qué necesitás.",
      chatCta: "¿Sin WhatsApp? Chateá acá",
      cta: "Chateá por WhatsApp",
    },
    footer: {
      tagline: "MercadoLibre, tiendas locales, regalos — resuelto.",
      linkLabels: [
        "Cómo funciona",
        "Servicios",
        "FAQ",
        "Quiénes somos",
        "Política de privacidad",
      ],
      legal: "© 2026 Concierge. Todos los derechos reservados.",
    },
    tracking: {
      title: "Seguimiento del pedido",
      numberLabel: "Número de seguimiento",
      statusLabel: "Estado actual",
      awaitingPayment: "Esperando el pago",
      cancelled: "Pedido cancelado",
      noteLabel: "Nota de tu concierge",
      itemsLabel: "Tu pedido",
      addressLabel: "Dirección de entrega",
      languageLabel: "Idioma",
      steps: {
        PAYMENT_RECEIVED: "Pago recibido",
        PURCHASED: "Comprado",
        PURCHASE_CONFIRMED: "Compra confirmada",
        SHIPPED_TO_US: "En camino a nosotros",
        RECEIVED: "Recibido por nosotros",
        IN_DELIVERY: "En reparto",
        DELIVERED: "Entregado",
      },
      questions: "¿Dudas sobre tu pedido?",
      whatsapp: "Escribinos por WhatsApp",
      unavailable: "No pudimos cargar tu pedido en este momento. Probá de nuevo en unos minutos o escribinos por WhatsApp.",
    },
  },

  pt: {
    waLink:
      "https://wa.me/5491158637341?text=Oi!%20Vou%20ficar%20um%20tempo%20em%20BA%20e%20preciso%20de%20algu%C3%A9m%20local%20que%20me%20d%C3%AA%20uma%20m%C3%A3o",
    header: {
      cta: "Falar conosco",
    },
    hero: {
      h1: "A gente cuida do local.",
      h1Echo: "Cuide de aproveitar.",
      subtitle:
        "Não consegue pagar com cartão estrangeiro? Não consegue criar conta local? Fale conosco — compramos, reservamos e entregamos pra você.",
      chatCta: "Sem WhatsApp? Chat aqui",
      cta: "Fale pelo WhatsApp",
    },
    howItWorks: {
      title: "Como funciona",
      steps: [
        {
          title: "Mande mensagem no WhatsApp",
          description:
            "Diga o que precisa — pedidos no MercadoLibre, compras em lojas locais ou um presente para alguém daqui.",
        },
        {
          title: "Seu concierge local cuida de tudo",
          description:
            "Pesquisamos, compramos, reservamos e coordenamos tudo pra você.",
        },
        {
          title: "Receba seu pedido",
          description:
            "Entregamos onde você estiver. Tudo gerenciado pelo chat.",
        },
      ],
    },
    services: {
      title: "O que podemos fazer",
      items: [
        {
          title: "Compras Online",
          description:
            "Compramos pra você no MercadoLibre, Fravega, Farmacity e qualquer loja local",
        },
        {
          title: "Presentes em Buenos Aires",
          description:
            "Manda a ideia de fora, a gente compra aqui e fica esperando",
        },
        {
          title: "Produtos Locais",
          description: "Artesanato, vinhos, couro, doces típicos para levar",
        },
      ],
    },
    testimonials: {
      title: "O que nossos clientes dizem",
    },
    about: {
      title: "Quem somos",
      body: "Somos uma equipe local em Buenos Aires. Sabemos como é frustrante visitar a Argentina e não conseguir comprar, pagar ou reservar por restrições de cartões e contas. Criamos o Concierge pra resolver isso — uma simples mensagem no WhatsApp te conecta com alguém que resolve tudo localmente, pra você aproveitar sua viagem.",
      contact: "Dúvidas? Escreva pra info@concierge.com.ar",
    },
    faq: {
      title: "Perguntas frequentes",
      items: [
        {
          q: "Como funciona o pagamento?",
          a: "Enviamos um link de pagamento pelo chat. Você sempre vê o total exato antes de pagar.",
        },
        {
          q: "É seguro?",
          a: "Sim. Enviamos cotação detalhada antes de cobrar. Sem pagamento sem sua aprovação.",
        },
        {
          q: "E se algo der errado?",
          a: "Cuidamos de devoluções e reclamações por você. Se houver problema, o risco é nosso.",
        },
        {
          q: "Entregam no meu hotel ou Airbnb?",
          a: "Sim, em qualquer endereço em Buenos Aires. Só mande o endereço.",
        },
        {
          q: "O que não podem comprar?",
          a: "Itens ilegais ou restritos. Todo o resto, sim.",
        },
        {
          q: "Preciso criar uma conta?",
          a: "Não. Só WhatsApp ou nosso chat. Só isso.",
        },
        {
          q: "Em quais idiomas trabalham?",
          a: "English, Español e Português.",
        },
      ],
    },
    finalCta: {
      h2: "Pronto para comprar como um local?",
      subtitle: "Começa com uma mensagem. Diga o que precisa.",
      chatCta: "Sem WhatsApp? Chat aqui",
      cta: "Fale pelo WhatsApp",
    },
    footer: {
      tagline: "MercadoLibre, lojas locais, presentes — resolvido.",
      linkLabels: ["Como funciona", "Serviços", "FAQ", "Quem somos", "Política de privacidade"],
      legal: "© 2026 Concierge. Todos os direitos reservados.",
    },
    tracking: {
      title: "Acompanhamento do pedido",
      numberLabel: "Número de acompanhamento",
      statusLabel: "Status atual",
      awaitingPayment: "Aguardando pagamento",
      cancelled: "Pedido cancelado",
      noteLabel: "Nota do seu concierge",
      itemsLabel: "Seu pedido",
      addressLabel: "Endereço de entrega",
      languageLabel: "Idioma",
      steps: {
        PAYMENT_RECEIVED: "Pagamento recebido",
        PURCHASED: "Comprado",
        PURCHASE_CONFIRMED: "Compra confirmada",
        SHIPPED_TO_US: "A caminho até nós",
        RECEIVED: "Recebido por nós",
        IN_DELIVERY: "Saiu para entrega",
        DELIVERED: "Entregue",
      },
      questions: "Dúvidas sobre o seu pedido?",
      whatsapp: "Fale com a gente no WhatsApp",
      unavailable: "Não conseguimos carregar o seu pedido agora. Tente de novo em alguns minutos ou fale com a gente no WhatsApp.",
    },
  },
}
