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

const trades = [
  "Glass and aluminum",
  "Computer and CCTV repair",
  "Catering",
  "Air-conditioning",
  "Beauty and wellness",
];

const jobOrderRows = [
  ["Service", "Air-conditioning cleaning"],
  ["Customer", "Sample customer"],
  ["Crew", "Lead technician and helper"],
  ["Schedule", "Saturday, 9:00 AM"],
  ["Quote", "₱1,800.00"],
  ["Down payment", "₱900.00"],
  ["Balance", "₱900.00, due after the job"],
];

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

export default function Home() {
  return (
    <div
      className={`${display.variable} ${entry.variable} landing min-h-screen bg-[var(--glass)] text-[var(--ink)]`}
      style={{ fontFamily: "var(--font-display), system-ui, sans-serif" }}
    >
      <style>{`
        .landing {
          --glass: #eaf3f2;
          --ink: #10303a;
          --rule: #b8c6ca;
          --teal: #0e6b73;
          --carbon: #f6dc7a;
          --pink: #f4cfcb;
        }
        @keyframes fan-yellow {
          from { transform: translate(0, 0) rotate(0deg); }
          to   { transform: translate(16px, 14px) rotate(2deg); }
        }
        @keyframes fan-pink {
          from { transform: translate(0, 0) rotate(0deg); }
          to   { transform: translate(32px, 28px) rotate(4deg); }
        }
        .copy-yellow {
          transform: translate(16px, 14px) rotate(2deg);
          animation: fan-yellow 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) 0.2s both;
        }
        .copy-pink {
          transform: translate(32px, 28px) rotate(4deg);
          animation: fan-pink 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) 0.2s both;
        }
        @media (prefers-reduced-motion: reduce) {
          .copy-yellow, .copy-pink { animation: none; }
        }
      `}</style>

            <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-5">
              <Link
                href="/"
                className={`flex min-w-0 items-center gap-2 whitespace-nowrap rounded-md text-lg font-bold tracking-tight sm:gap-2.5 sm:text-xl ${focusRing}`}
              >
                {/* The logo file has white padding: crop to the artwork, and let the
                    white blend into the page background. */}
                <span
                  aria-hidden="true"
                  className="relative block h-8 shrink-0 overflow-hidden sm:h-9"
                  style={{ aspectRatio: "1331 / 1269" }}
                >
                  <Image
                    src="/logo.jpg"
                    alt=""
                    width={2048}
                    height={2048}
                    sizes="60px"
                    priority
                    className="absolute max-w-none mix-blend-multiply"
                    style={{
                      width: "153.87%",
                      height: "auto",
                      left: "-22.16%",
                      top: "-31.36%",
                    }}
                  />
                </span>
                eServiceMo
              </Link>
              {/* On phones the header keeps only "Log in": "Create account" is the
                  first big button on the page, right below. */}
              <nav className="flex shrink-0 items-center gap-3">
                <Link
                  href="/login"
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-md border border-[var(--ink)] px-4 text-sm font-medium sm:border-transparent sm:px-3 sm:underline-offset-4 sm:hover:underline ${focusRing}`}
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className={`hidden min-h-11 items-center whitespace-nowrap rounded-md bg-[var(--ink)] px-4 text-sm font-medium text-white hover:bg-[#1b4552] sm:inline-flex ${focusRing}`}
                >
                  Create account
                </Link>
              </nav>
            </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-8 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pt-16">
          <div>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Book a local service and follow it through to payment.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed">
              eServiceMo keeps the requests, quotes, schedules and payments of
              service businesses in Ipil, Zamboanga Sibugay in one place,
              instead of in notebooks, texts and phone calls.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className={`rounded-md bg-[var(--ink)] px-6 py-3 font-medium text-white hover:bg-[#1b4552] ${focusRing}`}
              >
                Create account
              </Link>
              <Link
                href="/login"
                className={`rounded-md border border-[var(--ink)] px-6 py-3 font-medium hover:bg-white/60 ${focusRing}`}
              >
                Log in
              </Link>
            </div>
            <p className="mt-6 max-w-[34rem] text-sm leading-relaxed">
              An administrator activates each account after checking your ID, or
              for a business, its permit.
            </p>
          </div>

          {/* A sample job order: the paper form this system replaces */}
          <div className="relative mx-auto w-full max-w-md pb-10 pr-10">
            <div
              aria-hidden="true"
              className="copy-pink absolute inset-0 bottom-10 right-10 rounded-sm bg-[var(--pink)] shadow-[0_1px_2px_rgba(16,48,58,0.15)]"
            />
            <div
              aria-hidden="true"
              className="copy-yellow absolute inset-0 bottom-10 right-10 rounded-sm bg-[var(--carbon)] shadow-[0_1px_2px_rgba(16,48,58,0.15)]"
            />
            <article
              aria-label="Sample job order"
              className="relative rounded-sm border border-[var(--rule)] bg-white p-6 shadow-[0_1px_2px_rgba(16,48,58,0.15)]"
            >
              <div className="flex items-baseline justify-between border-b-2 border-[var(--ink)] pb-3">
                <h2 className="text-xl font-bold">Job order</h2>
                <span className="rounded-sm border border-[var(--rule)] px-2 py-0.5 text-sm">
                  Sample
                </span>
              </div>
              <dl>
                {jobOrderRows.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-baseline justify-between gap-4 border-b border-dashed border-[var(--rule)] py-2.5"
                  >
                    <dt className="text-sm">{label}</dt>
                    <dd className="text-right font-[family-name:var(--font-entry)] text-sm">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 inline-block -rotate-3 rounded-sm border-2 border-[var(--teal)] px-3 py-1 font-semibold text-[var(--teal)]">
                Down payment verified
              </p>
            </article>
          </div>
        </section>

        <section className="border-t border-[var(--rule)]">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">
                One system for different kinds of work
              </h2>
              <p className="mt-4 max-w-[34rem] leading-relaxed">
                Measuring a window, checking a computer and preparing a catering
                order are different jobs. Each business sets up its own job
                steps, such as site measurement, check-up or prep, so the system
                follows the way they already work.
              </p>
            </div>
            <ul className="border-t border-[var(--rule)]">
              {trades.map((trade) => (
                <li
                  key={trade}
                  className="border-b border-[var(--rule)] py-4 text-xl font-medium"
                >
                  {trade}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-[var(--rule)]">
          <div className="mx-auto grid max-w-6xl px-5 sm:px-8 lg:grid-cols-2 lg:divide-x lg:divide-[var(--rule)]">
            <div className="py-14 lg:pr-12">
              <h2 className="text-2xl font-bold tracking-tight">
                If you need a service
              </h2>
              <ul className="mt-5 list-disc space-y-3 pl-5 leading-relaxed marker:text-[var(--teal)]">
                <li>Ask a local business for a booking and a quote.</li>
                <li>Pay the down payment and upload your receipt.</li>
                <li>See the status of your job and the balance left to pay.</li>
              </ul>
            </div>
            <div className="border-t border-[var(--rule)] py-14 lg:border-t-0 lg:pl-12">
              <h2 className="text-2xl font-bold tracking-tight">
                If you run a service business
              </h2>
              <ul className="mt-5 list-disc space-y-3 pl-5 leading-relaxed marker:text-[var(--teal)]">
                <li>
                  Schedule crews, vehicles and tools in one place, so nothing is
                  booked twice.
                </li>
                <li>
                  Get crew and equipment suggestions based on skills, workload
                  and travel time.
                </li>
                <li>
                  See your average job time, your busiest days and what causes
                  delays.
                </li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--ink)] text-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <h2 className="text-3xl font-bold tracking-tight">
            Book a service or bring your business on.
          </h2>
            <div className="mt-6 grid gap-3 sm:flex sm:flex-wrap">
              <Link
                href="/register"
                className={`rounded-md bg-[var(--carbon)] px-6 py-3.5 text-center font-medium text-[var(--ink)] hover:bg-[#fbe690] ${focusRing}`}
              >
                Create account
              </Link>
              <Link
                href="/login"
                className={`rounded-md border border-white/70 px-6 py-3.5 text-center font-medium hover:bg-white/10 ${focusRing}`}
              >
                Log in
              </Link>
            </div>
          <p className="mt-10 text-sm text-white/80">
            eServiceMo is a capstone project of Sibugay Technical Institute in
            Ipil, Zamboanga Sibugay.
          </p>
        </div>
      </footer>
    </div>
  );
}