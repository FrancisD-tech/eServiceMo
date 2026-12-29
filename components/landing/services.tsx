"use client";

import { useState } from "react";
import { TradeIcon } from "@/components/customer/trade-icon";

// The steps are the real ones the owners tick in their jobs (lib/workflow).
const TRADES = [
  { slug: "glass-aluminum", name: "Glass and aluminum", text: "Windows, doors, broken glass and frames.", steps: ["Materials ready", "Installed", "Checked with you"] },
  { slug: "computer-cctv", name: "Computer and CCTV", text: "Repairs, network and camera installation.", steps: ["Parts and tools ready", "Work done", "Tested"] },
  { slug: "catering", name: "Catering", text: "Packages and dishes for any number of guests.", steps: ["Supplies bought", "Food cooked", "Venue decorated", "Food served"] },
  { slug: "air-conditioning", name: "Air-conditioning", text: "Cleaning, repair and installation.", steps: ["Unit checked", "Work done", "Tested"] },
  { slug: "beauty-wellness", name: "Beauty and wellness", text: "Hair, nails, make-up and more, for one person or a group.", steps: ["Each person's service is ticked when it is done"] },
];

function Steps({ steps }: { steps: string[] }) {
  return (
    <ul className="space-y-2.5">
      {steps.map((s, i) => (
        <li key={s} className="landing-fade flex items-center gap-3 text-lg" style={{ animationDelay: `${250 + i * 110}ms` }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 rounded-full bg-[var(--carbon)] p-1 text-[var(--ink)]" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {s}
        </li>
      ))}
    </ul>
  );
}

export function Services() {
  const [open, setOpen] = useState(2);
  const now = TRADES[open];

  return (
    <section id="services" aria-labelledby="services-h" className="scroll-mt-14 bg-[var(--ink)] text-white">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 id="services-h" className="landing-reveal max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
          Five kinds of work, each with its own steps
        </h2>
        <div className="mt-12 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16">
          <ul className="border-t border-white/20">
            {TRADES.map((t, i) => {
              const active = i === open;
              return (
                <li key={t.slug} className="landing-reveal border-b border-white/20">
                  <button
                    type="button"
                    aria-expanded={active}
                    onClick={() => setOpen(i)}
                    // a mouse only has to pass over it; the panel on the right does not move the list
                    onPointerEnter={(e) => e.pointerType === "mouse" && window.innerWidth >= 1024 && setOpen(i)}
                    className="group flex w-full items-center gap-4 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)] lg:py-5"
                  >
                    <TradeIcon slug={t.slug} className={`h-8 w-8 shrink-0 transition-colors duration-300 ${active ? "text-[var(--carbon)]" : "text-white/75"}`} />
                    <span className={`text-2xl font-bold tracking-tight transition-[transform,color] duration-300 motion-reduce:transition-none sm:text-4xl ${active ? "translate-x-2 text-[var(--carbon)]" : ""}`}>{t.name}</span>
                  </button>
                  {/* phones: the steps open under the name */}
                  <div className={`grid transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none lg:hidden ${active ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`} inert={!active}>
                    <div className="overflow-hidden">
                      <div className="pb-6 pl-12">
                        <p className="mb-4 text-white/85">{t.text}</p>
                        {active ? <Steps steps={t.steps} /> : null}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {/* wide screens: one panel that changes */}
          <div className="hidden lg:block" aria-live="polite">
            <div key={now.slug} className="sticky top-28 rounded bg-[var(--ink-2)] p-8">
              <TradeIcon slug={now.slug} className="landing-draw h-36 w-36 text-[var(--carbon)] [stroke-width:0.9]" />
              <p className="mt-6 text-lg text-white/85">{now.text}</p>
              <p className="mb-4 mt-6 border-t border-white/20 pt-6 font-bold">What you will see ticked</p>
              <Steps steps={now.steps} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}