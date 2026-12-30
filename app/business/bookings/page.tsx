import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { BookingListCard } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { listBusinessBookings, type BookingListItem } from "@/lib/bookings/data";
import { requireOwner } from "@/lib/business/session";
import { BUSINESS_NAV } from "@/lib/nav";
import type { BookingStatus } from "@/lib/bookings/status";

export const metadata = { title: "Bookings | eServiceMo" };

const GROUPS: { id: string; title: string; empty: string; statuses: BookingStatus[] }[] = [
  {
    id: "action",
    title: "Needs your action",
    empty: "Nothing to do right now. New requests appear here, oldest first.",
    statuses: ["requested", "survey_scheduled", "down_payment_review", "ready_to_schedule", "paused", "done", "balance_review"],
  },
  {
    id: "waiting",
    title: "Waiting for the customer",
    empty: "No quotations or payments waiting.",
    statuses: ["quoted", "awaiting_down_payment"],
  },
  { id: "jobs", title: "Confirmed jobs", empty: "No jobs in progress.", statuses: ["scheduled", "on_the_way", "in_progress", "balance_due"] },
  { id: "closed", title: "Completed, declined or cancelled", empty: "None.", statuses: ["completed", "declined", "cancelled"] },
];

function Group({ title, id, empty, items }: { title: string; id: string; empty: string; items: BookingListItem[] }) {
  return (
    <section aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-xl font-bold tracking-tight">
        {title} <span className="ml-1 rounded-full bg-[var(--carbon)] px-2.5 py-0.5 text-base">{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">{empty}</p>
      ) : (
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {items.map((b, i) => (
            <BookingListCard key={b.id} item={b} side="business" href={`/business/bookings/${b.id}`} position={id === "action" ? i + 1 : undefined} />
          ))}
        </ul>
      )}
    </section>
  );
}

async function Bookings() {
  const user = await requireOwner();
  const { items, error } = await listBusinessBookings(user.establishmentId);
  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...BUSINESS_NAV]} profileHref="/dashboard#details" profileLabel="Business details">
      <h1 className="text-3xl font-bold tracking-tight">Bookings</h1>
      <p className="mt-1 max-w-2xl">Requests are listed oldest first, so the customer who asked first is served first.</p>
      {error ? (
        <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
          Bookings could not be loaded. Was migration 008 run?
        </p>
      ) : (
        <div className="mt-6 space-y-10">
          {GROUPS.map((g) => (
            <Group
              key={g.id}
              id={g.id}
              title={g.title}
              empty={g.empty}
              // Closed ones: newest first.
              items={g.id === "closed" ? items.filter((b) => g.statuses.includes(b.status)).reverse() : items.filter((b) => g.statuses.includes(b.status))}
            />
          ))}
        </div>
      )}
    </CustomerShell>
  );
}

export default function BusinessBookingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Bookings />
    </Suspense>
  );
}