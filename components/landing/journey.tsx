"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, useState } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// One sample booking. Each step fills in one line of the job order.
const STEPS = [
  { title: "Send a request", text: "Once your ID is checked, choose a service, a date and your address. Add photos if they help.", row: "Request", value: "Aircon cleaning", stamp: "Request sent" },
  { title: "Get a quotation", text: "The business looks at the job and sends you the price. Nothing starts until you accept it.", row: "Quotation", value: "\u20B11,800.00", stamp: "Price accepted" },
  { title: "Pay the down payment", text: "Only if the business asks for one. Upload your receipt and they confirm it.", row: "Down payment", value: "\u20B1900.00", stamp: "Payment confirmed" },
  { title: "See who is coming", text: "The business chooses a crew that has the right skill and is free on your date.", row: "Crew", value: "Marco, technician", stamp: "Crew chosen" },
  { title: "Follow the job", text: "You see when the crew leaves, when they arrive and when the work is finished.", row: "Status", value: "Crew on the way", stamp: "On the way" },
  { title: "Pay the balance", text: "Check the final bill, pay what is left, then rate the business.", row: "Balance", value: "\u20B1900.00, paid", stamp: "Fully paid" },
];

export function Journey() {
  const root = useRef<HTMLElement>(null);
  const [now, setNow] = useState(0);

  useGSAP(
    () => {
      // the steps are equally tall, so the scroll progress tells which one is current
      ScrollTrigger.create({
        trigger: ".journey-steps",
        start: "top 62%",
        end: "bottom 62%",
        onUpdate: (self) => setNow(Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length))),
      });
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(".journey-line", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".journey-steps", start: "top 62%", end: "bottom 62%", scrub: 0.4 } });
        gsap.fromTo(".journey-sheet", { rotate: -4 }, { rotate: 2, ease: "none", scrollTrigger: { trigger: ".journey-steps", start: "top bottom", end: "bottom top", scrub: 0.8 } });
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} id="how" aria-labelledby="how-h" className="scroll-mt-16 bg-white">
      <div className="mx-auto max-w-6xl px-5 pb-16 pt-20 sm:px-8 lg:pb-28 lg:pt-28">
        <h2 id="how-h" className="landing-reveal max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
          One job order, from request to fully paid
        </h2>

        <div className="mt-10 lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-20">
          {/* the job order stays in view while the steps scroll */}
          <div className="sticky top-[4.25rem] z-10 -mx-5 bg-white px-5 pb-4 pt-2 sm:mx-0 sm:px-0 lg:order-2 lg:top-28 lg:self-start lg:py-10">
            <div className="journey-sheet relative rounded border border-[var(--ink)]/15 bg-[var(--glass)] px-4 pb-7 pt-3 shadow-[0_14px_40px_-18px_rgba(16,48,58,0.45)] sm:px-6 lg:pb-24 lg:pt-6">
              <div className="flex items-baseline justify-between border-b-2 border-[var(--ink)] pb-2 lg:pb-3">
                <p className="font-bold lg:text-2xl">Job order</p>
                <p className="text-sm">Sample</p>
              </div>
              <dl>
                {STEPS.map((s, i) => (
                  <div key={s.row} className="flex items-baseline justify-between gap-4 border-b border-dashed border-[var(--ink)]/25 py-1 text-sm lg:py-3 lg:text-base">
                    <dt>{s.row}</dt>
                    <dd
                      className={`text-right font-semibold tabular-nums transition-[clip-path] duration-500 ease-out motion-reduce:transition-none ${i <= now ? "[clip-path:inset(0_0_0_0)]" : "[clip-path:inset(0_100%_0_0)]"}`}
                    >
                      {s.row === "Status" && now > i ? "Work finished" : s.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p
                key={now}
                aria-hidden="true"
                className="landing-stamp absolute -bottom-3 right-4 rounded border-2 border-[var(--teal)] bg-white px-3 py-1 text-sm font-bold text-[var(--teal)] lg:bottom-6 lg:right-6 lg:border-[3px] lg:px-4 lg:py-2 lg:text-xl"
              >
                {STEPS[now].stamp}
              </p>
            </div>
          </div>

          <ol className="journey-steps relative mt-6 lg:order-1 lg:mt-0">
            <span aria-hidden="true" className="absolute bottom-0 left-[1.1rem] top-0 w-0.5 bg-[var(--rule)]/50" />
            <span aria-hidden="true" className="journey-line absolute bottom-0 left-[1.1rem] top-0 w-0.5 origin-top bg-[var(--teal)]" />
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative flex min-h-[38vh] items-center gap-5 lg:min-h-[58vh]">
                <span
                  aria-hidden="true"
                  className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 font-bold transition-colors duration-300 ${i <= now ? "border-[var(--teal)] bg-[var(--teal)] text-white" : "border-[var(--rule)] bg-white"}`}
                >
                  {i + 1}
                </span>
                <div className={`transition-opacity duration-500 motion-reduce:transition-none ${i === now ? "opacity-100" : "lg:opacity-65"}`}>
                  <h3 className="text-2xl font-bold tracking-tight sm:text-4xl">{s.title}</h3>
                  <p className="mt-2 max-w-[26rem] text-lg leading-relaxed">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}