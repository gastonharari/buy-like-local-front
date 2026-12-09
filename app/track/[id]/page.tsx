import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  LEGACY_TRACKING_ORDERS,
  LEGACY_TRACKING_STEPS,
  fetchTracking,
  formatStepDate,
  isTrackingStepKey,
  resolveTrackingLang,
  type CRMTracking,
  type LegacyTrackingOrder,
} from "@/lib/tracking"
import { translations, type Lang } from "@/lib/translations"

// Order tracking page. Not linked from the landing and not indexed: the link is sent to the
// client directly.
//
// - New orders: read from the CRM on every request (server to server, X-Internal-Token), so an
//   operator's status change shows on the next load. Localized EN/ES/PT.
// - The one legacy order in lib/tracking.ts renders exactly as before (English, no dates).

export const dynamic = "force-dynamic"
export const revalidate = 0

export const metadata: Metadata = {
  title: "Order tracking — Concierge",
  robots: "noindex, nofollow",
}

export default async function TrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ lang?: string | string[] }>
}) {
  const { id } = await params
  const legacy = LEGACY_TRACKING_ORDERS[id]
  if (legacy) return <LegacyTracking id={id} order={legacy} />

  const { lang: langParam } = await searchParams
  const result = await fetchTracking(id)
  if (result.kind === "not_found") notFound()
  if (result.kind === "unavailable") {
    return <TrackingUnavailable id={id} lang={resolveTrackingLang(langParam, null)} />
  }
  return <CRMTrackingView tracking={result.tracking} lang={resolveTrackingLang(langParam, result.tracking.language)} />
}

function Shell({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-clip bg-background px-4 py-12">
      {/* Same backdrop as the landing hero (app/page.tsx), fading into the page background. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[32rem]">
        <Image src="/buenos-aires-obelisco-night.jpg" alt="" fill priority className="object-cover" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/70 to-background" />
      </div>
      <main lang={lang} className="relative z-10 mx-auto max-w-md space-y-8">
        {children}
      </main>
    </div>
  )
}

function Brand() {
  return (
    <Link href="/" className="text-sm font-semibold tracking-wide text-primary">
      CONCIERGE
    </Link>
  )
}

const LANGS: { lang: Lang; label: string }[] = [
  { lang: "es", label: "ES" },
  { lang: "en", label: "EN" },
  { lang: "pt", label: "PT" },
]

// Same link, another language: ?lang= wins over the order's language (resolveTrackingLang).
function LangSwitcher({ id, lang }: { id: string; lang: Lang }) {
  return (
    <nav aria-label={translations[lang].tracking.languageLabel} data-testid="tracking-lang" className="flex gap-1 text-xs">
      {LANGS.map((l) => {
        const active = l.lang === lang
        return (
          <Link
            key={l.lang}
            href={`/track/${encodeURIComponent(id)}?lang=${l.lang}`}
            hrefLang={l.lang}
            aria-current={active ? "true" : undefined}
            replace
            scroll={false}
            className={[
              "rounded-full border px-2.5 py-1 font-semibold",
              active ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            {l.label}
          </Link>
        )
      })}
    </nav>
  )
}

function TrackingHeader({ id, lang }: { id: string; lang: Lang }) {
  return (
    <header className="space-y-2">
      <div className="flex items-center justify-between gap-4">
        <Brand />
        <LangSwitcher id={id} lang={lang} />
      </div>
      <h1 className="text-3xl font-bold text-foreground font-display">{translations[lang].tracking.title}</h1>
    </header>
  )
}

function WhatsAppFooter({ lang }: { lang: Lang }) {
  const t = translations[lang]
  return (
    <p className="text-sm text-muted-foreground">
      {t.tracking.questions}{" "}
      <a href={t.waLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
        {t.tracking.whatsapp}
      </a>
    </p>
  )
}

function CRMTrackingView({ tracking, lang }: { tracking: CRMTracking; lang: Lang }) {
  const t = translations[lang].tracking
  const status = tracking.cancelled
    ? t.cancelled
    : tracking.current && isTrackingStepKey(tracking.current)
      ? t.steps[tracking.current]
      : t.awaitingPayment
  // A step key this build doesn't know (a newer CRM) is skipped rather than shown raw.
  const steps = tracking.steps.filter((s) => isTrackingStepKey(s.key))
  const items = (tracking.items ?? []).filter((i) => i.name)
  const address = tracking.delivery_address?.trim()

  return (
    <Shell lang={lang}>
      <TrackingHeader id={tracking.token} lang={lang} />

      {(items.length > 0 || address) && (
        <section data-testid="tracking-order" className="space-y-4">
          {items.length > 0 && (
            <div>
              <p className="text-sm text-muted-foreground">{t.itemsLabel}</p>
              <ul className="mt-2 space-y-1">
                {items.map((item, i) => (
                  <li key={i} data-testid="tracking-item" className="flex gap-3 text-base text-foreground">
                    <span className="min-w-0 flex-1 break-words">
                      {item.name}
                      {item.variant?.trim() && (
                        <span data-testid="tracking-item-variant" className="block text-sm text-muted-foreground">
                          {item.variant.trim()}
                        </span>
                      )}
                    </span>
                    {item.quantity != null && (
                      <span data-testid="tracking-item-quantity" className="shrink-0 text-muted-foreground">
                        × {item.quantity}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {address && (
            <div>
              <p className="text-sm text-muted-foreground">{t.addressLabel}</p>
              <p data-testid="tracking-address" className="mt-1 whitespace-pre-line break-words text-base text-foreground">
                {address}
              </p>
            </div>
          )}
        </section>
      )}

      <section className="rounded-[var(--radius)] border border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">{t.statusLabel}</p>
        <p
          data-testid="tracking-status"
          data-cancelled={tracking.cancelled}
          className={["mt-1 text-xl font-semibold", tracking.cancelled ? "text-destructive" : "text-primary"].join(" ")}
        >
          {status}
        </p>

        <ol className="mt-6 space-y-5">
          {steps.map((step, i) => {
            // A status is a milestone: once reached it's ticked, the current one included.
            const done = step.reached
            const active = !tracking.cancelled && step.key === tracking.current
            return (
              <li
                key={step.key}
                data-step={step.key}
                data-step-done={done}
                className="flex items-center gap-3"
                aria-current={active ? "step" : undefined}
              >
                <span
                  className={[
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    done ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
                    active && "ring-2 ring-primary/40 ring-offset-2 ring-offset-card",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span className="flex flex-col">
                  <span
                    className={[done ? "text-foreground" : "text-muted-foreground", active && "font-semibold"]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {t.steps[step.key]}
                  </span>
                  {done && step.reached_at && (
                    <time data-testid="tracking-step-date" dateTime={step.reached_at} className="text-xs text-muted-foreground">
                      {formatStepDate(step.reached_at, lang)}
                    </time>
                  )}
                </span>
              </li>
            )
          })}
        </ol>
      </section>

      {tracking.public_note && (
        <section
          data-testid="tracking-note"
          className="rounded-[var(--radius)] border border-primary/40 bg-primary/10 p-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t.noteLabel}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-foreground">{tracking.public_note}</p>
        </section>
      )}

      <WhatsAppFooter lang={lang} />

      {/* Reference for support, not something the client needs up front. */}
      <footer className="border-t border-border pt-4">
        <p className="text-xs text-muted-foreground">{t.numberLabel}</p>
        <p data-testid="tracking-number" className="break-all font-mono text-xs text-muted-foreground">
          {tracking.token}
        </p>
      </footer>
    </Shell>
  )
}

