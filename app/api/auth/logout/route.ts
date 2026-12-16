import { failure, success } from "@/lib/http";
import { logoutUser } from "@/lib/auth/service";

// POST /api/auth/logout
export async function POST() {
  const result = await logoutUser();
  if (!result.ok) return failure(result.status, result.code, result.message);
  return success({ message: "Logged out." });
}