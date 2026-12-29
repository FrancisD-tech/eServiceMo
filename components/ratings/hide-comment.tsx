"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { secondaryButton, sendJson } from "@/components/ui";

// Admin: hide a rude comment, or show it again.
export function HideComment({ id, hidden, name }: { id: string; hidden: boolean; name: string }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const busy = sending || refreshing;

  async function save() {
    setSending(true);
    setError("");
    const { json } = await sendJson("POST", "/api/admin/ratings", { id, hide: !hidden });
    setSending(false);
    if (json?.ok) return startRefresh(() => router.refresh());
    setError(json?.error?.message ?? "Could not save. Please try again.");
  }

  return (
    <div className="mt-2">
      <button type="button" disabled={busy} onClick={save} className={secondaryButton}>
        {busy ? "Saving..." : hidden ? "Show comment" : "Hide comment"}
        <span className="sr-only"> of {name}</span>
      </button>
      {error ? (
        <p role="alert" className="mt-1 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}