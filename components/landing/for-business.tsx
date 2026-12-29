"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// sample names and numbers, only for the pictures
const WORKERS = [
  { name: "Marco", note: "On another job at 9:00 AM", free: false },
  { name: "Jenny", note: "Free, has the skill, 1 job this week", free: true },
  { name: "Ramil", note: "On leave until Friday", free: false },
];
const BARS = [32, 45, 38, 60, 82, 66, 41, 35, 48, 57, 70, 96];
const LETTERS = "JFMAMJJASOND";

export function ForBusiness() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ scrollTrigger: { trigger: ".crew-demo", start: "top 75%" } })
          .from(".crew-row", { x: -32, autoAlpha: 0, stagger: 0.14, duration: 0.5, ease: "power3.out" })
          .to(".crew-busy", { opacity: 0.7, duration: 0.4 }, "+=0.15")
          .from(".crew-pick", { scaleX: 0, transformOrigin: "left center", duration: 0.55, ease: "power3.inOut" }, "<")
          .from(".crew-tag", { scale: 0, rotate: -20, duration: 0.45, ease: "back.out(2)" });
        gsap.from(".chart-bar", { scaleY: 0, transformOrigin: "bottom", stagger: 0.05, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".chart-demo", start: "top 78%" } });
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} id="business" aria-labelledby="business-h" className="scroll-mt-14">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 id="business-h" className="landing-reveal max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
          Run the business without the notebook
        </h2>

        <div className="mt-14 grid items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div className="landing-reveal">
            <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">Know who is free</h3>
            <p className="mt-3 max-w-[28rem] text-lg leading-relaxed">
              For every job, eServiceMo suggests workers who have the skill, are not on leave and have no other job at that time. It tells you why, and you make the final choice.
            </p>
          </div>
          <ul className="crew-demo space-y-2" aria-label="Sample crew suggestion">
            {WORKERS.map((w) => (
              <li key={w.name} className={`crew-row relative flex items-center gap-4 overflow-hidden rounded border px-4 py-4 sm:px-6 ${w.free ? "border-[var(--ink)] bg-white lg:-mx-4 lg:py-6" : "crew-busy border-[var(--rule)]"}`}>
                {w.free ? <span aria-hidden="true" className="crew-pick absolute inset-0 bg-[var(--carbon)]" /> : null}
                <span aria-hidden="true" className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] font-bold text-white">
                  {w.name[0]}
                </span>
                <span className="relative min-w-0 flex-1">
                  <span className="block text-lg font-bold">{w.name}</span>
                  <span className="block">{w.note}</span>
                </span>
                {w.free ? <span className="crew-tag relative rounded bg-[var(--ink)] px-3 py-1.5 text-sm font-medium text-white">Suggested</span> : null}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-20 grid items-center gap-8 lg:mt-28 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-16">
          <div className="chart-demo order-2 lg:order-1" role="img" aria-label="Sample chart of money received each month">
            <div className="flex h-52 items-end gap-1.5 border-b-2 border-[var(--ink)] sm:h-72 sm:gap-3">
              {BARS.map((h, i) => (
                <span key={i} className={`chart-bar flex-1 rounded-t ${i === BARS.length - 1 ? "bg-[var(--teal)]" : "bg-[#8fb9bd]"}`} style={{ height: `${h}%` }} />
              ))}
            </div>
            <div className="mt-2 flex gap-1.5 text-center text-sm sm:gap-3">
              {LETTERS.split("").map((l, i) => (
                <span key={i} className="flex-1">
                  {l}
                </span>
              ))}
            </div>
          </div>
          <div className="landing-reveal order-1 lg:order-2">
            <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">See your money clearly</h3>
            <p className="mt-3 max-w-[28rem] text-lg leading-relaxed">Money received each month, who still owes a balance, and the profit of each job. Print it or open it in Excel.</p>
          </div>
        </div>
      </div>
    </section>
  );
}