function TrackingUnavailable({ id, lang }: { id: string; lang: Lang }) {
  const t = translations[lang]
  return (
    <Shell lang={lang}>
      <TrackingHeader id={id} lang={lang} />
      <section data-testid="tracking-unavailable" className="rounded-[var(--radius)] border border-border bg-card p-6">
        <p className="text-sm text-foreground">{t.tracking.unavailable}</p>
        <a
          href={t.waLink}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block font-semibold text-primary underline"
        >
          {t.tracking.whatsapp}
        </a>
      </section>
    </Shell>
  )
}

// The pre-CRM order: unchanged markup and copy.
function LegacyTracking({ id, order }: { id: string; order: LegacyTrackingOrder }) {
  return (
    <div className="min-h-dvh bg-background px-4 py-12">
      <main className="mx-auto max-w-md space-y-8">
        <header className="space-y-2">
          <Brand />
          <h1 className="text-3xl font-bold text-foreground font-display">Order tracking</h1>
          <p className="text-sm text-muted-foreground">Tracking number</p>
          <p data-testid="tracking-number" className="break-all font-mono text-sm text-foreground">
            {id}
          </p>
        </header>

        <section className="rounded-[var(--radius)] border border-border bg-card p-6">
          <p className="text-sm text-muted-foreground">Current status</p>
          <p data-testid="tracking-status" className="mt-1 text-xl font-semibold text-primary">
            {LEGACY_TRACKING_STEPS[order.current]}
          </p>

          <ol className="mt-6 space-y-5">
            {LEGACY_TRACKING_STEPS.map((step, i) => {
              // A status is a milestone: once reached it's ticked, the current one included.
              const done = i <= order.current
              const active = i === order.current
              return (
                <li
                  key={step}
                  data-step-done={done}
                  className="flex items-center gap-3"
                  aria-current={active ? "step" : undefined}
                >
                  <span
                    className={[
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                      done ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
                      active && "ring-2 ring-primary/40 ring-offset-2 ring-offset-card",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <span
                    className={[done ? "text-foreground" : "text-muted-foreground", active && "font-semibold"]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {step}
                  </span>
                </li>
              )
            })}
          </ol>
        </section>

        <p className="text-sm text-muted-foreground">
          Questions about your order? Reply to us on WhatsApp.
        </p>
      </main>
    </div>
  )
}
