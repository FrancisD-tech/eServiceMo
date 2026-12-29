import Link from "next/link";
import { BookingListCard } from "@/components/bookings/booking-parts";
import { CurrentBooking } from "@/components/customer/current-booking";
import { ServiceBrowser } from "@/components/customer/service-browser";
import { RatingPrompt } from "@/components/ratings/rating-parts";
import type { CustomerHomeData } from "@/lib/customer/home";

function firstName(full: string | null): string {
  return (full ?? "").trim().split(/\s+/)[0] || "there";
}

function greeting(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-PH", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Manila" }).format(now)
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// Small animations for this page. They stop for people who turned on "reduce motion".
const STYLE = `
  @keyframes home-in { from { opacity: 0; transform: translateY(10px); } }
  @keyframes home-paper { from { opacity: 0; transform: translateY(28px) rotate(-2deg); } }
  @keyframes home-bar { from { transform: scaleX(0); } }
  .home-bar { transform-origin: left; }
  @media (prefers-reduced-motion: no-preference) {
    .home-in { animation: home-in 0.35s ease-out both; }
    .home-paper { animation: home-paper 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .home-bar { animation: home-bar 0.4s ease-out both; }
  }
`;

// The dark area under the top bar: greeting, the booking that matters most,
// and, until the ID is verified, a note that links to the profile page.
export function CustomerHomeBand({ data, now }: { data: CustomerHomeData; now: Date }) {
  const v = data.verification.status;
  const note =
    v === "none"
      ? { text: "Verify your ID to start booking.", cta: "Verify now" }
      : v === "pending"
        ? { text: "Your ID is being checked by the administrator.", cta: "View status" }
        : v === "rejected"
          ? { text: "Your ID was not accepted. Please upload a new one.", cta: "Upload again" }
          : null;
  const current = data.currentBooking;

  return (
    <div className={`mx-auto max-w-5xl px-4 pb-8 pt-6 sm:px-6 sm:pb-10 sm:pt-10 ${current ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-12" : ""}`}>
      <style>{STYLE}</style>
      <div className={current ? "lg:self-center" : ""}>
        <h1 className="text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
          {greeting(now)}, {firstName(data.profile.fullName)}
        </h1>
        <p className="mt-3 text-lg text-white/85 sm:text-xl">What do you need done today?</p>
        {note ? (
          <div className="mt-6 flex flex-col gap-3 rounded-lg bg-[var(--carbon)] p-4 text-[var(--ink)] sm:flex-row sm:items-center sm:justify-between">
            <p className="font-medium">{note.text}</p>
            <Link
              href="/profile#id-verification"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
            >
              {note.cta}
            </Link>
          </div>
        ) : (
          <p className="mt-5 inline-flex items-center gap-2 text-sm font-medium">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 rounded-full bg-[var(--carbon)] p-1 text-[var(--ink)]" fill="none" stroke="currentColor" strokeWidth="3">
              <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            ID verified
          </p>
        )}
      </div>
      {current ? <CurrentBooking item={current} needYou={data.needYou} /> : null}
    </div>
  );
}

export function CustomerHome({ data }: { data: CustomerHomeData }) {
  const { currentBooking: current, recentBookings: recent } = data;
  return (
    <div className="space-y-14">
      <RatingPrompt />
      {data.partnersError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          The list of businesses could not be loaded. Refresh the page to try again.
        </p>
      ) : (
        <ServiceBrowser partners={data.partners} canBook={data.verification.status === "approved"} />
      )}

      {/* the current one is already at the top */}
      {recent.length ? (
        <section aria-labelledby="bookings-heading">
          <h2 id="bookings-heading" className="text-2xl font-extrabold tracking-tight">
            {current ? "Your other bookings" : "Your bookings"}
          </h2>
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {recent.map((b) => (
              <BookingListCard key={b.id} item={b} side="customer" href={`/bookings/${b.id}`} />
            ))}
          </ul>
          {current ? null : (
            <Link href="/bookings" className="mt-3 inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
              See all bookings
            </Link>
          )}
        </section>
      ) : current ? null : (
        <section aria-labelledby="bookings-heading">
          <h2 id="bookings-heading" className="text-2xl font-extrabold tracking-tight">
            Your bookings
          </h2>
          <p className="mt-2 max-w-prose">No bookings yet. When you book, your job order shows at the top of this page with its progress and the next step.</p>
        </section>
      )}
    </div>
  );
}