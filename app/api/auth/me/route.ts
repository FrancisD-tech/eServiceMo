import { failure, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";

// GET /api/auth/me
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "You are not logged in.");
  return success({ user });
}