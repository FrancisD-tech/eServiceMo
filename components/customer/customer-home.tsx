import { RatingPrompt } from "@/components/ratings/rating-parts";
import Link from "next/link";
import { BookingListCard } from "@/components/bookings/booking-parts";
import { ServiceBrowser } from "@/components/customer/service-browser";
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

// The dark area under the top bar: greeting and, until the ID is verified,
// a short note that links to the profile page.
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

  return (
    <div className="mx-auto max-w-5xl px-4 pb-8 pt-6 sm:px-6 sm:pb-10 sm:pt-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
        {greeting(now)}, {firstName(data.profile.fullName)}
      </h1>
      <p className="mt-2 text-lg text-white/85">What do you need done today?</p>
      {note ? (
        <div className="mt-5 flex flex-col gap-3 rounded-lg bg-[var(--carbon)] p-4 text-[var(--ink)] sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium">{note.text}</p>
          <Link
            href="/profile#id-verification"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
          >
            {note.cta}
          </Link>
        </div>
      ) : (
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 text-[var(--carbon)]" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          ID verified
        </p>
      )}
    </div>
  );
}

export function CustomerHome({ data }: { data: CustomerHomeData }) {
  return (
    <div className="space-y-12">
    <RatingPrompt />
      {data.partnersError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          The list of businesses could not be loaded. Refresh the page to try again.
        </p>
      ) : (
        <ServiceBrowser partners={data.partners} canBook={data.verification.status === "approved"} />
      )}

      <section aria-labelledby="bookings-heading">
        <h2 id="bookings-heading" className="text-xl font-bold tracking-tight">
          Your bookings
        </h2>
        {data.recentBookings.length ? (
          <>
            <ul className="mt-3 grid gap-3 lg:grid-cols-2">
              {data.recentBookings.map((b) => (
                <BookingListCard key={b.id} item={b} side="customer" href={`/bookings/${b.id}`} />
              ))}
            </ul>
            <Link href="/bookings" className="mt-3 inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
              See all bookings
            </Link>
          </>
        ) : (
          <div className="mt-3 flex items-start gap-4 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--glass)] text-[var(--teal)]">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 5h16v15H4zM4 9h16M8 3v4M16 3v4" />
              </svg>
            </span>
            <div>
              <p className="font-semibold">No bookings yet</p>
              <p className="mt-1">When you book, each job shows here with its progress, schedule and the balance left to pay.</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}