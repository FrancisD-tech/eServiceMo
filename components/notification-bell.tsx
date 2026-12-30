"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDateTime } from "@/lib/bookings/status";
import type { Notification } from "@/lib/notifications";

const CHECK_EVERY = 10_000;

// The bell in the top bar, for customers, businesses and the admin.
export function NotificationBell() {
  const router = useRouter();
  const path = usePathname();
  const wrap = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [failed, setFailed] = useState(false);
  // "mark as read" still being saved
  const saving = useRef<Promise<unknown>>(Promise.resolve());
    // the newest one already shown
  const newest = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      // wait, or the old number would come back for a moment
      await saving.current;
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const json = await res.json();
      setFailed(!json.ok);
      if (json.ok) {
        setItems(json.items);
        setUnread(json.unread);
        // something new in a customer's booking: update the page too, so the rating pop-up can open
        const latest = (json.items as Notification[])[0];
        if (newest.current !== null && latest && latest.id > newest.current && latest.href.startsWith("/bookings/")) router.refresh();
        newest.current = latest?.id ?? 0;
      }
    } catch {
      setFailed(true);
    }
  }, [router]);

  // look for new ones on every page, every 10 seconds, and when they come back to this tab
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void load();
    };
    const first = setTimeout(check, 0);
    const timer = setInterval(check, CHECK_EVERY);
    document.addEventListener("visibilitychange", check);
    // another part of the page knows there is a new one
    window.addEventListener("check-notifications", check);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
        window.removeEventListener("check-notifications", check);
    };
  }, [load, path]);

  // close on a click outside or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function markRead(body: { id: number } | { all: true }) {
    // show it right away, then save
    setItems((list) => list?.map((n) => ("all" in body || n.id === body.id ? { ...n, unread: false } : n)) ?? null);
    setUnread((n) => ("all" in body ? 0 : Math.max(0, n - 1)));
    // keepalive: finish saving even when the page changes. If it fails, the next check shows it as unread again.
    saving.current = fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
  }

  return (
    <div ref={wrap} className="sm:relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) void load();
        }}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)]"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2.2 2.2 0 0 0 4 0" />
        </svg>
        {unread ? (
          <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--carbon)] px-1 text-xs font-bold tabular-nums text-[var(--ink)]">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <section aria-label="Notifications" className="absolute inset-x-3 top-16 z-30 overflow-hidden rounded-lg border border-[var(--rule)] bg-white text-[var(--ink)] shadow-lg sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex min-h-12 items-center justify-between gap-3 border-b border-[var(--rule)] px-4">
            <h2 className="font-semibold">Notifications</h2>
            {unread ? (
              <button type="button" onClick={() => markRead({ all: true })} className="min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                Mark all as read
              </button>
            ) : null}
          </div>
          {failed ? (
            <p role="alert" className="px-4 py-3 text-sm font-medium text-[var(--danger)]">
              Notifications could not be loaded. Close this and try again.
            </p>
          ) : null}
          {!failed && items === null ? <p className="px-4 py-5 text-sm">Loading...</p> : null}
          {items?.length === 0 ? <p className="px-4 py-5 text-sm">Nothing yet. Updates will show here.</p> : null}
          {items?.length ? (
            <ul className="max-h-[60vh] divide-y divide-[var(--rule)] overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => {
                      setOpen(false);
                      if (n.unread) markRead({ id: n.id });
                      // already on that page: show the new details
                      if (n.href === path) router.refresh();
                    }}
                    className={`flex gap-3 px-4 py-3 hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--teal)] ${n.unread ? "bg-[var(--glass)]" : ""}`}
                  >
                    <span aria-hidden="true" className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.unread ? "bg-[var(--teal)]" : ""}`} />
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className={`block ${n.unread ? "font-semibold" : ""}`}>
                        {n.title}
                        {n.unread ? <span className="sr-only"> (unread)</span> : null}
                      </span>
                      {n.subject ? <span className="block text-sm">{n.subject}</span> : null}
                      {n.note ? <span className="block text-sm">{n.note}</span> : null}
                      <span className="block text-sm text-[var(--ink)]/70">{formatDateTime(n.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}