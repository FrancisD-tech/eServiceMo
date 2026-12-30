"use client";

import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { BrandRoot, LogoMark } from "@/components/brand-shell";

// Shown while a signed-in page gets its data: the shape of the page, with a
// light that moves across it. People who turned on "reduce motion" see it still.
// The shape comes from the page address, see kindOf below.
const STYLE = `
  @keyframes bone-light { from { background-position: 150% 0; } to { background-position: -50% 0; } }
  .bone { border-radius: 4px; background: linear-gradient(100deg, #dbe5e6 40%, #f3f8f8 50%, #dbe5e6 60%) 150% 0 / 200% 100% no-repeat #dbe5e6; }
  .on-dark .bone { background-color: #24464f; background-image: linear-gradient(100deg, #24464f 40%, #46707b 50%, #24464f 60%); }
  .on-dark .on-white .bone { background-color: #dbe5e6; background-image: linear-gradient(100deg, #dbe5e6 40%, #f3f8f8 50%, #dbe5e6 60%); }
  .on-yellow .bone { background-color: #e6c95f; background-image: linear-gradient(100deg, #e6c95f 40%, #fbeeb5 50%, #e6c95f 60%); }
  @media (prefers-reduced-motion: no-preference) {
    .bone { animation: bone-light 1.5s ease-in-out infinite; }
    /* the next parts light up a little later */
    .bone-2 .bone { animation-delay: 0.12s; }
    .bone-3 .bone { animation-delay: 0.24s; }
  }
`;

type Kind =
  // customer
  | "home"
  | "tickets"
  | "booking"
  | "profile"
  | "business"
  // business and admin
  | "overview"
  | "cards"
  | "rows"
  | "search"
  | "columns"
  | "fields"
  | "report"
  // a title and two columns: one booking, booking forms, one account
  | "page";

// Which shape belongs to which page. A new page without a line here gets "page".
function kindOf(path: string, isOwner: boolean): Kind {
  if (path === "/dashboard") return isOwner ? "overview" : "home";
  if (path === "/bookings") return "tickets";
  if (path.startsWith("/bookings/") || path.startsWith("/business/bookings/")) return "booking";
  if (path === "/profile") return "profile";
  if (/^\/businesses\/[^/]+$/.test(path)) return "business";
    if (path.startsWith("/book/") || path.endsWith("/book")) return "business";
  if (path === "/business/bookings") return "cards";
  if (path === "/business/reports") return "report";
  if (path === "/business/policies") return "fields";
  if (["/business/jobs", "/business/staff", "/business/services", "/admin/permits"].includes(path)) return "rows";
  if (path === "/admin/customers" || path === "/admin/businesses") return "search";
  if (path === "/admin") return "columns";
  return "page";
}

function Bone({ className }: { className: string }) {
  return <div className={`bone ${className}`} />;
}

// "Your bookings": a ticket with its date part
function Ticket({ yellow = false, className = "" }: { yellow?: boolean; className?: string }) {
  return (
    <div className={`grid grid-cols-[5.25rem_minmax(0,1fr)] overflow-hidden rounded bg-white sm:grid-cols-[8.5rem_minmax(0,1fr)] ${className}`}>
      <div className={`flex flex-col items-center gap-2 border-r-2 border-dashed border-[var(--ink)]/20 px-2 py-6 sm:justify-center ${yellow ? "on-yellow bg-[var(--carbon)]" : "bg-[#f4f8f8]"}`}>
        <Bone className="h-3.5 w-14" />
        <Bone className="h-10 w-12 sm:h-14 sm:w-20" />
        <Bone className="h-4 w-10" />
      </div>
      <div className="p-4 sm:p-6">
        <Bone className="h-7 w-32 !rounded-full" />
        <Bone className="mt-4 h-6 w-4/5 max-w-sm" />
        <Bone className="mt-3 h-4 w-2/5 max-w-40" />
        <Bone className="mt-5 h-4 w-full max-w-md" />
        <div className="mt-6 grid grid-cols-5 gap-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} className="h-1.5" />
          ))}
        </div>
      </div>
    </div>
  );
}

// A white card with a few lines
function CardBones({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div className={`rounded-xl bg-white p-5 ${className}`}>
      <Bone className="h-6 w-40 max-w-full" />
      <div className="mt-5 space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Bone key={i} className={`h-4 ${i % 3 === 0 ? "w-full" : i % 3 === 1 ? "w-4/5" : "w-3/5"}`} />
        ))}
      </div>
    </div>
  );
}

// The title on top, with a button beside it on some pages
function Title({ button = false }: { button?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-1">
        <Bone className="h-9 w-52 max-w-full" />
        <Bone className="mt-3 h-4 w-96 max-w-full" />
      </div>
      {button ? <Bone className="h-11 w-32" /> : null}
    </div>
  );
}

