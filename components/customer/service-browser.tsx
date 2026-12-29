"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BusinessLogo } from "@/components/business-logo";
import { ALL, ServiceTiles } from "@/components/customer/service-tiles";
import { RatingLine } from "@/components/ratings/stars";
import type { RatingSummary } from "@/lib/ratings";
import { TRADES } from "@/lib/trades";

export type Partner = { id: string; name: string; barangay: string | null; tradeSlug: string | null; logoPath: string | null; rating: RatingSummary | null };

export function ServiceBrowser({ partners, canBook }: { partners: Partner[]; canBook: boolean }) {
  const [trade, setTrade] = useState<string>(ALL);
  const [query, setQuery] = useState("");

  const tradeName = (slug: string | null) => TRADES.find((t) => t.slug === slug)?.name ?? "Service";
  const current = trade === ALL ? null : TRADES.find((t) => t.slug === trade) ?? null;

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

      <ServiceTiles chosen={trade} onChoose={setTrade} />

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-2xl font-extrabold tracking-tight" aria-live="polite">
          {shown.length} {shown.length === 1 ? "business" : "businesses"} in Ipil
        </h3>
        <div className="relative sm:w-80">
          <label htmlFor="partner-search" className="sr-only">
            {searchLabel}
          </label>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--ink)]/60" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            id="partner-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or barangay"
            className="block min-h-12 w-full rounded-md border border-[var(--rule)] bg-white pl-11 pr-3 text-base transition-shadow focus-visible:border-[var(--ink)] focus-visible:shadow-[0_0_0_3px_var(--carbon)] focus-visible:outline-2 focus-visible:outline-transparent"
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-lg border border-[var(--rule)] bg-white px-6 py-10 text-center">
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
        // the key plays the short fade again when another service is chosen
        <ul key={trade} className="home-in mt-4 grid gap-3 sm:grid-cols-2">
          {shown.map((p) => (
            <li key={p.id} className="flex min-w-0 flex-col justify-between rounded-lg border border-[var(--rule)] bg-white p-5 transition-colors hover:border-[var(--ink)]">
              <div className="flex items-start gap-4">
                <BusinessLogo path={p.logoPath} tradeSlug={p.tradeSlug} className="h-16 w-16 rounded-lg border border-[var(--rule)]" />
                <div className="min-w-0">
                  <p className="text-xl font-bold leading-snug tracking-tight [overflow-wrap:anywhere]">{p.name}</p>
                  <p className="text-sm">{tradeName(p.tradeSlug)}</p>
                  {p.barangay ? <p className="text-sm">Brgy. {p.barangay}, Ipil</p> : null}
                  <RatingLine rating={p.rating} className="mt-1 text-sm" />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                <Link
                  href={`/businesses/${p.id}`}
                  className="inline-flex min-h-11 items-center rounded-md bg-[var(--ink)] px-6 font-medium text-white transition-colors hover:bg-[var(--teal)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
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