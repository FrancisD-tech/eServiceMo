// Permit dates. Shared by server and browser code.
// Must match send_permit_reminders() in migration 021.

export type PermitState = "ok" | "soon" | "expired" | "late";

// dates are "YYYY-MM-DD"
export function permitState(expiresOn: string, renewBy: string, today: string): PermitState {
  if (today > renewBy) return "late";
  if (today > expiresOn) return "expired";
  const days = (new Date(expiresOn).getTime() - new Date(today).getTime()) / 86_400_000;
  return days <= 30 ? "soon" : "ok";
}

// "2026-12-31" or an error in plain words. Renewed permits must still be valid.
export function checkExpiry(value: unknown, today: string): { ok: true; value: string } | { ok: false; error: string } {
  const v = typeof value === "string" ? value.trim() : "";
  const d = new Date(`${v}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return { ok: false, error: "Enter the expiry date on the permit." };
  if (v < today) return { ok: false, error: "This permit has already expired. A renewed one is needed." };
  if (d.getTime() - new Date(`${today}T12:00:00Z`).getTime() > 1100 * 86_400_000) return { ok: false, error: "That date is too far. Check the year." };
  return { ok: true, value: v };
}