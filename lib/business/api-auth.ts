import { getCurrentUser, type UserSummary } from "@/lib/auth/service";
import { failure } from "@/lib/http";

// For business API routes: the signed-in owner, or an error response.
export async function ownerOrError(): Promise<
  { ok: true; user: UserSummary & { establishmentId: string } } | { ok: false; response: Response }
> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, response: failure(401, "not_authenticated", "Log in first.") };
  if (user.role !== "owner" || !user.establishmentId) {
    return { ok: false, response: failure(403, "not_allowed", "Only the business owner can do this.") };
  }
  return { ok: true, user: user as UserSummary & { establishmentId: string } };
}