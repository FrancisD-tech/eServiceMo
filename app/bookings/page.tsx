import { RatingPrompt } from "@/components/ratings/rating-parts";
import Link from "next/link";
import { Suspense } from "react";
import { BookingListCard } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { listCustomerBookings } from "@/lib/bookings/data";
import { OPEN_STATUSES } from "@/lib/bookings/status";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";

export const metadata = { title: "Bookings | eServiceMo" };

async function Bookings() {
  const user = await requireCustomer();
  const [home, list] = await Promise.all([loadCustomerHome(user.id, { includePartners: false }), listCustomerBookings(user.id)]);
  const active = list.items.filter((b) => OPEN_STATUSES.includes(b.status));
  const past = list.items.filter((b) => !OPEN_STATUSES.includes(b.status));

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={home?.profile.barangay ?? null}>
    <RatingPrompt />
      <h1 className="text-3xl font-bold tracking-tight">Your bookings</h1>
      {list.error ? (
        <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
          Your bookings could not be loaded. Refresh the page to try again.
        </p>
      ) : list.items.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-xl border border-[var(--rule)] bg-white px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--glass)] text-[var(--teal)]">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 5h16v15H4zM4 9h16M8 3v4M16 3v4" />
            </svg>
          </span>
          <p className="mt-4 text-lg font-semibold">No bookings yet</p>
          <p className="mt-1 max-w-sm">Choose a business on the home page and send a request. It will be listed here with its progress.</p>
          <Link href="/dashboard" className="mt-6 inline-flex min-h-11 items-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">
            Browse services
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-10">
          <section aria-labelledby="active-h">
            <h2 id="active-h" className="text-xl font-bold tracking-tight">
              Active
            </h2>
            {active.length ? (
              <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                {active.map((b) => (
                  <BookingListCard key={b.id} item={b} side="customer" href={`/bookings/${b.id}`} />
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">No active bookings.</p>
            )}
          </section>
          {past.length ? (
            <section aria-labelledby="past-h">
              <h2 id="past-h" className="text-xl font-bold tracking-tight">
                Past bookings
              </h2>
              <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                {past.map((b) => (
                  <BookingListCard key={b.id} item={b} side="customer" href={`/bookings/${b.id}`} />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </CustomerShell>
  );
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <Bookings />
    </Suspense>
  );
}