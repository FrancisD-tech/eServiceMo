import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { notificationTitle, type Notification } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

type Row = { id: number; kind: string; subject: string | null; note: string | null; href: string; created_at: string; read_at: string | null };

// GET /api/notifications   the latest 30 and how many are unread
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  const supabase = await createClient();
  // the database only returns the user's own
  const [list, unread] = await Promise.all([
    supabase.from("notifications").select("id, kind, subject, note, href, created_at, read_at").order("id", { ascending: false }).limit(30),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  const error = list.error ?? unread.error;
  if (error) {
    console.error("[notifications]", error.message, "(was migration 017 run?)");
    return failure(500, "server_error", "Notifications could not be loaded.");
  }
  const items: Notification[] = ((list.data ?? []) as Row[]).map((n) => ({
    id: n.id,
    title: notificationTitle(user.role, n.kind),
    subject: n.subject,
    note: n.note,
    href: n.href,
    createdAt: n.created_at,
    unread: n.read_at === null,
  }));
  return success({ items, unread: unread.count ?? 0 });
}

// POST /api/notifications   { id } marks one as read, { all: true } marks all
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { id, all } = (parsed.body ?? {}) as { id?: unknown; all?: unknown };
  if (all !== true && !Number.isSafeInteger(id)) return failure(400, "bad_request", "Choose a notification.");

  const supabase = await createClient();
  let query = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  if (all !== true) query = query.eq("id", id as number);
  const { error } = await query;
  if (error) {
    console.error("[notifications] mark read:", error.message);
    return failure(500, "save_failed", "It could not be saved. Please try again.");
  }
  return success({});
}