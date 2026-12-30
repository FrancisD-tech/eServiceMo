import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { BookingTicket, EmptyTicket, PastBookings, TICKET_STYLE } from "@/components/customer/booking-ticket";
import { CustomerShell } from "@/components/customer/customer-shell";
import { RatingPrompt } from "@/components/ratings/rating-parts";
import { listCustomerBookings, type BookingListItem } from "@/lib/bookings/data";
import { OPEN_STATUSES, STATUS_INFO } from "@/lib/bookings/status";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";

export const metadata = { title: "Bookings | eServiceMo" };

// the nearest date first
const dayOf = (b: BookingListItem) => Date.parse(b.scheduledAt ?? `${b.preferredDate}T${b.preferredTime}:00+08:00`);
const byDate = (a: BookingListItem, b: BookingListItem) => dayOf(a) - dayOf(b);

function Group({ id, title, items }: { id: string; title: string; items: BookingListItem[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-2xl font-extrabold tracking-tight">
        {title}
      </h2>
      <ul className="mt-4 space-y-5">
        {items.map((b, i) => (
          <BookingTicket key={b.id} item={b} index={i} />
        ))}
      </ul>
    </section>
  );
}

async function Bookings() {
  const user = await requireCustomer();
  const [home, list] = await Promise.all([loadCustomerHome(user.id, { includePartners: false }), listCustomerBookings(user.id)]);
  const open = list.items.filter((b) => OPEN_STATUSES.includes(b.status)).sort(byDate);
  const needYou = open.filter((b) => STATUS_INFO[b.status].customerTone === "action");
  const going = open.filter((b) => STATUS_INFO[b.status].customerTone !== "action");
  const past = list.items.filter((b) => !OPEN_STATUSES.includes(b.status));

  const summary = needYou.length
    ? `${needYou.length} ${needYou.length === 1 ? "booking needs" : "bookings need"} you.`
    : going.length
      ? "See the date, the price and the next step of each job."
      : "";

  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      barangay={home?.profile.barangay ?? null}
      town={home?.profile.municipality}
      band={
        <div className="mx-auto max-w-5xl px-4 pb-8 pt-6 sm:px-6 sm:pb-10 sm:pt-10">
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-6xl">Your bookings</h1>
          {summary && !list.error ? <p className="mt-3 text-lg text-white/85 sm:text-xl">{summary}</p> : null}
        </div>
      }
    >
      <style>{TICKET_STYLE}</style>
      <RatingPrompt />
      {list.error ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          Your bookings could not be loaded. Refresh the page to try again.
        </p>
      ) : list.items.length === 0 ? (
        <EmptyTicket />
      ) : (
        <div className="space-y-12">
          <Group id="need-h" title="Needs you" items={needYou} />
          <Group id="going-h" title="In progress" items={going} />
          {past.length ? (
            <section aria-labelledby="past-h">
              <h2 id="past-h" className="text-2xl font-extrabold tracking-tight">
                Past bookings
              </h2>
              <div className="mt-4">
                <PastBookings items={past} />
              </div>
            </section>
          ) : null}
        </div>
      )}
    </CustomerShell>
  );
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Bookings />
    </Suspense>
  );
}