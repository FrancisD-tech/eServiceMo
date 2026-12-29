import Link from "next/link";
import { BrandRoot, focusRing } from "@/components/brand-shell";
import { ForBusiness } from "@/components/landing/for-business";
import { Hero } from "@/components/landing/hero";
import { Journey } from "@/components/landing/journey";
import { LandingHeader } from "@/components/landing/landing-header";
import { RevealOnScroll } from "@/components/landing/reveal-on-scroll";
import { Services } from "@/components/landing/services";

// The page people see before they log in.

const CHECKS = [
  { who: "Customers", what: "send a valid ID", text: "Businesses know who is booking them." },
  { who: "Businesses", what: "send their business permit", text: "Its expiry date is watched, so an old permit does not stay active." },
];

// Animations that run without JavaScript. All of them stop for people who
// turned on "reduce motion" on their device.
const MOTION = `
  @keyframes landing-rise { from { transform: translateY(105%); } }
  @keyframes landing-fade { from { opacity: 0; transform: translateY(18px); } }
  @keyframes landing-stamp { from { opacity: 0; transform: rotate(6deg) scale(1.9); } }
  @keyframes landing-draw { from { stroke-dashoffset: 70; } }
  .landing-stamp { transform: rotate(-4deg); }
  .landing-draw * { stroke-dasharray: 70; }
  .landing-link span { background: linear-gradient(currentColor, currentColor) left bottom / 0 2px no-repeat; padding-bottom: 3px; transition: background-size 0.3s; }
  .landing-link:hover span { background-size: 100% 2px; }
  .landing-button { background-image: linear-gradient(var(--teal), var(--teal)); background-repeat: no-repeat; background-size: 0 100%; transition: background-size 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.15s; }
  .landing-button:hover { background-size: 100% 100%; }
  .landing-button:active { transform: scale(0.97); }
  @media (prefers-reduced-motion: no-preference) {
    .landing-rise { animation: landing-rise 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .landing-rise-box { animation: landing-fade 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) 0.15s both; }
    .landing-fade { animation: landing-fade 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .landing-stamp { animation: landing-stamp 0.35s cubic-bezier(0.5, 0, 0.9, 0.6); }
    .landing-draw * { animation: landing-draw 1.1s ease-out both; }
  }
  @media (prefers-reduced-motion: reduce) {
    .landing-button, .landing-link span { transition: none; }
  }
`;

export default function Home() {
  return (
    <BrandRoot>
      <style>{MOTION}</style>
      <LandingHeader />
      <RevealOnScroll>
        <main>
          <Hero />
          <Journey />
          <Services />
          <ForBusiness />

          <section aria-labelledby="checks-h" className="bg-white">
            <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
              <h2 id="checks-h" className="landing-reveal max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
                Checked by a person before the first booking
              </h2>
              <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-10">
                {CHECKS.map((c) => (
                  <div key={c.who} className="landing-reveal relative rounded border border-[var(--ink)]/15 bg-[var(--glass)] p-6 pb-14 sm:p-8 sm:pb-16">
                    <p className="text-2xl font-bold leading-snug tracking-tight sm:text-3xl">
                      {c.who} {c.what}
                    </p>
                    <p className="mt-3 text-lg leading-relaxed">{c.text}</p>
                    <span aria-hidden="true" className="absolute -bottom-5 right-6 -rotate-6">
                      <span className="landing-press block rounded border-[3px] border-[var(--teal)] bg-white px-5 py-2 text-xl font-bold text-[var(--teal)]">Approved</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="start-h" className="bg-[var(--carbon)]">
            <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-32">
              <h2 id="start-h" className="landing-reveal max-w-4xl text-[clamp(2.5rem,8vw,6rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
                Your next job order starts here
              </h2>
              <div className="landing-reveal mt-10 grid gap-3 sm:flex sm:flex-wrap">
                <Link href="/register" className={`landing-button rounded-md bg-[var(--ink)] px-7 py-4 text-center text-lg font-medium text-white ${focusRing}`}>
                  Create account
                </Link>
                <Link href="/login" className={`rounded-md border border-[var(--ink)] px-7 py-4 text-center text-lg font-medium transition-colors hover:bg-white/50 ${focusRing}`}>
                  Log in
                </Link>
              </div>
            </div>
          </section>
        </main>

        <footer className="bg-[var(--ink)] text-white">
          <p className="mx-auto max-w-6xl px-5 py-10 text-sm text-white/85 sm:px-8">eServiceMo is a capstone project of Sibugay Technical Institute in Ipil, Zamboanga Sibugay.</p>
        </footer>
      </RevealOnScroll>
    </BrandRoot>
  );
}