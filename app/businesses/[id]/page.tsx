import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BusinessRules, BusinessTop } from "@/components/customer/business-top";
import { CateringMenu } from "@/components/customer/catering-menu";
import { CustomerShell } from "@/components/customer/customer-shell";
import { CategoryList, ServiceList } from "@/components/customer/price-list";
import { PageSkeleton } from "@/components/page-skeleton";
import { RatingComments } from "@/components/ratings/rating-parts";
import { loadBusinessPublic } from "@/lib/bookings/data";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";
import { loadBusinessRatings } from "@/lib/ratings";
import { bookingStyleOf } from "@/lib/trades";

export const metadata = { title: "Business | eServiceMo" };

const linkClass = "font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]";

async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const [biz, home] = await Promise.all([loadBusinessPublic(id), loadCustomerHome(user.id, { includePartners: false })]);
  if (!biz) notFound();
  const ratings = await loadBusinessRatings(biz.id);

  const phoneWrong = home?.profile.phoneStatus === "wrong";
  const suspended = !!home?.profile.suspended;
  const canBook = home?.verification.status === "approved" && !phoneWrong && !suspended;
  const whyNot = canBook ? null : suspended ? "You can't book for now." : phoneWrong ? "Update your number in Profile to book." : "Verify your ID to book.";

  // "event" = catering, "menu" = beauty, the others book one service at a time
  const style = bookingStyleOf(biz.tradeSlug);
  const catering = style === "event";
  const services = catering ? biz.services.filter((s) => s.kind !== "service") : biz.services;
  const bookLabel = canBook && services.length ? (catering ? "Book catering" : style === "menu" ? "Book services" : null) : null;

  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      barangay={home?.profile.barangay ?? null}
      town={home?.profile.municipality}
      band={<BusinessTop biz={biz} rating={ratings.summary} bookLabel={bookLabel} now={new Date()} />}
    >
      <div className="space-y-10">
        {/* a suspended customer already sees a notice at the top */}
        {canBook || suspended ? null : phoneWrong ? (
          <p role="alert" className="rounded bg-[var(--carbon)] p-5">
            A business couldn&apos;t reach your mobile number.{" "}
            <Link href="/profile#details" className={linkClass}>
              Update it in Profile
            </Link>{" "}
            to book again.
          </p>
        ) : (
          <p className="rounded bg-[var(--carbon)] p-5">
            You can book once your ID is verified.{" "}
            <Link href="/profile" className={linkClass}>
              Go to Profile to upload your ID
            </Link>
            .
          </p>
        )}

        {biz.description ? <p className="max-w-2xl whitespace-pre-line text-lg leading-relaxed [overflow-wrap:anywhere]">{biz.description}</p> : null}

        <section aria-labelledby="svc-h">
          <h2 id="svc-h" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {catering ? "Menu" : "Services"}
          </h2>
          {services.length === 0 ? (
            <p className="mt-4 rounded bg-white p-5">This business hasn&apos;t listed its {catering ? "menu" : "services"} yet.</p>
          ) : catering ? (
            <>
              <p className="mt-1 max-w-2xl">Pick a package, dishes, or both. You get an estimate now and the final price in the quotation.</p>
              <CateringMenu items={services} />
            </>
          ) : style === "menu" ? (
            <>
              <p className="mt-1 max-w-2xl">Home service. Pick one or more services, for you and anyone booking with you.</p>
              <CategoryList services={services} tradeSlug={biz.tradeSlug} />
            </>
          ) : (
            <ServiceList services={services} whyNot={whyNot} />
          )}
          {/* a long menu: the button again, so nobody has to scroll back up */}
          {bookLabel && services.length > 5 ? (
            <Link
              href={`/businesses/${biz.id}/book`}
              className="mt-6 flex min-h-12 items-center justify-center rounded-md bg-[var(--ink)] px-8 font-semibold text-white transition-colors hover:bg-[var(--teal)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] sm:w-fit"
            >
              {bookLabel}
            </Link>
          ) : null}
        </section>

        <div className="grid gap-10 empty:hidden lg:grid-cols-2 lg:items-start lg:gap-6">
          {ratings.comments.length ? (
            <section aria-labelledby="rate-h">
              <h2 id="rate-h" className="text-2xl font-extrabold tracking-tight">
                What customers say
              </h2>
              <div className="mt-4 rounded bg-white p-5">
                <RatingComments comments={ratings.comments} />
              </div>
            </section>
          ) : null}
          <BusinessRules policies={biz.policies} />
        </div>
      </div>
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton kind="business" />}>
      <BusinessPage params={props.params} />
    </Suspense>
  );
}