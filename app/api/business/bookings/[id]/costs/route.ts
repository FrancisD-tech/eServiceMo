import { rpcFailure } from "@/lib/bookings/errors";
import { ownerOrError } from "@/lib/business/api-auth";
import { COST_BOXES, readCost, type CostKey } from "@/lib/costs";
import { failure, readJson, success } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/business/bookings/:id/costs   JSON { supplies, workerPay, transport, others }
// An empty box counts as 0. All empty removes the costs.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!UUID_RE.test(id)) return failure(404, "not_found", "That booking was not found.");
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const body = (parsed.body ?? {}) as Record<string, unknown>;

  const fields: Record<string, string> = {};
  const costs: Partial<Record<CostKey, number | null>> = {};
  for (const { key } of COST_BOXES) {
    const n = readCost(String(body[key] ?? ""));
    if (n === "bad") fields[key] = "Enter an amount, like 1500 or 1,500.50.";
    else costs[key] = n;
  }
  if (Object.keys(fields).length) return failure(400, "validation_failed", "Please fix the highlighted fields.", fields);

  const supabase = await createClient();
  const { error } = await supabase.rpc("business_set_costs", {
    p_booking_id: id,
    p_supplies: costs.supplies,
    p_worker_pay: costs.workerPay,
    p_transport: costs.transport,
    p_others: costs.others,
  });
  return error ? rpcFailure(error, "costs") : success({ message: "Saved." });
}