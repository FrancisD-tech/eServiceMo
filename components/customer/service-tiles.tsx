"use client";

import Image from "next/image";
import { useState } from "react";
import { TradeIcon } from "@/components/customer/trade-icon";
import { ALL_TRADES_INFO, TRADE_INFO } from "@/lib/customer/trade-info";
import { TRADES } from "@/lib/trades";

export const ALL = "all";
const TILES = [{ slug: ALL, name: "All services" }, ...TRADES];

// One tile per service. On wide screens the chosen tile grows and shows a
// short line about it. Uses the photos in public/trades when they exist.
export function ServiceTiles({ chosen, onChoose }: { chosen: string; onChoose: (slug: string) => void }) {
  const [noPhoto, setNoPhoto] = useState<string[]>([]);
  return (
    <div role="group" aria-label="Choose a service" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:h-64">
      {TILES.map((t) => {
        const active = chosen === t.slug;
        const info = TRADE_INFO[t.slug] ?? ALL_TRADES_INFO;
        const photo = !noPhoto.includes(t.slug);
        return (
          <button
            key={t.slug}
            type="button"
            aria-pressed={active}
            onClick={() => onChoose(t.slug)}
            className={`group relative flex min-h-28 min-w-0 flex-col justify-between overflow-hidden rounded-lg p-3.5 text-left text-white transition-[flex-grow,background-color] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] lg:basis-0 ${
              active ? "bg-[var(--teal)] lg:grow-[2.8]" : "bg-[var(--ink)] hover:bg-[var(--ink-2)] lg:grow"
            }`}
          >
            {photo ? (
              <>
                <Image
                  src={info.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 420px, 50vw"
                  onError={() => setNoPhoto((l) => [...l, t.slug])}
                  className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                />
                {/* keeps the white text readable on any photo */}
                <span aria-hidden="true" className={`absolute inset-0 bg-linear-to-t to-[var(--ink)]/35 ${active ? "from-[var(--teal)] via-[var(--teal)]/75" : "from-[var(--ink)] via-[var(--ink)]/75"}`} />
              </>
            ) : null}
            <span className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-300 ${active ? "bg-[var(--carbon)] text-[var(--ink)]" : photo ? "bg-[var(--ink)]/75" : "bg-white/15"}`}>
              {t.slug === ALL ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
                </svg>
              ) : (
                <TradeIcon slug={t.slug} className="h-5 w-5" />
              )}
            </span>
            <span className="relative mt-4 block">
              <span className={`block font-bold leading-tight tracking-tight ${active ? "text-lg lg:text-2xl" : ""}`}>{t.name}</span>
              {active ? <span className="home-in mt-1.5 hidden w-80 max-w-full text-white/95 lg:block">{info.headline}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}