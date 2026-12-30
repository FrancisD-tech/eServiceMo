import Link from "next/link";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { GraceDaysForm, PermitDateForm } from "@/components/admin/permit-tools";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadPermitsToWatch, type WatchedPermit } from "@/lib/admin/permits";
import { formatDateLong } from "@/lib/bookings/status";
import { requireAdmin } from "@/lib/business/session";
import { ADMIN_NAV } from "@/lib/nav";
import { permitState } from "@/lib/permits";
import { formatPhMobile } from "@/lib/phone";

export const metadata = { title: "Permits | eServiceMo" };

const link = "font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

// most urgent first
const GROUPS = [
  { key: "late", title: "Not renewed in time", hint: "Call the owner first. They may have paid and are waiting for the paper." },
  { key: "expired", title: "Expired, can still renew", hint: "" },
  { key: "none", title: "No expiry date yet", hint: "Add the date from the approved permit. Reminders start only after that." },
  { key: "soon", title: "Expires in 30 days or less", hint: "The owner was reminded." },
] as const;

function Item({ p, state }: { p: WatchedPermit; state: string }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 p-5">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <Link href={`/admin/businesses/${p.id}`} className={`${link} text-lg`}>
          {p.name}
        </Link>
        {p.expiresOn && p.renewBy ? (
          <p className={state === "late" ? "font-medium text-[var(--danger)]" : ""}>
            {state === "soon" ? "Expires" : "Expired"} {formatDateLong(p.expiresOn)}. Renew by {formatDateLong(p.renewBy)}.
          </p>
        ) : null}
        <p className="text-sm">{[p.owner, p.phone ? formatPhMobile(p.phone) : null, p.email].filter(Boolean).join(", ")}</p>
        {p.suspended ? <p className="text-sm font-medium text-[var(--danger)]">Suspended</p> : null}
        {p.fileUrl ? (
          <a href={p.fileUrl} target="_blank" rel="noopener noreferrer" className={`${link} mr-4 inline-flex min-h-11 items-center`}>
            Open the permit<span className="sr-only"> of {p.name} (opens in a new tab)</span>
          </a>
        ) : (
          <p className="text-sm">The permit file could not be opened.</p>
        )}
        {p.renewalWaiting ? (
          <Link href="/admin" className={`${link} inline-flex min-h-11 items-center`}>
            Renewed permit waiting in Reviews
          </Link>
        ) : null}
      </div>
      {state === "none" ? <PermitDateForm id={p.id} name={p.name} expiresOn={null} /> : null}
    </li>
  );
}

async function Permits() {
  const user = await requireAdmin();
  const data = await loadPermitsToWatch();
  const stateOf = (p: WatchedPermit) => (p.expiresOn && p.renewBy && data ? permitState(p.expiresOn, p.renewBy, data.today) : "none");

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...ADMIN_NAV]} profileHref={null}>
    <Link href="/admin/businesses" className={`${link} inline-flex min-h-11 items-center`}>
        All businesses
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Permits to renew</h1>
      {!data ? (
        <p role="alert" className="mt-6 font-medium text-[var(--danger)]">
          The permits could not be loaded. Refresh to try again.
        </p>
      ) : (
        <div className="mt-6 space-y-8">
          {data.items.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">All permits are up to date.</p> : null}
          {GROUPS.map((g) => {
            const items = data.items.filter((p) => stateOf(p) === g.key);
            return items.length ? (
              <section key={g.key} aria-labelledby={`${g.key}-h`}>
                <h2 id={`${g.key}-h`} className="text-xl font-bold tracking-tight">
                  {g.title} <span className="ml-1 rounded-full bg-[var(--carbon)] px-2.5 py-0.5 text-base">{items.length}</span>
                </h2>
                {g.hint ? <p className="mt-1">{g.hint}</p> : null}
                <ul className="mt-3 divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
                  {items.map((p) => (
                    <Item key={p.id} p={p} state={g.key} />
                  ))}
                </ul>
              </section>
            ) : null;
          })}
          <section aria-label="Grace period" className="border-t border-[var(--rule)] pt-6">
            <GraceDaysForm key={data.graceDays} days={data.graceDays} />
          </section>
        </div>
      )}
    </CustomerShell>
  );
}

export default function PermitsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Permits />
    </Suspense>
  );
}