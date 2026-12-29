"use client";

import { useState } from "react";
import Link from "next/link";
import { Bricolage_Grotesque, IBM_Plex_Mono } from "next/font/google";
import Image from "next/image";

const display = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
});

const entry = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-entry",
});

const tradeDemos = [
  {
    id: "ac",
    code: "01",
    name: "Air-conditioning",
    tag: "HVAC Service",
    service: "Split-type AC deep cleaning",
    crew: "Lead technician + 1 helper",
    schedule: "Saturday · 09:00 AM",
    quote: "₱1,800.00",
    deposit: "₱900.00",
    balance: "₱900.00 due after job",
    steps: ["Booking request", "Down payment verified", "Crew dispatched", "Balance settled"],
    activeStep: 2,
  },
  {
    id: "glass",
    code: "02",
    name: "Glass & aluminum",
    tag: "Fabrication",
    service: "Sliding window site measurement",
    crew: "Estimator + installer",
    schedule: "Monday · 10:30 AM",
    quote: "₱6,400.00",
    deposit: "₱3,200.00",
    balance: "₱3,200.00 on install",
    steps: ["Site measurement", "Custom quote sent", "Fabrication prep", "Final install"],
    activeStep: 1,
  },
  {
    id: "tech",
    code: "03",
    name: "Computer & CCTV",
    tag: "Diagnostics",
    service: "4-camera CCTV check-up & repair",
    crew: "Field tech specialist",
    schedule: "Tomorrow · 01:30 PM",
    quote: "₱2,500.00",
    deposit: "₱1,000.00",
    balance: "₱1,500.00 on handover",
    steps: ["Issue logged", "Hardware check-up", "On-site fix", "Test & sign-off"],
    activeStep: 2,
  },
  {
    id: "catering",
    code: "04",
    name: "Catering",
    tag: "Events",
    service: "50-pax seminar lunch package",
    crew: "Kitchen team + delivery van",
    schedule: "Friday · 11:00 AM",
    quote: "₱17,500.00",
    deposit: "₱8,750.00",
    balance: "₱8,750.00 event day",
    steps: ["Headcount quote", "50% deposit locked", "Kitchen prep", "Venue setup"],
    activeStep: 2,
  },
  {
    id: "beauty",
    code: "05",
    name: "Beauty & wellness",
    tag: "Appointment",
    service: "Hair rebonding & treatment",
    crew: "Senior stylist",
    schedule: "Sunday · 02:00 PM",
    quote: "₱2,200.00",
    deposit: "₱500.00",
    balance: "₱1,700.00 after session",
    steps: ["Slot reserved", "Deposit uploaded", "In-chair session", "Receipt closed"],
    activeStep: 1,
  },
] as const;

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

