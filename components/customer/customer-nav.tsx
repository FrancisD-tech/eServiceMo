"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CUSTOMER_NAV, type NavItem } from "@/lib/nav";

// Top links on wide screens.
export function CustomerTopNav({ items = CUSTOMER_NAV }: { items?: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
      {items.map((item) => {
        const active = path === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`${item.wideOnly ? "hidden lg:block " : ""}rounded-md px-2 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)] lg:px-3 ${
              active ? "text-[var(--carbon)] underline decoration-2 underline-offset-8" : "text-white/85 hover:text-white"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Bottom tab bar on phones (hidden when there is only one page).
export function CustomerTabBar({ items: all = CUSTOMER_NAV }: { items?: NavItem[] }) {
  const path = usePathname();
  const items = all.filter((i) => !i.wideOnly);
  if (items.length < 2) return null;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--rule)] bg-white md:hidden print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = path === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--teal)] ${
                  active ? "text-[var(--teal)]" : "text-[var(--ink)]/70"
                }`}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.15 : 0} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={item.icon} />
                </svg>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}