import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, PolicyFacts } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { TradeIcon } from "@/components/customer/trade-icon";
import { loadBusinessPublic } from "@/lib/bookings/data";
import { formatDuration, formatPeso } from "@/lib/business/format";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";
import { formatBarangayLabel } from "@/lib/locations";

export const metadata = { title: "Business | eServiceMo" };

async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const [biz, home] = await Promise.all([loadBusinessPublic(id), loadCustomerHome(user.id, { includePartners: false })]);
  if (!biz) notFound();
  const verified = home?.verification.status === "approved";

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={home?.profile.barangay ?? null}>
      <Link href="/dashboard" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
        All businesses
      </Link>
      <div className="mt-2 flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--carbon)] text-[var(--ink)]">
          <TradeIcon slug={biz.tradeSlug ?? ""} className="h-7 w-7" />
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{biz.name}</h1>
          <p>{biz.tradeName}</p>
          <p className="text-sm [overflow-wrap:anywhere]">
            {[biz.address, biz.barangay ? formatBarangayLabel(biz.barangay) : null].filter(Boolean).join(", ")}
          </p>
          {biz.phone ? (
            <a href={`tel:${biz.phone}`} className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
              Call {biz.phone}
            </a>
          ) : null}
        </div>
      </div>
      {biz.description ? <p className="mt-4 max-w-2xl whitespace-pre-line [overflow-wrap:anywhere]">{biz.description}</p> : null}

      {!verified ? (
        <p className="mt-6 rounded-xl border border-[var(--ink)] bg-white p-4">
          You can book once your ID is verified.{" "}
          <Link href="/profile" className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
            Go to Profile to upload your ID
          </Link>
          .
        </p>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section aria-labelledby="svc-h">
          <h2 id="svc-h" className="text-xl font-bold tracking-tight">
            Services
          </h2>
          {biz.services.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">This business hasn&apos;t listed its services yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {biz.services.map((s) => (
                <li key={s.id} className="rounded-xl border border-[var(--rule)] bg-white p-4">
                  <p className="text-lg font-semibold [overflow-wrap:anywhere]">{s.name}</p>
                  {s.description ? <p className="mt-1 [overflow-wrap:anywhere]">{s.description}</p> : null}
                  <p className="mt-2 text-sm">
                    From <strong>{formatPeso(s.priceFrom)}</strong> · About {formatDuration(s.durationMinutes)}
                  </p>
                  {s.needsSiteVisit ? <p className="mt-1 text-sm">The business visits first to check the job, then sends the final price.</p> : null}
                  <div className="mt-3">
                    {verified ? (
                      <Link
                        href={`/book/${s.id}`}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] sm:w-auto"
                      >
                        Book this service<span className="sr-only">: {s.name}</span>
                      </Link>
                    ) : (
                      <span className="text-sm">Verify your ID to book.</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div>
          <Card title="Policies">
            <PolicyFacts policies={biz.policies} />
          </Card>
        </div>
      </div>
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <BusinessPage params={props.params} />
    </Suspense>
  );
}