// One line of a list
function Row({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-4 rounded-xl bg-white p-5 ${className}`}>
      <div className="min-w-0 flex-1">
        <Bone className="h-5 w-56 max-w-full" />
        <Bone className="mt-3 h-4 w-80 max-w-full" />
      </div>
      <Bone className="h-7 w-24 !rounded-full" />
    </div>
  );
}

// The part that continues the dark top bar
function Band({ kind }: { kind: Kind }) {
  if (kind === "tickets") {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-8 pt-6 sm:px-6 sm:pb-10 sm:pt-10">
        <Bone className="h-10 w-64 max-w-full sm:h-16 sm:w-96" />
        <Bone className="mt-4 h-5 w-44" />
      </div>
    );
  }
  if (kind === "overview" || kind === "business") {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-8 pt-5 sm:px-6">
        {kind === "business" ? <Bone className="mb-7 h-4 w-32" /> : null}
        <div className="flex items-start gap-5">
          <Bone className={kind === "business" ? "h-20 w-20 shrink-0 !rounded-2xl sm:h-32 sm:w-32" : "h-16 w-16 shrink-0 !rounded-2xl sm:h-20 sm:w-20"} />
          <div className="min-w-0 flex-1">
            <Bone className={`h-10 w-full ${kind === "business" ? "max-w-md" : "max-w-lg sm:mt-5"}`} />
            {kind === "business" ? (
              <>
                <Bone className="mt-4 h-4 w-24" />
                <Bone className="mt-3 h-4 w-40" />
                <Bone className="mt-3 h-4 w-80 max-w-full" />
              </>
            ) : null}
          </div>
        </div>
        {kind === "business" ? (
          <div className="mt-6 flex gap-3">
            <Bone className="h-12 w-36" />
            <Bone className="h-12 w-44" />
          </div>
        ) : (
          <Bone className="mt-4 h-7 w-64 max-w-full !rounded-full" />
        )}
      </div>
    );
  }
  if (kind === "booking") {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-9 pt-5 sm:px-6 sm:pb-12">
        <Bone className="h-5 w-28" />
        <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12">
          <div>
            <Bone className="h-7 w-32 !rounded-full" />
            <Bone className="mt-4 h-10 w-4/5 sm:h-14" />
            <Bone className="mt-4 h-5 w-48 max-w-full" />
            <Bone className="mt-5 h-5 w-full max-w-md" />
            <Bone className="mt-6 h-11 w-48" />
          </div>
          <div className="on-white grid grid-cols-[6.5rem_minmax(0,1fr)] rounded bg-white sm:grid-cols-[9rem_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-2.5 border-r-2 border-dashed border-[var(--ink)]/20 py-6">
              <Bone className="h-3.5 w-16" />
              <Bone className="h-14 w-16" />
              <Bone className="h-5 w-16" />
              <Bone className="h-3.5 w-12" />
            </div>
            <div className="flex flex-col justify-center p-4 sm:p-6">
              <Bone className="h-4 w-24" />
              <Bone className="mt-3 h-8 w-4/5" />
            </div>
          </div>
        </div>
        <div className="mt-9 grid grid-cols-5 gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} className="h-2 !rounded-full" />
          ))}
        </div>
      </div>
    );
  }
  if (kind !== "home" && kind !== "profile") return null;
  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 pb-10 pt-6 sm:px-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-12">
      <div className="lg:self-center">
        {kind === "profile" ? <Bone className="mb-5 h-16 w-16 !rounded-full sm:h-20 sm:w-20" /> : null}
        <Bone className="h-10 w-4/5 sm:h-14" />
        <Bone className="mt-3 h-10 w-3/5 sm:h-14" />
        <Bone className="mt-5 h-5 w-56 max-w-full" />
      </div>
      <div className="on-white rounded bg-white p-5 sm:p-6">
        <div className="space-y-5">
          <Bone className="h-6 w-36" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-4/5" />
          <Bone className="h-4 w-3/5" />
          <Bone className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}

function Content({ kind }: { kind: Kind }) {
  if (kind === "tickets") {
    return (
      <>
        <Bone className="h-7 w-36" />
        <div className="mt-4 space-y-5">
          <Ticket yellow />
          <Ticket className="bone-2" />
          <Ticket className="bone-3" />
        </div>
      </>
    );
  }
  if (kind === "home") {
    return (
      <>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-[2.4fr_repeat(5,minmax(0,1fr))]">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Bone key={i} className="h-28 lg:h-64" />
          ))}
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <CardBones lines={2} />
          <CardBones lines={2} className="bone-2 hidden sm:block" />
          <CardBones lines={2} className="bone-3 hidden lg:block" />
        </div>
      </>
    );
  }
  if (kind === "profile") {
    return (
      <div className="grid gap-10 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i}>
            <Bone className="h-7 w-52 max-w-full" />
            <Bone className="mt-4 h-4 w-full" />
            <Bone className="mt-3 h-4 w-4/5" />
          </div>
        ))}
      </div>
    );
  }
  if (kind === "cards") {
    return (
      <>
        <Title />
        <Bone className="mt-8 h-6 w-44" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <CardBones lines={3} />
          <CardBones lines={3} />
        </div>
        <Bone className="mt-9 h-6 w-52" />
        <div className="bone-2 mt-4 grid gap-3 sm:grid-cols-2">
          <CardBones lines={3} />
          <CardBones lines={3} className="hidden sm:block" />
        </div>
      </>
    );
  }
  if (kind === "rows" || kind === "search") {
    return (
      <>
        <Title button={kind === "rows"} />
        {kind === "search" ? (
          <div className="mt-6 flex gap-3">
            <Bone className="h-12 flex-1" />
            <Bone className="h-12 w-24 sm:w-40" />
            <Bone className="hidden h-12 w-24 sm:block" />
          </div>
        ) : null}
        <div className="mt-7 space-y-3">
          <Row />
          <Row className="bone-2" />
          <Row className="bone-2" />
          <Row className="bone-3" />
        </div>
      </>
    );
  }
  if (kind === "columns") {
    return (
      <>
        <Title />
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="space-y-4">
              <Bone className="h-6 w-44" />
              <CardBones lines={4} />
              <CardBones lines={4} className="bone-2" />
            </div>
          ))}
        </div>
      </>
    );
  }
  if (kind === "fields" || kind === "report") {
    return (
      <>
        <Title button={kind === "report"} />
        {kind === "report" ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-xl bg-white p-5">
                <Bone className="h-4 w-36 max-w-full" />
                <Bone className="mt-3 h-7 w-24" />
              </div>
            ))}
          </div>
        ) : null}
        <div className="mt-6 space-y-6">
          <CardBones lines={4} />
          <CardBones lines={3} className="bone-2" />
          <CardBones lines={3} className="bone-3" />
        </div>
      </>
    );
  }
  // two columns; pages with a dark top already have their title there
  const titled = kind === "page";
  return (
    <>
      {titled ? (
        <>
          <Bone className="mb-5 h-4 w-28" />
          <Title />
        </>
      ) : null}
      <div className={`grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] ${titled ? "mt-7" : ""}`}>
        <div className="space-y-6">
          <CardBones lines={4} />
          <CardBones lines={3} className="bone-2" />
          <CardBones lines={3} className="bone-3" />
        </div>
        <div className="hidden space-y-6 lg:block">
          <CardBones lines={3} className="bone-2" />
          <CardBones lines={4} className="bone-3" />
        </div>
      </div>
    </>
  );
}

function Skeleton({ kind }: { kind: Kind }) {
  return (
    <BrandRoot>
      <style>{STYLE}</style>
      <p role="status" className="sr-only">
        Loading
      </p>
      <div aria-hidden="true">
        <div className="bg-[var(--ink)] text-white">
          <div className="on-dark mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <span className="flex items-center gap-2 whitespace-nowrap font-bold tracking-tight sm:text-lg">
              <span className="rounded-md bg-white p-1">
                <LogoMark className="h-7" />
              </span>
              eServiceMo
            </span>
            <span className="flex h-11 items-center">
              <Bone className="h-9 w-9 !rounded-full" />
            </span>
          </div>
          <div className="on-dark">
            <Band kind={kind === "business" ? "profile" : kind === "overview" ? "home" : kind} />
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 md:pb-16">
          <Content kind={kind === "business" ? "rows" : kind} />
        </div>
        {/* where the menu is on phones */}
        <div className="fixed inset-x-0 bottom-0 h-14 border-t border-[var(--rule)] bg-white md:hidden" />
      </div>
    </BrandRoot>
  );
}

function SkeletonByAddress() {
  const path = usePathname();
  // Home and Overview share one address. The menu of the page we come from tells which one it is.
  const [isOwner] = useState(() => typeof document !== "undefined" && !!document.querySelector('a[href="/business/bookings"]'));
  return <Skeleton kind={kindOf(path, isOwner)} />;
}

// kind: the shape to use while the address is not known yet (first load of a page with an id)
export function PageSkeleton({ kind = "page" }: { kind?: Kind }) {
  return (
    <Suspense fallback={<Skeleton kind={kind} />}>
      <SkeletonByAddress />
    </Suspense>
  );
}