import Link from "next/link";
import { loadAccountNotice } from "@/lib/account-notice";
import { formatDateLong, formatDateTime } from "@/lib/bookings/status";
import { permitState } from "@/lib/permits";
import { createClient } from "@/lib/supabase/server";

const link = "mt-3 inline-flex min-h-11 items-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

// Shown at the top of every page: suspended, or the permit needs to be renewed.
export async function AccountNotice() {
  const supabase = await createClient();
  // permit reminders for everyone, once a day
  const [{ suspension: s, permit: p }, checks] = await Promise.all([loadAccountNotice(), supabase.rpc("daily_checks")]);
  if (checks.error) console.error("[account] daily checks:", checks.error.message);

  if (s) {
    return (
      <section aria-label="Suspended" className="mb-6 rounded-xl border-2 border-[var(--danger)] bg-white p-5">
        <p className="text-lg font-bold tracking-tight text-[var(--danger)]">{s.isBusiness ? "Your business is suspended" : "Your account is suspended"}</p>
        <p className="mt-1 [overflow-wrap:anywhere]">
          <span className="font-medium">Reason:</span> {s.reason}
        </p>
        <p className="mt-2">
          {s.isBusiness
            ? "Customers can't book you for now. Please finish the bookings that already have a payment or are confirmed. The others are on hold."
            : "You can't make a new booking or accept a quotation for now. Your confirmed bookings continue."}
        </p>
        <p className="mt-1 text-sm">Since {formatDateTime(s.at)}</p>
        <Link href="/suspended" className={link}>
          {s.request?.status === "pending" ? "See your request" : "How to come back"}
        </Link>
      </section>
    );
  }

  if (p) {
    const state = permitState(p.expiresOn, p.renewBy, p.today);
    const soon = state === "soon";
    return (
      <section aria-label="Business permit" className={`mb-6 rounded-xl border-2 bg-white p-5 ${soon ? "border-[var(--carbon)]" : "border-[var(--danger)]"}`}>
        <p className={`text-lg font-bold tracking-tight ${soon ? "" : "text-[var(--danger)]"}`}>{soon ? `Your business permit expires on ${formatDateLong(p.expiresOn)}` : `Your business permit expired on ${formatDateLong(p.expiresOn)}`}</p>
        <p className="mt-1">
          {state === "late"
            ? `The last day to renew was ${formatDateLong(p.renewBy)}. Your business may be suspended. Upload the renewed permit now.`
            : `Upload the renewed permit by ${formatDateLong(p.renewBy)}, so your business isn't suspended. You can keep working while you renew it.`}
        </p>
        <Link href="/dashboard#permit" className={link}>
          Upload the renewed permit
        </Link>
      </section>
    );
  }
  return null;
}