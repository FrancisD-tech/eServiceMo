"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { headerLinkClass } from "@/components/brand-shell";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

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
    <button
      type="button"
      onClick={logout}
      disabled={busy}
      className={`${headerLinkClass} disabled:opacity-60`}
    >
      {busy ? "Logging out..." : "Log out"}
    </button>
  );
}