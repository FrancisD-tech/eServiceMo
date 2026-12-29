import { AdminRatingsCard } from "@/components/ratings/rating-parts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountBadge } from "@/components/admin/account-list";
import { SuspendPanel, type ExpiredPermit } from "@/components/admin/suspend-panel";
import { Card, Facts } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadAccount, type AccountKind } from "@/lib/admin/accounts";
import { formatDate, formatDateLong, formatDateTime } from "@/lib/bookings/status";
import { requireAdmin } from "@/lib/business/session";
import { ADMIN_NAV } from "@/lib/nav";
import { permitState } from "@/lib/permits";
import { formatPhMobile } from "@/lib/phone";

const link = "font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";
const CHECK = { none: "Not sent", pending: "Waiting", approved: "Approved", rejected: "Rejected" };

export async function AccountDetail({ kind, params }: { kind: AccountKind; params: Promise<{ id: string }> }) {
  const user = await requireAdmin();
  const { id } = await params;
  const data = await loadAccount(kind, id);
  if (!data) notFound();
  const { account: a, history: h } = data;
  const business = kind === "business";
  const waiting = a.status === "pending";
  // the suspension that is on now, and the request that waits for an answer
  const now = h.suspensions.find((s) => !s.liftedAt) ?? null;
  const asked = now?.requests.find((r) => r.status === "pending") ?? null;
  const permit = h.permit;
  const state = permit?.expiresOn && permit.renewBy ? permitState(permit.expiresOn, permit.renewBy, h.today) : null;
  const expired: ExpiredPermit | null =
    permit?.expiresOn && permit.renewBy && (state === "expired" || state === "late")
      ? { reason: `Your business permit expired on ${formatDate(permit.expiresOn)}. Please send the renewed permit.`, canRenewUntil: state === "expired" ? formatDate(permit.renewBy) : null }
      : null;

  // the owner types the date, the admin checks it in Reviews
  const permitExpiry = (
    <>
      {permit?.expiresOn ? formatDateLong(permit.expiresOn) : permit ? "No date yet" : "No approved permit yet"}
      {expired ? <span className="block font-medium text-[var(--danger)]">{expired.canRenewUntil ? `Expired, can renew until ${expired.canRenewUntil}` : "Expired and not renewed in time"}</span> : null}
      {waiting || (permit && !permit.expiresOn) ? (
        <Link href={waiting ? "/admin" : "/admin/permits"} className={`${link} block w-fit`}>
          {waiting ? "Check it in Reviews" : "Add it in Permits"}
        </Link>
      ) : null}
    </>
  );

  const rows: [string, React.ReactNode][] = [
    ...(business
      ? ([
          ["Service", a.trade ?? "Not set"],
          ["Owner", a.ownerName ?? "No owner"],
          ["Permit no.", a.permitNumber ?? "Not given"],
          ["Permit expires", permitExpiry],
        ] as [string, React.ReactNode][])
      : []),
    ["Email", a.email ?? "None"],
    [
      "Phone",
      a.phone ? (
        <a key="p" href={`tel:${a.phone}`} className={link}>
          {formatPhMobile(a.phone)}
        </a>
      ) : (
        "Not set"
      ),
    ],
    ["Address", a.address ?? "Not set"],
    ["Joined", formatDate(a.createdAt)],
  ];

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...ADMIN_NAV]} profileHref={null}>
      <Link href={business ? "/admin/businesses" : "/admin/customers"} className={`${link} inline-flex min-h-11 items-center`}>
        All {business ? "businesses" : "customers"}
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <h1 className="min-w-0 text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{a.name}</h1>
        <AccountBadge kind={kind} status={a.status} suspended={!!a.suspendedAt} />
      </div>
      {data.error ? (
        <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
          The history could not be loaded. Refresh to try again.
        </p>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-6">
          <Card title="Details">
            <Facts rows={rows} />
          </Card>
            {business ? <AdminRatingsCard establishmentId={a.id} /> : null}
        </div>

        <div className="space-y-6">
          <SuspendPanel
            // start fresh after each step
            key={`${a.suspendedAt}-${asked?.id}`}
            kind={kind}
            id={a.id}
            name={a.name}
            suspended={!!a.suspendedAt}
            reason={now?.reason ?? null}
            request={asked ? { id: asked.id, message: asked.message, sentAt: formatDateTime(asked.at), files: asked.files } : null}
            expired={expired}
          />

          {business ? null : (
            <Card title="Valid ID">
              {h.checks.length ? (
                <ul className="space-y-3">
                  {h.checks.map((c) => (
                    <li key={c.sentAt} className="[overflow-wrap:anywhere]">
                      <span className="block font-medium">
                        {c.label}: {CHECK[c.status].toLowerCase()}
                      </span>
                      <span className="block text-sm">
                        Sent {formatDateTime(c.sentAt)}
                        {c.reviewedAt ? `, checked ${formatDateTime(c.reviewedAt)}` : ""}
                      </span>
                      {c.note ? <span className="block text-sm">Reason: {c.note}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Nothing sent yet.</p>
              )}
              {waiting ? (
                <Link href="/admin" className={`${link} mt-2 inline-flex min-h-11 items-center`}>
                  Check it in Reviews
                </Link>
              ) : null}
            </Card>
          )}

          {h.suspensions.length ? (
            <Card title="Suspension record">
              <ul className="space-y-4">
                {h.suspensions.map((s) => (
                  <li key={s.at} className="[overflow-wrap:anywhere]">
                    <span className="block font-medium">{s.reason}</span>
                    <span className="block text-sm">
                      Suspended {formatDateTime(s.at)} by {s.by ?? "a former admin"}
                    </span>
                    {s.requests
                      .filter((r) => r.id !== asked?.id)
                      .map((r) => (
                        <span key={r.id} className="mt-1 block border-l-2 border-[var(--rule)] pl-3 text-sm">
                          Asked {formatDateTime(r.at)}: {r.message}
                          {r.answer ? <span className="block font-medium">Not yet: {r.answer}</span> : null}
                        </span>
                      ))}
                    {s.liftedAt ? (
                      <span className="block text-sm">
                        Brought back {formatDateTime(s.liftedAt)} by {s.liftedBy ?? "a former admin"}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </CustomerShell>
  );
}