import Link from "next/link";
import { CustomerShell } from "@/components/customer/customer-shell";
import { inputClass, primaryButton, secondaryButton } from "@/components/ui";
import { FILTERS, PAGE_SIZE, listAccounts, type AccountKind, type CheckStatus, type Filter } from "@/lib/admin/accounts";
import { formatDate } from "@/lib/bookings/status";
import { requireAdmin } from "@/lib/business/session";
import { ADMIN_NAV } from "@/lib/nav";
import { formatPhMobile } from "@/lib/phone";

export type ListParams = Promise<{ q?: string | string[]; status?: string | string[]; page?: string | string[] }>;

const BASE = { customer: "/admin/customers", business: "/admin/businesses" };
const paper = { customer: "ID", business: "permit" };

function filterLabel(kind: AccountKind, f: Filter): string {
  const p = paper[kind];
  return { all: "All", pending: `${p} waiting`, approved: `${p} approved`, rejected: `${p} rejected`, none: `No ${p} yet`, suspended: "Suspended" }[f].replace(/^./, (c) => c.toUpperCase());
}

// "ID approved", or "Suspended" when the account is stopped
export function AccountBadge({ kind, status, suspended }: { kind: AccountKind; status: CheckStatus; suspended: boolean }) {
  const look = suspended
    ? "border border-[var(--danger)] bg-white text-[var(--danger)]"
    : { approved: "bg-[var(--teal)] text-white", pending: "bg-[var(--carbon)]", rejected: "border border-[var(--danger)] bg-white text-[var(--danger)]", none: "border border-[var(--rule)] bg-[var(--glass)]" }[status];
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium ${look}`}>{filterLabel(kind, suspended ? "suspended" : status)}</span>;
}

export async function AccountList({ kind, searchParams }: { kind: AccountKind; searchParams: ListParams }) {
  const user = await requireAdmin();
  const params = await searchParams;
  const text = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const search = text(params.q).trim().slice(0, 80);
  const filter = FILTERS.find((f) => f === text(params.status)) ?? "all";
  const page = Math.min(Math.max(Math.floor(Number(text(params.page))) || 1, 1), 10000);
  const { items, total, error } = await listAccounts(kind, search, filter, page);

  const base = BASE[kind];
  const title = kind === "customer" ? "Customers" : "Businesses";
  const pageLink = (n: number) => `${base}?${new URLSearchParams({ ...(search ? { q: search } : {}), ...(filter !== "all" ? { status: filter } : {}), page: String(n) })}`;
  const filtered = search !== "" || filter !== "all";

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...ADMIN_NAV]} profileHref={null}>
    <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
    {kind === "business" ? (
        <Link href="/admin/permits" className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
          Permits to renew
        </Link>
      ) : null}

      <form action={base} className="mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="text-sm font-medium">
            Search
          </label>
          {/* key: show the new values after moving between pages */}
          <input key={search} id="q" name="q" type="search" maxLength={80} defaultValue={search} placeholder={kind === "customer" ? "Name, email or mobile number" : "Business, owner, email or number"} className={inputClass} />
        </div>
        <div className="min-w-44">
          <label htmlFor="status" className="text-sm font-medium">
            Show
          </label>
          <select key={filter} id="status" name="status" defaultValue={filter} className={inputClass}>
            {FILTERS.map((f) => (
              <option key={f} value={f}>
                {filterLabel(kind, f)}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={primaryButton}>
          Search
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-6 font-medium text-[var(--danger)]">
          The list could not be loaded. Refresh to try again.
        </p>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">
          <p>{filtered || page > 1 ? "Nobody matches this search." : `No ${title.toLowerCase()} yet.`}</p>
          {filtered || page > 1 ? (
            <Link href={base} className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
              Show all
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <p className="mt-6 text-sm" role="status">
            {total === 1 ? "1 account" : `${total} accounts`}
          </p>
          <ul className="mt-2 divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
            {items.map((a) => (
              <li key={a.id}>
                <Link
                  href={`${base}/${a.id}`}
                  className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4 hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--teal)]"
                >
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="block text-lg font-semibold">{a.name}</span>
                    {kind === "business" ? <span className="block">{[a.trade, a.ownerName].filter(Boolean).join(", ")}</span> : null}
                    <span className="block text-sm">{[a.email, a.phone ? formatPhMobile(a.phone) : null].filter(Boolean).join(", ")}</span>
                  </span>
                  <span className="flex flex-col items-start gap-1 sm:items-end">
                    <AccountBadge kind={kind} status={a.status} suspended={!!a.suspendedAt} />
                    <span className="text-sm">
                        Joined {formatDate(a.createdAt)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {total > PAGE_SIZE ? (
            <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center gap-4">
              {page > 1 ? (
                <Link href={pageLink(page - 1)} className={secondaryButton}>
                  Previous
                </Link>
              ) : null}
              <span className="text-sm">
                Page {page} of {Math.ceil(total / PAGE_SIZE)}
              </span>
              {page * PAGE_SIZE < total ? (
                <Link href={pageLink(page + 1)} className={secondaryButton}>
                  Next
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
    </CustomerShell>
  );
}