import Link from "next/link";
import { DetailsForm } from "@/components/business/details-form";
import { PermitUploadForm } from "@/components/business/permit-upload-form";
import { primaryButton } from "@/components/ui";
import { formatBarangayLabel } from "@/lib/locations";
import { formatPeso } from "@/lib/business/format";
import type { BusinessHomeData } from "@/lib/business/home";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" }).format(new Date(iso));
}

function Card({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6 rounded-xl border border-[var(--rule)] bg-white p-5 sm:p-6">
      <h2 id={`${id}-h`} className="text-xl font-bold tracking-tight">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

// Dark band under the top bar: business name, trade and whether it is live.
export function BusinessBand({ data }: { data: BusinessHomeData }) {
  const e = data.establishment;
  const live = e.status === "approved";
  return (
    <div className="mx-auto max-w-5xl px-4 pb-8 pt-6 sm:px-6 sm:pb-10 sm:pt-8">
      <p className="text-white/80">{e.tradeName ?? "Business"}</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-5xl">{e.name}</h1>
      <p
        className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${
          live ? "bg-[var(--teal)] text-white" : "bg-[var(--carbon)] text-[var(--ink)]"
        }`}
      >
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${live ? "bg-[var(--carbon)]" : "bg-[var(--ink)]"}`} />
        {live ? "Live: customers can see your business" : "Not live yet: waiting for approval"}
      </p>
    </div>
  );
}

function Step({ done, current, title, children }: { done: boolean; current: boolean; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
          done ? "border-[var(--teal)] bg-[var(--teal)] text-white" : current ? "border-[var(--ink)]" : "border-[var(--rule)] text-[var(--ink)]/50"
        }`}
      >
        {done ? (
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : null}
      </span>
      <div>
        <p className={`font-semibold ${!done && !current ? "text-[var(--ink)]/60" : ""}`}>
          {title}
          <span className="sr-only">{done ? " (done)" : current ? " (to do now)" : " (later)"}</span>
        </p>
        {children ? <div className="mt-0.5 text-sm">{children}</div> : null}
      </div>
    </li>
  );
}

export function BusinessOverview({ data }: { data: BusinessHomeData }) {
  const { establishment: e, permit, services } = data;
  const active = services.filter((s) => s.isActive);
  const hasServices = active.length > 0;
  const permitSent = permit.status === "pending" || permit.status === "approved";
  const live = e.status === "approved";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="space-y-5">
        {!live ? (
          <Card title="Steps to go live" id="steps">
            <ol className="space-y-4">
              <Step done={hasServices} current={!hasServices} title="Add your services">
                {hasServices ? `${active.length} service${active.length === 1 ? "" : "s"} listed.` : "List what you offer, with a starting price."}
              </Step>
              <Step done={permitSent} current={hasServices && !permitSent} title="Upload your business permit">
                {permit.status === "rejected" ? "Your permit was not accepted. Upload it again below." : permitSent ? `Sent on ${formatDate(permit.submittedAt)}.` : "A clear photo or scan."}
              </Step>
              <Step done={live} current={permitSent} title="The administrator approves it">
                Customers can then find and book your business.
              </Step>
            </ol>
          </Card>
        ) : null}

        <Card title="Business permit" id="permit">
          {permit.status === "approved" ? (
            <p className="flex items-start gap-2">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                Permit {e.permitNumber ? <span className="font-semibold">{e.permitNumber}</span> : null} approved.
              </span>
            </p>
          ) : permit.status === "pending" ? (
            <div className="rounded-lg border border-[#d9b94a] bg-[var(--carbon)] p-4">
              <p className="font-semibold">Your permit is being checked</p>
              <p className="mt-1">Sent on {formatDate(permit.submittedAt)}. You&apos;ll see the result here.</p>
            </div>
          ) : (
            <>
              {permit.status === "rejected" ? (
                <div className="rounded-lg border border-[#e3a9a3] bg-[var(--pink)] p-4">
                  <p className="font-semibold">Your permit was not accepted</p>
                  {permit.reviewNotes ? (
                    <p className="mt-1">
                      <span className="font-medium">Reason:</span> {permit.reviewNotes}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p>Upload your Mayor&apos;s or business permit so the administrator can approve your business.</p>
              )}
              <PermitUploadForm permitNumber={e.permitNumber} submitLabel={permit.status === "rejected" ? "Submit again" : "Submit permit"} />
            </>
          )}
        </Card>

        <Card title="Business details" id="details">
          <p className="mb-4 text-sm">
            {e.name} · {e.tradeName}
            {e.barangay ? ` · ${formatBarangayLabel(e.barangay)}` : ""}
          </p>
          <DetailsForm description={e.description} phone={e.phone} barangay={e.barangay} address={e.address} />
        </Card>
      </div>

      <aside className="space-y-5">
        <Card title="Services" id="services-summary">
          {services.length === 0 ? (
            <p>You haven&apos;t listed any services yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--rule)]">
              {active.slice(0, 5).map((s) => (
                <li key={s.id} className="flex justify-between gap-3 py-2 first:pt-0">
                  <span className="min-w-0 truncate">{s.name}</span>
                  <span className="shrink-0 font-medium">from {formatPeso(s.priceFrom)}</span>
                </li>
              ))}
              {active.length === 0 ? <li className="py-2">All services are hidden.</li> : null}
            </ul>
          )}
          <Link href="/business/services" className={`${primaryButton} mt-4 w-full`}>
            {services.length === 0 ? "Add services" : "Manage services"}
          </Link>
        </Card>
        <section aria-labelledby="next-h" className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">
          <h2 id="next-h" className="font-semibold">
            Coming next
          </h2>
          <p className="mt-1 text-sm">
            Crews, equipment and the booking queue with crew recommendations will appear here.
          </p>
        </section>
      </aside>
    </div>
  );
}