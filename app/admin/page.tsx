import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { ReviewActions } from "@/components/admin/review-actions";
import { ADMIN_NAV } from "@/lib/nav";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadPendingReviews } from "@/lib/admin/reviews";
import { requireAdmin } from "@/lib/business/session";
import { formatBarangayLabel } from "@/lib/locations";
import { manilaToday } from "@/lib/bookings/status";

export const metadata = { title: "Reviews | eServiceMo" };

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(iso));
}

// One uploaded file: a photo is shown so the admin can check it right here;
// a PDF (permits, and IDs sent before front/back photos) gets a link.
function FilePreview({ url, label, isPdf }: { url: string | null; label: string; isPdf: boolean }) {
  if (!url) {
    return (
      <figure>
        <figcaption className="text-sm font-medium">{label}</figcaption>
        <p className="mt-1 flex aspect-[1.586] items-center justify-center rounded-md border border-dashed border-[var(--rule)] p-3 text-center text-sm text-[var(--danger)]">
          The file could not be opened.
        </p>
      </figure>
    );
  }
  return (
    <figure>
      <figcaption className="text-sm font-medium">{label}</figcaption>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
      >
        {isPdf ? (
          <span className="flex aspect-[1.586] items-center justify-center rounded-md border border-[var(--rule)] bg-[var(--glass)] font-semibold underline underline-offset-4">
            Open PDF
          </span>
        ) : (
          // Signed links change every load, so a plain <img> is used instead of next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="aspect-[1.586] w-full rounded-md border border-[var(--rule)] bg-[var(--glass)] object-contain" />
        )}
        <span className="sr-only">(opens full size in a new tab)</span>
      </a>
    </figure>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="mt-3 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">{text}</p>;
}

async function Reviews() {
  const user = await requireAdmin();
  const { ids, permits, error } = await loadPendingReviews();

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...ADMIN_NAV]} profileHref={null}>
      <h1 className="text-3xl font-bold tracking-tight">Reviews</h1>
      <p className="mt-1">Check each photo, then approve it or reject it with a reason. Select a photo to open it full size. Links work for 10 minutes; refresh the page for new ones.</p>
      {error ? (
        <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
          Some reviews could not be loaded. Were migrations 006 and 007 run?
        </p>
      ) : null}

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="permits-h">
          <h2 id="permits-h" className="text-xl font-bold tracking-tight">
            Business permits <span className="ml-1 rounded-full bg-[var(--carbon)] px-2.5 py-0.5 text-base">{permits.length}</span>
          </h2>
          {permits.length === 0 ? (
            <Empty text="No permits waiting." />
          ) : (
            <ul className="mt-3 space-y-3">
              {permits.map((p) => (
                <li key={p.id} className="rounded-xl border border-[var(--rule)] bg-white p-5">
                  <p className="text-lg font-semibold">{p.businessName}</p>
                  <p className="text-sm">
                    {p.isRenewal ? "Renewed permit · " : ""}
                    {p.tradeName}
                    {p.barangay ? ` · ${formatBarangayLabel(p.barangay)}` : ""}
                  </p>
                  <dl className="mt-3 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm [overflow-wrap:anywhere]">
                    <dt className="font-medium">Permit no.</dt>
                    <dd>{p.permitNumber ?? "Not given"}</dd>
                    <dt className="font-medium">Owner</dt>
                    <dd className="break-words">{[p.ownerName, p.ownerEmail].filter(Boolean).join(" · ")}</dd>
                    <dt className="font-medium">Sent</dt>
                    <dd>{formatDate(p.submittedAt)}</dd>
                  </dl>
                  <div className="mt-3 max-w-xs">
                    <FilePreview url={p.fileUrl} label="Permit" isPdf={p.isPdf} />
                  </div>
                  <ReviewActions kind="permit" id={p.id} label={`the permit of ${p.businessName}`} expiresOn={p.expiresOn} today={manilaToday()} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="ids-h">
          <h2 id="ids-h" className="text-xl font-bold tracking-tight">
            Customer IDs <span className="ml-1 rounded-full bg-[var(--carbon)] px-2.5 py-0.5 text-base">{ids.length}</span>
          </h2>
          {ids.length === 0 ? (
            <Empty text="No IDs waiting." />
          ) : (
            <ul className="mt-3 space-y-3">
              {ids.map((v) => (
                <li key={v.id} className="rounded-xl border border-[var(--rule)] bg-white p-5">
                  <p className="text-lg font-semibold">{v.fullName ?? "No name"}</p>
                  <dl className="mt-2 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm [overflow-wrap:anywhere]">
                    <dt className="font-medium">ID type</dt>
                    <dd>{v.idType}</dd>
                    <dt className="font-medium">Email</dt>
                    <dd className="break-words">{v.email}</dd>
                    <dt className="font-medium">Mobile</dt>
                    <dd>{v.phone ?? "Not set"}</dd>
                    <dt className="font-medium">Sent</dt>
                    <dd>{formatDate(v.submittedAt)}</dd>
                  </dl>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <FilePreview url={v.frontUrl} label="Front" isPdf={v.frontIsPdf} />
                    {v.hasBack ? (
                      <FilePreview url={v.backUrl} label="Back" isPdf={false} />
                    ) : (
                      <figure>
                        <figcaption className="text-sm font-medium">Back</figcaption>
                        <p className="mt-1 flex aspect-[1.586] items-center justify-center rounded-md border border-dashed border-[var(--rule)] p-3 text-center text-sm">
                          Not sent (older request)
                        </p>
                      </figure>
                    )}
                  </div>
                  <ReviewActions kind="id" id={v.id} label={`the ID of ${v.fullName ?? "this customer"}`} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </CustomerShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reviews />
    </Suspense>
  );
}