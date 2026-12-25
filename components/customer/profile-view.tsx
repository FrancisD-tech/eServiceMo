import Link from "next/link";
import { initialsOf } from "@/components/customer/customer-shell";
import { LogoutButtonPlain } from "@/components/customer/logout-plain";
import { PhoneForm } from "@/components/customer/phone-form";
import { VerificationBadge, VerificationPanel } from "@/components/customer/verification-panel";
import type { CustomerHomeData } from "@/lib/customer/home";
import { formatAddress } from "@/lib/locations";

function Card({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6 rounded-xl border border-[var(--rule)] bg-white p-5 sm:p-6">
      <h2 id={`${id}-heading`} className="text-xl font-bold tracking-tight">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function ProfileView({ data, email }: { data: CustomerHomeData; email: string | null }) {
  const { profile, verification } = data;
  const address = formatAddress(profile) || "Not set";

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[var(--carbon)] text-2xl font-bold">
          {initialsOf(profile.fullName, email)}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{profile.fullName ?? "Your profile"}</h1>
          {email ? <p className="truncate">{email}</p> : null}
          <div className="mt-2">
            <VerificationBadge status={verification.status} />
          </div>
        </div>
      </div>

      <Card title="ID verification" id="id-verification">
        <VerificationPanel v={verification} />
      </Card>

      <Card title="Your details" id="details">
        <dl className="divide-y divide-[var(--rule)]">
          {(
            [
              ["Name", profile.fullName ?? "Not set"],
              ["Mobile number", <PhoneForm key="phone" phone={profile.phone} status={profile.phoneStatus} />],
              ["Email", email ?? "Not set"],
              ["Address", address],
            ] as [string, React.ReactNode][]
          ).map(([label, value]) => (
            <div key={label} className="grid gap-0.5 py-3 first:pt-0 last:pb-0 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <dt className="text-sm font-medium">{label}</dt>
              <dd className="min-w-0 [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Account" id="account">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--ink)] px-5 font-medium hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
          >
            Change password
          </Link>
          <LogoutButtonPlain />
        </div>
      </Card>
    </div>
  );
}