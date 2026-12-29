"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButtonPlain() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await fetch("/api/auth/logout", { method: "POST" });
        } finally {
          router.push("/");
          router.refresh();
        }
      }}
      className="inline-flex min-h-12 items-center justify-center rounded-md border border-[var(--danger)] bg-white px-6 font-medium text-[var(--danger)] hover:bg-[var(--pink)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-60"
    >
      {busy ? "Logging out..." : "Log out"}
    </button>
  );
}