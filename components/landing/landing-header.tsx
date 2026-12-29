"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLink, focusRing } from "@/components/brand-shell";

const LINKS = [
  { id: "how", label: "How it works" },
  { id: "services", label: "Services" },
  { id: "business", label: "For businesses" },
];

// Top bar. It gets a white background once the visitor scrolls.
export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 24);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);

  function go(e: React.MouseEvent, id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    window.history.replaceState(null, "", `#${id}`);
  }

  return (
    <header className={`sticky top-0 z-30 border-b transition-colors duration-300 ${scrolled ? "border-[var(--rule)] bg-white/95 backdrop-blur" : "border-transparent bg-[var(--glass)]"}`}>
      <div className={`mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 transition-[padding] duration-300 sm:px-8 ${scrolled ? "py-2" : "py-4"}`}>
        <BrandLink />
        <nav aria-label="On this page" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <a key={l.id} href={`#${l.id}`} onClick={(e) => go(e, l.id)} className={`landing-link inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium ${focusRing}`}>
              <span>{l.label}</span>
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/login" className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-md border border-[var(--ink)] px-4 text-sm font-medium sm:border-transparent sm:px-3 sm:underline-offset-4 sm:hover:underline ${focusRing}`}>
            Log in
          </Link>
          <Link href="/register" className={`landing-button hidden min-h-11 items-center whitespace-nowrap rounded-md bg-[var(--ink)] px-4 text-sm font-medium text-white sm:inline-flex ${focusRing}`}>
            Create account
          </Link>
        </div>
      </div>
    </header>
  );
}