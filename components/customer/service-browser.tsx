"use client";

import Image from "next/image";
import Link from "next/link";
import { RatingLine } from "@/components/ratings/stars";
import type { RatingSummary } from "@/lib/ratings";
import { useMemo, useState } from "react";
import { TradeIcon } from "@/components/customer/trade-icon";
import { ALL_TRADES_INFO, TRADE_INFO, type TradeInfo } from "@/lib/customer/trade-info";
import { TRADES } from "@/lib/trades";
import { BusinessLogo } from "@/components/business-logo";

export type Partner = { id: string; name: string; barangay: string | null; tradeSlug: string | null; logoPath: string | null; rating: RatingSummary | null };

const ALL = "all";

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--carbon)]" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Banner for the chosen trade: a photo of someone doing the work, with the
// text on a teal fade so it stays readable. Without a photo it is plain teal.
function TradeBanner({ title, info, slug }: { title: string; info: TradeInfo; slug: string | null }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const hasPhoto = !photoFailed;

  return (
    <div className={`relative mt-5 flex overflow-hidden rounded-xl bg-[var(--teal)] text-white ${hasPhoto ? "min-h-[30rem] sm:min-h-[22rem]" : ""}`}>
      {hasPhoto ? (
        <>
          <Image
            src={info.image}
            alt={info.imageAlt}
            fill
            sizes="(min-width: 1024px) 1000px, 100vw"
            priority={slug === null}
            onError={() => setPhotoFailed(true)}
            className="object-cover object-[70%_center]"
          />
          {/* Phones: fade from the bottom, where the text sits. Wider: fade from the left. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-[var(--teal)] from-35% via-[var(--teal)]/75 via-60% to-transparent sm:bg-linear-to-r sm:from-30% sm:via-55%"
          />
        </>
      ) : slug ? (
        <div aria-hidden="true" className="pointer-events-none absolute -right-6 -top-6 text-white/10 sm:right-4 sm:top-1/2 sm:-translate-y-1/2">
          <TradeIcon slug={slug} className="h-40 w-40 sm:h-52 sm:w-52" />
        </div>
      ) : null}

      <div className={`relative flex w-full flex-col px-5 py-6 sm:justify-center sm:px-8 sm:py-8 ${hasPhoto ? "justify-end" : "justify-center"}`}>
        <div className="max-w-xl">
          <p className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{title}</p>
          <p className="mt-2 text-lg text-white/90">{info.headline}</p>
          <ul className="mt-5 space-y-2.5">
            {info.points.map((p) => (
              <li key={p} className="flex gap-2.5">
                <Check />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function ServiceBrowser({ partners, canBook }: { partners: Partner[]; canBook: boolean }) {
  const [trade, setTrade] = useState<string>(ALL);
  const [query, setQuery] = useState("");

  const tradeName = (slug: string | null) => TRADES.find((t) => t.slug === slug)?.name ?? "Service";
  const current = trade === ALL ? null : TRADES.find((t) => t.slug === trade) ?? null;
  const info = current ? TRADE_INFO[current.slug] : ALL_TRADES_INFO;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return partners.filter(
      (p) =>
        (trade === ALL || p.tradeSlug === trade) &&
        (!q || p.name.toLowerCase().includes(q) || (p.barangay ?? "").toLowerCase().includes(q))
    );
  }, [partners, trade, query]);

  const searchLabel = current ? `Search ${current.name.toLowerCase()} businesses` : "Search businesses";

  return (
    <section aria-labelledby="services-heading">
      <h2 id="services-heading" className="sr-only">
        Services
      </h2>

      {/* Trade pills: scroll sideways on phones */}
      <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Choose a service">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {[{ slug: ALL, name: "All services" }, ...TRADES].map((t) => {
            const active = trade === t.slug;
            return (
              <button
                key={t.slug}
                type="button"
                onClick={() => setTrade(t.slug)}
                aria-pressed={active}
                className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] ${
                  active
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                    : "border-[var(--rule)] bg-white hover:border-[var(--ink)]"
                }`}
              >
                {t.slug !== ALL ? (
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full ${active ? "bg-[var(--carbon)] text-[var(--ink)]" : "bg-[var(--glass)]"}`}>
                    <TradeIcon slug={t.slug} className="h-4 w-4" />
                  </span>
                ) : null}
                {t.name}
              </button>
            );
          })}
        </div>
      </div>

      <TradeBanner key={trade} title={current ? current.name : "All services"} info={info} slug={current?.slug ?? null} />

      {/* Search */}
      <div className="mt-5">
        <label htmlFor="partner-search" className="sr-only">
          {searchLabel}
        </label>
        <div className="relative">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--ink)]/60" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            id="partner-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${searchLabel} by name or barangay`}
            className="block min-h-12 w-full rounded-lg border border-[var(--rule)] bg-white pl-11 pr-3 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)]"
          />
        </div>
      </div>

      <h3 className="mt-6 text-xl font-bold tracking-tight" aria-live="polite">
        {shown.length} {shown.length === 1 ? "business" : "businesses"} in Ipil
      </h3>

      {shown.length === 0 ? (
        <div className="mt-3 flex flex-col items-center rounded-xl border border-[var(--rule)] bg-white px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--glass)] text-[var(--teal)]">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
            </svg>
          </span>
          {query.trim() ? (
            <>
              <p className="mt-4 text-lg font-semibold">No business matches “{query.trim()}”</p>
              <p className="mt-1 max-w-sm">Check the spelling, or search by barangay instead.</p>
              <button type="button" onClick={() => setQuery("")} className="mt-5 min-h-11 rounded-md border border-[var(--ink)] px-5 font-medium hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">
                Clear search
              </button>
            </>
          ) : (
            <>
              <p className="mt-4 text-lg font-semibold">
                No {current ? current.name.toLowerCase() : ""} business yet
              </p>
              <p className="mt-1 max-w-sm">
                Partner businesses in Ipil are still being added. Try another service, or check back soon.
              </p>
              {current ? (
                <button type="button" onClick={() => setTrade(ALL)} className="mt-5 min-h-11 rounded-md border border-[var(--ink)] px-5 font-medium hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">
                  See all services
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {shown.map((p) => (
            <li key={p.id} className="flex min-w-0 flex-col rounded-xl border border-[var(--rule)] bg-white p-4">
              <div className="flex items-start gap-3">
                <BusinessLogo path={p.logoPath} tradeSlug={p.tradeSlug} className="h-14 w-14 rounded-xl border border-[var(--rule)]" />
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold">{p.name}</p>
                  <p className="text-sm">{tradeName(p.tradeSlug)}</p>
                  {p.barangay ? <p className="text-sm">Brgy. {p.barangay}, Ipil</p> : null}
                                    <RatingLine rating={p.rating} className="mt-1 text-sm" />
                </div>
              </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                <Link
                  href={`/businesses/${p.id}`}
                  className="inline-flex min-h-11 items-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
                >
                  {canBook ? "Book" : "View services"}
                  <span className="sr-only">: {p.name}</span>
                </Link>
                {canBook ? null : <span className="text-sm">Verify your ID to book</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}