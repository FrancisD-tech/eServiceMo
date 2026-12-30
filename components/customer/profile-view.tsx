import Link from "next/link";
import { AddressEditor } from "@/components/customer/address-editor";
import { initialsOf } from "@/components/customer/customer-shell";
import { LogoutButtonPlain } from "@/components/customer/logout-plain";
import { PhoneCodeForm } from "@/components/customer/phone-code";
import { PhoneForm } from "@/components/customer/phone-form";
import { ScrollToHash } from "@/components/customer/scroll-to-hash";
import { VerificationBadge, VerificationPanel } from "@/components/customer/verification-panel";
import { formatDate } from "@/lib/bookings/status";
import type { CustomerHomeData } from "@/lib/customer/home";
import type { PhoneCodeState } from "@/lib/customer/phone-code";
import { formatAddress } from "@/lib/locations";

// Small animations for this page. They stop for people who turned on "reduce motion".
const STYLE = `
  .profile-stamp { transform: rotate(-6deg); }
  @keyframes profile-card { from { opacity: 0; transform: translateY(28px) rotate(-1.5deg); } }
  @keyframes profile-stamp { from { opacity: 0; transform: rotate(8deg) scale(2.1); } }
  @media (prefers-reduced-motion: no-preference) {
    .profile-card { animation: profile-card 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .profile-stamp { animation: profile-stamp 0.35s cubic-bezier(0.5, 0, 0.9, 0.6) 0.65s both; }
  }
`;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 border-b border-dashed border-[var(--ink)]/25 py-3 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

// The dark area under the top bar: who they are, and their details as a card.
export function ProfileBand({ data, email, phoneCode }: { data: CustomerHomeData; email: string | null; phoneCode: PhoneCodeState | null }) {
  const { profile, verification: v } = data;
  const verified = v.status === "approved";
  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 pb-12 pt-6 sm:px-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,31rem)] lg:gap-12 lg:pb-14">
      <style>{STYLE}</style>
      <div className="min-w-0 lg:self-center">
        <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--carbon)] text-2xl font-extrabold text-[var(--ink)] sm:h-20 sm:w-20 sm:text-3xl">
          {initialsOf(profile.fullName, email)}
        </span>
        {/* capitalize only changes how the name looks, not what is saved */}
        <h1 className="mt-4 text-4xl font-extrabold capitalize leading-[1.05] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-6xl">{profile.fullName ?? "Your profile"}</h1>
        <p className="mt-3 max-w-[24rem] text-lg text-white/85">{verified ? "You can book any business in Ipil." : "You can book once your ID is verified."}</p>
      </div>

      <section id="details" aria-labelledby="details-heading" className="profile-card relative mb-3 mr-4 w-auto max-w-[31rem] scroll-mt-6 text-[var(--ink)]">
        <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-[2deg] rounded bg-[var(--pink)]" />
        <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-1 rounded bg-[var(--carbon)]" />
        <div className={`relative rounded bg-white p-5 sm:p-6 ${verified ? "pb-20 sm:pb-20" : ""}`}>
          <h2 id="details-heading" className="border-b-2 border-[var(--ink)] pb-3 text-xl font-bold">
            Your details
          </h2>
          <dl>
            <Row label="Mobile">
              <PhoneForm phone={profile.phone} status={profile.phoneStatus}>
                {/* a new number starts with a fresh form */}
                {profile.phone && profile.phoneStatus === "unconfirmed" && phoneCode?.hasBooking ? (
                  <div className="mt-3 font-normal">
                    <PhoneCodeForm key={profile.phone} phone={profile.phone} state={phoneCode} refreshWhenDone />
                  </div>
                ) : null}
              </PhoneForm>
            </Row>
            <Row label="Email">{email ?? "Not set"}</Row>
            <Row label="Address">
              <AddressEditor text={formatAddress(profile)} saved={profile} />
            </Row>
            <Row label="ID">
              {verified ? (
                <>
                  {v.idType ?? "Valid ID"}
                  {v.submittedAt ? <span className="block text-sm font-normal">Sent on {formatDate(v.submittedAt)}</span> : null}
                </>
              ) : (
                <VerificationBadge status={v.status} />
              )}
            </Row>
          </dl>
          {verified ? (
            <p className="profile-stamp absolute bottom-5 right-5 rounded border-[3px] border-[var(--teal)] bg-white px-4 py-1 text-xl font-bold text-[var(--teal)]">ID verified</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export function ProfileView({ data }: { data: CustomerHomeData }) {
  const { verification } = data;
  return (
    <div className="space-y-12">
      <ScrollToHash />
      {/* only while there is something to do or wait for */}
      {verification.status === "approved" ? null : (
        <section id="id-verification" aria-labelledby="id-verification-heading" className="max-w-3xl scroll-mt-6">
          <h2 id="id-verification-heading" className="mb-4 text-2xl font-extrabold tracking-tight">
            ID verification
          </h2>
          <VerificationPanel v={verification} />
        </section>
      )}

      <div className="grid gap-10 md:grid-cols-2">
        <section aria-labelledby="privacy-heading">
          <h2 id="privacy-heading" className="text-2xl font-extrabold tracking-tight">
            Who sees your details
          </h2>
          <p className="mt-2 max-w-[28rem] leading-relaxed">A business sees your name, mobile number and the job&apos;s address only when you book them. Your ID photos are never shown to a business, only to the administrator.</p>
        </section>
        <section id="account" aria-labelledby="account-heading" className="scroll-mt-6">
          <h2 id="account-heading" className="text-2xl font-extrabold tracking-tight">
            Account
          </h2>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href="/forgot-password"
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-[var(--ink)] bg-white px-6 font-medium transition-colors hover:bg-[var(--carbon)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
            >
              Change password
            </Link>
            <LogoutButtonPlain />
          </div>
        </section>
      </div>
    </div>
  );
}