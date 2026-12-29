"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { focusRing } from "@/components/brand-shell";
import { TradeIcon } from "@/components/customer/trade-icon";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// The headline and the job order change together. Prices are only samples.
const SAMPLES = [
  { slug: "air-conditioning", trade: "Air-conditioning", phrase: "aircon cleaned?", rows: ["Aircon cleaning", "Saturday, 9:00 AM", "1 technician", "\u20B11,500.00"] },
  { slug: "catering", trade: "Catering", phrase: "party catered?", rows: ["Food for 50 guests", "Sunday, 11:00 AM", "Cook and 3 servers", "\u20B117,500.00"] },
  { slug: "glass-aluminum", trade: "Glass and aluminum", phrase: "window replaced?", rows: ["Broken glass", "Monday, 8:00 AM", "1 skilled worker", "\u20B12,800.00"] },
  { slug: "computer-cctv", trade: "Computer and CCTV", phrase: "CCTV installed?", rows: ["CCTV installation", "Thursday, 1:00 PM", "Installer and helper", "\u20B16,500.00"] },
  { slug: "beauty-wellness", trade: "Beauty and wellness", phrase: "nails done?", rows: ["Manicure and pedicure", "Friday, 3:00 PM", "1 nail technician", "\u20B1350.00"] },
];
const LABELS = ["Service", "Schedule", "Crew", "Quotation"];
const SECONDS = 3.4;

// Where each paper sits: the front one, the two copies behind it, and the ones out of sight.
const PLACE = [
  "z-40 bg-white",
  "z-30 translate-x-4 translate-y-4 rotate-2 bg-[var(--carbon)]",
  "z-20 translate-x-8 translate-y-8 rotate-[4deg] bg-[var(--pink)]",
  "z-10 translate-x-8 translate-y-8 rotate-[4deg] bg-[var(--pink)] opacity-0",
  // the one that just left
  "z-50 -translate-x-[60%] translate-y-10 -rotate-12 bg-white opacity-0",
];

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovering, setHovering] = useState(false);

  // change every few seconds, unless paused or the visitor prefers less motion
  useEffect(() => {
    if (!playing || hovering || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      if (!document.hidden) setNow((n) => (n + 1) % SAMPLES.length);
    }, SECONDS * 1000);
    return () => clearInterval(timer);
  }, [playing, hovering]);

  // the papers drift up while the page scrolls
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1024px)", () => {
        gsap.to(".hero-papers", { yPercent: -14, rotate: -3, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 } });
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} className="mx-auto grid max-w-6xl gap-x-10 gap-y-12 px-5 pb-24 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-center lg:pb-32 lg:pt-14">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.9rem,9.8vw,4.6rem)] font-extrabold leading-[1.02] tracking-[-0.04em] lg:text-[clamp(3.5rem,5.6vw,4.6rem)]">
          <span className="sr-only">Need your aircon cleaned, party catered, window replaced, CCTV installed or nails done?</span>
          <span aria-hidden="true" className="block overflow-hidden pb-[0.08em]">
            <span className="landing-rise block">Need your</span>
          </span>
          <span aria-hidden="true" className="landing-rise-box grid overflow-hidden">
            {SAMPLES.map((s, i) => {
              const gone = i === (now + SAMPLES.length - 1) % SAMPLES.length;
              return (
                <span
                  key={s.slug}
                  className={`col-start-1 row-start-1 w-fit whitespace-nowrap rounded-md bg-[var(--carbon)] px-[0.16em] pb-[0.1em] transition-transform duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${
                    i === now ? "translate-y-0" : gone ? "-translate-y-[110%]" : "translate-y-[110%] duration-0"
                  }`}
                >
                  {s.phrase}
                </span>
              );
            })}
          </span>
        </h1>
        <p className="landing-fade mt-7 max-w-[32rem] text-lg leading-relaxed [animation-delay:350ms] sm:text-xl">
          Book a local business in Ipil, Zamboanga Sibugay. Get a quotation, see who is coming, and follow the job until it is paid.
        </p>
        <div className="landing-fade mt-8 grid gap-3 [animation-delay:450ms] sm:flex sm:flex-wrap">
          <Link href="/register" className={`landing-button rounded-md bg-[var(--ink)] px-7 py-4 text-center text-lg font-medium text-white ${focusRing}`}>
            Create account
          </Link>
          <Link href="/login" className={`rounded-md border border-[var(--ink)] px-7 py-4 text-center text-lg font-medium transition-colors hover:bg-white ${focusRing}`}>
            Log in
          </Link>
        </div>
      </div>

      <div className="landing-fade [animation-delay:550ms]" onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}>
        <div className="hero-papers relative mx-auto h-[19.5rem] w-full max-w-[21rem] sm:max-w-md lg:max-w-none">
          {SAMPLES.map((s, i) => {
            const place = (i - now + SAMPLES.length) % SAMPLES.length;
            return (
              <div
                key={s.slug}
                aria-hidden={place !== 0}
                className={`absolute inset-0 bottom-8 right-8 rounded border border-[var(--ink)]/15 p-5 shadow-[0_10px_30px_-12px_rgba(16,48,58,0.35)] transition-all duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${PLACE[place]}`}
              >
                <div className={`transition-opacity duration-300 ${place === 0 || place === 4 ? "opacity-100 delay-200" : "opacity-0"}`}>
                  <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
                    <p className="flex min-w-0 items-center gap-2 text-lg font-bold">
                      <TradeIcon slug={s.slug} className="h-6 w-6 shrink-0 text-[var(--teal)]" />
                      Job order
                    </p>
                    <span className="text-sm">Sample</span>
                  </div>
                  <dl>
                    {LABELS.map((label, n) => (
                      <div key={label} className="flex items-baseline justify-between gap-4 border-b border-dashed border-[var(--rule)] py-2.5">
                        <dt className="text-sm">{label}</dt>
                        <dd className="text-right font-semibold tabular-nums">{s.rows[n]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex items-center justify-center gap-1.5 lg:mt-8" role="group" aria-label="Choose a sample service">
          {SAMPLES.map((s, i) => (
            <button
              key={s.slug}
              type="button"
              title={s.trade}
              aria-label={s.trade}
              aria-pressed={i === now}
              onClick={() => {
                setNow(i);
                setPlaying(false);
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-300 ${i === now ? "bg-[var(--ink)] text-[var(--carbon)]" : "hover:bg-white"} ${focusRing}`}
            >
              <TradeIcon slug={s.slug} className="h-5 w-5" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPlaying(!playing)}
            aria-label={playing ? "Stop changing" : "Change by itself"}
            className={`ml-1 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--rule)] hover:bg-white motion-reduce:hidden ${focusRing}`}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
              {playing ? <path d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" /> : <path d="M6 4l10 6-10 6z" />}
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}