"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// The avatar button in the top bar, with Profile and Log out.
export function AccountMenu({
  initials,
  name,
  email,
  profileHref = "/profile",
  profileLabel = "Profile and ID verification",
}: {
  initials: string;
  name: string;
  email: string | null;
  profileHref?: string | null;
  profileLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent | TouchEvent) {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Account menu for ${name}`}
        className="flex min-h-11 items-center gap-1.5 rounded-full py-1 pl-1 pr-2 text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)]"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--carbon)] text-sm font-bold text-[var(--ink)]">
          {initials}
        </span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-lg border border-[var(--rule)] bg-white text-[var(--ink)] shadow-lg">
          <div className="border-b border-[var(--rule)] px-4 py-3">
            <p className="truncate font-semibold">{name}</p>
            {email ? <p className="truncate text-sm">{email}</p> : null}
          </div>
          {profileHref ? (
            <Link
              href={profileHref}
              onClick={() => setOpen(false)}
              className="block px-4 py-3 hover:bg-[var(--glass)] focus-visible:bg-[var(--glass)] focus-visible:outline-none"
            >
              {profileLabel}
            </Link>
          ) : null}
          <button
            type="button"
            onClick={logout}
            disabled={busy}
            className="block w-full border-t border-[var(--rule)] px-4 py-3 text-left hover:bg-[var(--glass)] focus-visible:bg-[var(--glass)] focus-visible:outline-none disabled:opacity-60"
          >
            {busy ? "Logging out..." : "Log out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}