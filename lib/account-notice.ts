import { createClient } from "@/lib/supabase/server";

// Server-only: what the signed-in person must know (migration 021).

export type Suspension = {
  reason: string;
  at: string;
  isBusiness: boolean;
  cause: "permit" | "other";
  // the latest request to come back
  request: { status: "pending" | "accepted" | "refused"; message: string; answer: string | null; at: string } | null;
};
export type PermitNotice = { expiresOn: string; renewBy: string; today: string };

type Raw = {
  suspension: { reason: string; at: string; is_business: boolean; cause: "permit" | "other"; request: Suspension["request"] } | null;
  permit: { expires_on: string; renew_by: string; today: string } | null;
};

export async function loadAccountNotice(): Promise<{ suspension: Suspension | null; permit: PermitNotice | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_account_notice");
  if (error) console.error("[account] notice:", error.message, "(was migration 021 run?)");
  const raw = data as Raw | null;
  const s = raw?.suspension;
  const p = raw?.permit;
  return {
    suspension: s ? { reason: s.reason, at: s.at, isBusiness: s.is_business, cause: s.cause, request: s.request } : null,
    permit: p ? { expiresOn: p.expires_on, renewBy: p.renew_by, today: p.today } : null,
  };
}