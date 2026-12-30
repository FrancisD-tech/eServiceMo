import Link from "next/link";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { EquipmentManager } from "@/components/business/equipment-manager";
import { StaffManager } from "@/components/business/staff-manager";
import { CustomerShell } from "@/components/customer/customer-shell";
import { formatDateTime, formatRef, manilaToday } from "@/lib/bookings/status";
import { loadBusinessHome } from "@/lib/business/home";
import { requireOwner } from "@/lib/business/session";
import { crewProblems } from "@/lib/dss";
import { BUSINESS_NAV } from "@/lib/nav";
import { loadStaff } from "@/lib/staff";
import { skillsOf } from "@/lib/workflow";

export const metadata = { title: "Staff and equipment | eServiceMo" };

async function Staff() {
  const user = await requireOwner();
  const [data, home] = await Promise.all([loadStaff(user.establishmentId), loadBusinessHome(user.establishmentId)]);
  const trade = home?.establishment.tradeSlug;
  const skills = skillsOf(trade, home?.services ?? []);
  // jobs with a problem: someone is on leave, removed or booked twice, or equipment ran out
  const affected = data.jobs.filter((j) => j.status === "scheduled").flatMap((j) => {
    const problems = crewProblems(j, data);
    return problems.length ? [{ ...j, problems }] : [];
  });

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...BUSINESS_NAV]} profileHref="/dashboard#details" profileLabel="Business details">
      {data.error || !home ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          Your staff could not be loaded. Refresh to try again.
        </p>
      ) : (
        <div className="space-y-6">
          {affected.length ? (
            <section aria-labelledby="fix-h" className="rounded-xl border border-[var(--danger)] bg-white p-5">
              <h2 id="fix-h" className="text-lg font-bold tracking-tight">
                These jobs need a change
              </h2>
              <ul className="mt-2 space-y-3">
                {affected.map((j) => (
                  <li key={j.id} className="[overflow-wrap:anywhere]">
                    <Link href={`/business/bookings/${j.id}`} className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                      {formatRef(j.refNo)}, {j.name}
                    </Link>
                    <span className="block text-sm">{formatDateTime(j.at)}</span>
                    <span className="block text-sm font-medium text-[var(--danger)]">{j.problems.join(". ")}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <StaffManager staff={data.staff} skills={skills} hours={data.hours} gap={data.gap} today={manilaToday()} needsSkills={trade === "beauty-wellness" && skills.length === 0} />
          <EquipmentManager equipment={data.equipment} skills={skills.filter((s) => s.key !== "helper")} catering={trade === "catering"} />
        </div>
      )}
    </CustomerShell>
  );
}

export default function StaffPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Staff />
    </Suspense>
  );
}