export default function Home() {
  const [selectedId, setSelectedId] = useState<string>(tradeDemos[0].id);
  const active = tradeDemos.find((t) => t.id === selectedId) ?? tradeDemos[0];

  return (
    <div
      className={`${display.variable} ${entry.variable} esm min-h-screen bg-[var(--bg)] text-[var(--ink)] selection:bg-[var(--accent)] selection:text-black`}
      style={{ fontFamily: "var(--font-display), system-ui, sans-serif" }}
    >
      <style>{`
        .esm {
          --bg: #07090e;
          --surface: #0f131c;
          --surface-2: #151b28;
          --ink: #f8fafc;
          --muted: #94a3b8;
          --line: rgba(248, 250, 252, 0.12);
          --accent: #a3e635; /* electric lime signal */
          --accent-2: #38bdf8; /* crisp cyan secondary */
          --ease: cubic-bezier(0.16, 1, 0.3, 1);
        }

        /* Subtle grid texture */
        .bg-grid {
          background-image:
            linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px);
          background-size: 48px 48px;
        }

        /* Scroll progress rail */
        @keyframes rail-grow {
          from { transform: scaleX(0); }
          to   { transform: scaleX(1); }
        }
        .scroll-rail {
          transform-origin: left;
          animation: rail-grow linear both;
          animation-timeline: scroll(root);
        }

        /* Headline clip wipe */
        @keyframes wipe {
          from {
            clip-path: inset(0 0 100% 0);
            transform: translateY(24px);
            opacity: 0;
          }
          to {
            clip-path: inset(0 0 0 0);
            transform: translateY(0);
            opacity: 1;
          }
        }
        .wipe {
          animation: wipe 0.85s var(--ease) both;
        }
        .wipe-2 { animation-delay: 0.1s; }
        .wipe-3 { animation-delay: 0.2s; }

        /* Smooth state morph when switching trades */
        @keyframes morph {
          from { opacity: 0; transform: translateY(10px) scale(0.99); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .morph {
          animation: morph 0.32s var(--ease) both;
        }

        /* Infinite ticker */
        @keyframes ticker {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        .ticker-track {
          display: flex;
          width: max-content;
          animation: ticker 28s linear infinite;
        }
        .ticker-wrap:hover .ticker-track {
          animation-play-state: paused;
        }

        /* Live pulse dot */
        @keyframes ping-soft {
          0%   { transform: scale(1); opacity: 0.8; }
          100% { transform: scale(2.8); opacity: 0; }
        }
        .pulse-dot::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 9999px;
          background: var(--accent);
          animation: ping-soft 2s cubic-bezier(0, 0, 0.2, 1) infinite;
        }

        /* Bento card hover lift & border glow */
        .bento-card {
          transition: transform 0.28s var(--ease), border-color 0.28s ease, background-color 0.28s ease;
        }
        .bento-card:hover {
          transform: translateY(-3px);
          border-color: rgba(163, 230, 53, 0.45);
          background-color: var(--surface-2);
        }

        .btn-prime {
          transition: transform 0.2s var(--ease), box-shadow 0.2s var(--ease), background-color 0.2s ease;
        }
        .btn-prime:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 30px -10px rgba(163, 230, 53, 0.45);
        }
        .btn-prime:active {
          transform: translateY(0) scale(0.98);
        }

        @media (prefers-reduced-motion: reduce) {
          .scroll-rail, .wipe, .morph, .ticker-track, .pulse-dot::after {
            animation: none !important;
            clip-path: none !important;
            opacity: 1 !important;
            transform: none !important;
          }
          .bento-card, .btn-prime {
            transition: none !important;
          }
        }
      `}</style>

      {/* Scroll Progress Bar */}
      <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent">
        <div className="scroll-rail h-full w-full bg-[var(--accent)]" />
      </div>

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link
            href="/"
            className={`flex items-center gap-2.5 text-lg font-bold tracking-tight text-white ${focusRing}`}
          >
            <span
              aria-hidden="true"
              className="relative block h-8 shrink-0 overflow-hidden rounded-lg bg-white p-0.5 sm:h-9"
              style={{ aspectRatio: "1331 / 1269" }}
            >
              <Image
                src="/logo.jpg"
                alt=""
                width={2048}
                height={2048}
                sizes="60px"
                priority
                className="absolute max-w-none"
                style={{
                  width: "153.87%",
                  height: "auto",
                  left: "-22.16%",
                  top: "-31.36%",
                }}
              />
            </span>
            <span>eServiceMo</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className={`rounded-full px-4 py-2 text-sm font-medium text-[var(--muted)] transition-colors hover:text-white ${focusRing}`}
            >
              Log in
            </Link>
            <Link
              href="/register"
              className={`btn-prime rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-black hover:bg-[#bef264] ${focusRing}`}
            >
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <main className="bg-grid">
        {/* Asymmetric Full-Bleed Split Hero */}
        <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:py-24">
          <div>
            <div className="wipe mb-6 inline-flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 font-[family-name:var(--font-entry)] text-xs uppercase tracking-[0.14em] text-[var(--muted)]">
              <span className="pulse-dot relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" />
              Ipil, Zamboanga Sibugay
            </div>

            <h1 className="wipe wipe-2 text-4xl font-bold leading-[0.98] tracking-[-0.04em] text-white sm:text-6xl xl:text-[4.25rem]">
              Book a local service and follow it through to payment.
            </h1>

            <p className="wipe wipe-3 mt-6 max-w-[36rem] text-lg leading-relaxed text-[var(--muted)]">
              eServiceMo keeps the requests, quotes, schedules and payments of
              service businesses in Ipil, Zamboanga Sibugay in one place,
              instead of in notebooks, texts and phone calls.
            </p>

            <div className="wipe wipe-3 mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className={`btn-prime group inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3.5 text-sm font-bold text-black hover:bg-[#bef264] ${focusRing}`}
              >
                Create account
                <span className="transition-transform duration-200 group-hover:translate-x-1">
                  &rarr;
                </span>
              </Link>
              <Link
                href="/login"
                className={`rounded-full border border-[var(--line)] bg-[var(--surface)] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/40 hover:bg-[var(--surface-2)] ${focusRing}`}
              >
                Log in
              </Link>
            </div>

            <p className="mt-6 font-[family-name:var(--font-entry)] text-xs leading-relaxed text-[var(--muted)]">
              * An administrator activates each account after checking your ID,
              or for a business, its permit.
            </p>
          </div>

          {/* Interactive Live Dispatch Terminal */}
          <div className="relative rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--line)] pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              </div>
              <span className="font-[family-name:var(--font-entry)] text-[11px] uppercase tracking-[0.16em] text-[var(--muted)]">
                Live Workflow Preview
              </span>
            </div>

            {/* Interactive Trade Switcher Pills */}
            <div
              role="tablist"
              aria-label="Preview different service trades"
              className="mb-5 flex flex-wrap gap-1.5"
            >
              {tradeDemos.map((t) => {
                const isSelected = t.id === active.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedId(t.id)}
                    className={`rounded-full px-3 py-1.5 font-[family-name:var(--font-entry)] text-[11px] transition-all ${focusRing} ${
                      isSelected
                        ? "bg-white font-medium text-black"
                        : "bg-white/5 text-[var(--muted)] hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {t.code} {t.name}
                  </button>
                );
              })}
            </div>

            {/* Morphed Preview Body */}
            <div key={active.id} className="morph space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="font-[family-name:var(--font-entry)] text-[11px] uppercase tracking-wider text-[var(--accent)]">
                    {active.tag}
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    {active.service}
                  </h2>
                </div>
                <span className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 font-[family-name:var(--font-entry)] text-xs text-white">
                  {active.quote}
                </span>
              </div>

              {/* Dynamic Progress Stepper */}
              <div className="grid grid-cols-4 gap-2">
                {active.steps.map((step, idx) => {
                  const done = idx <= active.activeStep;
                  return (
                    <div key={step} className="space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-colors duration-300 ${
                          done ? "bg-[var(--accent)]" : "bg-white/10"
                        }`}
                      />
                      <p
                        className={`font-[family-name:var(--font-entry)] text-[10px] leading-tight ${
                          done ? "text-white" : "text-[var(--muted)]"
                        }`}
                      >
                        {step}
                      </p>
                    </div>
                  );
                })}
              </div>

              <dl className="grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-4 text-xs">
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <dt className="font-[family-name:var(--font-entry)] text-[10px] uppercase tracking-wider text-[var(--muted)]">
                    Assigned Crew
                  </dt>
                  <dd className="mt-1 font-medium text-white">{active.crew}</dd>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <dt className="font-[family-name:var(--font-entry)] text-[10px] uppercase tracking-wider text-[var(--muted)]">
                    Schedule
                  </dt>
                  <dd className="mt-1 font-medium text-white">
                    {active.schedule}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <dt className="font-[family-name:var(--font-entry)] text-[10px] uppercase tracking-wider text-[var(--muted)]">
                    Down Payment
                  </dt>
                  <dd className="mt-1 font-[family-name:var(--font-entry)] text-[var(--accent)]">
                    {active.deposit}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--bg)] p-3">
                  <dt className="font-[family-name:var(--font-entry)] text-[10px] uppercase tracking-wider text-[var(--muted)]">
                    Balance
                  </dt>
                  <dd className="mt-1 font-medium text-white">
                    {active.balance}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Infinite Kinetic Marquee Divider */}
        <div
          aria-hidden="true"
          className="ticker-wrap overflow-hidden border-y border-[var(--line)] bg-[var(--accent)] py-3 font-[family-name:var(--font-entry)] text-xs font-medium uppercase tracking-[0.2em] text-black"
        >
          <div className="ticker-track">
            {[...Array(2)].map((_, copy) => (
              <div key={copy} className="flex shrink-0 items-center gap-10 pr-10">
                <span>Glass &amp; Aluminum</span>
                <span>●</span>
                <span>Computer &amp; CCTV Repair</span>
                <span>●</span>
                <span>Catering Services</span>
                <span>●</span>
                <span>Air-Conditioning</span>
                <span>●</span>
                <span>Beauty &amp; Wellness</span>
                <span>●</span>
                <span>ID &amp; Permit Verified</span>
                <span>●</span>
              </div>
            ))}
          </div>
        </div>

        {/* Editorial Bento Grid */}
        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
          <div className="mb-12 max-w-2xl">
            <p className="font-[family-name:var(--font-entry)] text-xs uppercase tracking-[0.18em] text-[var(--accent)]">
              Built for real local operations
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              One system for different kinds of work.
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {/* Customer Card */}
            <article className="bento-card flex flex-col justify-between rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-7 lg:p-8">
              <div>
                <span className="font-[family-name:var(--font-entry)] text-xs uppercase tracking-widest text-[var(--accent-2)]">
                  01 / For Customers
                </span>
                <h3 className="mt-4 text-2xl font-bold tracking-tight text-white">
                  If you need a service
                </h3>
                <ul className="mt-6 space-y-3.5 text-sm leading-relaxed text-[var(--muted)]">
                  <li className="flex gap-3">
                    <span className="text-[var(--accent)]">&rarr;</span>
                    <span>Ask a local business for a booking and a quote.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="text-[var(--accent)]">&rarr;</span>
                    <span>Pay the down payment and upload your receipt.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="text-[var(--accent)]">&rarr;</span>
                    <span>
                      See the status of your job and the balance left to pay.
                    </span>
                  </li>
                </ul>
              </div>
              <Link
                href="/register"
                className={`mt-8 inline-flex items-center gap-2 font-[family-name:var(--font-entry)] text-xs uppercase tracking-wider text-white transition-colors hover:text-[var(--accent)] ${focusRing}`}
              >
                Start booking &rarr;
              </Link>
            </article>

            {/* Business Card */}
            <article className="bento-card flex flex-col justify-between rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-7 lg:p-8">
              <div>
                <span className="font-[family-name:var(--font-entry)] text-xs uppercase tracking-widest text-[var(--accent)]">
                  02 / For Businesses
                </span>
                <h3 className="mt-4 text-2xl font-bold tracking-tight text-white">
                  If you run a service business
                </h3>
                <ul className="mt-6 space-y-3.5 text-sm leading-relaxed text-[var(--muted)]">
                  <li className="flex gap-3">
                    <span className="text-[var(--accent)]">&rarr;</span>
                    <span>
                      Schedule crews, vehicles and tools in one place, so
                      nothing is booked twice.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="text-[var(--accent)]">&rarr;</span>
                    <span>
                      Get crew and equipment suggestions based on skills,
                      workload and travel time.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="text-[var(--accent)]">&rarr;</span>
                    <span>
                      See your average job time, your busiest days and what
                      causes delays.
                    </span>
                  </li>
                </ul>
              </div>
              <Link
                href="/register"
                className={`mt-8 inline-flex items-center gap-2 font-[family-name:var(--font-entry)] text-xs uppercase tracking-wider text-white transition-colors hover:text-[var(--accent)] ${focusRing}`}
              >
                Onboard your shop &rarr;
              </Link>
            </article>

            {/* Verification / Custom Workflow Card */}
            <article className="bento-card flex flex-col justify-between rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-7 md:col-span-2 lg:col-span-1 lg:p-8">
              <div>
                <span className="font-[family-name:var(--font-entry)] text-xs uppercase tracking-widest text-white/70">
                  03 / Adaptive Steps
                </span>
                <h3 className="mt-4 text-2xl font-bold tracking-tight text-white">
                  Built around how you work
                </h3>
                <p className="mt-5 text-sm leading-relaxed text-[var(--muted)]">
                  Measuring a window, checking a computer and preparing a
                  catering order are different jobs. Each business sets up its
                  own job steps, such as site measurement, check-up or prep, so
                  the system follows the way they already work.
                </p>
              </div>
              <div className="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 font-[family-name:var(--font-entry)] text-xs text-[var(--muted)]">
                <span className="text-[var(--accent)]">Verified</span> · Admin
                checks user IDs &amp; Municipal Business Permits before
                activation.
              </div>
            </article>
          </div>
        </section>
      </main>

      {/* High-Impact Closing CTA */}
      <footer className="border-t border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-5 py-16 sm:px-8 lg:flex-row lg:items-end">
          <div>
            <p className="font-[family-name:var(--font-entry)] text-xs uppercase tracking-[0.18em] text-[var(--accent)]">
              Ready when you are
            </p>
            <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Book a service or bring your business on.
            </h2>
            <p className="mt-4 text-sm text-[var(--muted)]">
              eServiceMo is a capstone project of Sibugay Technical Institute in
              Ipil, Zamboanga Sibugay.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/register"
              className={`btn-prime rounded-full bg-[var(--accent)] px-7 py-3.5 text-sm font-bold text-black hover:bg-[#bef264] ${focusRing}`}
            >
              Create account
            </Link>
            <Link
              href="/login"
              className={`rounded-full border border-[var(--line)] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/40 ${focusRing}`}
            >
              Log in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}