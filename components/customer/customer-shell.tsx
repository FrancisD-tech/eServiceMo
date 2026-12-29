import Link from "next/link";
import { AccountNotice } from "@/components/account-notice";
import { AccountMenu } from "@/components/customer/account-menu";
import { CustomerTabBar, CustomerTopNav } from "@/components/customer/customer-nav";
import { NotificationBell } from "@/components/notification-bell";
import { CUSTOMER_NAV, type NavItem } from "@/lib/nav";
import { BrandRoot, LogoMark } from "@/components/brand-shell";

export function initialsOf(name: string | null, email: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (email ?? "?").slice(0, 1).toUpperCase();
}

// Frame for every signed-in page (customers, businesses, admin): dark top bar,
// page content, and a bottom tab bar on phones. Each role passes its own links.
export function CustomerShell({
  name,
  email,
  barangay,
  town,
  children,
  band,
  navItems = CUSTOMER_NAV,
  profileHref = "/profile",
  profileLabel,
  notice = true,
}: {
  name: string | null;
  email: string | null;
  barangay: string | null;
  // town shown next to the barangay; Ipil if not given
  town?: string | null;
  children: React.ReactNode;
  /** Optional dark area that continues the top bar (used by the home page). */
  band?: React.ReactNode;
  navItems?: NavItem[];
  profileHref?: string | null;
  profileLabel?: string;
  /** The suspended or permit notice at the top. Off on the page that explains it. */
  notice?: boolean;
}) {
  return (
    <BrandRoot>
      <div className="bg-[var(--ink)] text-white print:hidden">
        <header className="relative mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 md:gap-6">
            <Link
              href="/dashboard"
              className="flex min-w-0 items-center gap-2 whitespace-nowrap rounded-md font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)] sm:text-lg"
            >
              <span className="rounded-md bg-white p-1">
                <LogoMark className="h-7" />
              </span>
              eServiceMo
            </Link>
            {barangay ? (
              <span className={`hidden items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 text-sm text-white/90 sm:inline-flex ${navItems.length > 4 ? "md:hidden" : ""}`}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
                <span>
                  {barangay} · {town || "Ipil"}
                </span>
              </span>
            ) : null}
            <CustomerTopNav items={navItems} />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <NotificationBell />
            <AccountMenu
              initials={initialsOf(name, email)}
              name={name ?? "Your account"}
              email={email}
              profileHref={profileHref}
              profileLabel={profileLabel}
            />
          </div>
        </header>
        {band}
      </div>
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 md:pb-16">
        {notice ? <AccountNotice /> : null}
        {children}
      </main>
      <CustomerTabBar items={navItems} />
    </BrandRoot>
  );
}